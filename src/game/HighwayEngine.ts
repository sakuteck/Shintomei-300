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
  MinimapData,
  QualityMode,
  SafetyBannerMessage,
  TelemetrySnapshot,
  TrafficArchetype,
  TrafficDensity,
  VehicleType,
  WeatherMode,
} from '../types/game';
import {
  CAR_PAINTS,
  IC_LOCAL_SIG_DISTANCES,
  IGPU_GRAPHICS_SETTINGS,
  JCT_BRANCH_LENGTH_M,
  LED_BOARD_MESSAGES,
  ROUTE_START_KM_POST,
  ROUTE_TOTAL_LENGTH_M,
  SHIN_TOMEI_ROUTE,
  STANDARD_GRAPHICS_SETTINGS,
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
  getSurfaceSlopeAt,
  getUrbanDensityAt,
  HighwayWorld,
  isTunnelAt,
  roadCenterDX,
  roadCenterX,
  sampleJctOverpassWorld,
} from './highwayWorld';
import {
  mainRoadCenterDX,
  mainRoadCenterX,
  smoothstep,
} from './world/routeGeometry';
import {
  LOCAL_STORE_SLOTS,
  STORE_INTERIOR_SPECS,
  getStoreAnchorOffset,
} from './world/localStoreLayout';
import {
  createPlayerBike,
  createPlayerCar,
  createPlayerEvCar,
  PlayerCarRig,
} from './models';
import { createProceduralTexturePack, ProceduralTexturePack, updateBikeDashCanvas } from './textures';
import { createCameraState, updateCameraRig } from './engine/cameraRig';
import {
  createDynamicEnvironmentRig,
  detectGpuProfile,
  UltraCinematicPostShader,
} from './engine/gpuAndEnvironment';
import {
  createPlayerState,
  getPlayerWorldPose,
  stepPlayerPhysicsSystem,
  syncAttractCarTransform,
  syncPlayerCarTransform,
} from './engine/playerPhysics';
import { TrafficController } from './engine/trafficSystem';
import { CameraRuntimeState, GpuProfile, PlayerRuntimeState } from './engine/types';
import { WeatherController } from './engine/weatherSystem';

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
  private audio: HighwayAudioEngine;

  // Modular Subsystems
  private weather: WeatherController;
  private traffic: TrafficController;
  private player: PlayerRuntimeState;
  private camState: CameraRuntimeState;

  // Quality, Device & Mode State
  private qualityMode: QualityMode = QualityMode.Standard;
  private graphicsSettings: GraphicsSettings = { ...STANDARD_GRAPHICS_SETTINGS };
  private deviceMode: DeviceMode = 'pc';
  private analogSteer: number | null = null;
  private running = false;
  private attractMode = true;
  private attractS = 40;
  private bikeDashTimer = 0;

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
  private fpsAccTime = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private bannerSeq = 1;

  // Zero-GC scratch vectors for god-rays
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

    this.weather = new WeatherController();
    this.traffic = new TrafficController();
    this.player = createPlayerState();
    this.camState = createCameraState();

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
    this.scene.background = this.weather.curSkyColor.clone();
    this.fog = new THREE.FogExp2(this.weather.curFogColor.getHex(), this.weather.curFogDensity);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.15, 3800);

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
      rig.root.visible = vt === this.player.vehicleType;
      this.scene.add(rig.root);
    });
    this.playerCar = this.playerRigs[this.player.vehicleType];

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
    this.traffic.initPools(this.scene, this.textures);
    this.resetTrafficPositions();
    this.syncWorldAtPosition(this.attractMode ? this.attractS : this.player.s, true);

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

  private syncWorldAtPosition(targetS: number, compileShaders = false): void {
    const isAttractActive = this.attractMode && !this.running;
    if (isAttractActive) {
      syncAttractCarTransform(
        this.player,
        this.playerCar,
        this.player.vehicleType,
        this.weather.activeWeather,
        targetS,
        120 / 3.6,
        this.brakePointLight,
        this.exhaustFlashLight,
        0,
      );
      updateCameraRig(
        this.camState,
        this.camera,
        this.player,
        this.playerCar,
        this.player.vehicleType,
        this.deviceMode,
        this.input,
        0,
        targetS,
      );
    } else {
      syncPlayerCarTransform(this.player, this.playerCar, 0, 0);
      updateCameraRig(
        this.camState,
        this.camera,
        this.player,
        this.playerCar,
        this.player.vehicleType,
        this.deviceMode,
        this.input,
        0,
      );
    }

    const baseFuji =
      this.weather.activeWeather === ActiveWeather.Clear
        ? 0.94
        : this.weather.activeWeather === ActiveWeather.Sunset
          ? 0.8
          : 0.0;
    const fujiOpacity =
      baseFuji *
      (1 - this.weather.curTunnelBlend * 0.9) *
      (1 - Math.min(0.95, this.weather.weatherEventIntensity * 0.95));

    this.world.forceRebuild();
    this.world.update(
      targetS,
      isAttractActive ? 0 : this.player.laneOffset,
      0,
      0,
      this.graphicsSettings,
      {
        rainAmount: this.weather.curRainAmount,
        lampIntensity: this.weather.curLampIntensity,
        asphaltRoughness: this.weather.curAsphaltRoughness,
        asphaltEnvIntensity: this.weather.curAsphaltEnv,
        fujiOpacity,
        fogColorHex: this.weather.curFogColor.getHex(),
        skyZenith: this.weather.curSkyZenith,
        skyHorizon: this.weather.curSkyHorizon,
        sunColor: this.weather.curSunColor,
        sunElevation: this.weather.curSunElevation,
        starIntensity: this.weather.curStarIntensity,
        tunnelBlend: this.weather.curTunnelBlend,
      },
      LED_BOARD_MESSAGES,
      {
        carYaw: -Math.atan2(roadCenterDX(targetS), 1),
        carPitch: Math.atan(getSurfaceSlopeAt(targetS, 0)),
        crosswindNorm: 0,
        lightningFlash: 0,
      },
    );
    if (compileShaders && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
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

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.48, 1.12);
    this.bloomPass.enabled = false;
    this.composer.addPass(this.bloomPass);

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

  private resetTrafficPositions = (baseS = this.player.s, minAheadM = 85): void => {
    this.traffic.resetPositions(
      baseS,
      minAheadM,
      Boolean(this.player.icLocalState),
      Boolean(this.player.jctState),
    );
  };

  // Public Control API
  public setRunning(running: boolean): void {
    this.running = running;
    if (running) {
      if (this.attractMode) {
        this.attractMode = false;
        this.camState.initialized = false;
        this.resetTrafficPositions(this.player.s);
        this.syncWorldAtPosition(this.player.s, false);
      }
      this.audio.init();
    }
  }

  public setAttractMode(enabled: boolean): void {
    if (this.attractMode === enabled) return;
    this.attractMode = enabled;
    this.camState.initialized = false;
    if (enabled) {
      this.attractS = 40;
      this.resetTrafficPositions(this.attractS);
      this.syncWorldAtPosition(this.attractS, false);
    } else {
      this.resetTrafficPositions(this.player.s);
      this.syncWorldAtPosition(this.player.s, false);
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
            this.gpuProfile.gpuTier === 'discrete' ? 2048 : 1024,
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
    if (
      !this.headSpotLeft ||
      !this.headSpotRight ||
      !this.spotTargetLeft ||
      !this.spotTargetRight ||
      !this.brakePointLight
    ) {
      return;
    }
    const isBike = this.player.vehicleType === 'bike';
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
      this.exhaustFlashLight.position.set(
        isBike ? 0.2 : 0.5,
        isBike ? 0.45 : 0.32,
        isBike ? 1.05 : 2.55,
      );
      this.playerCar.bodyPivot.add(this.exhaustFlashLight);
    }
  }

  public setVehicleType(type: VehicleType): void {
    if (this.player.vehicleType === type) return;
    this.playerCar.root.visible = false;
    this.player.vehicleType = type;
    this.playerCar = this.playerRigs[type];
    this.playerCar.root.visible = true;
    this.attachLightsToActiveRig();
    this.setCarPaint(this.player.currentPaint);
    const spec = VEHICLE_SPECS[type];
    if (spec.IS_DIRECT_DRIVE && this.player.gear > 1) {
      this.player.gear = 1;
    } else if (!spec.IS_DIRECT_DRIVE && this.player.gear > spec.GEAR_RATIOS.length) {
      this.player.gear = spec.GEAR_RATIOS.length;
    }
    this.camState.initialized = false;
  }

  public resetRun(): void {
    this.world.setJctBranch(null);
    const vt = this.player.vehicleType;
    const paint = this.player.currentPaint;
    this.player = createPlayerState();
    this.player.vehicleType = vt;
    this.player.currentPaint = paint;
    this.player.gear = VEHICLE_SPECS[vt].IS_DIRECT_DRIVE ? 1 : 4;
    this.weather.resetEvents();
    this.bikeDashTimer = 0;
    this.attractS = 40;
    this.camState.initialized = false;
    this.resetTrafficPositions(this.attractMode ? this.attractS : this.player.s);
    this.syncWorldAtPosition(this.attractMode ? this.attractS : this.player.s, false);
    this.pushSafetyBanner({
      title: '【走行スタート】海老名南JCT(KP0.0) 〜 豊田東JCT(KP253.2)',
      body: '全33施設を実距離で再現！GTカー・EV・バイクそれぞれの加速特性とSA/PA構内自由走行・5km JCT連絡道・IC一般道1km走行を楽しめます。',
      tone: 'info',
    });
  }

  public exitJctBranchToMainline(): void {
    if (this.player.icLocalState) {
      this.world.setIcLocalBranch(null);
      this.player.s = this.player.icLocalState.worldS + 275;
      this.player.icLocalState = null;
    } else if (this.player.jctState) {
      this.world.setJctBranch(null);
      this.player.s = this.player.jctState.worldS + 135;
      this.player.jctState = null;
    } else {
      return;
    }
    this.player.laneOffset = -3.75;
    this.player.latVel = 0;
    this.player.relYaw = 0;
    this.player.shiftCutTimer = 0;
    this.player.impactPitchVel = 0;
    this.player.impactRollVel = 0;
    this.player.impactYawKick = 0;
    this.player.impactGripPenalty = 0;
    this.player.impactShock = 0;
    this.player.camImpactZ = 0;
    this.player.camImpactRoll = 0;
    this.player.hitStopTimer = 0;
    this.player.scrapeAmount = 0;
    this.player.inFreePlaza = false;
    this.player.plazaHeading = 0;
    this.player.inStoreInterior = false;
    this.player.activeStoreNameJa = '';
    this.player.speedMs = Math.max(25, Math.min(this.player.speedMs, 140 / 3.6));
    this.player.gear = VEHICLE_SPECS[this.player.vehicleType].IS_DIRECT_DRIVE ? 1 : 4;
    this.camState.initialized = false;
    this.resetTrafficPositions();
    this.pushSafetyBanner({
      title: '【E1A 本線復帰】新東名本線に戻りました',
      body: '引き続き300km/h特例区間と実在SA/PA・IC・JCTのドライブをお楽しみください！',
      tone: 'info',
    });
  }

  public resumeAfterIcClear(): void {
    if (this.player.icLocalState) {
      this.world.setIcLocalBranch(null);
      this.player.s = this.player.icLocalState.worldS + 275;
      this.player.icLocalState = null;
    } else if (this.player.jctState) {
      this.world.setJctBranch(null);
      this.player.s = this.player.jctState.worldS + 135;
      this.player.jctState = null;
    } else {
      this.world.setJctBranch(null);
      this.player.s += 95;
    }
    this.player.laneOffset = -3.75;
    this.player.latVel = 0;
    this.player.relYaw = 0;
    this.player.shiftCutTimer = 0;
    this.player.impactPitchVel = 0;
    this.player.impactRollVel = 0;
    this.player.impactYawKick = 0;
    this.player.impactGripPenalty = 0;
    this.player.impactShock = 0;
    this.player.camImpactZ = 0;
    this.player.camImpactRoll = 0;
    this.player.hitStopTimer = 0;
    this.player.scrapeAmount = 0;
    this.player.inFreePlaza = false;
    this.player.plazaHeading = 0;
    this.player.inStoreInterior = false;
    this.player.activeStoreNameJa = '';
    this.player.speedMs = 120 / 3.6;
    this.player.gear = VEHICLE_SPECS[this.player.vehicleType].IS_DIRECT_DRIVE ? 1 : 4;
    this.player.isReversing = false;
    this.player.reverseHoldTimer = 0;
    this.player.isParked = false;
    this.camState.initialized = false;
    this.resetTrafficPositions();
    this.running = true;
    this.pushSafetyBanner({
      title: '【本線復帰】新東名ダウンバウンド走行を再開しました',
      body: '次のNEOPASA・IC・JCT案内は上部のナビ表示でも確認できます！',
      tone: 'info',
    });
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weather.setWeatherMode(mode);
    this.envRebuildTimer = 999;
  }

  public setLiveWeatherTarget(weather: ActiveWeather): void {
    if (this.weather.setLiveWeatherTarget(weather)) {
      this.envRebuildTimer = 999;
    }
  }

  public setSuddenWeatherEventsEnabled(enabled: boolean): void {
    this.weather.setSuddenWeatherEventsEnabled(enabled);
  }

  public setCameraMode(mode: CameraMode): void {
    this.camState.mode = mode;
    this.camState.initialized = false;
  }

  public setTrafficDensity(density: TrafficDensity): void {
    this.traffic.density = density;
    this.resetTrafficPositions(this.attractMode && !this.running ? this.attractS : this.player.s);
  }

  public setCarPaint(paint: CarPaintId): void {
    this.player.currentPaint = paint;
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

  public getMinimapData(out: MinimapData): void {
    const isAttract = this.attractMode && !this.running;
    const inViaduct = !isAttract && this.player.jctState?.phase === 'viaduct';
    const inJctBranch = !isAttract && this.player.jctState?.phase === 'highway';
    const inIcLocal = !isAttract && Boolean(this.player.icLocalState);

    out.activeMode = inIcLocal
      ? 'ic_local'
      : inViaduct
        ? 'jct_viaduct'
        : inJctBranch
          ? 'jct_branch'
          : 'highway';
    out.activeWeather = this.weather.activeWeather;
    out.viewRangeM = inIcLocal ? 450 : 1650;
    out.speedKmh = isAttract ? 120 : Math.abs(this.player.speedMs) * 3.6;

    const refS = isAttract
      ? this.attractS
      : this.player.icLocalState?.crossDir && this.player.icLocalState.turnedSigS !== null
        ? this.player.icLocalState.turnedSigS
        : this.player.s;

    let poseX = 0;
    let poseZ = 0;
    let poseYaw = 0;
    if (isAttract) {
      poseX = roadCenterX(refS);
      poseZ = -refS;
      poseYaw = -Math.atan2(roadCenterDX(refS), 1);
    } else {
      const pose = getPlayerWorldPose(this.player);
      poseX = pose.x;
      poseZ = pose.z;
      poseYaw = pose.yaw;
    }

    const fwdX = -Math.sin(poseYaw);
    const fwdZ = -Math.cos(poseYaw);
    const rightX = Math.cos(poseYaw);
    const rightZ = -Math.sin(poseYaw);

    out.kilometerPost = inIcLocal
      ? Math.max(0, (refS - getIcLocalStartS()) / 1000)
      : inJctBranch
        ? Math.max(0, (refS - getJctBranchStartS()) / 1000)
        : ROUTE_START_KM_POST + refS / 1000;

    // 1. Wide-range road centerline + corridor scenery samples in player-heading coordinates
    let rpCount = 0;
    let altCount = 0;
    const maxRp = out.roadPoints.length;
    const maxAlt = out.altRoadPoints.length;

    if (inViaduct && this.player.jctState) {
      const worldS = this.player.jctState.worldS;
      const viaductUrban = getUrbanDensityAt(worldS);
      for (let i = 0; i < 18 && rpCount < maxRp; i++) {
        const t = i / 17;
        const p = sampleJctOverpassWorld(worldS, t, 0);
        const vx = p.x - poseX;
        const vz = p.z - poseZ;
        const rp = out.roadPoints[rpCount++];
        rp.dx = vx * rightX + vz * rightZ;
        rp.dz = vx * fwdX + vz * fwdZ;
        const rX = -p.fwdZ;
        const rZ = p.fwdX;
        const rLen = Math.hypot(rX, rZ) || 1;
        rp.rx = (rX / rLen) * rightX + (rZ / rLen) * rightZ;
        rp.rz = (rX / rLen) * fwdX + (rZ / rLen) * fwdZ;
        rp.s = worldS + t * 630;
        rp.urban = viaductUrban;
        rp.inTunnel = false;
        rp.suruga = 0;
        rp.leftHill = 7.5 * (1 - viaductUrban * 0.85);
        rp.rightHill = 7.5 * (1 - viaductUrban * 0.85);
        rp.outerX = -8.4;
      }

      const endP = sampleJctOverpassWorld(worldS, 1, 0);
      const endLenXZ = Math.hypot(endP.fwdX, endP.fwdZ) || 1;
      const eFwdX = endP.fwdX / endLenXZ;
      const eFwdZ = endP.fwdZ / endLenXZ;
      const eRX = -eFwdZ;
      const eRZ = eFwdX;
      for (let u = 60; u <= 1440 && rpCount < maxRp; u += 60) {
        const px = endP.x + eFwdX * u;
        const pz = endP.z + eFwdZ * u;
        const vx = px - poseX;
        const vz = pz - poseZ;
        const rp = out.roadPoints[rpCount++];
        rp.dx = vx * rightX + vz * rightZ;
        rp.dz = vx * fwdX + vz * fwdZ;
        rp.rx = eRX * rightX + eRZ * rightZ;
        rp.rz = eRX * fwdX + eRZ * fwdZ;
        rp.s = worldS + 630 + u;
        rp.urban = viaductUrban * Math.max(0, 1 - u / 700);
        rp.inTunnel = false;
        rp.suruga = 0;
        rp.leftHill = 8.5 * (1 - rp.urban * 0.85);
        rp.rightHill = 8.5 * (1 - rp.urban * 0.85);
        rp.outerX = -8.4;
      }

      // Underlying main Shin-Tomei highway passing below the JCT viaduct
      for (let ms = worldS - 540; ms <= worldS + 1620 && altCount < maxAlt; ms += 60) {
        const vx = mainRoadCenterX(ms) - poseX;
        const vz = -ms - poseZ;
        const ap = out.altRoadPoints[altCount++];
        ap.dx = vx * rightX + vz * rightZ;
        ap.dz = vx * fwdX + vz * fwdZ;
      }
    } else {
      const localS0 = inIcLocal ? getIcLocalStartS() : 0;
      const localEndS = inIcLocal ? getIcLocalEndS() : 0;
      const branchS0 = inJctBranch ? getJctBranchStartS() : 0;
      const behindM = inIcLocal ? 180 : 600;
      const aheadM = inIcLocal ? 580 : 1980;
      const stepM = inIcLocal ? 20 : 45;
      const startSample = Math.floor((refS - behindM) / stepM) * stepM;
      const endSample = refS + aheadM;

      for (let s = startSample; s <= endSample && rpCount < maxRp; s += stepM) {
        const clampedS = inIcLocal
          ? Math.max(localS0 - 15, Math.min(localEndS + 30, s))
          : inJctBranch
            ? Math.max(branchS0 - 10, s)
            : s;
        const cx = roadCenterX(clampedS);
        const dxRoad = roadCenterDX(clampedS);
        const lenXZ = Math.hypot(dxRoad, 1);
        const rRoadX = 1 / lenXZ;
        const rRoadZ = dxRoad / lenXZ;
        const vx = cx - poseX;
        const vz = -clampedS - poseZ;

        const rp = out.roadPoints[rpCount++];
        rp.dx = vx * rightX + vz * rightZ;
        rp.dz = vx * fwdX + vz * fwdZ;
        rp.rx = rRoadX * rightX + rRoadZ * rightZ;
        rp.rz = rRoadX * fwdX + rRoadZ * fwdZ;
        rp.s = inIcLocal ? clampedS - localS0 : clampedS;
        rp.urban = inIcLocal ? 0.55 : getUrbanDensityAt(clampedS);
        rp.inTunnel = !inIcLocal && isTunnelAt(clampedS);

        if (!inIcLocal && !inJctBranch) {
          const dsSuruga = Math.abs(clampedS - 72000);
          rp.suruga = dsSuruga < 620 ? 1 - smoothstep(320, 620, dsSuruga) : 0;
          const prof = getFacilityProfileAt(clampedS);
          rp.outerX = prof.hasRamp && !prof.rampCollapsed ? prof.outerX : -8.4;
        } else {
          rp.suruga = 0;
          rp.outerX = inIcLocal ? -7.8 : -8.4;
        }

        if (inIcLocal) {
          rp.leftHill = 2.0 + Math.sin(clampedS * 0.011);
          rp.rightHill = 2.0 + Math.cos(clampedS * 0.01);
        } else {
          const tunW = rp.inTunnel
            ? 1.0
            : isTunnelAt(clampedS + 28) || isTunnelAt(clampedS - 28)
              ? 0.55
              : 0;
          rp.leftHill =
            (8.5 + 6.5 * Math.sin(clampedS * 0.011) + tunW * 16.0) *
            (1 - rp.urban * 0.85) *
            (1 - rp.suruga);
          rp.rightHill =
            (8.0 + 5.5 * Math.cos(clampedS * 0.009) + tunW * 16.0) *
            (1 - rp.urban * 0.85);
        }
      }
    }
    out.roadPointCount = rpCount;
    out.altRoadPointCount = altCount;

    // 2. IC Local cross-streets & roadside enterable stores (widened 450m+ coverage)
    let sigCount = 0;
    let storeCount = 0;
    if (inIcLocal) {
      const localS0 = getIcLocalStartS();
      for (let i = 0; i < IC_LOCAL_SIG_DISTANCES.length && sigCount < out.signals.length; i++) {
        const sigS = localS0 + IC_LOCAL_SIG_DISTANCES[i];
        const vx = roadCenterX(sigS) - poseX;
        const vz = -sigS - poseZ;
        const sigYaw = -Math.atan2(roadCenterDX(sigS), 1);
        out.signals[sigCount].dx = vx * rightX + vz * rightZ;
        out.signals[sigCount].dz = vx * fwdX + vz * fwdZ;
        out.signals[sigCount].yawRel = sigYaw - poseYaw;
        sigCount++;
      }

      for (let i = 0; i < LOCAL_STORE_SLOTS.length && storeCount < out.stores.length; i++) {
        const slot = LOCAL_STORE_SLOTS[i];
        const sCenter = localS0 + slot.uCenter;
        if (Math.abs(sCenter - refS) > 620) continue;
        const dxRoad = roadCenterDX(sCenter);
        const lenXZ = Math.hypot(dxRoad, 1);
        const rRoadX = 1 / lenXZ;
        const rRoadZ = dxRoad / lenXZ;
        const sYaw = -Math.atan2(dxRoad, 1);
        const anchorOff = getStoreAnchorOffset(slot.side);
        const specStore = STORE_INTERIOR_SPECS[slot.type];
        const midLocX = (specStore.backWallX + specStore.lotFrontX) * 0.5;
        const latOff = anchorOff - slot.side * midLocX;
        const wx = roadCenterX(sCenter) + rRoadX * latOff;
        const wz = -sCenter + rRoadZ * latOff;
        const vx = wx - poseX;
        const vz = wz - poseZ;
        out.stores[storeCount].dx = vx * rightX + vz * rightZ;
        out.stores[storeCount].dz = vx * fwdX + vz * fwdZ;
        out.stores[storeCount].yawRel = sYaw - poseYaw;
        out.stores[storeCount].halfW = (specStore.lotFrontX - specStore.backWallX) * 0.5;
        out.stores[storeCount].halfL = specStore.lotHalfZ;
        out.stores[storeCount].type = slot.type;
        storeCount++;
      }
    }
    out.signalCount = sigCount;
    out.storeCount = storeCount;

    // 3. Active surrounding traffic blips (wide radar)
    const maxRangeSq = (inIcLocal ? 480 : 1750) ** 2;
    let tCount = 0;
    const maxBlips = out.trafficBlips.length;
    const pushPool = (pool: typeof this.traffic.sameDirPool, isOncoming: boolean) => {
      for (let i = 0; i < pool.length && tCount < maxBlips; i++) {
        const tv = pool[i];
        if (!tv.active) continue;
        const vx = tv.rig.root.position.x - poseX;
        const vz = tv.rig.root.position.z - poseZ;
        if (vx * vx + vz * vz > maxRangeSq) continue;
        out.trafficBlips[tCount].dx = vx * rightX + vz * rightZ;
        out.trafficBlips[tCount].dz = vx * fwdX + vz * fwdZ;
        out.trafficBlips[tCount].kind =
          tv.archetype === TrafficArchetype.PatrolCar
            ? 'patrol'
            : isOncoming
              ? 'oncoming'
              : 'same';
        tCount++;
      }
    };
    pushPool(this.traffic.sameDirPool, false);
    pushPool(this.traffic.oncomingPool, true);
    out.trafficCount = tCount;

    // 4. Multiple upcoming facility markers inside wide radar + next milestone footer
    let mmCount = 0;
    const maxMm = out.milestoneMarkers.length;
    const trimName = (raw: string): string =>
      raw.replace(/／SIC/g, '').replace(/（仮称）/g, '').replace(/スマートIC/g, 'SIC');

    if (inIcLocal) {
      const endS = getIcLocalEndS();
      const vx = roadCenterX(endS) - poseX;
      const vz = -endS - poseZ;
      const dx = vx * rightX + vz * rightZ;
      const dz = vx * fwdX + vz * fwdZ;
      const distM = Math.max(0, Math.round(endS - refS));
      out.milestoneLabel = this.player.icLocalState!.milestone.nameJa;
      out.milestoneDistM = distM;
      out.milestoneType = 'ic';
      out.milestoneDx = dx;
      out.milestoneDz = dz;
      out.milestoneActive = true;
      if (distM <= 580 && mmCount < maxMm) {
        const mk = out.milestoneMarkers[mmCount++];
        mk.dx = dx;
        mk.dz = dz;
        mk.type = 'ic';
        mk.shortName = '終点';
        mk.distM = distM;
      }
    } else if (inJctBranch || inViaduct) {
      const endS = getJctBranchEndS();
      out.milestoneLabel = this.player.jctState!.milestone.nameJa;
      out.milestoneDistM = inJctBranch
        ? Math.max(0, Math.round(endS - refS))
        : Math.max(0, Math.round((1 - this.player.jctState!.t) * getJctCurveLength() + JCT_BRANCH_LENGTH_M));
      out.milestoneType = 'jct';
      out.milestoneDx = 0;
      out.milestoneDz = out.milestoneDistM;
      out.milestoneActive = inJctBranch && out.milestoneDistM <= 1850;
      if (out.milestoneActive && mmCount < maxMm) {
        const vx = roadCenterX(endS) - poseX;
        const vz = -endS - poseZ;
        const mk = out.milestoneMarkers[mmCount++];
        mk.dx = vx * rightX + vz * rightZ;
        mk.dz = vx * fwdX + vz * fwdZ;
        mk.type = 'jct';
        mk.shortName = trimName(out.milestoneLabel);
        mk.distM = out.milestoneDistM;
      }
    } else {
      const nextM = getNextMilestoneAhead(refS);
      out.milestoneLabel = nextM.milestone.nameJa;
      out.milestoneDistM = Math.max(0, Math.round(nextM.distM));
      out.milestoneType = nextM.milestone.type;
      const msNext = nextM.milestone.sPos;
      const vxN = roadCenterX(msNext) - poseX;
      const vzN = -msNext - poseZ;
      out.milestoneDx = vxN * rightX + vzN * rightZ;
      out.milestoneDz = vxN * fwdX + vzN * fwdZ;
      out.milestoneActive = nextM.distM <= 1850;

      for (let i = 0; i < SHIN_TOMEI_ROUTE.length && mmCount < maxMm; i++) {
        const m = SHIN_TOMEI_ROUTE[i];
        const ds = m.sPos - refS;
        if (ds < -450 || ds > 2050) continue;
        const vx = roadCenterX(m.sPos) - poseX;
        const vz = -m.sPos - poseZ;
        const mk = out.milestoneMarkers[mmCount++];
        mk.dx = vx * rightX + vz * rightZ;
        mk.dz = vx * fwdX + vz * fwdZ;
        mk.type = m.type;
        mk.shortName = trimName(m.nameJa);
        mk.distM = Math.round(ds);
      }
    }
    out.milestoneMarkersCount = mmCount;

    // 5. Mt. Fuji horizon landmark (visible during Clear / Sunset outside tunnels & IC local)
    const canSeeFuji =
      !inIcLocal &&
      (this.weather.activeWeather === ActiveWeather.Clear ||
        this.weather.activeWeather === ActiveWeather.Sunset) &&
      (isAttract || !isTunnelAt(refS));
    if (canSeeFuji) {
      const fujiWorldX = roadCenterX(refS) - 240;
      const fujiWorldZ = -(refS + 1850);
      const vxF = fujiWorldX - poseX;
      const vzF = fujiWorldZ - poseZ;
      out.fujiActive = true;
      out.fujiDx = vxF * rightX + vzF * rightZ;
      out.fujiDz = vxF * fwdX + vzF * fwdZ;
    } else {
      out.fujiActive = false;
      out.fujiDx = 0;
      out.fujiDz = 0;
    }
  }

  private pushSafetyBanner = (msg: Omit<SafetyBannerMessage, 'id'>): void => {
    this.onSafetyBanner({
      id: this.bannerSeq++,
      ...msg,
    });
  };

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
    if (rawDt > 0.001 && rawDt < 0.5) {
      this.fpsAccTime += rawDt;
      this.fpsFrames++;
      if (this.fpsAccTime >= 0.35) {
        const instantFps = this.fpsFrames / this.fpsAccTime;
        this.currentFps = THREE.MathUtils.lerp(this.currentFps, instantFps, 0.72);
        this.fpsAccTime = 0;
        this.fpsFrames = 0;
      }
    }
    const frameDt = Math.min(0.16, Math.max(0.001, rawDt));

    const getActiveWorldCenterS = () =>
      this.player.jctState?.phase === 'viaduct'
        ? this.player.jctState.worldS + THREE.MathUtils.clamp(this.player.jctState.t, 0, 1) * 630
        : this.player.icLocalState?.crossDir && this.player.icLocalState.turnedSigS !== null
          ? this.player.icLocalState.turnedSigS
          : this.player.s;

    let worldCenterS = getActiveWorldCenterS();
    let worldSpeedMs = this.player.speedMs;

    const runWeatherStep = (dt: number, advanceAutoTimer: boolean, refS: number) => {
      this.weather.step({
        dt,
        advanceAutoTimer,
        refS,
        running: this.running,
        isParked: this.player.isParked,
        inFreePlaza: this.player.inFreePlaza,
        attractMode: this.attractMode,
        attractS: this.attractS,
        playerS: this.player.s,
        playerLaneOffset: this.player.laneOffset,
        isSoftwareGl: this.isSoftwareGl,
        graphicsSettings: this.graphicsSettings,
        hornOrFlash: this.input.hornOrFlash,
        playerCar: this.playerCar,
        scene: this.scene,
        fog: this.fog,
        sunLight: this.sunLight,
        rimLight: this.rimLight,
        hemiLight: this.hemiLight,
        headSpotLeft: this.headSpotLeft,
        headSpotRight: this.headSpotRight,
        renderer: this.renderer,
        audio: this.audio,
        pushSafetyBanner: this.pushSafetyBanner,
      });
    };

    if (this.running) {
      if (this.player.impactShock > 0) {
        this.player.impactShock = Math.max(0, this.player.impactShock - frameDt * 3.1);
      }
      if (this.player.impactGripPenalty > 0) {
        this.player.impactGripPenalty = Math.max(0, this.player.impactGripPenalty - frameDt * 1.15);
      }
      if (this.player.crashBannerCooldown > 0) {
        this.player.crashBannerCooldown = Math.max(0, this.player.crashBannerCooldown - frameDt);
      }
      if (this.player.scrapeSparkTimer > 0) {
        this.player.scrapeSparkTimer = Math.max(0, this.player.scrapeSparkTimer - frameDt);
      }
      this.player.camImpactZ = THREE.MathUtils.damp(this.player.camImpactZ, 0, 12, frameDt);
      this.player.camImpactRoll = THREE.MathUtils.damp(this.player.camImpactRoll, 0, 11, frameDt);

      runWeatherStep(frameDt, true, this.player.s);
      if (this.player.hitStopTimer > 0) {
        this.player.hitStopTimer = Math.max(0, this.player.hitStopTimer - frameDt);
      } else {
        this.player.scrapeAmount = 0;
        const subSteps = Math.min(4, Math.max(1, Math.ceil(frameDt / 0.025)));
        const subDt = frameDt / subSteps;
        let physInfo = { slipstream: false, tireSlip: 0, absActive: false };
        for (let step = 0; step < subSteps; step++) {
          if (!this.running) break;
          physInfo = stepPlayerPhysicsSystem({
            dt: subDt,
            player: this.player,
            playerCar: this.playerCar,
            input: this.input,
            analogSteer: this.analogSteer,
            activeWeather: this.weather.activeWeather,
            curRainAmount: this.weather.curRainAmount,
            crosswindForce: this.weather.crosswindForce,
            graphicsSettings: this.graphicsSettings,
            isSoftwareGl: this.isSoftwareGl,
            sameDirPool: this.traffic.sameDirPool,
            world: this.world,
            audio: this.audio,
            brakePointLight: this.brakePointLight,
            exhaustFlashLight: this.exhaustFlashLight,
            pushSafetyBanner: this.pushSafetyBanner,
            onResetTraffic: this.resetTrafficPositions,
            onStopRunning: () => {
              this.running = false;
            },
            onIcExitClear: this.onIcExitClear,
          });
        }
        if (this.running) {
          this.traffic.step({
            dt: frameDt,
            refS: this.player.s,
            enablePlayerInteraction: true,
            activeWeather: this.weather.activeWeather,
            shadowsEnabled: this.graphicsSettings.shadows && !this.isSoftwareGl,
            player: this.player,
            world: this.world,
            audio: this.audio,
            pushSafetyBanner: this.pushSafetyBanner,
          });
        }
        if (this.player.vehicleType === 'bike') {
          this.bikeDashTimer += frameDt;
          if (this.bikeDashTimer >= 0.032) {
            this.bikeDashTimer = 0;
            const bikeInTunnel =
              !this.player.jctState && !this.player.icLocalState && isTunnelAt(this.player.s);
            updateBikeDashCanvas(
              this.textures.bikeDashCanvas,
              this.textures.bikeDashTexture,
              {
                speedKmh: Math.abs(this.player.speedMs) * 3.6,
                rpm: this.player.rpm,
                gear: this.player.isParked ? 0 : this.player.gear,
                leanDeg: -THREE.MathUtils.radToDeg(this.player.roll),
                throttle: this.player.smoothThrottle,
                brake: this.player.smoothBrake,
                weatherWarning:
                  this.weather.weatherEventLabelJa || (bikeInTunnel ? 'TUNNEL' : undefined),
              },
            );
          }
        }
        this.emitTelemetry(frameDt, physInfo);
      }
      updateCameraRig(
        this.camState,
        this.camera,
        this.player,
        this.playerCar,
        this.player.vehicleType,
        this.deviceMode,
        this.input,
        frameDt,
      );
      worldCenterS = getActiveWorldCenterS();
      worldSpeedMs = this.player.speedMs;
    } else if (this.attractMode) {
      const attractSpeedMs = 120 / 3.6;
      this.attractS += attractSpeedMs * frameDt;
      if (this.attractS > ROUTE_TOTAL_LENGTH_M - 450) {
        this.attractS = 40;
        this.resetTrafficPositions(this.attractS);
      }
      runWeatherStep(frameDt, true, this.attractS);
      syncAttractCarTransform(
        this.player,
        this.playerCar,
        this.player.vehicleType,
        this.weather.activeWeather,
        this.attractS,
        attractSpeedMs,
        this.brakePointLight,
        this.exhaustFlashLight,
        frameDt,
      );
      this.traffic.step({
        dt: frameDt,
        refS: this.attractS,
        enablePlayerInteraction: false,
        activeWeather: this.weather.activeWeather,
        shadowsEnabled: this.graphicsSettings.shadows && !this.isSoftwareGl,
        player: this.player,
        world: this.world,
        audio: this.audio,
        pushSafetyBanner: this.pushSafetyBanner,
      });
      updateCameraRig(
        this.camState,
        this.camera,
        this.player,
        this.playerCar,
        this.player.vehicleType,
        this.deviceMode,
        this.input,
        frameDt,
        this.attractS,
      );
      this.audio.update({
        active: false,
        vehicleType: this.player.vehicleType,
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
      runWeatherStep(frameDt, false, this.player.s);
      syncPlayerCarTransform(this.player, this.playerCar, 0, 0);
      updateCameraRig(
        this.camState,
        this.camera,
        this.player,
        this.playerCar,
        this.player.vehicleType,
        this.deviceMode,
        this.input,
        frameDt,
      );
      this.audio.update({
        active: false,
        vehicleType: this.player.vehicleType,
        speedKmh: 0,
        rpm: 1000,
        throttle: 0,
        rainAmount: 0,
        tireSlip: 0,
        inTunnel: false,
        windGust: 0,
      });
      this.emitTelemetry(frameDt, { slipstream: false, tireSlip: 0, absActive: false });
      worldCenterS = getActiveWorldCenterS();
      worldSpeedMs = 0;
    }

    const baseFuji =
      this.weather.activeWeather === ActiveWeather.Clear
        ? 0.94
        : this.weather.activeWeather === ActiveWeather.Sunset
          ? 0.8
          : 0.0;
    const fujiOpacity =
      baseFuji *
      (1 - this.weather.curTunnelBlend * 0.9) *
      (1 - Math.min(0.95, this.weather.weatherEventIntensity * 0.95));

    const isAttractActive = this.attractMode && !this.running;
    const activePose = isAttractActive ? null : getPlayerWorldPose(this.player);
    const worldCarYaw = activePose
      ? activePose.yaw
      : -Math.atan2(roadCenterDX(worldCenterS), 1);
    const worldCarPitch = activePose
      ? activePose.pitch
      : Math.atan(getSurfaceSlopeAt(worldCenterS, 0));
    const worldPlayerLaneOff = isAttractActive
      ? 0
      : this.player.icLocalState && this.player.icLocalState.crossDir !== 0
        ? this.player.icLocalState.crossOffsetM
        : this.player.laneOffset;

    const fx = this.graphicsSettings;
    this.world.update(
      worldCenterS,
      worldPlayerLaneOff,
      worldSpeedMs,
      !this.running && !this.attractMode ? 0 : frameDt,
      fx,
      {
        rainAmount: this.weather.curRainAmount,
        lampIntensity: this.weather.curLampIntensity,
        asphaltRoughness: this.weather.curAsphaltRoughness,
        asphaltEnvIntensity: this.weather.curAsphaltEnv,
        fujiOpacity,
        fogColorHex: this.weather.curFogColor.getHex(),
        skyZenith: this.weather.curSkyZenith,
        skyHorizon: this.weather.curSkyHorizon,
        sunColor: this.weather.curSunColor,
        sunElevation: this.weather.curSunElevation,
        starIntensity: this.weather.curStarIntensity,
        tunnelBlend: this.weather.curTunnelBlend,
      },
      LED_BOARD_MESSAGES,
      {
        carYaw: worldCarYaw,
        carPitch: worldCarPitch,
        crosswindNorm: this.running
          ? THREE.MathUtils.clamp(this.weather.crosswindForce / 4.2, -1, 1)
          : 0,
        lightningFlash: this.weather.lightningFlash,
      },
    );

    if (fx.dynamicReflections && !this.isSoftwareGl) {
      this.envRebuildTimer += frameDt;
      const baseInterval = this.gpuProfile.gpuTier === 'discrete' ? 0.16 : 0.36;
      const rebuildInterval = this.currentFps < 28 ? baseInterval * 2.0 : baseInterval;
      if (this.envRebuildTimer >= rebuildInterval) {
        this.envRebuildTimer = 0;
        this.dynamicEnvMat.uniforms.uZenithColor.value.copy(this.weather.curSkyZenith);
        this.dynamicEnvMat.uniforms.uHorizonColor.value.copy(this.weather.curSkyHorizon);
        this.dynamicEnvMat.uniforms.uSunColor.value.copy(this.weather.curSunColor);
        this.dynamicEnvMat.uniforms.uSunDir.value
          .set(0.22, this.weather.curSunElevation, -0.88)
          .normalize();
        this.dynamicEnvMat.uniforms.uLampIntensity.value = this.weather.curLampIntensity;
        this.dynamicEnvMat.uniforms.uTunnelBlend.value = this.weather.curTunnelBlend;
        this.dynamicEnvMat.uniforms.uRainAmount.value = this.weather.curRainAmount;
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
        const ultraBloom = Math.max(0.14, this.weather.curBloomStrength * 1.15);
        this.bloomPass.enabled = fx.bloom && ultraBloom > 0.02;
        this.bloomPass.strength = ultraBloom;
      }
      if (this.speedFxPass) {
        const speedKmh = Math.abs(this.player.speedMs) * 3.6;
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
        this.speedFxPass.uniforms.uRainAmount.value = this.weather.curRainAmount;
        this.speedFxPass.uniforms.uTunnelBlend.value = this.weather.curTunnelBlend;
        this.speedFxPass.uniforms.uAspect.value = this.camera.aspect || 16 / 9;
        this.speedFxPass.uniforms.uImpactShock.value = this.player.impactShock;

        if (fx.godRays) {
          this._sunDirVec.set(0.22, this.weather.curSunElevation, -0.88).normalize();
          this._sunWorldPos.copy(this._sunDirVec).multiplyScalar(600).add(this.camera.position);
          this._sunWorldPos.project(this.camera);
          const sunSx = this._sunWorldPos.x * 0.5 + 0.5;
          const sunSy = this._sunWorldPos.y * 0.5 + 0.5;
          const sunInFront = this._sunWorldPos.z < 1.0 ? 1.0 : 0.0;
          const edgeFade = Math.max(0, 1 - Math.hypot(sunSx - 0.5, sunSy - 0.5) * 0.78);
          const weatherShaft =
            (1 - this.weather.curTunnelBlend) *
            (1 - this.weather.curRainAmount * 0.85) *
            (1 - this.weather.curStarIntensity * 0.95) *
            THREE.MathUtils.clamp(this.weather.curSunElevation * 4.5, 0.15, 1.0);
          const sunsetBoost = this.weather.activeWeather === ActiveWeather.Sunset ? 1.35 : 0.62;
          this.speedFxPass.uniforms.uSunScreenPos.value.set(sunSx, sunSy);
          this.speedFxPass.uniforms.uSunShaftStrength.value =
            sunInFront * edgeFade * weatherShaft * sunsetBoost;
          this.speedFxPass.uniforms.uSunShaftColor.value.copy(this.weather.curSunColor);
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

  private emitTelemetry(
    dt: number,
    phys: { slipstream: boolean; tireSlip: number; absActive: boolean },
  ): void {
    this.telemetryEmitAcc += dt;
    if (this.telemetryEmitAcc < 0.045) return;
    this.telemetryEmitAcc = 0;

    const spec = VEHICLE_SPECS[this.player.vehicleType];
    const speedKmh = this.player.speedMs * 3.6;
    const inViaduct = this.player.jctState?.phase === 'viaduct';
    const inJctBranch = this.player.jctState?.phase === 'highway';
    const inIcLocal = Boolean(this.player.icLocalState);
    const nextM = getNextMilestoneAhead(this.player.s);
    const offBounds =
      this.player.jctState || this.player.icLocalState
        ? {
            inSaApron: false,
            inMergeLane: false,
            inIcRamp: false,
            inJctRamp: Boolean(inViaduct),
            inParkingBay: false,
            activeSa: null,
            activeIc: this.player.icLocalState?.milestone ?? null,
            activeJct: this.player.jctState?.milestone ?? null,
          }
        : getOffMainlineBounds(this.player.s, this.player.laneOffset);

    const jctBranchRemainingM = inJctBranch
      ? Math.max(0, Math.round(getJctBranchEndS() - this.player.s))
      : inViaduct
        ? Math.max(
            0,
            Math.round((1 - this.player.jctState!.t) * getJctCurveLength() + JCT_BRANCH_LENGTH_M),
          )
        : 0;
    const icLocalRemainingM = inIcLocal
      ? Math.max(0, Math.round(getIcLocalEndS() - this.player.s))
      : 0;

    const kmPost = inIcLocal
      ? Math.max(0, (this.player.s - getIcLocalStartS()) / 1000)
      : inJctBranch
        ? Math.max(0, (this.player.s - getJctBranchStartS()) / 1000)
        : ROUTE_START_KM_POST + this.player.s / 1000;
    const activeFacilityKind =
      offBounds.activeSa && (offBounds.inSaApron || offBounds.inMergeLane)
        ? (offBounds.activeSa.type as 'sa' | 'pa')
        : null;
    const regionName = inIcLocal
      ? this.player.inStoreInterior && this.player.activeStoreNameJa
        ? `${this.player.activeStoreNameJa}（店内進入中）`
        : this.player.icLocalState!.crossDir !== 0
          ? `${this.player.icLocalState!.milestone.nameJa} 交差道路（${this.player.icLocalState!.crossDir < 0 ? '左折' : '右折'}走行中）`
          : `${this.player.icLocalState!.milestone.nameJa} 一般道（残り ${(icLocalRemainingM / 1000).toFixed(2)}km）`
      : inJctBranch
        ? `${this.player.jctState!.milestone.nameJa} 連絡道（残り ${(jctBranchRemainingM / 1000).toFixed(2)}km）`
        : inViaduct
          ? `${this.player.jctState!.milestone.nameJa}（${this.player.jctState!.milestone.branchNameJa} 高架橋）`
          : this.player.isParked && offBounds.activeSa
            ? `${offBounds.activeSa.nameJa} 駐車中 [P]`
            : this.player.inFreePlaza && offBounds.activeSa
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

    const wCfg = WEATHER_CONFIG[this.weather.activeWeather];
    const inTunnel = !inViaduct && !inIcLocal && isTunnelAt(this.player.s);

    this.onTelemetry({
      fps: Math.round(this.currentFps),
      vehicleType: this.player.vehicleType,
      speedKmh,
      rpm: this.player.rpm,
      gear: this.player.gear,
      throttle: this.player.smoothThrottle,
      brake: this.player.smoothBrake,
      steerAngle: this.player.steer,
      leanDeg: -THREE.MathUtils.radToDeg(this.player.roll),
      brakeHeat: this.player.brakeHeat,
      gripLevel: inTunnel ? 1.0 : wCfg.roadFriction,
      slipstreamActive: phys.slipstream,
      inTunnel,
      activeWeather: this.weather.activeWeather,
      weatherProgress: this.weather.autoWeatherTimer / this.weather.autoWeatherDuration,
      weatherEventKind: this.weather.weatherEventKind,
      weatherEventLabelJa: this.weather.weatherEventLabelJa,
      weatherEventProgress:
        this.weather.weatherEventKind !== 'none'
          ? THREE.MathUtils.clamp(
              this.weather.weatherEventTimer / Math.max(1, this.weather.weatherEventDuration),
              0,
              1,
            )
          : 0,
      distanceKm: this.player.distanceM / 1000,
      maxSpeedKmh: this.player.maxSpeedKmh,
      overtakeCount: this.player.overtakeCount,
      nearMissCount: this.player.nearMissCount,
      nearMissStreak: this.player.nearMissStreak,
      score: this.player.score,
      kilometerPost: kmPost,
      currentRegionName: regionName,
      nextMilestoneName: this.player.icLocalState
        ? this.player.icLocalState.milestone.nameJa
        : this.player.jctState
          ? this.player.jctState.milestone.nameJa
          : nextM.milestone.nameJa,
      nextMilestoneType: this.player.icLocalState
        ? 'ic'
        : this.player.jctState
          ? 'jct'
          : nextM.milestone.type,
      nextMilestoneDistM: inIcLocal
        ? icLocalRemainingM
        : inJctBranch
          ? jctBranchRemainingM
          : inViaduct
            ? Math.max(0, Math.round((1 - this.player.jctState!.t) * getJctCurveLength()))
            : nextM.distM,
      nextMilestoneFeature: this.player.icLocalState
        ? this.player.icLocalState.milestone.branchNameJa
        : this.player.jctState
          ? this.player.jctState.milestone.branchNameJa
          : nextM.milestone.featureJa,
      inSaApron: offBounds.inSaApron,
      inFreePlaza: this.player.inFreePlaza,
      activeFacilityKind,
      inMergeLane: offBounds.inMergeLane,
      inIcRamp: offBounds.inIcRamp,
      inIcLocal,
      icLocalRemainingM,
      inStoreInterior: this.player.inStoreInterior,
      activeStoreNameJa: this.player.activeStoreNameJa,
      inJctRamp: Boolean(inViaduct) || offBounds.inJctRamp,
      inJctBranch,
      jctBranchRemainingM,
      inParkingBay: offBounds.inParkingBay,
      isParked: this.player.isParked,
      isSpeedLimited: speedKmh >= spec.MAX_SPEED_KMH - 1.5,
      isBrakingHard: this.input.brake && Math.abs(speedKmh) > 60,
      absActive: phys.absActive,
      headlightsOn: wCfg.headlightsRequired || inTunnel || this.weather.weatherEventKind !== 'none',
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
