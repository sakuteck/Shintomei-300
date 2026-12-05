import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EXPRESSWAY, FacilityStyleId } from '../constants';
import { TrafficArchetype } from '../../types/game';
import {
  createGantryStructure,
  createGoreNoseAssembly,
  createHamamatsuSaComplex,
  createIcExitComplex,
  createJctBranchEndGate,
  createJctOverpass,
  createKakegawaPaComplex,
  createLocalHousePrototypes,
  createLocalStorePrototypes,
  createShimizuPaComplex,
  createShizuokaSaComplex,
  createStreetLampGeos,
  createSurugaSaComplex,
  createTrafficCar,
  TrafficCarRig,
} from '../models';
import { ProceduralTexturePack } from '../textures';
import {
  TOTAL_SEGMENTS,
  createHighDetailBroadleafCrownGeo,
  createHighDetailCedarCrownGeo,
  createMergedSculptedCedarCrownGeo,
  createRibbonGeometry,
  createSculptedBroadleafCrownGeo,
  createSculptedTreeTrunkGeo,
} from './terrainProfile';

export interface GantryEntry {
  group: THREE.Group;
  sPos: number;
  lastBucket: number;
  lastMilestoneId: string;
}

export interface WorldSceneryAssets {
  roadGeo: THREE.BufferGeometry;
  oncomingRoadGeo: THREE.BufferGeometry;
  rampRoadGeo: THREE.BufferGeometry;
  plazaOverlayGeo: THREE.BufferGeometry;
  rampGuideGeo: THREE.BufferGeometry;
  goreGeo: THREE.BufferGeometry;
  islandGeo: THREE.BufferGeometry;
  islandGuardrailGeo: THREE.BufferGeometry;
  medianGeo: THREE.BufferGeometry;
  terrainLeftGeo: THREE.BufferGeometry;
  terrainRightGeo: THREE.BufferGeometry;
  guardrailLeftGeo: THREE.BufferGeometry;
  guardrailRightGeo: THREE.BufferGeometry;

  roadMaterial: THREE.MeshPhysicalMaterial;
  roadMesh: THREE.Mesh;
  oncomingMesh: THREE.Mesh;
  medianMesh: THREE.Mesh;
  terrainMaterial: THREE.MeshStandardMaterial;
  guardrailMat: THREE.MeshStandardMaterial;
  catsEyeMat: THREE.MeshStandardMaterial;
  delMat: THREE.MeshStandardMaterial;
  tunnelLightMat: THREE.MeshStandardMaterial;
  lampBulbMat: THREE.MeshStandardMaterial;

  roadShaderUniforms: {
    uUltraRoadTime: { value: number };
    uUltraRoadRain: { value: number };
    uUltraRoadFx: { value: number };
  };
  terrainShaderUniforms: {
    uUltraTerrainFx: { value: number };
  };

  tunnelPool: THREE.Group[];
  facilityPools: Map<FacilityStyleId, THREE.Group[]>;
  jctEndGate: THREE.Group;
  divergeGorePool: THREE.Group[];
  mergeGorePool: THREE.Group[];

  localSignalPool: THREE.Group[];
  localPoleMesh: THREE.InstancedMesh;
  localBuildingMeshes: THREE.InstancedMesh[];
  localStoreMeshes: THREE.InstancedMesh[];
  localStoreInteriorMeshes: THREE.InstancedMesh[];
  localStoreGlassMeshes: THREE.InstancedMesh[];
  localParkedCarPool: Array<{ kind: 'kei' | 'sedan' | 'sports' | 'truck'; rig: TrafficCarRig }>;
  crossHouseMats: THREE.MeshStandardMaterial[];

  cityFactoryMesh: THREE.InstancedMesh;
  cityMansionMesh: THREE.InstancedMesh;
  cityTowerMesh: THREE.InstancedMesh;
  farCityMesh: THREE.InstancedMesh;
  farCityMat: THREE.MeshLambertMaterial;

  gantries: GantryEntry[];
  lampPoleMesh: THREE.InstancedMesh;
  lampBulbMesh: THREE.InstancedMesh;

  treeTrunkMesh: THREE.InstancedMesh;
  treeCrownMesh: THREE.InstancedMesh;
  broadleafTrunkMesh: THREE.InstancedMesh;
  broadleafCrownMesh: THREE.InstancedMesh;
  nearTreeTrunkMesh: THREE.InstancedMesh;
  nearTreeCrownMesh: THREE.InstancedMesh;
  nearBroadleafTrunkMesh: THREE.InstancedMesh;
  nearBroadleafCrownMesh: THREE.InstancedMesh;

  catsEyeMesh: THREE.InstancedMesh;
  glarePaddleMesh: THREE.InstancedMesh;
  delineatorMesh: THREE.InstancedMesh;
  emergencyBoxMesh: THREE.InstancedMesh;
  soundBarrierMesh: THREE.InstancedMesh;
  viaductPierMesh: THREE.InstancedMesh;
  pylonMesh: THREE.InstancedMesh;
}

export function createWorldSceneryAssets(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): WorldSceneryAssets {
  const roadShaderUniforms = {
    uUltraRoadTime: { value: 0 },
    uUltraRoadRain: { value: 0 },
    uUltraRoadFx: { value: 0 },
  };
  const terrainShaderUniforms = {
    uUltraTerrainFx: { value: 0 },
  };

  // 1. Road Surface Materials
  const roadMaterial = new THREE.MeshPhysicalMaterial({
    map: textures.roadAlbedo,
    roughnessMap: textures.roadRoughness,
    normalMap: textures.roadNormalTexture,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.9,
    metalness: 0.06,
    envMapIntensity: 0.14,
    clearcoat: isSoftwareGl ? 0.0 : 0.02,
    clearcoatRoughness: 0.1,
  });
  if (!isSoftwareGl) {
    roadMaterial.customProgramCacheKey = () => 'ultra-road-pbr-v5';
    roadMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uUltraRoadTime = roadShaderUniforms.uUltraRoadTime;
      shader.uniforms.uUltraRoadRain = roadShaderUniforms.uUltraRoadRain;
      shader.uniforms.uUltraRoadFx = roadShaderUniforms.uUltraRoadFx;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vUltraWorldPos;
varying vec3 vUltraRippleX;
varying vec3 vUltraRippleZ;`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
vUltraWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vUltraRippleX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
vUltraRippleZ = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uUltraRoadTime;
uniform float uUltraRoadRain;
uniform float uUltraRoadFx;
varying vec3 vUltraWorldPos;
varying vec3 vUltraRippleX;
varying vec3 vUltraRippleZ;

float uwHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float uwNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(uwHash21(i + vec2(0.0, 0.0)), uwHash21(i + vec2(1.0, 0.0)), u.x),
    mix(uwHash21(i + vec2(0.0, 1.0)), uwHash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float uwFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 2; i++) {
    v += a * uwNoise(p);
    p *= 2.07;
    a *= 0.5;
  }
  return v;
}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
float uwPuddle = 0.0;
float uwWet = 0.0;
float uwRut = 0.0;
float uwSparkle = 0.0;
if (uUltraRoadFx > 0.5) {
  float uwCamDist = length(vViewPosition);
  float uwNearFade = 1.0 - smoothstep(14.0, 82.0, uwCamDist);
  float uwGrain = uwNoise(vUltraWorldPos.xz * 6.4);
  float uwFineAgg = uwNoise(vUltraWorldPos.xz * 19.5);
  diffuseColor.rgb *= mix(0.92, 1.08, uwGrain) * mix(1.0, mix(0.89, 1.12, uwFineAgg), uwNearFade);
  uwRut = 0.5 + 0.5 * cos(vUltraWorldPos.x * 1.68);
  uwWet = smoothstep(0.04, 0.52, uUltraRoadRain);
  if (uwWet > 0.01) {
    float uwPool = uwFbm(vUltraWorldPos.xz * vec2(0.11, 0.036));
    uwPuddle = smoothstep(0.42, 0.67, uwPool + uwRut * 0.16) * uwWet;
    vec3 sheenTint = mix(vec3(0.93, 0.98, 1.04), vec3(1.03, 0.94, 1.05), 0.5 + 0.5 * sin(uwPool * 16.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45 * sheenTint, uwPuddle * 0.92);
  } else {
    uwSparkle = smoothstep(0.91, 0.99, uwHash21(floor(vUltraWorldPos.xz * 26.0))) * uwNearFade;
    diffuseColor.rgb += vec3(0.06, 0.063, 0.068) * uwSparkle;
  }
}`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
if (uUltraRoadFx > 0.5) {
  roughnessFactor *= mix(1.0, 0.74, uwRut * (1.0 - uwWet) * 0.78);
  roughnessFactor = mix(roughnessFactor, 0.18, uwSparkle * 0.65);
  roughnessFactor = mix(roughnessFactor, 0.032, uwPuddle);
}`,
        )
        .replace(
          '#include <clearcoat_normal_fragment_maps>',
          `#include <clearcoat_normal_fragment_maps>
#ifdef USE_CLEARCOAT
if (uUltraRoadFx > 0.5 && uwPuddle > 0.05) {
  vec2 cellUv = vUltraWorldPos.xz * 2.4;
  vec2 cellId = floor(cellUv);
  vec2 cellF = fract(cellUv) - 0.5;
  float phase = uwHash21(cellId);
  float tCycle = fract(uUltraRoadTime * 1.45 + phase);
  vec2 centerOff = vec2(uwHash21(cellId + 7.1), uwHash21(cellId + 19.3)) - 0.5;
  vec2 dVec = cellF - centerOff * 0.55;
  float dist = length(dVec) + 0.0001;
  float wave = sin(dist * 34.0 - tCycle * 18.0) * exp(-dist * 5.2) * (1.0 - tCycle);
  vec2 grad = (dVec / dist) * wave * uwPuddle * 0.24;
  clearcoatNormal = normalize(clearcoatNormal + vUltraRippleX * grad.x + vUltraRippleZ * grad.y);
}
#endif`,
        )
        .replace(
          '#include <opaque_fragment>',
          `if (uUltraRoadFx > 0.5 && uwWet < 0.05) {
  float dryGrazing = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 4.5);
  outgoingLight += vec3(0.068, 0.072, 0.082) * dryGrazing * (1.0 - uwWet * 20.0);
}
#include <opaque_fragment>`,
        );
    };
  }

  const roadGeo = createRibbonGeometry(2);
  const roadMesh = new THREE.Mesh(roadGeo, roadMaterial);
  roadMesh.receiveShadow = !isSoftwareGl;
  roadMesh.frustumCulled = false;
  scene.add(roadMesh);

  const oncomingRoadGeo = createRibbonGeometry(2);
  const oncomingMesh = new THREE.Mesh(oncomingRoadGeo, roadMaterial);
  oncomingMesh.receiveShadow = !isSoftwareGl;
  oncomingMesh.frustumCulled = false;
  scene.add(oncomingMesh);

  // 1b. Dynamic Ramp / Plaza / Guide / Gore / Island Ribbons
  const rampMat = new THREE.MeshStandardMaterial({
    map: textures.rampAsphaltTexture,
    roughnessMap: textures.roadRoughness,
    normalMap: textures.roadNormalTexture,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.9,
    metalness: 0.06,
    envMapIntensity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const rampRoadGeo = createRibbonGeometry(2);
  const rampMesh = new THREE.Mesh(rampRoadGeo, rampMat);
  rampMesh.receiveShadow = !isSoftwareGl;
  rampMesh.frustumCulled = false;
  scene.add(rampMesh);

  const plazaMat = new THREE.MeshStandardMaterial({
    map: textures.saParkingTexture,
    roughness: 0.88,
    metalness: 0.05,
    envMapIntensity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const plazaOverlayGeo = createRibbonGeometry(2);
  const plazaMesh = new THREE.Mesh(plazaOverlayGeo, plazaMat);
  plazaMesh.receiveShadow = !isSoftwareGl;
  plazaMesh.frustumCulled = false;
  scene.add(plazaMesh);

  const guideMat = new THREE.MeshStandardMaterial({
    map: textures.rampGuideTexture,
    transparent: true,
    roughness: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const rampGuideGeo = createRibbonGeometry(2);
  const guideMesh = new THREE.Mesh(rampGuideGeo, guideMat);
  guideMesh.frustumCulled = false;
  scene.add(guideMesh);

  const goreMat = new THREE.MeshStandardMaterial({
    map: textures.goreChevronTexture,
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const goreGeo = createRibbonGeometry(2);
  const goreMesh = new THREE.Mesh(goreGeo, goreMat);
  goreMesh.frustumCulled = false;
  scene.add(goreMesh);

  const islandMat = new THREE.MeshStandardMaterial({
    map: textures.islandGrassTexture,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.12,
  });
  const islandGeo = createRibbonGeometry(4);
  const islandMesh = new THREE.Mesh(islandGeo, islandMat);
  islandMesh.receiveShadow = !isSoftwareGl;
  islandMesh.frustumCulled = false;
  scene.add(islandMesh);

  // 2. Concrete Median Barrier & Side Safety Parapets
  const medianGeo = createRibbonGeometry(4);
  const medianMat = new THREE.MeshStandardMaterial({
    map: textures.medianTexture,
    roughness: 0.85,
    metalness: 0.04,
    envMapIntensity: 0.15,
    side: THREE.DoubleSide,
  });
  const medianMesh = new THREE.Mesh(medianGeo, medianMat);
  medianMesh.receiveShadow = !isSoftwareGl;
  medianMesh.frustumCulled = false;
  scene.add(medianMesh);

  const guardrailMat = medianMat;
  const guardrailLeftGeo = createRibbonGeometry(4);
  const grLeft = new THREE.Mesh(guardrailLeftGeo, medianMat);
  grLeft.receiveShadow = !isSoftwareGl;
  grLeft.frustumCulled = false;
  scene.add(grLeft);

  const guardrailRightGeo = createRibbonGeometry(4);
  const grRight = new THREE.Mesh(guardrailRightGeo, medianMat);
  grRight.receiveShadow = !isSoftwareGl;
  grRight.frustumCulled = false;
  scene.add(grRight);

  const islandGuardrailGeo = createRibbonGeometry(4);
  const grIsland = new THREE.Mesh(islandGuardrailGeo, medianMat);
  grIsland.receiveShadow = !isSoftwareGl;
  grIsland.frustumCulled = false;
  scene.add(grIsland);

  // 4. Shizuoka Tea-Field Hillsides & Urban Plain Terrain
  const terrainMaterial = new THREE.MeshStandardMaterial({
    map: textures.teaTerrainTexture,
    color: 0xd0e6cb,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.1,
  });
  if (!isSoftwareGl) {
    terrainMaterial.customProgramCacheKey = () => 'ultra-terrain-pbr-v1';
    terrainMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uUltraTerrainFx = terrainShaderUniforms.uUltraTerrainFx;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vTerrainWorldPos;`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uUltraTerrainFx;
varying vec3 vTerrainWorldPos;
float utHash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float utNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(utHash(i), utHash(i + vec2(1.0, 0.0)), u.x),
    mix(utHash(i + vec2(0.0, 1.0)), utHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
if (uUltraTerrainFx > 0.5) {
  float macroPatch = utNoise(vTerrainWorldPos.xz * 0.018);
  float ridgeRow = 0.5 + 0.5 * sin(vTerrainWorldPos.z * 0.48 + macroPatch * 4.5);
  vec3 lushTea = vec3(0.80, 0.98, 0.78);
  vec3 deepPine = vec3(0.62, 0.78, 0.64);
  diffuseColor.rgb *= mix(deepPine, lushTea, mix(macroPatch, ridgeRow, 0.35));
}`,
        );
    };
  }
  const terrainLeftGeo = createRibbonGeometry(9, true);
  const terLeft = new THREE.Mesh(terrainLeftGeo, terrainMaterial);
  terLeft.receiveShadow = !isSoftwareGl;
  terLeft.frustumCulled = false;
  scene.add(terLeft);

  const terrainRightGeo = createRibbonGeometry(9, true);
  const terRight = new THREE.Mesh(terrainRightGeo, terrainMaterial);
  terRight.receiveShadow = !isSoftwareGl;
  terRight.frustumCulled = false;
  scene.add(terRight);

  // 5. Twin-Bore Tunnel Arches Pool
  const tunnelLightMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xffb347,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });
  const tunnelWallMat = new THREE.MeshStandardMaterial({
    map: textures.tunnelWallTexture,
    roughness: 0.68,
    metalness: 0.06,
    side: THREE.BackSide,
  });
  const tunnelSegLen = 23.2;
  const tunnelArchGeo = new THREE.CylinderGeometry(8.15, 8.15, tunnelSegLen, 30, 3, true, 0, Math.PI);
  tunnelArchGeo.rotateZ(Math.PI / 2);
  tunnelArchGeo.rotateY(Math.PI / 2);
  const archLGeo = tunnelArchGeo.clone().translate(-0.625, 0.25, 0);
  const archRGeo = tunnelArchGeo.clone().translate(EXPRESSWAY.ONCOMING_CENTER_X, 0.25, 0);
  // Vertical lower wall skirts (outward-pointing normals so BackSide renders inward into tunnel)
  const skirtLL = new THREE.PlaneGeometry(tunnelSegLen, 1.8);
  skirtLL.rotateY(-Math.PI / 2);
  skirtLL.translate(-0.625 - 8.14, -0.55, 0);
  const skirtLR = new THREE.PlaneGeometry(tunnelSegLen, 1.8);
  skirtLR.rotateY(Math.PI / 2);
  skirtLR.translate(-0.625 + 8.14, -0.55, 0);
  const skirtRL = new THREE.PlaneGeometry(tunnelSegLen, 1.8);
  skirtRL.rotateY(-Math.PI / 2);
  skirtRL.translate(EXPRESSWAY.ONCOMING_CENTER_X - 8.14, -0.55, 0);
  const skirtRR = new THREE.PlaneGeometry(tunnelSegLen, 1.8);
  skirtRR.rotateY(Math.PI / 2);
  skirtRR.translate(EXPRESSWAY.ONCOMING_CENTER_X + 8.14, -0.55, 0);
  const mergedTunnelArchesGeo =
    mergeGeometries([archLGeo, archRGeo, skirtLL, skirtLR, skirtRL, skirtRR], false) ?? archLGeo;
  archLGeo.dispose();
  archRGeo.dispose();
  skirtLL.dispose();
  skirtLR.dispose();
  skirtRL.dispose();
  skirtRR.dispose();
  tunnelArchGeo.dispose();

  // Solid outer rock/concrete barrel shell so tunnels look enclosed even from oblique elevated approaches
  const outerCasingMat = new THREE.MeshStandardMaterial({
    color: 0x3b4440,
    roughness: 0.94,
    metalness: 0.04,
  });
  const outerBarrelGeo = new THREE.CylinderGeometry(8.55, 8.55, tunnelSegLen, 20, 1, true, 0, Math.PI);
  outerBarrelGeo.rotateZ(Math.PI / 2);
  outerBarrelGeo.rotateY(Math.PI / 2);
  const outerL = outerBarrelGeo.clone().translate(-0.625, 0.25, 0);
  const outerR = outerBarrelGeo.clone().translate(EXPRESSWAY.ONCOMING_CENTER_X, 0.25, 0);
  const outerSkirtL = new THREE.BoxGeometry(0.45, 2.6, tunnelSegLen).translate(-9.0, -0.9, 0);
  const outerSkirtR = new THREE.BoxGeometry(0.45, 2.6, tunnelSegLen).translate(24.7, -0.9, 0);
  const mergedOuterCasingGeo =
    mergeGeometries([outerL, outerR, outerSkirtL, outerSkirtR], false) ?? outerL;
  outerBarrelGeo.dispose();
  outerL.dispose();
  outerR.dispose();
  outerSkirtL.dispose();
  outerSkirtR.dispose();

  const tunnelLightParts: THREE.BufferGeometry[] = [];
  for (const lx of [-3.1, 1.85, 13.85, 18.8]) {
    const lg = new THREE.BoxGeometry(0.42, 0.14, 6.5).toNonIndexed();
    if (lg.attributes.uv) lg.deleteAttribute('uv');
    lg.translate(lx, 7.82, 0);
    tunnelLightParts.push(lg);
  }
  const mergedTunnelLightsGeo = mergeGeometries(tunnelLightParts, false) ?? new THREE.BoxGeometry(0.42, 0.14, 6.5);
  tunnelLightParts.forEach((g) => g.dispose());

  // Solid double-walled bellmouth jet-fan ventilation assemblies anchored cleanly into the tunnel ceiling
  const jetFanMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    metalness: 0.58,
    roughness: 0.36,
  });
  const bellmouthPts: THREE.Vector2[] = [
    new THREE.Vector2(0.41, -1.04),
    new THREE.Vector2(0.47, -1.2),
    new THREE.Vector2(0.56, -1.25),
    new THREE.Vector2(0.56, -1.16),
    new THREE.Vector2(0.5, -1.05),
    new THREE.Vector2(0.5, 1.05),
    new THREE.Vector2(0.56, 1.16),
    new THREE.Vector2(0.56, 1.25),
    new THREE.Vector2(0.47, 1.2),
    new THREE.Vector2(0.41, 1.04),
    new THREE.Vector2(0.41, -1.04),
  ];
  const jetFanCowlGeo = new THREE.LatheGeometry(bellmouthPts, 20);
  jetFanCowlGeo.rotateX(Math.PI / 2);

  const hubPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.82),
    new THREE.Vector2(0.14, -0.62),
    new THREE.Vector2(0.21, -0.34),
    new THREE.Vector2(0.21, 0.44),
    new THREE.Vector2(0.14, 0.72),
    new THREE.Vector2(0.0, 0.88),
  ];
  const jetFanCoreGeo = new THREE.LatheGeometry(hubPts, 14);
  jetFanCoreGeo.rotateX(Math.PI / 2);

  const jetFanParts: THREE.BufferGeometry[] = [];
  const pushFanPart = (src: THREE.BufferGeometry) => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    jetFanParts.push(g);
  };
  for (const fanX of [-2.4, 1.15, 14.55, 18.1]) {
    const fanY = 7.12;
    const cowlClone = jetFanCowlGeo.clone().translate(fanX, fanY, 0);
    pushFanPart(cowlClone);
    cowlClone.dispose();

    const coreClone = jetFanCoreGeo.clone().translate(fanX, fanY, 0);
    pushFanPart(coreClone);
    coreClone.dispose();

    // 6 pitched axial rotor blades inside the duct
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(0.23, 0.025, 0.16);
      blade.rotateX(0.46);
      blade.translate(0.28, 0, 0);
      blade.rotateZ(ang);
      blade.translate(fanX, fanY, 0);
      pushFanPart(blade);
      blade.dispose();
    }

    // Twin structural hanger legs + saddle bracket extending to y = 8.65 so they embed into curved ceiling
    const saddle = new THREE.BoxGeometry(0.96, 0.12, 1.48).translate(fanX, 7.62, 0);
    pushFanPart(saddle);
    saddle.dispose();
    for (const sx of [-0.34, 0.34]) {
      for (const sz of [-0.52, 0.52]) {
        const strut = new THREE.BoxGeometry(0.11, 1.08, 0.12).translate(fanX + sx, 8.14, sz);
        pushFanPart(strut);
        strut.dispose();
      }
    }
    const ceilingPlate = new THREE.BoxGeometry(1.06, 0.14, 1.44).translate(fanX, 8.62, 0);
    pushFanPart(ceilingPlate);
    ceilingPlate.dispose();
  }
  jetFanCowlGeo.dispose();
  jetFanCoreGeo.dispose();
  const mergedJetFansGeo = mergeGeometries(jetFanParts, false) ?? new THREE.BoxGeometry(0.7, 0.55, 1.4);
  jetFanParts.forEach((g) => g.dispose());

  const emergencyExitGreenMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.9,
    roughness: 0.3,
  });
  const exitSignParts: THREE.BufferGeometry[] = [];
  for (const ex of [-7.95, 23.65]) {
    const g = new THREE.BoxGeometry(0.16, 0.42, 0.95).toNonIndexed();
    if (g.attributes.uv) g.deleteAttribute('uv');
    g.translate(ex, 2.35, 0);
    exitSignParts.push(g);
  }
  const mergedExitSignsGeo = mergeGeometries(exitSignParts, false) ?? new THREE.BoxGeometry(0.16, 0.42, 0.95);
  exitSignParts.forEach((g) => g.dispose());

  const portalShape = new THREE.Shape();
  portalShape.moveTo(-14.2, -2.0);
  portalShape.lineTo(-14.2, 12.6);
  portalShape.lineTo(30.5, 12.6);
  portalShape.lineTo(30.5, -2.0);
  portalShape.lineTo(24.375, -2.0);
  portalShape.lineTo(24.375, 0.25);
  portalShape.absarc(EXPRESSWAY.ONCOMING_CENTER_X, 0.25, 8.05, 0, Math.PI, false);
  portalShape.lineTo(8.275, -2.0);
  portalShape.lineTo(7.425, -2.0);
  portalShape.lineTo(7.425, 0.25);
  portalShape.absarc(-0.625, 0.25, 8.05, 0, Math.PI, false);
  portalShape.lineTo(-8.675, -2.0);
  portalShape.closePath();

  const tunnelPortalGeo = new THREE.ExtrudeGeometry(portalShape, {
    depth: 1.6,
    bevelEnabled: false,
    curveSegments: 24,
  });
  tunnelPortalGeo.translate(0, 0, -0.8);

  const portalMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
  const tunnelSignMat = new THREE.MeshStandardMaterial({
    map: textures.tunnelNameTexture,
    emissive: 0xffffff,
    emissiveMap: textures.tunnelNameTexture,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const tunnelSignGeo = new THREE.PlaneGeometry(7.8, 1.46);
  const entrySignL = tunnelSignGeo.clone().translate(-0.625, 10.65, 0.85);
  const entrySignR = tunnelSignGeo.clone().translate(EXPRESSWAY.ONCOMING_CENTER_X, 10.65, 0.85);
  const mergedEntrySignsGeo = mergeGeometries([entrySignL, entrySignR], false) ?? entrySignL;
  entrySignL.dispose();
  entrySignR.dispose();

  const exitSignPortalL = tunnelSignGeo.clone();
  exitSignPortalL.rotateY(Math.PI);
  exitSignPortalL.translate(-0.625, 10.65, -0.85);
  const exitSignPortalR = tunnelSignGeo.clone();
  exitSignPortalR.rotateY(Math.PI);
  exitSignPortalR.translate(EXPRESSWAY.ONCOMING_CENTER_X, 10.65, -0.85);
  const mergedExitPortalSignsGeo = mergeGeometries([exitSignPortalL, exitSignPortalR], false) ?? exitSignPortalL;
  exitSignPortalL.dispose();
  exitSignPortalR.dispose();
  tunnelSignGeo.dispose();

  const centerPierGeo = new THREE.BoxGeometry(0.98, 6.2, 23.0);
  const tunnelEndCapGeo = new THREE.PlaneGeometry(36, 12);
  const tunnelEndCapMat = new THREE.MeshBasicMaterial({ color: 0x070b11, side: THREE.DoubleSide });

  const tunnelPool: THREE.Group[] = [];
  for (let i = 0; i < 44; i++) {
    const tGroup = new THREE.Group();
    tGroup.rotation.order = 'YXZ';

    tGroup.add(new THREE.Mesh(mergedTunnelArchesGeo, tunnelWallMat));
    tGroup.add(new THREE.Mesh(mergedOuterCasingGeo, outerCasingMat));
    tGroup.add(new THREE.Mesh(mergedTunnelLightsGeo, tunnelLightMat));

    if (i % 2 === 0) {
      tGroup.add(new THREE.Mesh(mergedJetFansGeo, jetFanMat));
      tGroup.add(new THREE.Mesh(mergedExitSignsGeo, emergencyExitGreenMat));
    }

    const centerPier = new THREE.Mesh(centerPierGeo, portalMat);
    centerPier.position.set(EXPRESSWAY.MEDIAN_X, 2.6, 0);
    tGroup.add(centerPier);

    const endCap = new THREE.Mesh(tunnelEndCapGeo, tunnelEndCapMat);
    endCap.position.set(EXPRESSWAY.MEDIAN_X, 4.4, -10.8);
    endCap.visible = false;
    tGroup.add(endCap);
    tGroup.userData.tunnelEndCap = endCap;

    const portalEntry = new THREE.Group();
    portalEntry.position.set(0, 0, 10);
    portalEntry.add(new THREE.Mesh(tunnelPortalGeo, portalMat));
    portalEntry.add(new THREE.Mesh(mergedEntrySignsGeo, tunnelSignMat));
    portalEntry.visible = false;
    tGroup.add(portalEntry);
    tGroup.userData.portalEntry = portalEntry;

    const portalExit = new THREE.Group();
    portalExit.position.set(0, 0, -10);
    portalExit.add(new THREE.Mesh(tunnelPortalGeo, portalMat));
    portalExit.add(new THREE.Mesh(mergedExitPortalSignsGeo, tunnelSignMat));
    portalExit.visible = false;
    tGroup.add(portalExit);
    tGroup.userData.portalExit = portalExit;

    tGroup.visible = false;
    scene.add(tGroup);
    tunnelPool.push(tGroup);
  }

  // 6. Bespoke SA, PA, IC & JCT 3D Landmark Complexes + Gore Nose Assemblies
  const buildFacility = (styleId: FacilityStyleId): THREE.Group => {
    switch (styleId) {
      case 'suruga-sa':
        return createSurugaSaComplex(textures);
      case 'shimizu-pa':
        return createShimizuPaComplex(textures);
      case 'shizuoka-sa':
        return createShizuokaSaComplex(textures);
      case 'kakegawa-pa':
        return createKakegawaPaComplex(textures);
      case 'hamamatsu-sa':
        return createHamamatsuSaComplex(textures);
      case 'ic-exit':
        return createIcExitComplex(textures);
      case 'jct-3way':
        return createJctOverpass(textures, '3way');
      case 'jct-4way':
      default:
        return createJctOverpass(textures, '4way');
    }
  };

  const poolSizes: Record<FacilityStyleId, number> = {
    'jct-3way': 1,
    'jct-4way': 2,
    'ic-exit': 2,
    'suruga-sa': 1,
    'shimizu-pa': 1,
    'shizuoka-sa': 1,
    'kakegawa-pa': 1,
    'hamamatsu-sa': 1,
  };

  const facilityPools = new Map<FacilityStyleId, THREE.Group[]>();
  (Object.keys(poolSizes) as FacilityStyleId[]).forEach((styleId) => {
    const count = poolSizes[styleId];
    const pool: THREE.Group[] = [];
    for (let i = 0; i < count; i++) {
      const grp = buildFacility(styleId);
      grp.visible = false;
      scene.add(grp);
      pool.push(grp);
    }
    facilityPools.set(styleId, pool);
  });

  const divergeGorePool: THREE.Group[] = [];
  const mergeGorePool: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const dg = createGoreNoseAssembly(textures, 'diverge');
    dg.visible = false;
    scene.add(dg);
    divergeGorePool.push(dg);

    const mg = createGoreNoseAssembly(textures, 'merge');
    mg.visible = false;
    scene.add(mg);
    mergeGorePool.push(mg);
  }

  const jctEndGate = createJctBranchEndGate(textures);
  jctEndGate.visible = false;
  scene.add(jctEndGate);

  // 6b. Japanese Local Road Scenery + Full 3D Turnable Cross-Street Intersections
  const sigSteelMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, metalness: 0.45, roughness: 0.4 });
  const sigDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const sigGreenLed = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 3.2,
  });
  const sigRedLed = new THREE.MeshStandardMaterial({
    color: 0x450a0a,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
  });
  const sigRedActiveLed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 3.0,
  });
  const sigAmberLed = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.2,
  });
  const crossStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const crossRoadMat = new THREE.MeshStandardMaterial({
    map: textures.localRoadAlbedo,
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 0.14,
  });
  const crossDeckMat = new THREE.MeshStandardMaterial({
    color: 0x2b303a,
    roughness: 0.88,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const crossCurbMat = new THREE.MeshStandardMaterial({
    map: textures.medianTexture,
    roughness: 0.85,
    metalness: 0.04,
  });
  const endGateBarMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });

  const makeCrossArmRoadGeo = (lenM: number, widthM: number, flipDir: boolean): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(widthM, lenM);
    g.rotateX(-Math.PI / 2);
    g.rotateY(flipDir ? -Math.PI / 2 : Math.PI / 2);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const vRepeats = lenM / 20;
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, uv.getX(k), uv.getY(k) * vRepeats);
    }
    return g;
  };
  const crossRoadArmLGeo = makeCrossArmRoadGeo(210, 13.5, false);
  const crossRoadArmRGeo = makeCrossArmRoadGeo(210, 13.5, true);
  const crossDeckBoxGeo = new THREE.PlaneGeometry(15.2, 13.6);
  crossDeckBoxGeo.rotateX(-Math.PI / 2);
  const crossCurbGeo = new THREE.BoxGeometry(208, 0.34, 0.28);
  const stopBarMainGeo = new THREE.PlaneGeometry(4.8, 0.55);
  stopBarMainGeo.rotateX(-Math.PI / 2);
  const stopBarCrossGeo = new THREE.PlaneGeometry(0.55, 4.8);
  stopBarCrossGeo.rotateX(-Math.PI / 2);
  const zebraMainGeo = new THREE.PlaneGeometry(0.62, 3.2);
  zebraMainGeo.rotateX(-Math.PI / 2);
  const zebraCrossGeo = new THREE.PlaneGeometry(3.2, 0.62);
  zebraCrossGeo.rotateX(-Math.PI / 2);

  const utilParts: THREE.BufferGeometry[] = [];
  const uPole = new THREE.CylinderGeometry(0.14, 0.21, 9.2, 8);
  uPole.translate(0, 4.6, 0);
  utilParts.push(uPole.index ? uPole.toNonIndexed() : uPole);
  const uArm = new THREE.BoxGeometry(2.1, 0.12, 0.14);
  uArm.translate(0, 8.65, 0);
  utilParts.push(uArm.index ? uArm.toNonIndexed() : uArm);
  const uTrans = new THREE.CylinderGeometry(0.24, 0.24, 0.72, 8);
  uTrans.translate(0.32, 7.35, 0);
  utilParts.push(uTrans.index ? uTrans.toNonIndexed() : uTrans);
  utilParts.forEach((g) => {
    if (g.attributes.uv) g.deleteAttribute('uv');
  });
  const mergedPoleGeo = mergeGeometries(utilParts, false) ?? uPole;
  utilParts.forEach((g) => g.dispose());
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xc2c9d1, roughness: 0.78 });
  const localPoleMesh = new THREE.InstancedMesh(mergedPoleGeo, poleMat, 80);
  localPoleMesh.userData.maxCount = 80;
  localPoleMesh.frustumCulled = false;
  localPoleMesh.visible = false;
  scene.add(localPoleMesh);

  const houseProtos = createLocalHousePrototypes();
  const storeProtos = createLocalStorePrototypes();

  const buildCrossHouseRowGeo = (
    proto: THREE.BufferGeometry,
    lots: Array<{ x: number; z: number; ry: number }>,
  ): THREE.BufferGeometry => {
    const pieces: THREE.BufferGeometry[] = [];
    for (const lot of lots) {
      const g = proto.clone();
      g.rotateY(lot.ry);
      g.translate(lot.x, -0.05, lot.z);
      pieces.push(g);
    }
    const merged = mergeGeometries(pieces, false) ?? proto.clone();
    pieces.forEach((p) => {
      if (p !== merged) p.dispose();
    });
    return merged;
  };

  const crossModernGeo = buildCrossHouseRowGeo(houseProtos.modern, [
    { x: -38, z: -15.4, ry: -Math.PI / 2 },
    { x: -102, z: 15.2, ry: Math.PI / 2 },
    { x: -170, z: -15.2, ry: -Math.PI / 2 },
    { x: 40, z: 15.2, ry: Math.PI / 2 },
    { x: 112, z: -15.6, ry: -Math.PI / 2 },
    { x: 176, z: 15.2, ry: Math.PI / 2 },
  ]);
  const crossTradGeo = buildCrossHouseRowGeo(houseProtos.trad, [
    { x: -54, z: -15.4, ry: -Math.PI / 2 },
    { x: -118, z: -15.6, ry: -Math.PI / 2 },
    { x: -186, z: -15.2, ry: -Math.PI / 2 },
    { x: 56, z: 15.4, ry: Math.PI / 2 },
    { x: 128, z: 15.6, ry: Math.PI / 2 },
  ]);
  const crossShopGeo = buildCrossHouseRowGeo(houseProtos.shop, [
    { x: -22, z: 15.2, ry: Math.PI / 2 },
    { x: -192, z: 15.2, ry: Math.PI / 2 },
    { x: 22, z: -15.4, ry: -Math.PI / 2 },
    { x: 192, z: -15.4, ry: -Math.PI / 2 },
  ]);
  const crossHippedGeo = buildCrossHouseRowGeo(houseProtos.hipped, [
    { x: -70, z: 15.2, ry: Math.PI / 2 },
    { x: -136, z: -15.2, ry: -Math.PI / 2 },
    { x: 74, z: -15.2, ry: -Math.PI / 2 },
    { x: 144, z: 15.2, ry: Math.PI / 2 },
  ]);
  const crossCubeGeo = buildCrossHouseRowGeo(houseProtos.cube, [
    { x: -86, z: -15.2, ry: -Math.PI / 2 },
    { x: -152, z: 15.4, ry: Math.PI / 2 },
    { x: 92, z: 15.2, ry: Math.PI / 2 },
    { x: 160, z: -15.2, ry: -Math.PI / 2 },
  ]);
  const crossApartGeo = buildCrossHouseRowGeo(houseProtos.apart, [
    { x: -46, z: 15.4, ry: Math.PI / 2 },
    { x: -132, z: 15.4, ry: Math.PI / 2 },
    { x: 46, z: -15.4, ry: -Math.PI / 2 },
    { x: 136, z: -15.4, ry: -Math.PI / 2 },
  ]);
  const crossModernMat = new THREE.MeshStandardMaterial({
    map: textures.localHouseModernTexture,
    emissive: 0xffffff,
    emissiveMap: textures.localHouseModernEmissive,
    emissiveIntensity: 0,
    roughness: 0.78,
  });
  const crossTradMat = new THREE.MeshStandardMaterial({
    map: textures.localHouseTradTexture,
    emissive: 0xffffff,
    emissiveMap: textures.localHouseTradEmissive,
    emissiveIntensity: 0,
    roughness: 0.78,
  });
  const crossShopMat = new THREE.MeshStandardMaterial({
    map: textures.localHouseShopTexture,
    emissive: 0xffffff,
    emissiveMap: textures.localHouseShopEmissive,
    emissiveIntensity: 0,
    roughness: 0.78,
  });
  const crossHippedMat = new THREE.MeshStandardMaterial({
    map: textures.localHouseHippedTexture,
    emissive: 0xffffff,
    emissiveMap: textures.localHouseHippedEmissive,
    emissiveIntensity: 0,
    roughness: 0.78,
  });
  const crossCubeMat = new THREE.MeshStandardMaterial({
    map: textures.localHouseCubeTexture,
    emissive: 0xffffff,
    emissiveMap: textures.localHouseCubeEmissive,
    emissiveIntensity: 0,
    roughness: 0.75,
  });
  const crossApartMat = new THREE.MeshStandardMaterial({
    map: textures.localHouseApartTexture,
    emissive: 0xffffff,
    emissiveMap: textures.localHouseApartEmissive,
    emissiveIntensity: 0,
    roughness: 0.8,
  });
  const crossHouseMats: THREE.MeshStandardMaterial[] = [
    crossModernMat,
    crossTradMat,
    crossShopMat,
    crossHippedMat,
    crossCubeMat,
    crossApartMat,
  ];

  const crossArmL = crossRoadArmLGeo.clone().translate(-112.75, 0.008, 0);
  const crossArmR = crossRoadArmRGeo.clone().translate(112.25, 0.008, 0);
  const mergedCrossArmsGeo = mergeGeometries([crossArmL, crossArmR], false) ?? crossArmL;
  crossArmL.dispose();
  crossArmR.dispose();
  crossRoadArmLGeo.dispose();
  crossRoadArmRGeo.dispose();

  const crossCurbParts: THREE.BufferGeometry[] = [];
  for (const cz of [-5.5, 5.5]) {
    crossCurbParts.push(crossCurbGeo.clone().translate(-112.0, 0.14, cz));
    crossCurbParts.push(crossCurbGeo.clone().translate(111.5, 0.14, cz));
  }
  const mergedCrossCurbsGeo = mergeGeometries(crossCurbParts, false) ?? crossCurbGeo;
  crossCurbParts.forEach((g) => g.dispose());
  crossCurbGeo.dispose();

  const sigSteelParts: THREE.BufferGeometry[] = [];
  const sigDarkParts: THREE.BufferGeometry[] = [];
  const sigGreenParts: THREE.BufferGeometry[] = [];
  const sigRedInactiveParts: THREE.BufferGeometry[] = [];
  const sigRedActiveParts: THREE.BufferGeometry[] = [];
  const sigAmberParts: THREE.BufferGeometry[] = [];
  const pushSigCornerPart = (
    dst: THREE.BufferGeometry[],
    src: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    rotY: number,
    px: number,
    pz: number,
  ) => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    g.translate(lx, ly, lz);
    if (rotY) g.rotateY(rotY);
    g.translate(px, 0, pz);
    dst.push(g);
  };

  const signalCorners: Array<{ px: number; pz: number; armLen: number; rotY: number }> = [
    { px: -7.2, pz: -6.8, armLen: 7.4, rotY: 0 },
    { px: 6.7, pz: 6.8, armLen: 7.4, rotY: Math.PI },
    { px: -7.2, pz: 6.8, armLen: 6.8, rotY: Math.PI / 2 },
    { px: 6.7, pz: -6.8, armLen: 6.8, rotY: -Math.PI / 2 },
  ];
  const sigPoleGeo = new THREE.CylinderGeometry(0.15, 0.21, 6.4, 8);
  const sigHousingGeo = new THREE.BoxGeometry(1.65, 0.54, 0.42);
  const sigArrowBoxGeo = new THREE.BoxGeometry(0.95, 0.44, 0.34);
  const sigLensGeo = new THREE.CircleGeometry(0.16, 12);
  const sigArrowLensGeo = new THREE.CircleGeometry(0.14, 10);

  for (let scIdx = 0; scIdx < signalCorners.length; scIdx++) {
    const sc = signalCorners[scIdx];
    pushSigCornerPart(sigSteelParts, sigPoleGeo, 0, 3.2, 0, sc.rotY, sc.px, sc.pz);

    const armGeo = new THREE.CylinderGeometry(0.1, 0.13, sc.armLen, 8);
    armGeo.rotateZ(-Math.PI / 2);
    pushSigCornerPart(sigSteelParts, armGeo, sc.armLen * 0.5, 5.8, 0, sc.rotY, sc.px, sc.pz);
    armGeo.dispose();

    pushSigCornerPart(sigDarkParts, sigHousingGeo, sc.armLen * 0.62, 5.8, 0.12, sc.rotY, sc.px, sc.pz);

    const isCrossAxis = scIdx >= 2;
    pushSigCornerPart(
      isCrossAxis ? sigRedInactiveParts : sigGreenParts,
      sigLensGeo,
      sc.armLen * 0.62 - 0.5,
      5.8,
      0.34,
      sc.rotY,
      sc.px,
      sc.pz,
    );
    pushSigCornerPart(sigAmberParts, sigLensGeo, sc.armLen * 0.62, 5.8, 0.34, sc.rotY, sc.px, sc.pz);
    pushSigCornerPart(
      isCrossAxis ? sigRedActiveParts : sigRedInactiveParts,
      sigLensGeo,
      sc.armLen * 0.62 + 0.5,
      5.8,
      0.34,
      sc.rotY,
      sc.px,
      sc.pz,
    );

    if (!isCrossAxis) {
      pushSigCornerPart(sigDarkParts, sigArrowBoxGeo, sc.armLen * 0.62, 5.22, 0.12, sc.rotY, sc.px, sc.pz);
      pushSigCornerPart(sigGreenParts, sigArrowLensGeo, sc.armLen * 0.62 - 0.24, 5.22, 0.3, sc.rotY, sc.px, sc.pz);
      pushSigCornerPart(sigGreenParts, sigArrowLensGeo, sc.armLen * 0.62 + 0.24, 5.22, 0.3, sc.rotY, sc.px, sc.pz);
    }
  }
  sigPoleGeo.dispose();
  sigHousingGeo.dispose();
  sigArrowBoxGeo.dispose();
  sigLensGeo.dispose();
  sigArrowLensGeo.dispose();

  const endGateBarParts: THREE.BufferGeometry[] = [];
  const endGateBarGeo = new THREE.BoxGeometry(0.42, 0.85, 11.4);
  const endGatePostGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.5, 8);
  for (const endX of [-211.5, 211.0]) {
    const barG = endGateBarGeo.toNonIndexed();
    if (barG.attributes.uv) barG.deleteAttribute('uv');
    barG.translate(endX, 0.9, 0);
    endGateBarParts.push(barG);
    for (const bz of [-4.2, 0, 4.2]) {
      const postG = endGatePostGeo.toNonIndexed();
      if (postG.attributes.uv) postG.deleteAttribute('uv');
      postG.translate(endX, 0.75, bz);
      sigSteelParts.push(postG);
    }
  }
  endGateBarGeo.dispose();
  endGatePostGeo.dispose();

  const mergeSigParts = (parts: THREE.BufferGeometry[]) => {
    const m = mergeGeometries(parts, false) ?? parts[0];
    parts.forEach((p) => {
      if (p !== m) p.dispose();
    });
    return m;
  };
  const mergedSigSteelGeo = mergeSigParts(sigSteelParts);
  const mergedSigDarkGeo = mergeSigParts(sigDarkParts);
  const mergedSigGreenGeo = mergeSigParts(sigGreenParts);
  const mergedSigRedInactiveGeo = mergeSigParts(sigRedInactiveParts);
  const mergedSigRedActiveGeo = mergeSigParts(sigRedActiveParts);
  const mergedSigAmberGeo = mergeSigParts(sigAmberParts);
  const mergedEndGateBarGeo = mergeSigParts(endGateBarParts);

  const crossStripeParts: THREE.BufferGeometry[] = [
    stopBarMainGeo.clone().translate(-2.85, 0.032, 8.6),
    stopBarMainGeo.clone().translate(2.35, 0.032, -8.6),
    stopBarCrossGeo.clone().translate(-10.2, 0.032, 2.7),
    stopBarCrossGeo.clone().translate(9.7, 0.032, -2.7),
  ];
  for (const cz of [-6.4, 6.4]) {
    for (let zIdx = 0; zIdx < 8; zIdx++) {
      crossStripeParts.push(zebraMainGeo.clone().translate(-4.8 + zIdx * 1.3, 0.032, cz));
    }
  }
  for (const cxPos of [-8.4, 7.9]) {
    for (let zIdx = 0; zIdx < 7; zIdx++) {
      crossStripeParts.push(zebraCrossGeo.clone().translate(cxPos, 0.032, -4.0 + zIdx * 1.33));
    }
  }
  const mergedCrossStripesGeo = mergeGeometries(crossStripeParts, false) ?? stopBarMainGeo;
  crossStripeParts.forEach((g) => g.dispose());
  stopBarMainGeo.dispose();
  stopBarCrossGeo.dispose();
  zebraMainGeo.dispose();
  zebraCrossGeo.dispose();

  const localSignalPool: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const sigGrp = new THREE.Group();

    sigGrp.add(new THREE.Mesh(mergedCrossArmsGeo, crossRoadMat));
    const centerApron = new THREE.Mesh(crossDeckBoxGeo, crossDeckMat);
    centerApron.position.set(-0.25, 0.015, 0);
    sigGrp.add(centerApron);
    sigGrp.add(new THREE.Mesh(mergedCrossCurbsGeo, crossCurbMat));
    sigGrp.add(new THREE.Mesh(mergedSigSteelGeo, sigSteelMat));
    sigGrp.add(new THREE.Mesh(mergedSigDarkGeo, sigDarkMat));
    sigGrp.add(new THREE.Mesh(mergedSigGreenGeo, sigGreenLed));
    sigGrp.add(new THREE.Mesh(mergedSigRedInactiveGeo, sigRedLed));
    sigGrp.add(new THREE.Mesh(mergedSigRedActiveGeo, sigRedActiveLed));
    sigGrp.add(new THREE.Mesh(mergedSigAmberGeo, sigAmberLed));
    sigGrp.add(new THREE.Mesh(mergedCrossStripesGeo, crossStripeMat));
    sigGrp.add(new THREE.Mesh(mergedEndGateBarGeo, endGateBarMat));

    // Cross-street houses lining left & right arms (all 6 archetypes)
    sigGrp.add(new THREE.Mesh(crossModernGeo, crossModernMat));
    sigGrp.add(new THREE.Mesh(crossTradGeo, crossTradMat));
    sigGrp.add(new THREE.Mesh(crossShopGeo, crossShopMat));
    sigGrp.add(new THREE.Mesh(crossHippedGeo, crossHippedMat));
    sigGrp.add(new THREE.Mesh(crossCubeGeo, crossCubeMat));
    sigGrp.add(new THREE.Mesh(crossApartGeo, crossApartMat));

    sigGrp.visible = false;
    scene.add(sigGrp);
    localSignalPool.push(sigGrp);
  }

  const buildLocalArchMesh = (
    merged: THREE.BufferGeometry,
    tex: THREE.CanvasTexture,
    emissiveTex: THREE.CanvasTexture,
    count: number,
    tintFn: (i: number, c: THREE.Color) => void,
  ): THREE.InstancedMesh => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: emissiveTex,
      emissiveIntensity: 0,
      roughness: 0.78,
      metalness: 0.08,
      envMapIntensity: 0.25,
    });
    const mesh = new THREE.InstancedMesh(merged, mat, count);
    mesh.userData.maxCount = count;
    mesh.frustumCulled = false;
    mesh.visible = false;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      tintFn(i, c);
      mesh.setColorAt(i, c);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    return mesh;
  };

  const localBuildingMeshes: THREE.InstancedMesh[] = [
    buildLocalArchMesh(
      houseProtos.modern,
      textures.localHouseModernTexture,
      textures.localHouseModernEmissive,
      48,
      (i, c) => {
        c.setHSL(0.08 + ((i * 5) % 4) * 0.015, 0.06, 0.91 + ((i * 7) % 3) * 0.03);
      },
    ),
    buildLocalArchMesh(
      houseProtos.trad,
      textures.localHouseTradTexture,
      textures.localHouseTradEmissive,
      48,
      (i, c) => {
        c.setHSL(0.09 + ((i * 3) % 4) * 0.012, 0.07, 0.89 + ((i * 5) % 4) * 0.03);
      },
    ),
    buildLocalArchMesh(
      houseProtos.shop,
      textures.localHouseShopTexture,
      textures.localHouseShopEmissive,
      48,
      (i, c) => {
        c.setHSL(0.04 + ((i * 11) % 5) * 0.1, 0.07, 0.91 + ((i * 3) % 3) * 0.03);
      },
    ),
    buildLocalArchMesh(
      houseProtos.hipped,
      textures.localHouseHippedTexture,
      textures.localHouseHippedEmissive,
      48,
      (i, c) => {
        c.setHSL(0.08 + ((i * 7) % 4) * 0.02, 0.06, 0.9 + ((i * 3) % 4) * 0.025);
      },
    ),
    buildLocalArchMesh(
      houseProtos.cube,
      textures.localHouseCubeTexture,
      textures.localHouseCubeEmissive,
      48,
      (i, c) => {
        c.setHSL(0.58 + ((i * 5) % 3) * 0.04, 0.04, 0.92 + ((i * 3) % 3) * 0.025);
      },
    ),
    buildLocalArchMesh(
      houseProtos.apart,
      textures.localHouseApartTexture,
      textures.localHouseApartEmissive,
      36,
      (i, c) => {
        c.setHSL(0.08 + ((i * 3) % 4) * 0.025, 0.06, 0.9 + ((i * 5) % 3) * 0.03);
      },
    ),
  ];

  const buildLocalStoreMesh = (
    proto: THREE.BufferGeometry,
    albedo: THREE.CanvasTexture,
    emissive: THREE.CanvasTexture,
    maxCount = 6,
  ): THREE.InstancedMesh => {
    const mat = new THREE.MeshStandardMaterial({
      map: albedo,
      emissive: 0xffffff,
      emissiveMap: emissive,
      emissiveIntensity: 0.05,
      roughness: 0.72,
      metalness: 0.08,
      envMapIntensity: 0.25,
    });
    const mesh = new THREE.InstancedMesh(proto, mat, maxCount);
    mesh.userData.maxCount = maxCount;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };

  const localStoreMeshes: THREE.InstancedMesh[] = [
    buildLocalStoreMesh(storeProtos.supermarket.exterior, textures.storeSupermarketAlbedo, textures.storeSupermarketEmissive, 6),
    buildLocalStoreMesh(storeProtos.konbini.exterior, textures.storeKonbiniAlbedo, textures.storeKonbiniEmissive, 6),
    buildLocalStoreMesh(storeProtos.famires.exterior, textures.storeFamiresAlbedo, textures.storeFamiresEmissive, 6),
    buildLocalStoreMesh(storeProtos.gasStation.exterior, textures.storeGasStationAlbedo, textures.storeGasStationEmissive, 6),
    buildLocalStoreMesh(storeProtos.drugstore.exterior, textures.storeDrugstoreAlbedo, textures.storeDrugstoreEmissive, 6),
  ];

  const storeInteriorMat = new THREE.MeshStandardMaterial({
    map: textures.storeInteriorAlbedo,
    emissive: 0xffffff,
    emissiveMap: textures.storeInteriorEmissive,
    emissiveIntensity: 0.65,
    roughness: 0.56,
    metalness: 0.06,
    envMapIntensity: 0.28,
  });
  const storeGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.26,
    roughness: 0.08,
    metalness: 0.25,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const buildSharedStoreLayerMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    maxCount = 6,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    mesh.userData.maxCount = maxCount;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };

  const localStoreInteriorMeshes: THREE.InstancedMesh[] = [
    buildSharedStoreLayerMesh(storeProtos.supermarket.interior, storeInteriorMat, 6),
    buildSharedStoreLayerMesh(storeProtos.konbini.interior, storeInteriorMat, 6),
    buildSharedStoreLayerMesh(storeProtos.famires.interior, storeInteriorMat, 6),
    buildSharedStoreLayerMesh(storeProtos.gasStation.interior, storeInteriorMat, 6),
    buildSharedStoreLayerMesh(storeProtos.drugstore.interior, storeInteriorMat, 6),
  ];
  const localStoreGlassMeshes: THREE.InstancedMesh[] = [
    buildSharedStoreLayerMesh(storeProtos.supermarket.glass, storeGlassMat, 6),
    buildSharedStoreLayerMesh(storeProtos.konbini.glass, storeGlassMat, 6),
    buildSharedStoreLayerMesh(storeProtos.famires.glass, storeGlassMat, 6),
    buildSharedStoreLayerMesh(storeProtos.gasStation.glass, storeGlassMat, 6),
    buildSharedStoreLayerMesh(storeProtos.drugstore.glass, storeGlassMat, 6),
  ];

  const localParkedCarPool: Array<{ kind: 'kei' | 'sedan' | 'sports' | 'truck'; rig: TrafficCarRig }> = [];
  const parkedPoolPlan: Array<{
    kind: 'kei' | 'sedan' | 'sports';
    arch: TrafficArchetype;
    count: number;
  }> = [
    { kind: 'sedan', arch: TrafficArchetype.Sedan, count: 16 },
    { kind: 'kei', arch: TrafficArchetype.KeiWagon, count: 14 },
    { kind: 'sports', arch: TrafficArchetype.SportsCoupe, count: 4 },
  ];
  for (const plan of parkedPoolPlan) {
    for (let i = 0; i < plan.count; i++) {
      const rig = createTrafficCar(plan.arch, 0xf1f5f9, textures, true);
      rig.root.visible = false;
      scene.add(rig.root);
      localParkedCarPool.push({ kind: plan.kind, rig });
    }
  }

  // 6c. Japanese Urban Corridor City Skyline (Multi-tier high-poly architectural massing)
  const buildUvCityGeo = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const clean = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    const merged = mergeGeometries(clean, false) ?? clean[0];
    clean.forEach((g) => g.dispose());
    return merged;
  };

  const facPodium = new THREE.BoxGeometry(18.6, 2.8, 24.6);
  facPodium.translate(0, 1.4, 0);
  const facHall = new THREE.BoxGeometry(17.8, 7.2, 23.6);
  facHall.translate(0, 6.4, 0);
  const facMonitor1 = new THREE.BoxGeometry(13.5, 1.5, 4.4);
  facMonitor1.translate(0, 10.75, -5.2);
  const facMonitor2 = new THREE.BoxGeometry(13.5, 1.5, 4.4);
  facMonitor2.translate(0, 10.75, 4.8);
  const facStack1 = new THREE.CylinderGeometry(0.65, 0.85, 5.2, 12);
  facStack1.translate(-5.8, 12.6, -7.2);
  const facStack2 = new THREE.CylinderGeometry(0.65, 0.85, 4.4, 12);
  facStack2.translate(-5.8, 12.2, -4.6);
  const facCanopy = new THREE.BoxGeometry(3.2, 0.35, 16.5);
  facCanopy.translate(10.1, 4.2, 0);
  const facGeo = buildUvCityGeo([facPodium, facHall, facMonitor1, facMonitor2, facStack1, facStack2, facCanopy]);
  const facMat = new THREE.MeshStandardMaterial({
    map: textures.urbanFactoryTexture,
    emissive: 0xffffff,
    emissiveMap: textures.urbanFactoryEmissive,
    emissiveIntensity: 0,
    roughness: 0.72,
    metalness: 0.18,
  });
  const cityFactoryMesh = new THREE.InstancedMesh(facGeo, facMat, 96);
  cityFactoryMesh.userData.maxCount = 96;
  cityFactoryMesh.frustumCulled = false;
  const cityTint = new THREE.Color(0xd9e0e8);
  for (let i = 0; i < 96; i++) {
    cityFactoryMesh.setColorAt(i, cityTint);
  }
  if (cityFactoryMesh.instanceColor) cityFactoryMesh.instanceColor.needsUpdate = true;
  scene.add(cityFactoryMesh);

  const manPodium = new THREE.BoxGeometry(14.8, 4.8, 15.8);
  manPodium.translate(0, 2.4, 0);
  const manBody = new THREE.BoxGeometry(14.0, 19.8, 15.0);
  manBody.translate(0, 14.7, 0);
  const manCornice = new THREE.BoxGeometry(14.6, 0.75, 15.6);
  manCornice.translate(0, 24.9, 0);
  const manPent = new THREE.BoxGeometry(6.8, 3.4, 7.2);
  manPent.translate(0, 26.9, 0);
  const manHvac = new THREE.BoxGeometry(2.8, 1.4, 2.6);
  manHvac.translate(-3.6, 25.9, -2.8);
  const manGeo = buildUvCityGeo([manPodium, manBody, manCornice, manPent, manHvac]);
  const manMat = new THREE.MeshStandardMaterial({
    map: textures.urbanMansionTexture,
    emissive: 0xffffff,
    emissiveMap: textures.urbanMansionEmissive,
    emissiveIntensity: 0,
    roughness: 0.65,
    metalness: 0.08,
  });
  const cityMansionMesh = new THREE.InstancedMesh(manGeo, manMat, 110);
  cityMansionMesh.userData.maxCount = 110;
  cityMansionMesh.frustumCulled = false;
  cityTint.setHex(0xebe6df);
  for (let i = 0; i < 110; i++) {
    cityMansionMesh.setColorAt(i, cityTint);
  }
  if (cityMansionMesh.instanceColor) cityMansionMesh.instanceColor.needsUpdate = true;
  scene.add(cityMansionMesh);

  const towPodium = new THREE.BoxGeometry(20.6, 6.4, 20.6);
  towPodium.translate(0, 3.2, 0);
  const towLower = new THREE.BoxGeometry(18.2, 27.5, 18.2);
  towLower.translate(0, 20.15, 0);
  const towSetback = new THREE.BoxGeometry(14.6, 11.8, 14.6);
  towSetback.translate(0, 39.8, 0);
  const towCrownRing = new THREE.BoxGeometry(15.2, 1.25, 15.2);
  towCrownRing.translate(0, 46.2, 0);
  const towPent = new THREE.BoxGeometry(9.6, 4.2, 9.6);
  towPent.translate(0, 48.9, 0);
  const towMast1 = new THREE.CylinderGeometry(0.18, 0.36, 7.5, 8);
  towMast1.translate(2.4, 54.6, 0);
  const towMast2 = new THREE.CylinderGeometry(0.15, 0.28, 5.4, 8);
  towMast2.translate(-2.4, 53.6, 0);
  const towGeo = buildUvCityGeo([towPodium, towLower, towSetback, towCrownRing, towPent, towMast1, towMast2]);
  const towMat = new THREE.MeshStandardMaterial({
    map: textures.urbanTowerTexture,
    emissive: 0xffffff,
    emissiveMap: textures.urbanTowerEmissive,
    emissiveIntensity: 0,
    roughness: 0.28,
    metalness: 0.45,
  });
  const cityTowerMesh = new THREE.InstancedMesh(towGeo, towMat, 72);
  cityTowerMesh.userData.maxCount = 72;
  cityTowerMesh.frustumCulled = false;
  cityTint.setHex(0xd6e1ee);
  for (let i = 0; i < 72; i++) {
    cityTowerMesh.setColorAt(i, cityTint);
  }
  if (cityTowerMesh.instanceColor) cityTowerMesh.instanceColor.needsUpdate = true;
  scene.add(cityTowerMesh);

  // Ultra-lightweight Far Skyline Horizon LOD (12 triangles per tower, Lambert shading, lazy 50m updates)
  const farCityGeo = new THREE.BoxGeometry(1, 1, 1);
  farCityGeo.translate(0, 0.5, 0);
  const farUv = farCityGeo.attributes.uv as THREE.BufferAttribute;
  // Map +Y top & -Y bottom faces (vertices 8..15) onto unlit concrete roof strip (v = 0.985)
  for (let vi = 8; vi < 16; vi++) {
    farUv.setXY(vi, 0.5, 0.985);
  }
  farUv.needsUpdate = true;
  const farCityMat = new THREE.MeshLambertMaterial({
    map: textures.farCityAlbedo,
    emissive: 0xffffff,
    emissiveMap: textures.farCityEmissive,
    emissiveIntensity: 0,
  });
  const farCityMesh = new THREE.InstancedMesh(farCityGeo, farCityMat, 560);
  farCityMesh.userData.maxCount = 560;
  farCityMesh.frustumCulled = false;
  for (let i = 0; i < 560; i++) {
    farCityMesh.setColorAt(i, cityTint);
  }
  if (farCityMesh.instanceColor) farCityMesh.instanceColor.needsUpdate = true;
  scene.add(farCityMesh);

  // 7. Overhead Gantries
  const gantries: GantryEntry[] = [];
  for (let i = 0; i < 3; i++) {
    const gantry = createGantryStructure(textures, i, i % 2 === 0);
    scene.add(gantry);
    gantries.push({
      group: gantry,
      sPos: 260 + i * EXPRESSWAY.GANTRY_INTERVAL_M,
      lastBucket: -1,
      lastMilestoneId: '',
    });
  }

  // 8. Expressway Streetlamps (2 instanced draw calls instead of 156!)
  const { poleGeo: lampPoleGeo, poleMat: lampPoleMat, bulbGeo: lampBulbGeo, bulbMat: lampBulbMat } =
    createStreetLampGeos();
  const lampCount = 24;
  const lampPoleMesh = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampCount);
  lampPoleMesh.userData.maxCount = lampCount;
  lampPoleMesh.frustumCulled = false;
  scene.add(lampPoleMesh);
  const lampBulbMesh = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, lampCount);
  lampBulbMesh.userData.maxCount = lampCount;
  lampBulbMesh.frustumCulled = false;
  scene.add(lampBulbMesh);

  // 9. High-Poly Multi-Species Instanced Forest (2-LOD near/far + volumetric canopy AO & SSS shader)
  const applyPerceptualCanopyShader = (mat: THREE.MeshStandardMaterial) => {
    if (isSoftwareGl) return;
    mat.customProgramCacheKey = () => 'perceptual-canopy-sss-v1';
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vCanopyLocalPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vCanopyLocalPos = position;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vCanopyLocalPos;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
float canRadial = smoothstep(0.25, 2.55, length(vCanopyLocalPos.xz));
float canHeight = smoothstep(2.2, 9.8, vCanopyLocalPos.y);
float canAo = mix(0.56, 1.12, clamp(canRadial * 0.62 + canHeight * 0.52, 0.0, 1.0));
float canDapple = sin(vCanopyLocalPos.x * 5.7 + vCanopyLocalPos.y * 4.3) * cos(vCanopyLocalPos.z * 5.3 - vCanopyLocalPos.y * 3.7);
diffuseColor.rgb *= canAo * (1.0 + canDapple * 0.14);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 canN = normalize(normal);
vec3 canV = normalize(vViewPosition);
float canRim = pow(1.0 - clamp(dot(canN, canV), 0.0, 1.0), 2.3);
vec3 canUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
float canUpDot = clamp(dot(canN, canUp) * 0.5 + 0.5, 0.0, 1.0);
outgoingLight += vec3(0.24, 0.36, 0.11) * canRim * canUpDot * diffuseColor.rgb * 1.15;
#include <opaque_fragment>`,
        );
    };
  };

  const treeCount = 460;
  const trunkGeo = createSculptedTreeTrunkGeo(4.8, 0.42, 0.16, 12);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02 });
  const treeTrunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  treeTrunkMesh.userData.maxCount = treeCount;
  treeTrunkMesh.frustumCulled = false;
  scene.add(treeTrunkMesh);

  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, envMapIntensity: 0.14 });
  const cedarCrownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.88,
    envMapIntensity: 0.14,
  });
  applyPerceptualCanopyShader(crownMat);
  applyPerceptualCanopyShader(cedarCrownMat);

  const cedarCrownGeo = createMergedSculptedCedarCrownGeo();
  const treeCrownMesh = new THREE.InstancedMesh(cedarCrownGeo, cedarCrownMat, treeCount);
  treeCrownMesh.userData.maxCount = treeCount;
  treeCrownMesh.frustumCulled = false;
  scene.add(treeCrownMesh);

  const broadleafCount = 180;
  const blTrunkGeo = createSculptedTreeTrunkGeo(3.6, 0.36, 0.19, 12);
  const broadleafTrunkMesh = new THREE.InstancedMesh(blTrunkGeo, trunkMat, broadleafCount);
  broadleafTrunkMesh.userData.maxCount = broadleafCount;
  broadleafTrunkMesh.frustumCulled = false;
  scene.add(broadleafTrunkMesh);

  const blCrownGeo = createSculptedBroadleafCrownGeo(2.55, 5.1);
  const broadleafCrownMesh = new THREE.InstancedMesh(blCrownGeo, crownMat, broadleafCount);
  broadleafCrownMesh.userData.maxCount = broadleafCount;
  broadleafCrownMesh.frustumCulled = false;
  scene.add(broadleafCrownMesh);

  // Near-field high-detail roadside tree LOD pools (used only within ~115m ahead of camera)
  const nearTreeCount = 52;
  const nearCedarCrownGeo = createHighDetailCedarCrownGeo();
  const nearTreeTrunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, nearTreeCount);
  nearTreeTrunkMesh.userData.maxCount = nearTreeCount;
  nearTreeTrunkMesh.frustumCulled = false;
  scene.add(nearTreeTrunkMesh);
  const nearTreeCrownMesh = new THREE.InstancedMesh(nearCedarCrownGeo, cedarCrownMat, nearTreeCount);
  nearTreeCrownMesh.userData.maxCount = nearTreeCount;
  nearTreeCrownMesh.frustumCulled = false;
  scene.add(nearTreeCrownMesh);

  const nearBroadleafCount = 24;
  const nearBlCrownGeo = createHighDetailBroadleafCrownGeo(2.55, 5.1);
  const nearBroadleafTrunkMesh = new THREE.InstancedMesh(blTrunkGeo, trunkMat, nearBroadleafCount);
  nearBroadleafTrunkMesh.userData.maxCount = nearBroadleafCount;
  nearBroadleafTrunkMesh.frustumCulled = false;
  scene.add(nearBroadleafTrunkMesh);
  const nearBroadleafCrownMesh = new THREE.InstancedMesh(nearBlCrownGeo, crownMat, nearBroadleafCount);
  nearBroadleafCrownMesh.userData.maxCount = nearBroadleafCount;
  nearBroadleafCrownMesh.frustumCulled = false;
  scene.add(nearBroadleafCrownMesh);

  const baseTreeColor = new THREE.Color(0x3a6432);
  const barkColor = new THREE.Color(0x3f2d21);
  for (let i = 0; i < treeCount; i++) {
    treeTrunkMesh.setColorAt(i, barkColor);
    treeCrownMesh.setColorAt(i, baseTreeColor);
  }
  for (let i = 0; i < broadleafCount; i++) {
    broadleafTrunkMesh.setColorAt(i, barkColor);
    broadleafCrownMesh.setColorAt(i, baseTreeColor);
  }
  for (let i = 0; i < nearTreeCount; i++) {
    nearTreeTrunkMesh.setColorAt(i, barkColor);
    nearTreeCrownMesh.setColorAt(i, baseTreeColor);
  }
  for (let i = 0; i < nearBroadleafCount; i++) {
    nearBroadleafTrunkMesh.setColorAt(i, barkColor);
    nearBroadleafCrownMesh.setColorAt(i, baseTreeColor);
  }
  if (treeTrunkMesh.instanceColor) treeTrunkMesh.instanceColor.needsUpdate = true;
  if (treeCrownMesh.instanceColor) treeCrownMesh.instanceColor.needsUpdate = true;
  if (broadleafTrunkMesh.instanceColor) broadleafTrunkMesh.instanceColor.needsUpdate = true;
  if (broadleafCrownMesh.instanceColor) broadleafCrownMesh.instanceColor.needsUpdate = true;
  if (nearTreeTrunkMesh.instanceColor) nearTreeTrunkMesh.instanceColor.needsUpdate = true;
  if (nearTreeCrownMesh.instanceColor) nearTreeCrownMesh.instanceColor.needsUpdate = true;
  if (nearBroadleafTrunkMesh.instanceColor) nearBroadleafTrunkMesh.instanceColor.needsUpdate = true;
  if (nearBroadleafCrownMesh.instanceColor) nearBroadleafCrownMesh.instanceColor.needsUpdate = true;

  // 10. Cat's Eyes
  const catsEyeGeo = new THREE.BoxGeometry(0.18, 0.045, 0.24);
  const catsEyeMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    emissive: 0xca8a04,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const catsEyeMax = TOTAL_SEGMENTS * 2;
  const catsEyeMesh = new THREE.InstancedMesh(catsEyeGeo, catsEyeMat, catsEyeMax);
  catsEyeMesh.userData.maxCount = catsEyeMax;
  catsEyeMesh.frustumCulled = false;
  scene.add(catsEyeMesh);

  // 11. Anti-glare Median Paddles
  const paddleGeo = new THREE.BoxGeometry(0.06, 0.72, 0.26);
  const paddleMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 });
  const paddleMax = TOTAL_SEGMENTS * 3;
  const glarePaddleMesh = new THREE.InstancedMesh(paddleGeo, paddleMat, paddleMax);
  glarePaddleMesh.userData.maxCount = paddleMax;
  glarePaddleMesh.frustumCulled = false;
  scene.add(glarePaddleMesh);

  // 12. Reflective Shoulder Guide Posts (High-poly multi-part collar + reflector sleeve + domed cap)
  const delParts: THREE.BufferGeometry[] = [];
  const delBase = new THREE.CylinderGeometry(0.085, 0.1, 0.12, 16);
  delBase.translate(0, 0.06, 0);
  delParts.push(delBase.toNonIndexed());
  const delShaft = new THREE.CylinderGeometry(0.048, 0.056, 0.88, 16);
  delShaft.translate(0, 0.56, 0);
  delParts.push(delShaft.toNonIndexed());
  const delReflector = new THREE.CylinderGeometry(0.064, 0.064, 0.18, 16);
  delReflector.translate(0, 0.9, 0);
  delParts.push(delReflector.toNonIndexed());
  const delCap = new THREE.SphereGeometry(0.052, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  delCap.translate(0, 1.0, 0);
  delParts.push(delCap.toNonIndexed());
  delParts.forEach((g) => {
    if (g.attributes.uv) g.deleteAttribute('uv');
  });
  const delGeo = mergeGeometries(delParts, false) ?? new THREE.CylinderGeometry(0.05, 0.05, 1.05, 16);
  delParts.forEach((g) => g.dispose());
  const delMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xea580c,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const delMax = TOTAL_SEGMENTS * 2;
  const delineatorMesh = new THREE.InstancedMesh(delGeo, delMat, delMax);
  delineatorMesh.userData.maxCount = delMax;
  delineatorMesh.frustumCulled = false;
  scene.add(delineatorMesh);

  // 13. Emergency Telephones (Plinth + cabinet + weather hood + SOS dome beacon)
  const emergParts: THREE.BufferGeometry[] = [];
  const ePlinth = new THREE.BoxGeometry(0.62, 0.18, 0.62);
  ePlinth.translate(0, 0.09, 0);
  emergParts.push(ePlinth.toNonIndexed());
  const eCabinet = new THREE.BoxGeometry(0.5, 1.24, 0.5);
  eCabinet.translate(0, 0.8, 0);
  emergParts.push(eCabinet.toNonIndexed());
  const eHood = new THREE.BoxGeometry(0.58, 0.12, 0.62);
  eHood.rotateZ(-0.14);
  eHood.translate(0, 1.46, 0);
  emergParts.push(eHood.toNonIndexed());
  const eBeacon = new THREE.CylinderGeometry(0.09, 0.11, 0.22, 12);
  eBeacon.translate(0, 1.63, 0);
  emergParts.push(eBeacon.toNonIndexed());
  emergParts.forEach((g) => {
    if (g.attributes.uv) g.deleteAttribute('uv');
  });
  const emergGeo = mergeGeometries(emergParts, false) ?? new THREE.BoxGeometry(0.5, 1.45, 0.5);
  emergParts.forEach((g) => g.dispose());
  const emergMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.2,
    roughness: 0.45,
  });
  const emergencyBoxMesh = new THREE.InstancedMesh(emergGeo, emergMat, 12);
  emergencyBoxMesh.userData.maxCount = 12;
  emergencyBoxMesh.frustumCulled = false;
  scene.add(emergencyBoxMesh);

  // 14. Acoustic Sound Barriers
  const sbGeo = new THREE.BoxGeometry(0.18, 3.6, 20);
  sbGeo.translate(0, 1.8, 0);
  const sbMat = new THREE.MeshStandardMaterial({
    map: textures.soundBarrierTexture,
    transparent: true,
    opacity: 0.92,
    roughness: 0.4,
    metalness: 0.15,
  });
  const sbMax = TOTAL_SEGMENTS * 2;
  const soundBarrierMesh = new THREE.InstancedMesh(sbGeo, sbMat, sbMax);
  soundBarrierMesh.userData.maxCount = sbMax;
  soundBarrierMesh.frustumCulled = false;
  scene.add(soundBarrierMesh);

  // 15. Concrete Viaduct Bridge Piers (NEXCO hammerhead T-cap pier with chamfered column & bearing pads)
  const pierParts: THREE.BufferGeometry[] = [];
  const pColumn = new THREE.CylinderGeometry(1.35, 1.65, 22.0, 8);
  pColumn.rotateY(Math.PI / 8);
  pColumn.translate(0, -13.2, 0);
  pierParts.push(pColumn.toNonIndexed());
  const pFooting = new THREE.BoxGeometry(4.4, 2.6, 4.8);
  pFooting.translate(0, -24.5, 0);
  pierParts.push(pFooting.toNonIndexed());
  const pCapBeam = new THREE.BoxGeometry(17.8, 2.15, 3.3);
  pCapBeam.translate(0, -1.65, 0);
  pierParts.push(pCapBeam.toNonIndexed());
  const pBracketL = new THREE.BoxGeometry(5.6, 1.35, 2.75);
  pBracketL.rotateZ(0.28);
  pBracketL.translate(-4.6, -2.55, 0);
  pierParts.push(pBracketL.toNonIndexed());
  const pBracketR = new THREE.BoxGeometry(5.6, 1.35, 2.75);
  pBracketR.rotateZ(-0.28);
  pBracketR.translate(4.6, -2.55, 0);
  pierParts.push(pBracketR.toNonIndexed());
  for (const bx of [-6.8, -1.8, 1.8, 6.8]) {
    const pad = new THREE.BoxGeometry(1.1, 0.55, 1.4);
    pad.translate(bx, -0.35, 0);
    pierParts.push(pad.toNonIndexed());
  }
  pierParts.forEach((g) => {
    if (g.attributes.uv) g.deleteAttribute('uv');
  });
  const pierGeo = mergeGeometries(pierParts, false) ?? new THREE.BoxGeometry(2.4, 24, 3.2);
  pierParts.forEach((g) => g.dispose());
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x7a828c, roughness: 0.9 });
  const viaductPierMesh = new THREE.InstancedMesh(pierGeo, pierMat, 24);
  viaductPierMesh.userData.maxCount = 24;
  viaductPierMesh.frustumCulled = false;
  scene.add(viaductPierMesh);

  // 16. Steel Lattice Transmission Pylon Towers
  const pylonParts: THREE.BufferGeometry[] = [];
  const addPylonPart = (geo: THREE.BufferGeometry) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g.attributes.uv) g.deleteAttribute('uv');
    pylonParts.push(g);
  };
  const addPylonBeam = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    thickness: number,
  ) => {
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const dir = p2.clone().sub(p1);
    const len = dir.length();
    if (len < 0.01) return;
    const box = new THREE.BoxGeometry(thickness, len, thickness);
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    box.applyMatrix4(m);
    addPylonPart(box);
  };

  const plinthGeo = new THREE.CylinderGeometry(2.75, 3.25, 4.6, 8);
  plinthGeo.translate(0, -1.9, 0);
  addPylonPart(plinthGeo);

  const baseHalf = 2.15;
  const neckHalf = 0.62;
  const neckY = 26.5;
  const peakY = 34.0;
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [sx, sz] of corners) {
    addPylonBeam(sx * baseHalf, 0.35, sz * baseHalf, sx * neckHalf, neckY, sz * neckHalf, 0.24);
    addPylonBeam(sx * neckHalf, neckY, sz * neckHalf, sx * 0.14, peakY, sz * 0.14, 0.16);
  }

  const bayHeights = [0.6, 5.8, 11.2, 16.6, 21.8, 26.5];
  for (let b = 0; b < bayHeights.length - 1; b++) {
    const yA = bayHeights[b];
    const yB = bayHeights[b + 1];
    const hA = THREE.MathUtils.lerp(baseHalf, neckHalf, (yA - 0.35) / (neckY - 0.35));
    const hB = THREE.MathUtils.lerp(baseHalf, neckHalf, (yB - 0.35) / (neckY - 0.35));
    for (let c = 0; c < 4; c++) {
      const [ax, az] = corners[c];
      const [bx, bz] = corners[(c + 1) % 4];
      addPylonBeam(ax * hB, yB, az * hB, bx * hB, yB, bz * hB, 0.14);
      addPylonBeam(ax * hA, yA, az * hA, bx * hB, yB, bz * hB, 0.1);
      addPylonBeam(bx * hA, yA, bz * hA, ax * hB, yB, az * hB, 0.1);
    }
  }

  const armSpecs: [number, number][] = [
    [19.6, 5.8],
    [24.4, 7.0],
    [29.2, 5.0],
  ];
  for (const [armY, span] of armSpecs) {
    const tHalf =
      armY <= neckY
        ? THREE.MathUtils.lerp(baseHalf, neckHalf, (armY - 0.35) / (neckY - 0.35))
        : THREE.MathUtils.lerp(neckHalf, 0.14, (armY - neckY) / (peakY - neckY));
    for (const sideSign of [-1, 1]) {
      const tipX = sideSign * span;
      const tipY = armY + 0.35;
      addPylonBeam(sideSign * tHalf, armY, -tHalf, tipX, tipY, 0, 0.15);
      addPylonBeam(sideSign * tHalf, armY, tHalf, tipX, tipY, 0, 0.15);
      addPylonBeam(sideSign * tHalf * 0.85, armY + 1.6, 0, tipX, tipY, 0, 0.12);
      const insGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.55, 6);
      insGeo.translate(tipX * 0.94, tipY - 0.85, 0);
      addPylonPart(insGeo);
    }
  }

  const pylonGeo = mergeGeometries(pylonParts, false) ?? new THREE.CylinderGeometry(0.8, 3.2, 34, 8);
  pylonParts.forEach((g) => g.dispose());
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x7a8899,
    metalness: 0.52,
    roughness: 0.44,
  });
  const pylonMesh = new THREE.InstancedMesh(pylonGeo, pylonMat, 14);
  pylonMesh.userData.maxCount = 14;
  pylonMesh.frustumCulled = false;
  scene.add(pylonMesh);

  return {
    roadGeo,
    oncomingRoadGeo,
    rampRoadGeo,
    plazaOverlayGeo,
    rampGuideGeo,
    goreGeo,
    islandGeo,
    islandGuardrailGeo,
    medianGeo,
    terrainLeftGeo,
    terrainRightGeo,
    guardrailLeftGeo,
    guardrailRightGeo,
    roadMaterial,
    roadMesh,
    oncomingMesh,
    medianMesh,
    terrainMaterial,
    guardrailMat,
    catsEyeMat,
    delMat,
    tunnelLightMat,
    lampBulbMat,
    roadShaderUniforms,
    terrainShaderUniforms,
    tunnelPool,
    facilityPools,
    jctEndGate,
    divergeGorePool,
    mergeGorePool,
    localSignalPool,
    localPoleMesh,
    localBuildingMeshes,
    localStoreMeshes,
    localStoreInteriorMeshes,
    localStoreGlassMeshes,
    localParkedCarPool,
    crossHouseMats,
    cityFactoryMesh,
    cityMansionMesh,
    cityTowerMesh,
    farCityMesh,
    farCityMat,
    gantries,
    lampPoleMesh,
    lampBulbMesh,
    treeTrunkMesh,
    treeCrownMesh,
    broadleafTrunkMesh,
    broadleafCrownMesh,
    nearTreeTrunkMesh,
    nearTreeCrownMesh,
    nearBroadleafTrunkMesh,
    nearBroadleafCrownMesh,
    catsEyeMesh,
    glarePaddleMesh,
    delineatorMesh,
    emergencyBoxMesh,
    soundBarrierMesh,
    viaductPierMesh,
    pylonMesh,
  };
}

export function disposeWorldSceneryAssets(a: WorldSceneryAssets): void {
  a.roadGeo.dispose();
  a.oncomingRoadGeo.dispose();
  a.rampRoadGeo.dispose();
  a.plazaOverlayGeo.dispose();
  a.rampGuideGeo.dispose();
  a.goreGeo.dispose();
  a.islandGeo.dispose();
  a.islandGuardrailGeo.dispose();
  a.medianGeo.dispose();
  a.terrainLeftGeo.dispose();
  a.terrainRightGeo.dispose();
  a.guardrailLeftGeo.dispose();
  a.guardrailRightGeo.dispose();
  a.roadMaterial.dispose();
  a.terrainMaterial.dispose();
  a.treeTrunkMesh.geometry.dispose();
  (a.treeTrunkMesh.material as THREE.Material).dispose();
  a.treeCrownMesh.geometry.dispose();
  (a.treeCrownMesh.material as THREE.Material).dispose();
  a.broadleafTrunkMesh.geometry.dispose();
  a.broadleafCrownMesh.geometry.dispose();
  (a.broadleafCrownMesh.material as THREE.Material).dispose();
  a.nearTreeCrownMesh.geometry.dispose();
  a.nearBroadleafCrownMesh.geometry.dispose();
  a.lampPoleMesh.geometry.dispose();
  (a.lampPoleMesh.material as THREE.Material).dispose();
  a.lampBulbMesh.geometry.dispose();
  a.lampBulbMat.dispose();
  a.localPoleMesh.geometry.dispose();
  (a.localPoleMesh.material as THREE.Material).dispose();
  for (const hm of a.localBuildingMeshes) {
    hm.geometry.dispose();
    (hm.material as THREE.Material).dispose();
  }
  for (const sm of a.localStoreMeshes) {
    sm.geometry.dispose();
    (sm.material as THREE.Material).dispose();
  }
  for (const sim of a.localStoreInteriorMeshes) {
    sim.geometry.dispose();
  }
  if (a.localStoreInteriorMeshes.length > 0) {
    (a.localStoreInteriorMeshes[0].material as THREE.Material).dispose();
  }
  for (const sgm of a.localStoreGlassMeshes) {
    sgm.geometry.dispose();
  }
  if (a.localStoreGlassMeshes.length > 0) {
    (a.localStoreGlassMeshes[0].material as THREE.Material).dispose();
  }
  for (const cm of a.crossHouseMats) {
    cm.dispose();
  }
  for (const pc of a.localParkedCarPool) {
    pc.rig.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
  a.cityFactoryMesh.geometry.dispose();
  (a.cityFactoryMesh.material as THREE.Material).dispose();
  a.cityMansionMesh.geometry.dispose();
  (a.cityMansionMesh.material as THREE.Material).dispose();
  a.cityTowerMesh.geometry.dispose();
  (a.cityTowerMesh.material as THREE.Material).dispose();
  a.farCityMesh.geometry.dispose();
  a.farCityMat.dispose();
  for (const sig of a.localSignalPool) {
    sig.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}
