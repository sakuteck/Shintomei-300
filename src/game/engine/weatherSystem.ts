import * as THREE from 'three';
import {
  ActiveWeather,
  GraphicsSettings,
  SafetyBannerMessage,
  WeatherEventKind,
  WeatherMode,
} from '../../types/game';
import { WEATHER_CONFIG } from '../constants';
import { HighwayAudioEngine } from '../audio';
import { getSurfaceElevationAt, isTunnelAt, roadCenterX } from '../highwayWorld';
import { PlayerCarRig } from '../models';
import { AUTO_WEATHER_SEQUENCE } from './types';

// Static Zero-GC lerp targets for sudden storm/fog/lightning events
const STORM_SKY = new THREE.Color(0x1f2b38);
const STORM_ZENITH = new THREE.Color(0x16202c);
const STORM_HORIZON = new THREE.Color(0x475569);
const STORM_FOG = new THREE.Color(0x475569);
const STORM_SUN = new THREE.Color(0x64748b);
const FOG_SKY = new THREE.Color(0x9aa5b1);
const FOG_ZENITH = new THREE.Color(0x8894a2);
const FOG_HORIZON = new THREE.Color(0xc2cbd4);
const FOG_FOG = new THREE.Color(0xc2cbd4);
const FLASH_BG = new THREE.Color(0xdbeafe);
const FLASH_SUN = new THREE.Color(0xe0f2fe);

export interface WeatherStepContext {
  dt: number;
  advanceAutoTimer: boolean;
  refS: number;
  running: boolean;
  isParked: boolean;
  inFreePlaza: boolean;
  attractMode: boolean;
  attractS: number;
  playerS: number;
  playerLaneOffset: number;
  isSoftwareGl: boolean;
  graphicsSettings: GraphicsSettings;
  hornOrFlash: boolean;
  playerCar: PlayerCarRig;
  scene: THREE.Scene;
  fog: THREE.FogExp2;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight | null;
  hemiLight: THREE.HemisphereLight;
  headSpotLeft: THREE.SpotLight | null;
  headSpotRight: THREE.SpotLight | null;
  renderer: THREE.WebGLRenderer;
  audio: HighwayAudioEngine;
  pushSafetyBanner: (msg: Omit<SafetyBannerMessage, 'id'>) => void;
}

export class WeatherController {
  public weatherMode: WeatherMode = WeatherMode.Auto;
  public liveTargetWeather: ActiveWeather = ActiveWeather.Clear;
  public activeWeather: ActiveWeather = ActiveWeather.Clear;
  public autoWeatherTimer = 0;
  public readonly autoWeatherDuration = 75;

  public curSkyColor = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].skyColor);
  public curSkyZenith = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].skyZenithColor);
  public curSkyHorizon = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].skyHorizonColor);
  public curFogColor = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].fogColor);
  public curSunColor = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].sunColor);
  public curHemiSky = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].hemiSky);
  public curHemiGround = new THREE.Color(WEATHER_CONFIG[ActiveWeather.Clear].hemiGround);
  public curFogDensity = WEATHER_CONFIG[ActiveWeather.Clear].fogDensity;
  public curSunIntensity = WEATHER_CONFIG[ActiveWeather.Clear].sunIntensity;
  public curSunElevation = WEATHER_CONFIG[ActiveWeather.Clear].sunElevation;
  public curHemiIntensity = WEATHER_CONFIG[ActiveWeather.Clear].hemiIntensity;
  public curAsphaltRoughness = WEATHER_CONFIG[ActiveWeather.Clear].asphaltRoughness;
  public curAsphaltEnv = WEATHER_CONFIG[ActiveWeather.Clear].asphaltEnvIntensity;
  public curLampIntensity = WEATHER_CONFIG[ActiveWeather.Clear].lampIntensity;
  public curRainAmount = WEATHER_CONFIG[ActiveWeather.Clear].rainIntensity;
  public curBloomStrength = WEATHER_CONFIG[ActiveWeather.Clear].bloomStrength;
  public curExposure = WEATHER_CONFIG[ActiveWeather.Clear].exposure;
  public curStarIntensity = WEATHER_CONFIG[ActiveWeather.Clear].starIntensity;
  public curTunnelBlend = 0;

  // Sudden Dynamic Weather Events
  public suddenWeatherEventsEnabled = true;
  public weatherEventKind: WeatherEventKind = 'none';
  public weatherEventLabelJa = '';
  public weatherEventTimer = 0;
  public weatherEventDuration = 22;
  public weatherEventCooldown = 120;
  public weatherEventIntensity = 0;
  public crosswindSign: -1 | 1 = 1;
  public crosswindForce = 0;
  public lightningFlash = 0;
  public lightningNextTimer = 2.4;

  private hornCooldown = 0;
  private wiperPhase = 0;

  // Zero-GC scratch objects
  private readonly _targetSky = new THREE.Color();
  private readonly _targetZenith = new THREE.Color();
  private readonly _targetHorizon = new THREE.Color();
  private readonly _targetFog = new THREE.Color();
  private readonly _targetSun = new THREE.Color();
  private readonly _targetHemiSky = new THREE.Color();
  private readonly _targetHemiGround = new THREE.Color();
  private readonly _sunDirVec = new THREE.Vector3();

  public resetEvents(): void {
    this.weatherEventKind = 'none';
    this.weatherEventLabelJa = '';
    this.weatherEventTimer = 0;
    this.weatherEventDuration = 22;
    this.weatherEventCooldown = 115 + Math.random() * 75;
    this.weatherEventIntensity = 0;
    this.crosswindForce = 0;
    this.lightningFlash = 0;
    this.lightningNextTimer = 2.4;
    this.hornCooldown = 0;
  }

  public setSuddenWeatherEventsEnabled(enabled: boolean): void {
    this.suddenWeatherEventsEnabled = enabled;
    if (!enabled) {
      this.weatherEventKind = 'none';
      this.weatherEventLabelJa = '';
      this.weatherEventTimer = 0;
      this.lightningFlash = 0;
      this.weatherEventCooldown = 115 + Math.random() * 75;
    }
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherMode = mode;
    if (mode === WeatherMode.Live) {
      this.activeWeather = this.liveTargetWeather;
    } else if (mode !== WeatherMode.Auto) {
      this.activeWeather = mode as unknown as ActiveWeather;
    }
  }

  public setLiveWeatherTarget(weather: ActiveWeather): boolean {
    this.liveTargetWeather = weather;
    if (this.weatherMode === WeatherMode.Live) {
      this.activeWeather = weather;
      return true;
    }
    return false;
  }

  public step(ctx: WeatherStepContext): void {
    const {
      dt,
      advanceAutoTimer,
      refS,
      running,
      isParked,
      inFreePlaza,
      attractMode,
      attractS,
      playerS,
      playerLaneOffset,
      isSoftwareGl,
      graphicsSettings,
      hornOrFlash,
      playerCar,
      scene,
      fog,
      sunLight,
      rimLight,
      hemiLight,
      headSpotLeft,
      headSpotRight,
      renderer,
      audio,
      pushSafetyBanner,
    } = ctx;

    if (this.weatherMode === WeatherMode.Auto) {
      if (advanceAutoTimer) {
        this.autoWeatherTimer += dt;
        if (this.autoWeatherTimer >= this.autoWeatherDuration) {
          this.autoWeatherTimer = 0;
          const nextIdx =
            (AUTO_WEATHER_SEQUENCE.indexOf(this.activeWeather) + 1) % AUTO_WEATHER_SEQUENCE.length;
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
    if (!this.suddenWeatherEventsEnabled) {
      this.weatherEventKind = 'none';
      this.weatherEventLabelJa = '';
      this.weatherEventTimer = 0;
      this.weatherEventIntensity = THREE.MathUtils.damp(this.weatherEventIntensity, 0, 3.0, dt);
      this.lightningFlash *= Math.exp(-9.0 * dt);
    } else if (running && advanceAutoTimer) {
      this.lightningFlash *= Math.exp(-9.0 * dt);
      if (this.weatherEventKind === 'none') {
        this.weatherEventCooldown -= dt;
        if (this.weatherEventCooldown <= 0 && !inTunnel && !isParked && !inFreePlaza) {
          const pool: WeatherEventKind[] = ['guerrilla_rain', 'thunderstorm', 'dense_fog', 'crosswind'];
          const picked = pool[Math.floor(Math.random() * pool.length)];
          this.weatherEventKind = picked;
          this.weatherEventTimer = 0;
          this.crosswindSign = Math.random() < 0.5 ? -1 : 1;
          this.lightningNextTimer = 1.8 + Math.random() * 2.8;

          if (picked === 'guerrilla_rain') {
            this.weatherEventDuration = 20 + Math.random() * 7;
            this.weatherEventLabelJa = '突発気象: ゲリラ豪雨';
            pushSafetyBanner({
              title: '【突発気象警報：ゲリラ豪雨発生！】',
              body: '前方に積乱雲と集中豪雨！急激な視界悪化と路面グリップ低下に注意！',
              tone: 'warning',
            });
          } else if (picked === 'thunderstorm') {
            this.weatherEventDuration = 21 + Math.random() * 7;
            this.weatherEventLabelJa = '突発気象: 突発的雷雨';
            pushSafetyBanner({
              title: '【突発気象警報：雷雨・突風接近！】',
              body: '雷鳴と豪雨・横風が発生中！トンネル内は安全ですが、屋外区間のブレーキとステア操作は慎重に！',
              tone: 'warning',
            });
          } else if (picked === 'dense_fog') {
            this.weatherEventDuration = 18 + Math.random() * 7;
            this.weatherEventLabelJa = '突発気象: 局地濃霧';
            pushSafetyBanner({
              title: '【突発気象警報：局地濃霧発生！】',
              body: '新東名の山間部特有の濃霧が急発生！視界が低下しています。前走車のテールランプに集中してください！',
              tone: 'warning',
            });
          } else {
            this.weatherEventDuration = 17 + Math.random() * 6;
            this.weatherEventLabelJa = `突風注意: 横風 (${this.crosswindSign < 0 ? '右→左' : '左→右'})`;
            pushSafetyBanner({
              title: '【突発気象警報：強風・横風注意！】',
              body: '高架橋・切通し区間で強い横風が吹き付けています！ステア修正で車線をキープしてください！',
              tone: 'warning',
            });
          }
          audio.playChime('alert');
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
          this.weatherEventCooldown = 150 + Math.random() * 100;
          pushSafetyBanner({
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
              this.lightningNextTimer = 2.6 + Math.random() * 4.5;
              this.lightningFlash = 0.85 + Math.random() * 0.45;
              audio.playThunder(0.65 + Math.random() * 0.35);
            }
          }
        }
      }
    }

    const evInt = this.weatherEventIntensity;
    const isStormRain =
      this.weatherEventKind === 'guerrilla_rain' || this.weatherEventKind === 'thunderstorm';
    const isDenseFog = this.weatherEventKind === 'dense_fog';
    const isCrosswind =
      this.weatherEventKind === 'crosswind' || this.weatherEventKind === 'thunderstorm';

    const targetCrosswind =
      isCrosswind && !inTunnel
        ? this.crosswindSign *
          (this.weatherEventKind === 'crosswind' ? 4.1 : 2.15) *
          evInt *
          (0.82 + 0.18 * Math.sin(performance.now() * 0.0024))
        : 0;
    this.crosswindForce = THREE.MathUtils.damp(this.crosswindForce, targetCrosswind, 4.5, dt);

    // Gradual, natural weather & time-of-day transition
    const k = this.weatherMode === WeatherMode.Auto ? 0.14 : 0.35;
    this._targetSky.setHex(cfg.skyColor);
    this._targetZenith.setHex(cfg.skyZenithColor);
    this._targetHorizon.setHex(cfg.skyHorizonColor);
    this._targetFog.setHex(cfg.fogColor);
    this._targetSun.setHex(cfg.sunColor);
    this._targetHemiSky.setHex(cfg.hemiSky);
    this._targetHemiGround.setHex(cfg.hemiGround);

    if (isStormRain && evInt > 0.01) {
      this._targetSky.lerp(STORM_SKY, evInt * 0.78);
      this._targetZenith.lerp(STORM_ZENITH, evInt * 0.82);
      this._targetHorizon.lerp(STORM_HORIZON, evInt * 0.76);
      this._targetFog.lerp(STORM_FOG, evInt * 0.8);
      this._targetSun.lerp(STORM_SUN, evInt * 0.7);
    } else if (isDenseFog && evInt > 0.01) {
      this._targetSky.lerp(FOG_SKY, evInt * 0.85);
      this._targetZenith.lerp(FOG_ZENITH, evInt * 0.85);
      this._targetHorizon.lerp(FOG_HORIZON, evInt * 0.9);
      this._targetFog.lerp(FOG_FOG, evInt * 0.92);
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

    const targetRain = Math.min(
      1.55,
      cfg.rainIntensity +
        (isStormRain ? (this.weatherEventKind === 'guerrilla_rain' ? 0.98 : 0.9) * evInt : 0),
    );
    const targetFogDensity =
      cfg.fogDensity + (isDenseFog ? 0.0108 * evInt : isStormRain ? 0.0024 * evInt : 0);
    const targetLamp = Math.max(cfg.lampIntensity, isStormRain || isDenseFog ? 0.82 * evInt : 0);
    const targetRoughness = THREE.MathUtils.lerp(
      cfg.asphaltRoughness,
      0.22,
      isStormRain ? evInt * 0.85 : 0,
    );
    const targetEnv = THREE.MathUtils.lerp(
      cfg.asphaltEnvIntensity,
      1.18,
      isStormRain ? evInt * 0.85 : 0,
    );

    this.curFogDensity = THREE.MathUtils.damp(
      this.curFogDensity,
      targetFogDensity,
      isDenseFog || isStormRain ? 1.4 : k,
      dt,
    );
    this.curSunIntensity = THREE.MathUtils.damp(
      this.curSunIntensity,
      cfg.sunIntensity * (1 - (isStormRain ? evInt * 0.65 : isDenseFog ? evInt * 0.45 : 0)),
      k,
      dt,
    );
    this.curSunElevation = THREE.MathUtils.damp(this.curSunElevation, cfg.sunElevation, k, dt);
    this.curHemiIntensity = THREE.MathUtils.damp(this.curHemiIntensity, cfg.hemiIntensity, k, dt);
    this.curAsphaltRoughness = THREE.MathUtils.damp(this.curAsphaltRoughness, targetRoughness, 1.4, dt);
    this.curAsphaltEnv = THREE.MathUtils.damp(this.curAsphaltEnv, targetEnv, 1.4, dt);
    this.curLampIntensity = THREE.MathUtils.damp(this.curLampIntensity, targetLamp, 1.4, dt);
    this.curRainAmount = THREE.MathUtils.damp(
      this.curRainAmount,
      targetRain,
      isStormRain ? 1.8 : k,
      dt,
    );
    this.curBloomStrength = THREE.MathUtils.damp(this.curBloomStrength, cfg.bloomStrength, k, dt);
    this.curExposure = THREE.MathUtils.damp(
      this.curExposure,
      cfg.exposure * (1 - (isStormRain ? evInt * 0.12 : 0)),
      k,
      dt,
    );
    this.curStarIntensity = THREE.MathUtils.damp(
      this.curStarIntensity,
      cfg.starIntensity * (1 - evInt * 0.85),
      k,
      dt,
    );

    const tunnelDarken = 1 - this.curTunnelBlend * 0.72;
    const flashBoost = this.lightningFlash * (1 - this.curTunnelBlend);
    (scene.background as THREE.Color).copy(this.curSkyColor).multiplyScalar(1 - this.curTunnelBlend * 0.85);
    if (flashBoost > 0.01) {
      (scene.background as THREE.Color).lerp(FLASH_BG, Math.min(0.75, flashBoost * 0.65));
    }
    fog.color.copy(this.curFogColor).multiplyScalar(1 - this.curTunnelBlend * 0.68);
    fog.density = Math.max(this.curFogDensity, this.curTunnelBlend * 0.0045);

    sunLight.color.copy(this.curSunColor);
    if (flashBoost > 0.01) {
      sunLight.color.lerp(FLASH_SUN, Math.min(0.9, flashBoost));
    }
    sunLight.intensity = this.curSunIntensity * tunnelDarken + flashBoost * 4.6;
    hemiLight.color.copy(this.curHemiSky);
    hemiLight.groundColor.copy(this.curHemiGround);
    hemiLight.intensity = this.curHemiIntensity * (1 - this.curTunnelBlend * 0.35) + flashBoost * 1.4;
    renderer.toneMappingExposure = this.curExposure + flashBoost * 0.25;

    const alignSun = !isSoftwareGl && (graphicsSettings.shadows || graphicsSettings.godRays);
    const useDynamicLights = !isSoftwareGl && graphicsSettings.headlightSpots;
    const sunRefS = attractMode && !running ? attractS : playerS;
    const sunRefLane = attractMode && !running ? 0 : playerLaneOffset;
    const px = roadCenterX(sunRefS) + sunRefLane;
    const py = getSurfaceElevationAt(sunRefS, sunRefLane);
    const pz = -sunRefS;
    if (alignSun) {
      this._sunDirVec.set(0.22, Math.max(0.16, this.curSunElevation), -0.88).normalize();
      const targetZ = pz - 26;
      sunLight.position.set(
        px + this._sunDirVec.x * 78,
        py + this._sunDirVec.y * 78,
        targetZ + this._sunDirVec.z * 78,
      );
      sunLight.target.position.set(px, py, targetZ);
      sunLight.target.updateMatrixWorld();
    } else {
      sunLight.position.set(px + 28, py + 44, pz - 18);
      sunLight.target.position.set(px, py, pz - 10);
      sunLight.target.updateMatrixWorld();
    }

    if (rimLight) {
      if (useDynamicLights) {
        rimLight.intensity = (0.48 + this.curRainAmount * 0.25) * (1 - this.curTunnelBlend * 0.65);
        rimLight.color.copy(this.curSkyHorizon).lerp(this.curSunColor, 0.35);
        rimLight.position.set(px - 24, py + 14, pz + 28);
        rimLight.target.position.set(px, py, pz);
        rimLight.target.updateMatrixWorld();
      } else {
        rimLight.intensity = 0;
      }
    }

    if (this.hornCooldown > 0) this.hornCooldown -= dt;
    if (hornOrFlash && this.hornCooldown <= 0 && running) {
      this.hornCooldown = 0.35;
      audio.playPassingHorn();
    }

    const lightsOn = cfg.headlightsRequired || inTunnel || hornOrFlash;
    const beamOpacity = hornOrFlash
      ? 0.24
      : lightsOn
        ? this.activeWeather === ActiveWeather.Night || inTunnel
          ? 0.14
          : 0.06
        : 0;
    (playerCar.headLightBeamLeft.material as THREE.MeshBasicMaterial).opacity = beamOpacity;
    playerCar.headLightEmissiveMat.emissiveIntensity = hornOrFlash ? 4.2 : lightsOn ? 2.6 : 0.6;

    if (headSpotLeft && headSpotRight) {
      const spotIntensity = useDynamicLights
        ? hornOrFlash
          ? 95
          : lightsOn
            ? this.activeWeather === ActiveWeather.Night || inTunnel
              ? 52
              : 24
            : 0
        : 0;
      headSpotLeft.intensity = spotIntensity;
      headSpotRight.intensity = spotIntensity;
    }

    // Animated windshield wipers when raining outside tunnel
    if (this.curRainAmount > 0.12 && !inTunnel) {
      this.wiperPhase += dt * 4.8;
      const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.15;
      playerCar.wiperLeft.rotation.z = sweep;
      playerCar.wiperRight.rotation.z = sweep * 0.92;
    } else {
      playerCar.wiperLeft.rotation.z = THREE.MathUtils.damp(playerCar.wiperLeft.rotation.z, 0, 8, dt);
      playerCar.wiperRight.rotation.z = THREE.MathUtils.damp(playerCar.wiperRight.rotation.z, 0, 8, dt);
    }
  }
}
