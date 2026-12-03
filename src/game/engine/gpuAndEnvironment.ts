import * as THREE from 'three';
import { ActiveWeather, GpuTier } from '../../types/game';
import { WEATHER_CONFIG } from '../constants';
import { GpuProfile } from './types';

export function detectGpuProfile(): GpuProfile {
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

export function createDynamicEnvironmentRig(): {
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

export const UltraCinematicPostShader = {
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

        // 4. Subtle warm optical film halation on HDR peaks + zero-fetch foveal micro-contrast polish
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float halation = smoothstep(1.12, 1.75, luma);
        col += vec3(0.14, 0.045, 0.015) * halation * 0.45;
        float fovealZone = 1.0 - edgeMask;
        float microContrast = 1.0 + fovealZone * clamp((luma - 0.34) * 0.12, -0.045, 0.065);
        col *= microContrast;
        vec3 satCol = mix(vec3(luma), col, 1.11);
        col = mix(col, satCol, 0.90);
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

export function lightsOnIntensity(weather: ActiveWeather, inTunnel: boolean): number {
  if (inTunnel || WEATHER_CONFIG[weather].headlightsRequired) return 1.85;
  return 0.6;
}
