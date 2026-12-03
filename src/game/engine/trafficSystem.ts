import * as THREE from 'three';
import {
  ActiveWeather,
  SafetyBannerMessage,
  TrafficArchetype,
  TrafficDensity,
} from '../../types/game';
import {
  EXPRESSWAY,
  TRAFFIC_PRESETS,
  TRAFFIC_SPECS,
  VEHICLE_SPECS,
  WEATHER_CONFIG,
} from '../constants';
import { HighwayAudioEngine } from '../audio';
import {
  getOffMainlineBounds,
  getSurfaceElevationAt,
  HighwayWorld,
  isTunnelAt,
  roadCenterDX,
  roadCenterX,
  roadElevationDY,
  roadElevationY,
} from '../highwayWorld';
import { createTrafficCar } from '../models';
import { ProceduralTexturePack } from '../textures';
import {
  PlayerRuntimeState,
  TRAFFIC_MASS_KG,
  TrafficVehicle,
} from './types';

export interface TrafficStepContext {
  dt: number;
  refS: number;
  enablePlayerInteraction: boolean;
  activeWeather: ActiveWeather;
  shadowsEnabled?: boolean;
  player: PlayerRuntimeState;
  world: HighwayWorld;
  audio: HighwayAudioEngine;
  pushSafetyBanner: (msg: Omit<SafetyBannerMessage, 'id'>) => void;
}

export class TrafficController {
  public readonly sameDirPool: TrafficVehicle[] = [];
  public readonly oncomingPool: TrafficVehicle[] = [];
  public density: TrafficDensity = TrafficDensity.Realistic;
  private laneSplitCooldown = 0;

  public initPools(scene: THREE.Scene, textures: ProceduralTexturePack): void {
    const archetypesPool: TrafficArchetype[] = [
      TrafficArchetype.Sedan,
      TrafficArchetype.KeiWagon,
      TrafficArchetype.BoxTruck,
      TrafficArchetype.Sedan,
      TrafficArchetype.SportsCoupe,
      TrafficArchetype.Sedan,
      TrafficArchetype.BoxTruck,
      TrafficArchetype.KeiWagon,
      TrafficArchetype.PatrolCar,
    ];

    const maxSame = TRAFFIC_PRESETS[TrafficDensity.Heavy].sameDirCount;
    for (let i = 0; i < maxSame; i++) {
      const arch = archetypesPool[i % archetypesPool.length];
      const colors = TRAFFIC_SPECS[arch].colors;
      const color = colors[i % colors.length];
      const rig = createTrafficCar(arch, color, textures);
      rig.root.visible = false;
      scene.add(rig.root);

      this.sameDirPool.push({
        rig,
        archetype: arch,
        s: 0,
        laneOffset: 0,
        targetLane: 1,
        currentLane: 1,
        speedMs: 33,
        cruiseSpeedMs: 33,
        isOncoming: false,
        isBraking: false,
        blinkerDir: 0,
        blinkerWaitTimer: 0,
        isYieldLaneChange: false,
        laneChangeStartX: 0,
        laneChangeProgress: 0,
        laneChangeDuration: 2.9,
        laneChangeLatVel: 0,
        laneChangeCooldown: 2 + Math.random() * 6,
        nearMissAwarded: false,
        patrolWarned: false,
        active: false,
        crashTimer: 0,
        crashYaw: 0,
        crashYawVel: 0,
        crashRoll: 0,
        crashRollVel: 0,
        crashLatVel: 0,
        hazardTimer: 0,
      });
    }

    const maxOnc = TRAFFIC_PRESETS[TrafficDensity.Heavy].oncomingCount;
    for (let i = 0; i < maxOnc; i++) {
      const arch = archetypesPool[i % (archetypesPool.length - 1)];
      const colors = TRAFFIC_SPECS[arch].colors;
      const color = colors[i % colors.length];
      const rig = createTrafficCar(arch, color, textures);
      rig.root.visible = false;
      scene.add(rig.root);

      this.oncomingPool.push({
        rig,
        archetype: arch,
        s: 0,
        laneOffset: EXPRESSWAY.ONCOMING_LANE_CENTERS[i % 3],
        targetLane: i % 3,
        currentLane: i % 3,
        speedMs: 32,
        cruiseSpeedMs: 32,
        isOncoming: true,
        isBraking: false,
        blinkerDir: 0,
        blinkerWaitTimer: 0,
        isYieldLaneChange: false,
        laneChangeStartX: EXPRESSWAY.ONCOMING_LANE_CENTERS[i % 3],
        laneChangeProgress: 0,
        laneChangeDuration: 2.9,
        laneChangeLatVel: 0,
        laneChangeCooldown: 99,
        nearMissAwarded: false,
        patrolWarned: false,
        active: false,
        crashTimer: 0,
        crashYaw: 0,
        crashYawVel: 0,
        crashRoll: 0,
        crashRollVel: 0,
        crashLatVel: 0,
        hazardTimer: 0,
      });
    }
  }

  public sampleTrafficCruiseKmh(
    archetype: TrafficArchetype,
    s: number,
    inJct: boolean,
  ): number {
    const spec = TRAFFIC_SPECS[archetype];
    let minKmh = spec.minSpeedKmh;
    let maxKmh = spec.maxSpeedKmh;
    if (archetype !== TrafficArchetype.BoxTruck) {
      const in120Zone = !inJct && s >= 53300 && s <= 198000;
      if (!in120Zone) {
        minKmh = Math.min(minKmh, 92);
        maxKmh = Math.min(maxKmh, 108);
      }
    }
    return THREE.MathUtils.lerp(minKmh, maxKmh, Math.random());
  }

  public resetPositions(
    baseS: number,
    minAheadM: number,
    inLocal: boolean,
    inJct: boolean,
  ): void {
    const preset = TRAFFIC_PRESETS[this.density];

    this.sameDirPool.forEach((v, idx) => {
      const limit = inLocal ? Math.min(4, preset.sameDirCount) : preset.sameDirCount;
      if (idx < limit) {
        const spec = TRAFFIC_SPECS[v.archetype];
        const lane = inLocal ? 0 : spec.preferredLanes[idx % spec.preferredLanes.length];
        let candidateS = inLocal
          ? baseS + 95 + idx * 145 + (Math.random() - 0.5) * 20
          : baseS + minAheadM + idx * (560 / preset.sameDirCount) + (Math.random() - 0.5) * 14;
        if (!inLocal) {
          for (let attempt = 0; attempt < 8; attempt++) {
            const conflict = this.sameDirPool.some(
              (other, j) =>
                j < idx &&
                other.active &&
                other.currentLane === lane &&
                Math.abs(other.s - candidateS) < 52,
            );
            if (!conflict) break;
            candidateS += 56;
          }
        }
        const cruiseKmh = inLocal
          ? 46 + Math.random() * 12
          : this.sampleTrafficCruiseKmh(v.archetype, candidateS, inJct);
        v.active = true;
        v.currentLane = lane;
        v.targetLane = lane;
        v.laneOffset = inLocal ? -3.0 : EXPRESSWAY.LANE_CENTERS[lane];
        v.s = candidateS;
        v.cruiseSpeedMs = cruiseKmh / 3.6;
        v.speedMs = v.cruiseSpeedMs;
        v.blinkerDir = 0;
        v.blinkerWaitTimer = 0;
        v.isYieldLaneChange = false;
        v.laneChangeStartX = v.laneOffset;
        v.laneChangeProgress = 0;
        v.laneChangeDuration = 2.9;
        v.laneChangeLatVel = 0;
        v.nearMissAwarded = false;
        v.patrolWarned = false;
        v.crashTimer = 0;
        v.crashYaw = 0;
        v.crashYawVel = 0;
        v.crashRoll = 0;
        v.crashRollVel = 0;
        v.crashLatVel = 0;
        v.hazardTimer = 0;
        v.rig.root.visible = true;
      } else {
        v.active = false;
        v.rig.root.visible = false;
      }
    });

    this.oncomingPool.forEach((v, idx) => {
      const limit = inLocal ? Math.min(4, preset.oncomingCount) : preset.oncomingCount;
      if (idx < limit) {
        const lane = inLocal ? 0 : idx % 3;
        let candidateS = inLocal
          ? baseS + 140 + idx * 170
          : baseS + Math.max(100, minAheadM) + idx * (620 / preset.oncomingCount);
        if (!inLocal) {
          for (let attempt = 0; attempt < 8; attempt++) {
            const conflict = this.oncomingPool.some(
              (other, j) =>
                j < idx &&
                other.active &&
                other.currentLane === lane &&
                Math.abs(other.s - candidateS) < 55,
            );
            if (!conflict) break;
            candidateS += 58;
          }
        }
        v.active = true;
        v.currentLane = lane;
        v.targetLane = lane;
        v.laneOffset = inLocal ? 2.45 : EXPRESSWAY.ONCOMING_LANE_CENTERS[lane];
        v.s = candidateS;
        v.cruiseSpeedMs = inLocal
          ? (45 + Math.random() * 12) / 3.6
          : (lane === 0 ? 86 : 112 + Math.random() * 10) / 3.6;
        v.speedMs = v.cruiseSpeedMs;
        v.rig.root.visible = true;
      } else {
        v.active = false;
        v.rig.root.visible = false;
      }
    });
  }

  public isLaneClearForTraffic(
    mover: TrafficVehicle,
    targetLane: number,
    playerS: number,
    playerLaneOffset: number,
    playerSpeedMs: number,
    allowMergeYield = false,
  ): boolean {
    const targetX = EXPRESSWAY.LANE_CENTERS[targetLane];
    for (const other of this.sameDirPool) {
      if (!other.active || other === mover) continue;
      const occupiesTarget =
        Math.abs(other.laneOffset - targetX) < 2.2 ||
        (other.blinkerDir !== 0 && other.targetLane === targetLane);
      if (occupiesTarget && Math.abs(other.s - mover.s) < 46) {
        return false;
      }
    }
    if (!allowMergeYield && Math.abs(playerLaneOffset - targetX) < 2.85) {
      const distAhead = mover.s - playerS;
      if (Math.abs(distAhead) < 55) {
        return false;
      }
      if (distAhead > 0) {
        const closingVel = playerSpeedMs - mover.speedMs;
        if (closingVel > 2 && distAhead / closingVel < 4.0) {
          return false;
        }
      }
    }
    return true;
  }

  public step(ctx: TrafficStepContext): void {
    const {
      dt,
      refS,
      enablePlayerInteraction,
      activeWeather,
      shadowsEnabled = false,
      player,
      world,
      audio,
      pushSafetyBanner,
    } = ctx;

    const preset = TRAFFIC_PRESETS[this.density];
    const headlightsOn = WEATHER_CONFIG[activeWeather].headlightsRequired;
    const blinkPhase = Math.floor(performance.now() / 320) % 2 === 0;
    const patrolPhase = Math.floor(performance.now() / 190) % 2 === 0;
    const playerSpec = VEHICLE_SPECS[player.vehicleType];
    const allowBehindView = player.isReversing || player.inFreePlaza;
    const minVisibleRelS = allowBehindView ? -85 : -14;
    const maxVisibleRelS =
      activeWeather === ActiveWeather.Fog ? 260 : Boolean(player.icLocalState) ? 420 : 540;
    const inViaduct = player.jctState?.phase === 'viaduct';
    const inJct = Boolean(player.jctState);
    const inLocal = Boolean(player.icLocalState);
    const playerTurnedOffMain = Boolean(
      player.icLocalState &&
        (player.icLocalState.crossDir !== 0 || Math.abs(player.icLocalState.heading) > 0.32),
    );
    const playerInMerge =
      enablePlayerInteraction &&
      !player.jctState &&
      getOffMainlineBounds(refS, player.laneOffset).inMergeLane;

    if (this.laneSplitCooldown > 0) this.laneSplitCooldown -= dt;

    for (let i = 0; i < this.sameDirPool.length; i++) {
      const tv = this.sameDirPool[i];
      if (!tv.active) continue;

      const spec = TRAFFIC_SPECS[tv.archetype];
      let minGap = 999;
      let aheadSpeed = tv.cruiseSpeedMs;
      for (let j = 0; j < this.sameDirPool.length; j++) {
        if (i === j) continue;
        const other = this.sameDirPool[j];
        if (!other.active) continue;
        const ds = other.s - tv.s;
        if (ds > 0 && ds < minGap && Math.abs(other.laneOffset - tv.laneOffset) < 2.2) {
          minGap = ds;
          aheadSpeed = other.speedMs;
        }
      }

      // Courteous yield: Lane 0 drivers politely signal and glide smoothly to Lane 1 when player merges
      if (
        !inLocal &&
        playerInMerge &&
        tv.currentLane === 0 &&
        tv.blinkerDir === 0 &&
        tv.s - player.s > 4 &&
        tv.s - player.s < 68 &&
        this.isLaneClearForTraffic(tv, 1, player.s, player.laneOffset, player.speedMs, true)
      ) {
        tv.blinkerDir = 1;
        tv.blinkerWaitTimer = 0.85;
        tv.isYieldLaneChange = true;
        tv.targetLane = 1;
        tv.laneChangeStartX = tv.laneOffset;
        tv.laneChangeProgress = 0;
        tv.laneChangeDuration = 2.3;
        tv.laneChangeLatVel = 0;
      }

      const safeDist = (inLocal ? 18 : 30) + tv.speedMs * 0.95;
      if (minGap < safeDist) {
        const targetV = Math.max(inLocal ? 10 : 16, aheadSpeed * (minGap < 18 ? 0.78 : 0.96));
        tv.isBraking = targetV < tv.speedMs - 0.6;
        tv.speedMs = THREE.MathUtils.damp(tv.speedMs, targetV, 2.8, dt);

        tv.laneChangeCooldown -= dt;
        if (
          !inLocal &&
          tv.laneChangeCooldown <= 0 &&
          tv.blinkerDir === 0 &&
          tv.archetype !== TrafficArchetype.BoxTruck
        ) {
          const candidateLane = tv.currentLane < 2 ? tv.currentLane + 1 : 1;
          if (
            this.isLaneClearForTraffic(tv, candidateLane, player.s, player.laneOffset, player.speedMs)
          ) {
            tv.blinkerDir = candidateLane > tv.currentLane ? 1 : -1;
            tv.blinkerWaitTimer = 1.65;
            tv.isYieldLaneChange = false;
            tv.targetLane = candidateLane;
            tv.laneChangeStartX = tv.laneOffset;
            tv.laneChangeProgress = 0;
            tv.laneChangeDuration = tv.archetype === TrafficArchetype.SportsCoupe ? 2.45 : 3.05;
            tv.laneChangeLatVel = 0;
          }
          tv.laneChangeCooldown = 6 + Math.random() * 7;
        }
      } else {
        tv.isBraking = false;
        tv.speedMs = THREE.MathUtils.damp(tv.speedMs, tv.cruiseSpeedMs, 1.4, dt);

        if (!inLocal && tv.currentLane === 2 && tv.blinkerDir === 0) {
          tv.laneChangeCooldown -= dt;
          if (
            tv.laneChangeCooldown <= 0 &&
            this.isLaneClearForTraffic(tv, 1, player.s, player.laneOffset, player.speedMs)
          ) {
            tv.blinkerDir = -1;
            tv.blinkerWaitTimer = 1.8;
            tv.isYieldLaneChange = false;
            tv.targetLane = 1;
            tv.laneChangeStartX = tv.laneOffset;
            tv.laneChangeProgress = 0;
            tv.laneChangeDuration = 3.15;
            tv.laneChangeLatVel = 0;
            tv.laneChangeCooldown = 7 + Math.random() * 7;
          }
        }
      }

      if (tv.blinkerDir !== 0) {
        if (tv.blinkerWaitTimer > 0) {
          tv.blinkerWaitTimer -= dt;
          tv.laneChangeLatVel = 0;
          if (
            !this.isLaneClearForTraffic(
              tv,
              tv.targetLane,
              player.s,
              player.laneOffset,
              player.speedMs,
              tv.isYieldLaneChange,
            )
          ) {
            tv.blinkerDir = 0;
            tv.blinkerWaitTimer = 0;
            tv.targetLane = tv.currentLane;
            tv.laneChangeCooldown = 3.5;
          }
        } else {
          const targetX = EXPRESSWAY.LANE_CENTERS[tv.targetLane];
          tv.laneChangeProgress = Math.min(1, tv.laneChangeProgress + dt / tv.laneChangeDuration);
          const p = tv.laneChangeProgress;
          const smooth = p * p * (3 - 2 * p);
          tv.laneOffset = THREE.MathUtils.lerp(tv.laneChangeStartX, targetX, smooth);
          tv.laneChangeLatVel =
            ((targetX - tv.laneChangeStartX) * (6 * p * (1 - p))) / tv.laneChangeDuration;
          if (p >= 1) {
            tv.laneOffset = targetX;
            tv.currentLane = tv.targetLane;
            tv.blinkerDir = 0;
            tv.laneChangeProgress = 0;
            tv.laneChangeLatVel = 0;
          }
        }
      } else {
        tv.laneChangeLatVel = 0;
      }

      if (tv.crashTimer > 0) {
        tv.crashTimer = Math.max(0, tv.crashTimer - dt);
        tv.isBraking = true;
        tv.speedMs = THREE.MathUtils.damp(tv.speedMs, Math.min(tv.cruiseSpeedMs * 0.55, 16), 2.2, dt);
        tv.laneOffset = THREE.MathUtils.clamp(tv.laneOffset + tv.crashLatVel * dt, -5.8, 5.8);
        tv.crashLatVel = THREE.MathUtils.damp(tv.crashLatVel, 0, 5.2, dt);
        tv.crashYaw = THREE.MathUtils.damp(tv.crashYaw + tv.crashYawVel * dt, 0, 4.4, dt);
        tv.crashYawVel = THREE.MathUtils.damp(tv.crashYawVel, 0, 5.8, dt);
        tv.crashRoll = THREE.MathUtils.damp(tv.crashRoll + tv.crashRollVel * dt, 0, 5.5, dt);
        tv.crashRollVel = THREE.MathUtils.damp(tv.crashRollVel, 0, 7.2, dt);
      } else {
        tv.crashYaw = THREE.MathUtils.damp(tv.crashYaw, 0, 6, dt);
        tv.crashRoll = THREE.MathUtils.damp(tv.crashRoll, 0, 8, dt);
      }
      if (tv.hazardTimer > 0) {
        tv.hazardTimer = Math.max(0, tv.hazardTimer - dt);
      }

      tv.s += (tv.speedMs * dt) / Math.hypot(roadCenterDX(tv.s), 1);

      const relS = tv.s - refS;
      if (relS < -85 || relS > (inLocal ? 450 : 760)) {
        const respawnBehind = !inLocal && relS > 760 && refS > 125;
        let lane = inLocal
          ? 0
          : spec.preferredLanes[Math.floor(Math.random() * spec.preferredLanes.length)];
        let candidateS = inLocal
          ? refS + 260 + Math.random() * 140
          : respawnBehind
            ? refS - 65 - Math.random() * 25
            : refS + 600 + Math.random() * 140;

        for (let attempt = 0; attempt < 8; attempt++) {
          const checkLane = inLocal
            ? 0
            : spec.preferredLanes[
                (spec.preferredLanes.indexOf(lane) + attempt) % spec.preferredLanes.length
              ];
          const conflict = this.sameDirPool.some((other) => {
            if (!other.active || other === tv) return false;
            const sameLane =
              inLocal ||
              other.currentLane === checkLane ||
              (other.blinkerDir !== 0 && other.targetLane === checkLane);
            return sameLane && Math.abs(other.s - candidateS) < 52;
          });
          if (!conflict) {
            lane = checkLane;
            break;
          }
          if (inLocal || attempt % spec.preferredLanes.length === spec.preferredLanes.length - 1) {
            candidateS += respawnBehind ? -54 : 58;
          }
        }

        tv.s = candidateS;
        tv.currentLane = lane;
        tv.targetLane = lane;
        tv.laneOffset = inLocal ? -3.0 : EXPRESSWAY.LANE_CENTERS[lane];
        tv.blinkerDir = 0;
        tv.blinkerWaitTimer = 0;
        tv.isYieldLaneChange = false;
        tv.laneChangeStartX = tv.laneOffset;
        tv.laneChangeProgress = 0;
        tv.laneChangeLatVel = 0;
        tv.nearMissAwarded = false;
        tv.patrolWarned = false;
        tv.crashTimer = 0;
        tv.crashYaw = 0;
        tv.crashYawVel = 0;
        tv.crashRoll = 0;
        tv.crashRollVel = 0;
        tv.crashLatVel = 0;
        tv.hazardTimer = 0;
        tv.cruiseSpeedMs = inLocal
          ? (46 + Math.random() * 12) / 3.6
          : this.sampleTrafficCruiseKmh(tv.archetype, tv.s, inJct) / 3.6;
        tv.speedMs = tv.cruiseSpeedMs;
      }

      const visRelS = tv.s - refS;
      const isVisible = visRelS >= minVisibleRelS && visRelS <= maxVisibleRelS;
      tv.rig.root.visible = isVisible;

      if (isVisible) {
        const dx = roadCenterDX(tv.s);
        const lenXZ = Math.hypot(dx, 1);
        const tx = roadCenterX(tv.s) + (1 / lenXZ) * tv.laneOffset;
        const ty = roadElevationY(tv.s);
        const tz = -tv.s + (dx / lenXZ) * tv.laneOffset;
        const tYaw = -Math.atan2(dx, 1);
        const laneChangeYaw = tv.speedMs > 1 ? Math.atan2(-tv.laneChangeLatVel, tv.speedMs) * 0.9 : 0;
        const tPitch = Math.atan(roadElevationDY(tv.s));
        tv.rig.root.position.set(tx, ty, tz);
        tv.rig.root.rotation.set(tPitch, tYaw + laneChangeYaw + tv.crashYaw, tv.crashRoll);

        if (visRelS < 135) {
          for (const w of tv.rig.wheels) {
            w.rotation.x -= (tv.speedMs / 0.34) * dt;
          }
        }

        if (tv.rig.shadowMeshes) {
          const castNow = shadowsEnabled && visRelS > -10 && visRelS < 95;
          for (const sm of tv.rig.shadowMeshes) {
            if (sm.castShadow !== castNow) sm.castShadow = castNow;
          }
        }

        const inTun = isTunnelAt(tv.s);
        const hazardOn = tv.hazardTimer > 0 && blinkPhase;
        tv.rig.tailLightMat.emissiveIntensity = tv.isBraking ? 4.2 : headlightsOn || inTun ? 1.5 : 0.35;
        tv.rig.headLightMat.emissiveIntensity = headlightsOn || inTun ? 2.4 : 0.25;
        tv.rig.leftBlinkerMat.emissiveIntensity =
          hazardOn || (tv.blinkerDir === -1 && blinkPhase) ? 3.8 : 0.0;
        tv.rig.rightBlinkerMat.emissiveIntensity =
          hazardOn || (tv.blinkerDir === 1 && blinkPhase) ? 3.8 : 0.0;

        if (tv.rig.patrolLightLeftMat && tv.rig.patrolLightRightMat) {
          tv.rig.patrolLightLeftMat.emissiveIntensity = patrolPhase ? 3.5 : 0.2;
          tv.rig.patrolLightRightMat.emissiveIntensity = patrolPhase ? 0.2 : 3.5;
        }
        if (tv.rig.patrolFrontFlashMat) {
          tv.rig.patrolFrontFlashMat.emissiveIntensity = patrolPhase ? 2.8 : 0.3;
        }
      }

      if (enablePlayerInteraction && !inViaduct && !player.inFreePlaza && !playerTurnedOffMain) {
        const halfLenSum = spec.length * 0.5 + playerSpec.HALF_LENGTH_M;
        const halfWidthSum = spec.width * 0.5 + playerSpec.HALF_WIDTH_M;
        const dS = tv.s - player.s;
        const dX = tv.laneOffset - player.laneOffset;

        if (Math.abs(dS) < halfLenSum && Math.abs(dX) < halfWidthSum) {
          const overlapS = halfLenSum - Math.abs(dS);
          const overlapX = halfWidthSum - Math.abs(dX);
          const isRearOrFront = overlapX > overlapS * 0.82 || Math.abs(dX) < halfWidthSum * 0.58;
          const relLong = Math.max(0, dS > 0 ? player.speedMs - tv.speedMs : tv.speedMs - player.speedMs);
          const relLat = Math.abs(player.latVel - tv.laneChangeLatVel);
          const impactSpeed = isRearOrFront ? relLong : Math.hypot(relLong * 0.55, relLat * 1.45);
          const severity = THREE.MathUtils.clamp(impactSpeed / 36, 0.2, 1.0);

          const mPlayer = playerSpec.MASS_KG;
          const mNpc = TRAFFIC_MASS_KG[tv.archetype];
          const totalMass = mPlayer + mNpc;
          const playerShare = mNpc / totalMass;
          const npcShare = mPlayer / totalMass;
          const restitution = 0.28;

          audio.playImpact(severity, 'vehicle');
          player.cameraShake = Math.max(player.cameraShake, 0.38 + severity * 0.78);
          player.nearMissStreak = 0;

          if (isRearOrFront) {
            const impulseV = (1 + restitution) * Math.max(5.5, relLong);
            if (dS > 0) {
              player.speedMs = Math.max(8, player.speedMs - impulseV * playerShare);
              tv.speedMs = Math.min(54, tv.speedMs + impulseV * npcShare);
              player.s = tv.s - halfLenSum - 0.35;
              player.impactPitchVel -= 1.6 + severity * 3.1;
            } else {
              player.speedMs = Math.min(
                playerSpec.MAX_SPEED_MS,
                player.speedMs + impulseV * npcShare * 0.35,
              );
              tv.speedMs = Math.max(10, tv.speedMs - impulseV * 0.45);
              player.s = tv.s + halfLenSum + 0.35;
              player.impactPitchVel += 1.2 + severity * 2.2;
            }
          } else {
            player.speedMs *= 1 - Math.min(0.24, 0.04 + severity * 0.12);
            tv.speedMs = Math.max(12, tv.speedMs * 0.94);
          }

          const pushDir = dX >= 0 ? -1 : 1;
          const lateralKick = Math.max(
            2.6,
            (3.4 + impactSpeed * 0.14) * (0.55 + 0.72 * playerShare),
          );
          player.latVel = pushDir * lateralKick;
          player.laneOffset += pushDir * Math.min(0.65, 0.28 + overlapX * 0.45);

          tv.crashTimer = 3.6 + severity * 1.9;
          tv.hazardTimer = 7.5;
          tv.isBraking = true;
          tv.crashLatVel += -pushDir * Math.max(1.4, (2.2 + impactSpeed * 0.16) * (0.42 + 1.15 * npcShare));
          tv.crashYawVel +=
            (dX >= 0 ? 1 : -1) * (isRearOrFront ? 0.6 : 1.35) * (0.35 + npcShare) * (0.55 + severity);
          tv.crashRollVel += -pushDir * (1.2 + severity * 2.2);

          player.impactRollVel += pushDir * (1.5 + severity * 3.1);
          player.impactYawKick += -pushDir * (0.055 + severity * 0.15);
          player.impactGripPenalty = Math.max(player.impactGripPenalty, 0.45 + severity * 0.55);
          player.camImpactZ = Math.max(player.camImpactZ, (dS > 0 ? 0.3 : -0.18) * (0.5 + severity));
          player.camImpactRoll += pushDir * (0.024 + severity * 0.055);
          player.impactShock = Math.max(player.impactShock, 0.32 + severity * 0.68);
          if (severity > 0.62 && player.hitStopTimer <= 0) {
            player.hitStopTimer = 0.036;
          }

          const contactS = THREE.MathUtils.lerp(player.s, tv.s, 0.5);
          const contactLane = THREE.MathUtils.lerp(player.laneOffset, tv.laneOffset, 0.5);
          const cDx = roadCenterDX(contactS);
          const cLenXZ = Math.hypot(cDx, 1);
          world.emitCollisionBurst(
            roadCenterX(contactS) + (1 / cLenXZ) * contactLane,
            getSurfaceElevationAt(contactS, contactLane) + 0.55,
            -contactS + (cDx / cLenXZ) * contactLane,
            pushDir,
            dS > 0 ? 0.65 : -0.65,
            player.speedMs,
            severity,
            'vehicle',
            false,
          );

          if (player.crashBannerCooldown <= 0 && severity > 0.45) {
            player.crashBannerCooldown = 8.0;
            pushSafetyBanner({
              title: '【車両接触！姿勢制御＆減速中】',
              body: '接触衝撃で一時的にタイヤグリップが低下しています。車間距離と車線確認に注意！',
              tone: 'warning',
            });
          }
        } else if (!tv.nearMissAwarded && dS < -halfLenSum && dS > -halfLenSum - 6) {
          tv.nearMissAwarded = true;
          player.overtakeCount++;

          const playerKmh = player.speedMs * 3.6;
          const minPassKmh = player.vehicleType === 'bike' ? 120 : 140;
          if (Math.abs(dX) < halfWidthSum + 1.05 && playerKmh > minPassKmh) {
            player.nearMissCount++;
            player.nearMissStreak++;
            player.nearMissStreakTimer = 5.5;

            let isBetweenCars = false;
            if (player.vehicleType === 'bike') {
              const sideSign = Math.sign(dX) || 1;
              for (let k = 0; k < this.sameDirPool.length; k++) {
                if (k === i) continue;
                const opp = this.sameDirPool[k];
                if (!opp.active) continue;
                const oppDx = opp.laneOffset - player.laneOffset;
                const oppDs = opp.s - player.s;
                if (
                  Math.sign(oppDx) === -sideSign &&
                  Math.abs(oppDx) < 2.8 &&
                  Math.abs(oppDs) < 11
                ) {
                  isBetweenCars = true;
                  break;
                }
              }
            }

            if (isBetweenCars) {
              player.score += 550 * player.nearMissStreak;
              audio.playChime('nearMiss');
              if (this.laneSplitCooldown <= 0) {
                this.laneSplitCooldown = 5.0;
                pushSafetyBanner({
                  title: `【車間すり抜け！ ×${player.nearMissStreak} (+${550 * player.nearMissStreak}pts)】`,
                  body: 'バイクのスリムな車幅と緻密ステアで車列の間を見事に抜けました！',
                  tone: 'humor',
                });
              }
            } else {
              player.score += 350 * player.nearMissStreak;
              audio.playChime('nearMiss');
            }
          } else {
            player.score += 100;
          }

          if (tv.archetype === TrafficArchetype.PatrolCar && !tv.patrolWarned && playerKmh > 165) {
            tv.patrolWarned = true;
            audio.playChime('alert');
            pushSafetyBanner({
              title: `【高速隊パトカー通過】${Math.round(playerKmh)}km/h で追越し！`,
              body: 'ここはゲーム特例300km/h区間ですが、現実の新東名は原則100km/h（御殿場〜浜松いなさ指定区間のみ120km/h）です。一発免停＋裁判コースにご注意を！',
              tone: 'warning',
            });
          }
        }
      }
    }

    for (let i = 0; i < Math.min(preset.oncomingCount, this.oncomingPool.length); i++) {
      const ov = this.oncomingPool[i];
      if (!ov.active) continue;
      ov.s -= (ov.speedMs * dt) / Math.hypot(roadCenterDX(ov.s), 1);
      if (ov.s < refS - 95 || ov.s > refS + (inLocal ? 480 : 820)) {
        let candidateS = refS + (inLocal ? 280 : 640) + Math.random() * 140;
        for (let attempt = 0; attempt < 6; attempt++) {
          const conflict = this.oncomingPool.some(
            (other) =>
              other.active &&
              other !== ov &&
              other.currentLane === ov.currentLane &&
              Math.abs(other.s - candidateS) < 55,
          );
          if (!conflict) break;
          candidateS += 60;
        }
        ov.s = candidateS;
        if (inLocal) {
          ov.laneOffset = 2.45;
          ov.cruiseSpeedMs = (45 + Math.random() * 12) / 3.6;
          ov.speedMs = ov.cruiseSpeedMs;
        }
      }
      const oncRelS = ov.s - refS;
      const oncVisible = oncRelS >= minVisibleRelS && oncRelS <= maxVisibleRelS;
      ov.rig.root.visible = oncVisible;

      if (oncVisible) {
        const dx = roadCenterDX(ov.s);
        const lenXZ = Math.hypot(dx, 1);
        const ox = roadCenterX(ov.s) + (1 / lenXZ) * ov.laneOffset;
        const oy = roadElevationY(ov.s);
        const oz = -ov.s + (dx / lenXZ) * ov.laneOffset;
        const oYaw = -Math.atan2(dx, 1) + Math.PI;
        const oPitch = -Math.atan(roadElevationDY(ov.s));
        ov.rig.root.position.set(ox, oy, oz);
        ov.rig.root.rotation.set(oPitch, oYaw, 0);

        if (ov.rig.shadowMeshes) {
          const castNow = shadowsEnabled && oncRelS > -10 && oncRelS < 95;
          for (const sm of ov.rig.shadowMeshes) {
            if (sm.castShadow !== castNow) sm.castShadow = castNow;
          }
        }

        const inTun = !inLocal && isTunnelAt(ov.s);
        ov.rig.headLightMat.emissiveIntensity = headlightsOn || inTun ? 3.5 : 0.4;
        ov.rig.tailLightMat.emissiveIntensity = headlightsOn || inTun ? 1.4 : 0.3;
      }

      if (enablePlayerInteraction && inLocal && !player.inFreePlaza && !playerTurnedOffMain) {
        const oSpec = TRAFFIC_SPECS[ov.archetype];
        const halfLenSum = oSpec.length * 0.5 + playerSpec.HALF_LENGTH_M;
        const halfWidthSum = oSpec.width * 0.5 + playerSpec.HALF_WIDTH_M;
        const dS = ov.s - player.s;
        const dX = ov.laneOffset - player.laneOffset;
        if (Math.abs(dS) < halfLenSum && Math.abs(dX) < halfWidthSum) {
          const severity = THREE.MathUtils.clamp((player.speedMs + ov.speedMs) / 40, 0.35, 1.0);
          audio.playImpact(severity, 'vehicle');
          player.cameraShake = Math.max(player.cameraShake, 0.45 + severity * 0.7);
          const pushDir = dX >= 0 ? -1 : 1;
          player.speedMs = Math.max(6, player.speedMs * 0.42);
          player.latVel = pushDir * 4.5;
          player.laneOffset += pushDir * 0.85;
          player.s = ov.s - halfLenSum - 0.5;
          player.impactPitchVel -= 2.4;
          player.impactRollVel += pushDir * 2.5;
          player.impactShock = Math.max(player.impactShock, 0.5 + severity * 0.5);
          const oColDx = roadCenterDX(player.s);
          const oColLen = Math.hypot(oColDx, 1);
          world.emitCollisionBurst(
            roadCenterX(player.s) + (1 / oColLen) * player.laneOffset,
            roadElevationY(player.s) + 0.55,
            -player.s + (oColDx / oColLen) * player.laneOffset,
            pushDir,
            0.7,
            player.speedMs,
            severity,
            'vehicle',
            false,
          );
          if (player.crashBannerCooldown <= 0) {
            player.crashBannerCooldown = 6.0;
            pushSafetyBanner({
              title: '【一般道・対向車線接触注意！】',
              body: 'オレンジの中央線ははみ出し禁止です！左側車線をキープして走行してください。',
              tone: 'warning',
            });
          }
        }
      }
    }
  }
}
