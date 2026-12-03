import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EXPRESSWAY, FacilityStyleId } from '../constants';
import {
  createGantryStructure,
  createGoreNoseAssembly,
  createHamamatsuSaComplex,
  createIcExitComplex,
  createJctBranchEndGate,
  createJctOverpass,
  createKakegawaPaComplex,
  createShimizuPaComplex,
  createShizuokaSaComplex,
  createStreetLamp,
  createSurugaSaComplex,
} from '../models';
import { ProceduralTexturePack } from '../textures';
import {
  TOTAL_SEGMENTS,
  createRibbonGeometry,
  createSculptedBroadleafCrownGeo,
  createSculptedCedarCrownGeo,
  createSculptedTreeTrunkGeo,
} from './terrainProfile';

export interface GantryEntry {
  group: THREE.Group;
  sPos: number;
  lastBucket: number;
  lastMilestoneId: string;
}

export interface LampEntry {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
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

  cityFactoryMesh: THREE.InstancedMesh;
  cityMansionMesh: THREE.InstancedMesh;
  cityTowerMesh: THREE.InstancedMesh;

  gantries: GantryEntry[];
  lamps: LampEntry[];

  treeTrunkMesh: THREE.InstancedMesh;
  treeLowerCrownMesh: THREE.InstancedMesh;
  treeMidCrownMesh: THREE.InstancedMesh;
  treeUpperCrownMesh: THREE.InstancedMesh;
  broadleafTrunkMesh: THREE.InstancedMesh;
  broadleafCrownMesh: THREE.InstancedMesh;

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
    roadMaterial.customProgramCacheKey = () => 'ultra-road-pbr-v3';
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
  for (int i = 0; i < 3; i++) {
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
  float uwGrain = uwNoise(vUltraWorldPos.xz * 6.4);
  diffuseColor.rgb *= mix(0.92, 1.08, uwGrain);
  uwRut = 0.5 + 0.5 * cos(vUltraWorldPos.x * 1.68);
  uwWet = smoothstep(0.04, 0.52, uUltraRoadRain);
  float uwPool = uwFbm(vUltraWorldPos.xz * vec2(0.11, 0.036));
  uwPuddle = smoothstep(0.42, 0.67, uwPool + uwRut * 0.16) * uwWet;
  uwSparkle = smoothstep(0.915, 0.992, uwHash21(floor(vUltraWorldPos.xz * 26.0))) * (1.0 - uwWet);
  vec3 sheenTint = mix(vec3(0.93, 0.98, 1.04), vec3(1.03, 0.94, 1.05), 0.5 + 0.5 * sin(uwPool * 16.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45 * sheenTint, uwPuddle * 0.92);
  diffuseColor.rgb += vec3(0.055, 0.058, 0.064) * uwSparkle;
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
  const terrainLeftGeo = createRibbonGeometry(5, true);
  const terLeft = new THREE.Mesh(terrainLeftGeo, terrainMaterial);
  terLeft.receiveShadow = !isSoftwareGl;
  terLeft.frustumCulled = false;
  scene.add(terLeft);

  const terrainRightGeo = createRibbonGeometry(5, true);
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
  const tunnelArchGeo = new THREE.CylinderGeometry(8.15, 8.15, 20.6, 18, 1, true, 0, Math.PI);
  tunnelArchGeo.rotateZ(Math.PI / 2);
  tunnelArchGeo.rotateY(Math.PI / 2);

  const portalShape = new THREE.Shape();
  portalShape.moveTo(-14.2, -2.0);
  portalShape.lineTo(-14.2, 12.6);
  portalShape.lineTo(30.5, 12.6);
  portalShape.lineTo(30.5, -2.0);
  portalShape.lineTo(24.375, -2.0);
  portalShape.lineTo(24.375, 0.2);
  portalShape.absarc(EXPRESSWAY.ONCOMING_CENTER_X, 0.2, 8.05, 0, Math.PI, false);
  portalShape.lineTo(8.275, -2.0);
  portalShape.lineTo(7.425, -2.0);
  portalShape.lineTo(7.425, 0.2);
  portalShape.absarc(-0.625, 0.2, 8.05, 0, Math.PI, false);
  portalShape.lineTo(-8.675, -2.0);
  portalShape.closePath();

  const tunnelPortalGeo = new THREE.ExtrudeGeometry(portalShape, {
    depth: 1.4,
    bevelEnabled: false,
    curveSegments: 22,
  });
  tunnelPortalGeo.translate(0, 0, -0.7);

  const portalMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
  const tunnelSignMat = new THREE.MeshStandardMaterial({
    map: textures.tunnelNameTexture,
    emissive: 0xffffff,
    emissiveMap: textures.tunnelNameTexture,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const tunnelSignGeo = new THREE.PlaneGeometry(7.8, 1.46);
  const centerPierGeo = new THREE.BoxGeometry(0.95, 5.6, 20.5);

  const tunnelPool: THREE.Group[] = [];
  for (let i = 0; i < 42; i++) {
    const tGroup = new THREE.Group();

    const archL = new THREE.Mesh(tunnelArchGeo, tunnelWallMat);
    archL.position.set(-0.625, 0.2, 0);
    tGroup.add(archL);

    const lightL1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 6.5), tunnelLightMat);
    lightL1.position.set(-3.1, 7.42, 0);
    tGroup.add(lightL1);

    const lightL2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 6.5), tunnelLightMat);
    lightL2.position.set(1.85, 7.42, 0);
    tGroup.add(lightL2);

    const archR = new THREE.Mesh(tunnelArchGeo, tunnelWallMat);
    archR.position.set(EXPRESSWAY.ONCOMING_CENTER_X, 0.2, 0);
    tGroup.add(archR);

    const lightR1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 6.5), tunnelLightMat);
    lightR1.position.set(13.85, 7.42, 0);
    tGroup.add(lightR1);

    const lightR2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 6.5), tunnelLightMat);
    lightR2.position.set(18.8, 7.42, 0);
    tGroup.add(lightR2);

    const centerPier = new THREE.Mesh(centerPierGeo, portalMat);
    centerPier.position.set(EXPRESSWAY.MEDIAN_X, 2.7, 0);
    tGroup.add(centerPier);

    const portalEntry = new THREE.Group();
    portalEntry.position.set(0, 0, 10);
    portalEntry.add(new THREE.Mesh(tunnelPortalGeo, portalMat));
    const signL = new THREE.Mesh(tunnelSignGeo, tunnelSignMat);
    signL.position.set(-0.625, 10.65, 0.75);
    portalEntry.add(signL);
    const signR = new THREE.Mesh(tunnelSignGeo, tunnelSignMat);
    signR.position.set(EXPRESSWAY.ONCOMING_CENTER_X, 10.65, 0.75);
    portalEntry.add(signR);
    portalEntry.visible = false;
    tGroup.add(portalEntry);
    tGroup.userData.portalEntry = portalEntry;

    const portalExit = new THREE.Group();
    portalExit.position.set(0, 0, -10);
    portalExit.add(new THREE.Mesh(tunnelPortalGeo, portalMat));
    const signExitL = new THREE.Mesh(tunnelSignGeo, tunnelSignMat);
    signExitL.position.set(-0.625, 10.65, -0.75);
    signExitL.rotation.y = Math.PI;
    portalExit.add(signExitL);
    const signExitR = new THREE.Mesh(tunnelSignGeo, tunnelSignMat);
    signExitR.position.set(EXPRESSWAY.ONCOMING_CENTER_X, 10.65, -0.75);
    signExitR.rotation.y = Math.PI;
    portalExit.add(signExitR);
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

  // 6b. Japanese Local Road Scenery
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
  const stopBarGeo = new THREE.PlaneGeometry(10.8, 0.55);
  stopBarGeo.rotateX(-Math.PI / 2);
  const zebraGeo = new THREE.PlaneGeometry(0.65, 3.4);
  zebraGeo.rotateX(-Math.PI / 2);

  const localSignalPool: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const sigGrp = new THREE.Group();
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.4, 8), sigSteelMat);
    poleL.position.set(-6.8, 3.2, 0);
    sigGrp.add(poleL);
    const poleR = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.4, 8), sigSteelMat);
    poleR.position.set(6.3, 3.2, 0);
    sigGrp.add(poleR);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 10.6, 8), sigSteelMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(-1.6, 5.75, 0);
    sigGrp.add(arm);

    for (const hx of [-3.2, 1.8]) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 0.42), sigDarkMat);
      housing.position.set(hx, 5.75, 0.15);
      sigGrp.add(housing);
      const lGreen = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), i === 2 ? sigAmberLed : sigGreenLed);
      lGreen.position.set(hx - 0.48, 5.75, 0.37);
      sigGrp.add(lGreen);
      const lAmber = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), sigAmberLed);
      lAmber.position.set(hx, 5.75, 0.37);
      sigGrp.add(lAmber);
      const lRed = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), sigRedLed);
      lRed.position.set(hx + 0.48, 5.75, 0.37);
      sigGrp.add(lRed);
    }

    const stopLine = new THREE.Mesh(stopBarGeo, crossStripeMat);
    stopLine.position.set(-0.25, 0.03, 5.2);
    sigGrp.add(stopLine);
    for (let zIdx = 0; zIdx < 8; zIdx++) {
      const stripe = new THREE.Mesh(zebraGeo, crossStripeMat);
      stripe.position.set(-4.8 + zIdx * 1.3, 0.03, 0);
      sigGrp.add(stripe);
    }

    sigGrp.visible = false;
    scene.add(sigGrp);
    localSignalPool.push(sigGrp);
  }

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
  localPoleMesh.frustumCulled = false;
  localPoleMesh.visible = false;
  scene.add(localPoleMesh);

  const makeMappedBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const du = u1 - u0;
    const dv = v1 - v0;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + uv.getX(i) * du, v0 + uv.getY(i) * dv);
    }
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    return g;
  };

  const makeGableRoofPrism = (
    spanX: number,
    peakH: number,
    depthZ: number,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    wallU0: number,
    wallU1: number,
    wallV0: number,
    wallV1: number,
  ): THREE.BufferGeometry => {
    const hx = spanX * 0.5;
    const hz = depthZ * 0.5;
    const verts: number[] = [];
    const uvs: number[] = [];
    const pushTri = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      ta: [number, number],
      tb: [number, number],
      tc: [number, number],
    ) => {
      verts.push(...a, ...b, ...c);
      uvs.push(...ta, ...tb, ...tc);
    };
    // Front (+X) roof slope
    pushTri([0, peakH, -hz], [hx, 0, -hz], [hx, 0, hz], [u0, v1], [u0, v0], [u1, v0]);
    pushTri([0, peakH, -hz], [hx, 0, hz], [0, peakH, hz], [u0, v1], [u1, v0], [u1, v1]);
    // Back (-X) roof slope
    pushTri([0, peakH, hz], [-hx, 0, hz], [-hx, 0, -hz], [u0, v1], [u0, v0], [u1, v0]);
    pushTri([0, peakH, hz], [-hx, 0, -hz], [0, peakH, -hz], [u0, v1], [u1, v0], [u1, v1]);
    // Gable triangles (+Z, -Z) mapped to wall facade band
    const wuMid = (wallU0 + wallU1) * 0.5;
    pushTri([0, peakH, hz], [-hx, 0, hz], [hx, 0, hz], [wuMid, wallV1], [wallU0, wallV0], [wallU1, wallV0]);
    pushTri([0, peakH, -hz], [hx, 0, -hz], [-hx, 0, -hz], [wuMid, wallV1], [wallU1, wallV0], [wallU0, wallV0]);
    // Underside soffit (-Y)
    pushTri([-hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz], [wallU0, wallV0], [wallU1, wallV1], [wallU0, wallV1]);
    pushTri([-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [wallU0, wallV0], [wallU1, wallV0], [wallU1, wallV1]);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  };

  const makeMonoRoofWedge = (
    spanX: number,
    riseH: number,
    depthZ: number,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    trimU0: number,
    trimU1: number,
    trimV0: number,
    trimV1: number,
  ): THREE.BufferGeometry => {
    const hx = spanX * 0.5;
    const hz = depthZ * 0.5;
    const verts: number[] = [];
    const uvs: number[] = [];
    const pushTri = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      ta: [number, number],
      tb: [number, number],
      tc: [number, number],
    ) => {
      verts.push(...a, ...b, ...c);
      uvs.push(...ta, ...tb, ...tc);
    };
    // High edge at +X (front facing road), low edge at -X
    pushTri([-hx, 0, -hz], [hx, riseH, hz], [hx, riseH, -hz], [u0, v0], [u1, v1], [u0, v1]);
    pushTri([-hx, 0, -hz], [-hx, 0, hz], [hx, riseH, hz], [u0, v0], [u1, v0], [u1, v1]);
    // Front (+X) fascia
    pushTri([hx, 0, -hz], [hx, 0, hz], [hx, riseH, hz], [trimU0, trimV0], [trimU1, trimV0], [trimU1, trimV1]);
    pushTri([hx, 0, -hz], [hx, riseH, hz], [hx, riseH, -hz], [trimU0, trimV0], [trimU1, trimV1], [trimU0, trimV1]);
    // Side wedges (+Z, -Z)
    pushTri([hx, riseH, hz], [-hx, 0, hz], [hx, 0, hz], [trimU1, trimV1], [trimU0, trimV0], [trimU1, trimV0]);
    pushTri([hx, riseH, -hz], [hx, 0, -hz], [-hx, 0, -hz], [trimU1, trimV1], [trimU1, trimV0], [trimU0, trimV0]);
    // Bottom soffit
    pushTri([-hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz], [trimU0, trimV0], [trimU1, trimV1], [trimU0, trimV1]);
    pushTri([-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [trimU0, trimV0], [trimU1, trimV0], [trimU1, trimV1]);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  };

  const buildLocalArchMesh = (
    parts: THREE.BufferGeometry[],
    tex: THREE.CanvasTexture,
    count: number,
    tintFn: (i: number, c: THREE.Color) => void,
  ): THREE.InstancedMesh => {
    const merged = mergeGeometries(parts, false) ?? parts[0];
    parts.forEach((p) => {
      if (p !== merged) p.dispose();
    });
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.08,
      envMapIntensity: 0.25,
    });
    const mesh = new THREE.InstancedMesh(merged, mat, count);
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

  // Archetype 0: Modern 2F Japanese Residence + Mono-Pitch Solar Roof + Balcony + CB Garden Wall + AC Units
  const modernParts: THREE.BufferGeometry[] = [
    // Deep foundation plinth
    makeMappedBox(8.5, 1.35, 9.9, 0, -0.22, 0, 0.02, 0.48, 0.02, 0.095),
    // 1F Ground floor
    makeMappedBox(8.2, 2.85, 9.5, 0, 1.85, 0, 0.52, 0.98, 0.13, 0.7),
    // 2F Upper floor
    makeMappedBox(7.7, 2.75, 8.8, -0.25, 4.65, 0, 0.02, 0.48, 0.13, 0.7),
    // Cantilevered 2F front balcony floor & glass-parapet rail
    makeMappedBox(1.5, 0.24, 5.4, 3.85, 3.25, -0.4, 0.02, 0.48, 0.02, 0.095),
    makeMappedBox(0.14, 0.96, 5.4, 4.53, 3.84, -0.4, 0.04, 0.26, 0.14, 0.34),
    // 1F Entry porch roof canopy & cedar privacy screen
    makeMappedBox(1.45, 0.16, 2.8, 4.45, 2.68, 2.1, 0.02, 0.96, 0.74, 0.98),
    makeMappedBox(0.24, 2.6, 0.85, 4.82, 1.3, 3.25, 0.78, 0.98, 0.015, 0.095),
    // Overhanging mono-pitch roof with solar panels
    (() => {
      const r = makeMonoRoofWedge(9.1, 1.45, 10.6, 0.02, 0.98, 0.73, 0.99, 0.02, 0.48, 0.02, 0.095);
      r.translate(-0.1, 6.02, 0);
      return r;
    })(),
    // Front Japanese CB block garden wall with driveway gap & mailbox pillar
    makeMappedBox(0.28, 1.15, 3.4, 5.35, 0.52, -2.85, 0.02, 0.48, 0.015, 0.098),
    makeMappedBox(0.28, 1.15, 2.6, 5.35, 0.52, 3.35, 0.02, 0.48, 0.015, 0.098),
    makeMappedBox(0.42, 1.48, 0.48, 5.35, 0.7, 1.75, 0.78, 0.98, 0.015, 0.095),
    // Outdoor AC compressor units
    makeMappedBox(0.42, 0.68, 0.92, 4.18, 0.78, -2.9, 0.52, 0.74, 0.015, 0.095),
    makeMappedBox(0.42, 0.68, 0.92, -3.95, 0.78, 2.4, 0.52, 0.74, 0.015, 0.095),
  ];

  // Archetype 1: Traditional Japanese Kawara Gable 2F Residence + Deep Eaves + Engawa + Gate Wall
  const tradParts: THREE.BufferGeometry[] = [
    // Concrete kiso foundation
    makeMappedBox(8.9, 1.35, 10.7, 0, -0.22, 0, 0.02, 0.48, 0.02, 0.095),
    // 1F main volume
    makeMappedBox(8.6, 2.8, 10.2, 0, 1.82, 0, 0.52, 0.98, 0.13, 0.7),
    // 2F set-back shikkui upper floor
    makeMappedBox(6.8, 2.6, 8.4, -0.3, 4.5, 0, 0.02, 0.48, 0.13, 0.7),
    // Wooden engawa deck & front entry step
    makeMappedBox(1.15, 0.42, 6.2, 4.55, 0.42, -0.6, 0.78, 0.98, 0.015, 0.095),
    makeMappedBox(1.35, 0.22, 2.6, 4.65, 0.18, 3.1, 0.02, 0.48, 0.02, 0.095),
    // 1F sloped front kawara eave (hisashi skirt roof)
    (() => {
      const h1 = makeMonoRoofWedge(2.2, 0.62, 10.9, 0.02, 0.98, 0.73, 0.99, 0.78, 0.98, 0.015, 0.095);
      h1.rotateY(Math.PI);
      h1.translate(4.35, 2.95, 0);
      return h1;
    })(),
    // 2F overhanging gable kawara roof + heavy ridge beam (munegawara)
    (() => {
      const r2 = makeGableRoofPrism(8.4, 2.15, 9.9, 0.02, 0.98, 0.73, 0.99, 0.04, 0.44, 0.55, 0.7);
      r2.translate(-0.3, 5.78, 0);
      return r2;
    })(),
    makeMappedBox(0.48, 0.34, 10.05, -0.3, 7.98, 0, 0.02, 0.98, 0.74, 0.98),
    // Traditional kawara-capped garden walls flanking front entry gate
    makeMappedBox(0.32, 1.25, 3.8, 5.55, 0.58, -2.9, 0.02, 0.48, 0.015, 0.098),
    makeMappedBox(0.56, 0.22, 3.9, 5.55, 1.28, -2.9, 0.02, 0.98, 0.74, 0.98),
    makeMappedBox(0.32, 1.25, 2.8, 5.55, 0.58, 3.4, 0.02, 0.48, 0.015, 0.098),
    makeMappedBox(0.56, 0.22, 2.9, 5.55, 1.28, 3.4, 0.02, 0.98, 0.74, 0.98),
    // Outdoor AC unit
    makeMappedBox(0.42, 0.68, 0.92, -4.35, 0.78, -2.8, 0.52, 0.74, 0.015, 0.095),
  ];

  // Archetype 2: Neighborhood Corner Shop-House (1F Storefront + Striped Canvas Awning + Vending Machine + 2F Apartments)
  const shopParts: THREE.BufferGeometry[] = [
    // Concrete plinth
    makeMappedBox(9.1, 1.25, 10.6, 0, -0.26, 0, 0.02, 0.48, 0.02, 0.095),
    // 1F brightly lit shopfront
    makeMappedBox(8.7, 3.35, 10.1, 0, 1.98, 0, 0.52, 0.98, 0.13, 0.7),
    // 2F residential floor
    makeMappedBox(8.2, 2.9, 9.7, -0.25, 5.08, 0, 0.02, 0.48, 0.13, 0.7),
    // Slanted striped canvas awning across 1F storefront
    makeMappedBox(1.55, 0.22, 8.8, 4.78, 3.12, -0.2, 0.52, 0.98, 0.73, 0.98, 0, 0, -0.28),
    // 2F Balcony & rail
    makeMappedBox(1.3, 0.22, 7.6, 4.18, 3.68, 0, 0.02, 0.48, 0.02, 0.095),
    makeMappedBox(0.14, 0.92, 7.6, 4.76, 4.22, 0, 0.04, 0.44, 0.14, 0.28),
    // Rooftop concrete deck & parapet walls + HVAC mechanical unit
    makeMappedBox(8.4, 0.45, 9.9, -0.25, 6.72, 0, 0.02, 0.48, 0.73, 0.98),
    makeMappedBox(2.4, 1.35, 2.8, -1.2, 7.55, -1.4, 0.52, 0.74, 0.015, 0.095),
    // Street-facing vending machine bay beside entrance
    makeMappedBox(0.78, 1.88, 1.25, 4.68, 1.22, 4.2, 0.54, 0.74, 0.14, 0.65),
    // AC units
    makeMappedBox(0.42, 0.68, 0.92, 4.2, 4.25, -4.1, 0.52, 0.74, 0.015, 0.095),
  ];

  const localBuildingMeshes: THREE.InstancedMesh[] = [
    buildLocalArchMesh(modernParts, textures.localHouseModernTexture, 48, (i, c) => {
      c.setHSL(0.08 + ((i * 5) % 4) * 0.02, 0.06, 0.9 + ((i * 7) % 3) * 0.03);
    }),
    buildLocalArchMesh(tradParts, textures.localHouseTradTexture, 48, (i, c) => {
      c.setHSL(0.09 + ((i * 3) % 4) * 0.015, 0.08, 0.88 + ((i * 5) % 4) * 0.03);
    }),
    buildLocalArchMesh(shopParts, textures.localHouseShopTexture, 48, (i, c) => {
      c.setHSL(0.04 + ((i * 11) % 5) * 0.12, 0.08, 0.9 + ((i * 3) % 3) * 0.03);
    }),
  ];

  // 6c. Japanese Urban Corridor City Skyline
  const buildUvCityGeo = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const clean = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    const merged = mergeGeometries(clean, false) ?? clean[0];
    clean.forEach((g) => g.dispose());
    return merged;
  };

  const facBase = new THREE.BoxGeometry(18, 9.5, 24);
  facBase.translate(0, 4.75, 0);
  const facRoof = new THREE.BoxGeometry(7, 2.2, 10);
  facRoof.translate(0, 10.6, 0);
  const facGeo = buildUvCityGeo([facBase, facRoof]);
  const facMat = new THREE.MeshStandardMaterial({
    map: textures.urbanFactoryTexture,
    roughness: 0.72,
    metalness: 0.18,
  });
  const cityFactoryMesh = new THREE.InstancedMesh(facGeo, facMat, 96);
  cityFactoryMesh.frustumCulled = false;
  const cityTint = new THREE.Color();
  for (let i = 0; i < 96; i++) {
    cityTint.setHSL(0.56 + ((i * 7) % 5) * 0.02, 0.06, 0.84 + ((i * 11) % 4) * 0.04);
    cityFactoryMesh.setColorAt(i, cityTint);
  }
  if (cityFactoryMesh.instanceColor) cityFactoryMesh.instanceColor.needsUpdate = true;
  scene.add(cityFactoryMesh);

  const manBase = new THREE.BoxGeometry(14, 24, 15);
  manBase.translate(0, 12, 0);
  const manPent = new THREE.BoxGeometry(6, 3.2, 6);
  manPent.translate(0, 25.6, 0);
  const manGeo = buildUvCityGeo([manBase, manPent]);
  const manMat = new THREE.MeshStandardMaterial({
    map: textures.urbanMansionTexture,
    emissive: 0xffffff,
    emissiveMap: textures.urbanMansionTexture,
    emissiveIntensity: 0.24,
    roughness: 0.65,
    metalness: 0.08,
  });
  const cityMansionMesh = new THREE.InstancedMesh(manGeo, manMat, 110);
  cityMansionMesh.frustumCulled = false;
  for (let i = 0; i < 110; i++) {
    cityTint.setHSL(0.08 + ((i * 13) % 6) * 0.05, 0.08, 0.82 + ((i * 5) % 5) * 0.04);
    cityMansionMesh.setColorAt(i, cityTint);
  }
  if (cityMansionMesh.instanceColor) cityMansionMesh.instanceColor.needsUpdate = true;
  scene.add(cityMansionMesh);

  const towBase = new THREE.BoxGeometry(18, 44, 18);
  towBase.translate(0, 22, 0);
  const towCrown = new THREE.BoxGeometry(11.5, 6.0, 11.5);
  towCrown.translate(0, 47, 0);
  const towGeo = buildUvCityGeo([towBase, towCrown]);
  const towMat = new THREE.MeshStandardMaterial({
    map: textures.urbanTowerTexture,
    emissive: 0xffffff,
    emissiveMap: textures.urbanTowerTexture,
    emissiveIntensity: 0.3,
    roughness: 0.28,
    metalness: 0.45,
  });
  const cityTowerMesh = new THREE.InstancedMesh(towGeo, towMat, 72);
  cityTowerMesh.frustumCulled = false;
  for (let i = 0; i < 72; i++) {
    cityTint.setHSL(0.58 + ((i * 9) % 4) * 0.03, 0.14, 0.8 + ((i * 7) % 5) * 0.04);
    cityTowerMesh.setColorAt(i, cityTint);
  }
  if (cityTowerMesh.instanceColor) cityTowerMesh.instanceColor.needsUpdate = true;
  scene.add(cityTowerMesh);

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

  // 8. Expressway Streetlamps
  const lamps: LampEntry[] = [];
  for (let i = 0; i < 26; i++) {
    const lamp = createStreetLamp();
    scene.add(lamp.group);
    lamps.push(lamp);
  }

  // 9. High-Poly Multi-Species Instanced Forest
  const treeCount = 460;
  const trunkGeo = createSculptedTreeTrunkGeo(4.8, 0.42, 0.16, 14);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02 });
  const treeTrunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  treeTrunkMesh.frustumCulled = false;
  scene.add(treeTrunkMesh);

  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, envMapIntensity: 0.12 });
  const lowerCrownGeo = createSculptedCedarCrownGeo(2.85, 4.9, 18, 6, 4.7, 0.0);
  const treeLowerCrownMesh = new THREE.InstancedMesh(lowerCrownGeo, crownMat, treeCount);
  treeLowerCrownMesh.frustumCulled = false;
  scene.add(treeLowerCrownMesh);

  const midCrownGeo = createSculptedCedarCrownGeo(2.22, 4.5, 18, 6, 7.2, 1.35);
  const treeMidCrownMesh = new THREE.InstancedMesh(midCrownGeo, crownMat, treeCount);
  treeMidCrownMesh.frustumCulled = false;
  scene.add(treeMidCrownMesh);

  const upperCrownGeo = createSculptedCedarCrownGeo(1.42, 3.9, 16, 5, 9.6, 2.7);
  const treeUpperCrownMesh = new THREE.InstancedMesh(upperCrownGeo, crownMat, treeCount);
  treeUpperCrownMesh.frustumCulled = false;
  scene.add(treeUpperCrownMesh);

  const broadleafCount = 180;
  const blTrunkGeo = createSculptedTreeTrunkGeo(3.6, 0.36, 0.19, 12);
  const broadleafTrunkMesh = new THREE.InstancedMesh(blTrunkGeo, trunkMat, broadleafCount);
  broadleafTrunkMesh.frustumCulled = false;
  scene.add(broadleafTrunkMesh);

  const blCrownGeo = createSculptedBroadleafCrownGeo(2.55, 5.1);
  const broadleafCrownMesh = new THREE.InstancedMesh(blCrownGeo, crownMat, broadleafCount);
  broadleafCrownMesh.frustumCulled = false;
  scene.add(broadleafCrownMesh);

  const baseTreeColor = new THREE.Color();
  const barkColor = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    barkColor.setHSL(0.075 + (Math.random() - 0.5) * 0.02, 0.32 + Math.random() * 0.12, 0.18 + Math.random() * 0.07);
    treeTrunkMesh.setColorAt(i, barkColor);

    baseTreeColor.setHSL(0.32 + (Math.random() - 0.5) * 0.055, 0.38 + Math.random() * 0.16, 0.15 + Math.random() * 0.08);
    treeLowerCrownMesh.setColorAt(i, baseTreeColor);
    baseTreeColor.offsetHSL(0.005, 0.02, 0.025);
    treeMidCrownMesh.setColorAt(i, baseTreeColor);
    baseTreeColor.offsetHSL(0.005, 0.02, 0.03);
    treeUpperCrownMesh.setColorAt(i, baseTreeColor);
  }
  for (let i = 0; i < broadleafCount; i++) {
    barkColor.setHSL(0.08 + (Math.random() - 0.5) * 0.025, 0.25 + Math.random() * 0.1, 0.22 + Math.random() * 0.07);
    broadleafTrunkMesh.setColorAt(i, barkColor);
    baseTreeColor.setHSL(0.28 + (Math.random() - 0.5) * 0.07, 0.42 + Math.random() * 0.18, 0.2 + Math.random() * 0.1);
    broadleafCrownMesh.setColorAt(i, baseTreeColor);
  }
  if (treeTrunkMesh.instanceColor) treeTrunkMesh.instanceColor.needsUpdate = true;
  if (treeLowerCrownMesh.instanceColor) treeLowerCrownMesh.instanceColor.needsUpdate = true;
  if (treeMidCrownMesh.instanceColor) treeMidCrownMesh.instanceColor.needsUpdate = true;
  if (treeUpperCrownMesh.instanceColor) treeUpperCrownMesh.instanceColor.needsUpdate = true;
  if (broadleafTrunkMesh.instanceColor) broadleafTrunkMesh.instanceColor.needsUpdate = true;
  if (broadleafCrownMesh.instanceColor) broadleafCrownMesh.instanceColor.needsUpdate = true;

  // 10. Cat's Eyes
  const catsEyeGeo = new THREE.BoxGeometry(0.18, 0.045, 0.24);
  const catsEyeMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    emissive: 0xca8a04,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const catsEyeMesh = new THREE.InstancedMesh(catsEyeGeo, catsEyeMat, TOTAL_SEGMENTS * 2);
  catsEyeMesh.frustumCulled = false;
  scene.add(catsEyeMesh);

  // 11. Anti-glare Median Paddles
  const paddleGeo = new THREE.BoxGeometry(0.06, 0.72, 0.26);
  const paddleMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 });
  const glarePaddleMesh = new THREE.InstancedMesh(paddleGeo, paddleMat, TOTAL_SEGMENTS * 3);
  glarePaddleMesh.frustumCulled = false;
  scene.add(glarePaddleMesh);

  // 12. Reflective Shoulder Guide Posts
  const delGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6);
  delGeo.translate(0, 0.525, 0);
  const delMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xea580c,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const delineatorMesh = new THREE.InstancedMesh(delGeo, delMat, TOTAL_SEGMENTS * 2);
  delineatorMesh.frustumCulled = false;
  scene.add(delineatorMesh);

  // 13. Emergency Telephones
  const emergGeo = new THREE.BoxGeometry(0.5, 1.45, 0.5);
  emergGeo.translate(0, 0.725, 0);
  const emergMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.2,
    roughness: 0.45,
  });
  const emergencyBoxMesh = new THREE.InstancedMesh(emergGeo, emergMat, 12);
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
  const soundBarrierMesh = new THREE.InstancedMesh(sbGeo, sbMat, TOTAL_SEGMENTS * 2);
  soundBarrierMesh.frustumCulled = false;
  scene.add(soundBarrierMesh);

  // 15. Concrete Viaduct Bridge Piers
  const pierGeo = new THREE.BoxGeometry(2.4, 24, 3.2);
  pierGeo.translate(0, -12, 0);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x7a828c, roughness: 0.9 });
  const viaductPierMesh = new THREE.InstancedMesh(pierGeo, pierMat, 24);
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
    cityFactoryMesh,
    cityMansionMesh,
    cityTowerMesh,
    gantries,
    lamps,
    treeTrunkMesh,
    treeLowerCrownMesh,
    treeMidCrownMesh,
    treeUpperCrownMesh,
    broadleafTrunkMesh,
    broadleafCrownMesh,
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
  a.treeLowerCrownMesh.geometry.dispose();
  a.treeMidCrownMesh.geometry.dispose();
  a.treeUpperCrownMesh.geometry.dispose();
  (a.treeLowerCrownMesh.material as THREE.Material).dispose();
  a.broadleafTrunkMesh.geometry.dispose();
  a.broadleafCrownMesh.geometry.dispose();
  a.localPoleMesh.geometry.dispose();
  (a.localPoleMesh.material as THREE.Material).dispose();
  for (const hm of a.localBuildingMeshes) {
    hm.geometry.dispose();
    (hm.material as THREE.Material).dispose();
  }
  a.cityFactoryMesh.geometry.dispose();
  (a.cityFactoryMesh.material as THREE.Material).dispose();
  a.cityMansionMesh.geometry.dispose();
  (a.cityMansionMesh.material as THREE.Material).dispose();
  a.cityTowerMesh.geometry.dispose();
  (a.cityTowerMesh.material as THREE.Material).dispose();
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
