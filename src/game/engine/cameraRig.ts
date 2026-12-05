import * as THREE from 'three';
import { CameraMode, DeviceMode, InputState, VehicleType } from '../../types/game';
import { VEHICLE_SPECS } from '../constants';
import {
  getSurfaceElevationAt,
  getSurfaceSlopeAt,
  roadCenterDX,
  roadCenterX,
} from '../highwayWorld';
import { PlayerCarRig } from '../models';
import { getPlayerWorldPose } from './playerPhysics';
import { CameraRuntimeState, PlayerRuntimeState } from './types';

export function createCameraState(): CameraRuntimeState {
  return {
    mode: CameraMode.Chase,
    camPos: new THREE.Vector3(),
    camLook: new THREE.Vector3(),
    camLagX: 0,
    camLagY: 0,
    camLagZ: 0,
    camLongOffset: 0,
    storeCamBlend: 0,
    initialized: false,
    desiredCamPos: new THREE.Vector3(),
    desiredCamLook: new THREE.Vector3(),
  };
}

export function updateCameraRig(
  cam: CameraRuntimeState,
  camera: THREE.PerspectiveCamera,
  player: PlayerRuntimeState,
  playerCar: PlayerCarRig,
  vehicleType: VehicleType,
  deviceMode: DeviceMode,
  input: InputState,
  dt: number,
  attractS?: number,
): void {
  const isAttract = attractS !== undefined;
  const spec = VEHICLE_SPECS[vehicleType];
  const isBike = vehicleType === 'bike';
  const speedKmh = isAttract ? 120 : Math.abs(player.speedMs) * 3.6;
  const speedNorm = THREE.MathUtils.clamp(speedKmh / 300, 0, 1);
  const aspect = camera.aspect || 16 / 9;
  const isPortrait = aspect < 0.9;
  const isMobileLandscape = deviceMode === 'mobile' && aspect > 1.55;
  const fovAspectOffset = isPortrait ? 8 : isMobileLandscape ? -4 : 0;

  const targetFov =
    (cam.mode === CameraMode.Chase
      ? 58 + speedNorm * 11
      : cam.mode === CameraMode.Hood
        ? isBike
          ? 74 + speedNorm * 12
          : 64 + speedNorm * 12
        : isBike
          ? 74 + speedNorm * 14
          : 66 + speedNorm * 14) + fovAspectOffset;
  const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
  if (Math.abs(nextFov - camera.fov) > 0.015) {
    camera.fov = nextFov;
    camera.updateProjectionMatrix();
  }

  let carX = 0;
  let roadY = 0;
  let carZ = 0;
  let carYaw = 0;
  let carPitch = 0;

  if (isAttract) {
    const roadX = roadCenterX(attractS);
    roadY = getSurfaceElevationAt(attractS, 0);
    carYaw = -Math.atan2(roadCenterDX(attractS), 1);
    carPitch = Math.atan(getSurfaceSlopeAt(attractS, 0));
    carX = roadX;
    carZ = -attractS;
  } else {
    const pose = getPlayerWorldPose(player);
    carX = pose.x;
    roadY = pose.y;
    carZ = pose.z;
    carYaw = pose.yaw;
    carPitch = pose.pitch;
  }

  const fwdX = -Math.sin(carYaw);
  const fwdZ = -Math.cos(carYaw);
  const rightX = Math.cos(carYaw);
  const rightZ = -Math.sin(carYaw);

  if (player.cameraShake > 0) {
    player.cameraShake = Math.max(0, player.cameraShake - dt * 2.2);
  }
  const microVib =
    (speedNorm > 0.65 ? (Math.random() - 0.5) * 0.018 * (speedNorm - 0.65) : 0) +
    (player.cameraShake > 0 ? (Math.random() - 0.5) * player.cameraShake * 0.35 : 0);

  if (playerCar.riderGroup) {
    playerCar.riderGroup.visible = cam.mode === CameraMode.Chase;
  }

  let totalCamRoll = player.camImpactRoll;
  if (isBike && !isAttract) {
    totalCamRoll +=
      cam.mode === CameraMode.Hood
        ? player.roll * 0.40
        : cam.mode === CameraMode.Bumper
          ? player.roll * 0.48
          : player.roll * 0.14;
  }

  if (cam.mode === CameraMode.Chase) {
    const targetPunch = isAttract
      ? 0
      : input.throttle
        ? 0.35 * (1 - speedNorm * 0.35)
        : input.brake
          ? -0.25
          : 0;
    cam.camLongOffset = THREE.MathUtils.damp(cam.camLongOffset, targetPunch, 7, dt);

    if (!cam.initialized) {
      cam.camLagX = carX;
      cam.camLagY = roadY;
      cam.camLagZ = carZ;
    } else {
      cam.camLagX = carX;
      cam.camLagY = THREE.MathUtils.damp(cam.camLagY, roadY, 12, dt);
      cam.camLagZ = carZ;
    }

    // Always keep the vehicle dead-center horizontally on screen across lane changes and curves
    const targetInterior = !isAttract && player.inStoreInterior ? 1 : 0;
    cam.storeCamBlend = THREE.MathUtils.damp(cam.storeCamBlend, targetInterior, 7, dt);
    const outerBehind = isBike ? (isMobileLandscape ? 4.4 : 4.7) : isMobileLandscape ? 5.55 : 5.85;
    const innerBehind = isBike ? 3.15 : 3.55;
    const baseBehind = THREE.MathUtils.lerp(outerBehind, innerBehind, cam.storeCamBlend);
    const distBehind = baseBehind + speedNorm * 0.4 + cam.camLongOffset - player.camImpactZ * 1.4;
    const outerHeight = isBike ? 1.82 : isMobileLandscape ? 2.06 : 2.18;
    const innerHeight = isBike ? 1.38 : 1.48;
    const height = THREE.MathUtils.lerp(outerHeight, innerHeight, cam.storeCamBlend) + speedNorm * 0.06;
    const lookH = THREE.MathUtils.lerp(isBike ? 0.96 : 1.08, isBike ? 0.84 : 0.88, cam.storeCamBlend);
    cam.desiredCamPos.set(
      carX - fwdX * distBehind + microVib * 0.35,
      cam.camLagY + height + microVib * 0.45,
      carZ - fwdZ * distBehind,
    );
    cam.desiredCamLook.set(
      carX + fwdX * 22,
      cam.camLagY + lookH + Math.sin(carPitch) * 22,
      carZ + fwdZ * 22,
    );
    cam.camPos.copy(cam.desiredCamPos);
    cam.camLook.copy(cam.desiredCamLook);
    cam.initialized = true;
  } else if (cam.mode === CameraMode.Hood) {
    if (isBike) {
      const tuckNorm = THREE.MathUtils.clamp((speedKmh - 110) / 190, 0, 1);
      const baseEyeH = 1.195 - tuckNorm * 0.055;
      const hoodFwd = (isPortrait ? 0.14 : 0.22) + tuckNorm * 0.06 + player.camImpactZ * 0.35;
      const leanRoll = isAttract ? 0 : player.roll;
      const leanSide = -Math.sin(leanRoll) * (baseEyeH + 0.03);
      const eyeY = Math.cos(leanRoll) * baseEyeH;
      const apexLookSide = -leanRoll * 2.25;
      const pitchHorizon = THREE.MathUtils.clamp(player.pitch * 8, -1.8, 1.8);

      cam.desiredCamPos.set(
        carX + fwdX * hoodFwd + rightX * leanSide + microVib * 0.2,
        roadY + eyeY + microVib * 0.2,
        carZ + fwdZ * hoodFwd + rightZ * leanSide,
      );
      cam.desiredCamLook.set(
        carX + fwdX * 30 + rightX * (leanSide * 0.85 + apexLookSide),
        roadY + eyeY - 3.35 + Math.sin(carPitch) * 30 + pitchHorizon,
        carZ + fwdZ * 30 + rightZ * (leanSide * 0.85 + apexLookSide),
      );
    } else {
      const hoodPitchBias = -player.pitch * 0.6;
      const hoodBack = -0.22 + player.camImpactZ * 0.4;
      cam.desiredCamPos.set(
        carX + fwdX * hoodBack + microVib * 0.28,
        roadY + 1.24 + microVib * 0.28,
        carZ + fwdZ * hoodBack,
      );
      cam.desiredCamLook.set(
        carX + fwdX * 28,
        roadY + 0.45 + Math.sin(carPitch) * 28 + hoodPitchBias * 8,
        carZ + fwdZ * 28,
      );
    }
    cam.camPos.copy(cam.desiredCamPos);
    cam.camLook.copy(cam.desiredCamLook);
    cam.initialized = true;
  } else {
    if (isBike) {
      const leanRoll = !isAttract ? player.roll : 0;
      const baseEyeH = 1.215;
      const bumperFwd = 0.22 + player.camImpactZ * 0.28;
      const leanSide = -Math.sin(leanRoll) * baseEyeH;
      const eyeY = Math.cos(leanRoll) * baseEyeH;
      const apexLookSide = -leanRoll * 2.1;
      cam.desiredCamPos.set(
        carX + fwdX * bumperFwd + rightX * leanSide + microVib * 0.22,
        roadY + eyeY + microVib * 0.22,
        carZ + fwdZ * bumperFwd + rightZ * leanSide,
      );
      cam.desiredCamLook.set(
        carX + fwdX * 34 + rightX * (leanSide * 0.85 + apexLookSide),
        roadY + eyeY * 0.8 + Math.sin(carPitch) * 34 + player.pitch * 8,
        carZ + fwdZ * 34 + rightZ * (leanSide * 0.85 + apexLookSide),
      );
    } else {
      const bumperFwd = spec.HALF_LENGTH_M + 0.08 + player.camImpactZ * 0.35;
      cam.desiredCamPos.set(
        carX + fwdX * bumperFwd + microVib * 0.3,
        roadY + 0.66 + microVib * 0.3,
        carZ + fwdZ * bumperFwd,
      );
      cam.desiredCamLook.set(
        carX + fwdX * 36,
        roadY + 0.62 + Math.sin(carPitch) * 36,
        carZ + fwdZ * 36,
      );
    }
    cam.camPos.copy(cam.desiredCamPos);
    cam.camLook.copy(cam.desiredCamLook);
    cam.initialized = true;
  }

  camera.up.set(0, 1, 0);
  camera.position.copy(cam.camPos);
  camera.lookAt(cam.camLook);
  if (Math.abs(totalCamRoll) > 0.0003) {
    camera.rotateZ(totalCamRoll);
  }
}
