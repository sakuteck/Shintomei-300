import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  ActiveWeather,
  CameraMode,
  CarPaintId,
  DeviceMode,
  GpuTier,
  GraphicsSettings,
  IcClearSummary,
  InputState,
  QualityMode,
  SafetyBannerMessage,
  TelemetrySnapshot,
  TrafficArchetype,
  TrafficDensity,
  VehicleType,
  WeatherEventKind,
  WeatherMode,
} from '../types/game';
import {
  CAR_PAINTS,
  EXPRESSWAY,
  HUMOROUS_SAFETY_TIPS,
  IC_LOCAL_LENGTH_M,
  IGPU_GRAPHICS_SETTINGS,
  JCT_BRANCH_LENGTH_M,
  LED_BOARD_MESSAGES,
  ROUTE_START_KM_POST,
  ROUTE_TOTAL_LENGTH_M,
  RouteMilestone,
  STANDARD_GRAPHICS_SETTINGS,
  TRAFFIC_PRESETS,
  TRAFFIC_SPECS,
  ULTRA_GRAPHICS_SETTINGS,
  VEHICLE_SPECS,
  WEATHER_CONFIG,
} from './constants';
import { HighwayAudioEngine } from './audio';
import {
  getFacilityProfileAt,
  getIcLocalEndS,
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
} from './highwayWorld';
import {
  createPlayerBike,
  createPlayerCar,
  createPlayerEvCar,
  createTrafficCar,
  PlayerCarRig,
  TrafficCarRig,
} from './models';
import { createProceduralTexturePack, ProceduralTexturePack, updateBikeDashCanvas } from './textures';

interface TrafficVehicle {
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

const TRAFFIC_MASS_KG: Record<TrafficArchetype, number> = {
  [TrafficArchetype.KeiWagon]: 960,
  [TrafficArchetype.Sedan]: 1480,
  [TrafficArchetype.SportsCoupe]: 1410,
  [TrafficArchetype.BoxTruck]: 13500,
  [TrafficArchetype.PatrolCar]: 1620,
};

const AUTO_WEATHER_SEQUENCE: ActiveWeather[] = [
  ActiveWeather.Clear,
  ActiveWeather.Sunset,
  ActiveWeather.Night,
  ActiveWeather.Rain,
  ActiveWeather.Fog,
];

interface GpuProfile {
  gpuTier: GpuTier;
  isSoftwareGl: boolean;
  maxSamples: number;
  maxTextureSize: number;
  isHighTierGpu: boolean;
}

function detectGpuProfile(): GpuProfile {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      return {
        gpuTier: 'software',
        isSoftwareGl: true,
        maxSamples: 0,
        maxTextureSize: 2048,
        isHighTierGpu: false,
      };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    const maxSamples = Number(gl.getParameter(gl.MAX_SAMPLES) || 4);
    const maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    const isDiscreteGpu =
      !isSoftwareGl &&
      /RTX|GTX|GeForce|Radeon (RX|Pro)|RX \d|Arc |Apple M\d+ (Pro|Max|Ultra)|Quadro|Tesla/i.test(gpu);
    const gpuTier: GpuTier = isSoftwareGl ? 'software' : isDiscreteGpu ? 'discrete' : 'integrated';
    return {
      gpuTier,
      isSoftwareGl,
      maxSamples: isSoftwareGl
        ? 0
        : gpuTier === 'discrete'
          ? Math.min(8, Math.max(2, maxSamples))
          : Math.min(4, Math.max(2, maxSamples)),
      maxTextureSize,
      isHighTierGpu: gpuTier === 'discrete',
    };
  } catch {
    return {
      gpuTier: 'software',
      isSoftwareGl: true,
      maxSamples: 0,
      maxTextureSize: 2048,
      isHighTierGpu: false,
    };
  }
}

function createDynamicEnvironmentRig(): {
  envScene: THREE.Scene;
  envMat: THREE.ShaderMaterial;
  envGeo: THREE.SphereGeometry;
} {
  const envScene = new THREE.Scene();

  // Procedural sky-to-tunnel-to-wet-asphalt sphere for real-time clearcoat lacquer reflections
  const envGeo = new THREE.SphereGeometry(50, 32, 20);
  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uZenithColor: { value: new THREE.Color(0x1e5aa8) },
      uHorizonColor: { value: new THREE.Color(0xb6dcf7) },
      uSunColor: { value: new THREE.Color(0xfff3de) },
      uSunDir: { value: new THREE.Vector3(0.22, 0.58, -0.88).normalize() },
      uLampIntensity: { value: 0.0 },
      uTunnelBlend: { value: 0.0 },
      uRainAmount: { value: 0.0 },
      uScrollPhase: { value: 0.0 },
      uGantryPhase: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uLampIntensity;
      uniform float uTunnelBlend;
      uniform float uRainAmount;
      uniform float uScrollPhase;
      uniform float uGantryPhase;
      varying vec3 vDir;

      void main() {
        vec3 dir = normalize(vDir);
        float y = dir.y;
        vec3 groundCol = mix(vec3(0.08, 0.1, 0.13), vec3(0.18, 0.22, 0.28), uRainAmount * 0.72);

        vec3 outdoorCol = y >= 0.0
          ? mix(uHorizonColor, uZenithColor, pow(y, 0.54))
          : mix(uHorizonColor * (0.44 + uRainAmount * 0.28), groundCol, smoothstep(0.0, -0.35, y));

        // Sun highlight disc & sky scatter
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        outdoorCol += uSunColor * (pow(sunDot, 32.0) * 1.85 + pow(sunDot, 6.0) * 0.3) * (1.0 - uRainAmount * 0.65);

        // Rolling overhead highway gantry & bridge silhouettes passing over clearcoat hood/tank
        if (y > 0.05 && y < 0.78) {
          float gantryWave = sin(dir.z * 2.2 + uGantryPhase * 6.28318);
          float gantryBar = smoothstep(0.92, 0.99, gantryWave) * smoothstep(0.14, 0.55, y);
          outdoorCol *= (1.0 - gantryBar * 0.62);
        }

        // Rolling overhead highway streetlamp reflection streaks at Sunset/Night/Rain
        if (uLampIntensity > 0.02 && y > 0.04) {
          float lampWave = sin(dir.z * 8.5 + uScrollPhase * 6.28318);
          float lampStreak = smoothstep(0.86, 0.99, lampWave) * smoothstep(0.07, 0.45, y) * smoothstep(0.88, 0.32, y);
          float centerMask = smoothstep(0.75, 0.05, abs(dir.x));
          outdoorCol += vec3(1.0, 0.85, 0.6) * lampStreak * centerMask * uLampIntensity * 2.55;
        }

        // Oncoming white headlights & ahead red taillight glints along horizon
        if (abs(y) < 0.14) {
          float trafficPulse = smoothstep(0.78, 0.98, sin(dir.z * 6.0 - uScrollPhase * 12.566));
          float leftBeam = smoothstep(0.55, 0.15, dir.x + 0.35);
          float rightTail = smoothstep(0.55, 0.15, 0.25 - dir.x);
          outdoorCol += vec3(1.2, 1.3, 1.45) * trafficPulse * leftBeam * (0.25 + uLampIntensity * 0.65) * 0.35;
          outdoorCol += vec3(1.4, 0.18, 0.14) * trafficPulse * rightTail * (0.25 + uLampIntensity * 0.65) * 0.28;
        }

        // Wet-road taillight/headlight reflection shimmer in lower hemisphere
        if (uRainAmount > 0.08 && y < 0.0) {
          float wetGlow = smoothstep(-0.34, -0.02, y);
          outdoorCol += mix(uHorizonColor, vec3(1.0, 0.38, 0.24), 0.3) * wetGlow * uRainAmount * 0.58;
        }

        // Warm sodium-lit tunnel ceiling light strips & concrete arch wall reflection
        vec3 tunnelCol = vec3(0.06, 0.055, 0.05);
        float tunnelStripZ = smoothstep(0.45, 0.95, sin(dir.z * 11.0 + uScrollPhase * 9.0));
        float tunnelStripX = smoothstep(0.28, 0.08, abs(abs(dir.x) - 0.26));
        float tunnelCeiling = smoothstep(0.22, 0.65, y);
        tunnelCol += vec3(1.85, 1.15, 0.45) * tunnelStripZ * tunnelStripX * tunnelCeiling;
        if (y < 0.0) {
          tunnelCol += vec3(0.28, 0.19, 0.11) * smoothstep(-0.4, 0.0, y);
        }

        vec3 col = mix(outdoorCol, tunnelCol, clamp(uTunnelBlend, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(envGeo, envMat));
  return { envScene, envMat, envGeo };
}

const UltraCinematicPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSpeedNorm: { value: 0.0 },
    uUltraFx: { value: 1.0 },
    uEnableMotionBlur: { value: 1.0 },
    uEnableGodRays: { value: 1.0 },
    uEnableFlare: { value: 1.0 },
    uEnableRaindropLens: { value: 1.0 },
    uSampleTier: { value: 1.0 },
    uTime: { value: 0.0 },
    uSunScreenPos: { value: new THREE.Vector2(0.58, 0.62) },
    uSunShaftStrength: { value: 0.0 },
    uSunShaftColor: { value: new THREE.Color(0xffe1b0) },
    uRainAmount: { value: 0.0 },
    uTunnelBlend: { value: 0.0 },
    uAspect: { value: 1.777 },
    uImpactShock: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uSpeedNorm;
    uniform float uUltraFx;
    uniform float uEnableMotionBlur;
    uniform float uEnableGodRays;
    uniform float uEnableFlare;
    uniform float uEnableRaindropLens;
    uniform float uSampleTier;
    uniform float uTime;
    uniform vec2 uSunScreenPos;
    uniform float uSunShaftStrength;
    uniform vec3 uSunShaftColor;
    uniform float uRainAmount;
    uniform float uTunnelBlend;
    uniform float uAspect;
    uniform float uImpactShock;
    varying vec2 vUv;

    float postHash(vec2 p) {
      p = fract(p * vec2(123.34, 345.45));
      p += dot(p, p + 34.345);
      return fract(p.x * p.y);
    }

    vec3 raindropNormalAndGlint(vec2 uv, float t, float edgeMask) {
      vec2 aspectUv = vec2(uv.x * uAspect, uv.y);
      vec2 grid = aspectUv * vec2(15.0, 9.5);
      grid.y += t * 0.55;
      vec2 id = floor(grid);
      vec2 gv = fract(grid) - 0.5;
      float n = postHash(id);
      if (n < 0.52) return vec3(0.0);
      float w = sin(t * 2.1 + n * 18.0) * 0.16;
      vec2 dropPos = vec2(w, (fract(n * 37.0) - 0.5) * 0.45);
      vec2 d = gv - dropPos;
      float r = length(d * vec2(1.0, 1.25));
      float radius = mix(0.11, 0.23, fract(n * 13.7));
      float mask = smoothstep(radius, radius * 0.35, r) * edgeMask;
      float glint = smoothstep(radius * 0.72, radius * 0.45, r) * smoothstep(radius * 0.18, radius * 0.48, r) * mask;
      return vec3(-d.x * mask * 0.11, -d.y * mask * 0.11, glint);
    }

    void main() {
      vec2 center = vec2(0.5, 0.48);
      vec2 dir = vUv - center;
      float dist = length(dir);

      vec2 sampleBaseUv = vUv;
      float dropGlint = 0.0;
      float wetLens = uRainAmount * (1.0 - uTunnelBlend) * step(0.5, uEnableRaindropLens);
      if (wetLens > 0.08) {
        float outerLens = smoothstep(0.26, 0.72, dist);
        vec3 drop = raindropNormalAndGlint(vUv, uTime, outerLens);
        sampleBaseUv = clamp(vUv + drop.xy * wetLens, 0.001, 0.999);
        dropGlint = drop.z * wetLens;
      }

      // Keep wide central focal zone 100% sharp so signs & ahead cars stay crisp at 300km/h
      float edgeMask = smoothstep(0.32, 0.78, dist);
      float blurAmt = uSpeedNorm * edgeMask * (uUltraFx > 0.5 ? 0.017 : 0.011);

      vec3 col = texture2D(tDiffuse, sampleBaseUv).rgb;
      if (uEnableMotionBlur > 0.5 && blurAmt > 0.0004) {
        vec3 acc = col;
        if (uSampleTier > 0.5) {
          for (int i = 1; i <= 10; i++) {
            float fi = float(i) / 10.0;
            vec2 sampleUv = sampleBaseUv - dir * (blurAmt * fi);
            acc += texture2D(tDiffuse, clamp(sampleUv, 0.001, 0.999)).rgb;
          }
          col = acc / 11.0;
        } else {
          for (int i = 1; i <= 6; i++) {
            float fi = float(i) / 6.0;
            vec2 sampleUv = sampleBaseUv - dir * (blurAmt * fi);
            acc += texture2D(tDiffuse, clamp(sampleUv, 0.001, 0.999)).rgb;
          }
          col = acc / 7.0;
        }

        // High-speed optical chromatic dispersion at outer periphery
        float ca = uSpeedNorm * edgeMask * (uUltraFx > 0.5 ? 0.0034 : 0.0022);
        float r = texture2D(tDiffuse, clamp(sampleBaseUv + dir * ca, 0.001, 0.999)).r;
        float b = texture2D(tDiffuse, clamp(sampleBaseUv - dir * ca, 0.001, 0.999)).b;
        col.r = mix(col.r, r, 0.7);
        col.b = mix(col.b, b, 0.7);
      }

      if (uUltraFx > 0.5) {
        // 1. Screen-Space Volumetric Sun Shafts (GPU Crepuscular God-Rays, adaptive taps for iGPU/Discrete)
        if (uEnableGodRays > 0.5 && uSunShaftStrength > 0.01) {
          if (uSampleTier > 0.5) {
            vec2 deltaUv = (sampleBaseUv - uSunScreenPos) * (0.78 / 14.0);
            vec2 rayUv = sampleBaseUv;
            float illuminationDecay = 1.0;
            float shaftAcc = 0.0;
            for (int i = 0; i < 14; i++) {
              rayUv -= deltaUv;
              vec3 sc = texture2D(tDiffuse, clamp(rayUv, 0.002, 0.998)).rgb;
              float lum = dot(sc, vec3(0.2126, 0.7152, 0.0722));
              float skyExtract = smoothstep(0.76, 1.38, lum);
              shaftAcc += skyExtract * illuminationDecay * 0.075;
              illuminationDecay *= 0.93;
            }
            col += uSunShaftColor * shaftAcc * uSunShaftStrength;
          } else {
            vec2 deltaUv = (sampleBaseUv - uSunScreenPos) * (0.78 / 7.0);
            vec2 rayUv = sampleBaseUv;
            float illuminationDecay = 1.0;
            float shaftAcc = 0.0;
            for (int i = 0; i < 7; i++) {
              rayUv -= deltaUv;
              vec3 sc = texture2D(tDiffuse, clamp(rayUv, 0.002, 0.998)).rgb;
              float lum = dot(sc, vec3(0.2126, 0.7152, 0.0722));
              float skyExtract = smoothstep(0.76, 1.38, lum);
              shaftAcc += skyExtract * illuminationDecay * 0.145;
              illuminationDecay *= 0.87;
            }
            col += uSunShaftColor * shaftAcc * uSunShaftStrength;
          }
        }

        // 2. Horizontal Anamorphic Cinema Lens Flare on HDR headlights/taillights/sun glints
        if (uEnableFlare > 0.5) {
          vec3 glint = vec3(0.0);
          if (uSampleTier > 0.5) {
            for (int s = -4; s <= 4; s++) {
              if (s == 0) continue;
              float w = 1.0 - abs(float(s)) * 0.16;
              vec2 gUv = clamp(sampleBaseUv + vec2(float(s) * 0.0062, 0.0), 0.001, 0.999);
              vec3 sc = texture2D(tDiffuse, gUv).rgb;
              float lum = dot(sc, vec3(0.2126, 0.7152, 0.0722));
              glint += max(sc - vec3(0.95), vec3(0.0)) * smoothstep(0.95, 1.48, lum) * w;
            }
            col += glint * 0.075;
          } else {
            for (int s = -2; s <= 2; s++) {
              if (s == 0) continue;
              float w = 1.0 - abs(float(s)) * 0.25;
              vec2 gUv = clamp(sampleBaseUv + vec2(float(s) * 0.011, 0.0), 0.001, 0.999);
              vec3 sc = texture2D(tDiffuse, gUv).rgb;
              float lum = dot(sc, vec3(0.2126, 0.7152, 0.0722));
              glint += max(sc - vec3(0.95), vec3(0.0)) * smoothstep(0.95, 1.48, lum) * w;
            }
            col += glint * 0.135;
          }
        }

        // 3. Raindrop specular edge glints
        if (dropGlint > 0.001) {
          col += vec3(0.85, 0.92, 1.0) * dropGlint * 0.42;
        }

        // 4. Subtle warm optical film halation on extreme HDR peaks & micro-contrast polish
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float halation = smoothstep(1.12, 1.75, luma);
        col += vec3(0.14, 0.045, 0.015) * halation * 0.45;
        vec3 satCol = mix(vec3(luma), col, 1.09);
        col = mix(col, satCol, 0.88);
      }

      // Collision kinetic shockwave chromatic dispersion & peripheral jolt flash
      if (uImpactShock > 0.004) {
        float shockCa = uImpactShock * (0.0045 + dist * 0.016);
        float sr = texture2D(tDiffuse, clamp(sampleBaseUv + dir * shockCa, 0.001, 0.999)).r;
        float sb = texture2D(tDiffuse, clamp(sampleBaseUv - dir * shockCa, 0.001, 0.999)).b;
        col.r = mix(col.r, sr, min(0.92, uImpactShock * 0.95));
        col.b = mix(col.b, sb, min(0.92, uImpactShock * 0.95));
        float edgePulse = smoothstep(0.28, 0.92, dist) * uImpactShock;
        col += vec3(0.28, 0.09, 0.03) * edgePulse * 0.55;
      }

      // Subtle cinematic vignette (slightly stronger at extreme 300km/h speed)
      float vig = smoothstep(0.96, 0.36, dist);
      col *= mix(1.0, 0.84 - uSpeedNorm * 0.1 - uImpactShock * 0.14, 1.0 - vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class HighwayEngine {
  private container: HTMLElement;
  private gpuProfile: GpuProfile;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private speedFxPass: ShaderPass | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private resizeFollowupTimer = 0;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private dynamicEnvScene: THREE.Scene;
  private dynamicEnvMat: THREE.ShaderMaterial;
  private dynamicEnvGeo: THREE.SphereGeometry;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private envRebuildTimer = 0;

  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight | null = null;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private headSpotLeft: THREE.SpotLight | null = null;
  private headSpotRight: THREE.SpotLight | null = null;
  private spotTargetLeft: THREE.Object3D | null = null;
  private spotTargetRight: THREE.Object3D | null = null;
  private brakePointLight: THREE.PointLight | null = null;
  private exhaustFlashLight: THREE.PointLight | null = null;

  private textures: ProceduralTexturePack;
  private world: HighwayWorld;
  private playerRigs: Record<VehicleType, PlayerCarRig>;
  private playerCar: PlayerCarRig;
  private vehicleType: VehicleType = 'car';
  private currentPaint: CarPaintId = CarPaintId.ChampionshipWhite;
  private audio: HighwayAudioEngine;

  // Traffic pools
  private sameDirPool: TrafficVehicle[] = [];
  private oncomingPool: TrafficVehicle[] = [];
  private trafficDensity: TrafficDensity = TrafficDensity.Realistic;

  // Quality, Device & Weather State
  private qualityMode: QualityMode = QualityMode.Standard;
  private graphicsSettings: GraphicsSettings = { ...STANDARD_GRAPHICS_SETTINGS };
  private deviceMode: DeviceMode = 'pc';
  private analogSteer: number | null = null;
  private shiftFlameTimer = 0;
  private shiftCutTimer = 0;
  private brakeGlow = 0;
  private running = false;
  private attractMode = true;
  private attractS = 40;
  private weatherMode: WeatherMode = WeatherMode.Auto;
  private liveTargetWeather: ActiveWeather = ActiveWeather.Clear;
  private activeWeather: ActiveWeather = ActiveWeather.Clear;
  private autoWeatherTimer = 0;
  private readonly autoWeatherDuration = 75;

  // Interpolated weather state
  private curSkyColor = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].skyColor);
  private curSkyZenith = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].skyZenithColor);
  private curSkyHorizon = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].skyHorizonColor);
  private curFogColor = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].fogColor);
  private curSunColor = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].sunColor);
  private curHemiSky = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].hemiSky);
  private curHemiGround = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].hemiGround);
  private curFogDensity = WEATHER_CONFIG[ActiveWeather.Clear].fogDensity;
  private curSunIntensity = WEATHER_CONFIG[ActiveWeather.Clear].sunIntensity;
  private curSunElevation = WEATHER_CONFIG[ActiveWeather.Clear].sunElevation;
  private curHemiIntensity = WEATHER_CONFIG[ActiveWeather.Clear].hemiIntensity;
  private curAsphaltRoughness = WEATHER_CONFIG[ActiveWeather.Clear].asphaltRoughness;
  private curAsphaltEnv = WEATHER_CONFIG[ActiveWeather.Clear].asphaltEnvIntensity;
  private curLampIntensity = WEATHER_CONFIG[ActiveWeather.Clear].lampIntensity;
  private curRainAmount = WEATHER_CONFIG[ActiveWeather.Clear].rainIntensity;
  private curBloomStrength = WEATHER_CONFIG[ActiveWeather.Clear].bloomStrength;
  private curExposure = WEATHER_CONFIG[ActiveWeather.Clear].exposure;
  private curStarIntensity = WEATHER_CONFIG[ActiveWeather.Clear].starIntensity;
  private curTunnelBlend = 0;

  // Player Physics State
  private playerS = 40;
  private playerLaneOffset = 0;
  private playerSpeedMs = 120 / 3.6; // Start cruising right at Shin-Tomei's 120 km/h!
  private playerLatVel = 0;
  private playerRelYaw = 0;
  private playerSteer = 0;
  private playerGear = 4;
  private playerRpm = 4100;
  private playerPitch = 0;
  private playerRoll = 0;
  private wheelSpinAngle = 0;
  private wiperPhase = 0;
  private isReversing = false;
  private reverseHoldTimer = 0;
  private isParked = false;
  private inFreePlaza = false;
  private plazaHeading = 0;
  private saParkAwardedId = '';
  private jctState: {
    milestone: RouteMilestone;
    phase: 'viaduct' | 'highway';
    worldS: number;
    t: number;
    lateralOffset: number;
  } | null = null;
  private jctClearTriggeredForS = -9999;
  private icLocalState: { milestone: RouteMilestone; worldS: number; startS: number } | null = null;
  private icTollPassedForS = -9999;
  private smoothThrottle = 0;
  private smoothBrake = 0;
  private brakeHeat = 0;
  private bikeGearClutchTimer = 0;

  // Stats
  private distanceM = 0;
  private maxSpeedKmh = 120;
  private overtakeCount = 0;
  private nearMissCount = 0;
  private nearMissStreak = 0;
  private nearMissStreakTimer = 0;
  private score = 0;
  private hit300Triggered = false;
  private cameraShake = 0;
  private impactPitchVel = 0;
  private impactRollVel = 0;
  private impactYawKick = 0;
  private impactGripPenalty = 0;
  private impactShock = 0;
  private camImpactZ = 0;
  private camImpactRoll = 0;
  private hitStopTimer = 0;
  private scrapeAmount = 0;
  private scrapeSparkTimer = 0;
  private crashBannerCooldown = 0;
  private lastAnnouncedMilestoneId = '';
  private lastZoneAnnounced: 'none' | 'kanagawa-unopened' | 'gotenba-120' | 'aichi-100' = 'none';
  private saRestAwardedId = '';
  private wasInSaApron = false;
  private icClearTriggeredForS = -9999;

  // Sudden Dynamic Weather Events (Guerrilla Rain, Thunderstorm, Dense Fog, Crosswind)
  private weatherEventKind: WeatherEventKind = 'none';
  private weatherEventLabelJa = '';
  private weatherEventTimer = 0;
  private weatherEventDuration = 32;
  private weatherEventCooldown = 28;
  private weatherEventIntensity = 0;
  private crosswindSign: -1 | 1 = 1;
  private crosswindForce = 0;
  private lightningFlash = 0;
  private lightningNextTimer = 2.4;
  private bikeDashTimer = 0;

  // Camera
  private cameraMode: CameraMode = CameraMode.Chase;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camLagX = 0;
  private camLagY = 0;
  private camLagZ = 0;
  private camLongOffset = 0;
  private camInitialized = false;

  // Inputs & Callbacks
  private input: InputState = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    hornOrFlash: false,
    handbrake: false,
  };
  private onTelemetry: (snap: TelemetrySnapshot) => void;
  private onSafetyBanner: (msg: SafetyBannerMessage) => void;
  private onIcExitClear?: (summary: IcClearSummary) => void;
  private onContextLost?: () => void;

  // Loop
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private telemetryEmitAcc = 0;
  private tipTimer = 18;
  private tipIndex = 0;
  private bannerSeq = 1;
  private hornCooldown = 0;
  private laneSplitCooldown = 0;

  // Zero-GC scratch objects
  private readonly _targetSky = new THREE.Color();
  private readonly _targetZenith = new THREE.Color();
  private readonly _targetHorizon = new THREE.Color();
  private readonly _targetFog = new THREE.Color();
  private readonly _targetSun = new THREE.Color();
  private readonly _targetHemiSky = new THREE.Color();
  private readonly _targetHemiGround = new THREE.Color();
  private readonly _desiredCamPos = new THREE.Vector3();
  private readonly _desiredCamLook = new THREE.Vector3();
  private readonly _sunWorldPos = new THREE.Vector3();
  private readonly _sunDirVec = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    callbacks: {
      onTelemetry: (snap: TelemetrySnapshot) => void;
      onSafetyBanner: (msg: SafetyBannerMessage) => void;
      onIcExitClear?: (summary: IcClearSummary) => void;
      onContextLost?: () => void;
    },
  ) {
    this.container = container;
    this.onTelemetry = callbacks.onTelemetry;
    this.onSafetyBanner = callbacks.onSafetyBanner;
    this.onIcExitClear = callbacks.onIcExitClear;
    this.onContextLost = callbacks.onContextLost;

    this.gpuProfile = detectGpuProfile();
    this.isSoftwareGl = this.gpuProfile.isSoftwareGl;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = this.curSkyColor.clone();
    this.fog = new THREE.FogExp2(this.curFogColor.getHex(), this.curFogDensity);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.15, 1400);

    // Dynamic Real-Time Horizon-Sky-Tunnel PMREM Environment Map
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envRig = createDynamicEnvironmentRig();
    this.dynamicEnvScene = envRig.envScene;
    this.dynamicEnvMat = envRig.envMat;
    this.dynamicEnvGeo = envRig.envGeo;
    this.envRenderTarget = this.pmremGenerator.fromScene(this.dynamicEnvScene, 0.025);
    this.scene.environment = this.envRenderTarget.texture;

    // 3-Point Outdoor Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x9bd2ff, 0x3b4838, 1.08);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 2.9);
    this.sunLight.castShadow = false;
    const shadowSize = this.isSoftwareGl ? 512 : 1024;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.radius = 2.2;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 210;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00032;
    this.sunLight.shadow.normalBias = 0.016;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    if (!this.isSoftwareGl) {
      this.rimLight = new THREE.DirectionalLight(0x9bc8ff, 0);
      this.rimLight.castShadow = false;
      this.scene.add(this.rimLight);
      this.scene.add(this.rimLight.target);
    }

    // Procedural Textures, Scenery, Car/Bike/EV Rigs, Traffic, Audio
    this.textures = createProceduralTexturePack(this.renderer);
    this.world = new HighwayWorld(this.scene, this.textures, this.isSoftwareGl);
    this.playerRigs = {
      car: createPlayerCar(this.textures, CarPaintId.ChampionshipWhite, this.isSoftwareGl),
      bike: createPlayerBike(this.textures, CarPaintId.ChampionshipWhite, this.isSoftwareGl),
      ev: createPlayerEvCar(this.textures, CarPaintId.ChampionshipWhite, this.isSoftwareGl),
    };
    (['car', 'bike', 'ev'] as VehicleType[]).forEach((vt) => {
      const rig = this.playerRigs[vt];
      rig.root.rotation.order = 'YXZ';
      rig.root.visible = vt === this.vehicleType;
      this.scene.add(rig.root);
    });
    this.playerCar = this.playerRigs[this.vehicleType];

    // Ultra-HD Real Dynamic SpotLight Headlights & Rear Brake Light on Player Rig
    if (!this.isSoftwareGl) {
      this.headSpotLeft = new THREE.SpotLight(0xeef6ff, 0, 125, Math.PI * 0.16, 0.55, 1.35);
      this.headSpotRight = new THREE.SpotLight(0xeef6ff, 0, 125, Math.PI * 0.16, 0.55, 1.35);
      this.spotTargetLeft = new THREE.Object3D();
      this.spotTargetRight = new THREE.Object3D();
      this.spotTargetLeft.position.set(-1.1, 0.05, -48);
      this.spotTargetRight.position.set(1.1, 0.05, -48);
      this.headSpotLeft.target = this.spotTargetLeft;
      this.headSpotRight.target = this.spotTargetRight;

      this.brakePointLight = new THREE.PointLight(0xff1826, 0, 12, 1.8);
      this.exhaustFlashLight = new THREE.PointLight(0xff6b1a, 0, 9, 1.8);
      this.attachLightsToActiveRig();
    }

    this.audio = new HighwayAudioEngine();

    this.initTrafficPools();
    this.resetTrafficPositions();

    // Defer Ultra-HD EffectComposer & 4x MSAA HalfFloat target until QualityMode.Ultra is enabled so startup stays fast & light.

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private initComposer(w: number, h: number): void {
    const pixelRatio = this.renderer.getPixelRatio();
    this.composerTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(w * pixelRatio)),
      Math.max(1, Math.floor(h * pixelRatio)),
      {
        type: THREE.HalfFloatType,
        samples: this.gpuProfile.maxSamples,
      },
    );
    this.composer = new EffectComposer(this.renderer, this.composerTarget);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // Calibrated HDR bloom (threshold 1.12) illuminates headlights, taillights, LEDs, and sun glints crisply
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.48, 1.12);
    this.bloomPass.enabled = false;
    this.composer.addPass(this.bloomPass);

    // GPU-Exclusive Screen-Space Volumetric Sun Shafts, Raindrop Lens Refraction, Anamorphic Glare & Speed Blur
    this.speedFxPass = new ShaderPass(UltraCinematicPostShader);
    this.composer.addPass(this.speedFxPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost?.();
  };

  private handleOrientationChange = () => {
    this.handleResize();
    requestAnimationFrame(() => this.handleResize());
    window.clearTimeout(this.resizeFollowupTimer);
    this.resizeFollowupTimer = window.setTimeout(() => this.handleResize(), 180);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w < 2 || h < 2) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  };

  private initTrafficPools(): void {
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
      const rig = createTrafficCar(arch, color, this.textures);
      rig.root.visible = false;
      this.scene.add(rig.root);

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
      const rig = createTrafficCar(arch, color, this.textures);
      rig.root.visible = false;
      this.scene.add(rig.root);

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

  private resetTrafficPositions(baseS = this.playerS, minAheadM = 85): void {
    const preset = TRAFFIC_PRESETS[this.trafficDensity];
    const inLocal = Boolean(this.icLocalState);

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
        const cruiseKmh = inLocal ? 46 + Math.random() * 12 : this.sampleTrafficCruiseKmh(v.archetype, candidateS);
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

  // Public Control API
  public setRunning(running: boolean): void {
    this.running = running;
    if (running) {
      if (this.attractMode) {
        this.attractMode = false;
        this.camInitialized = false;
        this.resetTrafficPositions(this.playerS);
        this.syncPlayerCarTransform(0, 0);
      }
      this.audio.init();
    }
  }

  public setAttractMode(enabled: boolean): void {
    if (this.attractMode === enabled) return;
    this.attractMode = enabled;
    this.camInitialized = false;
    if (enabled) {
      this.attractS = 40;
      this.resetTrafficPositions(this.attractS);
    } else {
      this.resetTrafficPositions(this.playerS);
      this.syncPlayerCarTransform(0, 0);
    }
  }

  public unlockAudio(): void {
    this.audio.init();
  }

  public setDeviceMode(mode: DeviceMode): void {
    this.deviceMode = mode;
    if (mode === 'pc') this.analogSteer = null;
    this.applyGraphicsSettings(this.graphicsSettings);
  }

  public setAnalogSteer(steer: number | null): void {
    this.analogSteer = steer === null ? null : THREE.MathUtils.clamp(steer, -1, 1);
  }

  public getGpuTier(): GpuTier {
    return this.gpuProfile.gpuTier;
  }

  public getGraphicsSettings(): GraphicsSettings {
    return { ...this.graphicsSettings };
  }

  private needsPostComposer(fx: GraphicsSettings = this.graphicsSettings): boolean {
    return (
      !this.isSoftwareGl &&
      (fx.bloom || fx.godRays || fx.anamorphicFlare || fx.motionBlur || fx.raindropLens)
    );
  }

  public setQualityMode(mode: QualityMode): void {
    this.qualityMode = mode;
    const next =
      mode === QualityMode.Ultra
        ? this.gpuProfile.gpuTier === 'integrated'
          ? { ...IGPU_GRAPHICS_SETTINGS }
          : { ...ULTRA_GRAPHICS_SETTINGS }
        : { ...STANDARD_GRAPHICS_SETTINGS };
    this.graphicsSettings = next;
    this.applyGraphicsSettings(next);
  }

  public setGraphicsSettings(next: GraphicsSettings): void {
    this.graphicsSettings = { ...next };
    const anyHeavyOn =
      next.shadows ||
      next.bloom ||
      next.godRays ||
      next.anamorphicFlare ||
      next.roadPuddles ||
      next.dynamicReflections ||
      next.skyAndTerrainDetail ||
      next.highResAA;
    this.qualityMode = anyHeavyOn ? QualityMode.Ultra : QualityMode.Standard;
    this.applyGraphicsSettings(this.graphicsSettings);
  }

  private applyGraphicsSettings(fx: GraphicsSettings): void {
    if (!this.isSoftwareGl) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const maxDpr =
        this.deviceMode === 'mobile'
          ? 1.75
          : this.gpuProfile.gpuTier === 'discrete'
            ? 2.5
            : 1.5;
      const targetRatio = fx.highResAA
        ? Math.min(window.devicePixelRatio, maxDpr)
        : Math.min(window.devicePixelRatio, 1.0);
      this.renderer.setPixelRatio(targetRatio);

      const prevShadows = this.renderer.shadowMap.enabled;
      const nextShadows = fx.shadows;
      this.renderer.shadowMap.enabled = nextShadows;
      this.sunLight.castShadow = nextShadows;
      const targetShadowSize = nextShadows
        ? Math.min(
            this.gpuProfile.maxTextureSize,
            this.gpuProfile.gpuTier === 'discrete' ? 4096 : 2048,
          )
        : 1024;
      if (this.sunLight.shadow.mapSize.width !== targetShadowSize) {
        this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }

      if (this.needsPostComposer(fx) && !this.composer) {
        this.initComposer(w, h);
      }
      if (fx.dynamicReflections) {
        this.envRebuildTimer = 999;
      }

      if (prevShadows !== nextShadows) {
        if (nextShadows) {
          this.renderer.shadowMap.needsUpdate = true;
        }
        this.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat) mat.needsUpdate = true;
          }
        });
      }

      this.renderer.setSize(w, h);
      if (this.composer) {
        this.composer.setPixelRatio(targetRatio);
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) {
        this.bloomPass.resolution.set(w, h);
      }
    }
  }

  private attachLightsToActiveRig(): void {
    if (!this.headSpotLeft || !this.headSpotRight || !this.spotTargetLeft || !this.spotTargetRight || !this.brakePointLight) {
      return;
    }
    const isBike = this.vehicleType === 'bike';
    const xOff = isBike ? 0.12 : 0.74;
    const yOff = isBike ? 0.78 : 0.58;
    const zOff = isBike ? -0.95 : -2.32;
    this.headSpotLeft.position.set(-xOff, yOff, zOff);
    this.headSpotRight.position.set(xOff, yOff, zOff);
    this.brakePointLight.position.set(0, isBike ? 0.85 : 0.72, isBike ? 1.15 : 2.75);

    this.playerCar.bodyPivot.add(this.headSpotLeft);
    this.playerCar.bodyPivot.add(this.headSpotRight);
    this.playerCar.bodyPivot.add(this.spotTargetLeft);
    this.playerCar.bodyPivot.add(this.spotTargetRight);
    this.playerCar.bodyPivot.add(this.brakePointLight);
    if (this.exhaustFlashLight) {
      this.exhaustFlashLight.position.set(isBike ? 0.2 : 0.5, isBike ? 0.45 : 0.32, isBike ? 1.05 : 2.55);
      this.playerCar.bodyPivot.add(this.exhaustFlashLight);
    }
  }

  public setVehicleType(type: VehicleType): void {
    if (this.vehicleType === type) return;
    this.playerCar.root.visible = false;
    this.vehicleType = type;
    this.playerCar = this.playerRigs[type];
    this.playerCar.root.visible = true;
    this.attachLightsToActiveRig();
    this.setCarPaint(this.currentPaint);
    const spec = VEHICLE_SPECS[type];
    if (spec.IS_DIRECT_DRIVE && this.playerGear > 1) {
      this.playerGear = 1;
    } else if (!spec.IS_DIRECT_DRIVE && this.playerGear > spec.GEAR_RATIOS.length) {
      this.playerGear = spec.GEAR_RATIOS.length;
    }
    this.camInitialized = false;
  }

  public resetRun(): void {
    this.world.setJctBranch(null);
    this.playerS = 40;
    this.playerLaneOffset = 0;
    this.playerSpeedMs = 120 / 3.6;
    this.playerLatVel = 0;
    this.playerRelYaw = 0;
    this.playerSteer = 0;
    this.shiftCutTimer = 0;
    this.playerGear = VEHICLE_SPECS[this.vehicleType].IS_DIRECT_DRIVE ? 1 : 4;
    this.isReversing = false;
    this.reverseHoldTimer = 0;
    this.isParked = false;
    this.inFreePlaza = false;
    this.plazaHeading = 0;
    this.saParkAwardedId = '';
    this.jctState = null;
    this.jctClearTriggeredForS = -9999;
    this.icLocalState = null;
    this.icTollPassedForS = -9999;
    this.smoothThrottle = 0;
    this.smoothBrake = 0;
    this.brakeHeat = 0;
    this.bikeGearClutchTimer = 0;
    this.distanceM = 0;
    this.maxSpeedKmh = 120;
    this.overtakeCount = 0;
    this.nearMissCount = 0;
    this.nearMissStreak = 0;
    this.score = 0;
    this.hit300Triggered = false;
    this.cameraShake = 0;
    this.impactPitchVel = 0;
    this.impactRollVel = 0;
    this.impactYawKick = 0;
    this.impactGripPenalty = 0;
    this.impactShock = 0;
    this.camImpactZ = 0;
    this.camImpactRoll = 0;
    this.hitStopTimer = 0;
    this.scrapeAmount = 0;
    this.scrapeSparkTimer = 0;
    this.crashBannerCooldown = 0;
    this.lastAnnouncedMilestoneId = '';
    this.lastZoneAnnounced = 'none';
    this.saRestAwardedId = '';
    this.wasInSaApron = false;
    this.icClearTriggeredForS = -9999;
    this.weatherEventKind = 'none';
    this.weatherEventLabelJa = '';
    this.weatherEventTimer = 0;
    this.weatherEventDuration = 32;
    this.weatherEventCooldown = 26 + Math.random() * 18;
    this.weatherEventIntensity = 0;
    this.crosswindForce = 0;
    this.lightningFlash = 0;
    this.lightningNextTimer = 2.4;
    this.bikeDashTimer = 0;
    this.attractS = 40;
    this.camInitialized = false;
    this.resetTrafficPositions(this.attractMode ? this.attractS : this.playerS);
    this.pushSafetyBanner({
      title: '【走行スタート】海老名南JCT(KP0.0) 〜 豊田東JCT(KP253.2)',
      body: '全33施設を実距離で再現！GTカー・EV・バイクそれぞれの加速特性とSA/PA構内自由走行・5km JCT連絡道・IC一般道1km走行を楽しめます。',
      tone: 'info',
    });
  }

  public exitJctBranchToMainline(): void {
    if (this.icLocalState) {
      this.world.setIcLocalBranch(null);
      this.playerS = this.icLocalState.worldS + 275;
      this.icLocalState = null;
    } else if (this.jctState) {
      this.world.setJctBranch(null);
      this.playerS = this.jctState.worldS + 135;
      this.jctState = null;
    } else {
      return;
    }
    this.playerLaneOffset = -3.75;
    this.playerLatVel = 0;
    this.playerRelYaw = 0;
    this.shiftCutTimer = 0;
    this.impactPitchVel = 0;
    this.impactRollVel = 0;
    this.impactYawKick = 0;
    this.impactGripPenalty = 0;
    this.impactShock = 0;
    this.camImpactZ = 0;
    this.camImpactRoll = 0;
    this.hitStopTimer = 0;
    this.scrapeAmount = 0;
    this.inFreePlaza = false;
    this.plazaHeading = 0;
    this.playerSpeedMs = Math.max(25, Math.min(this.playerSpeedMs, 140 / 3.6));
    this.playerGear = VEHICLE_SPECS[this.vehicleType].IS_DIRECT_DRIVE ? 1 : 4;
    this.camInitialized = false;
    this.resetTrafficPositions();
    this.pushSafetyBanner({
      title: '【E1A 本線復帰】新東名本線に戻りました',
      body: '引き続き300km/h特例区間と実在SA/PA・IC・JCTのドライブをお楽しみください！',
      tone: 'info',
    });
  }

  public resumeAfterIcClear(): void {
    if (this.icLocalState) {
      this.world.setIcLocalBranch(null);
      this.playerS = this.icLocalState.worldS + 275;
      this.icLocalState = null;
    } else if (this.jctState) {
      this.world.setJctBranch(null);
      this.playerS = this.jctState.worldS + 135;
      this.jctState = null;
    } else {
      this.world.setJctBranch(null);
      this.playerS += 95;
    }
    this.playerLaneOffset = -3.75;
    this.playerLatVel = 0;
    this.playerRelYaw = 0;
    this.shiftCutTimer = 0;
    this.impactPitchVel = 0;
    this.impactRollVel = 0;
    this.impactYawKick = 0;
    this.impactGripPenalty = 0;
    this.impactShock = 0;
    this.camImpactZ = 0;
    this.camImpactRoll = 0;
    this.hitStopTimer = 0;
    this.scrapeAmount = 0;
    this.inFreePlaza = false;
    this.plazaHeading = 0;
    this.playerSpeedMs = 120 / 3.6;
    this.playerGear = VEHICLE_SPECS[this.vehicleType].IS_DIRECT_DRIVE ? 1 : 4;
    this.isReversing = false;
    this.reverseHoldTimer = 0;
    this.isParked = false;
    this.camInitialized = false;
    this.resetTrafficPositions();
    this.running = true;
    this.pushSafetyBanner({
      title: '【本線復帰】新東名ダウンバウンド走行を再開しました',
      body: '次のNEOPASA・IC・JCT案内は上部のナビ表示でも確認できます！',
      tone: 'info',
    });
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherMode = mode;
    if (mode === WeatherMode.Live) {
      this.activeWeather = this.liveTargetWeather;
    } else if (mode !== WeatherMode.Auto) {
      this.activeWeather = mode as unknown as ActiveWeather;
    }
    this.envRebuildTimer = 999; // Force prompt environment reflection refresh
  }

  public setLiveWeatherTarget(weather: ActiveWeather): void {
    this.liveTargetWeather = weather;
    if (this.weatherMode === WeatherMode.Live) {
      this.activeWeather = weather;
      this.envRebuildTimer = 999;
    }
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.camInitialized = false; // Crisp instant transition when switching camera mode
  }

  public setTrafficDensity(density: TrafficDensity): void {
    this.trafficDensity = density;
    this.resetTrafficPositions(this.attractMode && !this.running ? this.attractS : this.playerS);
  }

  public setCarPaint(paint: CarPaintId): void {
    this.currentPaint = paint;
    const spec = CAR_PAINTS[paint];
    this.playerCar.paintMaterial.color.setHex(spec.hex);
    this.playerCar.paintMaterial.metalness = spec.metalness;
    this.playerCar.paintMaterial.roughness = spec.roughness;
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public setInput(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
  }

  private pushSafetyBanner(msg: Omit<SafetyBannerMessage, 'id'>): void {
    this.onSafetyBanner({
      id: this.bannerSeq++,
      ...msg,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => {
        if (!this.disposed) this.tick();
      });
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 4);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 16);
      }
    };
    this.frameId = window.setTimeout(poll, 4);
  }

  private tick(): void {
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const frameDt = Math.min(0.16, Math.max(0.001, rawDt));

    let worldCenterS =
      this.jctState?.phase === 'viaduct'
        ? this.jctState.worldS + THREE.MathUtils.clamp(this.jctState.t, 0, 1) * 275
        : this.playerS;
    let worldSpeedMs = this.playerSpeedMs;

    if (this.running) {
      if (this.impactShock > 0) this.impactShock = Math.max(0, this.impactShock - frameDt * 3.1);
      if (this.impactGripPenalty > 0) this.impactGripPenalty = Math.max(0, this.impactGripPenalty - frameDt * 1.15);
      if (this.crashBannerCooldown > 0) this.crashBannerCooldown = Math.max(0, this.crashBannerCooldown - frameDt);
      if (this.scrapeSparkTimer > 0) this.scrapeSparkTimer = Math.max(0, this.scrapeSparkTimer - frameDt);
      this.camImpactZ = THREE.MathUtils.damp(this.camImpactZ, 0, 12, frameDt);
      this.camImpactRoll = THREE.MathUtils.damp(this.camImpactRoll, 0, 11, frameDt);

      this.stepWeather(frameDt, true, this.playerS);
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - frameDt);
      } else {
        this.scrapeAmount = 0;
        const subSteps = Math.min(7, Math.max(1, Math.ceil(frameDt / 0.025)));
        const subDt = frameDt / subSteps;
        let physInfo = { slipstream: false, tireSlip: 0, absActive: false };
        for (let step = 0; step < subSteps; step++) {
          if (!this.running) break;
          physInfo = this.stepPlayerPhysics(subDt);
          this.stepTraffic(subDt, this.playerS, true);
        }
        if (this.vehicleType === 'bike') {
          this.bikeDashTimer += frameDt;
          if (this.bikeDashTimer >= 0.045) {
            this.bikeDashTimer = 0;
            updateBikeDashCanvas(
              this.textures.bikeDashCanvas,
              this.textures.bikeDashTexture,
              {
                speedKmh: Math.abs(this.playerSpeedMs) * 3.6,
                rpm: this.playerRpm,
                gear: this.isParked ? 0 : this.playerGear,
                leanDeg: -THREE.MathUtils.radToDeg(this.playerRoll),
                throttle: this.smoothThrottle,
                brake: this.smoothBrake,
                weatherWarning: this.weatherEventLabelJa || (isTunnelAt(this.playerS) ? 'TUNNEL' : undefined),
              },
            );
          }
        }
        this.emitTelemetry(frameDt, physInfo);
      }
      this.updateCamera(frameDt);
      worldCenterS =
        this.jctState?.phase === 'viaduct'
          ? this.jctState.worldS + THREE.MathUtils.clamp(this.jctState.t, 0, 1) * 275
          : this.playerS;
      worldSpeedMs = this.playerSpeedMs;
    } else if (this.attractMode) {
      const attractSpeedMs = 120 / 3.6;
      this.attractS += attractSpeedMs * frameDt;
      if (this.attractS > ROUTE_TOTAL_LENGTH_M - 450) {
        this.attractS = 40;
        this.resetTrafficPositions(this.attractS);
      }
      this.stepWeather(frameDt, true, this.attractS);
      this.syncAttractCarTransform(frameDt, attractSpeedMs);
      this.stepTraffic(frameDt, this.attractS, false);
      this.updateCamera(frameDt, this.attractS);
      this.audio.update({
        active: false,
        vehicleType: this.vehicleType,
        speedKmh: 0,
        rpm: 1000,
        throttle: 0,
        rainAmount: 0,
        tireSlip: 0,
        inTunnel: false,
        windGust: 0,
      });
      this.emitTelemetry(frameDt, { slipstream: false, tireSlip: 0, absActive: false });
      worldCenterS = this.attractS;
      worldSpeedMs = attractSpeedMs;
    } else {
      // Paused mid-run: freeze player position, speed, distance, score, and all traffic completely!
      this.stepWeather(frameDt, false, this.playerS);
      this.syncPlayerCarTransform(0, 0);
      this.updateCamera(frameDt);
      this.audio.update({
        active: false,
        vehicleType: this.vehicleType,
        speedKmh: 0,
        rpm: 1000,
        throttle: 0,
        rainAmount: 0,
        tireSlip: 0,
        inTunnel: false,
        windGust: 0,
      });
      this.emitTelemetry(frameDt, { slipstream: false, tireSlip: 0, absActive: false });
      worldCenterS =
        this.jctState?.phase === 'viaduct'
          ? this.jctState.worldS + THREE.MathUtils.clamp(this.jctState.t, 0, 1) * 275
          : this.playerS;
      worldSpeedMs = 0;
    }

    const wCfg = WEATHER_CONFIG[this.activeWeather];
    const baseFuji =
      this.activeWeather === ActiveWeather.Clear
        ? 0.94
        : this.activeWeather === ActiveWeather.Sunset
          ? 0.8
          : 0.0;
    const fujiOpacity =
      baseFuji *
      (1 - this.curTunnelBlend * 0.9) *
      (1 - Math.min(0.95, this.weatherEventIntensity * 0.95));

    const poseNow =
      this.jctState?.phase === 'viaduct'
        ? sampleJctOverpassWorld(this.jctState.worldS, this.jctState.t, this.jctState.lateralOffset)
        : null;
    const worldCarYaw = poseNow
      ? poseNow.yaw + this.playerRelYaw
      : -Math.atan2(roadCenterDX(worldCenterS), 1) + (this.attractMode && !this.running ? 0 : this.playerRelYaw);
    const worldCarPitch = poseNow
      ? poseNow.pitch
      : Math.atan(getSurfaceSlopeAt(worldCenterS, this.attractMode && !this.running ? 0 : this.playerLaneOffset));

    const fx = this.graphicsSettings;
    this.world.update(
      worldCenterS,
      this.attractMode && !this.running ? 0 : this.playerLaneOffset,
      worldSpeedMs,
      !this.running && !this.attractMode ? 0 : frameDt,
      fx,
      {
        rainAmount: this.curRainAmount,
        lampIntensity: this.curLampIntensity,
        asphaltRoughness: this.curAsphaltRoughness,
        asphaltEnvIntensity: this.curAsphaltEnv,
        fujiOpacity,
        fogColorHex: this.curFogColor.getHex(),
        skyZenith: this.curSkyZenith,
        skyHorizon: this.curSkyHorizon,
        sunColor: this.curSunColor,
        sunElevation: this.curSunElevation,
        starIntensity: this.curStarIntensity,
        tunnelBlend: this.curTunnelBlend,
      },
      LED_BOARD_MESSAGES,
      {
        carYaw: worldCarYaw,
        carPitch: worldCarPitch,
        crosswindNorm: this.running ? THREE.MathUtils.clamp(this.crosswindForce / 4.2, -1, 1) : 0,
        lightningFlash: this.lightningFlash,
      },
    );

    // Dynamic Real-Time PMREM Environment Reflection Re-bake (faster cadence on discrete GPU, smooth on iGPU)
    if (fx.dynamicReflections && !this.isSoftwareGl) {
      this.envRebuildTimer += frameDt;
      const rebuildInterval = this.gpuProfile.gpuTier === 'discrete' ? 0.055 : 0.14;
      if (this.envRebuildTimer >= rebuildInterval) {
        this.envRebuildTimer = 0;
        this.dynamicEnvMat.uniforms.uZenithColor.value.copy(this.curSkyZenith);
        this.dynamicEnvMat.uniforms.uHorizonColor.value.copy(this.curSkyHorizon);
        this.dynamicEnvMat.uniforms.uSunColor.value.copy(this.curSunColor);
        this.dynamicEnvMat.uniforms.uSunDir.value.set(0.22, this.curSunElevation, -0.88).normalize();
        this.dynamicEnvMat.uniforms.uLampIntensity.value = this.curLampIntensity;
        this.dynamicEnvMat.uniforms.uTunnelBlend.value = this.curTunnelBlend;
        this.dynamicEnvMat.uniforms.uRainAmount.value = this.curRainAmount;
        this.dynamicEnvMat.uniforms.uScrollPhase.value = (worldCenterS / 40) % 1;
        this.dynamicEnvMat.uniforms.uGantryPhase.value = (worldCenterS / 220) % 1;

        const nextEnv = this.pmremGenerator.fromScene(this.dynamicEnvScene, 0.022);
        this.scene.environment = nextEnv.texture;
        this.envRenderTarget.dispose();
        this.envRenderTarget = nextEnv;
      }
    }

    if (this.composer && this.needsPostComposer(fx)) {
      if (this.bloomPass) {
        const ultraBloom = Math.max(0.14, this.curBloomStrength * 1.15);
        this.bloomPass.enabled = fx.bloom && ultraBloom > 0.02;
        this.bloomPass.strength = ultraBloom;
      }
      if (this.speedFxPass) {
        const speedKmh = Math.abs(this.playerSpeedMs) * 3.6;
        const speedNorm = this.running ? THREE.MathUtils.clamp((speedKmh - 140) / 160, 0, 1) : 0;
        const hasAnyShaderPass =
          fx.godRays || fx.anamorphicFlare || fx.motionBlur || fx.raindropLens;
        this.speedFxPass.uniforms.uSpeedNorm.value = speedNorm;
        this.speedFxPass.uniforms.uUltraFx.value = hasAnyShaderPass ? 1.0 : 0.0;
        this.speedFxPass.uniforms.uEnableMotionBlur.value = fx.motionBlur ? 1.0 : 0.0;
        this.speedFxPass.uniforms.uEnableGodRays.value = fx.godRays ? 1.0 : 0.0;
        this.speedFxPass.uniforms.uEnableFlare.value = fx.anamorphicFlare ? 1.0 : 0.0;
        this.speedFxPass.uniforms.uEnableRaindropLens.value = fx.raindropLens ? 1.0 : 0.0;
        this.speedFxPass.uniforms.uSampleTier.value =
          this.gpuProfile.gpuTier === 'discrete' ? 1.0 : 0.0;
        this.speedFxPass.uniforms.uTime.value = now * 0.001;
        this.speedFxPass.uniforms.uRainAmount.value = this.curRainAmount;
        this.speedFxPass.uniforms.uTunnelBlend.value = this.curTunnelBlend;
        this.speedFxPass.uniforms.uAspect.value = this.camera.aspect || 16 / 9;
        this.speedFxPass.uniforms.uImpactShock.value = this.impactShock;

        if (fx.godRays) {
          // Project 3D sun position into screen UV space for GPU Screen-Space Volumetric Sun Shafts
          this._sunDirVec.set(0.22, this.curSunElevation, -0.88).normalize();
          this._sunWorldPos.copy(this._sunDirVec).multiplyScalar(600).add(this.camera.position);
          this._sunWorldPos.project(this.camera);
          const sunSx = this._sunWorldPos.x * 0.5 + 0.5;
          const sunSy = this._sunWorldPos.y * 0.5 + 0.5;
          const sunInFront = this._sunWorldPos.z < 1.0 ? 1.0 : 0.0;
          const edgeFade = Math.max(0, 1 - Math.hypot(sunSx - 0.5, sunSy - 0.5) * 0.78);
          const weatherShaft =
            (1 - this.curTunnelBlend) *
            (1 - this.curRainAmount * 0.85) *
            (1 - this.curStarIntensity * 0.95) *
            THREE.MathUtils.clamp(this.curSunElevation * 4.5, 0.15, 1.0);
          const sunsetBoost = this.activeWeather === ActiveWeather.Sunset ? 1.35 : 0.62;
          this.speedFxPass.uniforms.uSunScreenPos.value.set(sunSx, sunSy);
          this.speedFxPass.uniforms.uSunShaftStrength.value =
            sunInFront * edgeFade * weatherShaft * sunsetBoost;
          this.speedFxPass.uniforms.uSunShaftColor.value.copy(this.curSunColor);
        } else {
          this.speedFxPass.uniforms.uSunShaftStrength.value = 0;
        }
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.scheduleNextFrame();
  }

  private stepWeather(dt: number, advanceAutoTimer = true, refS = this.playerS): void {
    if (this.weatherMode === WeatherMode.Auto) {
      if (advanceAutoTimer) {
        this.autoWeatherTimer += dt;
        if (this.autoWeatherTimer >= this.autoWeatherDuration) {
          this.autoWeatherTimer = 0;
          const nextIdx = (AUTO_WEATHER_SEQUENCE.indexOf(this.activeWeather) + 1) % AUTO_WEATHER_SEQUENCE.length;
          this.activeWeather = AUTO_WEATHER_SEQUENCE[nextIdx];
        }
      }
    } else if (this.weatherMode === WeatherMode.Live) {
      this.activeWeather = this.liveTargetWeather;
    } else {
      this.activeWeather = this.weatherMode as unknown as ActiveWeather;
    }

    const cfg = WEATHER_CONFIG[this.activeWeather];
    const inTunnel = isTunnelAt(refS);
    this.curTunnelBlend = THREE.MathUtils.damp(this.curTunnelBlend, inTunnel ? 1 : 0, 5.5, dt);

    // Sudden Random Weather Events (ゲリラ豪雨 / 突発的雷雨 / 局地濃霧 / 横風警報)
    if (this.running && advanceAutoTimer) {
      this.lightningFlash *= Math.exp(-9.0 * dt);
      if (this.weatherEventKind === 'none') {
        this.weatherEventCooldown -= dt;
        if (this.weatherEventCooldown <= 0 && !inTunnel && !this.isParked && !this.inFreePlaza) {
          const pool: WeatherEventKind[] = ['guerrilla_rain', 'thunderstorm', 'dense_fog', 'crosswind'];
          const picked = pool[Math.floor(Math.random() * pool.length)];
          this.weatherEventKind = picked;
          this.weatherEventTimer = 0;
          this.crosswindSign = Math.random() < 0.5 ? -1 : 1;
          this.lightningNextTimer = 1.4 + Math.random() * 2.2;

          if (picked === 'guerrilla_rain') {
            this.weatherEventDuration = 28 + Math.random() * 10;
            this.weatherEventLabelJa = '突発気象: ゲリラ豪雨';
            this.pushSafetyBanner({
              title: '【突発気象警報：ゲリラ豪雨発生！】',
              body: '前方に猛烈な積乱雲と集中豪雨！急激な視界悪化と路面グリップ低下（ハイドロプレーニング）に注意！',
              tone: 'warning',
            });
          } else if (picked === 'thunderstorm') {
            this.weatherEventDuration = 30 + Math.random() * 10;
            this.weatherEventLabelJa = '突発気象: 突発的雷雨';
            this.pushSafetyBanner({
              title: '【突発気象警報：雷雨・突風接近！】',
              body: '激しい雷鳴と豪雨・横風が発生中！トンネル内は安全ですが、屋外区間のブレーキとステア操作は慎重に！',
              tone: 'warning',
            });
          } else if (picked === 'dense_fog') {
            this.weatherEventDuration = 24 + Math.random() * 10;
            this.weatherEventLabelJa = '突発気象: 局地濃霧';
            this.pushSafetyBanner({
              title: '【突発気象警報：局地濃霧発生！】',
              body: '新東名の山間部特有の濃霧が急発生！視界が急低下しています。前走車のテールランプに集中してください！',
              tone: 'warning',
            });
          } else {
            this.weatherEventDuration = 22 + Math.random() * 10;
            this.weatherEventLabelJa = `突風注意: 横風 (${this.crosswindSign < 0 ? '右→左' : '左→右'})`;
            this.pushSafetyBanner({
              title: '【突発気象警報：強風・横風注意！】',
              body: '高架橋・切通し区間で強い横風が吹き付けています！ステア修正で車線をキープしてください！',
              tone: 'warning',
            });
          }
          this.audio.playChime('alert');
        }
      } else {
        this.weatherEventTimer += dt;
        const tEv = this.weatherEventTimer;
        const durEv = this.weatherEventDuration;
        if (tEv >= durEv) {
          this.weatherEventKind = 'none';
          this.weatherEventLabelJa = '';
          this.weatherEventIntensity = 0;
          this.crosswindForce = 0;
          this.weatherEventCooldown = 36 + Math.random() * 26;
          this.pushSafetyBanner({
            title: '【気象回復】突発気象が通過しました',
            body: '視界・路面状況が徐々に回復しています。引き続き安全・快適なクルーズをお楽しみください。',
            tone: 'info',
          });
        } else {
          const rampIn = THREE.MathUtils.clamp(tEv / 4.0, 0, 1);
          const rampOut = THREE.MathUtils.clamp((durEv - tEv) / 6.0, 0, 1);
          const envIn = rampIn * rampIn * (3 - 2 * rampIn);
          const envOut = rampOut * rampOut * (3 - 2 * rampOut);
          this.weatherEventIntensity = Math.min(envIn, envOut);

          if (this.weatherEventKind === 'thunderstorm' && !inTunnel) {
            this.lightningNextTimer -= dt;
            if (this.lightningNextTimer <= 0) {
              this.lightningNextTimer = 2.2 + Math.random() * 4.2;
              this.lightningFlash = 0.85 + Math.random() * 0.45;
              this.audio.playThunder(0.65 + Math.random() * 0.35);
            }
          }
        }
      }
    }

    const evInt = this.weatherEventIntensity;
    const isStormRain = this.weatherEventKind === 'guerrilla_rain' || this.weatherEventKind === 'thunderstorm';
    const isDenseFog = this.weatherEventKind === 'dense_fog';
    const isCrosswind = this.weatherEventKind === 'crosswind' || this.weatherEventKind === 'thunderstorm';

    const targetCrosswind = isCrosswind && !inTunnel
      ? this.crosswindSign *
        (this.weatherEventKind === 'crosswind' ? 4.1 : 2.15) *
        evInt *
        (0.82 + 0.18 * Math.sin(performance.now() * 0.0024))
      : 0;
    this.crosswindForce = THREE.MathUtils.damp(this.crosswindForce, targetCrosswind, 4.5, dt);

    // Gradual, natural weather & time-of-day transition (never sudden/jarring)
    const k = this.weatherMode === WeatherMode.Auto ? 0.14 : 0.35;
    this._targetSky.setHex(cfg.skyColor);
    this._targetZenith.setHex(cfg.skyZenithColor);
    this._targetHorizon.setHex(cfg.skyHorizonColor);
    this._targetFog.setHex(cfg.fogColor);
    this._targetSun.setHex(cfg.sunColor);
    this._targetHemiSky.setHex(cfg.hemiSky);
    this._targetHemiGround.setHex(cfg.hemiGround);

    if (isStormRain && evInt > 0.01) {
      this._targetSky.lerp(new THREE.Color(0x1f2b38), evInt * 0.78);
      this._targetZenith.lerp(new THREE.Color(0x16202c), evInt * 0.82);
      this._targetHorizon.lerp(new THREE.Color(0x475569), evInt * 0.76);
      this._targetFog.lerp(new THREE.Color(0x475569), evInt * 0.8);
      this._targetSun.lerp(new THREE.Color(0x64748b), evInt * 0.7);
    } else if (isDenseFog && evInt > 0.01) {
      this._targetSky.lerp(new THREE.Color(0x9aa5b1), evInt * 0.85);
      this._targetZenith.lerp(new THREE.Color(0x8894a2), evInt * 0.85);
      this._targetHorizon.lerp(new THREE.Color(0xc2cbd4), evInt * 0.9);
      this._targetFog.lerp(new THREE.Color(0xc2cbd4), evInt * 0.92);
    }

    const alpha = 1 - Math.exp(-k * dt);
    const evBlend = evInt > 0.02 ? Math.max(alpha, 1 - Math.exp(-1.4 * dt)) : alpha;
    this.curSkyColor.lerp(this._targetSky, evBlend);
    this.curSkyZenith.lerp(this._targetZenith, evBlend);
    this.curSkyHorizon.lerp(this._targetHorizon, evBlend);
    this.curFogColor.lerp(this._targetFog, evBlend);
    this.curSunColor.lerp(this._targetSun, evBlend);
    this.curHemiSky.lerp(this._targetHemiSky, evBlend);
    this.curHemiGround.lerp(this._targetHemiGround, evBlend);

    const targetRain = Math.min(1.55, cfg.rainIntensity + (isStormRain ? (this.weatherEventKind === 'guerrilla_rain' ? 0.98 : 0.9) * evInt : 0));
    const targetFogDensity =
      cfg.fogDensity +
      (isDenseFog ? 0.0108 * evInt : isStormRain ? 0.0024 * evInt : 0);
    const targetLamp = Math.max(cfg.lampIntensity, isStormRain || isDenseFog ? 0.82 * evInt : 0);
    const targetRoughness = THREE.MathUtils.lerp(cfg.asphaltRoughness, 0.22, isStormRain ? evInt * 0.85 : 0);
    const targetEnv = THREE.MathUtils.lerp(cfg.asphaltEnvIntensity, 1.18, isStormRain ? evInt * 0.85 : 0);

    this.curFogDensity = THREE.MathUtils.damp(this.curFogDensity, targetFogDensity, isDenseFog || isStormRain ? 1.4 : k, dt);
    this.curSunIntensity = THREE.MathUtils.damp(this.curSunIntensity, cfg.sunIntensity * (1 - (isStormRain ? evInt * 0.65 : isDenseFog ? evInt * 0.45 : 0)), k, dt);
    this.curSunElevation = THREE.MathUtils.damp(this.curSunElevation, cfg.sunElevation, k, dt);
    this.curHemiIntensity = THREE.MathUtils.damp(this.curHemiIntensity, cfg.hemiIntensity, k, dt);
    this.curAsphaltRoughness = THREE.MathUtils.damp(this.curAsphaltRoughness, targetRoughness, 1.4, dt);
    this.curAsphaltEnv = THREE.MathUtils.damp(this.curAsphaltEnv, targetEnv, 1.4, dt);
    this.curLampIntensity = THREE.MathUtils.damp(this.curLampIntensity, targetLamp, 1.4, dt);
    this.curRainAmount = THREE.MathUtils.damp(this.curRainAmount, targetRain, isStormRain ? 1.8 : k, dt);
    this.curBloomStrength = THREE.MathUtils.damp(this.curBloomStrength, cfg.bloomStrength, k, dt);
    this.curExposure = THREE.MathUtils.damp(this.curExposure, cfg.exposure * (1 - (isStormRain ? evInt * 0.12 : 0)), k, dt);
    this.curStarIntensity = THREE.MathUtils.damp(this.curStarIntensity, cfg.starIntensity * (1 - evInt * 0.85), k, dt);

    const tunnelDarken = 1 - this.curTunnelBlend * 0.72;
    const flashBoost = this.lightningFlash * (1 - this.curTunnelBlend);
    (this.scene.background as THREE.Color).copy(this.curSkyColor).multiplyScalar(1 - this.curTunnelBlend * 0.85);
    if (flashBoost > 0.01) {
      (this.scene.background as THREE.Color).lerp(new THREE.Color(0xdbeafe), Math.min(0.75, flashBoost * 0.65));
    }
    this.fog.color.copy(this.curFogColor).multiplyScalar(1 - this.curTunnelBlend * 0.68);
    this.fog.density = Math.max(this.curFogDensity, this.curTunnelBlend * 0.0045);

    this.sunLight.color.copy(this.curSunColor);
    if (flashBoost > 0.01) {
      this.sunLight.color.lerp(new THREE.Color(0xe0f2fe), Math.min(0.9, flashBoost));
    }
    this.sunLight.intensity = this.curSunIntensity * tunnelDarken + flashBoost * 4.6;
    this.hemiLight.color.copy(this.curHemiSky);
    this.hemiLight.groundColor.copy(this.curHemiGround);
    this.hemiLight.intensity = this.curHemiIntensity * (1 - this.curTunnelBlend * 0.35) + flashBoost * 1.4;
    this.renderer.toneMappingExposure = this.curExposure + flashBoost * 0.25;

    const alignSun = !this.isSoftwareGl && (this.graphicsSettings.shadows || this.graphicsSettings.godRays);
    const useDynamicLights = !this.isSoftwareGl && this.graphicsSettings.headlightSpots;
    const sunRefS = this.attractMode && !this.running ? this.attractS : this.playerS;
    const sunRefLane = this.attractMode && !this.running ? 0 : this.playerLaneOffset;
    const px = roadCenterX(sunRefS) + sunRefLane;
    const py = getSurfaceElevationAt(sunRefS, sunRefLane);
    const pz = -sunRefS;
    if (alignSun) {
      // Align directional shadows dynamically with actual sun elevation & azimuth!
      this._sunDirVec.set(0.22, Math.max(0.16, this.curSunElevation), -0.88).normalize();
      const targetZ = pz - 26;
      this.sunLight.position.set(
        px + this._sunDirVec.x * 78,
        py + this._sunDirVec.y * 78,
        targetZ + this._sunDirVec.z * 78,
      );
      this.sunLight.target.position.set(px, py, targetZ);
      this.sunLight.target.updateMatrixWorld();
    } else {
      this.sunLight.position.set(px + 28, py + 44, pz - 18);
      this.sunLight.target.position.set(px, py, pz - 10);
      this.sunLight.target.updateMatrixWorld();
    }

    if (this.rimLight) {
      if (useDynamicLights) {
        this.rimLight.intensity = (0.48 + this.curRainAmount * 0.25) * (1 - this.curTunnelBlend * 0.65);
        this.rimLight.color.copy(this.curSkyHorizon).lerp(this.curSunColor, 0.35);
        this.rimLight.position.set(px - 24, py + 14, pz + 28);
        this.rimLight.target.position.set(px, py, pz);
        this.rimLight.target.updateMatrixWorld();
      } else {
        this.rimLight.intensity = 0;
      }
    }

    if (this.hornCooldown > 0) this.hornCooldown -= dt;
    if (this.input.hornOrFlash && this.hornCooldown <= 0 && this.running) {
      this.hornCooldown = 0.35;
      this.audio.playPassingHorn();
    }

    const lightsOn = cfg.headlightsRequired || inTunnel || this.input.hornOrFlash;
    const beamOpacity = this.input.hornOrFlash
      ? 0.24
      : lightsOn
        ? this.activeWeather === ActiveWeather.Night || inTunnel
          ? 0.14
          : 0.06
        : 0;
    (this.playerCar.headLightBeamLeft.material as THREE.MeshBasicMaterial).opacity = beamOpacity;
    this.playerCar.headLightEmissiveMat.emissiveIntensity = this.input.hornOrFlash ? 4.2 : lightsOn ? 2.6 : 0.6;

    if (this.headSpotLeft && this.headSpotRight) {
      const spotIntensity = useDynamicLights
        ? this.input.hornOrFlash
          ? 95
          : lightsOn
            ? this.activeWeather === ActiveWeather.Night || inTunnel
              ? 52
              : 24
            : 0
        : 0;
      this.headSpotLeft.intensity = spotIntensity;
      this.headSpotRight.intensity = spotIntensity;
    }

    // Animated windshield wipers when raining outside tunnel
    if (this.curRainAmount > 0.12 && !inTunnel) {
      this.wiperPhase += dt * 4.8;
      const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.15;
      this.playerCar.wiperLeft.rotation.z = sweep;
      this.playerCar.wiperRight.rotation.z = sweep * 0.92;
    } else {
      this.playerCar.wiperLeft.rotation.z = THREE.MathUtils.damp(this.playerCar.wiperLeft.rotation.z, 0, 8, dt);
      this.playerCar.wiperRight.rotation.z = THREE.MathUtils.damp(this.playerCar.wiperRight.rotation.z, 0, 8, dt);
    }
  }

  private stepPlayerPhysics(dt: number): { slipstream: boolean; tireSlip: number; absActive: boolean } {
    const spec = VEHICLE_SPECS[this.vehicleType];
    const wCfg = WEATHER_CONFIG[this.activeWeather];
    const inViaduct = this.jctState?.phase === 'viaduct';
    const inJctHighway = this.jctState?.phase === 'highway';
    const inLocalRoad = Boolean(this.icLocalState);
    const inTunnel = !inViaduct && !inLocalRoad && isTunnelAt(this.playerS);
    const stormGripPenalty = Math.max(0, this.curRainAmount - 0.65) * 0.16;
    const roadFriction = inTunnel ? 1.02 : Math.max(0.56, wCfg.roadFriction - stormGripPenalty);

    const throttle = this.input.throttle ? 1 : 0;
    const brake = this.input.brake ? 1 : 0;
    this.smoothThrottle = THREE.MathUtils.damp(this.smoothThrottle, throttle, throttle > this.smoothThrottle ? 16 : 11, dt);
    this.smoothBrake = THREE.MathUtils.damp(this.smoothBrake, brake, brake > this.smoothBrake ? 18 : 13, dt);
    if (this.bikeGearClutchTimer > 0) this.bikeGearClutchTimer = Math.max(0, this.bikeGearClutchTimer - dt);

    const digitalSteer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const steerInput = digitalSteer !== 0 ? digitalSteer : (this.analogSteer ?? 0);

    let slipstream = false;
    if (!inViaduct && !this.inFreePlaza && this.playerSpeedMs > 5) {
      for (const tv of this.sameDirPool) {
        if (!tv.active) continue;
        const ds = tv.s - this.playerS;
        if (ds > 6 && ds < 55 && Math.abs(tv.laneOffset - this.playerLaneOffset) < 1.85) {
          slipstream = true;
          break;
        }
      }
    }

    const preOffBounds = !this.jctState && !this.icLocalState ? getOffMainlineBounds(this.playerS, this.playerLaneOffset) : null;

    // SA/PA Designated Bay Parking Check (works in any 360° orientation!)
    if (
      preOffBounds &&
      preOffBounds.inParkingBay &&
      preOffBounds.activeSa &&
      !this.isParked &&
      !this.isReversing &&
      throttle === 0 &&
      Math.abs(this.playerSpeedMs) < 1.15
    ) {
      this.isParked = true;
      this.playerSpeedMs = 0;
      this.playerLatVel = 0;
      this.playerGear = 0;
      this.reverseHoldTimer = 0;
      if (this.saParkAwardedId !== preOffBounds.activeSa.id) {
        this.saParkAwardedId = preOffBounds.activeSa.id;
        this.score += 800;
        this.audio.playChime('park');
        this.pushSafetyBanner({
          title: `【${preOffBounds.activeSa.nameJa} 駐車完了！ +800pts】`,
          body: '緑の空き枠 [P] に駐車しました！構内は前後左右＆ハンドル旋回で自由に切り返しできます。',
          tone: 'humor',
        });
      }
    }

    // Release Parking on throttle or sustained reverse hold
    if (this.isParked) {
      if (throttle > 0) {
        this.isParked = false;
        this.isReversing = false;
        this.playerGear = 1;
        this.reverseHoldTimer = 0;
      } else if (brake > 0) {
        this.reverseHoldTimer += dt;
        if (this.reverseHoldTimer >= 0.2) {
          this.isParked = false;
          this.isReversing = true;
          this.playerGear = -1;
          this.reverseHoldTimer = 0;
        }
      } else {
        this.reverseHoldTimer = 0;
      }
    } else if (!this.isReversing) {
      if (this.playerSpeedMs <= 0.25 && brake > 0 && throttle === 0) {
        this.playerSpeedMs = 0;
        this.reverseHoldTimer += dt;
        if (this.reverseHoldTimer >= 0.26) {
          this.isReversing = true;
          this.playerGear = -1;
          this.reverseHoldTimer = 0;
        }
      } else {
        this.reverseHoldTimer = 0;
      }
    }

    let accelLong = 0;
    let absActive = false;
    let effectiveThrottle = 0;
    let brakeAudioAmt = 0;
    let brakeTailActive = false;

    if (this.isParked) {
      this.playerSpeedMs = 0;
      this.playerLatVel = 0;
      this.playerGear = 0;
      this.playerRpm = THREE.MathUtils.damp(this.playerRpm, spec.IDLE_RPM, 10, dt);
      brakeTailActive = true;
    } else if (this.isReversing) {
      this.playerGear = -1;
      const MAX_REV_MS = (this.vehicleType === 'bike' ? 18 : 40) / 3.6;
      const absRevMs = Math.abs(Math.min(0, this.playerSpeedMs));
      const slopePitch = inViaduct
        ? sampleJctOverpassWorld(this.jctState!.worldS, this.jctState!.t, this.jctState!.lateralOffset).pitch
        : Math.atan(getSurfaceSlopeAt(this.playerS, this.playerLaneOffset));
      const slopeGravity = spec.MASS_KG * 9.81 * Math.sin(slopePitch);
      const rollingDrag = spec.MASS_KG * 9.81 * spec.ROLLING_RESISTANCE;

      const revLimiter = Math.max(0, 1 - Math.pow(absRevMs / MAX_REV_MS, 2.2));
      const revDriveForce = brake * (-spec.MASS_KG * 4.5) * revLimiter;
      const forwardBrakeForce = throttle * (spec.MAX_BRAKE_FORCE_N * 0.85);
      const coastResistance = this.playerSpeedMs < -0.05 ? rollingDrag * 2.4 : 0;

      const netLongForce = revDriveForce + forwardBrakeForce + coastResistance - slopeGravity;
      accelLong = netLongForce / spec.MASS_KG;
      this.playerSpeedMs = THREE.MathUtils.clamp(this.playerSpeedMs + accelLong * dt, -MAX_REV_MS, 0.05);

      if (throttle > 0 && this.playerSpeedMs >= -0.3) {
        this.isReversing = false;
        this.playerGear = 1;
        this.playerSpeedMs = Math.max(0, this.playerSpeedMs);
      }

      const revTargetRpm =
        spec.IDLE_RPM + (Math.abs(this.playerSpeedMs) / MAX_REV_MS) * 3900 + brake * 550;
      this.playerRpm = THREE.MathUtils.damp(this.playerRpm, revTargetRpm, 12, dt);
      effectiveThrottle = brake * 0.55;
      brakeAudioAmt = throttle;
      brakeTailActive = throttle > 0.1 || brake > 0.1;
    } else {
      if (this.playerGear < 1) this.playerGear = 1;
      const speedMs = Math.max(0, this.playerSpeedMs);
      const speedKmh = speedMs * 3.6;
      const isBike = this.vehicleType === 'bike';

      let driveForce = 0;
      let regenOrEngineBrakeForce = 0;

      effectiveThrottle = throttle;
      if (speedKmh >= spec.MAX_SPEED_KMH - 0.5) {
        effectiveThrottle = 0;
      } else if (speedKmh > spec.MAX_SPEED_KMH - 6) {
        effectiveThrottle *= (spec.MAX_SPEED_KMH - speedKmh) / 6;
      }

      if (spec.IS_DIRECT_DRIVE) {
        this.playerGear = 1;
        this.shiftCutTimer = 0;
        const targetRpm = THREE.MathUtils.clamp(
          spec.IDLE_RPM + (speedMs / spec.MAX_SPEED_MS) * (spec.REDLINE_RPM - spec.IDLE_RPM),
          spec.IDLE_RPM,
          spec.REDLINE_RPM,
        );
        this.playerRpm = THREE.MathUtils.damp(this.playerRpm, targetRpm, 18, dt);

        const evPowerW = 205000;
        const baseForce = speedMs > 20 ? Math.min(spec.MAX_ENGINE_FORCE_N, evPowerW / speedMs) : spec.MAX_ENGINE_FORCE_N;
        driveForce = effectiveThrottle * baseForce * (slipstream ? 1.1 : 1.0);

        if (throttle === 0 && brake === 0 && speedMs > 1.0) {
          regenOrEngineBrakeForce = spec.MASS_KG * (0.55 + 0.4 * Math.min(1, speedMs / 30));
        }
      } else {
        const wheelAngular = speedMs / spec.WHEEL_RADIUS_M;
        const ratio = spec.GEAR_RATIOS[this.playerGear - 1] * spec.FINAL_DRIVE;
        let targetRpm = (wheelAngular * ratio * 60) / (2 * Math.PI);
        targetRpm = Math.max(spec.IDLE_RPM, Math.min(spec.REDLINE_RPM, targetRpm));

        const prevGear = this.playerGear;
        if (targetRpm >= spec.SHIFT_UP_RPM && this.playerGear < spec.GEAR_RATIOS.length && throttle > 0) {
          this.playerGear++;
        } else if (targetRpm <= spec.SHIFT_DOWN_RPM && this.playerGear > 1) {
          this.playerGear--;
        }
        if (this.playerGear !== prevGear && isBike) {
          this.bikeGearClutchTimer = 0.16;
        }
        if (this.playerGear > prevGear) {
          if (!isBike) {
            this.shiftCutTimer = 0.085;
          }
          if (this.graphicsSettings.particlesAndWind || this.graphicsSettings.headlightSpots) {
            this.shiftFlameTimer = 0.16;
          }
        }
        if (this.shiftCutTimer > 0) {
          this.shiftCutTimer = Math.max(0, this.shiftCutTimer - dt);
          effectiveThrottle *= 0.18;
        }
        this.playerRpm = THREE.MathUtils.damp(this.playerRpm, targetRpm, 12, dt);

        const rpmNorm = THREE.MathUtils.clamp(
          (this.playerRpm - spec.IDLE_RPM) / Math.max(1, spec.REDLINE_RPM - spec.IDLE_RPM),
          0,
          1,
        );
        const torqueCurve = isBike
          ? 0.68 + 0.45 * Math.sin(rpmNorm * Math.PI * 0.88)
          : 0.58 + 0.54 * Math.pow(Math.sin(rpmNorm * Math.PI * 0.85), 0.85);
        const gearMultiplier = isBike
          ? Math.min(2.15, spec.GEAR_RATIOS[this.playerGear - 1] / 1.4)
          : Math.min(2.35, spec.GEAR_RATIOS[this.playerGear - 1] / 1.12);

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
      const slopePitch = inViaduct
        ? sampleJctOverpassWorld(this.jctState!.worldS, this.jctState!.t, this.jctState!.lateralOffset).pitch
        : Math.atan(getSurfaceSlopeAt(this.playerS, this.playerLaneOffset));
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

      this.playerSpeedMs = THREE.MathUtils.clamp(
        this.playerSpeedMs + accelLong * dt,
        0,
        spec.MAX_SPEED_MS + 0.2,
      );

      brakeAudioAmt = brake;
      brakeTailActive = brake > 0.1 || (spec.IS_DIRECT_DRIVE && regenOrEngineBrakeForce > spec.MASS_KG * 0.75);
    }

    const absSpeedMs = Math.abs(this.playerSpeedMs);
    const curKmh = this.playerSpeedMs * 3.6;
    const curAbsKmh = absSpeedMs * 3.6;
    if (curKmh > this.maxSpeedKmh) this.maxSpeedKmh = curKmh;

    const heatGain = brake * THREE.MathUtils.clamp(curAbsKmh / 240, 0, 1.35) * 1.15;
    const coolingRate = 0.14 + (curAbsKmh / 300) * 0.45;
    this.brakeHeat = THREE.MathUtils.clamp(this.brakeHeat + (heatGain - this.brakeHeat * coolingRate) * dt, 0, 1);

    this.distanceM += absSpeedMs * dt;

    if (!this.hit300Triggered && curKmh >= 298.5) {
      this.hit300Triggered = true;
      this.audio.playChime('alert');
      this.pushSafetyBanner({
        title: '【祝・300km/h到達】ゲーム内最高速リミッター作動！',
        body: '時速300kmは1秒で83.3m進む世界です。現実の高速道路（原則100km/h・指定区間のみ120km/h）では絶対にマネしないでください！',
        tone: 'humor',
      });
    }

    this.tipTimer -= dt;
    if (this.tipTimer <= 0) {
      this.tipTimer = 24;
      const tip = HUMOROUS_SAFETY_TIPS[this.tipIndex % HUMOROUS_SAFETY_TIPS.length];
      this.tipIndex++;
      this.pushSafetyBanner(tip);
    }

    // Precision asymmetric steering ramp: micro-taps on bike yield tiny surgical adjustments,
    // while cars have weighted rack damping + progressive steering response & friction-circle grip coupling.
    const isBike = this.vehicleType === 'bike';
    const isReleasingOrCounter =
      Math.abs(steerInput) < 0.05 ||
      (Math.sign(steerInput) !== Math.sign(this.playerSteer) && Math.abs(this.playerSteer) > 0.05) ||
      Math.abs(steerInput) < Math.abs(this.playerSteer);
    const steerLambda = isBike
      ? isReleasingOrCounter
        ? 14.5
        : 4.6
      : isReleasingOrCounter
        ? 10.5
        : 5.4;
    this.playerSteer = THREE.MathUtils.damp(this.playerSteer, steerInput, steerLambda, dt);
    const steerAbs = Math.abs(this.playerSteer);
    const shapedSteer = isBike
      ? Math.sign(this.playerSteer) * Math.pow(steerAbs, 1.55)
      : Math.sign(this.playerSteer) * Math.pow(steerAbs, 1.25);

    const steerRollAuthority = THREE.MathUtils.clamp(absSpeedMs / 8.5, 0, 1);
    const gripAfterCrash = 1 - this.impactGripPenalty * 0.48;
    const combinedGrip = (isBike ? 1.0 : Math.sqrt(Math.max(0.28, 1 - 0.52 * brake * brake))) * gripAfterCrash;

    // Check SA/PA Plaza Free-Roam entry
    if (!this.jctState && !this.icLocalState && !this.inFreePlaza) {
      const prof = getFacilityProfileAt(this.playerS);
      if (prof.isPlaza && this.playerLaneOffset < prof.islandLeftX - 0.6) {
        this.inFreePlaza = true;
        this.plazaHeading = THREE.MathUtils.clamp(this.playerRelYaw, -0.55, 0.55);
        this.playerLatVel = 0;
      }
    }

    if (inViaduct && this.jctState) {
      // Phase 1: Curved Elevated JCT Overpass Viaduct -> seamlessly enters Phase 2 (5,000m JCT Highway)
      const highSpeedStab = isBike
        ? THREE.MathUtils.lerp(1.0, 0.72, THREE.MathUtils.clamp((curAbsKmh - 100) / 200, 0, 1))
        : THREE.MathUtils.lerp(1.0, 0.56, THREE.MathUtils.clamp((curAbsKmh - 60) / 240, 0, 1));
      const maxLatSpeed =
        (isBike ? 10.2 : 6.8) * spec.STEER_AUTHORITY * Math.sqrt(roadFriction) * highSpeedStab * combinedGrip;
      const gustLatVel = !inTunnel && absSpeedMs > 4 ? this.crosswindForce * 0.42 : 0;
      const desiredLatVel = shapedSteer * steerRollAuthority * maxLatSpeed + gustLatVel;
      const latGripLambda =
        absSpeedMs < 0.25
          ? isBike
            ? 20
            : 18
          : isBike
            ? (Math.abs(desiredLatVel) < 0.2 ? 11.5 : 7.5) * roadFriction * gripAfterCrash
            : 4.6 * roadFriction * combinedGrip;
      this.playerLatVel = THREE.MathUtils.damp(this.playerLatVel, desiredLatVel, latGripLambda, dt);
      if (absSpeedMs < 0.08 && Math.abs(this.playerLatVel) < 0.05) this.playerLatVel = 0;

      const jctLen = getJctCurveLength();
      this.jctState.t += (this.playerSpeedMs * dt) / jctLen;
      this.jctState.lateralOffset += this.playerLatVel * dt;

      const flareRaw = THREE.MathUtils.clamp((this.jctState.t - 0.84) / 0.16, 0, 1);
      const flareW = flareRaw * flareRaw * (3 - 2 * flareRaw);
      const viaductLeftBound = THREE.MathUtils.lerp(-3.6, EXPRESSWAY.ROAD_LEFT_EDGE + 0.35, flareW) + spec.HALF_WIDTH_M;
      const viaductRightBound = THREE.MathUtils.lerp(3.6, EXPRESSWAY.ROAD_RIGHT_EDGE - 0.35, flareW) - spec.HALF_WIDTH_M;
      if (this.jctState.lateralOffset < viaductLeftBound) {
        this.jctState.lateralOffset = viaductLeftBound;
        this.handleBarrierCollision(-1, dt, false);
      } else if (this.jctState.lateralOffset > viaductRightBound) {
        this.jctState.lateralOffset = viaductRightBound;
        this.handleBarrierCollision(1, dt, false);
      }

      if (this.jctState.t < 0) {
        this.playerS = this.jctState.worldS - 106;
        this.playerLaneOffset = THREE.MathUtils.clamp(-20.2 + this.jctState.lateralOffset, -24.5, -17.0);
        this.jctState = null;
      } else if (this.jctState.t >= 1.0) {
        const m = this.jctState.milestone;
        const overT = this.jctState.t - 1.0;
        const centerPose = sampleJctOverpassWorld(this.jctState.worldS, 1.0, 0);
        const exitPose = sampleJctOverpassWorld(this.jctState.worldS, 1.0, this.jctState.lateralOffset);
        this.jctState.phase = 'highway';
        this.world.setJctBranch(m, centerPose);

        const fwdXZLen = Math.hypot(centerPose.fwdX, centerPose.fwdZ) || 1;
        const forwardProgressM = overT * jctLen * (-centerPose.fwdZ / fwdXZLen);
        this.playerS = -exitPose.z + forwardProgressM;
        this.playerLaneOffset = THREE.MathUtils.clamp(
          exitPose.x - roadCenterX(this.playerS),
          -8.375 + spec.HALF_WIDTH_M + 0.35,
          7.325 - spec.HALF_WIDTH_M - 0.35,
        );
        // Preserve heading, lateral momentum, and camera state for a 100% seamless continuous merge!
        this.inFreePlaza = false;
        this.score += 500;
        this.audio.playChime('nearMiss');
        this.resetTrafficPositions(this.playerS, 230);
        this.pushSafetyBanner({
          title: `【${m.nameJa} 連絡道進入！ +500pts】`,
          body: `${m.branchNameJa} 方面へ接続する 5.0km JCT連絡自動車道へ進入しました！終点ゲートまで 5km 走れます。`,
          tone: 'info',
        });
      }
    } else if (this.inFreePlaza) {
      // True 2D Ackermann Planar Steering inside SA / PA Parking Plazas (forward + reverse + 360° turning!)
      const steerAngleRad = -shapedSteer * (isBike ? 0.5 : 0.62);
      const effectiveWheelbase = isBike ? Math.max(2.15, spec.WHEELBASE_M) : spec.WHEELBASE_M;
      const yawRate = steerAngleRad * (this.playerSpeedMs / effectiveWheelbase) * 1.15;
      this.plazaHeading += yawRate * dt;
      if (this.plazaHeading > Math.PI) this.plazaHeading -= Math.PI * 2;
      if (this.plazaHeading < -Math.PI) this.plazaHeading += Math.PI * 2;

      const dS = Math.cos(this.plazaHeading) * this.playerSpeedMs * dt;
      const dLane = -Math.sin(this.plazaHeading) * this.playerSpeedMs * dt;
      this.playerS += dS;
      this.playerLaneOffset += dLane;
      this.playerLatVel = 0;

      const prof = getFacilityProfileAt(this.playerS);
      if (prof.milestone && (prof.milestone.type === 'sa' || prof.milestone.type === 'pa')) {
        const isSa = prof.milestone.type === 'sa';
        const leftCurb = prof.outerX + spec.HALF_WIDTH_M + 0.45;
        const rightCurb = prof.islandLeftX - spec.HALF_WIDTH_M - 0.55;

        if (this.playerLaneOffset < leftCurb) {
          this.playerLaneOffset = leftCurb;
          if (absSpeedMs > 2.0) {
            const sev = Math.min(0.65, absSpeedMs / 18);
            this.audio.playImpact(sev, 'curb');
            this.cameraShake = Math.max(this.cameraShake, 0.14 + sev * 0.25);
            this.impactRollVel += 1.1;
            this.playerSpeedMs *= 0.7;
          }
        } else if (this.playerLaneOffset > rightCurb) {
          this.playerLaneOffset = rightCurb;
          if (absSpeedMs > 2.0) {
            const sev = Math.min(0.65, absSpeedMs / 18);
            this.audio.playImpact(sev, 'curb');
            this.cameraShake = Math.max(this.cameraShake, 0.14 + sev * 0.25);
            this.impactRollVel -= 1.1;
            this.playerSpeedMs *= 0.7;
          }
        }

        const entryMinS = this.playerS - prof.ds - (isSa ? 78 : 58);
        if (prof.ds < -(isSa ? 78 : 58) && dS < 0) {
          this.playerS = entryMinS;
          if (absSpeedMs > 2.0) {
            this.audio.playImpact(0.25, 'curb');
            this.impactPitchVel -= 1.2;
            this.playerSpeedMs *= 0.6;
          }
        } else if (prof.ds > (isSa ? 76 : 56) && dS > 0) {
          this.inFreePlaza = false;
          this.playerRelYaw = THREE.MathUtils.clamp(this.plazaHeading, -0.55, 0.55);
          this.playerLatVel = -Math.sin(this.playerRelYaw) * this.playerSpeedMs;
          this.plazaHeading = 0;
        }
      } else {
        this.inFreePlaza = false;
        this.playerRelYaw = THREE.MathUtils.clamp(this.plazaHeading, -0.55, 0.55);
        this.plazaHeading = 0;
      }
    } else {
      // Standard Mainline / Deceleration / Merge / IC Ramp / JCT 5km Branch Highway Kinematics
      const highSpeedStab = isBike
        ? THREE.MathUtils.lerp(1.0, 0.72, THREE.MathUtils.clamp((curAbsKmh - 100) / 200, 0, 1))
        : THREE.MathUtils.lerp(1.0, 0.56, THREE.MathUtils.clamp((curAbsKmh - 60) / 240, 0, 1));
      const maxLatSpeed =
        (isBike ? 10.2 : 6.8) * spec.STEER_AUTHORITY * Math.sqrt(roadFriction) * highSpeedStab * combinedGrip;
      const gustLatVel = !inTunnel && absSpeedMs > 4 ? this.crosswindForce * 0.42 : 0;
      const desiredLatVel = shapedSteer * steerRollAuthority * maxLatSpeed + gustLatVel;

      const dsStep = 2.0;
      const dx1 = roadCenterDX(this.playerS);
      const dx2 = roadCenterDX(this.playerS + dsStep);
      const curvature = (dx2 - dx1) / dsStep;
      const centrifugalPush = curvature * this.playerSpeedMs * absSpeedMs * (isBike ? 0.25 : 0.35);

      const latGripLambda =
        absSpeedMs < 0.25
          ? isBike
            ? 20
            : 18
          : isBike
            ? (Math.abs(desiredLatVel) < 0.2 ? 11.5 : 7.5) * roadFriction
            : 4.6 * roadFriction * combinedGrip;
      this.playerLatVel = THREE.MathUtils.damp(
        this.playerLatVel,
        desiredLatVel - centrifugalPush * 0.2,
        latGripLambda,
        dt,
      );
      if (absSpeedMs < 0.08 && Math.abs(this.playerLatVel) < 0.05) {
        this.playerLatVel = 0;
      }

      const minBranchS = inJctHighway
        ? getJctBranchStartS() + 0.5
        : inLocalRoad
          ? getIcLocalStartS() + 0.5
          : 5;
      this.playerS = Math.max(minBranchS, this.playerS + this.playerSpeedMs * dt);
      this.playerLaneOffset += this.playerLatVel * dt;

      if (inLocalRoad && this.icLocalState) {
        // Drivable 1.0km Japanese Local General Road (2-lane + sidewalks) after exiting IC toll plaza
        const leftBound = -5.45 + spec.HALF_WIDTH_M;
        const rightBound = 4.95 - spec.HALF_WIDTH_M;

        if (this.playerLaneOffset < leftBound) {
          this.playerLaneOffset = leftBound;
          this.handleBarrierCollision(-1, dt, true);
        } else if (this.playerLaneOffset > rightBound) {
          this.playerLaneOffset = rightBound;
          this.handleBarrierCollision(1, dt, true);
        }

        if (
          this.playerS >= getIcLocalEndS() &&
          Math.abs(this.icLocalState.worldS - this.icClearTriggeredForS) > 300
        ) {
          this.icClearTriggeredForS = this.icLocalState.worldS;
          const m = this.icLocalState.milestone;
          this.score += 1500;
          this.audio.playChime('nearMiss');
          this.running = false;
          this.onIcExitClear?.({
            kind: 'ic',
            icName: m.nameJa,
            branchName: m.branchNameJa,
            distanceKm: this.distanceM / 1000,
            maxSpeedKmh: this.maxSpeedKmh,
            overtakeCount: this.overtakeCount,
            nearMissCount: this.nearMissCount,
            score: this.score,
            icLocalCompleted: true,
          });
        }
      } else if (inJctHighway && this.jctState) {
        // Phase 2: 5,000m Drivable JCT Branch Expressway
        const leftBound = -8.375 + spec.HALF_WIDTH_M + 0.35;
        const rightBound = 7.325 - spec.HALF_WIDTH_M - 0.35;

        if (this.playerLaneOffset < leftBound) {
          this.playerLaneOffset = leftBound;
          this.handleBarrierCollision(-1, dt, false);
        } else if (this.playerLaneOffset > rightBound) {
          this.playerLaneOffset = rightBound;
          this.handleBarrierCollision(1, dt, false);
        }

        if (
          this.playerS >= getJctBranchEndS() &&
          Math.abs(this.jctState.worldS - this.jctClearTriggeredForS) > 300
        ) {
          this.jctClearTriggeredForS = this.jctState.worldS;
          const m = this.jctState.milestone;
          this.score += 2500;
          this.audio.playChime('nearMiss');
          this.running = false;
          this.onIcExitClear?.({
            kind: 'jct',
            icName: m.nameJa,
            branchName: m.branchNameJa,
            distanceKm: this.distanceM / 1000,
            maxSpeedKmh: this.maxSpeedKmh,
            overtakeCount: this.overtakeCount,
            nearMissCount: this.nearMissCount,
            score: this.score,
            jctBranchCompleted: true,
          });
        }
      } else {
        // Announce real Shin-Tomei speed-zone & construction-section transitions
        if (this.playerS >= 21000 && this.playerS < 46200 && this.lastZoneAnnounced === 'none') {
          this.lastZoneAnnounced = 'kanagawa-unopened';
          this.pushSafetyBanner({
            title: '【新秦野IC〜新御殿場IC 事業中区間へ】',
            body: '現実では開通予定の山北スマートIC・小山PA（仮称）区間をゲーム先行開通で連続走行中！',
            tone: 'info',
          });
        } else if (this.playerS >= 53300 && this.playerS < 198000 && this.lastZoneAnnounced !== 'gotenba-120') {
          this.lastZoneAnnounced = 'gotenba-120';
          this.pushSafetyBanner({
            title: '【御殿場JCT(KP53.3) 通過 → 現実120km/h指定区間】',
            body: 'ここから浜松いなさJCT(KP198.0)までの約145kmは現実の新東名でも最高120km/h指定区間です！',
            tone: 'info',
          });
        } else if (this.playerS >= 198000 && this.lastZoneAnnounced !== 'aichi-100') {
          this.lastZoneAnnounced = 'aichi-100';
          this.pushSafetyBanner({
            title: '【愛知県区間進入(KP198.0〜)】終点・豊田東JCTへ',
            body: '120km/h指定区間を抜けて愛知県区間（原則100km/h）へ！新城IC・岡崎SAを経てKP253.2豊田東JCTへ向かいます。',
            tone: 'info',
          });
        }

        const offBounds = getOffMainlineBounds(this.playerS, this.playerLaneOffset);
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

        // Announce upcoming NEOPASA SA / PA / IC / JCT early and clearly
        const nextM = getNextMilestoneAhead(this.playerS);
        if (nextM.distM < 520 && nextM.milestone.id !== this.lastAnnouncedMilestoneId) {
          this.lastAnnouncedMilestoneId = nextM.milestone.id;
          const distRounded = Math.round(nextM.distM / 10) * 10;
          if (nextM.milestone.type === 'sa') {
            this.pushSafetyBanner({
              title: `【あと${distRounded}m】${nextM.milestone.nameJa}（SA入口・左へ）`,
              body: `${nextM.milestone.featureJa}。構内は自由走行で駐車枠 [P] に停められます！`,
              tone: 'info',
            });
          } else if (nextM.milestone.type === 'pa') {
            this.pushSafetyBanner({
              title: `【あと${distRounded}m】${nextM.milestone.nameJa}（PA入口・左へ）`,
              body: `${nextM.milestone.featureJa}。構内は前後左右＆バックで自由に駐車できます！`,
              tone: 'info',
            });
          } else if (nextM.milestone.type === 'ic') {
            this.pushSafetyBanner({
              title: `【IC出口・ゴール可能】あと${distRounded}m：${nextM.milestone.nameJa}`,
              body: `左ランプ（4レーン ETC/一般料金所）を通過すると ${nextM.milestone.nameJa} ゴールクリア！本線直進もOK`,
              tone: 'humor',
            });
          } else if (nextM.milestone.type === 'jct') {
            this.pushSafetyBanner({
              title: `【JCT分岐・5km走行可】あと${distRounded}m：${nextM.milestone.nameJa}`,
              body: `左ランプへ進入すると ${nextM.milestone.routeCode}（${nextM.milestone.branchNameJa}）高架＆5km連絡道を走れます！`,
              tone: 'info',
            });
          }
        }

        // Seamless entry onto curved elevated JCT viaduct deck (Phase 1)
        if (inJctRamp && activeJct && jctDs >= -105) {
          const jctWorldS = this.playerS - jctDs;
          this.jctState = {
            milestone: activeJct,
            phase: 'viaduct',
            worldS: jctWorldS,
            t: Math.max(0, (jctDs + 105) / getJctCurveLength()),
            lateralOffset: THREE.MathUtils.clamp(this.playerLaneOffset + 20.2, -3.0, 3.0),
          };
          this.pushSafetyBanner({
            title: `【JCT高架ランプ進入】${activeJct.nameJa}`,
            body: `${activeJct.branchNameJa} 方面高架を通過後、5.0km のJCT連絡自動車道へ合流します！`,
            tone: 'info',
          });
        }

        // IC Exit 4-Lane Toll Gate Pass -> Seamless Entry into 1.0km Local General Road
        if (inIcRamp && activeIc && icDs >= 42 && Math.abs(this.playerS - this.icTollPassedForS) > 300) {
          this.icTollPassedForS = this.playerS;
          this.score += 500;
          this.audio.playChime('nearMiss');
          this.pushSafetyBanner({
            title: `【${activeIc.nameJa} 料金所通過！ +500pts】`,
            body: `そのまま前方のアンダーパスを抜けて ${activeIc.branchNameJa} 一般道(1.0km)を走行できます！`,
            tone: 'info',
          });
        }

        if (inIcRamp && activeIc && icDs >= 206) {
          const icWorldS = activeIc.sPos;
          const curRoadX = roadCenterX(this.playerS);
          const exitX = curRoadX - 65.0;
          const exitY = roadElevationY(this.playerS);
          const dx = roadCenterDX(this.playerS);
          const dy = roadElevationDY(this.playerS);
          const tLen = Math.hypot(dx, dy, 1) || 1;
          this.world.setIcLocalBranch(activeIc, {
            x: exitX,
            y: exitY,
            z: -this.playerS,
            fwdX: dx / tLen,
            fwdY: dy / tLen,
            fwdZ: -1 / tLen,
          });
          this.icLocalState = { milestone: activeIc, worldS: icWorldS, startS: this.playerS };
          this.playerLaneOffset = THREE.MathUtils.clamp(this.playerLaneOffset + 65.0, -5.2, 4.1);
          this.inFreePlaza = false;
          this.resetTrafficPositions(this.playerS, 65);
          this.pushSafetyBanner({
            title: `【${activeIc.branchNameJa} 一般道へ合流】`,
            body: `ここから ${(IC_LOCAL_LENGTH_M / 1000).toFixed(1)}km の一般道（片側1車線・対向車・信号交差点）を走行できます！`,
            tone: 'info',
          });
        }

        // SA / PA pit-stop / rest bonus & natural merge feedback
        if (inSaApron && activeSa) {
          this.wasInSaApron = true;
          if (this.saRestAwardedId !== activeSa.id && curKmh < 115) {
            this.saRestAwardedId = activeSa.id;
            const bonusPts = activeSa.type === 'pa' ? 350 : 500;
            this.score += bonusPts;
            this.audio.playChime('nearMiss');
            this.pushSafetyBanner({
              title: activeSa.restBonusTitleJa ?? `【${activeSa.nameJa} 入庫】休憩ボーナス +${bonusPts}pts！`,
              body:
                activeSa.restBonusBodyJa ??
                '構内では通常車のように前後左右＆バックで自由に移動・駐車(+800pts)できます！',
              tone: 'humor',
            });
          }
        } else if (this.wasInSaApron && !inSaApron && !inMergeLane && !activeSa) {
          this.wasInSaApron = false;
          this.pushSafetyBanner({
            title: '【本線合流完了】E1A 新東名 本線へ復帰',
            body: '加速車線からのスムーズな合流ありがとうございます！本線のリアルな交通フローに合わせて走行しましょう。',
            tone: 'info',
          });
        }

        if (this.playerLaneOffset < leftBound) {
          this.playerLaneOffset = leftBound;
          this.handleBarrierCollision(-1, dt, false);
        } else if (this.playerLaneOffset > rightBound) {
          this.playerLaneOffset = rightBound;
          this.handleBarrierCollision(1, dt, false);
        }

        if (this.playerS >= ROUTE_TOTAL_LENGTH_M && Math.abs(this.playerS - this.icClearTriggeredForS) > 300) {
          this.icClearTriggeredForS = this.playerS;
          this.playerS = ROUTE_TOTAL_LENGTH_M;
          this.playerSpeedMs = 0;
          this.playerLatVel = 0;
          this.score += 5000;
          this.audio.playChime('nearMiss');
          this.running = false;
          this.onIcExitClear?.({
            kind: 'jct',
            icName: '豊田東JCT（新東名 全線走破）',
            branchName: '海老名南JCT(KP0.0)〜豊田東JCT(KP253.2) 全33施設・253.2km完走',
            distanceKm: this.distanceM / 1000,
            maxSpeedKmh: this.maxSpeedKmh,
            overtakeCount: this.overtakeCount,
            nearMissCount: this.nearMissCount,
            score: this.score,
            routeCompleted: true,
          });
        }
      }
    }

    this.impactPitchVel = THREE.MathUtils.damp(this.impactPitchVel, 0, 7.5, dt);
    this.impactRollVel = THREE.MathUtils.damp(this.impactRollVel, 0, 7.0, dt);
    this.impactYawKick = THREE.MathUtils.damp(this.impactYawKick, 0, 8.5, dt);

    if (this.inFreePlaza) {
      this.playerRelYaw = this.plazaHeading;
    } else {
      const yawReverseSign = this.playerSpeedMs >= -0.05 ? 1 : -1;
      const targetRelYaw =
        (isBike
          ? -this.playerLatVel * 0.018 * yawReverseSign
          : Math.atan2(-this.playerLatVel, Math.max(8.5, absSpeedMs)) * 0.88 * yawReverseSign) +
        this.impactYawKick;
      this.playerRelYaw = THREE.MathUtils.damp(this.playerRelYaw, targetRelYaw, 10, dt);
    }

    const targetPitch = (accelLong / 9.81) * (isBike ? 0.036 : 0.022) + this.impactPitchVel * 0.024;
    const targetRoll =
      (isBike
        ? -(this.inFreePlaza
            ? THREE.MathUtils.clamp(shapedSteer * (this.playerSpeedMs / 6), -1, 1)
            : THREE.MathUtils.clamp(
                shapedSteer * steerRollAuthority * 0.68 + (this.playerLatVel / 7.2) * 0.32,
                -1,
                1,
              )) * spec.MAX_ROLL_RAD
        : (this.playerLatVel / 6.5) * spec.MAX_ROLL_RAD) +
      this.impactRollVel * (isBike ? 0.055 : 0.032);
    this.playerPitch = THREE.MathUtils.damp(this.playerPitch, targetPitch, 9, dt);
    this.playerRoll = THREE.MathUtils.damp(this.playerRoll, targetRoll, isBike ? 7.5 : 9, dt);

    this.playerCar.tailLightMaterial.emissiveIntensity =
      brakeTailActive ? 5.2 : lightsOnIntensity(this.activeWeather, inTunnel);

    // Dynamic Rear Brake PointLight, Glowing Carbon-Ceramic Brake Rotors & Exhaust Shift Flame
    const useDynamicLights = !this.isSoftwareGl && this.graphicsSettings.headlightSpots;
    const useParticles = !this.isSoftwareGl && this.graphicsSettings.particlesAndWind;
    if (this.brakePointLight) {
      this.brakePointLight.intensity = useDynamicLights && brakeTailActive ? 6.5 : 0;
    }
    const targetBrakeGlow =
      useDynamicLights && brakeAudioAmt > 0.25 && curAbsKmh > 80 ? Math.min(2.6, (curAbsKmh - 70) / 80) : 0;
    this.brakeGlow = THREE.MathUtils.damp(
      this.brakeGlow,
      targetBrakeGlow,
      targetBrakeGlow > this.brakeGlow ? 5 : 2.5,
      dt,
    );
    this.playerCar.brakeRotorMat.emissiveIntensity = this.brakeGlow;

    if (this.shiftFlameTimer > 0 && !spec.IS_DIRECT_DRIVE) {
      this.shiftFlameTimer = Math.max(0, this.shiftFlameTimer - dt);
      const t = this.shiftFlameTimer / 0.16;
      this.playerCar.exhaustFlameGroup.visible = useParticles;
      this.playerCar.exhaustFlameMat.opacity = t * 0.92;
      this.playerCar.exhaustFlameGroup.scale.set(1, 1, 0.7 + t * 0.8);
      if (this.exhaustFlashLight) {
        this.exhaustFlashLight.intensity = useDynamicLights ? t * 14.0 : 0;
      }
    } else {
      this.playerCar.exhaustFlameGroup.visible = false;
      if (this.exhaustFlashLight) {
        this.exhaustFlashLight.intensity = 0;
      }
    }

    this.syncPlayerCarTransform(dt, steerInput);

    if (curKmh > 120) {
      this.score += Math.round((curKmh - 100) * dt * 0.5);
    }

    if (this.nearMissStreakTimer > 0) {
      this.nearMissStreakTimer -= dt;
      if (this.nearMissStreakTimer <= 0) this.nearMissStreak = 0;
    }

    const latSlip = this.inFreePlaza
      ? 0
      : Math.max(0, (Math.abs(this.playerLatVel) - 4.8 * roadFriction) / 5);
    const tireSlip = Math.min(1, latSlip + (absActive ? 0.55 : 0) + this.impactGripPenalty * 0.45);

    this.audio.update({
      active: true,
      vehicleType: this.vehicleType,
      speedKmh: curKmh,
      rpm: this.playerRpm,
      throttle: effectiveThrottle,
      brake: brakeAudioAmt,
      isReversing: this.isReversing,
      rainAmount: inTunnel ? 0 : this.curRainAmount,
      tireSlip,
      scrapeAmount: this.scrapeAmount,
      inTunnel,
      windGust: inTunnel ? 0 : Math.min(1, Math.abs(this.crosswindForce) / 4.2),
    });

    return { slipstream, tireSlip, absActive };
  }

  private handleBarrierCollision(side: -1 | 1, dt: number, isCurb: boolean): void {
    const spec = VEHICLE_SPECS[this.vehicleType];
    const intoWallVel = side < 0 ? Math.max(0, -this.playerLatVel) : Math.max(0, this.playerLatVel);
    const absSpeedMs = Math.abs(this.playerSpeedMs);
    const pressingIntoWall =
      (side < 0 && (this.input.left || this.playerLatVel < -0.15)) ||
      (side > 0 && (this.input.right || this.playerLatVel > 0.15));

    let contactX = 0;
    let contactY = 0;
    let contactZ = 0;
    if (this.jctState?.phase === 'viaduct') {
      const pose = sampleJctOverpassWorld(
        this.jctState.worldS,
        this.jctState.t,
        this.jctState.lateralOffset + side * spec.HALF_WIDTH_M,
      );
      contactX = pose.x;
      contactY = pose.y + 0.35;
      contactZ = pose.z;
    } else {
      const roadX = roadCenterX(this.playerS);
      contactX = roadX + this.playerLaneOffset + side * spec.HALF_WIDTH_M;
      contactY = getSurfaceElevationAt(this.playerS, this.playerLaneOffset) + 0.35;
      contactZ = -this.playerS;
    }

    if (intoWallVel > 1.25) {
      const severity = Math.min(1, (intoWallVel - 0.8) / 6.2 + absSpeedMs / 150);
      this.audio.playImpact(severity, isCurb ? 'curb' : 'guardrail');
      this.cameraShake = Math.max(this.cameraShake, 0.22 + severity * 0.48);
      this.impactRollVel += -side * (1.2 + severity * 2.4);
      this.impactPitchVel += -0.6 - severity * 1.1;
      this.impactYawKick += -side * (0.045 + severity * 0.095);
      this.camImpactRoll += -side * (0.018 + severity * 0.036);
      this.impactShock = Math.max(this.impactShock, 0.16 + severity * 0.42);
      this.impactGripPenalty = Math.max(this.impactGripPenalty, 0.25 + severity * 0.35);
      this.playerLatVel = -side * Math.max(1.1, intoWallVel * (this.vehicleType === 'bike' ? 0.46 : 0.36));
      this.playerSpeedMs *= 1 - Math.min(0.22, 0.025 + severity * 0.085);

      this.world.emitCollisionBurst(
        contactX,
        contactY,
        contactZ,
        -side,
        0,
        this.playerSpeedMs,
        severity,
        isCurb ? 'curb' : 'guardrail',
        false,
      );
    } else {
      this.playerLatVel = side < 0 ? Math.max(0, -this.playerLatVel * 0.25) : Math.min(0, -this.playerLatVel * 0.25);
      if (pressingIntoWall && absSpeedMs > 6) {
        const scrapeStrength = Math.min(1, absSpeedMs / 58);
        this.scrapeAmount = Math.max(this.scrapeAmount, scrapeStrength);
        this.playerSpeedMs *= Math.max(0.85, 1 - 0.42 * dt);
        this.cameraShake = Math.max(this.cameraShake, 0.07 + scrapeStrength * 0.12);
        this.impactRollVel += -side * 0.22 * scrapeStrength;
        if (this.scrapeSparkTimer <= 0) {
          this.scrapeSparkTimer = 0.045;
          this.world.emitCollisionBurst(
            contactX,
            contactY,
            contactZ,
            -side,
            0,
            this.playerSpeedMs,
            0.35 + scrapeStrength * 0.35,
            isCurb ? 'curb' : 'guardrail',
            true,
          );
        }
      }
    }
  }

  private sampleTrafficCruiseKmh(archetype: TrafficArchetype, s: number): number {
    const spec = TRAFFIC_SPECS[archetype];
    let minKmh = spec.minSpeedKmh;
    let maxKmh = spec.maxSpeedKmh;
    if (archetype !== TrafficArchetype.BoxTruck) {
      const in120Zone = !this.jctState && s >= 53300 && s <= 198000;
      if (!in120Zone) {
        minKmh = Math.min(minKmh, 92);
        maxKmh = Math.min(maxKmh, 108);
      }
    }
    return THREE.MathUtils.lerp(minKmh, maxKmh, Math.random());
  }

  private syncPlayerCarTransform(dt: number, steerInput: number): void {
    const spec = VEHICLE_SPECS[this.vehicleType];
    if (this.jctState?.phase === 'viaduct') {
      const pose = sampleJctOverpassWorld(
        this.jctState.worldS,
        this.jctState.t,
        this.jctState.lateralOffset,
      );
      this.playerCar.root.position.set(pose.x, pose.y, pose.z);
      this.playerCar.root.rotation.set(pose.pitch, pose.yaw + this.playerRelYaw, 0);
    } else {
      const roadX = roadCenterX(this.playerS);
      const roadY = getSurfaceElevationAt(this.playerS, this.playerLaneOffset);
      const roadYaw = -Math.atan2(roadCenterDX(this.playerS), 1);
      const roadPitch = this.inFreePlaza
        ? Math.atan(getSurfaceSlopeAt(this.playerS, this.playerLaneOffset)) * Math.cos(this.plazaHeading)
        : Math.atan(getSurfaceSlopeAt(this.playerS, this.playerLaneOffset));

      this.playerCar.root.position.set(roadX + this.playerLaneOffset, roadY, -this.playerS);
      this.playerCar.root.rotation.set(roadPitch, roadYaw + this.playerRelYaw, 0);
    }
    this.playerCar.bodyPivot.rotation.set(this.playerPitch, 0, this.playerRoll);

    this.wheelSpinAngle -= (this.playerSpeedMs / spec.WHEEL_RADIUS_M) * dt;
    for (const w of this.playerCar.wheels) {
      w.rotation.x = this.wheelSpinAngle;
    }
    for (const pivot of this.playerCar.frontSteerPivots) {
      pivot.rotation.y = -steerInput * (this.inFreePlaza ? 0.52 : 0.24);
    }
    if (this.playerCar.throttleGripPivot) {
      this.playerCar.throttleGripPivot.rotation.x = -this.smoothThrottle * 0.95;
    }
    if (this.playerCar.brakeLeverPivot) {
      this.playerCar.brakeLeverPivot.rotation.y = this.smoothBrake * 0.44;
    }
    if (this.playerCar.clutchLeverPivot) {
      this.playerCar.clutchLeverPivot.rotation.y = -(this.bikeGearClutchTimer > 0 ? 0.4 : 0);
    }
  }

  private syncAttractCarTransform(dt: number, attractSpeedMs: number): void {
    const spec = VEHICLE_SPECS[this.vehicleType];
    const roadX = roadCenterX(this.attractS);
    const roadY = getSurfaceElevationAt(this.attractS, 0);
    const roadYaw = -Math.atan2(roadCenterDX(this.attractS), 1);
    const roadPitch = Math.atan(getSurfaceSlopeAt(this.attractS, 0));

    this.playerCar.root.position.set(roadX, roadY, -this.attractS);
    this.playerCar.root.rotation.set(roadPitch, roadYaw, 0);
    this.playerCar.bodyPivot.rotation.set(0, 0, 0);
    this.playerCar.exhaustFlameGroup.visible = false;
    this.playerCar.tailLightMaterial.emissiveIntensity = lightsOnIntensity(
      this.activeWeather,
      isTunnelAt(this.attractS),
    );
    if (this.brakePointLight) this.brakePointLight.intensity = 0;
    if (this.exhaustFlashLight) this.exhaustFlashLight.intensity = 0;

    this.wheelSpinAngle -= (attractSpeedMs / spec.WHEEL_RADIUS_M) * dt;
    for (const w of this.playerCar.wheels) {
      w.rotation.x = this.wheelSpinAngle;
    }
    for (const pivot of this.playerCar.frontSteerPivots) {
      pivot.rotation.y = 0;
    }
  }

  private stepTraffic(dt: number, refS = this.playerS, enablePlayerInteraction = this.running): void {
    const preset = TRAFFIC_PRESETS[this.trafficDensity];
    const headlightsOn = WEATHER_CONFIG[this.activeWeather].headlightsRequired;
    const blinkPhase = Math.floor(performance.now() / 320) % 2 === 0;
    const patrolPhase = Math.floor(performance.now() / 190) % 2 === 0;
    const playerSpec = VEHICLE_SPECS[this.vehicleType];
    const inViaduct = this.jctState?.phase === 'viaduct';
    const playerInMerge =
      enablePlayerInteraction &&
      !this.jctState &&
      getOffMainlineBounds(refS, this.playerLaneOffset).inMergeLane;

    if (this.laneSplitCooldown > 0) this.laneSplitCooldown -= dt;

    const inLocal = Boolean(this.icLocalState);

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
        tv.s - this.playerS > 4 &&
        tv.s - this.playerS < 68 &&
        this.isLaneClearForTraffic(tv, 1, true)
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
        if (!inLocal && tv.laneChangeCooldown <= 0 && tv.blinkerDir === 0 && tv.archetype !== TrafficArchetype.BoxTruck) {
          const candidateLane = tv.currentLane < 2 ? tv.currentLane + 1 : 1;
          if (this.isLaneClearForTraffic(tv, candidateLane)) {
            tv.blinkerDir = candidateLane > tv.currentLane ? 1 : -1;
            tv.blinkerWaitTimer = 1.65; // ~3+ distinct blinker flashes before crossing the lane line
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
          if (tv.laneChangeCooldown <= 0 && this.isLaneClearForTraffic(tv, 1)) {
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
          // Abort smoothly before moving if the target lane became occupied by player/traffic
          if (!this.isLaneClearForTraffic(tv, tv.targetLane, tv.isYieldLaneChange)) {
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

      tv.s += tv.speedMs * dt;

      const relS = tv.s - refS;
      if (relS < -85 || relS > (inLocal ? 450 : 760)) {
        const respawnBehind = !inLocal && relS > 760 && refS > 125;
        let lane = inLocal ? 0 : spec.preferredLanes[Math.floor(Math.random() * spec.preferredLanes.length)];
        let candidateS = inLocal
          ? refS + 260 + Math.random() * 140
          : respawnBehind
            ? refS - 65 - Math.random() * 25
            : refS + 600 + Math.random() * 140;

        for (let attempt = 0; attempt < 8; attempt++) {
          const checkLane = inLocal
            ? 0
            : spec.preferredLanes[(spec.preferredLanes.indexOf(lane) + attempt) % spec.preferredLanes.length];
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
          : this.sampleTrafficCruiseKmh(tv.archetype, tv.s) / 3.6;
        tv.speedMs = tv.cruiseSpeedMs;
      }

      const tx = roadCenterX(tv.s) + tv.laneOffset;
      const ty = roadElevationY(tv.s);
      const tYaw = -Math.atan2(roadCenterDX(tv.s), 1);
      const laneChangeYaw = tv.speedMs > 1 ? Math.atan2(-tv.laneChangeLatVel, tv.speedMs) * 0.9 : 0;
      const tPitch = Math.atan(roadElevationDY(tv.s));
      tv.rig.root.position.set(tx, ty, -tv.s);
      tv.rig.root.rotation.set(tPitch, tYaw + laneChangeYaw + tv.crashYaw, tv.crashRoll);

      for (const w of tv.rig.wheels) {
        w.rotation.x -= (tv.speedMs / 0.34) * dt;
      }

      const inTun = isTunnelAt(tv.s);
      const hazardOn = tv.hazardTimer > 0 && blinkPhase;
      tv.rig.tailLightMat.emissiveIntensity = tv.isBraking ? 4.2 : headlightsOn || inTun ? 1.5 : 0.35;
      tv.rig.headLightMat.emissiveIntensity = headlightsOn || inTun ? 2.4 : 0.25;
      tv.rig.leftBlinkerMat.emissiveIntensity = hazardOn || (tv.blinkerDir === -1 && blinkPhase) ? 3.8 : 0.0;
      tv.rig.rightBlinkerMat.emissiveIntensity = hazardOn || (tv.blinkerDir === 1 && blinkPhase) ? 3.8 : 0.0;

      if (tv.rig.patrolLightLeftMat && tv.rig.patrolLightRightMat) {
        tv.rig.patrolLightLeftMat.emissiveIntensity = patrolPhase ? 3.5 : 0.2;
        tv.rig.patrolLightRightMat.emissiveIntensity = patrolPhase ? 0.2 : 3.5;
      }
      if (tv.rig.patrolFrontFlashMat) {
        tv.rig.patrolFrontFlashMat.emissiveIntensity = patrolPhase ? 2.8 : 0.3;
      }

      if (enablePlayerInteraction && !inViaduct && !this.inFreePlaza) {
        const halfLenSum = spec.length * 0.5 + playerSpec.HALF_LENGTH_M;
        const halfWidthSum = spec.width * 0.5 + playerSpec.HALF_WIDTH_M;
        const dS = tv.s - this.playerS;
        const dX = tv.laneOffset - this.playerLaneOffset;

        if (Math.abs(dS) < halfLenSum && Math.abs(dX) < halfWidthSum) {
          const overlapS = halfLenSum - Math.abs(dS);
          const overlapX = halfWidthSum - Math.abs(dX);
          const isRearOrFront = overlapX > overlapS * 0.82 || Math.abs(dX) < halfWidthSum * 0.58;
          const relLong = Math.max(0, dS > 0 ? this.playerSpeedMs - tv.speedMs : tv.speedMs - this.playerSpeedMs);
          const relLat = Math.abs(this.playerLatVel - tv.laneChangeLatVel);
          const impactSpeed = isRearOrFront ? relLong : Math.hypot(relLong * 0.55, relLat * 1.45);
          const severity = THREE.MathUtils.clamp(impactSpeed / 36, 0.2, 1.0);

          const mPlayer = playerSpec.MASS_KG;
          const mNpc = TRAFFIC_MASS_KG[tv.archetype];
          const totalMass = mPlayer + mNpc;
          const playerShare = mNpc / totalMass;
          const npcShare = mPlayer / totalMass;
          const restitution = 0.28;

          this.audio.playImpact(severity, 'vehicle');
          this.cameraShake = Math.max(this.cameraShake, 0.38 + severity * 0.78);
          this.nearMissStreak = 0;

          if (isRearOrFront) {
            const impulseV = (1 + restitution) * Math.max(5.5, relLong);
            if (dS > 0) {
              this.playerSpeedMs = Math.max(8, this.playerSpeedMs - impulseV * playerShare);
              tv.speedMs = Math.min(54, tv.speedMs + impulseV * npcShare);
              this.playerS = tv.s - halfLenSum - 0.35;
              this.impactPitchVel -= 1.6 + severity * 3.1; // Nose dive
            } else {
              this.playerSpeedMs = Math.min(playerSpec.MAX_SPEED_MS, this.playerSpeedMs + impulseV * npcShare * 0.35);
              tv.speedMs = Math.max(10, tv.speedMs - impulseV * 0.45);
              this.playerS = tv.s + halfLenSum + 0.35;
              this.impactPitchVel += 1.2 + severity * 2.2;
            }
          } else {
            // Sideswipe friction scrub
            this.playerSpeedMs *= 1 - Math.min(0.24, 0.04 + severity * 0.12);
            tv.speedMs = Math.max(12, tv.speedMs * 0.94);
          }

          const pushDir = dX >= 0 ? -1 : 1;
          const lateralKick = Math.max(2.6, (3.4 + impactSpeed * 0.14) * (0.55 + 0.72 * playerShare));
          this.playerLatVel = pushDir * lateralKick;
          this.playerLaneOffset += pushDir * Math.min(0.65, 0.28 + overlapX * 0.45);

          // NPC post-crash spin, wobble & emergency hazard activation
          tv.crashTimer = 3.6 + severity * 1.9;
          tv.hazardTimer = 7.5;
          tv.isBraking = true;
          tv.crashLatVel += -pushDir * Math.max(1.4, (2.2 + impactSpeed * 0.16) * (0.42 + 1.15 * npcShare));
          tv.crashYawVel += (dX >= 0 ? 1 : -1) * (isRearOrFront ? 0.6 : 1.35) * (0.35 + npcShare) * (0.55 + severity);
          tv.crashRollVel += -pushDir * (1.2 + severity * 2.2);

          // Player chassis, grip loss & camera G-force shock
          this.impactRollVel += pushDir * (1.5 + severity * 3.1);
          this.impactYawKick += -pushDir * (0.055 + severity * 0.15);
          this.impactGripPenalty = Math.max(this.impactGripPenalty, 0.45 + severity * 0.55);
          this.camImpactZ = Math.max(this.camImpactZ, (dS > 0 ? 0.3 : -0.18) * (0.5 + severity));
          this.camImpactRoll += pushDir * (0.024 + severity * 0.055);
          this.impactShock = Math.max(this.impactShock, 0.32 + severity * 0.68);
          if (severity > 0.62 && this.hitStopTimer <= 0) {
            this.hitStopTimer = 0.036;
          }

          // Emit 3D sparks, bumper/lens debris & smoke at exact vehicle contact plane
          const contactS = THREE.MathUtils.lerp(this.playerS, tv.s, 0.5);
          const contactLane = THREE.MathUtils.lerp(this.playerLaneOffset, tv.laneOffset, 0.5);
          this.world.emitCollisionBurst(
            roadCenterX(contactS) + contactLane,
            getSurfaceElevationAt(contactS, contactLane) + 0.55,
            -contactS,
            pushDir,
            dS > 0 ? 0.65 : -0.65,
            this.playerSpeedMs,
            severity,
            'vehicle',
            false,
          );

          if (this.crashBannerCooldown <= 0 && severity > 0.45) {
            this.crashBannerCooldown = 8.0;
            this.pushSafetyBanner({
              title: '【車両接触！姿勢制御＆減速中】',
              body: '接触衝撃で一時的にタイヤグリップが低下しています。車間距離と車線確認に注意！',
              tone: 'warning',
            });
          }
        } else if (!tv.nearMissAwarded && dS < -halfLenSum && dS > -halfLenSum - 6) {
          tv.nearMissAwarded = true;
          this.overtakeCount++;

          const playerKmh = this.playerSpeedMs * 3.6;
          const minPassKmh = this.vehicleType === 'bike' ? 120 : 140;
          if (Math.abs(dX) < halfWidthSum + 1.05 && playerKmh > minPassKmh) {
            this.nearMissCount++;
            this.nearMissStreak++;
            this.nearMissStreakTimer = 5.5;

            // Detect bike lane-splitting right between cars on both sides!
            let isBetweenCars = false;
            if (this.vehicleType === 'bike') {
              const sideSign = Math.sign(dX) || 1;
              for (let k = 0; k < this.sameDirPool.length; k++) {
                if (k === i) continue;
                const opp = this.sameDirPool[k];
                if (!opp.active) continue;
                const oppDx = opp.laneOffset - this.playerLaneOffset;
                const oppDs = opp.s - this.playerS;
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
              this.score += 550 * this.nearMissStreak;
              this.audio.playChime('nearMiss');
              if (this.laneSplitCooldown <= 0) {
                this.laneSplitCooldown = 5.0;
                this.pushSafetyBanner({
                  title: `【車間すり抜け！ ×${this.nearMissStreak} (+${550 * this.nearMissStreak}pts)】`,
                  body: 'バイクのスリムな車幅と緻密ステアで車列の間を見事に抜けました！',
                  tone: 'humor',
                });
              }
            } else {
              this.score += 350 * this.nearMissStreak;
              this.audio.playChime('nearMiss');
            }
          } else {
            this.score += 100;
          }

          if (tv.archetype === TrafficArchetype.PatrolCar && !tv.patrolWarned && playerKmh > 165) {
            tv.patrolWarned = true;
            this.audio.playChime('alert');
            this.pushSafetyBanner({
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
      ov.s -= ov.speedMs * dt;
      if (ov.s < refS - 95 || ov.s > refS + (inLocal ? 480 : 820)) {
        let candidateS = refS + (inLocal ? 280 : 640) + Math.random() * 140;
        for (let attempt = 0; attempt < 6; attempt++) {
          const conflict = this.oncomingPool.some(
            (other) => other.active && other !== ov && other.currentLane === ov.currentLane && Math.abs(other.s - candidateS) < 55,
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
      const ox = roadCenterX(ov.s) + ov.laneOffset;
      const oy = roadElevationY(ov.s);
      const oYaw = -Math.atan2(roadCenterDX(ov.s), 1) + Math.PI;
      const oPitch = -Math.atan(roadElevationDY(ov.s));
      ov.rig.root.position.set(ox, oy, -ov.s);
      ov.rig.root.rotation.set(oPitch, oYaw, 0);

      const inTun = !inLocal && isTunnelAt(ov.s);
      ov.rig.headLightMat.emissiveIntensity = headlightsOn || inTun ? 3.5 : 0.4;
      ov.rig.tailLightMat.emissiveIntensity = headlightsOn || inTun ? 1.4 : 0.3;

      if (enablePlayerInteraction && inLocal && !this.inFreePlaza) {
        const oSpec = TRAFFIC_SPECS[ov.archetype];
        const halfLenSum = oSpec.length * 0.5 + playerSpec.HALF_LENGTH_M;
        const halfWidthSum = oSpec.width * 0.5 + playerSpec.HALF_WIDTH_M;
        const dS = ov.s - this.playerS;
        const dX = ov.laneOffset - this.playerLaneOffset;
        if (Math.abs(dS) < halfLenSum && Math.abs(dX) < halfWidthSum) {
          const severity = THREE.MathUtils.clamp((this.playerSpeedMs + ov.speedMs) / 40, 0.35, 1.0);
          this.audio.playImpact(severity, 'vehicle');
          this.cameraShake = Math.max(this.cameraShake, 0.45 + severity * 0.7);
          const pushDir = dX >= 0 ? -1 : 1;
          this.playerSpeedMs = Math.max(6, this.playerSpeedMs * 0.42);
          this.playerLatVel = pushDir * 4.5;
          this.playerLaneOffset += pushDir * 0.85;
          this.playerS = ov.s - halfLenSum - 0.5;
          this.impactPitchVel -= 2.4;
          this.impactRollVel += pushDir * 2.5;
          this.impactShock = Math.max(this.impactShock, 0.5 + severity * 0.5);
          this.world.emitCollisionBurst(
            roadCenterX(this.playerS) + this.playerLaneOffset,
            roadElevationY(this.playerS) + 0.55,
            -this.playerS,
            pushDir,
            0.7,
            this.playerSpeedMs,
            severity,
            'vehicle',
            false,
          );
          if (this.crashBannerCooldown <= 0) {
            this.crashBannerCooldown = 6.0;
            this.pushSafetyBanner({
              title: '【一般道・対向車線接触注意！】',
              body: 'オレンジの中央線ははみ出し禁止です！左側車線をキープして走行してください。',
              tone: 'warning',
            });
          }
        }
      }
    }
  }

  private isLaneClearForTraffic(
    mover: TrafficVehicle,
    targetLane: number,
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
    if (!allowMergeYield && Math.abs(this.playerLaneOffset - targetX) < 2.85) {
      const distAhead = mover.s - this.playerS;
      if (Math.abs(distAhead) < 55) {
        return false;
      }
      // Do not pull into the path of a fast-approaching player (< 4.0s time-to-collision)
      if (distAhead > 0) {
        const closingVel = this.playerSpeedMs - mover.speedMs;
        if (closingVel > 2 && distAhead / closingVel < 4.0) {
          return false;
        }
      }
    }
    return true;
  }

  private updateCamera(dt: number, attractS?: number): void {
    const isAttract = attractS !== undefined;
    const spec = VEHICLE_SPECS[this.vehicleType];
    const isBike = this.vehicleType === 'bike';
    const speedKmh = isAttract ? 120 : Math.abs(this.playerSpeedMs) * 3.6;
    const speedNorm = THREE.MathUtils.clamp(speedKmh / 300, 0, 1);
    const aspect = this.camera.aspect || 16 / 9;
    const isPortrait = aspect < 0.9;
    const isMobileLandscape = this.deviceMode === 'mobile' && aspect > 1.55;
    const fovAspectOffset = isPortrait ? 8 : isMobileLandscape ? -4 : 0;

    const targetFov =
      (this.cameraMode === CameraMode.Chase
        ? 58 + speedNorm * 11
        : this.cameraMode === CameraMode.Hood
          ? isBike
            ? 68 + speedNorm * 16
            : 64 + speedNorm * 12
          : isBike
            ? 68 + speedNorm * 16
            : 66 + speedNorm * 14) + fovAspectOffset;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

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
    } else if (this.jctState?.phase === 'viaduct') {
      const pose = sampleJctOverpassWorld(
        this.jctState.worldS,
        this.jctState.t,
        this.jctState.lateralOffset,
      );
      carX = pose.x;
      roadY = pose.y;
      carZ = pose.z;
      carYaw = pose.yaw + this.playerRelYaw;
      carPitch = pose.pitch;
    } else {
      const roadX = roadCenterX(this.playerS);
      roadY = getSurfaceElevationAt(this.playerS, this.playerLaneOffset);
      const roadYaw = -Math.atan2(roadCenterDX(this.playerS), 1);
      carYaw = roadYaw + this.playerRelYaw;
      carPitch = Math.atan(getSurfaceSlopeAt(this.playerS, this.playerLaneOffset));
      carX = roadX + this.playerLaneOffset;
      carZ = -this.playerS;
    }

    const fwdX = -Math.sin(carYaw);
    const fwdZ = -Math.cos(carYaw);
    const rightX = Math.cos(carYaw);
    const rightZ = -Math.sin(carYaw);

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
    }
    const microVib =
      (speedNorm > 0.65 ? (Math.random() - 0.5) * 0.018 * (speedNorm - 0.65) : 0) +
      (this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.35 : 0);

    if (this.playerCar.riderGroup) {
      this.playerCar.riderGroup.visible = this.cameraMode === CameraMode.Chase;
    }

    let totalCamRoll = this.camImpactRoll;
    if (isBike && !isAttract) {
      totalCamRoll +=
        this.cameraMode === CameraMode.Hood
          ? this.playerRoll * 0.56
          : this.cameraMode === CameraMode.Bumper
            ? this.playerRoll * 0.44
            : this.playerRoll * 0.16;
    }

    if (this.cameraMode === CameraMode.Chase) {
      const targetPunch = isAttract
        ? 0
        : this.input.throttle
          ? 0.35 * (1 - speedNorm * 0.35)
          : this.input.brake
            ? -0.25
            : 0;
      this.camLongOffset = THREE.MathUtils.damp(this.camLongOffset, targetPunch, 7, dt);

      if (!this.camInitialized) {
        this.camLagX = carX;
        this.camLagY = roadY;
        this.camLagZ = carZ;
      } else {
        this.camLagX = carX;
        this.camLagY = THREE.MathUtils.damp(this.camLagY, roadY, 12, dt);
        this.camLagZ = carZ;
      }

      // Always keep the vehicle dead-center horizontally on screen across lane changes and curves
      const baseBehind = isBike ? (isMobileLandscape ? 4.4 : 4.7) : isMobileLandscape ? 5.55 : 5.85;
      const distBehind = baseBehind + speedNorm * 0.4 + this.camLongOffset - this.camImpactZ * 1.4;
      const height = (isBike ? 1.82 : isMobileLandscape ? 2.06 : 2.18) + speedNorm * 0.06;
      this._desiredCamPos.set(
        carX - fwdX * distBehind + microVib * 0.35,
        this.camLagY + height + microVib * 0.45,
        carZ - fwdZ * distBehind,
      );
      this._desiredCamLook.set(
        carX + fwdX * 22,
        this.camLagY + (isBike ? 0.96 : 1.08) + Math.sin(carPitch) * 22,
        carZ + fwdZ * 22,
      );
      this.camPos.copy(this._desiredCamPos);
      this.camLook.copy(this._desiredCamLook);
      this.camInitialized = true;
    } else if (this.cameraMode === CameraMode.Hood) {
      if (isBike) {
        // Exhilarating Superbike Rider Cockpit POV:
        // - Camera arcs strictly around bodyPivot (0,0,0) with exact eye-height radius so the TFT dash,
        //   CNC triple clamp, and windscreen stay rock-solid beneath your gaze at every lean angle
        // - Subtle speed-tuck crouch pulls the rider slightly lower & closer behind the double-bubble screen past 150km/h
        // - Gentle apex-look yaw leads the gaze naturally into the corner
        const tuckNorm = THREE.MathUtils.clamp((speedKmh - 110) / 190, 0, 1);
        const baseEyeH = 1.22 - tuckNorm * 0.075;
        const hoodFwd = 0.04 + tuckNorm * 0.14 + this.camImpactZ * 0.35;
        const leanRoll = isAttract ? 0 : this.playerRoll;
        const leanSide = -Math.sin(leanRoll) * (baseEyeH + 0.04);
        const eyeY = Math.cos(leanRoll) * baseEyeH;
        const apexLookSide = -leanRoll * 2.45;
        const pitchHorizon = this.playerPitch * 11;

        this._desiredCamPos.set(
          carX + fwdX * hoodFwd + rightX * leanSide + microVib * 0.22,
          roadY + eyeY + microVib * 0.22,
          carZ + fwdZ * hoodFwd + rightZ * leanSide,
        );
        this._desiredCamLook.set(
          carX + fwdX * 30 + rightX * (leanSide * 0.85 + apexLookSide),
          roadY + eyeY * 0.72 + Math.sin(carPitch) * 30 + pitchHorizon,
          carZ + fwdZ * 30 + rightZ * (leanSide * 0.85 + apexLookSide),
        );
      } else {
        const hoodPitchBias = -this.playerPitch * 0.6;
        const hoodBack = -0.22 + this.camImpactZ * 0.4;
        this._desiredCamPos.set(
          carX + fwdX * hoodBack + microVib * 0.28,
          roadY + 1.24 + microVib * 0.28,
          carZ + fwdZ * hoodBack,
        );
        this._desiredCamLook.set(
          carX + fwdX * 28,
          roadY + 0.45 + Math.sin(carPitch) * 28 + hoodPitchBias * 8,
          carZ + fwdZ * 28,
        );
      }
      this.camPos.copy(this._desiredCamPos);
      this.camLook.copy(this._desiredCamLook);
      this.camInitialized = true;
    } else {
      const leanRoll = isBike && !isAttract ? this.playerRoll : 0;
      const leanSide = isBike ? -Math.sin(leanRoll) * 0.76 : 0;
      const eyeY = isBike ? Math.cos(leanRoll) * 0.78 : 0.66;
      const apexLookSide = isBike ? -leanRoll * 1.8 : 0;
      const bumperFwd = spec.HALF_LENGTH_M + (isBike ? 0.16 : 0.08) + this.camImpactZ * 0.35;
      this._desiredCamPos.set(
        carX + fwdX * bumperFwd + rightX * leanSide + microVib * 0.3,
        roadY + eyeY + microVib * 0.3,
        carZ + fwdZ * bumperFwd + rightZ * leanSide,
      );
      this._desiredCamLook.set(
        carX + fwdX * 36 + rightX * (leanSide * 0.65 + apexLookSide),
        roadY + (isBike ? eyeY * 0.9 : 0.62) + Math.sin(carPitch) * 36,
        carZ + fwdZ * 36 + rightZ * (leanSide * 0.65 + apexLookSide),
      );
      this.camPos.copy(this._desiredCamPos);
      this.camLook.copy(this._desiredCamLook);
      this.camInitialized = true;
    }

    this.camera.up.set(0, 1, 0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(totalCamRoll) > 0.0003) {
      this.camera.rotateZ(totalCamRoll);
    }
  }

  private emitTelemetry(
    dt: number,
    phys: { slipstream: boolean; tireSlip: number; absActive: boolean },
  ): void {
    this.telemetryEmitAcc += dt;
    if (this.telemetryEmitAcc < 0.045) return;
    this.telemetryEmitAcc = 0;

    const spec = VEHICLE_SPECS[this.vehicleType];
    const speedKmh = this.playerSpeedMs * 3.6;
    const inViaduct = this.jctState?.phase === 'viaduct';
    const inJctBranch = this.jctState?.phase === 'highway';
    const inIcLocal = Boolean(this.icLocalState);
    const nextM = getNextMilestoneAhead(this.playerS);
    const offBounds = this.jctState || this.icLocalState
      ? {
          inSaApron: false,
          inMergeLane: false,
          inIcRamp: false,
          inJctRamp: Boolean(inViaduct),
          inParkingBay: false,
          activeSa: null,
          activeIc: this.icLocalState?.milestone ?? null,
          activeJct: this.jctState?.milestone ?? null,
        }
      : getOffMainlineBounds(this.playerS, this.playerLaneOffset);

    const jctBranchRemainingM = inJctBranch
      ? Math.max(0, Math.round(getJctBranchEndS() - this.playerS))
      : inViaduct
        ? Math.max(0, Math.round((1 - this.jctState!.t) * getJctCurveLength() + JCT_BRANCH_LENGTH_M))
        : 0;
    const icLocalRemainingM = inIcLocal
      ? Math.max(0, Math.round(getIcLocalEndS() - this.playerS))
      : 0;

    const kmPost = inIcLocal
      ? Math.max(0, (this.playerS - getIcLocalStartS()) / 1000)
      : inJctBranch
        ? Math.max(0, (this.playerS - getJctBranchStartS()) / 1000)
        : ROUTE_START_KM_POST + this.playerS / 1000;
    const activeFacilityKind =
      offBounds.activeSa && (offBounds.inSaApron || offBounds.inMergeLane)
        ? (offBounds.activeSa.type as 'sa' | 'pa')
        : null;
    const regionName = inIcLocal
      ? `${this.icLocalState!.milestone.nameJa} 一般道（残り ${(icLocalRemainingM / 1000).toFixed(2)}km）`
      : inJctBranch
        ? `${this.jctState!.milestone.nameJa} 連絡道（残り ${(jctBranchRemainingM / 1000).toFixed(2)}km）`
        : inViaduct
          ? `${this.jctState!.milestone.nameJa}（${this.jctState!.milestone.branchNameJa} 高架橋）`
          : this.isParked && offBounds.activeSa
            ? `${offBounds.activeSa.nameJa} 駐車中 [P]`
            : this.inFreePlaza && offBounds.activeSa
              ? `${offBounds.activeSa.nameJa} 構内自由走行`
              : offBounds.inMergeLane && offBounds.activeSa
                ? `${offBounds.activeSa.nameJa} 加速・合流車線`
                : offBounds.inSaApron && offBounds.activeSa
                  ? `${offBounds.activeSa.nameJa} 構内`
                  : offBounds.inIcRamp && offBounds.activeIc
                    ? `${offBounds.activeIc.nameJa} 出口ランプ`
                    : offBounds.inJctRamp && offBounds.activeJct
                      ? `${offBounds.activeJct.nameJa} 分岐ランプ`
                      : nextM.distM < 220
                        ? `${nextM.milestone.nameJa} 付近`
                        : `次の ${nextM.milestone.nameJa} まで ${(nextM.distM / 1000).toFixed(1)}km`;

    const wCfg = WEATHER_CONFIG[this.activeWeather];
    const inTunnel = !inViaduct && !inIcLocal && isTunnelAt(this.playerS);

    this.onTelemetry({
      vehicleType: this.vehicleType,
      speedKmh,
      rpm: this.playerRpm,
      gear: this.playerGear,
      throttle: this.smoothThrottle,
      brake: this.smoothBrake,
      steerAngle: this.playerSteer,
      leanDeg: -THREE.MathUtils.radToDeg(this.playerRoll),
      brakeHeat: this.brakeHeat,
      gripLevel: inTunnel ? 1.0 : wCfg.roadFriction,
      slipstreamActive: phys.slipstream,
      inTunnel,
      activeWeather: this.activeWeather,
      weatherProgress: this.autoWeatherTimer / this.autoWeatherDuration,
      weatherEventKind: this.weatherEventKind,
      weatherEventLabelJa: this.weatherEventLabelJa,
      weatherEventProgress:
        this.weatherEventKind !== 'none'
          ? THREE.MathUtils.clamp(this.weatherEventTimer / Math.max(1, this.weatherEventDuration), 0, 1)
          : 0,
      distanceKm: this.distanceM / 1000,
      maxSpeedKmh: this.maxSpeedKmh,
      overtakeCount: this.overtakeCount,
      nearMissCount: this.nearMissCount,
      nearMissStreak: this.nearMissStreak,
      score: this.score,
      kilometerPost: kmPost,
      currentRegionName: regionName,
      nextMilestoneName: this.icLocalState
        ? this.icLocalState.milestone.nameJa
        : this.jctState
          ? this.jctState.milestone.nameJa
          : nextM.milestone.nameJa,
      nextMilestoneType: this.icLocalState ? 'ic' : this.jctState ? 'jct' : nextM.milestone.type,
      nextMilestoneDistM: inIcLocal
        ? icLocalRemainingM
        : inJctBranch
          ? jctBranchRemainingM
          : inViaduct
            ? Math.max(0, Math.round((1 - this.jctState!.t) * getJctCurveLength()))
            : nextM.distM,
      nextMilestoneFeature: this.icLocalState
        ? this.icLocalState.milestone.branchNameJa
        : this.jctState
          ? this.jctState.milestone.branchNameJa
          : nextM.milestone.featureJa,
      inSaApron: offBounds.inSaApron,
      inFreePlaza: this.inFreePlaza,
      activeFacilityKind,
      inMergeLane: offBounds.inMergeLane,
      inIcRamp: offBounds.inIcRamp,
      inIcLocal,
      icLocalRemainingM,
      inJctRamp: Boolean(inViaduct) || offBounds.inJctRamp,
      inJctBranch,
      jctBranchRemainingM,
      inParkingBay: offBounds.inParkingBay,
      isParked: this.isParked,
      isSpeedLimited: speedKmh >= spec.MAX_SPEED_KMH - 1.5,
      isBrakingHard: this.input.brake && Math.abs(speedKmh) > 60,
      absActive: phys.absActive,
      headlightsOn: wCfg.headlightsRequired || inTunnel || this.weatherEventKind !== 'none',
      passingFlashActive: this.input.hornOrFlash,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.clearTimeout(this.resizeFollowupTimer);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.audio.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.composerTarget?.dispose();
    this.composer?.dispose();
    this.dynamicEnvGeo.dispose();
    this.dynamicEnvMat.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function lightsOnIntensity(weather: ActiveWeather, inTunnel: boolean): number {
  if (inTunnel || WEATHER_CONFIG[weather].headlightsRequired) return 1.85;
  return 0.6;
}
