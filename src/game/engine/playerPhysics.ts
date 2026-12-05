import * as THREE from 'three';
import {
  ActiveWeather,
  CarPaintId,
  GraphicsSettings,
  IcClearSummary,
  InputState,
  SafetyBannerMessage,
  VehicleType,
} from '../../types/game';
import {
  HUMOROUS_SAFETY_TIPS,
  IC_LOCAL_LENGTH_M,
  ROUTE_TOTAL_LENGTH_M,
  VEHICLE_SPECS,
  WEATHER_CONFIG,
} from '../constants';
import { HighwayAudioEngine } from '../audio';
import {
  getFacilityProfileAt,
  getIcLocalEndS,
  getIcLocalSignalInfo,
  getIcLocalStartS,
  getJctBranchEndS,
  getJctBranchStartS,
  getJctCurveLength,
  getNextMilestoneAhead,
  getOffMainlineBounds,
  getSurfaceElevationAt,
  getSurfaceSlopeAt,
  HighwayWorld,
  isTunnelAt,
  roadCenterDX,
  roadCenterX,
  roadElevationDY,
  roadElevationY,
  sampleJctOverpassWorld,
} from '../highwayWorld';
import { PlayerCarRig } from '../models';
import {
  STORE_INTERIOR_SPECS,
  findStoreSlotByUAndSide,
  getStoreAnchorOffset,
} from '../world/localStoreLayout';
import { lightsOnIntensity } from './gpuAndEnvironment';
import { PhysicsFrameResult, PlayerRuntimeState, TrafficVehicle } from './types';

export function createPlayerState(): PlayerRuntimeState {
  return {
    vehicleType: 'car',
    currentPaint: CarPaintId.ChampionshipWhite,
    s: 40,
    laneOffset: 0,
    speedMs: 120 / 3.6,
    latVel: 0,
    relYaw: 0,
    steer: 0,
    gear: 4,
    rpm: 4100,
    pitch: 0,
    roll: 0,
    wheelSpinAngle: 0,
    isReversing: false,
    reverseHoldTimer: 0,
    isParked: false,
    inFreePlaza: false,
    plazaHeading: 0,
    saParkAwardedId: '',
    jctState: null,
    jctClearTriggeredForS: -9999,
    icLocalState: null,
    icTollPassedForS: -9999,
    inStoreInterior: false,
    activeStoreNameJa: '',
    smoothThrottle: 0,
    smoothBrake: 0,
    brakeHeat: 0,
    bikeGearClutchTimer: 0,
    shiftFlameTimer: 0,
    shiftCutTimer: 0,
    brakeGlow: 0,
    distanceM: 0,
    maxSpeedKmh: 120,
    overtakeCount: 0,
    nearMissCount: 0,
    nearMissStreak: 0,
    nearMissStreakTimer: 0,
    score: 0,
    hit300Triggered: false,
    cameraShake: 0,
    impactPitchVel: 0,
    impactRollVel: 0,
    impactYawKick: 0,
    impactGripPenalty: 0,
    impactShock: 0,
    camImpactZ: 0,
    camImpactRoll: 0,
    hitStopTimer: 0,
    scrapeAmount: 0,
    scrapeSparkTimer: 0,
    crashBannerCooldown: 0,
    lastAnnouncedMilestoneId: '',
    lastZoneAnnounced: 'none',
    saRestAwardedId: '',
    wasInSaApron: false,
    icClearTriggeredForS: -9999,
    tipTimer: 18,
    tipIndex: 0,
  };
}

export interface PlayerWorldPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

const _playerPoseScratch: PlayerWorldPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };

/**
 * Returns the current world transform of the player vehicle (zero-GC scratch object).
 * Handles mainline/JCT highway, JCT elevated viaduct, SA/PA plaza, and IC cross-streets.
 */
export function getPlayerWorldPose(player: PlayerRuntimeState): PlayerWorldPose {
  if (player.jctState?.phase === 'viaduct') {
    const pose = sampleJctOverpassWorld(
      player.jctState.worldS,
      player.jctState.t,
      player.jctState.lateralOffset,
    );
    _playerPoseScratch.x = pose.x;
    _playerPoseScratch.y = pose.y;
    _playerPoseScratch.z = pose.z;
    _playerPoseScratch.yaw = pose.yaw + player.relYaw;
    _playerPoseScratch.pitch = pose.pitch;
    return _playerPoseScratch;
  }

  const icState = player.icLocalState;
  if (icState && icState.crossDir !== 0 && icState.turnedSigS !== null) {
    const sigS = icState.turnedSigS;
    const baseX = roadCenterX(sigS);
    const baseY = roadElevationY(sigS);
    const baseZ = -sigS;
    const roadYaw = -Math.atan2(roadCenterDX(sigS), 1);
    const roadPitch = Math.atan(roadElevationDY(sigS));
    const cosY = Math.cos(roadYaw);
    const sinY = Math.sin(roadYaw);
    const lx = icState.crossOffsetM;
    const lz = sigS - player.s;
    const armDeckBlend = THREE.MathUtils.clamp((Math.abs(lx) - 5.2) / 2.8, 0, 1);

    _playerPoseScratch.x = baseX + lx * cosY + lz * sinY;
    _playerPoseScratch.y = baseY + armDeckBlend * 0.008 - lz * Math.sin(roadPitch);
    _playerPoseScratch.z = baseZ - lx * sinY + lz * cosY;
    _playerPoseScratch.yaw = roadYaw + player.relYaw;
    _playerPoseScratch.pitch = roadPitch * Math.cos(icState.heading);
    return _playerPoseScratch;
  }

  const roadX = roadCenterX(player.s);
  const roadY = getSurfaceElevationAt(player.s, player.laneOffset);
  const dx = roadCenterDX(player.s);
  const lenXZ = Math.hypot(dx, 1);
  const rightX = 1 / lenXZ;
  const rightZ = dx / lenXZ;
  const roadYaw = -Math.atan2(dx, 1);
  const slopePitch = Math.atan(getSurfaceSlopeAt(player.s, player.laneOffset));
  const roadPitch = player.inFreePlaza
    ? slopePitch * Math.cos(player.plazaHeading)
    : icState && Math.abs(icState.heading) > 0.01
      ? slopePitch * Math.cos(icState.heading)
      : slopePitch;

  _playerPoseScratch.x = roadX + rightX * player.laneOffset;
  _playerPoseScratch.y = roadY;
  _playerPoseScratch.z = -player.s + rightZ * player.laneOffset;
  _playerPoseScratch.yaw = roadYaw + player.relYaw;
  _playerPoseScratch.pitch = roadPitch;
  return _playerPoseScratch;
}

export function syncPlayerCarTransform(
  player: PlayerRuntimeState,
  playerCar: PlayerCarRig,
  dt: number,
  steerInput: number,
): void {
  const spec = VEHICLE_SPECS[player.vehicleType];
  const pose = getPlayerWorldPose(player);
  playerCar.root.position.set(pose.x, pose.y, pose.z);
  playerCar.root.rotation.set(pose.pitch, pose.yaw, 0);
  playerCar.bodyPivot.rotation.set(player.pitch, 0, player.roll);

  const inTightSteerMode =
    player.inFreePlaza ||
    Boolean(
      player.icLocalState &&
        (player.icLocalState.crossDir !== 0 ||
          Math.abs(player.icLocalState.heading) > 0.04 ||
          player.laneOffset < -5.35 ||
          player.laneOffset > 4.85),
    );

  player.wheelSpinAngle -= (player.speedMs / spec.WHEEL_RADIUS_M) * dt;
  for (const w of playerCar.wheels) {
    w.rotation.x = player.wheelSpinAngle;
  }
  for (const pivot of playerCar.frontSteerPivots) {
    pivot.rotation.y = -player.steer * (inTightSteerMode ? 0.56 : 0.22);
  }
  if (playerCar.throttleGripPivot) {
    playerCar.throttleGripPivot.rotation.x = -player.smoothThrottle * 0.95;
  }
  if (playerCar.brakeLeverPivot) {
    playerCar.brakeLeverPivot.rotation.y = player.smoothBrake * 0.44;
  }
  if (playerCar.clutchLeverPivot) {
    playerCar.clutchLeverPivot.rotation.y = -(player.bikeGearClutchTimer > 0 ? 0.4 : 0);
  }
}

export function syncAttractCarTransform(
  player: PlayerRuntimeState,
  playerCar: PlayerCarRig,
  vehicleType: VehicleType,
  activeWeather: ActiveWeather,
  attractS: number,
  attractSpeedMs: number,
  brakePointLight: THREE.PointLight | null,
  exhaustFlashLight: THREE.PointLight | null,
  dt: number,
): void {
  const spec = VEHICLE_SPECS[vehicleType];
  const roadX = roadCenterX(attractS);
  const roadY = getSurfaceElevationAt(attractS, 0);
  const roadYaw = -Math.atan2(roadCenterDX(attractS), 1);
  const roadPitch = Math.atan(getSurfaceSlopeAt(attractS, 0));

  playerCar.root.position.set(roadX, roadY, -attractS);
  playerCar.root.rotation.set(roadPitch, roadYaw, 0);
  playerCar.bodyPivot.rotation.set(0, 0, 0);
  playerCar.exhaustFlameGroup.visible = false;
  playerCar.tailLightMaterial.emissiveIntensity = lightsOnIntensity(
    activeWeather,
    isTunnelAt(attractS),
  );
  if (brakePointLight) brakePointLight.intensity = 0;
  if (exhaustFlashLight) exhaustFlashLight.intensity = 0;

  player.wheelSpinAngle -= (attractSpeedMs / spec.WHEEL_RADIUS_M) * dt;
  for (const w of playerCar.wheels) {
    w.rotation.x = player.wheelSpinAngle;
  }
  for (const pivot of playerCar.frontSteerPivots) {
    pivot.rotation.y = 0;
  }
}

export function handleBarrierCollisionSystem(
  player: PlayerRuntimeState,
  input: InputState,
  world: HighwayWorld,
  audio: HighwayAudioEngine,
  side: -1 | 1,
  dt: number,
  isCurb: boolean,
): void {
  const spec = VEHICLE_SPECS[player.vehicleType];
  const intoWallVel = side < 0 ? Math.max(0, -player.latVel) : Math.max(0, player.latVel);
  const absSpeedMs = Math.abs(player.speedMs);
  const pressingIntoWall =
    (side < 0 && (input.left || player.latVel < -0.15)) ||
    (side > 0 && (input.right || player.latVel > 0.15));

  let contactX = 0;
  let contactY = 0;
  let contactZ = 0;
  if (player.jctState?.phase === 'viaduct') {
    const pose = sampleJctOverpassWorld(
      player.jctState.worldS,
      player.jctState.t,
      player.jctState.lateralOffset + side * spec.HALF_WIDTH_M,
    );
    contactX = pose.x;
    contactY = pose.y + 0.35;
    contactZ = pose.z;
  } else if (player.icLocalState && player.icLocalState.crossDir !== 0) {
    const pose = getPlayerWorldPose(player);
    const cosY = Math.cos(pose.yaw);
    const sinY = Math.sin(pose.yaw);
    contactX = pose.x + cosY * side * spec.HALF_WIDTH_M;
    contactY = pose.y + 0.35;
    contactZ = pose.z - sinY * side * spec.HALF_WIDTH_M;
  } else {
    const roadX = roadCenterX(player.s);
    const dx = roadCenterDX(player.s);
    const lenXZ = Math.hypot(dx, 1);
    const latOff = player.laneOffset + side * spec.HALF_WIDTH_M;
    contactX = roadX + (1 / lenXZ) * latOff;
    contactY = getSurfaceElevationAt(player.s, player.laneOffset) + 0.35;
    contactZ = -player.s + (dx / lenXZ) * latOff;
  }

  if (intoWallVel > 1.25) {
    const severity = Math.min(1, (intoWallVel - 0.8) / 6.2 + absSpeedMs / 150);
    audio.playImpact(severity, isCurb ? 'curb' : 'guardrail');
    player.cameraShake = Math.max(player.cameraShake, 0.22 + severity * 0.48);
    player.impactRollVel += -side * (1.2 + severity * 2.4);
    player.impactPitchVel += -0.6 - severity * 1.1;
    player.impactYawKick += -side * (0.045 + severity * 0.095);
    player.camImpactRoll += -side * (0.018 + severity * 0.036);
    player.impactShock = Math.max(player.impactShock, 0.16 + severity * 0.42);
    player.impactGripPenalty = Math.max(player.impactGripPenalty, 0.25 + severity * 0.35);
    player.latVel =
      -side * Math.max(1.1, intoWallVel * (player.vehicleType === 'bike' ? 0.46 : 0.36));
    player.speedMs *= 1 - Math.min(0.22, 0.025 + severity * 0.085);

    world.emitCollisionBurst(
      contactX,
      contactY,
      contactZ,
      -side,
      0,
      player.speedMs,
      severity,
      isCurb ? 'curb' : 'guardrail',
      false,
    );
  } else {
    player.latVel =
      side < 0 ? Math.max(0, -player.latVel * 0.25) : Math.min(0, -player.latVel * 0.25);
    if (pressingIntoWall && absSpeedMs > 6) {
      const scrapeStrength = Math.min(1, absSpeedMs / 58);
      player.scrapeAmount = Math.max(player.scrapeAmount, scrapeStrength);
      player.speedMs *= Math.max(0.85, 1 - 0.42 * dt);
      player.cameraShake = Math.max(player.cameraShake, 0.07 + scrapeStrength * 0.12);
      player.impactRollVel += -side * 0.22 * scrapeStrength;
      if (player.scrapeSparkTimer <= 0) {
        player.scrapeSparkTimer = 0.045;
        world.emitCollisionBurst(
          contactX,
          contactY,
          contactZ,
          -side,
          0,
          player.speedMs,
          0.35 + scrapeStrength * 0.35,
          isCurb ? 'curb' : 'guardrail',
          true,
        );
      }
    }
  }
}

export interface PlayerPhysicsContext {
  dt: number;
  player: PlayerRuntimeState;
  playerCar: PlayerCarRig;
  input: InputState;
  analogSteer: number | null;
  activeWeather: ActiveWeather;
  curRainAmount: number;
  crosswindForce: number;
  graphicsSettings: GraphicsSettings;
  isSoftwareGl: boolean;
  sameDirPool: TrafficVehicle[];
  world: HighwayWorld;
  audio: HighwayAudioEngine;
  brakePointLight: THREE.PointLight | null;
  exhaustFlashLight: THREE.PointLight | null;
  pushSafetyBanner: (msg: Omit<SafetyBannerMessage, 'id'>) => void;
  onResetTraffic: (baseS: number, minAheadM: number) => void;
  onStopRunning: () => void;
  onIcExitClear?: (summary: IcClearSummary) => void;
}

export function stepPlayerPhysicsSystem(ctx: PlayerPhysicsContext): PhysicsFrameResult {
  const {
    dt,
    player,
    playerCar,
    input,
    analogSteer,
    activeWeather,
    curRainAmount,
    crosswindForce,
    graphicsSettings,
    isSoftwareGl,
    sameDirPool,
    world,
    audio,
    brakePointLight,
    exhaustFlashLight,
    pushSafetyBanner,
    onResetTraffic,
    onStopRunning,
    onIcExitClear,
  } = ctx;

  const spec = VEHICLE_SPECS[player.vehicleType];
  const wCfg = WEATHER_CONFIG[activeWeather];
  const inViaduct = player.jctState?.phase === 'viaduct';
  const inJctHighway = player.jctState?.phase === 'highway';
  const inLocalRoad = Boolean(player.icLocalState);
  const inTunnel = !inViaduct && !inLocalRoad && isTunnelAt(player.s);
  const stormGripPenalty = Math.max(0, curRainAmount - 0.65) * 0.16;
  const roadFriction = inTunnel ? 1.02 : Math.max(0.56, wCfg.roadFriction - stormGripPenalty);

  const throttle = input.throttle ? 1 : 0;
  const brake = input.brake ? 1 : 0;
  player.smoothThrottle = THREE.MathUtils.damp(
    player.smoothThrottle,
    throttle,
    throttle > player.smoothThrottle ? 16 : 11,
    dt,
  );
  player.smoothBrake = THREE.MathUtils.damp(
    player.smoothBrake,
    brake,
    brake > player.smoothBrake ? 18 : 13,
    dt,
  );
  if (player.bikeGearClutchTimer > 0) {
    player.bikeGearClutchTimer = Math.max(0, player.bikeGearClutchTimer - dt);
  }

  const digitalSteer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const steerInput = digitalSteer !== 0 ? digitalSteer : (analogSteer ?? 0);

  let slipstream = false;
  if (!inViaduct && !player.inFreePlaza && player.speedMs > 5) {
    for (const tv of sameDirPool) {
      if (!tv.active) continue;
      const ds = tv.s - player.s;
      if (ds > 6 && ds < 55 && Math.abs(tv.laneOffset - player.laneOffset) < 1.85) {
        slipstream = true;
        break;
      }
    }
  }

  const preOffBounds =
    !player.jctState && !player.icLocalState
      ? getOffMainlineBounds(player.s, player.laneOffset)
      : null;

  // SA/PA Designated Bay Parking Check
  if (
    preOffBounds &&
    preOffBounds.inParkingBay &&
    preOffBounds.activeSa &&
    !player.isParked &&
    !player.isReversing &&
    throttle === 0 &&
    Math.abs(player.speedMs) < 1.15
  ) {
    player.isParked = true;
    player.speedMs = 0;
    player.latVel = 0;
    player.gear = 0;
    player.reverseHoldTimer = 0;
    if (player.saParkAwardedId !== preOffBounds.activeSa.id) {
      player.saParkAwardedId = preOffBounds.activeSa.id;
      player.score += 800;
      audio.playChime('park');
      pushSafetyBanner({
        title: `【${preOffBounds.activeSa.nameJa} 駐車完了！ +800pts】`,
        body: '緑の空き枠 [P] に駐車しました！構内は前後左右＆ハンドル旋回で自由に切り返しできます。',
        tone: 'humor',
      });
    }
  }

  // Release Parking on throttle or sustained reverse hold
  if (player.isParked) {
    if (throttle > 0) {
      player.isParked = false;
      player.isReversing = false;
      player.gear = 1;
      player.reverseHoldTimer = 0;
    } else if (brake > 0) {
      player.reverseHoldTimer += dt;
      if (player.reverseHoldTimer >= 0.2) {
        player.isParked = false;
        player.isReversing = true;
        player.gear = -1;
        player.reverseHoldTimer = 0;
      }
    } else {
      player.reverseHoldTimer = 0;
    }
  } else if (!player.isReversing) {
    if (player.speedMs <= 0.25 && brake > 0 && throttle === 0) {
      player.speedMs = 0;
      player.reverseHoldTimer += dt;
      if (player.reverseHoldTimer >= 0.26) {
        player.isReversing = true;
        player.gear = -1;
        player.reverseHoldTimer = 0;
      }
    } else {
      player.reverseHoldTimer = 0;
    }
  }

  let accelLong = 0;
  let absActive = false;
  let effectiveThrottle = 0;
  let brakeAudioAmt = 0;
  let brakeTailActive = false;

  if (player.isParked) {
    player.speedMs = 0;
    player.latVel = 0;
    player.gear = 0;
    player.rpm = THREE.MathUtils.damp(player.rpm, spec.IDLE_RPM, 10, dt);
    brakeTailActive = true;
  } else if (player.isReversing) {
    player.gear = -1;
    const MAX_REV_MS = (player.vehicleType === 'bike' ? 18 : 40) / 3.6;
    const absRevMs = Math.abs(Math.min(0, player.speedMs));
    const slopePitch = getPlayerWorldPose(player).pitch;
    const slopeGravity = spec.MASS_KG * 9.81 * Math.sin(slopePitch);
    const rollingDrag = spec.MASS_KG * 9.81 * spec.ROLLING_RESISTANCE;

    const revLimiter = Math.max(0, 1 - Math.pow(absRevMs / MAX_REV_MS, 2.2));
    const revDriveForce = brake * (-spec.MASS_KG * 4.5) * revLimiter;
    const forwardBrakeForce = throttle * (spec.MAX_BRAKE_FORCE_N * 0.85);
    const coastResistance = player.speedMs < -0.05 ? rollingDrag * 2.4 : 0;

    const netLongForce = revDriveForce + forwardBrakeForce + coastResistance - slopeGravity;
    accelLong = netLongForce / spec.MASS_KG;
    player.speedMs = THREE.MathUtils.clamp(player.speedMs + accelLong * dt, -MAX_REV_MS, 0.05);

    if (throttle > 0 && player.speedMs >= -0.3) {
      player.isReversing = false;
      player.gear = 1;
      player.speedMs = Math.max(0, player.speedMs);
    }

    const revTargetRpm =
      spec.IDLE_RPM + (Math.abs(player.speedMs) / MAX_REV_MS) * 3900 + brake * 550;
    player.rpm = THREE.MathUtils.damp(player.rpm, revTargetRpm, 12, dt);
    effectiveThrottle = brake * 0.55;
    brakeAudioAmt = throttle;
    brakeTailActive = throttle > 0.1 || brake > 0.1;
  } else {
    if (player.gear < 1) player.gear = 1;
    const speedMs = Math.max(0, player.speedMs);
    const speedKmh = speedMs * 3.6;
    const isBike = player.vehicleType === 'bike';

    let driveForce = 0;
    let regenOrEngineBrakeForce = 0;

    effectiveThrottle = throttle;
    if (speedKmh >= spec.MAX_SPEED_KMH - 0.5) {
      effectiveThrottle = 0;
    } else if (speedKmh > spec.MAX_SPEED_KMH - 6) {
      effectiveThrottle *= (spec.MAX_SPEED_KMH - speedKmh) / 6;
    }

    if (spec.IS_DIRECT_DRIVE) {
      player.gear = 1;
      player.shiftCutTimer = 0;
      const targetRpm = THREE.MathUtils.clamp(
        spec.IDLE_RPM + (speedMs / spec.MAX_SPEED_MS) * (spec.REDLINE_RPM - spec.IDLE_RPM),
        spec.IDLE_RPM,
        spec.REDLINE_RPM,
      );
      player.rpm = THREE.MathUtils.damp(player.rpm, targetRpm, 18, dt);

      const evPowerW = 205000;
      const baseForce =
        speedMs > 20 ? Math.min(spec.MAX_ENGINE_FORCE_N, evPowerW / speedMs) : spec.MAX_ENGINE_FORCE_N;
      driveForce = effectiveThrottle * baseForce * (slipstream ? 1.1 : 1.0);

      if (throttle === 0 && brake === 0 && speedMs > 1.0) {
        regenOrEngineBrakeForce = spec.MASS_KG * (0.55 + 0.4 * Math.min(1, speedMs / 30));
      }
    } else {
      const wheelAngular = speedMs / spec.WHEEL_RADIUS_M;
      const ratio = spec.GEAR_RATIOS[player.gear - 1] * spec.FINAL_DRIVE;
      let targetRpm = (wheelAngular * ratio * 60) / (2 * Math.PI);
      targetRpm = Math.max(spec.IDLE_RPM, Math.min(spec.REDLINE_RPM, targetRpm));

      const prevGear = player.gear;
      if (targetRpm >= spec.SHIFT_UP_RPM && player.gear < spec.GEAR_RATIOS.length && throttle > 0) {
        player.gear++;
      } else if (targetRpm <= spec.SHIFT_DOWN_RPM && player.gear > 1) {
        player.gear--;
      }
      if (player.gear !== prevGear && isBike) {
        player.bikeGearClutchTimer = 0.16;
      }
      if (player.gear > prevGear) {
        if (!isBike) {
          player.shiftCutTimer = 0.085;
        }
        if (graphicsSettings.particlesAndWind || graphicsSettings.headlightSpots) {
          player.shiftFlameTimer = 0.16;
        }
      }
      if (player.shiftCutTimer > 0) {
        player.shiftCutTimer = Math.max(0, player.shiftCutTimer - dt);
        effectiveThrottle *= 0.18;
      }
      player.rpm = THREE.MathUtils.damp(player.rpm, targetRpm, 12, dt);

      const rpmNorm = THREE.MathUtils.clamp(
        (player.rpm - spec.IDLE_RPM) / Math.max(1, spec.REDLINE_RPM - spec.IDLE_RPM),
        0,
        1,
      );
      const torqueCurve = isBike
        ? 0.68 + 0.45 * Math.sin(rpmNorm * Math.PI * 0.88)
        : 0.58 + 0.54 * Math.pow(Math.sin(rpmNorm * Math.PI * 0.85), 0.85);
      const gearMultiplier = isBike
        ? Math.min(2.15, spec.GEAR_RATIOS[player.gear - 1] / 1.4)
        : Math.min(2.35, spec.GEAR_RATIOS[player.gear - 1] / 1.12);

      driveForce =
        effectiveThrottle *
        spec.MAX_ENGINE_FORCE_N *
        torqueCurve *
        gearMultiplier *
        (slipstream ? 1.12 : 1.0);

      if (throttle === 0 && brake === 0 && speedMs > 1.0) {
        regenOrEngineBrakeForce = spec.MASS_KG * (0.14 + 0.24 * rpmNorm);
      }
    }

    const dragFactor = slipstream ? 0.78 : 1.0;
    const aeroDrag = 0.5 * spec.AIR_DENSITY * spec.DRAG_COEFF_AREA * speedMs * speedMs * dragFactor;
    const rollingDrag = spec.MASS_KG * 9.81 * spec.ROLLING_RESISTANCE;
    const slopePitch = getPlayerWorldPose(player).pitch;
    const slopeGravity = spec.MASS_KG * 9.81 * Math.sin(slopePitch);

    const downforce = spec.DOWNFORCE_COEFF * speedMs * speedMs;
    const normalForce = spec.MASS_KG * 9.81 + downforce;
    const maxTireForce = normalForce * roadFriction;

    const requestedBrake = brake * spec.MAX_BRAKE_FORCE_N;
    const actualBrake = Math.min(requestedBrake, maxTireForce);
    absActive = brake > 0.5 && requestedBrake > maxTireForce * 0.92 && speedKmh > 35;

    const netLongForce =
      driveForce - aeroDrag - rollingDrag - slopeGravity - actualBrake - regenOrEngineBrakeForce;
    accelLong = netLongForce / spec.MASS_KG;

    player.speedMs = THREE.MathUtils.clamp(
      player.speedMs + accelLong * dt,
      0,
      spec.MAX_SPEED_MS + 0.2,
    );

    brakeAudioAmt = brake;
    brakeTailActive =
      brake > 0.1 || (spec.IS_DIRECT_DRIVE && regenOrEngineBrakeForce > spec.MASS_KG * 0.75);
  }

  const absSpeedMs = Math.abs(player.speedMs);
  const curKmh = player.speedMs * 3.6;
  const curAbsKmh = absSpeedMs * 3.6;
  if (curKmh > player.maxSpeedKmh) player.maxSpeedKmh = curKmh;

  const heatGain = brake * THREE.MathUtils.clamp(curAbsKmh / 240, 0, 1.35) * 1.15;
  const coolingRate = 0.14 + (curAbsKmh / 300) * 0.45;
  player.brakeHeat = THREE.MathUtils.clamp(
    player.brakeHeat + (heatGain - player.brakeHeat * coolingRate) * dt,
    0,
    1,
  );

  player.distanceM += absSpeedMs * dt;

  if (!player.hit300Triggered && curKmh >= 298.5) {
    player.hit300Triggered = true;
    audio.playChime('alert');
    pushSafetyBanner({
      title: '【祝・300km/h到達】ゲーム内最高速リミッター作動！',
      body: '時速300kmは1秒で83.3m進む世界です。現実の高速道路（原則100km/h・指定区間のみ120km/h）では絶対にマネしないでください！',
      tone: 'humor',
    });
  }

  player.tipTimer -= dt;
  if (player.tipTimer <= 0) {
    player.tipTimer = 24;
    const tip = HUMOROUS_SAFETY_TIPS[player.tipIndex % HUMOROUS_SAFETY_TIPS.length];
    player.tipIndex++;
    pushSafetyBanner(tip);
  }

  const isBike = player.vehicleType === 'bike';
  const isReleasingOrCounter =
    Math.abs(steerInput) < 0.05 ||
    (Math.sign(steerInput) !== Math.sign(player.steer) && Math.abs(player.steer) > 0.05) ||
    Math.abs(steerInput) < Math.abs(player.steer);
  const steerLambda = isBike
    ? isReleasingOrCounter
      ? 18.0
      : 10.5
    : isReleasingOrCounter
      ? 10.5
      : 5.4;
  player.steer = THREE.MathUtils.damp(player.steer, steerInput, steerLambda, dt);
  const steerAbs = Math.abs(player.steer);
  const shapedSteer = isBike
    ? Math.sign(player.steer) * Math.pow(steerAbs, 1.12)
    : Math.sign(player.steer) * Math.pow(steerAbs, 1.25);

  const steerRollAuthority = isBike
    ? THREE.MathUtils.clamp(absSpeedMs / 3.2, 0.28, 1)
    : THREE.MathUtils.clamp(absSpeedMs / 8.5, 0, 1);
  const gripAfterCrash = 1 - player.impactGripPenalty * 0.48;
  const combinedGrip =
    (isBike ? 1.0 : Math.sqrt(Math.max(0.28, 1 - 0.52 * brake * brake))) * gripAfterCrash;

  if (!player.jctState && !player.icLocalState && !player.inFreePlaza) {
    const prof = getFacilityProfileAt(player.s);
    if (prof.isPlaza && player.laneOffset < prof.islandLeftX - 0.6) {
      player.inFreePlaza = true;
      player.plazaHeading = THREE.MathUtils.clamp(player.relYaw, -0.55, 0.55);
      player.latVel = 0;
    }
  }

  if (inViaduct && player.jctState) {
    const highSpeedStab = isBike
      ? THREE.MathUtils.lerp(1.0, 0.80, THREE.MathUtils.clamp((curAbsKmh - 110) / 190, 0, 1))
      : THREE.MathUtils.lerp(1.0, 0.66, THREE.MathUtils.clamp((curAbsKmh - 60) / 240, 0, 1));
    const maxLatSpeed =
      (isBike ? 10.8 : 7.4) * spec.STEER_AUTHORITY * Math.sqrt(roadFriction) * highSpeedStab * combinedGrip;
    const gustLatVel = !inTunnel && absSpeedMs > 4 ? crosswindForce * 0.42 : 0;
    const desiredLatVel = shapedSteer * steerRollAuthority * maxLatSpeed + gustLatVel;
    const latGripLambda =
      absSpeedMs < 0.25
        ? isBike
          ? 22
          : 18
        : isBike
          ? (Math.abs(desiredLatVel) < 0.2 ? 15.0 : 11.5) * roadFriction * gripAfterCrash
          : 4.8 * roadFriction * combinedGrip;
    player.latVel = THREE.MathUtils.damp(player.latVel, desiredLatVel, latGripLambda, dt);
    if (absSpeedMs < 0.08 && Math.abs(player.latVel) < 0.05) player.latVel = 0;

    const jctLen = getJctCurveLength();
    player.jctState.t += (player.speedMs * dt) / jctLen;
    player.jctState.lateralOffset += player.latVel * dt;

    const widenRaw = THREE.MathUtils.clamp((player.jctState.t - 0.04) / 0.14, 0, 1);
    const widenW = widenRaw * widenRaw * (3 - 2 * widenRaw);
    const flareRaw = THREE.MathUtils.clamp((player.jctState.t - 0.86) / 0.14, 0, 1);
    const flareW = flareRaw * flareRaw * (3 - 2 * flareRaw);
    const baseHalf = THREE.MathUtils.lerp(3.6, 4.25, widenW);
    const viaductLeftBound = THREE.MathUtils.lerp(-baseHalf, -8.375 + 0.35, flareW) + spec.HALF_WIDTH_M;
    const viaductRightBound = THREE.MathUtils.lerp(baseHalf, 7.325 - 0.35, flareW) - spec.HALF_WIDTH_M;
    if (player.jctState.lateralOffset < viaductLeftBound) {
      player.jctState.lateralOffset = viaductLeftBound;
      handleBarrierCollisionSystem(player, input, world, audio, -1, dt, false);
    } else if (player.jctState.lateralOffset > viaductRightBound) {
      player.jctState.lateralOffset = viaductRightBound;
      handleBarrierCollisionSystem(player, input, world, audio, 1, dt, false);
    }

    if (player.jctState.t < 0) {
      player.s = player.jctState.worldS - 106;
      player.laneOffset = THREE.MathUtils.clamp(-20.2 + player.jctState.lateralOffset, -24.5, -17.0);
      player.jctState = null;
    } else if (player.jctState.t >= 1.0) {
      const m = player.jctState.milestone;
      const overT = player.jctState.t - 1.0;
      const centerPose = sampleJctOverpassWorld(player.jctState.worldS, 1.0, 0);
      player.jctState.phase = 'highway';
      world.setJctBranch(m, centerPose);

      const fwdXZLen = Math.hypot(centerPose.fwdX, centerPose.fwdZ) || 1;
      const forwardProgressM = overT * jctLen * (-centerPose.fwdZ / fwdXZLen);
      player.s = -centerPose.z + forwardProgressM;
      player.laneOffset = THREE.MathUtils.clamp(
        player.jctState.lateralOffset,
        -8.375 + spec.HALF_WIDTH_M + 0.35,
        7.325 - spec.HALF_WIDTH_M - 0.35,
      );
      player.inFreePlaza = false;
      player.score += 500;
      audio.playChime('nearMiss');
      onResetTraffic(player.s, 230);
      pushSafetyBanner({
        title: `【${m.nameJa} 連絡道進入！ +500pts】`,
        body: `${m.branchNameJa} 方面へ接続する 5.0km JCT連絡自動車道へ進入しました！終点ゲートまで 5km 走れます。`,
        tone: 'info',
      });
    }
  } else if (player.inFreePlaza) {
    const steerAngleRad = -shapedSteer * (isBike ? 0.66 : 0.62);
    const effectiveWheelbase = isBike ? 1.55 : spec.WHEELBASE_M;
    const yawRate = steerAngleRad * (player.speedMs / effectiveWheelbase) * 1.15;
    player.plazaHeading += yawRate * dt;
    if (player.plazaHeading > Math.PI) player.plazaHeading -= Math.PI * 2;
    if (player.plazaHeading < -Math.PI) player.plazaHeading += Math.PI * 2;

    const roadLenFactor = Math.hypot(roadCenterDX(player.s), 1);
    const dS = (Math.cos(player.plazaHeading) * player.speedMs * dt) / roadLenFactor;
    const dLane = -Math.sin(player.plazaHeading) * player.speedMs * dt;
    player.s += dS;
    player.laneOffset += dLane;
    player.latVel = 0;

    const prof = getFacilityProfileAt(player.s);
    if (prof.milestone && (prof.milestone.type === 'sa' || prof.milestone.type === 'pa')) {
      const isSa = prof.milestone.type === 'sa';
      const leftCurb = prof.outerX + spec.HALF_WIDTH_M + 0.45;
      const rightCurb = prof.islandLeftX - spec.HALF_WIDTH_M - 0.55;

      if (player.laneOffset < leftCurb) {
        player.laneOffset = leftCurb;
        if (absSpeedMs > 2.0) {
          const sev = Math.min(0.65, absSpeedMs / 18);
          audio.playImpact(sev, 'curb');
          player.cameraShake = Math.max(player.cameraShake, 0.14 + sev * 0.25);
          player.impactRollVel += 1.1;
          player.speedMs *= 0.7;
        }
      } else if (player.laneOffset > rightCurb) {
        player.laneOffset = rightCurb;
        if (absSpeedMs > 2.0) {
          const sev = Math.min(0.65, absSpeedMs / 18);
          audio.playImpact(sev, 'curb');
          player.cameraShake = Math.max(player.cameraShake, 0.14 + sev * 0.25);
          player.impactRollVel -= 1.1;
          player.speedMs *= 0.7;
        }
      }

      const entryMinS = player.s - prof.ds - (isSa ? 78 : 58);
      if (prof.ds < -(isSa ? 78 : 58) && dS < 0) {
        player.s = entryMinS;
        if (absSpeedMs > 2.0) {
          audio.playImpact(0.25, 'curb');
          player.impactPitchVel -= 1.2;
          player.speedMs *= 0.6;
        }
      } else if (prof.ds > (isSa ? 76 : 56) && dS > 0) {
        player.inFreePlaza = false;
        player.relYaw = THREE.MathUtils.clamp(player.plazaHeading, -0.55, 0.55);
        player.latVel = -Math.sin(player.relYaw) * player.speedMs;
        player.plazaHeading = 0;
      }
    } else {
      player.inFreePlaza = false;
      player.relYaw = THREE.MathUtils.clamp(player.plazaHeading, -0.55, 0.55);
      player.plazaHeading = 0;
    }
  } else if (inLocalRoad && player.icLocalState) {
    const icState = player.icLocalState;
    player.inStoreInterior = false;
    player.activeStoreNameJa = '';
    const minLocalS = getIcLocalStartS() + 0.5;
    const steerAngleRad = -shapedSteer * (isBike ? 0.68 : 0.64);
    const effectiveWheelbase = isBike ? 1.55 : spec.WHEELBASE_M;

    const triggerIcClear = (isCrossStreetClear: boolean) => {
      if (Math.abs(icState.worldS - player.icClearTriggeredForS) <= 300) return;
      player.icClearTriggeredForS = icState.worldS;
      const m = icState.milestone;
      player.score += 1500;
      audio.playChime('nearMiss');
      onStopRunning();
      onIcExitClear?.({
        kind: 'ic',
        icName: m.nameJa,
        branchName: isCrossStreetClear ? `${m.branchNameJa}（交差道路クリア）` : m.branchNameJa,
        distanceKm: player.distanceM / 1000,
        maxSpeedKmh: player.maxSpeedKmh,
        overtakeCount: player.overtakeCount,
        nearMissCount: player.nearMissCount,
        score: player.score,
        icLocalCompleted: true,
      });
    };

    if (icState.crossDir !== 0 && icState.turnedSigS !== null) {
      const sigS = icState.turnedSigS;
      const yawRate = steerAngleRad * (player.speedMs / effectiveWheelbase) * 1.16;
      icState.heading += yawRate * dt;
      if (icState.heading > Math.PI) icState.heading -= Math.PI * 2;
      if (icState.heading < -Math.PI) icState.heading += Math.PI * 2;

      const dS = Math.cos(icState.heading) * player.speedMs * dt;
      const dCross = -Math.sin(icState.heading) * player.speedMs * dt;
      player.s += dS;
      icState.crossOffsetM += dCross;
      player.laneOffset = icState.crossOffsetM;
      player.latVel = 0;

      const absCross = Math.abs(icState.crossOffsetM);
      const entryBlend = THREE.MathUtils.clamp((absCross - 5.4) / 3.0, 0, 1);
      const halfCrossCorridor = THREE.MathUtils.lerp(7.35, 5.25, entryBlend) - spec.HALF_WIDTH_M;
      const crossHeadingTarget = -icState.crossDir * (Math.PI * 0.5);

      if (player.s < sigS - halfCrossCorridor) {
        player.s = sigS - halfCrossCorridor;
        if (absSpeedMs > 2.2) {
          handleBarrierCollisionSystem(
            player,
            input,
            world,
            audio,
            icState.crossDir < 0 ? 1 : -1,
            dt,
            true,
          );
          icState.heading = THREE.MathUtils.damp(icState.heading, crossHeadingTarget, 3.2, dt);
        }
      } else if (player.s > sigS + halfCrossCorridor) {
        player.s = sigS + halfCrossCorridor;
        if (absSpeedMs > 2.2) {
          handleBarrierCollisionSystem(
            player,
            input,
            world,
            audio,
            icState.crossDir < 0 ? -1 : 1,
            dt,
            true,
          );
          icState.heading = THREE.MathUtils.damp(icState.heading, crossHeadingTarget, 3.2, dt);
        }
      }

      if (icState.crossOffsetM >= -5.2 && icState.crossOffsetM <= 4.7) {
        const cosH = Math.cos(icState.heading);
        if (Math.abs(cosH) > 0.72) {
          const roadYaw = -Math.atan2(roadCenterDX(sigS), 1);
          const cosY = Math.cos(roadYaw);
          const sinY = Math.sin(roadYaw);
          const lx = icState.crossOffsetM;
          const lz = sigS - player.s;
          const wx = roadCenterX(sigS) + lx * cosY + lz * sinY;
          const wz = -sigS - lx * sinY + lz * cosY;
          player.s = Math.max(minLocalS, -wz);
          player.laneOffset = THREE.MathUtils.clamp(wx - roadCenterX(player.s), -5.3, 4.8);
          icState.crossDir = 0;
          icState.turnedSigS = null;
          icState.crossOffsetM = 0;
        }
      } else if (icState.crossOffsetM < -5.8) {
        icState.crossDir = -1;
      } else if (icState.crossOffsetM > 5.3) {
        icState.crossDir = 1;
      }

      if (absCross >= 196) {
        icState.crossOffsetM = Math.sign(icState.crossOffsetM) * 196;
        player.laneOffset = icState.crossOffsetM;
        player.speedMs = 0;
        triggerIcClear(true);
      }
    } else {
      const sigInfo = getIcLocalSignalInfo(player.s);
      if (sigInfo && sigInfo.ds < -10 && sigInfo.ds > -36 && icState.lastPromptSigS !== sigInfo.sigS) {
        icState.lastPromptSigS = sigInfo.sigS;
        if (sigInfo.dist >= IC_LOCAL_LENGTH_M) {
          pushSafetyBanner({
            title: `【終点信号交差点（${sigInfo.dist}m地点）】左折・右折・直進が可能`,
            body: 'そのまま直進でゴール、または左右へ曲がって交差道路へ進むこともできます！',
            tone: 'info',
          });
        } else {
          pushSafetyBanner({
            title: `【信号交差点（${sigInfo.dist}m地点）】左折・右折OK！`,
            body: '交差点内で左右にハンドルを切ると交差道路へ曲がれます（直進で次の信号へ）。',
            tone: 'info',
          });
        }
      }

      const inTurnBox = Boolean(sigInfo && Math.abs(sigInfo.ds) <= 8.8);
      const localStartS = getIcLocalStartS();
      const uLocal = player.s - localStartS;
      const onStoreApronSide =
        player.laneOffset < -5.35
          ? -1
          : player.laneOffset > 4.85
            ? 1
            : 0;
      const inStoreLotMode = !inTurnBox && onStoreApronSide !== 0;

      if (inTurnBox && sigInfo) {
        const yawRate = steerAngleRad * (player.speedMs / effectiveWheelbase) * 1.18;
        icState.heading += yawRate * dt;
        if (icState.heading > Math.PI) icState.heading -= Math.PI * 2;
        if (icState.heading < -Math.PI) icState.heading += Math.PI * 2;
        if (Math.abs(shapedSteer) < 0.04 && Math.abs(icState.heading) < 0.28) {
          icState.heading = THREE.MathUtils.damp(icState.heading, 0, 6.5, dt);
        }

        player.s = Math.max(minLocalS, player.s + Math.cos(icState.heading) * player.speedMs * dt);
        player.laneOffset += -Math.sin(icState.heading) * player.speedMs * dt;
        player.latVel = 0;

        const dsNow = player.s - sigInfo.sigS;
        const canEnterCrossArm = Math.abs(dsNow) <= 6.8;
        const latchCross = (dir: -1 | 1) => {
          const sigS = sigInfo.sigS;
          const roadYaw = -Math.atan2(roadCenterDX(sigS), 1);
          const cosY = Math.cos(roadYaw);
          const sinY = Math.sin(roadYaw);
          const dxW = roadCenterX(player.s) + player.laneOffset - roadCenterX(sigS);
          const dzW = -player.s - -sigS;
          const lx = cosY * dxW - sinY * dzW;
          const lz = sinY * dxW + cosY * dzW;
          icState.crossDir = dir;
          icState.turnedSigS = sigS;
          icState.crossOffsetM = lx;
          player.s = sigS - lz;
          player.laneOffset = lx;
          pushSafetyBanner({
            title: `【信号交差点 ${dir < 0 ? '左折' : '右折'}進入】`,
            body: `${icState.milestone.branchNameJa} の交差道路を走行中！突き当たりで一般道クリアとなります。`,
            tone: 'info',
          });
        };

        if (canEnterCrossArm && player.laneOffset < -5.8) {
          latchCross(-1);
        } else if (canEnterCrossArm && player.laneOffset > 5.3) {
          latchCross(1);
        } else if (!canEnterCrossArm) {
          const leftBound = -5.45 + spec.HALF_WIDTH_M;
          const rightBound = 4.95 - spec.HALF_WIDTH_M;
          if (player.laneOffset < leftBound) {
            player.laneOffset = leftBound;
            handleBarrierCollisionSystem(player, input, world, audio, -1, dt, true);
          } else if (player.laneOffset > rightBound) {
            player.laneOffset = rightBound;
            handleBarrierCollisionSystem(player, input, world, audio, 1, dt, true);
          }
        }
      } else if (inStoreLotMode) {
        const yawRate = steerAngleRad * (player.speedMs / effectiveWheelbase) * 1.22;
        icState.heading += yawRate * dt;
        if (icState.heading > Math.PI) icState.heading -= Math.PI * 2;
        if (icState.heading < -Math.PI) icState.heading += Math.PI * 2;

        const roadLenFactor = Math.hypot(roadCenterDX(player.s), 1);
        player.s = Math.max(
          minLocalS,
          player.s + (Math.cos(icState.heading) * player.speedMs * dt) / roadLenFactor,
        );
        player.laneOffset += -Math.sin(icState.heading) * player.speedMs * dt;
        player.latVel = 0;

        const uAfter = player.s - localStartS;
        const lotSlot = findStoreSlotByUAndSide(uAfter, onStoreApronSide, 6.0);
        if (lotSlot) {
          const storeSpec = STORE_INTERIOR_SPECS[lotSlot.type];
          const anchorOff = getStoreAnchorOffset(lotSlot.side);
          let locX = -lotSlot.side * (player.laneOffset - anchorOff);
          let locZ = lotSlot.side * (uAfter - lotSlot.uCenter);
          const rCar = Math.max(0.75, spec.HALF_WIDTH_M * 0.92);
          let hitObstacle = false;

          if (locX < storeSpec.backWallX + rCar) {
            locX = storeSpec.backWallX + rCar;
            hitObstacle = true;
          }
          const maxLotZ = storeSpec.lotHalfZ - rCar;
          if (locZ < -maxLotZ) {
            locZ = -maxLotZ;
            hitObstacle = true;
          } else if (locZ > maxLotZ) {
            locZ = maxLotZ;
            hitObstacle = true;
          }

          if (locX > 13.4) {
            const mouthZ = Math.max(2.0, lotSlot.halfSpanZ - 1.15 - rCar);
            if (locZ < -mouthZ) {
              locZ = -mouthZ;
              hitObstacle = true;
            } else if (locZ > mouthZ) {
              locZ = mouthZ;
              hitObstacle = true;
            }
          }

          const resolveCircleVsAabb = (minX: number, maxX: number, minZ: number, maxZ: number) => {
            const qx = THREE.MathUtils.clamp(locX, minX, maxX);
            const qz = THREE.MathUtils.clamp(locZ, minZ, maxZ);
            const dx = locX - qx;
            const dz = locZ - qz;
            const distSq = dx * dx + dz * dz;
            if (distSq >= rCar * rCar) return;
            hitObstacle = true;
            if (distSq > 1e-6) {
              const dist = Math.sqrt(distSq);
              const push = rCar - dist;
              locX += (dx / dist) * push;
              locZ += (dz / dist) * push;
            } else {
              const penLeft = Math.abs(locX - minX);
              const penRight = Math.abs(maxX - locX);
              const penNegZ = Math.abs(locZ - minZ);
              const penPosZ = Math.abs(maxZ - locZ);
              const minPen = Math.min(penLeft, penRight, penNegZ, penPosZ);
              if (minPen === penLeft) locX = minX - rCar;
              else if (minPen === penRight) locX = maxX + rCar;
              else if (minPen === penNegZ) locZ = minZ - rCar;
              else locZ = maxZ + rCar;
            }
          };

          for (let ci = 0; ci < storeSpec.colliders.length; ci++) {
            const box = storeSpec.colliders[ci];
            resolveCircleVsAabb(box.minX, box.maxX, box.minZ, box.maxZ);
          }

          for (let pi = 0; pi < storeSpec.parkedCars.length; pi++) {
            const pc = storeSpec.parkedCars[pi];
            const isKei = pc.kind === 'kei';
            const carHW = isKei ? 0.78 : 0.92;
            const carHL = isKei ? 1.78 : 2.28;
            const cosP = Math.abs(Math.cos(pc.rotY));
            const sinP = Math.abs(Math.sin(pc.rotY));
            const hx = cosP * carHW + sinP * carHL;
            const hz = sinP * carHW + cosP * carHL;
            resolveCircleVsAabb(pc.locX - hx, pc.locX + hx, pc.locZ - hz, pc.locZ + hz);
          }

          player.s = localStartS + lotSlot.uCenter + lotSlot.side * locZ;
          player.laneOffset = anchorOff - lotSlot.side * locX;

          if (hitObstacle && absSpeedMs > 1.8) {
            const sev = Math.min(0.6, absSpeedMs / 16);
            audio.playImpact(sev, 'curb');
            player.cameraShake = Math.max(player.cameraShake, 0.12 + sev * 0.24);
            player.impactPitchVel -= 0.75;
            player.speedMs *= 0.65;
          }

          const insideBuilding =
            locX <= storeSpec.facadeX - 0.15 &&
            locX >= storeSpec.backWallX &&
            Math.abs(locZ) <= storeSpec.sideWallHalfZ;
          player.inStoreInterior = insideBuilding;
          player.activeStoreNameJa = insideBuilding ? storeSpec.nameJa : '';

          if (insideBuilding) {
            const storeKey = `store-${lotSlot.uCenter}-${lotSlot.side}`;
            if (player.lastAnnouncedMilestoneId !== storeKey) {
              player.lastAnnouncedMilestoneId = storeKey;
              pushSafetyBanner({
                title: `【${storeSpec.nameJa}（${storeSpec.categoryJa}）店内進入】`,
                body: '店内の売り場やカウンターの合間を通過・Uターンできます！',
                tone: 'humor',
              });
            }
          }
        } else {
          player.laneOffset = onStoreApronSide < 0 ? -5.3 : 4.8;
        }
      } else {
        icState.heading = THREE.MathUtils.damp(icState.heading, 0, 9.5, dt);
        const maxLatSpeed =
          (isBike ? 10.2 : 6.8) * spec.STEER_AUTHORITY * Math.sqrt(roadFriction) * combinedGrip;
        const gustLatVel = absSpeedMs > 4 ? crosswindForce * 0.35 : 0;
        const desiredLatVel = shapedSteer * steerRollAuthority * maxLatSpeed + gustLatVel;
        const latGripLambda =
          absSpeedMs < 0.25
            ? isBike
              ? 22
              : 18
            : isBike
              ? (Math.abs(desiredLatVel) < 0.2 ? 15.0 : 11.5) * roadFriction
              : 5.5 * roadFriction * combinedGrip;
        player.latVel = THREE.MathUtils.damp(player.latVel, desiredLatVel, latGripLambda, dt);
        if (absSpeedMs < 0.08 && Math.abs(player.latVel) < 0.05) {
          player.latVel = 0;
        }
        player.s = Math.max(minLocalS, player.s + player.speedMs * dt);
        player.laneOffset += player.latVel * dt;

        const leftBound = -5.45 + spec.HALF_WIDTH_M;
        const rightBound = 4.95 - spec.HALF_WIDTH_M;
        if (player.laneOffset < leftBound) {
          const apronSlotL = findStoreSlotByUAndSide(uLocal, -1, -1.2);
          if (apronSlotL) {
            player.laneOffset = -5.42;
            icState.heading = THREE.MathUtils.clamp(
              -player.latVel / Math.max(4, absSpeedMs),
              0.22,
              0.75,
            );
          } else {
            player.laneOffset = leftBound;
            handleBarrierCollisionSystem(player, input, world, audio, -1, dt, true);
          }
        } else if (player.laneOffset > rightBound) {
          const apronSlotR = findStoreSlotByUAndSide(uLocal, 1, -1.2);
          if (apronSlotR) {
            player.laneOffset = 4.92;
            icState.heading = THREE.MathUtils.clamp(
              -player.latVel / Math.max(4, absSpeedMs),
              -0.75,
              -0.22,
            );
          } else {
            player.laneOffset = rightBound;
            handleBarrierCollisionSystem(player, input, world, audio, 1, dt, true);
          }
        }
      }

      if (icState.crossDir === 0 && player.s >= getIcLocalEndS() + 12) {
        triggerIcClear(false);
      }
    }
  } else {
    player.inStoreInterior = false;
    player.activeStoreNameJa = '';
    const highSpeedStab = isBike
      ? THREE.MathUtils.lerp(1.0, 0.80, THREE.MathUtils.clamp((curAbsKmh - 110) / 190, 0, 1))
      : THREE.MathUtils.lerp(1.0, 0.66, THREE.MathUtils.clamp((curAbsKmh - 60) / 240, 0, 1));
    const maxLatSpeed =
      (isBike ? 10.8 : 7.4) * spec.STEER_AUTHORITY * Math.sqrt(roadFriction) * highSpeedStab * combinedGrip;
    const gustLatVel = !inTunnel && absSpeedMs > 4 ? crosswindForce * 0.42 : 0;
    const desiredLatVel = shapedSteer * steerRollAuthority * maxLatSpeed + gustLatVel;

    const dsStep = 2.0;
    const dx1 = roadCenterDX(player.s);
    const dx2 = roadCenterDX(player.s + dsStep);
    const curvature = (dx2 - dx1) / dsStep;
    const centrifugalPush = curvature * player.speedMs * absSpeedMs * (isBike ? 0.10 : 0.24);

    const latGripLambda =
      absSpeedMs < 0.25
        ? isBike
          ? 22
          : 18
        : isBike
          ? (Math.abs(desiredLatVel) < 0.2 ? 15.0 : 11.5) * roadFriction
          : 4.8 * roadFriction * combinedGrip;
    player.latVel = THREE.MathUtils.damp(
      player.latVel,
      desiredLatVel - centrifugalPush * 0.2,
      latGripLambda,
      dt,
    );
    if (absSpeedMs < 0.08 && Math.abs(player.latVel) < 0.05) {
      player.latVel = 0;
    }

    const minBranchS = inJctHighway ? getJctBranchStartS() + 0.5 : 5;
    const roadLenFactor = Math.hypot(roadCenterDX(player.s), 1);
    player.s = Math.max(minBranchS, player.s + (player.speedMs * dt) / roadLenFactor);
    player.laneOffset += player.latVel * dt;

    if (inJctHighway && player.jctState) {
      const leftBound = -8.375 + spec.HALF_WIDTH_M + 0.35;
      const rightBound = 7.325 - spec.HALF_WIDTH_M - 0.35;

      if (player.laneOffset < leftBound) {
        player.laneOffset = leftBound;
        handleBarrierCollisionSystem(player, input, world, audio, -1, dt, false);
      } else if (player.laneOffset > rightBound) {
        player.laneOffset = rightBound;
        handleBarrierCollisionSystem(player, input, world, audio, 1, dt, false);
      }

      if (
        player.s >= getJctBranchEndS() &&
        Math.abs(player.jctState.worldS - player.jctClearTriggeredForS) > 300
      ) {
        player.jctClearTriggeredForS = player.jctState.worldS;
        const m = player.jctState.milestone;
        player.score += 2500;
        audio.playChime('nearMiss');
        onStopRunning();
        onIcExitClear?.({
          kind: 'jct',
          icName: m.nameJa,
          branchName: m.branchNameJa,
          distanceKm: player.distanceM / 1000,
          maxSpeedKmh: player.maxSpeedKmh,
          overtakeCount: player.overtakeCount,
          nearMissCount: player.nearMissCount,
          score: player.score,
          jctBranchCompleted: true,
        });
      }
    } else {
      if (player.s >= 21000 && player.s < 46200 && player.lastZoneAnnounced === 'none') {
        player.lastZoneAnnounced = 'kanagawa-unopened';
        pushSafetyBanner({
          title: '【新秦野IC〜新御殿場IC 事業中区間へ】',
          body: '現実では開通予定の山北スマートIC・小山PA（仮称）区間をゲーム先行開通で連続走行中！',
          tone: 'info',
        });
      } else if (player.s >= 53300 && player.s < 198000 && player.lastZoneAnnounced !== 'gotenba-120') {
        player.lastZoneAnnounced = 'gotenba-120';
        pushSafetyBanner({
          title: '【御殿場JCT(KP53.3) 通過 → 現実120km/h指定区間】',
          body: 'ここから浜松いなさJCT(KP198.0)までの約145kmは現実の新東名でも最高120km/h指定区間です！',
          tone: 'info',
        });
      } else if (player.s >= 198000 && player.lastZoneAnnounced !== 'aichi-100') {
        player.lastZoneAnnounced = 'aichi-100';
        pushSafetyBanner({
          title: '【愛知県区間進入(KP198.0〜)】終点・豊田東JCTへ',
          body: '120km/h指定区間を抜けて愛知県区間（原則100km/h）へ！新城IC・岡崎SAを経てKP253.2豊田東JCTへ向かいます。',
          tone: 'info',
        });
      }

      const offBounds = getOffMainlineBounds(player.s, player.laneOffset);
      const {
        leftBound: rawLeftBound,
        rightBound: rawRightBound,
        inSaApron,
        inMergeLane,
        inIcRamp,
        inJctRamp,
        activeSa,
        activeIc,
        activeJct,
        icDs,
        jctDs,
      } = offBounds;

      const widthMarginDelta = spec.HALF_WIDTH_M - 0.94;
      const leftBound = rawLeftBound + widthMarginDelta;
      const rightBound = rawRightBound - widthMarginDelta;

      const nextM = getNextMilestoneAhead(player.s);
      if (nextM.distM < 520 && nextM.milestone.id !== player.lastAnnouncedMilestoneId) {
        player.lastAnnouncedMilestoneId = nextM.milestone.id;
        const distRounded = Math.round(nextM.distM / 10) * 10;
        if (nextM.milestone.type === 'sa') {
          pushSafetyBanner({
            title: `【あと${distRounded}m】${nextM.milestone.nameJa}（SA入口・左へ）`,
            body: `${nextM.milestone.featureJa}。構内は自由走行で駐車枠 [P] に停められます！`,
            tone: 'info',
          });
        } else if (nextM.milestone.type === 'pa') {
          pushSafetyBanner({
            title: `【あと${distRounded}m】${nextM.milestone.nameJa}（PA入口・左へ）`,
            body: `${nextM.milestone.featureJa}。構内は前後左右＆バックで自由に駐車できます！`,
            tone: 'info',
          });
        } else if (nextM.milestone.type === 'ic') {
          pushSafetyBanner({
            title: `【IC出口・ゴール可能】あと${distRounded}m：${nextM.milestone.nameJa}`,
            body: `左ランプ（4レーン ETC/一般料金所）を通過すると ${nextM.milestone.nameJa} ゴールクリア！本線直進もOK`,
            tone: 'humor',
          });
        } else if (nextM.milestone.type === 'jct') {
          pushSafetyBanner({
            title: `【JCT分岐・5km走行可】あと${distRounded}m：${nextM.milestone.nameJa}`,
            body: `左ランプへ進入すると ${nextM.milestone.routeCode}（${nextM.milestone.branchNameJa}）高架＆5km連絡道を走れます！`,
            tone: 'info',
          });
        }
      }

      if (inJctRamp && activeJct && jctDs >= -105) {
        const jctWorldS = player.s - jctDs;
        player.jctState = {
          milestone: activeJct,
          phase: 'viaduct',
          worldS: jctWorldS,
          t: Math.max(0, (jctDs + 105) / getJctCurveLength()),
          lateralOffset: THREE.MathUtils.clamp(player.laneOffset + 20.2, -3.0, 3.0),
        };
        pushSafetyBanner({
          title: `【JCT高架ランプ進入】${activeJct.nameJa}`,
          body: `${activeJct.branchNameJa} 方面高架を通過後、5.0km のJCT連絡自動車道へ合流します！`,
          tone: 'info',
        });
      }

      if (inIcRamp && activeIc && icDs >= 42 && Math.abs(player.s - player.icTollPassedForS) > 300) {
        player.icTollPassedForS = player.s;
        player.score += 500;
        audio.playChime('nearMiss');
        pushSafetyBanner({
          title: `【${activeIc.nameJa} 料金所通過！ +500pts】`,
          body: `そのまま前方のアンダーパスを抜けて ${activeIc.branchNameJa} 一般道(1.0km)を走行できます！`,
          tone: 'info',
        });
      }

      if (inIcRamp && activeIc && icDs >= 206) {
        const icWorldS = activeIc.sPos;
        const curRoadX = roadCenterX(player.s);
        const exitX = curRoadX - 65.0;
        const exitY = roadElevationY(player.s);
        const dx = roadCenterDX(player.s);
        const dy = roadElevationDY(player.s);
        const tLen = Math.hypot(dx, dy, 1) || 1;
        world.setIcLocalBranch(activeIc, {
          x: exitX,
          y: exitY,
          z: -player.s,
          fwdX: dx / tLen,
          fwdY: dy / tLen,
          fwdZ: -1 / tLen,
        });
        player.icLocalState = {
          milestone: activeIc,
          worldS: icWorldS,
          startS: player.s,
          heading: 0,
          turnedSigS: null,
          crossOffsetM: 0,
          crossDir: 0,
          lastPromptSigS: -1,
        };
        player.laneOffset = THREE.MathUtils.clamp(player.laneOffset + 65.0, -5.2, 4.1);
        player.inFreePlaza = false;
        onResetTraffic(player.s, 65);
        pushSafetyBanner({
          title: `【${activeIc.branchNameJa} 一般道へ合流】`,
          body: `ここから ${(IC_LOCAL_LENGTH_M / 1000).toFixed(1)}km の一般道（片側1車線・対向車・右左折できる信号交差点）を走行できます！`,
          tone: 'info',
        });
      }

      if (inSaApron && activeSa) {
        player.wasInSaApron = true;
        if (player.saRestAwardedId !== activeSa.id && curKmh < 115) {
          player.saRestAwardedId = activeSa.id;
          const bonusPts = activeSa.type === 'pa' ? 350 : 500;
          player.score += bonusPts;
          audio.playChime('nearMiss');
          pushSafetyBanner({
            title: activeSa.restBonusTitleJa ?? `【${activeSa.nameJa} 入庫】休憩ボーナス +${bonusPts}pts！`,
            body:
              activeSa.restBonusBodyJa ??
              '構内では通常車のように前後左右＆バックで自由に移動・駐車(+800pts)できます！',
            tone: 'humor',
          });
        }
      } else if (player.wasInSaApron && !inSaApron && !inMergeLane && !activeSa) {
        player.wasInSaApron = false;
        pushSafetyBanner({
          title: '【本線合流完了】E1A 新東名 本線へ復帰',
          body: '加速車線からのスムーズな合流ありがとうございます！本線のリアルな交通フローに合わせて走行しましょう。',
          tone: 'info',
        });
      }

      if (player.laneOffset < leftBound) {
        player.laneOffset = leftBound;
        handleBarrierCollisionSystem(player, input, world, audio, -1, dt, false);
      } else if (player.laneOffset > rightBound) {
        player.laneOffset = rightBound;
        handleBarrierCollisionSystem(player, input, world, audio, 1, dt, false);
      }

      if (player.s >= ROUTE_TOTAL_LENGTH_M && Math.abs(player.s - player.icClearTriggeredForS) > 300) {
        player.icClearTriggeredForS = player.s;
        player.s = ROUTE_TOTAL_LENGTH_M;
        player.speedMs = 0;
        player.latVel = 0;
        player.score += 5000;
        audio.playChime('nearMiss');
        onStopRunning();
        onIcExitClear?.({
          kind: 'jct',
          icName: '豊田東JCT（新東名 全線走破）',
          branchName: '海老名南JCT(KP0.0)〜豊田東JCT(KP253.2) 全33施設・253.2km完走',
          distanceKm: player.distanceM / 1000,
          maxSpeedKmh: player.maxSpeedKmh,
          overtakeCount: player.overtakeCount,
          nearMissCount: player.nearMissCount,
          score: player.score,
          routeCompleted: true,
        });
      }
    }
  }

  player.impactPitchVel = THREE.MathUtils.damp(player.impactPitchVel, 0, 7.5, dt);
  player.impactRollVel = THREE.MathUtils.damp(player.impactRollVel, 0, 7.0, dt);
  player.impactYawKick = THREE.MathUtils.damp(player.impactYawKick, 0, 8.5, dt);

  const icTurning = Boolean(
    player.icLocalState &&
      (player.icLocalState.crossDir !== 0 || Math.abs(player.icLocalState.heading) > 0.015),
  );

  if (player.inFreePlaza) {
    player.relYaw = player.plazaHeading;
  } else if (icTurning && player.icLocalState) {
    player.relYaw = player.icLocalState.heading + player.impactYawKick;
  } else {
    const yawReverseSign = player.speedMs >= -0.05 ? 1 : -1;
    const targetRelYaw =
      (isBike
        ? -player.latVel * 0.018 * yawReverseSign
        : Math.atan2(-player.latVel, Math.max(8.5, absSpeedMs)) * 0.88 * yawReverseSign) +
      player.impactYawKick;
    player.relYaw = THREE.MathUtils.damp(player.relYaw, targetRelYaw, 10, dt);
  }

  const targetPitch = (accelLong / 9.81) * (isBike ? 0.036 : 0.022) + player.impactPitchVel * 0.024;
  const targetRoll =
    (isBike
      ? -(player.inFreePlaza || icTurning
          ? THREE.MathUtils.clamp(shapedSteer * (player.speedMs / 6), -1, 1)
          : THREE.MathUtils.clamp(
              shapedSteer * steerRollAuthority * 0.68 + (player.latVel / 7.2) * 0.32,
              -1,
              1,
            )) * spec.MAX_ROLL_RAD
      : (player.latVel / 6.5) * spec.MAX_ROLL_RAD) +
    player.impactRollVel * (isBike ? 0.055 : 0.032);
  player.pitch = THREE.MathUtils.damp(player.pitch, targetPitch, 9, dt);
  player.roll = THREE.MathUtils.damp(player.roll, targetRoll, isBike ? 10.5 : 9, dt);

  playerCar.tailLightMaterial.emissiveIntensity = brakeTailActive
    ? 5.2
    : lightsOnIntensity(activeWeather, inTunnel);

  const useDynamicLights = !isSoftwareGl && graphicsSettings.headlightSpots;
  const useParticles = !isSoftwareGl && graphicsSettings.particlesAndWind;
  if (brakePointLight) {
    brakePointLight.intensity = useDynamicLights && brakeTailActive ? 6.5 : 0;
  }
  const targetBrakeGlow =
    useDynamicLights && brakeAudioAmt > 0.25 && curAbsKmh > 80
      ? Math.min(2.6, (curAbsKmh - 70) / 80)
      : 0;
  player.brakeGlow = THREE.MathUtils.damp(
    player.brakeGlow,
    targetBrakeGlow,
    targetBrakeGlow > player.brakeGlow ? 5 : 2.5,
    dt,
  );
  playerCar.brakeRotorMat.emissiveIntensity = player.brakeGlow;

  if (player.shiftFlameTimer > 0 && !spec.IS_DIRECT_DRIVE) {
    player.shiftFlameTimer = Math.max(0, player.shiftFlameTimer - dt);
    const t = player.shiftFlameTimer / 0.16;
    playerCar.exhaustFlameGroup.visible = useParticles;
    playerCar.exhaustFlameMat.opacity = t * 0.92;
    playerCar.exhaustFlameGroup.scale.set(1, 1, 0.7 + t * 0.8);
    if (exhaustFlashLight) {
      exhaustFlashLight.intensity = useDynamicLights ? t * 14.0 : 0;
    }
  } else {
    playerCar.exhaustFlameGroup.visible = false;
    if (exhaustFlashLight) {
      exhaustFlashLight.intensity = 0;
    }
  }

  syncPlayerCarTransform(player, playerCar, dt, steerInput);

  if (curKmh > 120) {
    player.score += Math.round((curKmh - 100) * dt * 0.5);
  }

  if (player.nearMissStreakTimer > 0) {
    player.nearMissStreakTimer -= dt;
    if (player.nearMissStreakTimer <= 0) player.nearMissStreak = 0;
  }

  const latSlip = player.inFreePlaza
    ? 0
    : Math.max(0, (Math.abs(player.latVel) - 4.8 * roadFriction) / 5);
  const tireSlip = Math.min(1, latSlip + (absActive ? 0.55 : 0) + player.impactGripPenalty * 0.45);

  audio.update({
    active: true,
    vehicleType: player.vehicleType,
    speedKmh: curKmh,
    rpm: player.rpm,
    throttle: effectiveThrottle,
    brake: brakeAudioAmt,
    isReversing: player.isReversing,
    rainAmount: inTunnel ? 0 : curRainAmount,
    tireSlip,
    scrapeAmount: player.scrapeAmount,
    inTunnel,
    windGust: inTunnel ? 0 : Math.min(1, Math.abs(crosswindForce) / 4.2),
  });

  return { slipstream, tireSlip, absActive };
}
