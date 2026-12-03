import * as THREE from 'three';
import { EXPRESSWAY } from '../constants';
import {
  FacilityProfile,
  getActiveIcLocal,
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
  radialSegs = 14,
): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  const rings = 9;
  const rootEmbed = -0.45;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const y = THREE.MathUtils.lerp(rootEmbed, height, t);
    const rootFlare = Math.pow(Math.max(0, 1 - t * 3.0), 2.0) * baseRadius * 0.72;
    const r = THREE.MathUtils.lerp(baseRadius, topRadius, Math.pow(t, 0.78)) + rootFlare;
    profile.push(new THREE.Vector2(Math.max(0.03, r), y));
  }
  const geo = new THREE.LatheGeometry(profile, radialSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const t = Math.min(1, Math.max(0, (vy - rootEmbed) / (height - rootEmbed)));
    const angle = Math.atan2(vz, vx);
    const rootWeight = Math.pow(Math.max(0, 1 - t * 2.5), 1.6);
    const flute = 1 + Math.sin(angle * 5 + t * 2.2) * 0.24 * rootWeight + Math.cos(angle * 7 - t * 6.0) * 0.06;
    const bendX = Math.sin(t * Math.PI * 0.85) * 0.14;
    const bendZ = Math.cos(t * Math.PI * 0.7) * 0.08 - 0.08;
    pos.setXYZ(i, vx * flute + bendX, vy, vz * flute + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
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

  if (getActiveIcLocal()) {
    const hillL = 2.8 + 2.2 * Math.sin(terS * 0.014);
    const hillR = 2.6 + 2.0 * Math.cos(terS * 0.012);
    const farL = 12 + 8 * Math.sin(terS * 0.005);
    const farR = 12 + 8 * Math.cos(terS * 0.0045);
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
      lx: [-7.85, -36, -98, -220, -470],
      ly: [tcy - 0.06, tcy + hillL * 0.4, tcy + hillL * 1.1, Math.max(-18, tcy + farL), -32],
      rx: [7.35, 36, 98, 220, 480],
      ry: [tcy - 0.06, tcy + hillR * 0.4, tcy + hillR * 1.1, Math.max(-18, tcy + farR), -32],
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
  const tunnelMountW = isTunnelAt(terS) ? 1.0 : isTunnelAt(terS + 25) || isTunnelAt(terS - 25) ? 0.55 : 0;

  const viaductWL = smoothstep(0.6, 2.2, tcy) * (1 - rampTerrainW);
  const viaductWR = smoothstep(0.6, 2.2, tcy);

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
    tunnelMountW * 11.5;
  const hillRBase =
    THREE.MathUtils.lerp(8.0 + 5.5 * Math.cos(terS * 0.009), -10, viaductWR) + tunnelMountW * 11.5;
  const hillL = THREE.MathUtils.lerp(hillLBase, Math.min(hillLBase, -1.6), urbanW * 0.85);
  const hillR = THREE.MathUtils.lerp(hillRBase, Math.min(hillRBase, -1.6), urbanW * 0.85);
  const farPeakL = THREE.MathUtils.lerp(20 + 14 * Math.sin(terS * 0.0045), -32, surugaW);
  const farPeakR = 19 + 14 * Math.cos(terS * 0.0038);

  const terLeftEdgeXFinal = terLeftEdge;
  const terLeftEdgeY = THREE.MathUtils.lerp(tRampY - 0.08, tcy - 16, viaductWL);
  const terLeftMidBase = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(-30, Math.min(-42, terLeftEdge - 17.5), rampTerrainW),
    -69.5,
    surugaW,
  );
  const terLeftMidAfterJct = THREE.MathUtils.lerp(terLeftMidBase, Math.min(terLeftMidBase, -42), jctLeftBasinW);
  const terLeftMid = THREE.MathUtils.lerp(terLeftMidAfterJct, Math.min(terLeftMidAfterJct, -90), icExitBasinW);
  const terLeftMidYBase = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(tcy + hillL * 0.65, tRampY - 0.05, rampTerrainW),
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

  const terRightEdgeY = THREE.MathUtils.lerp(tcy - 0.1, tcy - 16, viaductWR);
  const terRightMidX = THREE.MathUtils.lerp(45, 52, jctRightBasinW);
  const terRightMidYRaw = THREE.MathUtils.lerp(tcy + hillR * 0.6, tcy - 4.6, jctRightBasinW);
  const terRightMidY = THREE.MathUtils.lerp(terRightMidYRaw, tcy - 2.6, urbanW);
  const terRightOuterX = THREE.MathUtils.lerp(96, 134, jctRightBasinW);
  const terRightOuterYRaw = THREE.MathUtils.lerp(tcy + hillR * 1.1, tcy - 5.2, jctRightBasinW);
  const terRightOuterY = THREE.MathUtils.lerp(terRightOuterYRaw, tcy - 2.8, urbanW);
  const terRightFarX = THREE.MathUtils.lerp(220, 255, jctRightBasinW);
  const terRightFarY = THREE.MathUtils.lerp(Math.max(-18, tcy + farPeakR), tcy - 4.5, jctRightBasinW);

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
    lx: [terLeftEdgeXFinal, terLeftMid, terLeftOuterX, terLeftFarX, -470],
    ly: [terLeftEdgeY, terLeftMidY, terLeftOuterY, terLeftFarY, -32],
    rx: [24.3, terRightMidX, terRightOuterX, terRightFarX, 480],
    ry: [terRightEdgeY, terRightMidY, terRightOuterY, terRightFarY, -32],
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
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const rHoriz = Math.hypot(vx, vz);
    if (rHoriz < 0.001) {
      pos.setY(i, vy + yOffset + (vy > 0 ? 0.12 : 0.28));
      continue;
    }
    const hNorm = Math.min(1, Math.max(0, (vy + height * 0.5) / height));
    const angle = Math.atan2(vz, vx);
    const lobe =
      1.0 +
      Math.sin(angle * 5 + phase + hNorm * 3.1) * 0.17 +
      Math.cos(angle * 8 - phase * 1.3 + hNorm * 5.2) * 0.09;
    const profileBulge = 1.0 + Math.sin(hNorm * Math.PI) * 0.18;
    const rimDroop = Math.pow(1 - hNorm, 1.8) * (0.28 + 0.16 * Math.sin(angle * 5 + phase));
    const scaleR = lobe * profileBulge;
    pos.setXYZ(i, vx * scaleR, vy + yOffset - rimDroop, vz * scaleR);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createSculptedBroadleafCrownGeo(radius: number, yOffset: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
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
      Math.sin(nx * 4.2 + nz * 3.1) * 0.16 +
      Math.cos(ny * 4.8 - nx * 2.7) * 0.14 +
      Math.sin(nz * 5.6 + ny * 2.1) * 0.08;
    const squashY = ny < 0 ? 0.72 : 0.88;
    pos.setXYZ(i, vx * lobe * 1.12, vy * lobe * squashY + yOffset, vz * lobe * 1.12);
  }
  geo.computeVertexNormals();
  return geo;
}
