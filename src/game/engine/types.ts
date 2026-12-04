import * as THREE from 'three';
import {
  ActiveWeather,
  CameraMode,
  CarPaintId,
  GpuTier,
  TrafficArchetype,
  VehicleType,
  WeatherEventKind,
} from '../../types/game';
import { RouteMilestone } from '../constants';
import { TrafficCarRig } from '../models';

export interface TrafficVehicle {
  rig: TrafficCarRig;
  archetype: TrafficArchetype;
  s: number;
  laneOffset: number;
  targetLane: number;
  currentLane: number;
  speedMs: number;
  cruiseSpeedMs: number;
  isOncoming: boolean;
  isBraking: boolean;
  blinkerDir: -1 | 0 | 1;
  blinkerWaitTimer: number;
  isYieldLaneChange: boolean;
  laneChangeStartX: number;
  laneChangeProgress: number;
  laneChangeDuration: number;
  laneChangeLatVel: number;
  laneChangeCooldown: number;
  nearMissAwarded: boolean;
  patrolWarned: boolean;
  active: boolean;
  crashTimer: number;
  crashYaw: number;
  crashYawVel: number;
  crashRoll: number;
  crashRollVel: number;
  crashLatVel: number;
  hazardTimer: number;
}

export const TRAFFIC_MASS_KG: Record<TrafficArchetype, number> = {
  [TrafficArchetype.KeiWagon]: 960,
  [TrafficArchetype.Sedan]: 1480,
  [TrafficArchetype.SportsCoupe]: 1410,
  [TrafficArchetype.BoxTruck]: 13500,
  [TrafficArchetype.PatrolCar]: 1620,
};

export const AUTO_WEATHER_SEQUENCE: ActiveWeather[] = [
  ActiveWeather.Clear,
  ActiveWeather.Sunset,
  ActiveWeather.Night,
  ActiveWeather.Rain,
  ActiveWeather.Fog,
];

export interface GpuProfile {
  gpuTier: GpuTier;
  isSoftwareGl: boolean;
  maxSamples: number;
  maxTextureSize: number;
  isHighTierGpu: boolean;
}

export interface JctRuntimeState {
  milestone: RouteMilestone;
  phase: 'viaduct' | 'highway';
  worldS: number;
  t: number;
  lateralOffset: number;
}

export interface IcLocalRuntimeState {
  milestone: RouteMilestone;
  worldS: number;
  startS: number;
  heading: number;
  turnedSigS: number | null;
  crossOffsetM: number;
  crossDir: -1 | 0 | 1;
  lastPromptSigS: number;
}

export interface PhysicsFrameResult {
  slipstream: boolean;
  tireSlip: number;
  absActive: boolean;
}

export interface PlayerRuntimeState {
  vehicleType: VehicleType;
  currentPaint: CarPaintId;
  s: number;
  laneOffset: number;
  speedMs: number;
  latVel: number;
  relYaw: number;
  steer: number;
  gear: number;
  rpm: number;
  pitch: number;
  roll: number;
  wheelSpinAngle: number;
  isReversing: boolean;
  reverseHoldTimer: number;
  isParked: boolean;
  inFreePlaza: boolean;
  plazaHeading: number;
  saParkAwardedId: string;
  jctState: JctRuntimeState | null;
  jctClearTriggeredForS: number;
  icLocalState: IcLocalRuntimeState | null;
  icTollPassedForS: number;
  inStoreInterior: boolean;
  activeStoreNameJa: string;
  smoothThrottle: number;
  smoothBrake: number;
  brakeHeat: number;
  bikeGearClutchTimer: number;
  shiftFlameTimer: number;
  shiftCutTimer: number;
  brakeGlow: number;

  // Stats & Impact State
  distanceM: number;
  maxSpeedKmh: number;
  overtakeCount: number;
  nearMissCount: number;
  nearMissStreak: number;
  nearMissStreakTimer: number;
  score: number;
  hit300Triggered: boolean;
  cameraShake: number;
  impactPitchVel: number;
  impactRollVel: number;
  impactYawKick: number;
  impactGripPenalty: number;
  impactShock: number;
  camImpactZ: number;
  camImpactRoll: number;
  hitStopTimer: number;
  scrapeAmount: number;
  scrapeSparkTimer: number;
  crashBannerCooldown: number;
  lastAnnouncedMilestoneId: string;
  lastZoneAnnounced: 'none' | 'kanagawa-unopened' | 'gotenba-120' | 'aichi-100';
  saRestAwardedId: string;
  wasInSaApron: boolean;
  icClearTriggeredForS: number;
  tipTimer: number;
  tipIndex: number;
}

export interface CameraRuntimeState {
  mode: CameraMode;
  camPos: THREE.Vector3;
  camLook: THREE.Vector3;
  camLagX: number;
  camLagY: number;
  camLagZ: number;
  camLongOffset: number;
  storeCamBlend: number;
  initialized: boolean;
  desiredCamPos: THREE.Vector3;
  desiredCamLook: THREE.Vector3;
}

export interface WeatherSnapshotForPhysics {
  activeWeather: ActiveWeather;
  curRainAmount: number;
  weatherEventKind: WeatherEventKind;
  weatherEventLabelJa: string;
  weatherEventIntensity: number;
  crosswindForce: number;
}
