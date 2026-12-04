import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function createTireLatheGeo(
  outerR: number,
  innerR: number,
  width: number,
  radialSegs = 64,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hw * 0.88),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.24, -hw * 1.02),
    new THREE.Vector2(outerR * 0.88, -hw * 1.015),
    new THREE.Vector2(outerR * 0.955, -hw * 0.92),
    new THREE.Vector2(outerR * 0.992, -hw * 0.74),
    new THREE.Vector2(outerR, -hw * 0.36),
    new THREE.Vector2(outerR * 0.996, -hw * 0.24),
    new THREE.Vector2(outerR, -hw * 0.14),
    new THREE.Vector2(outerR, hw * 0.14),
    new THREE.Vector2(outerR * 0.996, hw * 0.24),
    new THREE.Vector2(outerR, hw * 0.36),
    new THREE.Vector2(outerR * 0.992, hw * 0.74),
    new THREE.Vector2(outerR * 0.955, hw * 0.92),
    new THREE.Vector2(outerR * 0.88, hw * 1.015),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.24, hw * 1.02),
    new THREE.Vector2(innerR, hw * 0.88),
    new THREE.Vector2(innerR, -hw * 0.88),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createRimBarrelLatheGeo(
  rimR: number,
  width: number,
  radialSegs = 64,
): THREE.BufferGeometry {
  const hw = width * 0.45;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.014, -hw),
    new THREE.Vector2(rimR - 0.032, -hw * 0.48),
    new THREE.Vector2(rimR - 0.032, hw * 0.48),
    new THREE.Vector2(rimR - 0.002, hw * 0.84),
    new THREE.Vector2(rimR + 0.015, hw * 0.98),
    new THREE.Vector2(rimR + 0.015, hw * 1.05),
    new THREE.Vector2(rimR - 0.006, hw * 1.05),
    new THREE.Vector2(rimR - 0.016, hw * 0.84),
    new THREE.Vector2(rimR - 0.044, hw * 0.48),
    new THREE.Vector2(rimR - 0.044, -hw * 0.48),
    new THREE.Vector2(rimR - 0.025, -hw),
    new THREE.Vector2(rimR - 0.014, -hw),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createExhaustTipLatheGeo(
  outerR: number,
  innerR: number,
  length: number,
  radialSegs = 40,
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hl),
    new THREE.Vector2(outerR, -hl),
    new THREE.Vector2(outerR, hl * 0.78),
    new THREE.Vector2(outerR * 0.97, hl),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.35, hl),
    new THREE.Vector2(innerR, hl * 0.72),
    new THREE.Vector2(innerR * 0.94, -hl * 0.92),
    new THREE.Vector2(innerR, -hl),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createCurvedGlassGeo(
  width: number,
  length: number,
  camberX: number,
  camberZ: number,
  segX = 28,
  segZ = 14,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = Math.max(0.001, width * 0.5);
  const hl = Math.max(0.001, length * 0.5);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / hw;
    const nz = z / hl;
    const arch = (1 - nx * nx) * camberX + (1 - nz * nz) * camberZ;
    pos.setY(i, pos.getY(i) + arch);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createSideWindowGeo(
  sideSign: -1 | 1,
  zFrontTop: number,
  zFrontBot: number,
  zRearTop: number,
  zRearBot: number,
  yBot: number,
  yTop: number,
  xBot: number,
  xTop: number,
  camber = 0.024,
  segU = 14,
  segV = 6,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = segU + 1;

  for (let v = 0; v <= segV; v++) {
    const vNorm = v / segV;
    const zStart = THREE.MathUtils.lerp(zFrontBot, zFrontTop, vNorm);
    const zEnd = THREE.MathUtils.lerp(zRearBot, zRearTop, vNorm);
    const xBase = THREE.MathUtils.lerp(xBot, xTop, vNorm);
    const yVal = THREE.MathUtils.lerp(yBot, yTop, vNorm);

    for (let u = 0; u <= segU; u++) {
      const uNorm = u / segU;
      const zVal = THREE.MathUtils.lerp(zStart, zEnd, uNorm);
      const bulge =
        (Math.sin(vNorm * Math.PI) * 0.65 + Math.sin(uNorm * Math.PI) * 0.35) * camber;
      const xVal = sideSign * (xBase + bulge);
      positions.push(xVal, yVal, zVal);
      uvs.push(uNorm, vNorm);
    }
  }

  for (let v = 0; v < segV; v++) {
    for (let u = 0; u < segU; u++) {
      const a = v * stride + u;
      const b = a + 1;
      const c = (v + 1) * stride + u;
      const d = c + 1;
      if (sideSign > 0) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createCaliperGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.204, -0.54, 0.54, false);
  shape.absarc(0, 0, 0.124, 0.54, -0.54, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.072,
    curveSegments: 28,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 5,
  });
  geo.translate(0, 0, -0.036);
  geo.rotateY(Math.PI / 2);
  geo.rotateX(-0.55);
  return geo;
}

export function createSmoothExtrudedShape(
  shape: THREE.Shape,
  width: number,
  bevel = 0.055,
  bevelSegments = 7,
  curveSegments = 34,
): THREE.BufferGeometry {
  const innerDepth = Math.max(0.02, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    curveSegments,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
  });
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

export function buildExtrudedProfile(
  pts: [number, number][],
  width: number,
  bevel = 0.05,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  return createSmoothExtrudedShape(shape, width, bevel, 6, 28);
}

export function createCurvedBumperGeo(
  width: number,
  height: number,
  depth: number,
  wrapCurve: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, wrapCurve);
  shape.quadraticCurveTo(0, -wrapCurve, hw, wrapCurve);
  shape.lineTo(hw, wrapCurve + depth);
  shape.quadraticCurveTo(0, -wrapCurve + depth, -hw, wrapCurve + depth);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.04, height - 0.04),
    curveSegments: 32,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.026,
    bevelSegments: 6,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, height * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedSpokeGeo(len: number, baseW: number, tipW: number, thick: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-baseW * 0.5, 0);
  shape.lineTo(-tipW * 0.5, len);
  shape.lineTo(tipW * 0.5, len);
  shape.lineTo(baseW * 0.5, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thick,
    curveSegments: 12,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -thick * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

export const sharedTireGeo = createTireLatheGeo(0.34, 0.228, 0.255, 64);
export const sharedRimBarrelGeo = createRimBarrelLatheGeo(0.228, 0.22, 64);
export const sharedHubGeo = new THREE.CylinderGeometry(0.06, 0.066, 0.22, 32);
sharedHubGeo.rotateZ(Math.PI / 2);
export const sharedCenterCapGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.032, 32);
sharedCenterCapGeo.rotateZ(Math.PI / 2);
export const sharedLugBoltGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.028, 14);
sharedLugBoltGeo.rotateZ(Math.PI / 2);
export const sharedYSpokeHalfGeo = createSculptedSpokeGeo(0.175, 0.024, 0.017, 0.024);
export const sharedTrafficSpokeGeo = createSculptedSpokeGeo(0.172, 0.034, 0.022, 0.024);
export const sharedRotorGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.034, 48);
sharedRotorGeo.rotateZ(Math.PI / 2);
export const sharedRotorHatGeo = new THREE.CylinderGeometry(0.104, 0.114, 0.048, 40);
sharedRotorHatGeo.rotateZ(Math.PI / 2);
export const sharedCaliperGeo = createCaliperGeo();
export const sharedWheelWellGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.31, 44, 1, true, 0, Math.PI);
sharedWheelWellGeo.rotateZ(Math.PI / 2);

export const sharedWheelFlareGeo = (() => {
  const geo = new THREE.TorusGeometry(0.392, 0.042, 16, 44, Math.PI);
  geo.rotateY(Math.PI / 2);
  return geo;
})();

export const sharedBumperWrapGeo = createCurvedBumperGeo(1.78, 0.26, 0.22, 0.13);

export const sharedTireMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.88, metalness: 0.05 });
export const sharedRimMat = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, roughness: 0.18, metalness: 0.92, envMapIntensity: 0.82 });
export const sharedDarkRimMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.22, metalness: 0.88, envMapIntensity: 0.78 });
export const sharedRotorMat = new THREE.MeshStandardMaterial({ color: 0x949ca8, roughness: 0.28, metalness: 0.88, envMapIntensity: 0.68 });
export const sharedCaliperMat = new THREE.MeshStandardMaterial({ color: 0xd91c2b, roughness: 0.26, metalness: 0.4, envMapIntensity: 0.62 });
export const sharedSilverCaliperMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.68, envMapIntensity: 0.55 });
export const sharedDarkTrimMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.72, metalness: 0.22, envMapIntensity: 0.38 });
export const sharedInteriorMat = new THREE.MeshStandardMaterial({ color: 0x13151a, roughness: 0.94, metalness: 0.05 });
export const sharedSeatMat = new THREE.MeshStandardMaterial({ color: 0x1e232c, roughness: 0.86, metalness: 0.06 });
export const sharedChromeMat = new THREE.MeshStandardMaterial({ color: 0xd6dde8, roughness: 0.12, metalness: 0.95, envMapIntensity: 0.86 });

export const sharedWindowGlassMat = new THREE.MeshPhysicalMaterial({
  color: 0x0b1626,
  roughness: 0.03,
  metalness: 0.14,
  clearcoat: 1.0,
  clearcoatRoughness: 0.03,
  envMapIntensity: 1.2,
  transparent: true,
  opacity: 0.44,
  depthWrite: false,
  side: THREE.DoubleSide,
});

export const sharedTrafficWindowGlassMat = new THREE.MeshStandardMaterial({
  color: 0x0b1626,
  roughness: 0.05,
  metalness: 0.35,
  envMapIntensity: 1.15,
  transparent: true,
  opacity: 0.46,
  depthWrite: false,
  side: THREE.DoubleSide,
});

export const sharedMirrorGlassMat = new THREE.MeshStandardMaterial({
  color: 0xaab9cc,
  roughness: 0.04,
  metalness: 0.96,
  envMapIntensity: 0.88,
});

// Pre-merged lightweight wheel templates for NPC traffic (4 draw calls per wheel instead of 22, ~3x fewer tris)
const sharedTrafficTireGeo = createTireLatheGeo(0.34, 0.228, 0.255, 24);
const sharedTrafficRimBarrelGeo = createRimBarrelLatheGeo(0.228, 0.22, 24);
const sharedTrafficHubGeo = new THREE.CylinderGeometry(0.06, 0.066, 0.22, 14);
sharedTrafficHubGeo.rotateZ(Math.PI / 2);
const sharedTrafficCenterCapGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.032, 14);
sharedTrafficCenterCapGeo.rotateZ(Math.PI / 2);
const sharedTrafficRotorGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.034, 18);
sharedTrafficRotorGeo.rotateZ(Math.PI / 2);
const sharedTrafficCaliperGeo = (() => {
  const g = new THREE.BoxGeometry(0.072, 0.15, 0.085);
  g.translate(0, 0.15, 0);
  g.rotateX(-0.55);
  return g;
})();

const _trafficRimGeoCache = new Map<string, THREE.BufferGeometry>();
function getMergedTrafficRimGeo(isLeftSide: boolean, darkAlloy: boolean): THREE.BufferGeometry {
  const key = `${isLeftSide ? 'L' : 'R'}_${darkAlloy ? 'D' : 'S'}`;
  const cached = _trafficRimGeoCache.get(key);
  if (cached) return cached;

  const sideSign = isLeftSide ? -1 : 1;
  const parts: THREE.BufferGeometry[] = [];
  const prep = (g: THREE.BufferGeometry) => {
    const ng = g.index ? g.toNonIndexed() : g.clone();
    if (ng.attributes.uv) ng.deleteAttribute('uv');
    return ng;
  };

  const barrel = prep(sharedTrafficRimBarrelGeo);
  if (isLeftSide) barrel.rotateY(Math.PI);
  barrel.translate(sideSign * 0.012, 0, 0);
  parts.push(barrel);

  parts.push(prep(sharedTrafficHubGeo));

  const spokeCount = darkAlloy ? 8 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const spk = prep(sharedTrafficSpokeGeo);
    spk.rotateX(a);
    spk.translate(sideSign * 0.1, Math.cos(a) * 0.044, Math.sin(a) * 0.044);
    parts.push(spk);
  }

  const merged = mergeGeometries(parts, false) ?? sharedTrafficRimBarrelGeo;
  for (const p of parts) {
    if (p !== merged) p.dispose();
  }
  _trafficRimGeoCache.set(key, merged);
  return merged;
}

export function createDetailedWheel(
  isLeftSide: boolean,
  isPlayer: boolean,
  darkAlloy = false,
  playerRotorMat?: THREE.MeshStandardMaterial,
): { hubCarrier: THREE.Group; spinGroup: THREE.Group } {
  const hubCarrier = new THREE.Group();
  const spinGroup = new THREE.Group();
  hubCarrier.add(spinGroup);

  const sideSign = isLeftSide ? -1 : 1;
  const rimMat = darkAlloy ? sharedDarkRimMat : sharedRimMat;

  if (!isPlayer) {
    const tire = new THREE.Mesh(sharedTrafficTireGeo, sharedTireMat);
    spinGroup.add(tire);

    const rim = new THREE.Mesh(getMergedTrafficRimGeo(isLeftSide, darkAlloy), rimMat);
    spinGroup.add(rim);

    const centerCap = new THREE.Mesh(sharedTrafficCenterCapGeo, sharedChromeMat);
    centerCap.position.x = sideSign * 0.112;
    spinGroup.add(centerCap);

    const rotor = new THREE.Mesh(sharedTrafficRotorGeo, sharedRotorMat);
    rotor.position.x = sideSign * 0.032;
    spinGroup.add(rotor);

    const caliper = new THREE.Mesh(
      sharedTrafficCaliperGeo,
      darkAlloy ? sharedCaliperMat : sharedSilverCaliperMat,
    );
    caliper.position.set(sideSign * 0.038, 0, 0);
    hubCarrier.add(caliper);

    return { hubCarrier, spinGroup };
  }

  const tire = new THREE.Mesh(sharedTireGeo, sharedTireMat);
  tire.castShadow = true;
  spinGroup.add(tire);

  const rimBarrel = new THREE.Mesh(sharedRimBarrelGeo, rimMat);
  rimBarrel.position.x = sideSign * 0.012;
  if (isLeftSide) rimBarrel.rotation.y = Math.PI;
  spinGroup.add(rimBarrel);

  const hub = new THREE.Mesh(sharedHubGeo, rimMat);
  spinGroup.add(hub);

  const centerCap = new THREE.Mesh(sharedCenterCapGeo, sharedCaliperMat);
  centerCap.position.x = sideSign * 0.112;
  spinGroup.add(centerCap);

  // 5-lug pattern on hub flange
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(sharedLugBoltGeo, sharedChromeMat);
    lug.position.set(sideSign * 0.108, Math.sin(a) * 0.044, Math.cos(a) * 0.044);
    spinGroup.add(lug);
  }

  // Forged 10-Spoke Y-Pattern Alloy Wheel
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const splay of [-0.19, 0.19]) {
      const spoke = new THREE.Mesh(sharedYSpokeHalfGeo, rimMat);
      spoke.rotation.x = baseAngle + splay;
      spoke.position.set(
        sideSign * 0.104,
        Math.cos(baseAngle + splay * 0.3) * 0.048,
        Math.sin(baseAngle + splay * 0.3) * 0.048,
      );
      spinGroup.add(spoke);
    }
  }

  const rotor = new THREE.Mesh(sharedRotorGeo, playerRotorMat ?? sharedRotorMat);
  rotor.position.x = sideSign * 0.036;
  spinGroup.add(rotor);

  const rotorHat = new THREE.Mesh(sharedRotorHatGeo, sharedDarkRimMat);
  rotorHat.position.x = sideSign * 0.044;
  spinGroup.add(rotorHat);

  const caliper = new THREE.Mesh(sharedCaliperGeo, sharedCaliperMat);
  caliper.position.set(sideSign * 0.042, 0, 0);
  if (isLeftSide) caliper.rotation.y = Math.PI;
  hubCarrier.add(caliper);

  return { hubCarrier, spinGroup };
}

export function addWheelArchLiners(
  parent: THREE.Group,
  coords: [number, number, boolean, boolean][],
  yCenter = 0.34,
): void {
  const archWellMat = sharedInteriorMat;
  for (const [wx, wz] of coords) {
    const well = new THREE.Mesh(sharedWheelWellGeo, archWellMat);
    well.position.set(wx * 0.94, yCenter, wz);
    parent.add(well);
  }
}

export function addSculptedWheelFlares(
  parent: THREE.Group,
  coords: [number, number, boolean, boolean][],
  mat: THREE.Material,
  yCenter = 0.34,
  flareX?: number,
): void {
  for (const [wx, wz] of coords) {
    const flare = new THREE.Mesh(sharedWheelFlareGeo, mat);
    const sideSign = Math.sign(wx) || 1;
    flare.position.set(flareX !== undefined ? sideSign * flareX : wx * 1.02, yCenter + 0.02, wz);
    parent.add(flare);
  }
}

const sharedSeatShellGeo = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(-0.18, 0.0);
  shape.quadraticCurveTo(0.02, -0.02, 0.16, 0.03);
  shape.quadraticCurveTo(0.22, 0.22, 0.25, 0.49);
  shape.quadraticCurveTo(0.24, 0.56, 0.16, 0.55);
  shape.quadraticCurveTo(0.12, 0.34, 0.06, 0.11);
  shape.quadraticCurveTo(-0.06, 0.09, -0.18, 0.08);
  shape.closePath();
  return createSmoothExtrudedShape(shape, 0.38, 0.032, 4, 16);
})();

const sharedDashCurveGeo = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(-0.2, 0.0);
  shape.quadraticCurveTo(-0.06, 0.22, 0.18, 0.21);
  shape.lineTo(0.18, 0.05);
  shape.quadraticCurveTo(-0.02, 0.02, -0.2, 0.0);
  shape.closePath();
  return createSmoothExtrudedShape(shape, 1.36, 0.025, 4, 16);
})();

export function addInteriorCabin(
  parent: THREE.Group,
  width: number,
  yFloor: number,
  zCenter: number,
  isCoupe: boolean,
  isTraffic = false,
): void {
  const tub = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.16, 1.54), sharedInteriorMat);
  tub.position.set(0, yFloor, zCenter);
  parent.add(tub);

  const dash = new THREE.Mesh(sharedDashCurveGeo, sharedInteriorMat);
  dash.scale.set(width / 1.76, 1, 1);
  dash.position.set(0, yFloor + 0.1, zCenter - 0.56);
  parent.add(dash);

  const steerRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.132, 0.02, isTraffic ? 8 : 16, isTraffic ? 16 : 32),
    sharedDarkTrimMat,
  );
  steerRim.position.set(0.32, yFloor + 0.27, zCenter - 0.36);
  steerRim.rotation.x = 0.36;
  parent.add(steerRim);

  if (!isTraffic) {
    const consoleTunnel = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 1.15, 6, 12), sharedInteriorMat);
    consoleTunnel.rotation.x = Math.PI / 2;
    consoleTunnel.position.set(0, yFloor + 0.12, zCenter - 0.05);
    parent.add(consoleTunnel);

    const binnacle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.165, 0.24, 20, 1, false, 0, Math.PI),
      sharedDarkTrimMat,
    );
    binnacle.rotation.z = Math.PI / 2;
    binnacle.rotation.y = Math.PI / 2;
    binnacle.position.set(0.32, yFloor + 0.31, zCenter - 0.54);
    parent.add(binnacle);

    const steerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 22), sharedChromeMat);
    steerHub.position.set(0.32, yFloor + 0.27, zCenter - 0.36);
    steerHub.rotation.x = Math.PI / 2 + 0.36;
    parent.add(steerHub);

    for (const ang of [0, Math.PI * 0.5, -Math.PI * 0.5]) {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.125, 0.014), sharedChromeMat);
      spk.rotation.z = ang + Math.PI;
      spk.rotation.x = 0.36;
      spk.position.set(0.32 + Math.sin(ang) * 0.06, yFloor + 0.27 - Math.cos(ang) * 0.06, zCenter - 0.36);
      parent.add(spk);
    }

    const navScreen = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.018), sharedDarkTrimMat);
    navScreen.position.set(0, yFloor + 0.32, zCenter - 0.5);
    navScreen.rotation.x = -0.18;
    parent.add(navScreen);

    const shiftStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.14, 12), sharedChromeMat);
    shiftStalk.position.set(0.06, yFloor + 0.21, zCenter - 0.16);
    parent.add(shiftStalk);
  }

  for (const side of [-1, 1]) {
    const sx = side * (width * 0.21);
    const sy = yFloor + 0.07;
    const sz = zCenter + 0.08;

    const shell = new THREE.Mesh(sharedSeatShellGeo, sharedSeatMat);
    shell.position.set(sx, sy, sz);
    shell.rotation.x = isCoupe ? 0.06 : 0;
    parent.add(shell);

    if (!isTraffic) {
      for (const bs of [-1, 1]) {
        const bolster = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.36, 8, 12), sharedDarkTrimMat);
        bolster.position.set(sx + bs * 0.16, sy + 0.26, sz + 0.11);
        bolster.rotation.x = isCoupe ? 0.24 : 0.16;
        parent.add(bolster);
      }
    }

    const headrest = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.072, 0.085, isTraffic ? 4 : 8, isTraffic ? 8 : 16),
      sharedSeatMat,
    );
    headrest.rotation.z = Math.PI / 2;
    headrest.position.set(sx, sy + 0.56, sz + 0.21);
    parent.add(headrest);
  }

  if (!isTraffic) {
    for (const side of [-1, 1]) {
      const rearRest = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.075, 8, 14), sharedSeatMat);
      rearRest.rotation.z = Math.PI / 2;
      rearRest.position.set(side * (width * 0.2), yFloor + 0.44, zCenter + 0.64);
      parent.add(rearRest);
    }
  }
}

export function addSedanGreenhouse(
  bodyPivot: THREE.Group,
  w: number,
  roofMat: THREE.Material,
  pillarMat: THREE.Material,
  roofY: number,
  beltY: number,
  zFront: number,
  zRear: number,
  isTraffic = false,
): void {
  const glassCenterZ = (zFront + zRear) * 0.5;
  const greenhouseSpan = zRear - zFront;
  const hGlass = roofY - beltY;
  const glassMat = isTraffic ? sharedTrafficWindowGlassMat : sharedWindowGlassMat;

  const roofSection = new THREE.Shape();
  const rw = w * 0.388;
  roofSection.moveTo(-rw, -0.02);
  roofSection.quadraticCurveTo(0, 0.064, rw, -0.02);
  roofSection.lineTo(rw, -0.06);
  roofSection.quadraticCurveTo(0, -0.005, -rw, -0.06);
  roofSection.closePath();
  const roofLen = greenhouseSpan * 0.58;
  const roofGeo = new THREE.ExtrudeGeometry(roofSection, {
    depth: roofLen,
    curveSegments: isTraffic ? 14 : 28,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.024,
    bevelSegments: isTraffic ? 3 : 6,
  });
  roofGeo.translate(0, roofY + 0.015, glassCenterZ - roofLen * 0.5);
  bodyPivot.add(new THREE.Mesh(roofGeo, roofMat));

  const sunroof = new THREE.Mesh(
    createCurvedGlassGeo(w * 0.48, roofLen * 0.58, 0.015, 0.008, isTraffic ? 10 : 20, isTraffic ? 4 : 10),
    glassMat,
  );
  sunroof.position.set(0, roofY + 0.095, glassCenterZ - roofLen * 0.08);
  bodyPivot.add(sunroof);

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.06, 0.058, 0.145, 0.068);
  finShape.lineTo(0.155, 0);
  finShape.closePath();
  const finGeo = createSmoothExtrudedShape(finShape, 0.028, 0.006, isTraffic ? 2 : 4, isTraffic ? 8 : 16);
  const fin = new THREE.Mesh(finGeo, pillarMat);
  fin.position.set(0, roofY + 0.095, glassCenterZ + roofLen * 0.3);
  bodyPivot.add(fin);

  const aTilt = Math.atan2(greenhouseSpan * 0.22, hGlass);
  const cTilt = Math.atan2(greenhouseSpan * 0.23, hGlass);
  const aLen = Math.hypot(greenhouseSpan * 0.22, hGlass) + 0.04;
  const cLen = Math.hypot(greenhouseSpan * 0.23, hGlass) + 0.04;

  const capSegs = isTraffic ? 4 : 8;
  const radSegs = isTraffic ? 8 : 16;

  for (const side of [-1, 1]) {
    const aP = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, aLen, capSegs, radSegs), roofMat);
    aP.position.set(side * (w * 0.405), (roofY + beltY) * 0.5, zFront + greenhouseSpan * 0.11);
    aP.rotation.x = aTilt;
    aP.rotation.z = side * 0.18;
    bodyPivot.add(aP);

    const bP = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, hGlass + 0.02, 4, radSegs), pillarMat);
    bP.scale.set(0.65, 1.0, 1.8);
    bP.position.set(side * (w * 0.415), (roofY + beltY) * 0.5, glassCenterZ - 0.04);
    bP.rotation.z = side * 0.19;
    bodyPivot.add(bP);

    const cP = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, cLen, capSegs, radSegs), roofMat);
    cP.position.set(side * (w * 0.405), (roofY + beltY) * 0.5, zRear - greenhouseSpan * 0.11);
    cP.rotation.x = -cTilt;
    cP.rotation.z = side * 0.18;
    bodyPivot.add(cP);

    const cantrailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (w * 0.41), beltY + 0.01, zFront + greenhouseSpan * 0.06),
      new THREE.Vector3(side * (w * 0.388), roofY + 0.005, zFront + greenhouseSpan * 0.25),
      new THREE.Vector3(side * (w * 0.388), roofY + 0.005, zRear - greenhouseSpan * 0.25),
      new THREE.Vector3(side * (w * 0.41), beltY + 0.01, zRear - greenhouseSpan * 0.06),
    ]);
    const cantrail = new THREE.Mesh(
      new THREE.TubeGeometry(cantrailCurve, isTraffic ? 14 : 26, 0.012, isTraffic ? 6 : 10, false),
      sharedChromeMat,
    );
    bodyPivot.add(cantrail);

    if (!isTraffic) {
      const roofChannelCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (w * 0.33), roofY + 0.028, glassCenterZ - roofLen * 0.46),
        new THREE.Vector3(side * (w * 0.32), roofY + 0.04, glassCenterZ),
        new THREE.Vector3(side * (w * 0.33), roofY + 0.028, glassCenterZ + roofLen * 0.46),
      ]);
      bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(roofChannelCurve, 18, 0.008, 8, false), pillarMat));

      const beltMolding = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.011, greenhouseSpan * 0.78, 6, 12),
        sharedChromeMat,
      );
      beltMolding.rotation.x = Math.PI / 2;
      beltMolding.position.set(side * (w * 0.442), beltY + 0.012, glassCenterZ);
      bodyPivot.add(beltMolding);
    }
  }

  for (const wx of [-w * 0.16, w * 0.14]) {
    const wiper = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, w * 0.32, 3, 6), pillarMat);
    wiper.rotation.z = 1.46;
    wiper.position.set(wx, beltY + 0.015, zFront + 0.05);
    bodyPivot.add(wiper);
  }

  const gSegX = isTraffic ? 14 : 30;
  const gSegZ = isTraffic ? 6 : 16;

  const frontWinGeo = createCurvedGlassGeo(w * 0.77, aLen, 0.052, 0.026, gSegX, gSegZ);
  const frontWin = new THREE.Mesh(frontWinGeo, glassMat);
  frontWin.position.set(0, (roofY + beltY) * 0.5, zFront + greenhouseSpan * 0.115);
  frontWin.rotation.x = -Math.PI / 2 + aTilt;
  frontWin.renderOrder = 2;
  bodyPivot.add(frontWin);

  const rearWinGeo = createCurvedGlassGeo(w * 0.75, cLen, 0.048, 0.024, gSegX, gSegZ);
  const rearWin = new THREE.Mesh(rearWinGeo, glassMat);
  rearWin.position.set(0, (roofY + beltY) * 0.5, zRear - greenhouseSpan * 0.115);
  rearWin.rotation.x = Math.PI / 2 - cTilt;
  rearWin.renderOrder = 2;
  bodyPivot.add(rearWin);

  const uSegSide = isTraffic ? 12 : 20;
  const vSegSide = isTraffic ? 5 : 8;
  for (const side of [-1, 1] as const) {
    const swGeo = createSideWindowGeo(
      side,
      zFront + greenhouseSpan * 0.225,
      zFront + greenhouseSpan * 0.035,
      zRear - greenhouseSpan * 0.225,
      zRear - greenhouseSpan * 0.035,
      beltY - 0.006,
      roofY + 0.004,
      w * 0.422,
      w * 0.386,
      0.022,
      uSegSide,
      vSegSide,
    );
    const sw = new THREE.Mesh(swGeo, glassMat);
    sw.renderOrder = 2;
    bodyPivot.add(sw);
  }
}

const _sharedProjGeo = new THREE.SphereGeometry(0.034, 24, 18);
const _sharedShroudGeo = new THREE.TorusGeometry(0.039, 0.0075, 14, 28);
const _sharedHlHousingGeo = createCurvedBumperGeo(0.36, 0.11, 0.09, 0.022);
const _sharedDrlBarGeo = createCurvedBumperGeo(0.33, 0.022, 0.045, 0.018);
const _sharedTlHousingGeo = createCurvedBumperGeo(0.4, 0.115, 0.085, 0.022);
const _sharedTlBarGeo = createCurvedBumperGeo(0.35, 0.032, 0.045, 0.02);
const _sharedBlinkerPodGeo = new THREE.CapsuleGeometry(0.018, 0.075, 8, 14);
_sharedBlinkerPodGeo.rotateZ(Math.PI / 2);

export function addMultiElementLightClusters(
  bodyPivot: THREE.Group,
  width: number,
  len: number,
  lightY: number,
  headLightMat: THREE.Material,
  tailLightMat: THREE.Material,
  leftBlinkerMat: THREE.Material,
  rightBlinkerMat: THREE.Material,
  fullWidthTailbar = false,
  frontZ?: number,
  rearZ?: number,
  tailY?: number,
): void {
  const clusterScale = THREE.MathUtils.clamp(width / 1.84, 0.85, 1.25);
  const hlZ = frontZ ?? -len * 0.49;
  const tlZ = rearZ ?? len * 0.485;
  const tlY = tailY ?? lightY + 0.06;

  for (const side of [-1, 1]) {
    // Front Multi-Projector Optical Headlight Assembly
    const hlGroup = new THREE.Group();
    hlGroup.position.set(side * (width * 0.34), lightY, hlZ);
    hlGroup.rotation.y = side * -0.22;
    hlGroup.scale.setScalar(clusterScale);

    const hlHousing = new THREE.Mesh(_sharedHlHousingGeo, sharedDarkTrimMat);
    hlGroup.add(hlHousing);

    const drl = new THREE.Mesh(_sharedDrlBarGeo, headLightMat);
    drl.position.set(0, -0.028, -0.016);
    hlGroup.add(drl);

    for (const px of [-0.072, 0.068]) {
      const proj = new THREE.Mesh(_sharedProjGeo, headLightMat);
      proj.position.set(px, 0.014, -0.008);
      hlGroup.add(proj);

      const shroud = new THREE.Mesh(_sharedShroudGeo, sharedChromeMat);
      shroud.position.set(px, 0.014, -0.004);
      hlGroup.add(shroud);
    }
    bodyPivot.add(hlGroup);

    // Rear Wrap-Around 3-Blade Sequential LED Taillight Cluster
    const tlGroup = new THREE.Group();
    tlGroup.position.set(side * (width * 0.335), tlY, tlZ);
    tlGroup.rotation.y = Math.PI + side * -0.18;
    tlGroup.scale.setScalar(clusterScale);

    const tlHousing = new THREE.Mesh(_sharedTlHousingGeo, sharedDarkTrimMat);
    tlGroup.add(tlHousing);

    const tlUpper = new THREE.Mesh(_sharedTlBarGeo, tailLightMat);
    tlUpper.position.set(0, 0.026, -0.014);
    tlGroup.add(tlUpper);

    const tlMid = new THREE.Mesh(_sharedTlBarGeo, tailLightMat);
    tlMid.scale.set(0.92, 0.72, 1);
    tlMid.position.set(side * -0.008, 0.003, -0.015);
    tlGroup.add(tlMid);

    const tlLower = new THREE.Mesh(_sharedTlBarGeo, tailLightMat);
    tlLower.scale.set(0.8, 0.7, 1);
    tlLower.position.set(side * -0.018, -0.019, -0.014);
    tlGroup.add(tlLower);

    const blinker = new THREE.Mesh(
      _sharedBlinkerPodGeo,
      side < 0 ? leftBlinkerMat : rightBlinkerMat,
    );
    blinker.position.set(side * -0.11, -0.032, -0.016);
    tlGroup.add(blinker);

    bodyPivot.add(tlGroup);
  }

  if (fullWidthTailbar) {
    const centerBar = new THREE.Mesh(
      createCurvedBumperGeo(width * 0.42, 0.024, 0.04, 0.008),
      tailLightMat,
    );
    centerBar.rotation.y = Math.PI;
    centerBar.position.set(0, tlY + 0.01, tlZ + 0.015);
    bodyPivot.add(centerBar);
  }
}
