export enum WeatherMode {
  Auto = 'auto',
  Live = 'live',
  Clear = 'clear',
  Sunset = 'sunset',
  Night = 'night',
  Rain = 'rain',
  Fog = 'fog',
}

export enum ActiveWeather {
  Clear = 'clear',
  Sunset = 'sunset',
  Night = 'night',
  Rain = 'rain',
  Fog = 'fog',
}

export interface LiveWeatherInfo {
  locationLabel: string;
  weatherLabelJa: string;
  temperatureC: number;
  mappedWeather: ActiveWeather;
  source: 'geolocation' | 'shintomei' | 'fallback';
  updatedAt: number;
}

export enum CameraMode {
  Chase = 'chase',
  Hood = 'hood',
  Bumper = 'bumper',
}

export enum TrafficDensity {
  Light = 'light',
  Realistic = 'realistic',
  Heavy = 'heavy',
}

export enum QualityMode {
  Ultra = 'ultra',
  Standard = 'standard',
}

export type GpuTier = 'software' | 'integrated' | 'discrete';

export interface GraphicsSettings {
  highResAA: boolean;
  shadows: boolean;
  bloom: boolean;
  godRays: boolean;
  anamorphicFlare: boolean;
  motionBlur: boolean;
  raindropLens: boolean;
  roadPuddles: boolean;
  skyAndTerrainDetail: boolean;
  dynamicReflections: boolean;
  particlesAndWind: boolean;
  headlightSpots: boolean;
}

export type GraphicsFeatureKey = keyof GraphicsSettings;

export type DeviceMode = 'pc' | 'mobile';

export type VehicleType = 'car' | 'bike' | 'ev';

export enum CarPaintId {
  ChampionshipWhite = 'white',
  BaysideBlue = 'blue',
  ShizuokaRed = 'red',
  Gunmetal = 'gunmetal',
  PearlYellow = 'yellow',
}

export enum TrafficArchetype {
  KeiWagon = 'kei',
  Sedan = 'sedan',
  SportsCoupe = 'coupe',
  BoxTruck = 'truck',
  PatrolCar = 'patrol',
}

export type WeatherEventKind = 'none' | 'guerrilla_rain' | 'thunderstorm' | 'dense_fog' | 'crosswind';

export interface TelemetrySnapshot {
  fps: number;
  vehicleType: VehicleType;
  speedKmh: number;
  rpm: number;
  gear: number; // 0 = N/P, -1 = R, 1..6 = forward (or D for EV)
  throttle: number; // 0..1
  brake: number; // 0..1
  steerAngle: number; // -1..1
  gripLevel: number; // 0..1
  slipstreamActive: boolean;
  inTunnel: boolean;
  activeWeather: ActiveWeather;
  weatherProgress: number; // 0..1 if auto
  weatherEventKind: WeatherEventKind;
  weatherEventLabelJa: string;
  weatherEventProgress: number; // 0..1 active intensity
  distanceKm: number;
  maxSpeedKmh: number;
  overtakeCount: number;
  nearMissCount: number;
  nearMissStreak: number;
  score: number;
  kilometerPost: number;
  currentRegionName: string;
  nextMilestoneName: string;
  nextMilestoneType: 'jct' | 'sa' | 'pa' | 'ic';
  nextMilestoneDistM: number;
  nextMilestoneFeature?: string;
  inSaApron: boolean;
  inFreePlaza: boolean;
  activeFacilityKind: 'sa' | 'pa' | null;
  inMergeLane: boolean;
  inIcRamp: boolean;
  inJctRamp: boolean;
  inJctBranch: boolean;
  jctBranchRemainingM: number;
  inIcLocal: boolean;
  icLocalRemainingM: number;
  inStoreInterior: boolean;
  activeStoreNameJa: string;
  leanDeg: number;
  brakeHeat: number;
  inParkingBay: boolean;
  isParked: boolean;
  isSpeedLimited: boolean;
  isBrakingHard: boolean;
  absActive: boolean;
  headlightsOn: boolean;
  passingFlashActive: boolean;
}

export interface MinimapPoint {
  dx: number;
  dz: number;
  rx: number;
  rz: number;
  s: number;
  urban: number;
  inTunnel: boolean;
  suruga: number;
  leftHill: number;
  rightHill: number;
  outerX: number;
}

export interface MinimapAltPoint {
  dx: number;
  dz: number;
}

export interface MinimapTrafficBlip {
  dx: number;
  dz: number;
  kind: 'same' | 'oncoming' | 'patrol';
}

export interface MinimapSignalCross {
  dx: number;
  dz: number;
  yawRel: number;
}

export interface MinimapStorePad {
  dx: number;
  dz: number;
  yawRel: number;
  halfW: number;
  halfL: number;
  type: 0 | 1 | 2 | 3 | 4;
}

export interface MinimapMilestoneMarker {
  dx: number;
  dz: number;
  type: 'jct' | 'sa' | 'pa' | 'ic';
  shortName: string;
  distM: number;
}

export interface MinimapData {
  activeMode: 'highway' | 'jct_viaduct' | 'jct_branch' | 'ic_local';
  activeWeather: ActiveWeather;
  viewRangeM: number;
  speedKmh: number;
  kilometerPost: number;
  roadPointCount: number;
  roadPoints: MinimapPoint[];
  altRoadPointCount: number;
  altRoadPoints: MinimapAltPoint[];
  trafficCount: number;
  trafficBlips: MinimapTrafficBlip[];
  signalCount: number;
  signals: MinimapSignalCross[];
  storeCount: number;
  stores: MinimapStorePad[];
  milestoneMarkersCount: number;
  milestoneMarkers: MinimapMilestoneMarker[];
  fujiActive: boolean;
  fujiDx: number;
  fujiDz: number;
  milestoneLabel: string;
  milestoneDistM: number;
  milestoneType: 'jct' | 'sa' | 'pa' | 'ic' | null;
  milestoneDx: number;
  milestoneDz: number;
  milestoneActive: boolean;
}

export interface IcClearSummary {
  kind?: 'ic' | 'jct';
  jctBranchCompleted?: boolean;
  icLocalCompleted?: boolean;
  routeCompleted?: boolean;
  icName: string;
  branchName: string;
  distanceKm: number;
  maxSpeedKmh: number;
  overtakeCount: number;
  nearMissCount: number;
  score: number;
}

export interface SafetyBannerMessage {
  id: number;
  title: string;
  body: string;
  tone: 'info' | 'warning' | 'humor';
}

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  hornOrFlash: boolean;
  handbrake: boolean;
}
