import * as THREE from 'three';
import { ProceduralTexturePack } from '../textures';
import {
  getSurfaceElevationAt,
  isTunnelAt,
  roadCenterDX,
  roadCenterX,
  roadElevationY,
} from './routeGeometry';

const _flashZenith = new THREE.Color(0xdbeafe);
const _flashHorizon = new THREE.Color(0xeff6ff);
const _mistTint = new THREE.Color(0xeef6ff);

export interface AtmosphereWeatherInput {
  rainAmount: number;
  lampIntensity: number;
  asphaltRoughness: number;
  asphaltEnvIntensity: number;
  fujiOpacity: number;
  fogColorHex: number;
  skyZenith: THREE.Color;
  skyHorizon: THREE.Color;
  sunColor: THREE.Color;
  sunElevation: number;
  starIntensity: number;
  tunnelBlend: number;
}

export class AtmosphereSystem {
  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;

  private groundFloorMesh: THREE.Mesh;
  private groundFloorMat: THREE.MeshStandardMaterial;
  private mountainRingMesh: THREE.Mesh;
  private mountainRingMat: THREE.MeshStandardMaterial;
  private fujiMesh: THREE.Mesh;
  private fujiMaterial: THREE.ShaderMaterial;

  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private readonly rainCount = 750;

  private tunnelLights: THREE.PointLight[] = [];
  private lampLights: THREE.PointLight[] = [];

  private sprayPoints: THREE.Points;
  private sprayMat: THREE.PointsMaterial;
  private sprayPositions: Float32Array;
  private sprayAges: Float32Array;
  private readonly sprayCount = 140;

  private windLines: THREE.LineSegments;
  private windMat: THREE.LineBasicMaterial;
  private windPositions: Float32Array;
  private readonly windCount = 84;

  private gpuMistPoints: THREE.Points;
  private gpuMistMat: THREE.ShaderMaterial;
  private readonly gpuMistCount = 560;

  private static createFujiStratovolcanoGeo(): THREE.BufferGeometry {
    const radialSegs = 96;
    const rings = 36;
    const baseRadius = 385;
    const rimRadius = 30.5;
    const peakHeight = 230;

    const positions: number[] = [];
    const fujiData: number[] = [];
    const indices: number[] = [];

    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      // Outer rings dip gently into the summit caldera bowl & inner crater rim
      const isCaldera = t > 0.935;
      const u = Math.min(1, t / 0.935);

      // Authentic catenary concave Fujisan profile with gently flared Ashitaka/Susono skirt apron
      const radialFrac = isCaldera
        ? THREE.MathUtils.lerp(rimRadius / baseRadius, 0.012, (t - 0.935) / 0.065)
        : THREE.MathUtils.lerp(1.0, rimRadius / baseRadius, Math.pow(u, 0.855));

      const baseSlopeH =
        (peakHeight * (Math.exp(-2.88 * Math.pow(1 - u, 1.38)) - Math.exp(-2.88))) /
        (1 - Math.exp(-2.88));
      const baseY = isCaldera
        ? peakHeight - Math.pow((t - 0.935) / 0.065, 1.15) * 15.0
        : baseSlopeH;

      for (let s = 0; s <= radialSegs; s++) {
        const ang = (s / radialSegs) * Math.PI * 2;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);

        // Multi-frequency radial volcanic erosion ridges & deep gullies (Osawa Kuzure + Yoshida ribs)
        const gullyWave =
          Math.sin(ang * 11.0 + u * 1.15) * 0.44 +
          Math.cos(ang * 19.0 - u * 0.9) * 0.32 +
          Math.sin(ang * 31.0 + 0.7 + u * 0.4) * 0.16 +
          Math.cos(ang * 47.0 - u * 0.35) * 0.08;
        const gullyEnv = Math.sin(u * Math.PI) * (0.42 + 0.58 * u);
        const osawaGorge =
          Math.exp(-Math.pow((ang - Math.PI * 0.78) * 5.2, 2)) *
          Math.sin(u * Math.PI) *
          1.55;
        const yoshidaGully =
          Math.exp(-Math.pow((ang - 2.05) * 6.5, 2)) *
          Math.sin(u * Math.PI) *
          0.95;
        const radialMod =
          1.0 +
          gullyWave * 0.052 * gullyEnv -
          (osawaGorge + yoshidaGully * 0.55) * 0.058;

        // Subtle Susono / Ashitaka foothill ridges blending into the base plain
        const skirtMask = Math.pow(Math.max(0, 1 - u / 0.28), 1.6);
        const foothillWave =
          (Math.sin(ang * 3.0 + 0.5) * 6.5 + Math.cos(ang * 5.0 - 0.4) * 4.2) *
          skirtMask;

        // Iconic Hoei-zan flank shoulder & secondary crater on the right-front (+X, +Z) side facing Tomei
        const hoeiAngDist = Math.atan2(Math.sin(ang - 0.55), Math.cos(ang - 0.55));
        const hoeiAngMask = Math.exp(-Math.pow(hoeiAngDist * 3.1, 2));
        const hoeiHeightMask = Math.exp(-Math.pow((u - 0.46) * 6.5, 2));
        const hoeiBulge = hoeiAngMask * hoeiHeightMask;
        const hoeiCraterPit = hoeiAngMask * Math.exp(-Math.pow((u - 0.52) * 14.0, 2));

        // Kengamine summit crest asymmetry (slightly higher peak on left rim)
        const summitAsym =
          (u > 0.76 ? (u - 0.76) / 0.24 : 0) * Math.cos(ang - Math.PI * 0.75) * 5.8;

        const rWorld = baseRadius * radialFrac * radialMod + hoeiBulge * 26.0;
        const x = cosA * rWorld;
        const z = sinA * rWorld;
        const y =
          baseY +
          summitAsym +
          hoeiBulge * 16.5 -
          hoeiCraterPit * 11.5 +
          gullyWave * 3.6 * gullyEnv +
          foothillWave;

        positions.push(x, y, z);
        fujiData.push(
          isCaldera ? 1.0 : u,
          gullyWave - osawaGorge * 0.72 - yoshidaGully * 0.3,
          THREE.MathUtils.clamp(hoeiBulge * 1.3 + hoeiCraterPit * 1.8, 0, 1),
        );
      }
    }

    const stride = radialSegs + 1;
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < radialSegs; s++) {
        const a = r * stride + s;
        const b = a + 1;
        const c = (r + 1) * stride + s;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('aFujiData', new THREE.Float32BufferAttribute(fujiData, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  constructor(scene: THREE.Scene, _textures: ProceduralTexturePack) {
    const skyGeo = new THREE.SphereGeometry(3200, 32, 22);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(0x1e5aa8) },
        uHorizonColor: { value: new THREE.Color(0xb6dcf7) },
        uGroundColor: { value: new THREE.Color(0x283a30) },
        uSunColor: { value: new THREE.Color(0xfff4e0) },
        uSunDir: { value: new THREE.Vector3(0.25, 0.45, -0.85).normalize() },
        uStarIntensity: { value: 0.0 },
        uCloudOpacity: { value: 0.35 },
        uRainAmount: { value: 0.0 },
        uUltraDetail: { value: 1.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uStarIntensity;
        uniform float uCloudOpacity;
        uniform float uRainAmount;
        uniform float uUltraDetail;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm3(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p = rot * p * 2.05;
            a *= 0.5;
          }
          return v;
        }
        float fbm2(vec2 p) {
          float v = 0.5 * noise(p);
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          p = rot * p * 2.05;
          return v + 0.25 * noise(p);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          vec3 sDir = normalize(uSunDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uZenithColor, pow(h, 0.56));

          if (dir.y < 0.0) {
            col = mix(uHorizonColor, uGroundColor, smoothstep(0.0, -0.14, dir.y));
          }

          float sunAmt = max(dot(dir, sDir), 0.0);
          float horizonVis = smoothstep(-0.04, 0.05, dir.y);
          if (uUltraDetail > 0.5) {
            float mie = pow(sunAmt, 6.0) * 0.28 + pow(sunAmt, 42.0) * 0.48;
            col += uSunColor * mie * horizonVis * (1.0 - uRainAmount * 0.72);
            col += uSunColor * smoothstep(0.9985, 0.9997, sunAmt) * 1.55 * smoothstep(-0.02, 0.02, dir.y) * (1.0 - uRainAmount * 0.85);
            float horizGlow = exp(-abs(dir.y) * 8.5) * (0.3 + 0.7 * pow(sunAmt, 2.5));
            col += uSunColor * horizGlow * 0.2 * (1.0 - uRainAmount * 0.72);
            float mistBand = exp(-max(dir.y, 0.0) * 14.0) * smoothstep(-0.04, 0.015, dir.y);
            col = mix(col, uHorizonColor * (1.02 + 0.14 * pow(sunAmt, 2.0)), mistBand * 0.36);
          } else {
            col += uSunColor * pow(sunAmt, 14.0) * 0.28 * horizonVis;
            col += uSunColor * smoothstep(0.9986, 0.9997, sunAmt) * 1.15 * smoothstep(-0.02, 0.02, dir.y);
          }

          if (dir.y > 0.02 && uCloudOpacity > 0.01) {
            vec2 cloudUv = dir.xz / (dir.y + 0.14) * 1.18 + vec2(uTime * 0.0085, uTime * 0.0032);
            if (uUltraDetail > 0.5) {
              float baseCloud = fbm3(cloudUv * 1.9);
              float detailCloud = fbm2(cloudUv * 4.8 + vec2(3.1, 1.7));
              float density = mix(baseCloud, detailCloud, 0.42) + uRainAmount * 0.18;
              float cloudMask = smoothstep(0.41 - uRainAmount * 0.1, 0.77, density) * smoothstep(0.02, 0.24, dir.y);
              float sunRim = smoothstep(0.36, 0.72, density) * (0.35 + 0.65 * pow(sunAmt, 2.4));
              float silverEdge = smoothstep(0.42, 0.54, density) * smoothstep(0.76, 0.50, density) * pow(sunAmt, 3.6);
              vec3 cloudBase = mix(uHorizonColor * 0.64, vec3(0.24, 0.29, 0.36), uRainAmount * 0.72);
              vec3 cloudLit = mix(vec3(0.985), uSunColor * 1.24, 0.52);
              vec3 cloudCol = mix(cloudBase, cloudLit, clamp(sunRim * (1.0 - uRainAmount * 0.55) + 0.26, 0.0, 1.0));
              cloudCol += uSunColor * silverEdge * 0.44 * (1.0 - uRainAmount * 0.75);
              col = mix(col, cloudCol, cloudMask * clamp(uCloudOpacity + uRainAmount * 0.35, 0.0, 0.88));
            } else {
              float n = noise(cloudUv * 2.2) * 0.6 + noise(cloudUv * 5.0) * 0.4;
              float cloudMask = smoothstep(0.52, 0.85, n) * smoothstep(0.03, 0.25, dir.y);
              vec3 cloudCol = mix(uHorizonColor * 1.1, vec3(0.95), 0.32);
              col = mix(col, cloudCol, cloudMask * uCloudOpacity);
            }
          }

          if (uStarIntensity > 0.01 && dir.y > 0.04) {
            if (uUltraDetail > 0.5) {
              float mwBand = exp(-pow((dir.x * 0.75 + dir.z * 0.65 - 0.15) * 3.8, 2.0));
              float mwNoise = fbm3(dir.xz * 4.2 + dir.y * 2.0);
              col += vec3(0.14, 0.19, 0.32) * mwBand * mwNoise * uStarIntensity * smoothstep(0.06, 0.45, dir.y);

              vec2 starUv1 = floor(dir.xz / (dir.y + 0.35) * 160.0);
              float s1 = hash(starUv1);
              if (s1 > 0.991) {
                float twinkle = 0.55 + 0.45 * sin(uTime * 2.8 + s1 * 120.0);
                vec3 tint = mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.92, 0.8), fract(s1 * 57.0));
                col += tint * uStarIntensity * twinkle * 1.25 * smoothstep(0.04, 0.32, dir.y);
              }
              vec2 starUv2 = floor(dir.xz / (dir.y + 0.25) * 310.0);
              float s2 = hash(starUv2);
              if (s2 > 0.9945) {
                float twinkle2 = 0.6 + 0.4 * sin(uTime * 3.6 + s2 * 90.0);
                col += vec3(0.75, 0.85, 1.0) * uStarIntensity * twinkle2 * 0.7 * smoothstep(0.08, 0.4, dir.y);
              }
            } else {
              vec2 starUv = floor(dir.xz / (dir.y + 0.35) * 140.0);
              float s = hash(starUv);
              if (s > 0.992) {
                float twinkle = 0.6 + 0.4 * sin(uTime * 2.5 + s * 100.0);
                col += vec3(0.9, 0.95, 1.0) * uStarIntensity * twinkle * smoothstep(0.05, 0.35, dir.y);
              }
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    this.groundFloorMat = new THREE.MeshStandardMaterial({
      color: 0x243828,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.04,
    });
    this.groundFloorMesh = new THREE.Mesh(new THREE.PlaneGeometry(6800, 6800), this.groundFloorMat);
    this.groundFloorMesh.rotation.x = -Math.PI / 2;
    this.groundFloorMesh.position.set(0, -26, 0);
    this.groundFloorMesh.frustumCulled = false;
    scene.add(this.groundFloorMesh);

    const ringGeo = new THREE.CylinderGeometry(2680, 2850, 360, 256, 8, true);
    const rPos = ringGeo.attributes.position as THREE.BufferAttribute;
    const rCol = new Float32Array(rPos.count * 3);
    const cBase = new THREE.Color(0x1f3124);
    const cMid = new THREE.Color(0x2a3f35);
    const cPeak = new THREE.Color(0x374c5e);
    const cTmp = new THREE.Color();
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const hNorm = (vy + 180) / 360;
      const ridgeH =
        76 +
        34 * Math.sin(ang * 3.0 + 0.45) +
        24 * Math.cos(ang * 5.0 - 0.85) +
        11 * Math.sin(ang * 9.0 + 1.25) +
        4.5 * Math.cos(ang * 14.0 - 0.35);
      const sculptedY = -98 + hNorm * (72 + ridgeH);
      rPos.setY(i, sculptedY);

      if (hNorm < 0.45) {
        cTmp.copy(cBase).lerp(cMid, hNorm / 0.45);
      } else {
        cTmp.copy(cMid).lerp(cPeak, (hNorm - 0.45) / 0.55);
      }
      rCol[i * 3] = cTmp.r;
      rCol[i * 3 + 1] = cTmp.g;
      rCol[i * 3 + 2] = cTmp.b;
    }
    ringGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
    ringGeo.computeVertexNormals();
    this.mountainRingMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.BackSide,
      envMapIntensity: 0.06,
    });
    this.mountainRingMesh = new THREE.Mesh(ringGeo, this.mountainRingMat);
    this.mountainRingMesh.frustumCulled = false;
    scene.add(this.mountainRingMesh);

    const fujiGeo = AtmosphereSystem.createFujiStratovolcanoGeo();
    this.fujiMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      fog: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.25, 0.45, -0.85).normalize() },
        uSunColor: { value: new THREE.Color(0xfff4e0) },
        uHorizonColor: { value: new THREE.Color(0xb6dcf7) },
        uZenithColor: { value: new THREE.Color(0x1e5aa8) },
        uRainAmount: { value: 0.0 },
        uOpacity: { value: 0.92 },
      },
      vertexShader: `
        attribute vec3 aFujiData;
        varying vec3 vWorldNormal;
        varying vec3 vLocalPos;
        varying vec3 vFujiData;
        void main() {
          vFujiData = aFujiData;
          vLocalPos = position;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uZenithColor;
        uniform float uRainAmount;
        uniform float uOpacity;
        varying vec3 vWorldNormal;
        varying vec3 vLocalPos;
        varying vec3 vFujiData;

        float fHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float fNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(fHash(i), fHash(i + vec2(1.0, 0.0)), u.x),
            mix(fHash(i + vec2(0.0, 1.0)), fHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 L = normalize(uSunDir);
          float h = clamp(vFujiData.x, 0.0, 1.0);
          float gully = vFujiData.y;
          float hoei = vFujiData.z;

          float ang = atan(vLocalPos.z, vLocalPos.x);
          float grain = fNoise(vLocalPos.xz * 0.075) * 0.6 + fNoise(vLocalPos.xz * 0.22) * 0.4;
          float fineStreak = fNoise(vec2(ang * 26.0, h * 12.0));

          // Perceptual volcanic rib normal perturbation: chiseled sunlit ridges vs cool shaded snow valleys
          float ridgeDeriv =
            cos(ang * 19.0 - h * 0.9) * 0.45 +
            cos(ang * 31.0 + 0.7 + h * 0.4) * 0.35 -
            sin(ang * 47.0 - h * 0.35) * 0.24;
          vec3 tangXZ = normalize(vec3(-vLocalPos.z, 0.0, vLocalPos.x) + vec3(1e-5, 0.0, 0.0));
          float reliefWeight = sin(h * 3.14159) * (0.28 + 0.26 * (1.0 - smoothstep(0.6, 0.95, h)));
          N = normalize(N + tangXZ * (ridgeDeriv * reliefWeight));

          // Foothill Aokigahara forest -> volcanic basalt scoria -> Hoei reddish tuff
          vec3 forestCol = vec3(0.10, 0.17, 0.13);
          vec3 midSlopeCol = mix(vec3(0.17, 0.21, 0.28), vec3(0.28, 0.31, 0.40), grain);
          vec3 hoeiOchre = vec3(0.36, 0.24, 0.22);
          vec3 rockBase = mix(forestCol, midSlopeCol, smoothstep(0.10, 0.34, h));
          rockBase = mix(rockBase, hoeiOchre, hoei * 0.58 * (1.0 - smoothstep(0.68, 0.85, h)));

          // Yukishiro radial valley snow fingers descending further in gullies than dark lava ribs
          float snowThreshold = 0.57 + gully * 0.145 + (grain - 0.5) * 0.10 + (fineStreak - 0.5) * 0.11;
          float snowMask = smoothstep(snowThreshold - 0.05, snowThreshold + 0.06, h);
          snowMask *= (1.0 - hoei * 0.52 * (1.0 - smoothstep(0.64, 0.78, h)));
          vec3 snowShade = mix(vec3(0.63, 0.73, 0.88), vec3(0.98, 0.985, 1.0), smoothstep(0.62, 0.92, h));

          vec3 albedo = mix(rockBase, snowShade, snowMask);

          // Sun + Sky Hemisphere + Aka-Fuji sunset alpenglow
          float sunDiff = max(dot(N, L), 0.0);
          float wrapSun = max(dot(N, L) * 0.65 + 0.35, 0.0);
          vec3 skyFill = mix(uHorizonColor, uZenithColor, 0.46) * (0.27 + 0.20 * max(N.y, 0.0));
          vec3 litColor = albedo * (skyFill + uSunColor * (0.78 * sunDiff + 0.24 * wrapSun));

          // Low-angle sunset alpenglow on upper snow cap
          float sunsetFactor = clamp(1.0 - abs(L.y - 0.12) * 3.5, 0.0, 1.0);
          litColor += uSunColor * snowMask * sunDiff * sunsetFactor * 0.36 * (1.0 - uRainAmount * 0.8);

          // Aerial perspective: foothills softly melt into distant horizon haze without hard border
          float aerialHaze = mix(0.74, 0.18, pow(h, 0.65)) + uRainAmount * 0.28;
          vec3 finalCol = mix(litColor, uHorizonColor * (0.94 + 0.08 * sunDiff), clamp(aerialHaze, 0.0, 0.92));

          float baseFade = smoothstep(0.0, 0.11, h);
          gl_FragColor = vec4(finalCol, clamp(uOpacity * baseFade, 0.0, 1.0));
        }
      `,
    });
    this.fujiMesh = new THREE.Mesh(fujiGeo, this.fujiMaterial);
    this.fujiMesh.scale.set(1.18 * 1.85, 1.85, 0.44 * 1.85);
    this.fujiMesh.frustumCulled = false;
    scene.add(this.fujiMesh);

    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 22;
      const rz = (Math.random() - 0.5) * 65;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx;
      this.rainPositions[idx + 4] = ry - 1.3;
      this.rainPositions[idx + 5] = rz + 0.35;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    scene.add(this.rainLines);

    for (let i = 0; i < 3; i++) {
      const tLight = new THREE.PointLight(0xffb454, 0, 32, 1.65);
      scene.add(tLight);
      this.tunnelLights.push(tLight);
    }

    this.sprayPositions = new Float32Array(this.sprayCount * 3);
    this.sprayAges = new Float32Array(this.sprayCount);
    for (let i = 0; i < this.sprayCount; i++) {
      this.sprayAges[i] = Math.random();
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPositions, 3));
    this.sprayMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.34,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.sprayPoints = new THREE.Points(sprayGeo, this.sprayMat);
    this.sprayPoints.frustumCulled = false;
    this.sprayPoints.visible = false;
    scene.add(this.sprayPoints);

    for (let i = 0; i < 3; i++) {
      const sLight = new THREE.PointLight(0xffdca8, 0, 44, 1.55);
      scene.add(sLight);
      this.lampLights.push(sLight);
    }

    this.windPositions = new Float32Array(this.windCount * 6);
    for (let i = 0; i < this.windCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const wx = side * (1.5 + Math.random() * 6.5);
      const wy = 0.35 + Math.random() * 3.4;
      const wz = -Math.random() * 48;
      const idx = i * 6;
      this.windPositions[idx] = wx;
      this.windPositions[idx + 1] = wy;
      this.windPositions[idx + 2] = wz;
      this.windPositions[idx + 3] = wx;
      this.windPositions[idx + 4] = wy;
      this.windPositions[idx + 5] = wz + 3.2;
    }
    const windGeo = new THREE.BufferGeometry();
    windGeo.setAttribute('position', new THREE.BufferAttribute(this.windPositions, 3));
    this.windMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.windLines = new THREE.LineSegments(windGeo, this.windMat);
    this.windLines.frustumCulled = false;
    this.windLines.visible = false;
    scene.add(this.windLines);

    const gpuMistGeo = new THREE.BufferGeometry();
    const mistSeeds = new Float32Array(this.gpuMistCount * 4);
    const mistDummyPos = new Float32Array(this.gpuMistCount * 3);
    for (let i = 0; i < this.gpuMistCount; i++) {
      mistSeeds[i * 4] = Math.random();
      mistSeeds[i * 4 + 1] = i % 2 === 0 ? -1.0 : 1.0;
      mistSeeds[i * 4 + 2] = Math.random();
      mistSeeds[i * 4 + 3] = 0.65 + Math.random() * 0.95;
    }
    gpuMistGeo.setAttribute('position', new THREE.BufferAttribute(mistDummyPos, 3));
    gpuMistGeo.setAttribute('aSeed', new THREE.BufferAttribute(mistSeeds, 4));

    this.gpuMistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSpeedMs: { value: 0 },
        uRainAmount: { value: 0 },
        uOpacity: { value: 0 },
        uPixelRatio: { value: 1 },
        uMistColor: { value: new THREE.Color(0xdbeafe) },
      },
      vertexShader: `
        attribute vec4 aSeed;
        uniform float uTime;
        uniform float uSpeedMs;
        uniform float uRainAmount;
        uniform float uPixelRatio;
        varying float vLife;
        varying float vSpread;

        void main() {
          float rate = 1.65 + uSpeedMs * 0.025;
          float life = fract(aSeed.x + uTime * rate);
          vLife = life;
          vSpread = aSeed.z;

          float side = aSeed.y;
          float lateralSpread = (0.78 + life * (0.95 + aSeed.z * 0.75)) * side;
          float heightRise = 0.12 + life * (0.65 + aSeed.z * 1.1) * clamp(uSpeedMs / 50.0, 0.2, 1.5);
          float wakeBack = 1.35 + life * (5.5 + uSpeedMs * 0.22);

          vec3 localPos = vec3(
            lateralSpread + sin(life * 9.0 + aSeed.z * 6.28) * 0.22 * life,
            heightRise,
            wakeBack
          );
          vec4 mvPos = modelViewMatrix * vec4(localPos, 1.0);
          gl_Position = projectionMatrix * mvPos;

          float basePx = (14.0 + life * 48.0) * aSeed.w * (0.65 + uRainAmount * 0.55);
          gl_PointSize = clamp(basePx * uPixelRatio / max(1.0, -mvPos.z), 2.0, 88.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uMistColor;
        varying float vLife;
        varying float vSpread;

        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c) * 2.0;
          if (r > 1.0) discard;
          float soft = pow(1.0 - r, 2.2);
          float env = sin(vLife * 3.14159265);
          float alpha = soft * env * uOpacity * (0.65 + 0.35 * vSpread);
          gl_FragColor = vec4(uMistColor, alpha);
        }
      `,
    });
    this.gpuMistPoints = new THREE.Points(gpuMistGeo, this.gpuMistMat);
    this.gpuMistPoints.frustumCulled = false;
    this.gpuMistPoints.visible = false;
    scene.add(this.gpuMistPoints);
  }

  public update(
    playerS: number,
    playerLaneOffset: number,
    playerSpeedMs: number,
    dt: number,
    elapsedTime: number,
    useSkyTerrain: boolean,
    useParticles: boolean,
    useDynamicLights: boolean,
    weatherParams: AtmosphereWeatherInput,
    lightningFlash: number,
    crosswindNorm: number,
    poseYaw: number,
    posePitch: number,
  ): void {
    const curX = roadCenterX(playerS);
    const curY = roadElevationY(playerS);

    this.skyMesh.position.set(curX, curY, -playerS);
    this.skyMat.uniforms.uZenithColor.value
      .copy(weatherParams.skyZenith)
      .multiplyScalar(1 - weatherParams.tunnelBlend * 0.85);
    this.skyMat.uniforms.uHorizonColor.value
      .copy(weatherParams.skyHorizon)
      .multiplyScalar(1 - weatherParams.tunnelBlend * 0.85);
    if (lightningFlash > 0.01) {
      this.skyMat.uniforms.uZenithColor.value.lerp(_flashZenith, Math.min(0.85, lightningFlash * 0.72));
      this.skyMat.uniforms.uHorizonColor.value.lerp(_flashHorizon, Math.min(0.9, lightningFlash * 0.8));
    }
    this.skyMat.uniforms.uGroundColor.value
      .setHex(weatherParams.fogColorHex)
      .multiplyScalar(0.32 * (1 - weatherParams.tunnelBlend * 0.8));
    this.skyMat.uniforms.uSunColor.value.copy(weatherParams.sunColor);
    this.skyMat.uniforms.uSunDir.value.set(0.22, weatherParams.sunElevation, -0.88).normalize();
    this.skyMat.uniforms.uStarIntensity.value = weatherParams.starIntensity * (1 - weatherParams.tunnelBlend);
    this.skyMat.uniforms.uCloudOpacity.value = Math.min(
      0.85,
      Math.max(0.12, 0.4 - weatherParams.starIntensity * 0.25 + lightningFlash * 0.45),
    );
    this.skyMat.uniforms.uRainAmount.value = Math.min(1.3, weatherParams.rainAmount);
    this.skyMat.uniforms.uUltraDetail.value = useSkyTerrain ? 1.0 : 0.0;
    this.skyMat.uniforms.uTime.value = elapsedTime;

    this.groundFloorMesh.position.set(curX, -26, -playerS);
    this.mountainRingMesh.position.set(curX, -14, -playerS);

    const horizonS = playerS + 2200;
    this.fujiMesh.scale.setScalar(1.18);
    this.fujiMesh.position.set(curX - 235, -52, -horizonS);
    this.fujiMaterial.uniforms.uSunDir.value.copy(this.skyMat.uniforms.uSunDir.value);
    this.fujiMaterial.uniforms.uSunColor.value.copy(weatherParams.sunColor);
    this.fujiMaterial.uniforms.uHorizonColor.value.copy(this.skyMat.uniforms.uHorizonColor.value);
    this.fujiMaterial.uniforms.uZenithColor.value.copy(this.skyMat.uniforms.uZenithColor.value);
    this.fujiMaterial.uniforms.uRainAmount.value = Math.min(1.0, weatherParams.rainAmount);
    this.fujiMaterial.uniforms.uOpacity.value = weatherParams.fujiOpacity;
    this.fujiMesh.visible = weatherParams.fujiOpacity > 0.02;

    const pDx = roadCenterDX(playerS);
    const pLenXZ = Math.hypot(pDx, 1);
    const playerWorldX = curX + (1 / pLenXZ) * playerLaneOffset;
    const playerWorldZ = -playerS + (pDx / pLenXZ) * playerLaneOffset;

    if (weatherParams.rainAmount > 0.02 && !isTunnelAt(playerS)) {
      this.rainLines.visible = true;
      const torrential = Math.max(0, weatherParams.rainAmount - 0.85);
      this.rainMat.opacity = Math.min(
        useParticles ? 0.84 : 0.68,
        weatherParams.rainAmount * (useParticles ? 0.64 : 0.52) + torrential * 0.22,
      );
      this.rainLines.position.set(
        playerWorldX,
        getSurfaceElevationAt(playerS, playerLaneOffset),
        playerWorldZ,
      );
      this.rainLines.rotation.y = poseYaw;

      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const fallSpeed = (30 + torrential * 22) * dt;
      const streakZ = 0.28 + Math.abs(playerSpeedMs) * 0.03;
      const slantX = crosswindNorm * 0.65;
      const windMoveX = crosswindNorm * 14 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        arr[idx] += windMoveX;
        arr[idx + 1] -= fallSpeed;
        arr[idx + 2] += playerSpeedMs * dt * 0.48;
        if (arr[idx] > 22) arr[idx] -= 44;
        if (arr[idx] < -22) arr[idx] += 44;
        if (arr[idx + 1] < -1) arr[idx + 1] = 19 + Math.random() * 4;
        if (arr[idx + 2] > 20) arr[idx + 2] = -45 + Math.random() * 10;
        arr[idx + 3] = arr[idx] + slantX;
        arr[idx + 4] = arr[idx + 1] - (1.35 + torrential * 0.55);
        arr[idx + 5] = arr[idx + 2] + streakZ;
      }
      posAttr.needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }

    const inTunnel = isTunnelAt(playerS);
    if (useDynamicLights && (inTunnel || weatherParams.tunnelBlend > 0.08)) {
      const baseTunnelS = Math.floor(playerS / 20) * 20;
      for (let i = 0; i < this.tunnelLights.length; i++) {
        const ls = baseTunnelS + (i - 0.5) * 20;
        const tl = this.tunnelLights[i];
        if (isTunnelAt(ls)) {
          tl.position.set(roadCenterX(ls) - 0.6, roadElevationY(ls) + 8.1, -ls);
          tl.intensity = 38 * Math.max(0.2, weatherParams.tunnelBlend);
        } else {
          tl.intensity = 0;
        }
      }
    } else {
      for (const tl of this.tunnelLights) tl.intensity = 0;
    }

    if (useDynamicLights && weatherParams.lampIntensity > 0.15 && !inTunnel) {
      const baseLampS = Math.floor(playerS / 40) * 40;
      for (let i = 0; i < this.lampLights.length; i++) {
        const ls = baseLampS + i * 40;
        const sl = this.lampLights[i];
        if (!isTunnelAt(ls)) {
          sl.position.set(roadCenterX(ls) + 4.4, roadElevationY(ls) + 8.6, -ls);
          sl.intensity = 42 * weatherParams.lampIntensity * (1 - weatherParams.tunnelBlend);
        } else {
          sl.intensity = 0;
        }
      }
    } else {
      for (const sl of this.lampLights) sl.intensity = 0;
    }

    const speedKmh = Math.abs(playerSpeedMs) * 3.6;
    const crosswindAbs = inTunnel ? 0 : Math.abs(crosswindNorm);
    if (useParticles && (speedKmh > 145 || crosswindAbs > 0.15) && dt > 0) {
      const windAlpha = THREE.MathUtils.clamp((speedKmh - 145) / 145, 0, 1);
      this.windLines.visible = true;
      this.windMat.opacity = Math.max(windAlpha * 0.3, crosswindAbs * 0.26);
      this.windLines.position.set(
        playerWorldX,
        getSurfaceElevationAt(playerS, playerLaneOffset),
        playerWorldZ,
      );
      this.windLines.rotation.order = 'YXZ';
      this.windLines.rotation.set(posePitch, poseYaw, 0);

      const posAttr = this.windLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const streakLen = 2.0 + Math.max(windAlpha, crosswindAbs * 0.8) * 5.4;
      const moveZ = Math.max(22, Math.abs(playerSpeedMs) * 1.2) * dt;
      const moveX = (inTunnel ? 0 : crosswindNorm) * 15 * dt;
      const tailX = (inTunnel ? 0 : crosswindNorm) * streakLen * 0.35;
      for (let i = 0; i < this.windCount; i++) {
        const idx = i * 6;
        arr[idx] += moveX;
        arr[idx + 2] += moveZ;
        if (arr[idx + 2] > 10 || Math.abs(arr[idx]) > 14) {
          const side = i % 2 === 0 ? -1 : 1;
          arr[idx] = side * (1.25 + Math.random() * 6.2) - (inTunnel ? 0 : crosswindNorm * 3.5);
          arr[idx + 1] = 0.38 + Math.random() * 3.0;
          arr[idx + 2] = -46 - Math.random() * 20;
        }
        arr[idx + 3] = arr[idx] + tailX;
        arr[idx + 4] = arr[idx + 1];
        arr[idx + 5] = arr[idx + 2] + streakLen;
      }
      posAttr.needsUpdate = true;
    } else {
      this.windLines.visible = false;
    }

    if (useParticles && weatherParams.rainAmount > 0.22 && !inTunnel && playerSpeedMs > 12) {
      this.sprayPoints.visible = true;
      this.sprayMat.size = 0.42 + Math.max(0, weatherParams.rainAmount - 1.0) * 0.16;
      this.sprayMat.opacity = Math.min(0.56, weatherParams.rainAmount * Math.min(1, playerSpeedMs / 55) * 0.48);
      const carX = playerWorldX;
      const carY = getSurfaceElevationAt(playerS, playerLaneOffset);
      const carZ = playerWorldZ;
      const cosY = Math.cos(poseYaw);
      const sinY = Math.sin(poseYaw);
      const posAttr = this.sprayPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const speedRatio = Math.min(1.5, playerSpeedMs / 60);

      for (let i = 0; i < this.sprayCount; i++) {
        this.sprayAges[i] += dt * (2.6 + (i % 5) * 0.35);
        const side = i % 2 === 0 ? -0.92 : 0.92;
        if (this.sprayAges[i] >= 1) {
          this.sprayAges[i] = 0;
          const lx = side + (Math.random() - 0.5) * 0.32;
          const lz = 1.55 + Math.random() * 0.4;
          arr[i * 3] = carX + lx * cosY + lz * sinY;
          arr[i * 3 + 1] = carY + 0.14 + Math.random() * 0.15;
          arr[i * 3 + 2] = carZ - lx * sinY + lz * cosY;
        } else {
          const age = this.sprayAges[i];
          const dlx = (side > 0 ? 0.6 : -0.6) * dt * (1 + age);
          const dlz = (9 + playerSpeedMs * 0.28) * dt;
          arr[i * 3] += dlx * cosY + dlz * sinY;
          arr[i * 3 + 1] += (1.15 - age * 1.4) * dt * speedRatio;
          arr[i * 3 + 2] += -dlx * sinY + dlz * cosY;
        }
      }
      posAttr.needsUpdate = true;
    } else {
      this.sprayPoints.visible = false;
    }

    const mistActive =
      useParticles &&
      !inTunnel &&
      playerSpeedMs > 14 &&
      (weatherParams.rainAmount > 0.12 || speedKmh > 210);
    if (mistActive) {
      this.gpuMistPoints.visible = true;
      this.gpuMistPoints.position.set(
        playerWorldX,
        getSurfaceElevationAt(playerS, playerLaneOffset),
        playerWorldZ,
      );
      this.gpuMistPoints.rotation.y = -Math.atan2(roadCenterDX(playerS), 1);
      this.gpuMistMat.uniforms.uTime.value = elapsedTime;
      this.gpuMistMat.uniforms.uSpeedMs.value = playerSpeedMs;
      this.gpuMistMat.uniforms.uRainAmount.value = weatherParams.rainAmount;
      const rainOpacity = weatherParams.rainAmount * Math.min(1, playerSpeedMs / 50) * 0.34;
      const aeroOpacity = THREE.MathUtils.clamp((speedKmh - 210) / 90, 0, 1) * 0.085;
      this.gpuMistMat.uniforms.uOpacity.value = Math.max(rainOpacity, aeroOpacity);
      this.gpuMistMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2.5);
      this.gpuMistMat.uniforms.uMistColor.value.copy(weatherParams.skyHorizon).lerp(_mistTint, 0.55);
    } else {
      this.gpuMistPoints.visible = false;
    }
  }

  public dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.groundFloorMesh.geometry.dispose();
    this.groundFloorMat.dispose();
    this.mountainRingMesh.geometry.dispose();
    this.mountainRingMat.dispose();
    this.fujiMesh.geometry.dispose();
    this.fujiMaterial.dispose();
    this.rainMat.dispose();
    this.rainLines.geometry.dispose();
    this.sprayMat.dispose();
    this.sprayPoints.geometry.dispose();
    this.windMat.dispose();
    this.windLines.geometry.dispose();
    this.gpuMistMat.dispose();
    this.gpuMistPoints.geometry.dispose();
  }
}
