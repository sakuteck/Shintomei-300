import * as THREE from 'three';
import {
  EXPRESSWAY,
  IC_LOCAL_LENGTH_M,
  IC_LOCAL_SIG_DISTANCES,
  JCT_BRANCH_LENGTH_M,
  PARKING_BAY_COORDS,
  ROUTE_TOTAL_LENGTH_M,
  RouteMilestone,
  SHIN_TOMEI_ROUTE,
} from '../constants';
import { createJctRampCurve } from '../models';
import { isLocalRoadStoreApron } from './localStoreLayout';

export interface JctBranchAnchor {
  x: number;
  y: number;
  z: number;
  fwdX: number;
  fwdY: number;
  fwdZ: number;
  s0: number;
  dx0: number;
  dy0: number;
}

let activeJctBranchMilestone: RouteMilestone | null = null;
let activeJctBranchSeed = 0;
let activeJctBranchAnchor: JctBranchAnchor | null = null;

let activeIcLocalMilestone: RouteMilestone | null = null;
let activeIcLocalAnchor: JctBranchAnchor | null = null;

export function setActiveJctBranchState(
  milestone: RouteMilestone | null,
  seed: number,
  anchor: JctBranchAnchor | null,
): void {
  activeJctBranchMilestone = milestone;
  activeJctBranchSeed = seed;
  activeJctBranchAnchor = anchor;
}

export function setActiveIcLocalState(
  milestone: RouteMilestone | null,
  anchor: JctBranchAnchor | null,
): void {
  activeIcLocalMilestone = milestone;
  activeIcLocalAnchor = anchor;
}

export function getActiveJctBranch(): RouteMilestone | null {
  return activeJctBranchMilestone;
}

export function getActiveJctBranchAnchor(): JctBranchAnchor | null {
  return activeJctBranchAnchor;
}

export function getJctBranchStartS(): number {
  return activeJctBranchAnchor ? activeJctBranchAnchor.s0 : 0;
}

export function getJctBranchEndS(): number {
  return (activeJctBranchAnchor ? activeJctBranchAnchor.s0 : 0) + JCT_BRANCH_LENGTH_M;
}

export function getActiveIcLocal(): RouteMilestone | null {
  return activeIcLocalMilestone;
}

export function getActiveIcLocalAnchor(): JctBranchAnchor | null {
  return activeIcLocalAnchor;
}

export function getIcLocalStartS(): number {
  return activeIcLocalAnchor ? activeIcLocalAnchor.s0 : 0;
}

export function getIcLocalEndS(): number {
  return (activeIcLocalAnchor ? activeIcLocalAnchor.s0 : 0) + IC_LOCAL_LENGTH_M;
}

export function getIcLocalSignalInfo(s: number): {
  index: number;
  dist: number;
  sigS: number;
  ds: number;
} | null {
  if (!activeIcLocalMilestone || !activeIcLocalAnchor) return null;
  const s0 = activeIcLocalAnchor.s0;
  let bestIdx = -1;
  let bestDist = 0;
  let bestSigS = 0;
  let bestDs = 0;
  let bestAbs = Infinity;
  for (let i = 0; i < IC_LOCAL_SIG_DISTANCES.length; i++) {
    const dist = IC_LOCAL_SIG_DISTANCES[i];
    const sigS = s0 + dist;
    const ds = s - sigS;
    const absDs = Math.abs(ds);
    if (absDs < 35 && absDs < bestAbs) {
      bestAbs = absDs;
      bestIdx = i;
      bestDist = dist;
      bestSigS = sigS;
      bestDs = ds;
    }
  }
  if (bestIdx < 0) return null;
  return { index: bestIdx, dist: bestDist, sigS: bestSigS, ds: bestDs };
}

export function isIcLocalCurbGap(s: number): boolean {
  if (!activeIcLocalMilestone || !activeIcLocalAnchor) return false;
  const s0 = activeIcLocalAnchor.s0;
  for (let i = 0; i < IC_LOCAL_SIG_DISTANCES.length; i++) {
    const sigS = s0 + IC_LOCAL_SIG_DISTANCES[i];
    if (Math.abs(s - sigS) < 8.5) return true;
  }
  return false;
}

export function isIcLocalCurbGapSide(s: number, side: -1 | 1): boolean {
  if (!activeIcLocalMilestone || !activeIcLocalAnchor) return false;
  if (isIcLocalCurbGap(s)) return true;
  return isLocalRoadStoreApron(s - activeIcLocalAnchor.s0, side);
}

export function mainRoadCenterX(s: number): number {
  return (
    46 * Math.sin(s * 0.00165) +
    28 * Math.cos(s * 0.00072) +
    13 * Math.sin(s * 0.0039) -
    28
  );
}

export function mainRoadCenterDX(s: number): number {
  return (
    46 * 0.00165 * Math.cos(s * 0.00165) -
    28 * 0.00072 * Math.sin(s * 0.00072) +
    13 * 0.0039 * Math.cos(s * 0.0039)
  );
}

export function mainRoadElevationY(s: number): number {
  return 11 * Math.sin(s * 0.0013) + 4.5 * Math.cos(s * 0.0029) - 4.5;
}

export function mainRoadElevationDY(s: number): number {
  return 11 * 0.0013 * Math.cos(s * 0.0013) - 4.5 * 0.0029 * Math.sin(s * 0.0029);
}

function smoothBlend(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function smoothBlendDeriv(edge0: number, edge1: number, x: number): number {
  if (x <= edge0 || x >= edge1) return 0;
  const span = edge1 - edge0;
  const t = (x - edge0) / span;
  return (6 * t * (1 - t)) / span;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function roadCenterX(s: number): number {
  if (activeIcLocalMilestone && activeIcLocalAnchor) {
    const a = activeIcLocalAnchor;
    const u = s - a.s0;
    if (u <= 0) return a.x + a.dx0 * u;
    const w = smoothBlend(0, 120, u);
    const fx = 22 * Math.sin(u * 0.0045);
    return a.x + a.dx0 * u + w * fx;
  }
  if (activeJctBranchMilestone && activeJctBranchAnchor) {
    const a = activeJctBranchAnchor;
    const u = s - a.s0;
    if (u <= 0) return a.x + a.dx0 * u;
    const w = smoothBlend(0, 240, u);
    const fx =
      50 * Math.sin(u * 0.0017 + activeJctBranchSeed) +
      22 * Math.cos(u * 0.00085 + activeJctBranchSeed * 0.5) -
      50 * Math.sin(activeJctBranchSeed) -
      22 * Math.cos(activeJctBranchSeed * 0.5);
    return a.x + a.dx0 * u + w * fx;
  }
  return mainRoadCenterX(s);
}

export function roadCenterDX(s: number): number {
  if (activeIcLocalMilestone && activeIcLocalAnchor) {
    const a = activeIcLocalAnchor;
    const u = s - a.s0;
    if (u <= 0) return a.dx0;
    const w = smoothBlend(0, 120, u);
    const dw = smoothBlendDeriv(0, 120, u);
    const fx = 22 * Math.sin(u * 0.0045);
    const dfx = 22 * 0.0045 * Math.cos(u * 0.0045);
    return a.dx0 + dw * fx + w * dfx;
  }
  if (activeJctBranchMilestone && activeJctBranchAnchor) {
    const a = activeJctBranchAnchor;
    const u = s - a.s0;
    if (u <= 0) return a.dx0;
    const w = smoothBlend(0, 240, u);
    const dw = smoothBlendDeriv(0, 240, u);
    const fx =
      50 * Math.sin(u * 0.0017 + activeJctBranchSeed) +
      22 * Math.cos(u * 0.00085 + activeJctBranchSeed * 0.5) -
      50 * Math.sin(activeJctBranchSeed) -
      22 * Math.cos(activeJctBranchSeed * 0.5);
    const dfx =
      50 * 0.0017 * Math.cos(u * 0.0017 + activeJctBranchSeed) -
      22 * 0.00085 * Math.sin(u * 0.00085 + activeJctBranchSeed * 0.5);
    return a.dx0 + dw * fx + w * dfx;
  }
  return mainRoadCenterDX(s);
}

export function roadElevationY(s: number): number {
  if (activeIcLocalMilestone && activeIcLocalAnchor) {
    const a = activeIcLocalAnchor;
    const u = s - a.s0;
    if (u <= 0) return a.y + a.dy0 * u;
    const w = smoothBlend(0, 120, u);
    const fy = 1.4 * Math.sin(u * 0.0055);
    return a.y + a.dy0 * u + w * fy;
  }
  if (activeJctBranchMilestone && activeJctBranchAnchor) {
    const a = activeJctBranchAnchor;
    const u = s - a.s0;
    if (u <= 0) return a.y + a.dy0 * u;
    const w = smoothBlend(0, 240, u);
    const fy = 9.0 * Math.sin(u * 0.0014) + 3.6 * Math.cos(u * 0.0031) - 3.6;
    return a.y + a.dy0 * u + w * fy;
  }
  return mainRoadElevationY(s);
}

export function roadElevationDY(s: number): number {
  if (activeIcLocalMilestone && activeIcLocalAnchor) {
    const a = activeIcLocalAnchor;
    const u = s - a.s0;
    if (u <= 0) return a.dy0;
    const w = smoothBlend(0, 120, u);
    const dw = smoothBlendDeriv(0, 120, u);
    const fy = 1.4 * Math.sin(u * 0.0055);
    const dfy = 1.4 * 0.0055 * Math.cos(u * 0.0055);
    return a.dy0 + dw * fy + w * dfy;
  }
  if (activeJctBranchMilestone && activeJctBranchAnchor) {
    const a = activeJctBranchAnchor;
    const u = s - a.s0;
    if (u <= 0) return a.dy0;
    const w = smoothBlend(0, 240, u);
    const dw = smoothBlendDeriv(0, 240, u);
    const fy = 9.0 * Math.sin(u * 0.0014) + 3.6 * Math.cos(u * 0.0031) - 3.6;
    const dfy = 9.0 * 0.0014 * Math.cos(u * 0.0014) - 3.6 * 0.0031 * Math.sin(u * 0.0031);
    return a.dy0 + dw * fy + w * dfy;
  }
  return mainRoadElevationDY(s);
}

export function getMilestoneNear(
  s: number,
  halfSpan: number,
  typeFilter?: 'sa' | 'pa' | 'jct' | 'ic',
): { milestone: RouteMilestone; ds: number; worldS: number } | null {
  if (activeJctBranchMilestone || activeIcLocalMilestone) return null;
  for (const m of SHIN_TOMEI_ROUTE) {
    if (typeFilter && m.type !== typeFilter) continue;
    const ds = s - m.sPos;
    if (Math.abs(ds) <= halfSpan) {
      return { milestone: m, ds, worldS: m.sPos };
    }
  }
  return null;
}

export function getNextMilestoneAhead(s: number): { milestone: RouteMilestone; distM: number } {
  for (const m of SHIN_TOMEI_ROUTE) {
    if (m.sPos >= s) {
      return { milestone: m, distM: m.sPos - s };
    }
  }
  const last = SHIN_TOMEI_ROUTE[SHIN_TOMEI_ROUTE.length - 1];
  return { milestone: last, distM: Math.max(0, ROUTE_TOTAL_LENGTH_M - s) };
}

export interface FacilityProfile {
  milestone: RouteMilestone | null;
  ds: number;
  hasRamp: boolean;
  outerX: number;
  innerX: number;
  facilityY: number;
  hasGuide: boolean;
  hasIsland: boolean;
  islandWallFactor: number;
  islandLeftX: number;
  islandRightX: number;
  goreLeftX: number;
  goreRightX: number;
  isPlaza: boolean;
  isMergeLane: boolean;
  terrainLeftEdgeX?: number;
  rampCollapsed?: boolean;
}

const EMPTY_PROFILE: FacilityProfile = {
  milestone: null,
  ds: 0,
  hasRamp: false,
  outerX: EXPRESSWAY.ROAD_LEFT_EDGE,
  innerX: EXPRESSWAY.ROAD_LEFT_EDGE,
  facilityY: 0,
  hasGuide: false,
  hasIsland: false,
  islandWallFactor: 0,
  islandLeftX: EXPRESSWAY.ROAD_LEFT_EDGE,
  islandRightX: EXPRESSWAY.ROAD_LEFT_EDGE,
  goreLeftX: 0,
  goreRightX: 0,
  isPlaza: false,
  isMergeLane: false,
};

export function getFacilityProfileAt(s: number): FacilityProfile {
  const hit = getMilestoneNear(s, 650);
  if (!hit) return EMPTY_PROFILE;
  const { milestone: m, ds, worldS } = hit;
  const EDGE = EXPRESSWAY.ROAD_LEFT_EDGE;
  const LANE0_LEFT = -5.625;
  const mainY = roadElevationY(s);
  const plateauBaseY = roadElevationY(worldS);

  if (m.type === 'sa') {
    if (ds < -420 || ds > 640) return EMPTY_PROFILE;

    let outerX = EDGE;
    let innerX = LANE0_LEFT;
    let hasGuide = false;
    let hasIsland = false;
    let islandWallFactor = 0;
    let islandLeftX = EDGE;
    let goreLeftX = 0;
    let goreRightX = 0;
    let isPlaza = false;
    let isMergeLane = false;

    if (ds < -270) {
      outerX = THREE.MathUtils.lerp(EDGE, -12.8, smoothstep(-420, -270, ds));
      innerX = THREE.MathUtils.lerp(EDGE, LANE0_LEFT, smoothstep(-420, -370, ds));
      hasGuide = ds >= -405;
    } else if (ds < -220) {
      outerX = -12.8;
      innerX = LANE0_LEFT;
      hasGuide = true;
    } else if (ds < -170) {
      outerX = THREE.MathUtils.lerp(-12.8, -46.0, smoothstep(-220, -80, ds));
      const gt = smoothstep(-220, -170, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.5;
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, goreLeftX, smoothstep(-220, -198, ds));
      hasGuide = ds < -210;
    } else if (ds < -80) {
      outerX = THREE.MathUtils.lerp(-12.8, -46.0, smoothstep(-220, -80, ds));
      innerX = THREE.MathUtils.lerp(-10.875, -17.5, smoothstep(-170, -80, ds));
      hasIsland = true;
      islandWallFactor = smoothstep(-170, -156, ds);
      islandLeftX = innerX;
    } else if (ds <= 80) {
      outerX = -46.0;
      innerX = -17.5;
      hasIsland = true;
      islandWallFactor = 1.0;
      islandLeftX = innerX;
      isPlaza = true;
    } else if (ds <= 235) {
      outerX = THREE.MathUtils.lerp(-46.0, -12.8, smoothstep(80, 500, ds));
      innerX = THREE.MathUtils.lerp(-17.5, -10.875, smoothstep(80, 235, ds));
      hasIsland = true;
      islandWallFactor = 1.0 - smoothstep(220, 235, ds);
      islandLeftX = innerX;
    } else if (ds <= 300) {
      outerX = THREE.MathUtils.lerp(-46.0, -12.8, smoothstep(80, 500, ds));
      const gt = 1 - smoothstep(235, 300, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.5;
      innerX = THREE.MathUtils.lerp(goreLeftX, LANE0_LEFT, smoothstep(262, 300, ds));
      hasGuide = ds >= 285;
      isMergeLane = true;
    } else if (ds <= 500) {
      outerX = THREE.MathUtils.lerp(-46.0, -12.8, smoothstep(80, 500, ds));
      innerX = LANE0_LEFT;
      hasGuide = true;
      isMergeLane = true;
    } else {
      outerX = THREE.MathUtils.lerp(-12.8, EDGE, smoothstep(500, 640, ds));
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, EDGE, smoothstep(590, 640, ds));
      hasGuide = ds <= 622;
      isMergeLane = true;
    }

    const rampBlend = Math.min(smoothstep(-166, -78, ds), 1 - smoothstep(78, 228, ds));
    const facilityY = THREE.MathUtils.lerp(mainY, plateauBaseY + 2.2, rampBlend);

    return {
      milestone: m,
      ds,
      hasRamp: true,
      outerX,
      innerX,
      facilityY,
      hasGuide,
      hasIsland,
      islandWallFactor,
      islandLeftX,
      islandRightX: EDGE,
      goreLeftX,
      goreRightX,
      isPlaza,
      isMergeLane,
    };
  }

  if (m.type === 'pa') {
    if (ds < -340 || ds > 540) return EMPTY_PROFILE;

    let outerX = EDGE;
    let innerX = LANE0_LEFT;
    let hasGuide = false;
    let hasIsland = false;
    let islandWallFactor = 0;
    let islandLeftX = EDGE;
    let goreLeftX = 0;
    let goreRightX = 0;
    let isPlaza = false;
    let isMergeLane = false;

    if (ds < -225) {
      outerX = THREE.MathUtils.lerp(EDGE, -12.4, smoothstep(-340, -225, ds));
      innerX = THREE.MathUtils.lerp(EDGE, LANE0_LEFT, smoothstep(-340, -305, ds));
      hasGuide = ds >= -328;
    } else if (ds < -180) {
      outerX = -12.4;
      innerX = LANE0_LEFT;
      hasGuide = true;
    } else if (ds < -140) {
      outerX = THREE.MathUtils.lerp(-12.4, -33.0, smoothstep(-180, -60, ds));
      const gt = smoothstep(-180, -140, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.2;
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, goreLeftX, smoothstep(-180, -162, ds));
      hasGuide = ds < -172;
    } else if (ds < -60) {
      outerX = THREE.MathUtils.lerp(-12.4, -33.0, smoothstep(-180, -60, ds));
      innerX = THREE.MathUtils.lerp(-10.575, -14.5, smoothstep(-140, -60, ds));
      hasIsland = true;
      islandWallFactor = smoothstep(-140, -128, ds);
      islandLeftX = innerX;
    } else if (ds <= 60) {
      outerX = -33.0;
      innerX = -14.5;
      hasIsland = true;
      islandWallFactor = 1.0;
      islandLeftX = innerX;
      isPlaza = true;
    } else if (ds <= 195) {
      outerX = THREE.MathUtils.lerp(-33.0, -12.4, smoothstep(60, 410, ds));
      innerX = THREE.MathUtils.lerp(-14.5, -10.575, smoothstep(60, 195, ds));
      hasIsland = true;
      islandWallFactor = 1.0 - smoothstep(182, 195, ds);
      islandLeftX = innerX;
    } else if (ds <= 250) {
      outerX = THREE.MathUtils.lerp(-33.0, -12.4, smoothstep(60, 410, ds));
      const gt = 1 - smoothstep(195, 250, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.2;
      innerX = THREE.MathUtils.lerp(goreLeftX, LANE0_LEFT, smoothstep(220, 250, ds));
      hasGuide = ds >= 238;
      isMergeLane = true;
    } else if (ds <= 410) {
      outerX = THREE.MathUtils.lerp(-33.0, -12.4, smoothstep(60, 410, ds));
      innerX = LANE0_LEFT;
      hasGuide = true;
      isMergeLane = true;
    } else {
      outerX = THREE.MathUtils.lerp(-12.4, EDGE, smoothstep(410, 540, ds));
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, EDGE, smoothstep(495, 540, ds));
      hasGuide = ds <= 525;
      isMergeLane = true;
    }

    const rampBlend = Math.min(smoothstep(-136, -58, ds), 1 - smoothstep(58, 188, ds));
    const facilityY = THREE.MathUtils.lerp(mainY, plateauBaseY + 1.2, rampBlend);

    return {
      milestone: m,
      ds,
      hasRamp: true,
      outerX,
      innerX,
      facilityY,
      hasGuide,
      hasIsland,
      islandWallFactor,
      islandLeftX,
      islandRightX: EDGE,
      goreLeftX,
      goreRightX,
      isPlaza,
      isMergeLane,
    };
  }

  if (m.type === 'ic') {
    if (ds < -380 || ds > 270) return EMPTY_PROFILE;

    let hasRamp = true;
    let outerX = EDGE;
    let innerX = LANE0_LEFT;
    let facilityY = mainY;
    let hasGuide = false;
    let hasIsland = false;
    let islandWallFactor = 0;
    let islandLeftX = EDGE;
    let goreLeftX = 0;
    let goreRightX = 0;
    let terrainLeftEdgeX: number | undefined;
    let rampCollapsed = false;

    if (ds < -250) {
      outerX = THREE.MathUtils.lerp(EDGE, -12.8, smoothstep(-380, -250, ds));
      innerX = THREE.MathUtils.lerp(EDGE, LANE0_LEFT, smoothstep(-380, -345, ds));
      hasGuide = ds >= -368;
    } else if (ds < -200) {
      outerX = THREE.MathUtils.lerp(-12.8, -46.5, smoothstep(-250, 15, ds));
      innerX = LANE0_LEFT;
      hasGuide = true;
    } else if (ds < -165) {
      outerX = THREE.MathUtils.lerp(-12.8, -46.5, smoothstep(-250, 15, ds));
      const gt = smoothstep(-200, -165, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.5;
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, goreLeftX, smoothstep(-200, -185, ds));
      hasGuide = ds < -193;
    } else if (ds <= 15) {
      const t = smoothstep(-165, 15, ds);
      outerX = THREE.MathUtils.lerp(-12.8, -46.5, smoothstep(-250, 15, ds));
      innerX = THREE.MathUtils.lerp(-10.875, -24.5, t);
      hasIsland = true;
      islandWallFactor = smoothstep(-165, -153, ds);
      islandLeftX = innerX;
    } else if (ds <= 75) {
      outerX = -46.5;
      innerX = -24.5;
      hasIsland = true;
      islandWallFactor = 1.0;
      islandLeftX = innerX;
    } else if (ds <= 215) {
      const t = smoothstep(75, 206, ds);
      outerX = THREE.MathUtils.lerp(-46.5, -72.75, t);
      innerX = THREE.MathUtils.lerp(-24.5, -57.25, t);
      hasIsland = true;
      islandWallFactor = 1.0 - smoothstep(200, 215, ds);
      islandLeftX = innerX;
    } else {
      const tClose = smoothstep(215, 268, ds);
      hasIsland = true;
      islandWallFactor = 0.0;
      islandLeftX = THREE.MathUtils.lerp(-57.25, EDGE, tClose);
      terrainLeftEdgeX = THREE.MathUtils.lerp(-73.2, -8.6, tClose);

      if (ds <= 232) {
        const tc = smoothstep(215, 232, ds);
        outerX = THREE.MathUtils.lerp(-72.75, -65.0, tc);
        innerX = THREE.MathUtils.lerp(-57.25, -65.0, tc);
        facilityY = mainY - tc * 0.08;
        rampCollapsed = ds >= 224;
      } else {
        hasRamp = false;
        outerX = EDGE;
        innerX = EDGE;
        rampCollapsed = true;
      }
    }

    return {
      milestone: m,
      ds,
      hasRamp,
      outerX,
      innerX,
      facilityY,
      hasGuide,
      hasIsland,
      islandWallFactor,
      islandLeftX,
      islandRightX: EDGE,
      goreLeftX,
      goreRightX,
      isPlaza: false,
      isMergeLane: false,
      terrainLeftEdgeX,
      rampCollapsed,
    };
  }

  // JCT diverge ramp (`ds = -380 .. -45`) joining Tier 1 Viaduct seamlessly at ds = -105
  if (ds < -380 || ds > -45) return EMPTY_PROFILE;
  let hasRamp = true;
  let outerX = EDGE;
  let innerX = LANE0_LEFT;
  let facilityY = mainY;
  let hasGuide = false;
  let hasIsland = false;
  let islandWallFactor = 0;
  let islandLeftX = EDGE;
  let goreLeftX = 0;
  let goreRightX = 0;
  let terrainLeftEdgeX: number | undefined;
  let rampCollapsed = false;

  if (ds < -240) {
    outerX = THREE.MathUtils.lerp(EDGE, -12.8, smoothstep(-380, -240, ds));
    innerX = THREE.MathUtils.lerp(EDGE, LANE0_LEFT, smoothstep(-380, -345, ds));
    hasGuide = ds >= -365;
  } else if (ds < -195) {
    outerX = THREE.MathUtils.lerp(-12.8, -17.6, smoothstep(-240, -155, ds));
    innerX = LANE0_LEFT;
    hasGuide = true;
  } else if (ds < -155) {
    outerX = THREE.MathUtils.lerp(-12.8, -17.6, smoothstep(-240, -155, ds));
    const gt = smoothstep(-195, -155, ds);
    goreRightX = EDGE;
    goreLeftX = EDGE - gt * 2.2;
    innerX = THREE.MathUtils.lerp(LANE0_LEFT, goreLeftX, smoothstep(-195, -178, ds));
    hasGuide = ds < -188;
  } else if (ds <= -105) {
    const t = smoothstep(-155, -105, ds);
    outerX = THREE.MathUtils.lerp(-17.6, -24.2, t);
    innerX = THREE.MathUtils.lerp(-10.575, -16.2, t);
    hasIsland = true;
    islandWallFactor = smoothstep(-155, -142, ds);
    islandLeftX = innerX;
  } else {
    // Seamless abutment handoff into Tier 1 viaduct (t=0 at ds=-105, width [-24.2, -16.2])
    const tClose = smoothstep(-105, -45, ds);
    hasIsland = true;
    islandWallFactor = 1.0 - smoothstep(-60, -45, ds);
    islandLeftX = THREE.MathUtils.lerp(-16.2, EDGE, tClose);
    terrainLeftEdgeX = THREE.MathUtils.lerp(-24.8, -8.6, tClose);

    if (ds <= -95) {
      const tc = smoothstep(-105, -95, ds);
      outerX = THREE.MathUtils.lerp(-24.2, -20.2, tc);
      innerX = THREE.MathUtils.lerp(-16.2, -20.2, tc);
      facilityY = mainY - tc * 0.08;
      rampCollapsed = ds >= -104;
    } else {
      hasRamp = false;
      outerX = EDGE;
      innerX = EDGE;
      rampCollapsed = true;
    }
  }

  return {
    milestone: m,
    ds,
    hasRamp,
    outerX,
    innerX,
    facilityY,
    hasGuide,
    hasIsland,
    islandWallFactor,
    islandLeftX,
    islandRightX: EDGE,
    goreLeftX,
    goreRightX,
    isPlaza: false,
    isMergeLane: false,
    terrainLeftEdgeX,
    rampCollapsed,
  };
}

const SHARED_JCT_CURVE = createJctRampCurve();
const SHARED_JCT_LENGTH = SHARED_JCT_CURVE.getLength();
const _jctEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _jctPos = new THREE.Vector3();
const _jctTan = new THREE.Vector3();
const _jctRight = new THREE.Vector3();
const _jctUp = new THREE.Vector3(0, 1, 0);

export function getJctCurveLength(): number {
  return SHARED_JCT_LENGTH;
}

export function sampleJctOverpassWorld(
  milestoneWorldS: number,
  t: number,
  lateralOffset: number,
): {
  x: number;
  y: number;
  z: number;
  fwdX: number;
  fwdY: number;
  fwdZ: number;
  yaw: number;
  pitch: number;
} {
  const clampedT = THREE.MathUtils.clamp(t, 0, 1);
  const localPt = SHARED_JCT_CURVE.getPointAt(clampedT);
  const localTan = SHARED_JCT_CURVE.getTangentAt(clampedT).normalize();
  _jctRight.crossVectors(localTan, _jctUp).normalize();

  _jctPos.copy(localPt).addScaledVector(_jctRight, lateralOffset);
  _jctTan.copy(localTan);

  const mYaw = -Math.atan2(mainRoadCenterDX(milestoneWorldS), 1);
  const mPitch = Math.atan(mainRoadElevationDY(milestoneWorldS));
  _jctEuler.set(mPitch, mYaw, 0, 'XYZ');

  _jctPos.applyEuler(_jctEuler);
  _jctTan.applyEuler(_jctEuler).normalize();

  const mx = mainRoadCenterX(milestoneWorldS);
  const my = mainRoadElevationY(milestoneWorldS);
  const mz = -milestoneWorldS;

  return {
    x: mx + _jctPos.x,
    y: my + _jctPos.y,
    z: mz + _jctPos.z,
    fwdX: _jctTan.x,
    fwdY: _jctTan.y,
    fwdZ: _jctTan.z,
    yaw: Math.atan2(-_jctTan.x, -_jctTan.z),
    pitch: Math.asin(THREE.MathUtils.clamp(_jctTan.y, -0.95, 0.95)),
  };
}

export function getSurfaceElevationAt(s: number, laneOffset: number): number {
  const mainY = roadElevationY(s);
  const prof = getFacilityProfileAt(s);
  if (
    !prof.hasRamp ||
    !prof.milestone ||
    (prof.milestone.type !== 'sa' && prof.milestone.type !== 'pa')
  ) {
    return mainY;
  }

  if (prof.hasIsland) {
    const splitMid = (prof.islandLeftX + prof.islandRightX) * 0.5;
    return laneOffset < splitMid ? prof.facilityY : mainY;
  }

  const latBlend = smoothstep(-6.6, -10.2, laneOffset);
  return THREE.MathUtils.lerp(mainY, prof.facilityY, latBlend);
}

export function getSurfaceSlopeAt(s: number, laneOffset: number): number {
  return (getSurfaceElevationAt(s + 1.0, laneOffset) - getSurfaceElevationAt(s - 1.0, laneOffset)) * 0.5;
}

export function getOffMainlineBounds(
  s: number,
  laneOffset: number,
): {
  leftBound: number;
  rightBound: number;
  inSaApron: boolean;
  inMergeLane: boolean;
  inIcRamp: boolean;
  inJctRamp: boolean;
  inParkingBay: boolean;
  activeSa: RouteMilestone | null;
  activeIc: RouteMilestone | null;
  activeJct: RouteMilestone | null;
  icDs: number;
  jctDs: number;
} {
  const prof = getFacilityProfileAt(s);
  const MAIN_LEFT = -7.2;
  const MAIN_RIGHT = 6.15;

  if (!prof.hasRamp || !prof.milestone) {
    return {
      leftBound: MAIN_LEFT,
      rightBound: MAIN_RIGHT,
      inSaApron: false,
      inMergeLane: false,
      inIcRamp: false,
      inJctRamp: false,
      inParkingBay: false,
      activeSa: null,
      activeIc: null,
      activeJct: null,
      icDs: 0,
      jctDs: 0,
    };
  }

  const m = prof.milestone;
  const ds = prof.ds;
  const rampLeftBound = prof.outerX + 1.25;

  if (m.type === 'jct') {
    if (prof.hasIsland) {
      const splitMid = (prof.islandLeftX + prof.islandRightX) * 0.5;
      if (laneOffset < splitMid) {
        return {
          leftBound: rampLeftBound,
          rightBound: prof.islandLeftX - 1.15,
          inSaApron: false,
          inMergeLane: false,
          inIcRamp: false,
          inJctRamp: true,
          inParkingBay: false,
          activeSa: null,
          activeIc: null,
          activeJct: m,
          icDs: 0,
          jctDs: ds,
        };
      }
      return {
        leftBound: MAIN_LEFT,
        rightBound: MAIN_RIGHT,
        inSaApron: false,
        inMergeLane: false,
        inIcRamp: false,
        inJctRamp: false,
        inParkingBay: false,
        activeSa: null,
        activeIc: null,
        activeJct: m,
        icDs: 0,
        jctDs: ds,
      };
    }

    return {
      leftBound: Math.min(MAIN_LEFT, rampLeftBound),
      rightBound: MAIN_RIGHT,
      inSaApron: false,
      inMergeLane: false,
      inIcRamp: false,
      inJctRamp: laneOffset < -6.3,
      inParkingBay: false,
      activeSa: null,
      activeIc: null,
      activeJct: m,
      icDs: 0,
      jctDs: ds,
    };
  }

  if (m.type === 'sa' || m.type === 'pa') {
    const bay = PARKING_BAY_COORDS[m.type];
    const inParkingBay =
      prof.isPlaza &&
      Math.abs(ds - bay.ds) <= bay.halfL &&
      Math.abs(laneOffset - bay.laneOffset) <= bay.halfW;

    if (prof.hasIsland) {
      const splitMid = (prof.islandLeftX + prof.islandRightX) * 0.5;
      if (laneOffset < splitMid) {
        return {
          leftBound: rampLeftBound,
          rightBound: prof.islandLeftX - 1.15,
          inSaApron: true,
          inMergeLane: false,
          inIcRamp: false,
          inJctRamp: false,
          inParkingBay,
          activeSa: m,
          activeIc: null,
          activeJct: null,
          icDs: 0,
          jctDs: 0,
        };
      }
      return {
        leftBound: MAIN_LEFT,
        rightBound: MAIN_RIGHT,
        inSaApron: false,
        inMergeLane: false,
        inIcRamp: false,
        inJctRamp: false,
        inParkingBay: false,
        activeSa: m,
        activeIc: null,
        activeJct: null,
        icDs: 0,
        jctDs: 0,
      };
    }

    const inMerge = prof.isMergeLane && laneOffset < -5.8;
    const inDecel = !prof.isMergeLane && laneOffset < -6.2;
    return {
      leftBound: Math.min(MAIN_LEFT, rampLeftBound),
      rightBound: MAIN_RIGHT,
      inSaApron: inDecel,
      inMergeLane: inMerge,
      inIcRamp: false,
      inJctRamp: false,
      inParkingBay: false,
      activeSa: m,
      activeIc: null,
      activeJct: null,
      icDs: 0,
      jctDs: 0,
    };
  }

  if (prof.hasIsland || ds > 15) {
    const splitMid = prof.hasIsland ? (prof.islandLeftX + prof.islandRightX) * 0.5 : -16.0;
    if (laneOffset < splitMid) {
      return {
        leftBound: rampLeftBound,
        rightBound: prof.innerX - 1.2,
        inSaApron: false,
        inMergeLane: false,
        inIcRamp: true,
        inJctRamp: false,
        inParkingBay: false,
        activeSa: null,
        activeIc: m,
        activeJct: null,
        icDs: ds,
        jctDs: 0,
      };
    }
    return {
      leftBound: MAIN_LEFT,
      rightBound: MAIN_RIGHT,
      inSaApron: false,
      inMergeLane: false,
      inIcRamp: false,
      inJctRamp: false,
      inParkingBay: false,
      activeSa: null,
      activeIc: m,
      activeJct: null,
      icDs: ds,
      jctDs: 0,
    };
  }

  return {
    leftBound: Math.min(MAIN_LEFT, rampLeftBound),
    rightBound: MAIN_RIGHT,
    inSaApron: false,
    inMergeLane: false,
    inIcRamp: laneOffset < -6.8,
    inJctRamp: false,
    inParkingBay: false,
    activeSa: null,
    activeIc: m,
    activeJct: null,
    icDs: ds,
    jctDs: 0,
  };
}

const URBAN_CORRIDORS: readonly [number, number][] = [
  [0, 3400],
  [7800, 9800],
  [45600, 52200],
  [65000, 70600],
  [84800, 92200],
  [117800, 125200],
  [137400, 145000],
  [177000, 186500],
  [246000, 253700],
];

export function getUrbanDensityAt(s: number): number {
  if (activeIcLocalMilestone || activeJctBranchMilestone) return 0;
  let maxW = 0;
  for (let i = 0; i < URBAN_CORRIDORS.length; i++) {
    const [a, b] = URBAN_CORRIDORS[i];
    if (s < a - 280 || s > b + 280) continue;
    const enterW = a === 0 ? 1 : smoothstep(a - 260, a + 160, s);
    const exitW = 1 - smoothstep(b - 160, b + 260, s);
    const w = Math.min(enterW, exitW);
    if (w > maxW) maxW = w;
  }
  return maxW;
}

export function isTunnelAt(s: number): boolean {
  if (activeIcLocalMilestone) return false;
  if (activeJctBranchMilestone) {
    const u = s - (activeJctBranchAnchor?.s0 ?? 0);
    return (u >= 1350 && u < 1830) || (u >= 3350 && u < 3830);
  }
  const interval = EXPRESSWAY.TUNNEL_INTERVAL_M;
  const blockIdx = Math.floor(s / interval);
  const mod = s - blockIdx * interval;
  if (mod < 1300 || mod >= 1300 + EXPRESSWAY.TUNNEL_LENGTH_M) return false;

  const tStart = blockIdx * interval + 1300;
  const tEnd = tStart + EXPRESSWAY.TUNNEL_LENGTH_M;
  const tMid = tStart + EXPRESSWAY.TUNNEL_LENGTH_M * 0.5;
  if (tStart < 650) return false;
  if (getUrbanDensityAt(tMid) > 0.28 || getUrbanDensityAt(tStart) > 0.35 || getUrbanDensityAt(tEnd) > 0.35) {
    return false;
  }
  if (getMilestoneNear(tMid, 650 + EXPRESSWAY.TUNNEL_LENGTH_M * 0.5)) return false;
  return true;
}

export function isSoundBarrierAt(s: number): boolean {
  if (activeIcLocalMilestone) return false;
  if (activeJctBranchMilestone) {
    const u = s - (activeJctBranchAnchor?.s0 ?? 0);
    if (u < 260 || isTunnelAt(s)) return false;
    const mod = ((u % 1600) + 1600) % 1600;
    return mod >= 200 && mod < 640;
  }
  if (isTunnelAt(s) || getMilestoneNear(s, 620)) return false;
  if (getUrbanDensityAt(s) > 0.45) return true;
  const mod = ((s % 1600) + 1600) % 1600;
  return mod >= 200 && mod < 640;
}
