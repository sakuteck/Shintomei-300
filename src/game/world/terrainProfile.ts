import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EXPRESSWAY, IC_LOCAL_SIG_DISTANCES } from '../constants';
import {
  FacilityProfile,
  getActiveIcLocal,
  getActiveIcLocalAnchor,
  getActiveJctBranch,
  getActiveJctBranchAnchor,
  getFacilityProfileAt,
  getMilestoneNear,
  getUrbanDensityAt,
  isTunnelAt,
  roadCenterDX,
  roadCenterX,
  roadElevationY,
  smoothstep,
} from './routeGeometry';

export const TOTAL_SEGMENTS = EXPRESSWAY.VISIBLE_SEGMENTS_BEHIND + EXPRESSWAY.VISIBLE_SEGMENTS_AHEAD;
export const ROW_COUNT = TOTAL_SEGMENTS + 1;

export function createRibbonGeometry(crossSectionCount: number, withVertexColors = false): THREE.BufferGeometry {
  const vertCount = ROW_COUNT * crossSectionCount;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let r = 0; r < TOTAL_SEGMENTS; r++) {
    for (let c = 0; c < crossSectionCount - 1; c++) {
      const a = r * crossSectionCount + c;
      const b = a + 1;
      const d = (r + 1) * crossSectionCount + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (withVertexColors) {
    const colors = new Float32Array(vertCount * 3);
    colors.fill(1);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  return geo;
}

export function createSculptedTreeTrunkGeo(
  height: number,
  baseRadius: number,
  topRadius: number,
  radialSegs = 12,
): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  const rings = 8;
  const rootEmbed = -0.5;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const y = THREE.MathUtils.lerp(rootEmbed, height, t);
    const rootFlare = Math.pow(Math.max(0, 1 - t * 3.0), 2.0) * baseRadius * 0.85;
    const r = THREE.MathUtils.lerp(baseRadius, topRadius, Math.pow(t, 0.78)) + rootFlare;
    profile.push(new THREE.Vector2(Math.max(0.03, r), y));
  }
  const trunkLathe = new THREE.LatheGeometry(profile, radialSegs);
  const pos = trunkLathe.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const t = Math.min(1, Math.max(0, (vy - rootEmbed) / (height - rootEmbed)));
    const angle = Math.atan2(vz, vx);
    const rootWeight = Math.pow(Math.max(0, 1 - t * 2.5), 1.6);
    const flute = 1 + Math.sin(angle * 5 + t * 2.2) * 0.26 * rootWeight + Math.cos(angle * 7 - t * 6.0) * 0.06;
    const bendX = Math.sin(t * Math.PI * 0.85) * 0.16;
    const bendZ = Math.cos(t * Math.PI * 0.7) * 0.09 - 0.08;
    pos.setXYZ(i, vx * flute + bendX, vy, vz * flute + bendZ);
  }
  trunkLathe.computeVertexNormals();

  // Merge 2 forked upper structural branches for organic silhouette
  const parts: THREE.BufferGeometry[] = [trunkLathe.toNonIndexed()];
  trunkLathe.dispose();
  const branchAngles = [0.55, 3.65];
  for (let b = 0; b < branchAngles.length; b++) {
    const ang = branchAngles[b];
    const startY = height * (0.56 + b * 0.11);
    const branchLen = Math.max(0.85, height * (0.34 - b * 0.03));
    const endY = startY + branchLen * 0.72;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * topRadius * 0.4, startY, sa * topRadius * 0.4),
      new THREE.Vector3(ca * branchLen * 0.55, startY + branchLen * 0.42, sa * branchLen * 0.55),
      new THREE.Vector3(ca * branchLen * 0.95, endY, sa * branchLen * 0.95),
    ]);
    const tube = new THREE.TubeGeometry(curve, 6, Math.max(0.055, topRadius * (0.58 - b * 0.06)), 6, false);
    parts.push(tube.toNonIndexed());
    tube.dispose();
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return new THREE.CylinderGeometry(topRadius, baseRadius, height, 12);
  merged.computeVertexNormals();
  return merged;
}

export interface TerrainCrossProfile {
  tcx: number;
  tcy: number;
  tRightX: number;
  tRightZ: number;
  tProf: FacilityProfile;
  tRampY: number;
  surugaW: number;
  viaductWL: number;
  viaductWR: number;
  lx: [number, number, number, number, number];
  ly: [number, number, number, number, number];
  rx: [number, number, number, number, number];
  ry: [number, number, number, number, number];
  lx9: number[];
  ly9: number[];
  rx9: number[];
  ry9: number[];
}

function buildSmoothNineColumns(
  xs: [number, number, number, number, number],
  ys: [number, number, number, number, number],
  terS: number,
  flatMask: number,
  baseY: number,
  flatInnerCol = false,
): { x9: number[]; y9: number[] } {
  const x9: number[] = new Array(9);
  const y9: number[] = new Array(9);
  for (let i = 0; i < 5; i++) {
    x9[i * 2] = xs[i];
    y9[i * 2] = ys[i];
  }
  for (let i = 0; i < 4; i++) {
    const tMid = i === 0 ? 0.46 : 0.5;
    const xm = THREE.MathUtils.lerp(xs[i], xs[i + 1], tMid);
    const ymLin = THREE.MathUtils.lerp(ys[i], ys[i + 1], tMid);
    if (flatInnerCol && i === 0) {
      x9[1] = xm;
      y9[1] = ymLin;
      continue;
    }
    const distScale = i === 0 ? 0.25 : i === 1 ? 0.65 : i === 2 ? 0.95 : 0.45;
    const ridgeWave =
      (Math.sin(terS * 0.017 + xm * 0.031) * 0.72 + Math.cos(terS * 0.009 - xm * 0.018) * 0.48) *
      distScale *
      (1 - flatMask);
    x9[i * 2 + 1] = xm;
    y9[i * 2 + 1] = THREE.MathUtils.lerp(ymLin + ridgeWave, baseY - 0.14, flatMask * (i < 3 ? 0.95 : 0));
  }
  return { x9, y9 };
}

export function computeTerrainCrossProfile(terS: number, branchS0: number): TerrainCrossProfile {
  const tcx = roadCenterX(terS);
  const tcy = roadElevationY(terS);
  const tdx = roadCenterDX(terS);
  const tLenXZ = Math.hypot(tdx, 1);
  const tRightX = 1 / tLenXZ;
  const tRightZ = tdx / tLenXZ;
  const tProf = getFacilityProfileAt(terS);
  const tRampY = tProf.hasRamp ? tProf.facilityY : tcy;

  const icLocal = getActiveIcLocal();
  const icAnchor = getActiveIcLocalAnchor();
  if (icLocal && icAnchor) {
    const u = terS - icAnchor.s0;
    let crossFlatW = 0;
    for (let i = 0; i < IC_LOCAL_SIG_DISTANCES.length; i++) {
      const dist = IC_LOCAL_SIG_DISTANCES[i];
      const w = 1 - smoothstep(22, 62, Math.abs(u - dist));
      if (w > crossFlatW) crossFlatW = w;
    }

    const hillL = 1.6 + 1.0 * Math.sin(terS * 0.011);
    const hillR = 1.5 + 0.95 * Math.cos(terS * 0.01);
    const farL = 6.2 + 3.2 * Math.sin(terS * 0.0045);
    const farR = 6.2 + 3.2 * Math.cos(terS * 0.004);

    const terraceY = THREE.MathUtils.lerp(tcy - 0.05, tcy - 0.12, crossFlatW);
    const lx: [number, number, number, number, number] = [-7.85, -42, -108, -230, -470];
    const ly: [number, number, number, number, number] = [
      terraceY,
      terraceY,
      THREE.MathUtils.lerp(tcy + hillL * 0.85, tcy - 0.12, crossFlatW),
      THREE.MathUtils.lerp(Math.max(-18, tcy + farL), tcy - 0.12, crossFlatW),
      THREE.MathUtils.lerp(-28, tcy - 12, crossFlatW),
    ];
    const rx: [number, number, number, number, number] = [7.35, 42, 108, 230, 480];
    const ry: [number, number, number, number, number] = [
      terraceY,
      terraceY,
      THREE.MathUtils.lerp(tcy + hillR * 0.85, tcy - 0.12, crossFlatW),
      THREE.MathUtils.lerp(Math.max(-18, tcy + farR), tcy - 0.12, crossFlatW),
      THREE.MathUtils.lerp(-28, tcy - 12, crossFlatW),
    ];

    const l9 = buildSmoothNineColumns(lx, ly, terS, crossFlatW, tcy, true);
    const r9 = buildSmoothNineColumns(rx, ry, terS, crossFlatW, tcy, true);

    return {
      tcx,
      tcy,
      tRightX,
      tRightZ,
      tProf,
      tRampY: tcy,
      surugaW: 0,
      viaductWL: 0,
      viaductWR: 0,
      lx,
      ly,
      rx,
      ry,
      lx9: l9.x9,
      ly9: l9.y9,
      rx9: r9.x9,
      ry9: r9.y9,
    };
  }

  const terLeftEdge =
    tProf.terrainLeftEdgeX !== undefined
      ? tProf.terrainLeftEdgeX
      : tProf.hasRamp
        ? Math.min(-8.6, tProf.outerX - 0.5)
        : -8.6;
  const rampTerrainW = smoothstep(-9.0, -14.0, terLeftEdge);
  const surugaW =
    tProf.milestone?.styleId === 'suruga-sa'
      ? Math.min(smoothstep(-215, -165, tProf.ds), 1 - smoothstep(165, 215, tProf.ds))
      : 0;

  let jctLeftBasinW = 0;
  let jctRightBasinW = 0;
  if (getActiveJctBranch() && getActiveJctBranchAnchor()) {
    const bu = terS - branchS0;
    jctLeftBasinW = 1 - smoothstep(380, 620, bu);
    jctRightBasinW = 1 - smoothstep(120, 320, bu);
  } else {
    const jctNear = getMilestoneNear(terS, 1360, 'jct');
    if (jctNear) {
      jctLeftBasinW = Math.min(smoothstep(-380, -220, jctNear.ds), 1 - smoothstep(420, 620, jctNear.ds));
      const jctPreBranchRightW = Math.min(smoothstep(-220, -100, jctNear.ds), 1 - smoothstep(1050, 1340, jctNear.ds));
      jctRightBasinW = Math.max(jctLeftBasinW, jctPreBranchRightW);
    }
  }

  const urbanW = getUrbanDensityAt(terS) * (1 - surugaW);
  const tunnelMountW = isTunnelAt(terS)
    ? 1.0
    : isTunnelAt(terS + 25) || isTunnelAt(terS - 25)
      ? 0.72
      : isTunnelAt(terS + 55) || isTunnelAt(terS - 55)
        ? 0.36
        : 0;
  const tunnelTerrainSuppress = smoothstep(0.0, 0.45, tunnelMountW);

  const viaductWL = smoothstep(0.6, 2.2, tcy) * (1 - rampTerrainW) * (1 - tunnelTerrainSuppress);
  const viaductWR = smoothstep(0.6, 2.2, tcy) * (1 - tunnelTerrainSuppress);

  const icNearTer = !getActiveJctBranch() ? getMilestoneNear(terS, 320, 'ic') : null;
  const icExitBasinW = icNearTer
    ? Math.min(smoothstep(55, 130, icNearTer.ds), 1 - smoothstep(255, 320, icNearTer.ds))
    : 0;

  const hillLBase =
    THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(8.5 + 6.5 * Math.sin(terS * 0.011), -10, viaductWL),
      1.5,
      rampTerrainW,
    ) +
    tunnelMountW * 16.5;
  const hillRBase =
    THREE.MathUtils.lerp(8.0 + 5.5 * Math.cos(terS * 0.009), -10, viaductWR) + tunnelMountW * 16.5;
  const hillL = THREE.MathUtils.lerp(hillLBase, Math.min(hillLBase, -1.6), urbanW * 0.85);
  const hillR = THREE.MathUtils.lerp(hillRBase, Math.min(hillRBase, -1.6), urbanW * 0.85);
  const farPeakL = THREE.MathUtils.lerp(20 + 14 * Math.sin(terS * 0.0045), -32, surugaW);
  const farPeakR = 19 + 14 * Math.cos(terS * 0.0038);

  const terLeftEdgeXFinal = terLeftEdge;
  const terLeftEdgeY = THREE.MathUtils.lerp(tRampY - 0.08, tcy - 16, viaductWL) + tunnelMountW * 0.9;
  const terLeftMidBase = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(-30, Math.min(-42, terLeftEdge - 17.5), rampTerrainW),
    -69.5,
    surugaW,
  );
  const terLeftMidAfterJct = THREE.MathUtils.lerp(terLeftMidBase, Math.min(terLeftMidBase, -42), jctLeftBasinW);
  const terLeftMid = THREE.MathUtils.lerp(terLeftMidAfterJct, Math.min(terLeftMidAfterJct, -90), icExitBasinW);
  const terLeftMidYBase = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(tcy + hillL * 0.72, tRampY - 0.05, rampTerrainW),
    tRampY - 0.18,
    surugaW,
  );
  const terLeftMidYUrban = THREE.MathUtils.lerp(terLeftMidYBase, tcy - 2.6, urbanW * (1 - rampTerrainW));
  const terLeftMidYAfterJct = THREE.MathUtils.lerp(terLeftMidYUrban, tcy - 5.2, jctLeftBasinW);
  const terLeftMidY = THREE.MathUtils.lerp(terLeftMidYAfterJct, tcy - 0.75, icExitBasinW);
  const terLeftOuterX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-94, -124, icExitBasinW), -135, jctLeftBasinW);
  const terLeftOuterYRaw = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(THREE.MathUtils.lerp(tcy + hillL * 1.15, -32, surugaW), tcy + 2.2, icExitBasinW),
    tcy - 5.5,
    jctLeftBasinW,
  );
  const terLeftOuterY = THREE.MathUtils.lerp(terLeftOuterYRaw, tcy - 2.8, urbanW * (1 - surugaW));
  const terLeftFarX = THREE.MathUtils.lerp(-215, -250, jctLeftBasinW);
  const terLeftFarY = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(Math.max(-18, tcy + farPeakL), -33, surugaW),
    tcy - 5.0,
    jctLeftBasinW,
  );

  const terRightEdgeY = THREE.MathUtils.lerp(tcy - 0.1, tcy - 16, viaductWR) + tunnelMountW * 0.9;
  const terRightMidX = THREE.MathUtils.lerp(45, 52, jctRightBasinW);
  const terRightMidYRaw = THREE.MathUtils.lerp(tcy + hillR * 0.72, tcy - 4.6, jctRightBasinW);
  const terRightMidY = THREE.MathUtils.lerp(terRightMidYRaw, tcy - 2.6, urbanW);
  const terRightOuterX = THREE.MathUtils.lerp(96, 134, jctRightBasinW);
  const terRightOuterYRaw = THREE.MathUtils.lerp(tcy + hillR * 1.1, tcy - 5.2, jctRightBasinW);
  const terRightOuterY = THREE.MathUtils.lerp(terRightOuterYRaw, tcy - 2.8, urbanW);
  const terRightFarX = THREE.MathUtils.lerp(220, 255, jctRightBasinW);
  const terRightFarY = THREE.MathUtils.lerp(Math.max(-18, tcy + farPeakR), tcy - 4.5, jctRightBasinW);

  const lx: [number, number, number, number, number] = [terLeftEdgeXFinal, terLeftMid, terLeftOuterX, terLeftFarX, -470];
  const ly: [number, number, number, number, number] = [terLeftEdgeY, terLeftMidY, terLeftOuterY, terLeftFarY, -32];
  const rx: [number, number, number, number, number] = [24.3, terRightMidX, terRightOuterX, terRightFarX, 480];
  const ry: [number, number, number, number, number] = [terRightEdgeY, terRightMidY, terRightOuterY, terRightFarY, -32];

  const flatMask = Math.max(urbanW * 0.85, surugaW * 0.6);
  const l9 = buildSmoothNineColumns(lx, ly, terS, flatMask, tcy);
  const r9 = buildSmoothNineColumns(rx, ry, terS, flatMask, tcy);

  return {
    tcx,
    tcy,
    tRightX,
    tRightZ,
    tProf,
    tRampY,
    surugaW,
    viaductWL,
    viaductWR,
    lx,
    ly,
    rx,
    ry,
    lx9: l9.x9,
    ly9: l9.y9,
    rx9: r9.x9,
    ry9: r9.y9,
  };
}

export function sampleProfileYAndSlope(
  xs: [number, number, number, number, number],
  ys: [number, number, number, number, number],
  targetX: number,
  isLeft: boolean,
): { y: number; slope: number } {
  for (let i = 0; i < 4; i++) {
    const xA = xs[i];
    const xB = xs[i + 1];
    const inside = isLeft ? targetX <= xA && targetX >= xB : targetX >= xA && targetX <= xB;
    if (inside || i === 3) {
      const span = xB - xA;
      const t = Math.abs(span) < 1e-4 ? 0 : THREE.MathUtils.clamp((targetX - xA) / span, 0, 1);
      const y = THREE.MathUtils.lerp(ys[i], ys[i + 1], t);
      const slope = Math.abs(span) < 1e-4 ? 0 : (ys[i + 1] - ys[i]) / Math.abs(span);
      return { y, slope };
    }
  }
  return { y: ys[1], slope: 0 };
}

export function createSculptedCedarCrownGeo(
  radius: number,
  height: number,
  radialSegs: number,
  heightSegs: number,
  yOffset: number,
  phase: number,
): THREE.BufferGeometry {
  const segR = Math.max(12, radialSegs);
  const segH = Math.max(5, heightSegs);
  const geo = new THREE.ConeGeometry(radius, height, segR, segH, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const rHoriz = Math.hypot(vx, vz);
    if (rHoriz < 0.001) {
      pos.setY(i, vy + yOffset + (vy > 0 ? 0.16 : 0.28));
      continue;
    }
    const hNorm = Math.min(1, Math.max(0, (vy + height * 0.5) / height));
    const angle = Math.atan2(vz, vx);
    const lobe =
      1.0 +
      Math.sin(angle * 6 + phase + hNorm * 3.4) * 0.18 +
      Math.cos(angle * 10 - phase * 1.3 + hNorm * 5.8) * 0.095 +
      Math.sin(hNorm * Math.PI * 5 + phase) * 0.06;
    const profileBulge = 1.0 + Math.sin(hNorm * Math.PI) * 0.18;
    const rimDroop = Math.pow(1 - hNorm, 1.75) * (0.28 + 0.18 * Math.sin(angle * 6 + phase));
    const scaleR = lobe * profileBulge;
    pos.setXYZ(i, vx * scaleR, vy + yOffset - rimDroop, vz * scaleR);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createMergedSculptedCedarCrownGeo(): THREE.BufferGeometry {
  const tiers: Array<{ r: number; h: number; segR: number; segH: number; y: number; ph: number; tint: [number, number, number] }> = [
    { r: 2.85, h: 4.9, segR: 16, segH: 6, y: 4.7, ph: 0.0, tint: [0.88, 0.89, 0.88] },
    { r: 2.22, h: 4.5, segR: 14, segH: 5, y: 7.2, ph: 1.35, tint: [0.97, 0.99, 0.96] },
    { r: 1.42, h: 3.9, segR: 12, segH: 5, y: 9.6, ph: 2.7, tint: [1.06, 1.09, 1.03] },
  ];

  const parts: THREE.BufferGeometry[] = [];
  for (const t of tiers) {
    const raw = createSculptedCedarCrownGeo(t.r, t.h, t.segR, t.segH, t.y, t.ph);
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (g !== raw) raw.dispose();
    if (g.attributes.uv) g.deleteAttribute('uv');
    const count = g.attributes.position.count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = t.tint[0];
      cols[i * 3 + 1] = t.tint[1];
      cols[i * 3 + 2] = t.tint[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(g);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return createSculptedCedarCrownGeo(2.85, 8.6, 16, 8, 6.8, 0.0);
  merged.computeVertexNormals();
  return merged;
}

export function createSculptedBroadleafCrownGeo(radius: number, yOffset: number): THREE.BufferGeometry {
  const lobeSpecs: { ox: number; oy: number; oz: number; r: number; ph: number }[] = [
    { ox: 0, oy: 0.14 * radius, oz: 0, r: radius * 0.88, ph: 0.2 },
    { ox: -0.44 * radius, oy: -0.08 * radius, oz: 0.28 * radius, r: radius * 0.64, ph: 1.7 },
    { ox: 0.46 * radius, oy: -0.05 * radius, oz: -0.22 * radius, r: radius * 0.62, ph: 3.1 },
    { ox: -0.1 * radius, oy: -0.12 * radius, oz: -0.42 * radius, r: radius * 0.58, ph: 4.5 },
  ];

  const parts: THREE.BufferGeometry[] = [];
  for (let l = 0; l < lobeSpecs.length; l++) {
    const spec = lobeSpecs[l];
    const geo = new THREE.IcosahedronGeometry(spec.r, 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const len = Math.hypot(vx, vy, vz) || 1;
      const nx = vx / len;
      const ny = vy / len;
      const nz = vz / len;
      const lobe =
        1.0 +
        Math.sin(nx * 4.5 + nz * 3.2 + spec.ph) * 0.15 +
        Math.cos(ny * 5.0 - nx * 2.9 - spec.ph) * 0.12 +
        Math.sin(nz * 6.2 + ny * 2.4) * 0.08;
      const squashY = ny < 0 ? 0.72 : 0.88;
      pos.setXYZ(
        i,
        vx * lobe * 1.1 + spec.ox,
        vy * lobe * squashY + yOffset + spec.oy,
        vz * lobe * 1.1 + spec.oz,
      );
    }
    geo.computeVertexNormals();
    parts.push(geo.toNonIndexed());
    geo.dispose();
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return new THREE.IcosahedronGeometry(radius, 2);
  merged.computeVertexNormals();
  return merged;
}

export function createHighDetailCedarCrownGeo(): THREE.BufferGeometry {
  const tiers: Array<{ r: number; h: number; segR: number; segH: number; y: number; ph: number; tint: [number, number, number] }> = [
    { r: 2.92, h: 4.5, segR: 24, segH: 8, y: 4.4, ph: 0.0, tint: [0.85, 0.86, 0.85] },
    { r: 2.45, h: 4.2, segR: 22, segH: 7, y: 6.4, ph: 1.15, tint: [0.94, 0.96, 0.93] },
    { r: 1.88, h: 3.9, segR: 18, segH: 6, y: 8.35, ph: 2.35, tint: [1.02, 1.05, 0.99] },
    { r: 1.24, h: 3.5, segR: 14, segH: 5, y: 10.15, ph: 3.55, tint: [1.08, 1.12, 1.04] },
  ];

  const parts: THREE.BufferGeometry[] = [];
  for (const t of tiers) {
    const raw = createSculptedCedarCrownGeo(t.r, t.h, t.segR, t.segH, t.y, t.ph);
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (g !== raw) raw.dispose();
    if (g.attributes.uv) g.deleteAttribute('uv');
    const count = g.attributes.position.count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = t.tint[0];
      cols[i * 3 + 1] = t.tint[1];
      cols[i * 3 + 2] = t.tint[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(g);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return createMergedSculptedCedarCrownGeo();
  merged.computeVertexNormals();
  return merged;
}

export function createHighDetailBroadleafCrownGeo(radius: number, yOffset: number): THREE.BufferGeometry {
  const lobeSpecs: { ox: number; oy: number; oz: number; r: number; ph: number }[] = [
    { ox: 0, oy: 0.18 * radius, oz: 0, r: radius * 0.86, ph: 0.2 },
    { ox: -0.46 * radius, oy: -0.06 * radius, oz: 0.30 * radius, r: radius * 0.64, ph: 1.7 },
    { ox: 0.48 * radius, oy: -0.04 * radius, oz: -0.22 * radius, r: radius * 0.62, ph: 3.1 },
    { ox: -0.12 * radius, oy: -0.12 * radius, oz: -0.44 * radius, r: radius * 0.58, ph: 4.5 },
    { ox: 0.22 * radius, oy: 0.32 * radius, oz: 0.26 * radius, r: radius * 0.48, ph: 5.4 },
  ];

  const parts: THREE.BufferGeometry[] = [];
  for (let l = 0; l < lobeSpecs.length; l++) {
    const spec = lobeSpecs[l];
    const geo = new THREE.IcosahedronGeometry(spec.r, 3);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const len = Math.hypot(vx, vy, vz) || 1;
      const nx = vx / len;
      const ny = vy / len;
      const nz = vz / len;
      const lobe =
        1.0 +
        Math.sin(nx * 5.2 + nz * 3.8 + spec.ph) * 0.16 +
        Math.cos(ny * 5.6 - nx * 3.1 - spec.ph) * 0.13 +
        Math.sin(nz * 7.2 + ny * 3.0) * 0.09;
      const squashY = ny < 0 ? 0.72 : 0.88;
      pos.setXYZ(
        i,
        vx * lobe * 1.1 + spec.ox,
        vy * lobe * squashY + yOffset + spec.oy,
        vz * lobe * 1.1 + spec.oz,
      );
    }
    geo.computeVertexNormals();
    parts.push(geo.toNonIndexed());
    geo.dispose();
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return createSculptedBroadleafCrownGeo(radius, yOffset);
  merged.computeVertexNormals();
  return merged;
}
