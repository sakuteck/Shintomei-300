import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  EXPRESSWAY,
  FacilityStyleId,
  IC_LOCAL_LENGTH_M,
  JCT_BRANCH_LENGTH_M,
  PARKING_BAY_COORDS,
  ROUTE_TOTAL_LENGTH_M,
  RouteMilestone,
  SHIN_TOMEI_ROUTE,
} from './constants';
import { GraphicsSettings } from '../types/game';
import {
  createGantryStructure,
  createGoreNoseAssembly,
  createHamamatsuSaComplex,
  createIcExitComplex,
  createJctBranchEndGate,
  createJctOverpass,
  createJctRampCurve,
  createKakegawaPaComplex,
  createShimizuPaComplex,
  createShizuokaSaComplex,
  createStreetLamp,
  createSurugaSaComplex,
} from './models';
import {
  ProceduralTexturePack,
  updateGantrySignForJctBranch,
  updateGantrySignForMilestone,
  updateLedBoardCanvas,
} from './textures';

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

export function getActiveJctBranch(): RouteMilestone | null {
  return activeJctBranchMilestone;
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

export function getIcLocalStartS(): number {
  return activeIcLocalAnchor ? activeIcLocalAnchor.s0 : 0;
}

export function getIcLocalEndS(): number {
  return (activeIcLocalAnchor ? activeIcLocalAnchor.s0 : 0) + IC_LOCAL_LENGTH_M;
}

function mainRoadCenterX(s: number): number {
  return (
    46 * Math.sin(s * 0.00165) +
    28 * Math.cos(s * 0.00072) +
    13 * Math.sin(s * 0.0039) -
    28
  );
}

function mainRoadCenterDX(s: number): number {
  return (
    46 * 0.00165 * Math.cos(s * 0.00165) -
    28 * 0.00072 * Math.sin(s * 0.00072) +
    13 * 0.0039 * Math.cos(s * 0.0039)
  );
}

function mainRoadElevationY(s: number): number {
  return 11 * Math.sin(s * 0.0013) + 4.5 * Math.cos(s * 0.0029) - 4.5;
}

function mainRoadElevationDY(s: number): number {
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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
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
  islandLeftX: EXPRESSWAY.ROAD_LEFT_EDGE,
  islandRightX: EXPRESSWAY.ROAD_LEFT_EDGE,
  goreLeftX: 0,
  goreRightX: 0,
  isPlaza: false,
  isMergeLane: false,
};

export function getFacilityProfileAt(s: number): FacilityProfile {
  const hit = getMilestoneNear(s, 460);
  if (!hit) return EMPTY_PROFILE;
  const { milestone: m, ds, worldS } = hit;
  const EDGE = EXPRESSWAY.ROAD_LEFT_EDGE; // -8.375
  const LANE0_LEFT = -5.625;
  const mainY = roadElevationY(s);
  const plateauBaseY = roadElevationY(worldS);

  if (m.type === 'sa') {
    if (ds < -340 || ds > 440) return EMPTY_PROFILE;

    let outerX = EDGE;
    let innerX = LANE0_LEFT;
    let hasGuide = false;
    let hasIsland = false;
    let islandLeftX = EDGE;
    let goreLeftX = 0;
    let goreRightX = 0;
    let isPlaza = false;
    let isMergeLane = false;

    if (ds < -245) {
      // Smooth entry taper into parallel deceleration lane
      outerX = THREE.MathUtils.lerp(EDGE, -12.4, smoothstep(-340, -245, ds));
      innerX = THREE.MathUtils.lerp(EDGE, LANE0_LEFT, smoothstep(-340, -322, ds));
      hasGuide = ds >= -332;
    } else if (ds < -205) {
      // Straight parallel deceleration lane
      outerX = -12.4;
      innerX = LANE0_LEFT;
      hasGuide = true;
    } else if (ds < -165) {
      // Single continuous curve peeling off across the diverge gore
      outerX = THREE.MathUtils.lerp(-12.4, -46.0, smoothstep(-205, -80, ds));
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, EDGE, smoothstep(-208, -190, ds));
      hasGuide = ds < -198;
      const gt = smoothstep(-205, -165, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.5;
      innerX = Math.min(innerX, goreLeftX);
    } else if (ds < -80) {
      // Same uninterrupted S-curve into SA plaza (no tangent kink at -165!)
      outerX = THREE.MathUtils.lerp(-12.4, -46.0, smoothstep(-205, -80, ds));
      innerX = THREE.MathUtils.lerp(-10.875, -17.5, smoothstep(-165, -80, ds));
      hasIsland = true;
      islandLeftX = innerX;
    } else if (ds <= 80) {
      // Level SA parking plaza
      outerX = -46.0;
      innerX = -17.5;
      hasIsland = true;
      islandLeftX = innerX;
      isPlaza = true;
    } else if (ds <= 195) {
      // Single uninterrupted exit S-curve back toward merge gore & long parallel accel lane
      outerX = THREE.MathUtils.lerp(-46.0, -12.4, smoothstep(80, 225, ds));
      innerX = THREE.MathUtils.lerp(-17.5, -10.875, smoothstep(80, 195, ds));
      hasIsland = true;
      islandLeftX = innerX;
    } else if (ds <= 228) {
      // Merge gore wedge narrowing flush to mainline shoulder, outerX finishes same smooth curve
      outerX = THREE.MathUtils.lerp(-46.0, -12.4, smoothstep(80, 225, ds));
      const gt = 1 - smoothstep(195, 228, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.5;
      innerX = THREE.MathUtils.lerp(goreLeftX, LANE0_LEFT, smoothstep(208, 228, ds));
      hasGuide = ds >= 218;
      isMergeLane = true;
    } else if (ds <= 355) {
      // Long straight parallel acceleration lane for confident 120km/h+ merging
      outerX = -12.4;
      innerX = LANE0_LEFT;
      hasGuide = true;
      isMergeLane = true;
    } else {
      // Clean acceleration lane merge taper back into mainline
      outerX = THREE.MathUtils.lerp(-12.4, EDGE, smoothstep(355, 440, ds));
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, EDGE, smoothstep(418, 440, ds));
      hasGuide = ds <= 432;
      isMergeLane = true;
    }

    // Climb/descend ONLY inside the separated island span so diverge/merge gores sit flush at mainY!
    const rampBlend = Math.min(smoothstep(-158, -76, ds), 1 - smoothstep(76, 188, ds));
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
      islandLeftX,
      islandRightX: EDGE,
      goreLeftX,
      goreRightX,
      isPlaza,
      isMergeLane,
    };
  }

  if (m.type === 'pa') {
    if (ds < -270 || ds > 350) return EMPTY_PROFILE;

    let outerX = EDGE;
    let innerX = LANE0_LEFT;
    let hasGuide = false;
    let hasIsland = false;
    let islandLeftX = EDGE;
    let goreLeftX = 0;
    let goreRightX = 0;
    let isPlaza = false;
    let isMergeLane = false;

    if (ds < -195) {
      outerX = THREE.MathUtils.lerp(EDGE, -12.2, smoothstep(-270, -195, ds));
      innerX = THREE.MathUtils.lerp(EDGE, LANE0_LEFT, smoothstep(-270, -252, ds));
      hasGuide = ds >= -262;
    } else if (ds < -165) {
      outerX = -12.2;
      innerX = LANE0_LEFT;
      hasGuide = true;
    } else if (ds < -135) {
      outerX = THREE.MathUtils.lerp(-12.2, -33.0, smoothstep(-165, -60, ds));
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, EDGE, smoothstep(-168, -152, ds));
      hasGuide = ds < -160;
      const gt = smoothstep(-168, -135, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.2;
      innerX = Math.min(innerX, goreLeftX);
    } else if (ds < -60) {
      outerX = THREE.MathUtils.lerp(-12.2, -33.0, smoothstep(-165, -60, ds));
      innerX = THREE.MathUtils.lerp(-10.575, -14.5, smoothstep(-135, -60, ds));
      hasIsland = true;
      islandLeftX = innerX;
    } else if (ds <= 60) {
      outerX = -33.0;
      innerX = -14.5;
      hasIsland = true;
      islandLeftX = innerX;
      isPlaza = true;
    } else if (ds <= 155) {
      outerX = THREE.MathUtils.lerp(-33.0, -12.2, smoothstep(60, 185, ds));
      innerX = THREE.MathUtils.lerp(-14.5, -10.575, smoothstep(60, 155, ds));
      hasIsland = true;
      islandLeftX = innerX;
    } else if (ds <= 188) {
      outerX = THREE.MathUtils.lerp(-33.0, -12.2, smoothstep(60, 185, ds));
      const gt = 1 - smoothstep(155, 188, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.2;
      innerX = THREE.MathUtils.lerp(goreLeftX, LANE0_LEFT, smoothstep(170, 188, ds));
      hasGuide = ds >= 178;
      isMergeLane = true;
    } else if (ds <= 280) {
      outerX = -12.2;
      innerX = LANE0_LEFT;
      hasGuide = true;
      isMergeLane = true;
    } else {
      outerX = THREE.MathUtils.lerp(-12.2, EDGE, smoothstep(280, 350, ds));
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, EDGE, smoothstep(328, 350, ds));
      hasGuide = ds <= 342;
      isMergeLane = true;
    }

    const rampBlend = Math.min(smoothstep(-130, -56, ds), 1 - smoothstep(56, 148, ds));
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
      islandLeftX,
      islandRightX: EDGE,
      goreLeftX,
      goreRightX,
      isPlaza,
      isMergeLane,
    };
  }

  if (m.type === 'ic') {
    if (ds < -320 || ds > 265) return EMPTY_PROFILE;

    let hasRamp = true;
    let outerX = EDGE;
    let innerX = LANE0_LEFT;
    let hasGuide = false;
    let hasIsland = false;
    let islandLeftX = EDGE;
    let goreLeftX = 0;
    let goreRightX = 0;
    let terrainLeftEdgeX: number | undefined;
    let rampCollapsed = false;

    if (ds < -230) {
      outerX = THREE.MathUtils.lerp(EDGE, -12.8, smoothstep(-320, -230, ds));
      innerX = THREE.MathUtils.lerp(EDGE, LANE0_LEFT, smoothstep(-320, -302, ds));
      hasGuide = ds >= -312;
    } else if (ds < -165) {
      outerX = THREE.MathUtils.lerp(-12.8, -46.5, smoothstep(-230, 15, ds));
      innerX = THREE.MathUtils.lerp(LANE0_LEFT, EDGE, smoothstep(-205, -182, ds));
      hasGuide = ds < -195;
      if (ds >= -200) {
        const gt = smoothstep(-200, -165, ds);
        goreRightX = EDGE;
        goreLeftX = EDGE - gt * 2.5;
        innerX = Math.min(innerX, goreLeftX);
      }
    } else if (ds <= 15) {
      const t = smoothstep(-165, 15, ds);
      outerX = THREE.MathUtils.lerp(-12.8, -46.5, smoothstep(-230, 15, ds));
      innerX = THREE.MathUtils.lerp(-10.875, -24.5, t);
      hasIsland = true;
      islandLeftX = innerX;
    } else if (ds <= 75) {
      outerX = -46.5;
      innerX = -24.5;
      hasIsland = true;
      islandLeftX = innerX;
    } else if (ds <= 225) {
      // Align seamlessly at ds = 206..225 to exact 15.5m local road mouth centered at X = -65.0
      const t = smoothstep(75, 206, ds);
      outerX = THREE.MathUtils.lerp(-46.5, -72.75, t);
      innerX = THREE.MathUtils.lerp(-24.5, -57.25, t);
      hasIsland = true;
      islandLeftX = innerX;
    } else {
      // Smoothly collapse IC ramp behind the 1km local road mouth (ds = 225..265) for mainline drivers
      const tClose = smoothstep(225, 265, ds);
      hasIsland = true;
      islandLeftX = THREE.MathUtils.lerp(-57.25, EDGE, tClose);
      terrainLeftEdgeX = THREE.MathUtils.lerp(-73.2, -8.6, tClose);

      if (ds <= 238) {
        const tc = (ds - 225) / 13;
        outerX = THREE.MathUtils.lerp(-72.75, -65.0, tc);
        innerX = THREE.MathUtils.lerp(-57.25, -65.0, tc);
        rampCollapsed = ds >= 238;
      } else {
        hasRamp = false;
        outerX = EDGE;
        innerX = EDGE;
        rampCollapsed = ds <= 242;
      }
    }

    return {
      milestone: m,
      ds,
      hasRamp,
      outerX,
      innerX,
      facilityY: mainY,
      hasGuide,
      hasIsland,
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

  // JCT: left deceleration lane peeling smoothly into elevated JCT viaduct at ds = -150..-90,
  // with smooth terrain/island closure back to the mainline shoulder underneath the viaduct.
  if (ds < -300 || ds > -45) return EMPTY_PROFILE;
  let hasRamp = true;
  let outerX = EDGE;
  let innerX = LANE0_LEFT;
  let hasGuide = false;
  let hasIsland = false;
  let islandLeftX = EDGE;
  let goreLeftX = 0;
  let goreRightX = 0;
  let terrainLeftEdgeX: number | undefined;
  let rampCollapsed = false;

  if (ds < -210) {
    outerX = THREE.MathUtils.lerp(EDGE, -12.6, smoothstep(-300, -210, ds));
    innerX = THREE.MathUtils.lerp(EDGE, LANE0_LEFT, smoothstep(-300, -282, ds));
    hasGuide = ds >= -292;
  } else if (ds < -150) {
    outerX = THREE.MathUtils.lerp(-12.6, -16.5, smoothstep(-210, -150, ds));
    innerX = THREE.MathUtils.lerp(LANE0_LEFT, EDGE, smoothstep(-185, -165, ds));
    hasGuide = ds < -175;
    if (ds >= -182) {
      const gt = smoothstep(-182, -150, ds);
      goreRightX = EDGE;
      goreLeftX = EDGE - gt * 2.2;
      innerX = Math.min(innerX, goreLeftX);
    }
  } else if (ds <= -105) {
    const t = smoothstep(-150, -105, ds);
    outerX = THREE.MathUtils.lerp(-16.5, -24.2, t);
    innerX = THREE.MathUtils.lerp(-10.575, -16.2, t);
    hasIsland = true;
    islandLeftX = innerX;
  } else if (ds <= -92) {
    // Hold exact 8.0m width centered at X = -20.2 flush underneath Tier 1 viaduct deck entry (ds = -105..-92)
    outerX = -24.2;
    innerX = -16.2;
    hasIsland = true;
    islandLeftX = innerX;
  } else {
    const tClose = smoothstep(-92, -45, ds);
    hasIsland = true;
    islandLeftX = THREE.MathUtils.lerp(-16.2, EDGE, tClose);
    terrainLeftEdgeX = THREE.MathUtils.lerp(-24.8, -8.6, tClose);

    if (ds <= -86) {
      const tc = (ds + 92) / 6;
      outerX = THREE.MathUtils.lerp(-24.2, -20.2, tc);
      innerX = THREE.MathUtils.lerp(-16.2, -20.2, tc);
      rampCollapsed = ds >= -89;
    } else {
      hasRamp = false;
      outerX = EDGE;
      innerX = EDGE;
      rampCollapsed = ds <= -82;
    }
  }

  return {
    milestone: m,
    ds,
    hasRamp,
    outerX,
    innerX,
    facilityY: mainY,
    hasGuide,
    hasIsland,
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

  // IC Off-Ramp & Toll Plaza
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

export function isTunnelAt(s: number): boolean {
  if (activeIcLocalMilestone) return false;
  if (activeJctBranchMilestone) {
    const u = s - (activeJctBranchAnchor?.s0 ?? 0);
    return (u >= 1350 && u < 1830) || (u >= 3350 && u < 3830);
  }
  if (s < 650) return false;
  // Never spawn tunnels over JCT, IC, PA, or SA approaches
  if (getMilestoneNear(s, 460)) return false;
  const mod = ((s % EXPRESSWAY.TUNNEL_INTERVAL_M) + EXPRESSWAY.TUNNEL_INTERVAL_M) % EXPRESSWAY.TUNNEL_INTERVAL_M;
  return mod >= 1300 && mod < 1300 + EXPRESSWAY.TUNNEL_LENGTH_M;
}

function isSoundBarrierAt(s: number): boolean {
  if (activeIcLocalMilestone) return false;
  if (activeJctBranchMilestone) {
    const u = s - (activeJctBranchAnchor?.s0 ?? 0);
    if (u < 260 || isTunnelAt(s)) return false;
    const mod = ((u % 1600) + 1600) % 1600;
    return mod >= 200 && mod < 640;
  }
  if (isTunnelAt(s) || getMilestoneNear(s, 390)) return false;
  const mod = ((s % 1600) + 1600) % 1600;
  return mod >= 200 && mod < 640;
}

const TOTAL_SEGMENTS = EXPRESSWAY.VISIBLE_SEGMENTS_BEHIND + EXPRESSWAY.VISIBLE_SEGMENTS_AHEAD;
const ROW_COUNT = TOTAL_SEGMENTS + 1;

function createRibbonGeometry(crossSectionCount: number): THREE.BufferGeometry {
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
  geo.setIndex(indices);
  return geo;
}

function createSculptedTreeTrunkGeo(height: number, baseRadius: number, topRadius: number, radialSegs = 14): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  const rings = 9;
  const rootEmbed = -0.45;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const y = THREE.MathUtils.lerp(rootEmbed, height, t);
    // Exposed root buttress flare near ground + subterranean collar so sloped hillsides never expose gaps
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

interface TerrainCrossProfile {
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

function computeTerrainCrossProfile(terS: number, branchS0: number): TerrainCrossProfile {
  const tcx = roadCenterX(terS);
  const tcy = roadElevationY(terS);
  const tdx = roadCenterDX(terS);
  const tLenXZ = Math.hypot(tdx, 1);
  const tRightX = 1 / tLenXZ;
  const tRightZ = tdx / tLenXZ;
  const tProf = getFacilityProfileAt(terS);
  const tRampY = tProf.hasRamp ? tProf.facilityY : tcy;

  if (activeIcLocalMilestone) {
    // Gentle suburban Shizuoka valley flanking the 2-lane local road (-7.85..+7.35m)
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
  if (activeJctBranchMilestone && activeJctBranchAnchor) {
    const bu = terS - branchS0;
    jctLeftBasinW = 1 - smoothstep(160, 380, bu);
    jctRightBasinW = 1 - smoothstep(40, 200, bu);
  } else {
    const jctNear = getMilestoneNear(terS, 980, 'jct');
    if (jctNear) {
      jctLeftBasinW = Math.min(smoothstep(-340, -200, jctNear.ds), 1 - smoothstep(240, 380, jctNear.ds));
      const jctPreBranchRightW = Math.min(smoothstep(-220, -100, jctNear.ds), 1 - smoothstep(790, 970, jctNear.ds));
      jctRightBasinW = Math.max(jctLeftBasinW, jctPreBranchRightW);
    }
  }

  const viaductWL = smoothstep(0.6, 2.2, tcy) * (1 - rampTerrainW);
  const viaductWR = smoothstep(0.6, 2.2, tcy);

  const icNearTer = !activeJctBranchMilestone ? getMilestoneNear(terS, 320, 'ic') : null;
  const icExitBasinW = icNearTer
    ? Math.min(smoothstep(55, 130, icNearTer.ds), 1 - smoothstep(255, 320, icNearTer.ds))
    : 0;

  const hillL = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(8.5 + 6.5 * Math.sin(terS * 0.011), -10, viaductWL),
    1.5,
    rampTerrainW,
  );
  const hillR = THREE.MathUtils.lerp(8.0 + 5.5 * Math.cos(terS * 0.009), -10, viaductWR);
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
  const terLeftMidYAfterJct = THREE.MathUtils.lerp(terLeftMidYBase, tcy - 5.2, jctLeftBasinW);
  const terLeftMidY = THREE.MathUtils.lerp(terLeftMidYAfterJct, tcy - 0.75, icExitBasinW);
  const terLeftOuterX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-94, -124, icExitBasinW), -135, jctLeftBasinW);
  const terLeftOuterY = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(THREE.MathUtils.lerp(tcy + hillL * 1.15, -32, surugaW), tcy + 2.2, icExitBasinW),
    tcy - 5.5,
    jctLeftBasinW,
  );
  const terLeftFarX = THREE.MathUtils.lerp(-215, -250, jctLeftBasinW);
  const terLeftFarY = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(Math.max(-18, tcy + farPeakL), -33, surugaW),
    tcy - 5.0,
    jctLeftBasinW,
  );

  const terRightEdgeY = THREE.MathUtils.lerp(tcy - 0.1, tcy - 16, viaductWR);
  const terRightMidX = THREE.MathUtils.lerp(45, 52, jctRightBasinW);
  const terRightMidY = THREE.MathUtils.lerp(tcy + hillR * 0.6, tcy - 4.6, jctRightBasinW);
  const terRightOuterX = THREE.MathUtils.lerp(96, 134, jctRightBasinW);
  const terRightOuterY = THREE.MathUtils.lerp(tcy + hillR * 1.1, tcy - 5.2, jctRightBasinW);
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

function sampleProfileYAndSlope(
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

function createSculptedCedarCrownGeo(
  radius: number,
  height: number,
  radialSegs: number,
  heightSegs: number,
  yOffset: number,
  phase: number,
): THREE.BufferGeometry {
  // Organic bough-skirted conifer tier (scalloped branches + slight downward bough droop, never a rigid straight cone)
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const rHoriz = Math.hypot(vx, vz);
    if (rHoriz < 0.001) {
      // Slightly soften tip/bottom center
      pos.setY(i, vy + yOffset + (vy > 0 ? 0.12 : 0.28));
      continue;
    }
    const hNorm = Math.min(1, Math.max(0, (vy + height * 0.5) / height)); // 0 at skirt rim, 1 at tip
    const angle = Math.atan2(vz, vx);
    const lobe =
      1.0 +
      Math.sin(angle * 5 + phase + hNorm * 3.1) * 0.17 +
      Math.cos(angle * 8 - phase * 1.3 + hNorm * 5.2) * 0.09;
    // Slight concave fullness in mid-tier and bough droop at outer lower rim
    const profileBulge = 1.0 + Math.sin(hNorm * Math.PI) * 0.18;
    const rimDroop = Math.pow(1 - hNorm, 1.8) * (0.28 + 0.16 * Math.sin(angle * 5 + phase));
    const scaleR = lobe * profileBulge;
    pos.setXYZ(i, vx * scaleR, vy + yOffset - rimDroop, vz * scaleR);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedBroadleafCrownGeo(radius: number, yOffset: number): THREE.BufferGeometry {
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
    // Slightly wider canopy & flatter underside
    const squashY = ny < 0 ? 0.72 : 0.88;
    pos.setXYZ(i, vx * lobe * 1.12, vy * lobe * squashY + yOffset, vz * lobe * 1.12);
  }
  geo.computeVertexNormals();
  return geo;
}

export class HighwayWorld {
  private scene: THREE.Scene;
  private textures: ProceduralTexturePack;

  // Procedural Atmospheric Sky Dome
  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;

  // Main & Facility ribbons
  private roadGeo: THREE.BufferGeometry;
  private oncomingRoadGeo: THREE.BufferGeometry;
  private rampRoadGeo: THREE.BufferGeometry;
  private plazaOverlayGeo: THREE.BufferGeometry;
  private rampGuideGeo: THREE.BufferGeometry;
  private goreGeo: THREE.BufferGeometry;
  private islandGeo: THREE.BufferGeometry;
  private islandGuardrailGeo: THREE.BufferGeometry;
  private medianGeo: THREE.BufferGeometry;
  private terrainLeftGeo: THREE.BufferGeometry;
  private terrainRightGeo: THREE.BufferGeometry;
  private guardrailLeftGeo: THREE.BufferGeometry;
  private guardrailRightGeo: THREE.BufferGeometry;

  private roadMaterial: THREE.MeshPhysicalMaterial;
  private roadMesh: THREE.Mesh;
  private oncomingMesh: THREE.Mesh;
  private medianMesh: THREE.Mesh;
  private terrainMaterial: THREE.MeshStandardMaterial;
  private guardrailMat: THREE.MeshStandardMaterial;
  private catsEyeMat: THREE.MeshStandardMaterial;
  private delMat: THREE.MeshStandardMaterial;

  // Tunnel arch pool
  private tunnelPool: THREE.Group[] = [];
  private tunnelLightMat: THREE.MeshStandardMaterial;

  // Bespoke Milestone Complexes (pooled IC/JCT & bespoke SA/PA architecture across 33 facilities)
  private facilityPools = new Map<FacilityStyleId, THREE.Group[]>();
  private jctEndGate: THREE.Group;
  private divergeGorePool: THREE.Group[] = [];
  private mergeGorePool: THREE.Group[] = [];

  // Local Road (一般道 1km) Intersections, Poles & Buildings
  private localSignalPool: THREE.Group[] = [];
  private localPoleMesh: THREE.InstancedMesh;
  private localBuildingMesh: THREE.InstancedMesh;

  // Gantries & Streetlamps
  private gantries: { group: THREE.Group; sPos: number; lastBucket: number; lastMilestoneId: string }[] = [];
  private lamps: { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial }[] = [];

  // Instanced Rich Scenery Props (High-Poly Multi-Species Forest)
  private treeTrunkMesh: THREE.InstancedMesh;
  private treeLowerCrownMesh: THREE.InstancedMesh;
  private treeMidCrownMesh: THREE.InstancedMesh;
  private treeUpperCrownMesh: THREE.InstancedMesh;
  private broadleafTrunkMesh: THREE.InstancedMesh;
  private broadleafCrownMesh: THREE.InstancedMesh;
  private catsEyeMesh: THREE.InstancedMesh;
  private glarePaddleMesh: THREE.InstancedMesh;
  private delineatorMesh: THREE.InstancedMesh;
  private emergencyBoxMesh: THREE.InstancedMesh;
  private soundBarrierMesh: THREE.InstancedMesh;
  private viaductPierMesh: THREE.InstancedMesh;
  private pylonMesh: THREE.InstancedMesh;

  // Mt. Fuji & Grounded Panorama Backdrop
  private groundFloorMesh: THREE.Mesh;
  private groundFloorMat: THREE.MeshStandardMaterial;
  private mountainRingMesh: THREE.Mesh;
  private mountainRingMat: THREE.MeshStandardMaterial;
  private fujiMesh: THREE.Mesh;
  private fujiMaterial: THREE.MeshBasicMaterial;

  // Rain system & Tire Wake Spray (Ultra-HD)
  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private readonly rainCount = 1100;

  private isSoftwareGl: boolean;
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

  // GPU-only Volumetric Wake Mist & Road Spray (zero CPU per-particle iteration!)
  private gpuMistPoints: THREE.Points;
  private gpuMistMat: THREE.ShaderMaterial;
  private readonly gpuMistCount = 560;

  // Zero-GC Collision VFX Pools (Sparks, Debris Shards, Impact Smoke & Flash PointLight)
  private readonly sparkCount = 220;
  private sparkLines: THREE.LineSegments;
  private sparkMat: THREE.LineBasicMaterial;
  private sparkPositions: Float32Array;
  private sparkColors: Float32Array;
  private sparkVelX: Float32Array;
  private sparkVelY: Float32Array;
  private sparkVelZ: Float32Array;
  private sparkHeadX: Float32Array;
  private sparkHeadY: Float32Array;
  private sparkHeadZ: Float32Array;
  private sparkLife: Float32Array;
  private sparkMaxLife: Float32Array;
  private sparkCursor = 0;
  private activeSparkCount = 0;

  private readonly debrisCount = 80;
  private debrisPoints: THREE.Points;
  private debrisMat: THREE.PointsMaterial;
  private debrisPositions: Float32Array;
  private debrisColors: Float32Array;
  private debrisVelX: Float32Array;
  private debrisVelY: Float32Array;
  private debrisVelZ: Float32Array;
  private debrisLife: Float32Array;
  private debrisCursor = 0;
  private activeDebrisCount = 0;

  private readonly smokeCount = 72;
  private smokePoints: THREE.Points;
  private smokeMat: THREE.PointsMaterial;
  private smokePositions: Float32Array;
  private smokeVelX: Float32Array;
  private smokeVelY: Float32Array;
  private smokeVelZ: Float32Array;
  private smokeLife: Float32Array;
  private smokeMaxLife: Float32Array;
  private smokeCursor = 0;
  private activeSmokeCount = 0;

  private impactLight: THREE.PointLight | null = null;
  private impactLightEnergy = 0;
  private particlesEnabled = false;
  private dynamicLightsEnabled = false;

  private readonly roadShaderUniforms = {
    uUltraRoadTime: { value: 0 },
    uUltraRoadRain: { value: 0 },
    uUltraRoadFx: { value: 0 },
  };
  private readonly terrainShaderUniforms = {
    uUltraTerrainFx: { value: 0 },
  };

  private lastBaseSeg = Number.NaN;
  private ledMessageTimer = 0;
  private ledMessageIdx = 0;
  private elapsedTime = 0;

  private readonly _dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene, textures: ProceduralTexturePack, isSoftwareGl: boolean) {
    this.scene = scene;
    this.textures = textures;
    this.isSoftwareGl = isSoftwareGl;

    // 0. Atmospheric Sky Dome (horizon seamlessly fades to grounded terrain mist below horizon)
    const skyGeo = new THREE.SphereGeometry(1250, 32, 22);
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
        float fbm4(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.05;
            a *= 0.5;
          }
          return v;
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
          // Atmospheric Mie scatter, Rayleigh horizon mist & sun disc
          if (uUltraDetail > 0.5) {
            float mie = pow(sunAmt, 6.0) * 0.28 + pow(sunAmt, 42.0) * 0.48;
            col += uSunColor * mie * horizonVis * (1.0 - uRainAmount * 0.72);
            col += uSunColor * smoothstep(0.9985, 0.9997, sunAmt) * 1.55 * smoothstep(-0.02, 0.02, dir.y) * (1.0 - uRainAmount * 0.85);
            // Warm horizon Rayleigh scattering band + distant atmospheric mist veil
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
              float baseCloud = fbm4(cloudUv * 1.9);
              float detailCloud = fbm4(cloudUv * 4.6 + vec2(3.1, 1.7));
              float wispy = fbm4(cloudUv * 7.8 - vec2(uTime * 0.004, 2.4));
              float density = mix(baseCloud, detailCloud, 0.38) + wispy * 0.08 + uRainAmount * 0.18;
              float cloudMask = smoothstep(0.45 - uRainAmount * 0.1, 0.82, density) * smoothstep(0.02, 0.24, dir.y);
              // Sunlit silver/golden cloud rim lighting vs deep cloud underside
              float sunRim = smoothstep(0.40, 0.76, density) * (0.35 + 0.65 * pow(sunAmt, 2.6));
              float silverEdge = smoothstep(0.46, 0.58, density) * smoothstep(0.76, 0.54, density) * pow(sunAmt, 4.0);
              vec3 cloudBase = mix(uHorizonColor * 0.7, vec3(0.26, 0.31, 0.38), uRainAmount * 0.72);
              vec3 cloudLit = mix(vec3(0.97), uSunColor * 1.2, 0.52);
              vec3 cloudCol = mix(cloudBase, cloudLit, clamp(sunRim * (1.0 - uRainAmount * 0.55) + 0.24, 0.0, 1.0));
              cloudCol += uSunColor * silverEdge * 0.35 * (1.0 - uRainAmount * 0.75);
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
              // Subtle Milky Way diagonal dust band
              float mwBand = exp(-pow((dir.x * 0.75 + dir.z * 0.65 - 0.15) * 3.8, 2.0));
              float mwNoise = fbm4(dir.xz * 4.2 + dir.y * 2.0);
              col += vec3(0.14, 0.19, 0.32) * mwBand * mwNoise * uStarIntensity * smoothstep(0.06, 0.45, dir.y);

              // Multi-tier twinkling starfield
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

    // 1. Road Surface Materials (MeshPhysicalMaterial + GPU-only world-space puddle mirror & raindrop ripple shader)
    this.roadMaterial = new THREE.MeshPhysicalMaterial({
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
      this.roadMaterial.customProgramCacheKey = () => 'ultra-road-pbr-v3';
      this.roadMaterial.onBeforeCompile = (shader) => {
        shader.uniforms.uUltraRoadTime = this.roadShaderUniforms.uUltraRoadTime;
        shader.uniforms.uUltraRoadRain = this.roadShaderUniforms.uUltraRoadRain;
        shader.uniforms.uUltraRoadFx = this.roadShaderUniforms.uUltraRoadFx;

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
  // Subtle mineral aggregate sparkle on dry tarmac & oil-sheen iridescence inside puddles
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
  // Dry tire-rut specular sheen + mineral glint + mirror-like rainwater puddles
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

    this.roadGeo = createRibbonGeometry(2);
    this.roadMesh = new THREE.Mesh(this.roadGeo, this.roadMaterial);
    this.roadMesh.receiveShadow = !isSoftwareGl;
    this.roadMesh.frustumCulled = false;
    scene.add(this.roadMesh);

    this.oncomingRoadGeo = createRibbonGeometry(2);
    this.oncomingMesh = new THREE.Mesh(this.oncomingRoadGeo, this.roadMaterial);
    this.oncomingMesh.receiveShadow = !isSoftwareGl;
    this.oncomingMesh.frustumCulled = false;
    scene.add(this.oncomingMesh);

    // 1b. Dynamic Curved Ramp, Decel/Accel Lane, Plaza Overlay, Gore Chevron & Grassy Divider Island Ribbons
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
    this.rampRoadGeo = createRibbonGeometry(2);
    const rampMesh = new THREE.Mesh(this.rampRoadGeo, rampMat);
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
    this.plazaOverlayGeo = createRibbonGeometry(2);
    const plazaMesh = new THREE.Mesh(this.plazaOverlayGeo, plazaMat);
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
    this.rampGuideGeo = createRibbonGeometry(2);
    const guideMesh = new THREE.Mesh(this.rampGuideGeo, guideMat);
    guideMesh.frustumCulled = false;
    scene.add(guideMesh);

    const goreMat = new THREE.MeshStandardMaterial({
      map: textures.goreChevronTexture,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.goreGeo = createRibbonGeometry(2);
    const goreMesh = new THREE.Mesh(this.goreGeo, goreMat);
    goreMesh.frustumCulled = false;
    scene.add(goreMesh);

    const islandMat = new THREE.MeshStandardMaterial({
      map: textures.islandGrassTexture,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.12,
    });
    this.islandGeo = createRibbonGeometry(4);
    const islandMesh = new THREE.Mesh(this.islandGeo, islandMat);
    islandMesh.receiveShadow = !isSoftwareGl;
    islandMesh.frustumCulled = false;
    scene.add(islandMesh);

    // 2. Concrete Median Barrier
    this.medianGeo = createRibbonGeometry(4);
    const medianMat = new THREE.MeshStandardMaterial({
      map: textures.medianTexture,
      roughness: 0.85,
      metalness: 0.04,
      envMapIntensity: 0.15,
    });
    this.medianMesh = new THREE.Mesh(this.medianGeo, medianMat);
    this.medianMesh.receiveShadow = !isSoftwareGl;
    this.medianMesh.frustumCulled = false;
    scene.add(this.medianMesh);

    // 3. Guardrails (Mainline left/right + Island separator guardrail)
    this.guardrailMat = new THREE.MeshStandardMaterial({
      color: 0xb8c0ca,
      roughness: 0.38,
      metalness: 0.76,
      envMapIntensity: 0.42,
      side: THREE.DoubleSide,
    });
    this.guardrailLeftGeo = createRibbonGeometry(2);
    const grLeft = new THREE.Mesh(this.guardrailLeftGeo, this.guardrailMat);
    grLeft.frustumCulled = false;
    scene.add(grLeft);

    this.guardrailRightGeo = createRibbonGeometry(2);
    const grRight = new THREE.Mesh(this.guardrailRightGeo, this.guardrailMat);
    grRight.frustumCulled = false;
    scene.add(grRight);

    this.islandGuardrailGeo = createRibbonGeometry(2);
    const grIsland = new THREE.Mesh(this.islandGuardrailGeo, this.guardrailMat);
    grIsland.frustumCulled = false;
    scene.add(grIsland);

    // 4. Shizuoka Tea-Field Hillsides & Grounded Mountain Terrain (5 columns anchoring outer skirt to -30m valley floor)
    this.terrainMaterial = new THREE.MeshStandardMaterial({
      map: textures.teaTerrainTexture,
      color: 0xcbe3c6,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.1,
    });
    if (!isSoftwareGl) {
      this.terrainMaterial.customProgramCacheKey = () => 'ultra-terrain-pbr-v1';
      this.terrainMaterial.onBeforeCompile = (shader) => {
        shader.uniforms.uUltraTerrainFx = this.terrainShaderUniforms.uUltraTerrainFx;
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
  vec3 lushTea = vec3(0.76, 0.96, 0.72);
  vec3 deepPine = vec3(0.56, 0.74, 0.58);
  diffuseColor.rgb *= mix(deepPine, lushTea, mix(macroPatch, ridgeRow, 0.35));
}`,
          );
      };
    }
    this.terrainLeftGeo = createRibbonGeometry(5);
    const terLeft = new THREE.Mesh(this.terrainLeftGeo, this.terrainMaterial);
    terLeft.receiveShadow = !isSoftwareGl;
    terLeft.frustumCulled = false;
    scene.add(terLeft);

    this.terrainRightGeo = createRibbonGeometry(5);
    const terRight = new THREE.Mesh(this.terrainRightGeo, this.terrainMaterial);
    terRight.receiveShadow = !isSoftwareGl;
    terRight.frustumCulled = false;
    scene.add(terRight);

    // 5. Tunnel Arches Pool (20m segments)
    this.tunnelLightMat = new THREE.MeshStandardMaterial({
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
    const tunnelArchGeo = new THREE.CylinderGeometry(
      11.2,
      11.2,
      20.6,
      18,
      1,
      true,
      0,
      Math.PI,
    );
    tunnelArchGeo.rotateZ(Math.PI / 2);
    tunnelArchGeo.rotateY(Math.PI / 2);

    // Open-Arch Concrete Tunnel Portal (坑口) — hollowed semicircular bore so cars drive cleanly inside!
    const portalShape = new THREE.Shape();
    portalShape.moveTo(-14.5, -1.0);
    portalShape.lineTo(-14.5, 13.8);
    portalShape.lineTo(13.3, 13.8);
    portalShape.lineTo(13.3, -1.0);
    portalShape.lineTo(10.55, -1.0);
    portalShape.lineTo(10.55, 0.2);
    portalShape.absarc(-0.6, 0.2, 11.15, 0, Math.PI, false);
    portalShape.lineTo(-11.75, -1.0);
    portalShape.closePath();

    const tunnelPortalGeo = new THREE.ExtrudeGeometry(portalShape, {
      depth: 1.2,
      bevelEnabled: false,
      curveSegments: 24,
    });
    tunnelPortalGeo.translate(0, 0, -0.6);

    const portalMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
    const tunnelSignMat = new THREE.MeshStandardMaterial({
      map: textures.tunnelNameTexture,
      emissive: 0xffffff,
      emissiveMap: textures.tunnelNameTexture,
      emissiveIntensity: 0.35,
      roughness: 0.45,
    });
    const tunnelSignGeo = new THREE.PlaneGeometry(8.2, 1.54);

    for (let i = 0; i < 42; i++) {
      const tGroup = new THREE.Group();
      const arch = new THREE.Mesh(tunnelArchGeo, tunnelWallMat);
      arch.position.set(-0.6, 0.2, 0);
      tGroup.add(arch);

      const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 6.5), this.tunnelLightMat);
      lightStrip.position.set(-3.2, 8.6, 0);
      tGroup.add(lightStrip);

      const lightStrip2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 6.5), this.tunnelLightMat);
      lightStrip2.position.set(2.0, 8.6, 0);
      tGroup.add(lightStrip2);

      const portalGroup = new THREE.Group();
      portalGroup.position.set(0, 0, 10);
      const portalWall = new THREE.Mesh(tunnelPortalGeo, portalMat);
      portalGroup.add(portalWall);
      const portalSign = new THREE.Mesh(tunnelSignGeo, tunnelSignMat);
      portalSign.position.set(-0.6, 12.5, 0.65);
      portalGroup.add(portalSign);

      portalGroup.visible = false;
      tGroup.add(portalGroup);
      tGroup.userData.portal = portalGroup;

      tGroup.visible = false;
      scene.add(tGroup);
      this.tunnelPool.push(tGroup);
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

    (Object.keys(poolSizes) as FacilityStyleId[]).forEach((styleId) => {
      const count = poolSizes[styleId];
      const pool: THREE.Group[] = [];
      for (let i = 0; i < count; i++) {
        const grp = buildFacility(styleId);
        grp.visible = false;
        scene.add(grp);
        pool.push(grp);
      }
      this.facilityPools.set(styleId, pool);
    });

    for (let i = 0; i < 3; i++) {
      const dg = createGoreNoseAssembly(textures, 'diverge');
      dg.visible = false;
      scene.add(dg);
      this.divergeGorePool.push(dg);

      const mg = createGoreNoseAssembly(textures, 'merge');
      mg.visible = false;
      scene.add(mg);
      this.mergeGorePool.push(mg);
    }

    this.jctEndGate = createJctBranchEndGate(textures);
    this.jctEndGate.visible = false;
    scene.add(this.jctEndGate);

    // 6b. Japanese Local Road Scenery (3 signal intersections + crosswalks, utility poles, suburban houses/shops)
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

    for (let i = 0; i < 3; i++) {
      const sigGrp = new THREE.Group();
      // Left & right traffic signal poles + overhanging arm across outbound/oncoming lanes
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

      // Horizontal 3-aspect Japanese traffic light heads above outbound lane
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
        const lRed = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), i === 2 ? sigRedLed : sigRedLed);
        lRed.position.set(hx + 0.48, 5.75, 0.37);
        sigGrp.add(lRed);
      }

      // White stop line + 8 pedestrian crosswalk zebra stripes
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
      this.localSignalPool.push(sigGrp);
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
    this.localPoleMesh = new THREE.InstancedMesh(mergedPoleGeo, poleMat, 80);
    this.localPoleMesh.frustumCulled = false;
    this.localPoleMesh.visible = false;
    scene.add(this.localPoleMesh);

    const bldgParts: THREE.BufferGeometry[] = [];
    const bBody = new THREE.BoxGeometry(8.5, 6.2, 10.5);
    bBody.translate(0, 3.1, 0);
    bldgParts.push(bBody.index ? bBody.toNonIndexed() : bBody);
    const bRoof = new THREE.ConeGeometry(6.8, 2.2, 4);
    bRoof.rotateY(Math.PI * 0.25);
    bRoof.scale(1.0, 1.0, 1.15);
    bRoof.translate(0, 7.3, 0);
    bldgParts.push(bRoof.index ? bRoof.toNonIndexed() : bRoof);
    bldgParts.forEach((g) => {
      if (g.attributes.uv) g.deleteAttribute('uv');
    });
    const mergedBldgGeo = mergeGeometries(bldgParts, false) ?? bBody;
    bldgParts.forEach((g) => g.dispose());
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
    this.localBuildingMesh = new THREE.InstancedMesh(mergedBldgGeo, bldgMat, 96);
    this.localBuildingMesh.frustumCulled = false;
    this.localBuildingMesh.visible = false;
    const bldgCol = new THREE.Color();
    for (let i = 0; i < 96; i++) {
      bldgCol.setHSL(0.08 + ((i * 19) % 10) * 0.04, 0.18, 0.72 + ((i * 7) % 5) * 0.04);
      this.localBuildingMesh.setColorAt(i, bldgCol);
    }
    if (this.localBuildingMesh.instanceColor) this.localBuildingMesh.instanceColor.needsUpdate = true;
    scene.add(this.localBuildingMesh);

    // 7. Overhead Gantries
    for (let i = 0; i < 3; i++) {
      const gantry = createGantryStructure(textures, i, i % 2 === 0);
      scene.add(gantry);
      this.gantries.push({
        group: gantry,
        sPos: 260 + i * EXPRESSWAY.GANTRY_INTERVAL_M,
        lastBucket: -1,
        lastMilestoneId: '',
      });
    }

    // 8. Expressway Streetlamps
    for (let i = 0; i < 26; i++) {
      const lamp = createStreetLamp();
      scene.add(lamp.group);
      this.lamps.push(lamp);
    }

    // 9. High-Poly Multi-Species Instanced Forest (3-tier Sugi/Hinoki Cedars + Broadleaf Oaks)
    const treeCount = 460;
    const trunkGeo = createSculptedTreeTrunkGeo(4.8, 0.42, 0.16, 14);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02 });
    this.treeTrunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    this.treeTrunkMesh.frustumCulled = false;
    scene.add(this.treeTrunkMesh);

    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, envMapIntensity: 0.12 });
    const lowerCrownGeo = createSculptedCedarCrownGeo(2.85, 4.9, 18, 6, 4.7, 0.0);
    this.treeLowerCrownMesh = new THREE.InstancedMesh(lowerCrownGeo, crownMat, treeCount);
    this.treeLowerCrownMesh.frustumCulled = false;
    scene.add(this.treeLowerCrownMesh);

    const midCrownGeo = createSculptedCedarCrownGeo(2.22, 4.5, 18, 6, 7.2, 1.35);
    this.treeMidCrownMesh = new THREE.InstancedMesh(midCrownGeo, crownMat, treeCount);
    this.treeMidCrownMesh.frustumCulled = false;
    scene.add(this.treeMidCrownMesh);

    const upperCrownGeo = createSculptedCedarCrownGeo(1.42, 3.9, 16, 5, 9.6, 2.7);
    this.treeUpperCrownMesh = new THREE.InstancedMesh(upperCrownGeo, crownMat, treeCount);
    this.treeUpperCrownMesh.frustumCulled = false;
    scene.add(this.treeUpperCrownMesh);

    const broadleafCount = 180;
    const blTrunkGeo = createSculptedTreeTrunkGeo(3.6, 0.36, 0.19, 12);
    this.broadleafTrunkMesh = new THREE.InstancedMesh(blTrunkGeo, trunkMat, broadleafCount);
    this.broadleafTrunkMesh.frustumCulled = false;
    scene.add(this.broadleafTrunkMesh);

    const blCrownGeo = createSculptedBroadleafCrownGeo(2.55, 5.1);
    this.broadleafCrownMesh = new THREE.InstancedMesh(blCrownGeo, crownMat, broadleafCount);
    this.broadleafCrownMesh.frustumCulled = false;
    scene.add(this.broadleafCrownMesh);

    const baseTreeColor = new THREE.Color();
    const barkColor = new THREE.Color();
    for (let i = 0; i < treeCount; i++) {
      barkColor.setHSL(0.075 + (Math.random() - 0.5) * 0.02, 0.32 + Math.random() * 0.12, 0.18 + Math.random() * 0.07);
      this.treeTrunkMesh.setColorAt(i, barkColor);

      baseTreeColor.setHSL(0.32 + (Math.random() - 0.5) * 0.055, 0.38 + Math.random() * 0.16, 0.15 + Math.random() * 0.08);
      this.treeLowerCrownMesh.setColorAt(i, baseTreeColor);
      baseTreeColor.offsetHSL(0.005, 0.02, 0.025);
      this.treeMidCrownMesh.setColorAt(i, baseTreeColor);
      baseTreeColor.offsetHSL(0.005, 0.02, 0.03);
      this.treeUpperCrownMesh.setColorAt(i, baseTreeColor);
    }
    for (let i = 0; i < broadleafCount; i++) {
      barkColor.setHSL(0.08 + (Math.random() - 0.5) * 0.025, 0.25 + Math.random() * 0.1, 0.22 + Math.random() * 0.07);
      this.broadleafTrunkMesh.setColorAt(i, barkColor);
      baseTreeColor.setHSL(0.28 + (Math.random() - 0.5) * 0.07, 0.42 + Math.random() * 0.18, 0.2 + Math.random() * 0.1);
      this.broadleafCrownMesh.setColorAt(i, baseTreeColor);
    }
    if (this.treeTrunkMesh.instanceColor) this.treeTrunkMesh.instanceColor.needsUpdate = true;
    if (this.treeLowerCrownMesh.instanceColor) this.treeLowerCrownMesh.instanceColor.needsUpdate = true;
    if (this.treeMidCrownMesh.instanceColor) this.treeMidCrownMesh.instanceColor.needsUpdate = true;
    if (this.treeUpperCrownMesh.instanceColor) this.treeUpperCrownMesh.instanceColor.needsUpdate = true;
    if (this.broadleafTrunkMesh.instanceColor) this.broadleafTrunkMesh.instanceColor.needsUpdate = true;
    if (this.broadleafCrownMesh.instanceColor) this.broadleafCrownMesh.instanceColor.needsUpdate = true;

    // 10. Cat's Eyes (道路鋲)
    const catsEyeGeo = new THREE.BoxGeometry(0.18, 0.045, 0.24);
    this.catsEyeMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    this.catsEyeMesh = new THREE.InstancedMesh(catsEyeGeo, this.catsEyeMat, TOTAL_SEGMENTS * 2);
    this.catsEyeMesh.frustumCulled = false;
    scene.add(this.catsEyeMesh);

    // 11. Anti-glare Median Paddles (遮光板)
    const paddleGeo = new THREE.BoxGeometry(0.06, 0.72, 0.26);
    const paddleMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 });
    this.glarePaddleMesh = new THREE.InstancedMesh(paddleGeo, paddleMat, TOTAL_SEGMENTS * 3);
    this.glarePaddleMesh.frustumCulled = false;
    scene.add(this.glarePaddleMesh);

    // 12. Reflective Shoulder Guide Posts (デリネーター)
    const delGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6);
    delGeo.translate(0, 0.525, 0);
    this.delMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0xea580c,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    this.delineatorMesh = new THREE.InstancedMesh(delGeo, this.delMat, TOTAL_SEGMENTS * 2);
    this.delineatorMesh.frustumCulled = false;
    scene.add(this.delineatorMesh);

    // 13. Orange Highway Emergency Telephones (非常電話)
    const emergGeo = new THREE.BoxGeometry(0.5, 1.45, 0.5);
    emergGeo.translate(0, 0.725, 0);
    const emergMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.2,
      roughness: 0.45,
    });
    this.emergencyBoxMesh = new THREE.InstancedMesh(emergGeo, emergMat, 12);
    this.emergencyBoxMesh.frustumCulled = false;
    scene.add(this.emergencyBoxMesh);

    // 14. Acoustic Sound Barriers (20m panels)
    const sbGeo = new THREE.BoxGeometry(0.18, 3.6, 20);
    sbGeo.translate(0, 1.8, 0);
    const sbMat = new THREE.MeshStandardMaterial({
      map: textures.soundBarrierTexture,
      transparent: true,
      opacity: 0.92,
      roughness: 0.4,
      metalness: 0.15,
    });
    this.soundBarrierMesh = new THREE.InstancedMesh(sbGeo, sbMat, TOTAL_SEGMENTS * 2);
    this.soundBarrierMesh.frustumCulled = false;
    scene.add(this.soundBarrierMesh);

    // 15. Concrete Viaduct Bridge Piers
    const pierGeo = new THREE.BoxGeometry(2.4, 24, 3.2);
    pierGeo.translate(0, -12, 0);
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x7a828c, roughness: 0.9 });
    this.viaductPierMesh = new THREE.InstancedMesh(pierGeo, pierMat, 24);
    this.viaductPierMesh.frustumCulled = false;
    scene.add(this.viaductPierMesh);

    // 16. Distant High-Detail Steel Lattice Transmission Pylon Towers (grounded concrete plinth + cross-arms + insulators)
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

    // Deep concrete foundation plinth (extends -4.2m below origin so sloped hills never expose bottom)
    const plinthGeo = new THREE.CylinderGeometry(2.75, 3.25, 4.6, 8);
    plinthGeo.translate(0, -1.9, 0);
    addPylonPart(plinthGeo);

    // 4 tapered steel main corner legs + pinnacle spire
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

    // Horizontal girts & X-diagonals across 5 structural bays
    const bayHeights = [0.6, 5.8, 11.2, 16.6, 21.8, 26.5];
    for (let b = 0; b < bayHeights.length - 1; b++) {
      const yA = bayHeights[b];
      const yB = bayHeights[b + 1];
      const hA = THREE.MathUtils.lerp(baseHalf, neckHalf, (yA - 0.35) / (neckY - 0.35));
      const hB = THREE.MathUtils.lerp(baseHalf, neckHalf, (yB - 0.35) / (neckY - 0.35));
      for (let c = 0; c < 4; c++) {
        const [ax, az] = corners[c];
        const [bx, bz] = corners[(c + 1) % 4];
        // Horizontal ring at top of bay
        addPylonBeam(ax * hB, yB, az * hB, bx * hB, yB, bz * hB, 0.14);
        // X-bracing diagonals
        addPylonBeam(ax * hA, yA, az * hA, bx * hB, yB, bz * hB, 0.1);
        addPylonBeam(bx * hA, yA, bz * hA, ax * hB, yB, az * hB, 0.1);
      }
    }

    // 3 tiers of wide cross-arms + vertical ceramic insulator strings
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
        // Hanging insulator string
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
    this.pylonMesh = new THREE.InstancedMesh(pylonGeo, pylonMat, 14);
    this.pylonMesh.frustumCulled = false;
    scene.add(this.pylonMesh);

    // 17. Grounded World Valley Floor + 360° Layered Distant Mountain Range + Grounded Mt. Fuji
    this.groundFloorMat = new THREE.MeshStandardMaterial({
      color: 0x243828,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.04,
    });
    this.groundFloorMesh = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), this.groundFloorMat);
    this.groundFloorMesh.rotation.x = -Math.PI / 2;
    this.groundFloorMesh.position.set(0, -26, 0);
    this.groundFloorMesh.frustumCulled = false;
    scene.add(this.groundFloorMesh);

    const ringGeo = new THREE.CylinderGeometry(1020, 1080, 220, 108, 6, true);
    const rPos = ringGeo.attributes.position as THREE.BufferAttribute;
    const rCol = new Float32Array(rPos.count * 3);
    const cBase = new THREE.Color(0x1f3124);
    const cMid = new THREE.Color(0x2c4338);
    const cPeak = new THREE.Color(0x4c6278);
    const cTmp = new THREE.Color();
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const hNorm = (vy + 110) / 220; // 0 = bottom (-110), 1 = top (+110)
      const ridgeH =
        68 +
        38 * Math.sin(ang * 5.0 + 0.4) +
        24 * Math.cos(ang * 11.0 - 0.8) +
        14 * Math.sin(ang * 23.0 + 1.3);
      // Anchor bottom well below groundFloor (-26m), raise upper rows smoothly into peaks
      const sculptedY = -65 + hNorm * (52 + ridgeH);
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

    const fujiGeo = new THREE.PlaneGeometry(940, 290);
    this.fujiMaterial = new THREE.MeshBasicMaterial({
      map: textures.fujiBackdrop,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      fog: false,
    });
    this.fujiMesh = new THREE.Mesh(fujiGeo, this.fujiMaterial);
    this.fujiMesh.frustumCulled = false;
    scene.add(this.fujiMesh);

    // 18. Falling Rain Streaks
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

    // 19. Ultra-HD Pooled Tunnel Overhead PointLights (creates rolling clearcoat highlights inside tunnels!)
    for (let i = 0; i < 3; i++) {
      const tLight = new THREE.PointLight(0xffb454, 0, 32, 1.65);
      scene.add(tLight);
      this.tunnelLights.push(tLight);
    }

    // 20. Ultra-HD Rear Tire Rain Spray Wake Particles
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

    // 21. Ultra-HD Pooled Expressway Streetlamp PointLights (glides warm overhead reflections across car clearcoat!)
    for (let i = 0; i < 3; i++) {
      const sLight = new THREE.PointLight(0xffdca8, 0, 44, 1.55);
      scene.add(sLight);
      this.lampLights.push(sLight);
    }

    // 22. Ultra-HD Aerodynamic High-Speed Wind Streak Lines (165km/h+)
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

    // 23. GPU-Only Volumetric Wake Mist & Ground-Effect Vortex Shader Particles
    const gpuMistGeo = new THREE.BufferGeometry();
    const mistSeeds = new Float32Array(this.gpuMistCount * 4);
    const mistDummyPos = new Float32Array(this.gpuMistCount * 3);
    for (let i = 0; i < this.gpuMistCount; i++) {
      mistSeeds[i * 4] = Math.random(); // phase offset
      mistSeeds[i * 4 + 1] = i % 2 === 0 ? -1.0 : 1.0; // wheel side
      mistSeeds[i * 4 + 2] = Math.random(); // spread seed
      mistSeeds[i * 4 + 3] = 0.65 + Math.random() * 0.95; // particle scale seed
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

    // 24. Zero-GC Realistic Collision VFX Pools (Sparks, Debris, Smoke & Transient Impact Flash)
    this.sparkPositions = new Float32Array(this.sparkCount * 6);
    this.sparkColors = new Float32Array(this.sparkCount * 6);
    this.sparkVelX = new Float32Array(this.sparkCount);
    this.sparkVelY = new Float32Array(this.sparkCount);
    this.sparkVelZ = new Float32Array(this.sparkCount);
    this.sparkHeadX = new Float32Array(this.sparkCount);
    this.sparkHeadY = new Float32Array(this.sparkCount);
    this.sparkHeadZ = new Float32Array(this.sparkCount);
    this.sparkLife = new Float32Array(this.sparkCount);
    this.sparkMaxLife = new Float32Array(this.sparkCount);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3));
    this.sparkMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkLines = new THREE.LineSegments(sparkGeo, this.sparkMat);
    this.sparkLines.frustumCulled = false;
    this.sparkLines.visible = false;
    scene.add(this.sparkLines);

    this.debrisPositions = new Float32Array(this.debrisCount * 3);
    this.debrisColors = new Float32Array(this.debrisCount * 3);
    this.debrisVelX = new Float32Array(this.debrisCount);
    this.debrisVelY = new Float32Array(this.debrisCount);
    this.debrisVelZ = new Float32Array(this.debrisCount);
    this.debrisLife = new Float32Array(this.debrisCount);
    const debrisGeo = new THREE.BufferGeometry();
    debrisGeo.setAttribute('position', new THREE.BufferAttribute(this.debrisPositions, 3));
    debrisGeo.setAttribute('color', new THREE.BufferAttribute(this.debrisColors, 3));
    this.debrisMat = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.debrisPoints = new THREE.Points(debrisGeo, this.debrisMat);
    this.debrisPoints.frustumCulled = false;
    this.debrisPoints.visible = false;
    scene.add(this.debrisPoints);

    this.smokePositions = new Float32Array(this.smokeCount * 3);
    this.smokeVelX = new Float32Array(this.smokeCount);
    this.smokeVelY = new Float32Array(this.smokeCount);
    this.smokeVelZ = new Float32Array(this.smokeCount);
    this.smokeLife = new Float32Array(this.smokeCount);
    this.smokeMaxLife = new Float32Array(this.smokeCount);
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    this.smokeMat = new THREE.PointsMaterial({
      color: 0xdce4ee,
      size: 1.05,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.smokePoints = new THREE.Points(smokeGeo, this.smokeMat);
    this.smokePoints.frustumCulled = false;
    this.smokePoints.visible = false;
    scene.add(this.smokePoints);

    if (!isSoftwareGl) {
      this.impactLight = new THREE.PointLight(0xff9436, 0, 20, 1.8);
      scene.add(this.impactLight);
    }
  }

  public emitCollisionBurst(
    x: number,
    y: number,
    z: number,
    normalX: number,
    normalZ: number,
    vehicleSpeedMs: number,
    severity: number,
    kind: 'vehicle' | 'guardrail' | 'curb',
    isScraping = false,
  ): void {
    if (this.isSoftwareGl) return;
    const sev = Math.max(0.1, Math.min(1, severity));

    if (this.dynamicLightsEnabled && this.impactLight) {
      this.impactLight.position.set(x, y + 0.55, z);
      this.impactLightEnergy = Math.max(
        this.impactLightEnergy,
        isScraping ? 12 : 24 + sev * 48,
      );
    }

    if (!this.particlesEnabled && isScraping) return;

    const baseFwdVelZ = -vehicleSpeedMs * 0.58;
    const sparksToEmit =
      kind === 'curb'
        ? isScraping
          ? 2
          : 8
        : isScraping
          ? 6
          : Math.round(18 + sev * 38);

    for (let i = 0; i < sparksToEmit; i++) {
      const idx = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % this.sparkCount;
      this.sparkHeadX[idx] = x + (Math.random() - 0.5) * 0.35;
      this.sparkHeadY[idx] = y + 0.2 + Math.random() * 0.55;
      this.sparkHeadZ[idx] = z + (Math.random() - 0.5) * 0.45;

      const spread = isScraping ? 4.5 : 8.5 + sev * 9.0;
      this.sparkVelX[idx] = normalX * (2.5 + Math.random() * spread) + (Math.random() - 0.5) * spread;
      this.sparkVelY[idx] = 2.2 + Math.random() * (isScraping ? 4.2 : 6.8 + sev * 5.0);
      this.sparkVelZ[idx] =
        baseFwdVelZ * (0.45 + Math.random() * 0.45) +
        normalZ * (2.0 + Math.random() * 5.0) +
        (Math.random() - 0.5) * 6.0;

      const maxLife = isScraping ? 0.24 + Math.random() * 0.22 : 0.34 + Math.random() * 0.38;
      this.sparkLife[idx] = maxLife;
      this.sparkMaxLife[idx] = maxLife;
      this.activeSparkCount = this.sparkCount;
    }

    if (!isScraping && sev > 0.22) {
      const debrisToEmit = Math.round(6 + sev * 18);
      for (let i = 0; i < debrisToEmit; i++) {
        const idx = this.debrisCursor;
        this.debrisCursor = (this.debrisCursor + 1) % this.debrisCount;
        this.debrisPositions[idx * 3] = x + (Math.random() - 0.5) * 0.55;
        this.debrisPositions[idx * 3 + 1] = y + 0.35 + Math.random() * 0.5;
        this.debrisPositions[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.55;

        const spread = 6.5 + sev * 8.5;
        this.debrisVelX[idx] = normalX * (2 + Math.random() * 6) + (Math.random() - 0.5) * spread;
        this.debrisVelY[idx] = 3.5 + Math.random() * (6.5 + sev * 4.5);
        this.debrisVelZ[idx] = baseFwdVelZ * 0.4 + (Math.random() - 0.5) * 8.0;
        this.debrisLife[idx] = 0.75 + Math.random() * 0.65;

        // Mix dark carbon/bumper shards, bright aluminum bits, and occasional red/amber lens chips
        const rType = Math.random();
        if (kind === 'vehicle' && rType > 0.78) {
          this.debrisColors[idx * 3] = 1.0;
          this.debrisColors[idx * 3 + 1] = 0.22;
          this.debrisColors[idx * 3 + 2] = 0.14;
        } else if (rType > 0.45) {
          this.debrisColors[idx * 3] = 0.72;
          this.debrisColors[idx * 3 + 1] = 0.76;
          this.debrisColors[idx * 3 + 2] = 0.82;
        } else {
          this.debrisColors[idx * 3] = 0.14;
          this.debrisColors[idx * 3 + 1] = 0.16;
          this.debrisColors[idx * 3 + 2] = 0.18;
        }
        this.activeDebrisCount = this.debrisCount;
      }

      const smokeToEmit = Math.round(5 + sev * 14);
      for (let i = 0; i < smokeToEmit; i++) {
        const idx = this.smokeCursor;
        this.smokeCursor = (this.smokeCursor + 1) % this.smokeCount;
        this.smokePositions[idx * 3] = x + (Math.random() - 0.5) * 0.9;
        this.smokePositions[idx * 3 + 1] = y + 0.35 + Math.random() * 0.55;
        this.smokePositions[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.9;
        this.smokeVelX[idx] = normalX * (1 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.4;
        this.smokeVelY[idx] = 1.2 + Math.random() * 2.2;
        this.smokeVelZ[idx] = baseFwdVelZ * 0.2 + (Math.random() - 0.5) * 2.5;
        const maxL = 0.65 + Math.random() * 0.55;
        this.smokeLife[idx] = maxL;
        this.smokeMaxLife[idx] = maxL;
        this.activeSmokeCount = this.smokeCount;
      }
    }
  }

  public setJctBranch(
    milestone: RouteMilestone | null,
    exitPose?: { x: number; y: number; z: number; fwdX: number; fwdY: number; fwdZ: number },
  ): void {
    activeIcLocalMilestone = null;
    activeIcLocalAnchor = null;
    this.roadMaterial.map = this.textures.roadAlbedo;
    this.roadMaterial.needsUpdate = true;
    this.oncomingMesh.visible = true;
    this.medianMesh.visible = true;
    this.glarePaddleMesh.visible = true;
    this.localPoleMesh.visible = false;
    this.localBuildingMesh.visible = false;
    for (const s of this.localSignalPool) s.visible = false;

    activeJctBranchMilestone = milestone;
    activeJctBranchSeed = milestone
      ? milestone.id === 'ebina-minami-jct'
        ? 0.6
        : milestone.id === 'isehara-jct'
          ? 1.1
          : milestone.id === 'gotenba-jct'
            ? 1.7
            : milestone.id === 'shinshimizu-jct'
              ? 2.4
              : milestone.id === 'hamamatsu-inasa-jct'
                ? 3.1
                : 3.7
      : 0;

    if (milestone) {
      const pose = exitPose ?? sampleJctOverpassWorld(milestone.sPos, 1.0, 0);
      const safeFwdZ = Math.min(-0.3, pose.fwdZ);
      activeJctBranchAnchor = {
        x: pose.x,
        y: pose.y,
        z: pose.z,
        fwdX: pose.fwdX,
        fwdY: pose.fwdY,
        fwdZ: safeFwdZ,
        s0: -pose.z,
        dx0: -pose.fwdX / safeFwdZ,
        dy0: -pose.fwdY / safeFwdZ,
      };
      this.gantries.forEach((g, idx) => {
        g.group.visible = true;
        g.sPos = activeJctBranchAnchor!.s0 + 320 + idx * EXPRESSWAY.GANTRY_INTERVAL_M;
        g.lastBucket = -1;
        g.lastMilestoneId = '';
      });
    } else {
      activeJctBranchAnchor = null;
      this.gantries.forEach((g, idx) => {
        g.group.visible = true;
        g.sPos = 260 + idx * EXPRESSWAY.GANTRY_INTERVAL_M;
        g.lastBucket = -1;
        g.lastMilestoneId = '';
      });
    }

    for (const jctKey of ['jct-3way', 'jct-4way'] as const) {
      const jctPool = this.facilityPools.get(jctKey);
      if (jctPool) {
        for (const grp of jctPool) {
          if (grp.userData.preBranchExtension) {
            (grp.userData.preBranchExtension as THREE.Group).visible = !milestone;
          }
        }
      }
    }

    this.lastBaseSeg = Number.NaN;
  }

  public setIcLocalBranch(
    milestone: RouteMilestone | null,
    exitPose?: { x: number; y: number; z: number; fwdX: number; fwdY: number; fwdZ: number },
  ): void {
    activeJctBranchMilestone = null;
    activeJctBranchAnchor = null;
    activeIcLocalMilestone = milestone;

    if (milestone && exitPose) {
      const safeFwdZ = Math.min(-0.3, exitPose.fwdZ);
      activeIcLocalAnchor = {
        x: exitPose.x,
        y: exitPose.y,
        z: exitPose.z,
        fwdX: exitPose.fwdX,
        fwdY: exitPose.fwdY,
        fwdZ: safeFwdZ,
        s0: -exitPose.z,
        dx0: -exitPose.fwdX / safeFwdZ,
        dy0: -exitPose.fwdY / safeFwdZ,
      };
      this.roadMaterial.map = this.textures.localRoadAlbedo;
      this.roadMaterial.needsUpdate = true;
      this.oncomingMesh.visible = false;
      this.medianMesh.visible = false;
      this.glarePaddleMesh.visible = false;
      this.localPoleMesh.visible = true;
      this.localBuildingMesh.visible = true;
      for (const g of this.gantries) g.group.visible = false;
      for (const lamp of this.lamps) lamp.group.visible = false;
    } else {
      activeIcLocalAnchor = null;
      this.roadMaterial.map = this.textures.roadAlbedo;
      this.roadMaterial.needsUpdate = true;
      this.oncomingMesh.visible = true;
      this.medianMesh.visible = true;
      this.glarePaddleMesh.visible = true;
      this.localPoleMesh.visible = false;
      this.localBuildingMesh.visible = false;
      for (const s of this.localSignalPool) s.visible = false;
      this.gantries.forEach((g, idx) => {
        g.group.visible = true;
        g.sPos = 260 + idx * EXPRESSWAY.GANTRY_INTERVAL_M;
        g.lastBucket = -1;
        g.lastMilestoneId = '';
      });
    }

    for (const jctKey of ['jct-3way', 'jct-4way'] as const) {
      const jctPool = this.facilityPools.get(jctKey);
      if (jctPool) {
        for (const grp of jctPool) {
          if (grp.userData.preBranchExtension) {
            (grp.userData.preBranchExtension as THREE.Group).visible = true;
          }
        }
      }
    }

    this.lastBaseSeg = Number.NaN;
  }

  public update(
    playerS: number,
    playerLaneOffset: number,
    playerSpeedMs: number,
    dt: number,
    fx: GraphicsSettings,
    weatherParams: {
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
    },
    ledMessages: string[],
    extraFx?: {
      carYaw?: number;
      carPitch?: number;
      crosswindNorm?: number;
      lightningFlash?: number;
    },
  ): void {
    this.elapsedTime += dt;
    const baseSeg = Math.floor(playerS / EXPRESSWAY.SEGMENT_LENGTH);

    if (baseSeg !== this.lastBaseSeg) {
      this.lastBaseSeg = baseSeg;
      this.rebuildWorldRibbons(baseSeg);
    }

    // Dynamically update gantry directional green signs as player approaches each JCT / NEOPASA / IC (or 5km JCT branch terminus)!
    if (!activeIcLocalMilestone) {
      for (let i = 0; i < this.gantries.length; i++) {
        const g = this.gantries[i];
        if (g.sPos > playerS - 10) {
          if (activeJctBranchMilestone) {
            const remainingM = Math.max(0, getJctBranchEndS() - g.sPos);
            const bucket = Math.max(0, Math.round(remainingM / 50));
            if (g.lastMilestoneId !== activeJctBranchMilestone.id || g.lastBucket !== bucket) {
              g.lastMilestoneId = activeJctBranchMilestone.id;
              g.lastBucket = bucket;
              updateGantrySignForJctBranch(
                this.textures.gantryCanvases[i % this.textures.gantryCanvases.length],
                this.textures.gantrySigns[i % this.textures.gantrySigns.length],
                activeJctBranchMilestone,
                remainingM,
              );
            }
          } else {
            const nextM = getNextMilestoneAhead(g.sPos);
            const bucket = Math.max(0, Math.round(nextM.distM / 50));
            if (g.lastMilestoneId !== nextM.milestone.id || g.lastBucket !== bucket) {
              g.lastMilestoneId = nextM.milestone.id;
              g.lastBucket = bucket;
              updateGantrySignForMilestone(
                this.textures.gantryCanvases[i % this.textures.gantryCanvases.length],
                this.textures.gantrySigns[i % this.textures.gantrySigns.length],
                nextM.milestone,
                nextM.distM,
              );
            }
          }
        }
      }
    }

    const useSkyTerrain = fx.skyAndTerrainDetail;
    const useRoadPuddles = fx.roadPuddles && !this.isSoftwareGl;
    const useParticles = fx.particlesAndWind && !this.isSoftwareGl;
    const useDynamicLights = fx.headlightSpots && !this.isSoftwareGl;
    this.particlesEnabled = useParticles;
    this.dynamicLightsEnabled = useDynamicLights;

    // Update sky dome shader uniforms
    const curX = roadCenterX(playerS);
    const curY = roadElevationY(playerS);
    const lightningFlash = extraFx?.lightningFlash ?? 0;
    const crosswindNorm = extraFx?.crosswindNorm ?? 0;
    const poseYaw = extraFx?.carYaw ?? -Math.atan2(roadCenterDX(playerS), 1);
    const posePitch = extraFx?.carPitch ?? Math.atan(roadElevationDY(playerS));

    this.skyMesh.position.set(curX, curY, -playerS);
    this.skyMat.uniforms.uZenithColor.value
      .copy(weatherParams.skyZenith)
      .multiplyScalar(1 - weatherParams.tunnelBlend * 0.85);
    this.skyMat.uniforms.uHorizonColor.value
      .copy(weatherParams.skyHorizon)
      .multiplyScalar(1 - weatherParams.tunnelBlend * 0.85);
    if (lightningFlash > 0.01) {
      this.skyMat.uniforms.uZenithColor.value.lerp(new THREE.Color(0xdbeafe), Math.min(0.85, lightningFlash * 0.72));
      this.skyMat.uniforms.uHorizonColor.value.lerp(new THREE.Color(0xeff6ff), Math.min(0.9, lightningFlash * 0.8));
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
    this.skyMat.uniforms.uTime.value = this.elapsedTime;

    this.groundFloorMesh.position.set(curX, -26, -playerS);
    this.mountainRingMesh.position.set(curX, -8, -playerS);

    this.roadShaderUniforms.uUltraRoadTime.value = this.elapsedTime;
    this.roadShaderUniforms.uUltraRoadRain.value = weatherParams.rainAmount;
    this.roadShaderUniforms.uUltraRoadFx.value = useRoadPuddles ? 1.0 : 0.0;
    this.terrainShaderUniforms.uUltraTerrainFx.value = useSkyTerrain && !this.isSoftwareGl ? 1.0 : 0.0;

    if (useRoadPuddles) {
      this.roadMaterial.clearcoat = Math.max(0.03, Math.min(0.96, weatherParams.rainAmount * 0.96));
      this.roadMaterial.clearcoatRoughness = THREE.MathUtils.lerp(0.28, 0.07, weatherParams.rainAmount);
      this.roadMaterial.roughness = THREE.MathUtils.lerp(weatherParams.asphaltRoughness, 0.16, weatherParams.rainAmount * 0.68);
      this.roadMaterial.envMapIntensity = THREE.MathUtils.lerp(weatherParams.asphaltEnvIntensity, 1.32, weatherParams.rainAmount);
      this.guardrailMat.envMapIntensity = 0.65 + weatherParams.rainAmount * 0.48;
    } else {
      this.roadMaterial.clearcoat = this.isSoftwareGl ? 0 : 0.02;
      this.roadMaterial.roughness = weatherParams.asphaltRoughness;
      this.roadMaterial.envMapIntensity = weatherParams.asphaltEnvIntensity;
      this.guardrailMat.envMapIntensity = 0.35;
    }

    // Dynamic nighttime / rain / tunnel brilliance for Cat's Eyes & roadside Delineators
    const reflectorGlow = Math.max(
      weatherParams.lampIntensity,
      weatherParams.tunnelBlend,
      weatherParams.rainAmount * 0.65,
    );
    this.catsEyeMat.emissiveIntensity = 0.45 + reflectorGlow * (fx.bloom ? 1.95 : 0.95);
    this.delMat.emissiveIntensity = 0.35 + reflectorGlow * (fx.bloom ? 1.55 : 0.8);

    for (const lamp of this.lamps) {
      lamp.bulbMat.emissiveIntensity = weatherParams.lampIntensity * (fx.bloom ? 4.2 : 3.0);
    }

    this.ledMessageTimer += dt;
    if (this.ledMessageTimer > 6.5 && ledMessages.length > 0) {
      this.ledMessageTimer = 0;
      this.ledMessageIdx = (this.ledMessageIdx + 1) % ledMessages.length;
      updateLedBoardCanvas(this.textures.ledCanvas, this.textures.ledTexture, ledMessages[this.ledMessageIdx]);
    }

    const horizonS = playerS + 980;
    // Anchor Mt. Fuji firmly below the -26m valley floor (bottom edge = 82 - 145 = -63m) so it never floats
    this.fujiMesh.position.set(
      curX - 95,
      82,
      -horizonS,
    );
    this.fujiMaterial.opacity = weatherParams.fujiOpacity;
    this.fujiMesh.visible = weatherParams.fujiOpacity > 0.02;

    if (weatherParams.rainAmount > 0.02 && !isTunnelAt(playerS)) {
      this.rainLines.visible = true;
      const torrential = Math.max(0, weatherParams.rainAmount - 0.85);
      this.rainMat.opacity = Math.min(
        useParticles ? 0.84 : 0.68,
        weatherParams.rainAmount * (useParticles ? 0.64 : 0.52) + torrential * 0.22,
      );
      this.rainLines.position.set(roadCenterX(playerS) + playerLaneOffset, getSurfaceElevationAt(playerS, playerLaneOffset), -playerS);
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

    // Dynamic Tunnel Overhead PointLights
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

    // Rolling Expressway Streetlamp PointLights (Night/Sunset/Rain)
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

    // Aerodynamic Head-On Wind Streaks (strictly aligned with vehicle/road yaw & pitch so streaks stream straight from ahead!)
    const speedKmh = Math.abs(playerSpeedMs) * 3.6;
    const crosswindAbs = inTunnel ? 0 : Math.abs(crosswindNorm);
    if (useParticles && (speedKmh > 145 || crosswindAbs > 0.15) && dt > 0) {
      const windAlpha = THREE.MathUtils.clamp((speedKmh - 145) / 145, 0, 1);
      this.windLines.visible = true;
      this.windMat.opacity = Math.max(windAlpha * 0.3, crosswindAbs * 0.26);
      this.windLines.position.set(
        roadCenterX(playerS) + playerLaneOffset,
        getSurfaceElevationAt(playerS, playerLaneOffset),
        -playerS,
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

    // Rear Tire Rain Spray Wake Particles (oriented along vehicle heading)
    if (useParticles && weatherParams.rainAmount > 0.22 && !inTunnel && playerSpeedMs > 12) {
      this.sprayPoints.visible = true;
      this.sprayMat.size = 0.42 + Math.max(0, weatherParams.rainAmount - 1.0) * 0.16;
      this.sprayMat.opacity = Math.min(0.56, weatherParams.rainAmount * Math.min(1, playerSpeedMs / 55) * 0.48);
      const carX = roadCenterX(playerS) + playerLaneOffset;
      const carY = getSurfaceElevationAt(playerS, playerLaneOffset);
      const carZ = -playerS;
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

    // GPU-Only Volumetric Tire Wake Mist (active in Rain or >210km/h aero mist)
    const mistActive =
      useParticles &&
      !inTunnel &&
      playerSpeedMs > 14 &&
      (weatherParams.rainAmount > 0.12 || speedKmh > 210);
    if (mistActive) {
      this.gpuMistPoints.visible = true;
      this.gpuMistPoints.position.set(
        roadCenterX(playerS) + playerLaneOffset,
        getSurfaceElevationAt(playerS, playerLaneOffset),
        -playerS,
      );
      this.gpuMistPoints.rotation.y = -Math.atan2(roadCenterDX(playerS), 1);
      this.gpuMistMat.uniforms.uTime.value = this.elapsedTime;
      this.gpuMistMat.uniforms.uSpeedMs.value = playerSpeedMs;
      this.gpuMistMat.uniforms.uRainAmount.value = weatherParams.rainAmount;
      const rainOpacity = weatherParams.rainAmount * Math.min(1, playerSpeedMs / 50) * 0.34;
      const aeroOpacity = THREE.MathUtils.clamp((speedKmh - 210) / 90, 0, 1) * 0.085;
      this.gpuMistMat.uniforms.uOpacity.value = Math.max(rainOpacity, aeroOpacity);
      this.gpuMistMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2.5);
      this.gpuMistMat.uniforms.uMistColor.value.copy(weatherParams.skyHorizon).lerp(new THREE.Color(0xeef6ff), 0.55);
    } else {
      this.gpuMistPoints.visible = false;
    }

    // Collision Sparks, Debris Shards, Impact Smoke & Transient Impact Flash Stepping (Zero-GC)
    if (this.impactLight) {
      if (this.impactLightEnergy > 0.05 && dt > 0) {
        this.impactLightEnergy = Math.max(0, this.impactLightEnergy - dt * 155);
      }
      this.impactLight.intensity = useDynamicLights ? this.impactLightEnergy : 0;
    }

    if (this.activeSparkCount > 0 && dt > 0) {
      let aliveSparks = 0;
      const sPosAttr = this.sparkLines.geometry.attributes.position as THREE.BufferAttribute;
      const sColAttr = this.sparkLines.geometry.attributes.color as THREE.BufferAttribute;
      const tailLag = 0.028;

      for (let i = 0; i < this.sparkCount; i++) {
        const life = this.sparkLife[i];
        if (life <= 0) {
          const base = i * 6;
          this.sparkPositions[base] = 0;
          this.sparkPositions[base + 1] = -500;
          this.sparkPositions[base + 2] = 0;
          this.sparkPositions[base + 3] = 0;
          this.sparkPositions[base + 4] = -500;
          this.sparkPositions[base + 5] = 0;
          continue;
        }
        const nextLife = life - dt;
        this.sparkLife[i] = nextLife;
        if (nextLife <= 0) continue;
        aliveSparks++;

        this.sparkVelY[i] -= 19.5 * dt;
        this.sparkVelX[i] *= 1 - 1.2 * dt;
        this.sparkVelZ[i] *= 1 - 0.85 * dt;

        this.sparkHeadX[i] += this.sparkVelX[i] * dt;
        this.sparkHeadY[i] += this.sparkVelY[i] * dt;
        this.sparkHeadZ[i] += this.sparkVelZ[i] * dt;

        const floorY = roadElevationY(-this.sparkHeadZ[i]) + 0.04;
        if (this.sparkHeadY[i] < floorY && this.sparkVelY[i] < 0) {
          this.sparkHeadY[i] = floorY;
          this.sparkVelY[i] = -this.sparkVelY[i] * 0.42;
          this.sparkVelX[i] *= 0.82;
          this.sparkVelZ[i] *= 0.85;
        }

        const norm = nextLife / Math.max(0.01, this.sparkMaxLife[i]);
        const hx = this.sparkHeadX[i];
        const hy = this.sparkHeadY[i];
        const hz = this.sparkHeadZ[i];
        const base = i * 6;
        this.sparkPositions[base] = hx;
        this.sparkPositions[base + 1] = hy;
        this.sparkPositions[base + 2] = hz;
        this.sparkPositions[base + 3] = hx - this.sparkVelX[i] * tailLag;
        this.sparkPositions[base + 4] = hy - this.sparkVelY[i] * tailLag;
        this.sparkPositions[base + 5] = hz - this.sparkVelZ[i] * tailLag;

        const bright = Math.min(1, norm * 1.4);
        this.sparkColors[base] = 1.0 * bright;
        this.sparkColors[base + 1] = 0.88 * bright;
        this.sparkColors[base + 2] = 0.55 * bright;
        this.sparkColors[base + 3] = 1.0 * norm;
        this.sparkColors[base + 4] = 0.36 * norm;
        this.sparkColors[base + 5] = 0.04 * norm;
      }

      if (aliveSparks === 0) {
        this.activeSparkCount = 0;
        this.sparkLines.visible = false;
      } else {
        this.sparkLines.visible = true;
        sPosAttr.needsUpdate = true;
        sColAttr.needsUpdate = true;
      }
    }

    if (this.activeDebrisCount > 0 && dt > 0) {
      let aliveDebris = 0;
      const dPosAttr = this.debrisPoints.geometry.attributes.position as THREE.BufferAttribute;
      const dColAttr = this.debrisPoints.geometry.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < this.debrisCount; i++) {
        if (this.debrisLife[i] <= 0) {
          this.debrisPositions[i * 3 + 1] = -500;
          continue;
        }
        this.debrisLife[i] -= dt;
        if (this.debrisLife[i] <= 0) {
          this.debrisPositions[i * 3 + 1] = -500;
          continue;
        }
        aliveDebris++;
        this.debrisVelY[i] -= 18.0 * dt;
        this.debrisPositions[i * 3] += this.debrisVelX[i] * dt;
        this.debrisPositions[i * 3 + 1] += this.debrisVelY[i] * dt;
        this.debrisPositions[i * 3 + 2] += this.debrisVelZ[i] * dt;

        const floorY = roadElevationY(-this.debrisPositions[i * 3 + 2]) + 0.05;
        if (this.debrisPositions[i * 3 + 1] < floorY && this.debrisVelY[i] < 0) {
          this.debrisPositions[i * 3 + 1] = floorY;
          this.debrisVelY[i] = -this.debrisVelY[i] * 0.36;
          this.debrisVelX[i] *= 0.72;
          this.debrisVelZ[i] *= 0.75;
        }
      }
      if (aliveDebris === 0) {
        this.activeDebrisCount = 0;
        this.debrisPoints.visible = false;
      } else {
        this.debrisPoints.visible = true;
        dPosAttr.needsUpdate = true;
        dColAttr.needsUpdate = true;
      }
    }

    if (this.activeSmokeCount > 0 && dt > 0) {
      let aliveSmoke = 0;
      const mPosAttr = this.smokePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.smokeCount; i++) {
        if (this.smokeLife[i] <= 0) {
          this.smokePositions[i * 3 + 1] = -500;
          continue;
        }
        this.smokeLife[i] -= dt;
        if (this.smokeLife[i] <= 0) {
          this.smokePositions[i * 3 + 1] = -500;
          continue;
        }
        aliveSmoke++;
        this.smokeVelX[i] *= 1 - 1.6 * dt;
        this.smokeVelZ[i] *= 1 - 1.6 * dt;
        this.smokePositions[i * 3] += this.smokeVelX[i] * dt;
        this.smokePositions[i * 3 + 1] += this.smokeVelY[i] * dt;
        this.smokePositions[i * 3 + 2] += this.smokeVelZ[i] * dt;
      }
      if (aliveSmoke === 0) {
        this.activeSmokeCount = 0;
        this.smokePoints.visible = false;
      } else {
        this.smokePoints.visible = true;
        mPosAttr.needsUpdate = true;
      }
    }
  }

  private rebuildWorldRibbons(baseSeg: number): void {
    const startSeg = baseSeg - EXPRESSWAY.VISIBLE_SEGMENTS_BEHIND;
    const minS = startSeg * EXPRESSWAY.SEGMENT_LENGTH;
    const maxS = (startSeg + TOTAL_SEGMENTS) * EXPRESSWAY.SEGMENT_LENGTH;

    const roadPos = this.roadGeo.attributes.position as THREE.BufferAttribute;
    const roadNorm = this.roadGeo.attributes.normal as THREE.BufferAttribute;
    const roadUv = this.roadGeo.attributes.uv as THREE.BufferAttribute;

    const oncPos = this.oncomingRoadGeo.attributes.position as THREE.BufferAttribute;
    const oncNorm = this.oncomingRoadGeo.attributes.normal as THREE.BufferAttribute;
    const oncUv = this.oncomingRoadGeo.attributes.uv as THREE.BufferAttribute;

    const rampPos = this.rampRoadGeo.attributes.position as THREE.BufferAttribute;
    const rampNorm = this.rampRoadGeo.attributes.normal as THREE.BufferAttribute;
    const rampUv = this.rampRoadGeo.attributes.uv as THREE.BufferAttribute;

    const plazaPos = this.plazaOverlayGeo.attributes.position as THREE.BufferAttribute;
    const plazaNorm = this.plazaOverlayGeo.attributes.normal as THREE.BufferAttribute;
    const plazaUv = this.plazaOverlayGeo.attributes.uv as THREE.BufferAttribute;

    const guidePos = this.rampGuideGeo.attributes.position as THREE.BufferAttribute;
    const guideNorm = this.rampGuideGeo.attributes.normal as THREE.BufferAttribute;
    const guideUv = this.rampGuideGeo.attributes.uv as THREE.BufferAttribute;

    const gorePos = this.goreGeo.attributes.position as THREE.BufferAttribute;
    const goreNorm = this.goreGeo.attributes.normal as THREE.BufferAttribute;
    const goreUv = this.goreGeo.attributes.uv as THREE.BufferAttribute;

    const islandPos = this.islandGeo.attributes.position as THREE.BufferAttribute;
    const islandNorm = this.islandGeo.attributes.normal as THREE.BufferAttribute;
    const islandUv = this.islandGeo.attributes.uv as THREE.BufferAttribute;

    const grIslandPos = this.islandGuardrailGeo.attributes.position as THREE.BufferAttribute;
    const grIslandNorm = this.islandGuardrailGeo.attributes.normal as THREE.BufferAttribute;
    const grIslandUv = this.islandGuardrailGeo.attributes.uv as THREE.BufferAttribute;

    const medPos = this.medianGeo.attributes.position as THREE.BufferAttribute;
    const medNorm = this.medianGeo.attributes.normal as THREE.BufferAttribute;
    const medUv = this.medianGeo.attributes.uv as THREE.BufferAttribute;

    const grLPos = this.guardrailLeftGeo.attributes.position as THREE.BufferAttribute;
    const grLNorm = this.guardrailLeftGeo.attributes.normal as THREE.BufferAttribute;
    const grLUv = this.guardrailLeftGeo.attributes.uv as THREE.BufferAttribute;

    const grRPos = this.guardrailRightGeo.attributes.position as THREE.BufferAttribute;
    const grRNorm = this.guardrailRightGeo.attributes.normal as THREE.BufferAttribute;
    const grRUv = this.guardrailRightGeo.attributes.uv as THREE.BufferAttribute;

    const terLPos = this.terrainLeftGeo.attributes.position as THREE.BufferAttribute;
    const terLNorm = this.terrainLeftGeo.attributes.normal as THREE.BufferAttribute;
    const terLUv = this.terrainLeftGeo.attributes.uv as THREE.BufferAttribute;

    const terRPos = this.terrainRightGeo.attributes.position as THREE.BufferAttribute;
    const terRNorm = this.terrainRightGeo.attributes.normal as THREE.BufferAttribute;
    const terRUv = this.terrainRightGeo.attributes.uv as THREE.BufferAttribute;

    let tunnelPoolIdx = 0;
    let treeIdx = 0;
    let broadleafIdx = 0;
    let catsIdx = 0;
    let paddleIdx = 0;
    let delIdx = 0;
    let emergIdx = 0;
    let sbIdx = 0;
    let pierIdx = 0;
    let pylonIdx = 0;

    for (const t of this.tunnelPool) t.visible = false;

    // Place bespoke SA, PA, IC, and JCT landmark complexes & gore nose assemblies along visible range
    let divGoreIdx = 0;
    let mrgGoreIdx = 0;
    const facilityPoolIdx = new Map<FacilityStyleId, number>();
    for (const pool of this.facilityPools.values()) {
      for (const grp of pool) grp.visible = false;
    }
    for (const dg of this.divergeGorePool) dg.visible = false;
    for (const mg of this.mergeGorePool) mg.visible = false;

    const placeGore = (pool: THREE.Group[], idx: number, gs: number, goreOffsetX: number): number => {
      if (idx >= pool.length || gs < minS - 60 || gs > maxS + 60) return idx;
      const dx = roadCenterDX(gs);
      const lenXZ = Math.hypot(dx, 1);
      const rX = 1 / lenXZ;
      const rZ = dx / lenXZ;
      const gYaw = -Math.atan2(dx, 1);
      const gPitch = Math.atan(roadElevationDY(gs));
      const grp = pool[idx++];
      grp.visible = true;
      grp.position.set(roadCenterX(gs) + rX * goreOffsetX, roadElevationY(gs), -gs + rZ * goreOffsetX);
      grp.rotation.set(gPitch, gYaw, 0);
      return idx;
    };

    let localPoleIdx = 0;
    let localBldgIdx = 0;
    for (const sig of this.localSignalPool) sig.visible = false;

    if (activeIcLocalMilestone && activeIcLocalAnchor) {
      this.jctEndGate.visible = false;
      const localS0 = activeIcLocalAnchor.s0;
      const sigDistances = [330, 670, IC_LOCAL_LENGTH_M];
      sigDistances.forEach((uDist, idx) => {
        const sig = this.localSignalPool[idx];
        const ss = localS0 + uDist;
        if (sig && ss >= minS - 40 && ss <= maxS + 40) {
          sig.visible = true;
          sig.position.set(roadCenterX(ss), roadElevationY(ss), -ss);
          sig.rotation.set(Math.atan(roadElevationDY(ss)), -Math.atan2(roadCenterDX(ss), 1), 0);
        }
      });

      // Keep the IC toll/underpass complex visible seamlessly behind the player as they pull onto local street
      const ms = activeIcLocalMilestone.sPos;
      if (ms >= minS - 500 && ms <= maxS + 300) {
        const icPool = this.facilityPools.get('ic-exit');
        const icGrp = icPool && icPool.length > 0 ? icPool[0] : null;
        if (icGrp) {
          facilityPoolIdx.set('ic-exit', 1);
          icGrp.visible = true;
          icGrp.position.set(mainRoadCenterX(ms), mainRoadElevationY(ms), -ms);
          icGrp.rotation.set(
            Math.atan(mainRoadElevationDY(ms)),
            -Math.atan2(mainRoadCenterDX(ms), 1),
            0,
          );
        }
      }
    } else if (activeJctBranchMilestone) {
      const branchEndS = getJctBranchEndS();
      if (branchEndS >= minS - 80 && branchEndS <= maxS + 80) {
        this.jctEndGate.visible = true;
        this.jctEndGate.position.set(
          roadCenterX(branchEndS),
          roadElevationY(branchEndS),
          -branchEndS,
        );
        this.jctEndGate.rotation.set(
          Math.atan(roadElevationDY(branchEndS)),
          -Math.atan2(roadCenterDX(branchEndS), 1),
          0,
        );
      } else {
        this.jctEndGate.visible = false;
      }

      // Keep the multi-level JCT complex visible seamlessly behind the player as they drive onto the continuing branch!
      const ms = activeJctBranchMilestone.sPos;
      if (ms >= minS - 1200 && ms <= maxS + 460) {
        const jctKey = activeJctBranchMilestone.styleId;
        const pool = this.facilityPools.get(jctKey);
        const facilityGrp = pool && pool.length > 0 ? pool[0] : null;
        if (facilityGrp) {
          facilityPoolIdx.set(jctKey, 1);
          facilityGrp.visible = true;
          facilityGrp.position.set(mainRoadCenterX(ms), mainRoadElevationY(ms), -ms);
          facilityGrp.rotation.set(
            Math.atan(mainRoadElevationDY(ms)),
            -Math.atan2(mainRoadCenterDX(ms), 1),
            0,
          );
          if (facilityGrp.userData.preBranchExtension) {
            (facilityGrp.userData.preBranchExtension as THREE.Group).visible = false;
          }
        }
      }
    } else {
      if (ROUTE_TOTAL_LENGTH_M >= minS - 80 && ROUTE_TOTAL_LENGTH_M <= maxS + 80) {
        this.jctEndGate.visible = true;
        this.jctEndGate.position.set(
          roadCenterX(ROUTE_TOTAL_LENGTH_M),
          roadElevationY(ROUTE_TOTAL_LENGTH_M),
          -ROUTE_TOTAL_LENGTH_M,
        );
        this.jctEndGate.rotation.set(
          Math.atan(roadElevationDY(ROUTE_TOTAL_LENGTH_M)),
          -Math.atan2(roadCenterDX(ROUTE_TOTAL_LENGTH_M), 1),
          0,
        );
      } else {
        this.jctEndGate.visible = false;
      }

      for (const m of SHIN_TOMEI_ROUTE) {
        const ms = m.sPos;
        if (ms < minS - 460 || ms > maxS + 980) continue;

        const mx = roadCenterX(ms);
        const my = roadElevationY(ms);
        const mYaw = -Math.atan2(roadCenterDX(ms), 1);
        const mPitch = Math.atan(roadElevationDY(ms));

        const pool = this.facilityPools.get(m.styleId);
        const usedIdx = facilityPoolIdx.get(m.styleId) ?? 0;
        const facilityGrp = pool && usedIdx < pool.length ? pool[usedIdx] : null;
        if (facilityGrp) {
          facilityPoolIdx.set(m.styleId, usedIdx + 1);
          facilityGrp.visible = true;
          if (facilityGrp.userData.preBranchExtension) {
            (facilityGrp.userData.preBranchExtension as THREE.Group).visible = true;
          }
          if (m.type === 'sa' || m.type === 'pa') {
            const lift = m.type === 'sa' ? 2.2 : 1.2;
            facilityGrp.position.set(mx, my + lift, -ms);
            facilityGrp.rotation.set(0, mYaw, 0);
          } else {
            facilityGrp.position.set(mx, my, -ms);
            facilityGrp.rotation.set(mPitch, mYaw, 0);
          }
        }

        const divergeDs = m.type === 'sa' || m.type === 'ic' ? -165 : m.type === 'pa' ? -135 : -150;
        const goreWidthX = m.type === 'sa' || m.type === 'ic' ? -9.625 : -9.475;
        divGoreIdx = placeGore(this.divergeGorePool, divGoreIdx, ms + divergeDs, goreWidthX);

        if (m.type === 'sa') {
          mrgGoreIdx = placeGore(this.mergeGorePool, mrgGoreIdx, ms + 195, -9.55);
        } else if (m.type === 'pa') {
          mrgGoreIdx = placeGore(this.mergeGorePool, mrgGoreIdx, ms + 155, -9.45);
        }
      }
    }

    const EDGE = EXPRESSWAY.ROAD_LEFT_EDGE; // -8.375
    const branchS0 = activeJctBranchMilestone && activeJctBranchAnchor
      ? activeJctBranchAnchor.s0
      : activeIcLocalMilestone && activeIcLocalAnchor
        ? activeIcLocalAnchor.s0
        : -Infinity;
    const inLocalRoad = Boolean(activeIcLocalMilestone && activeIcLocalAnchor);

    for (let r = 0; r < ROW_COUNT; r++) {
      const segIndex = startSeg + r;
      const s = segIndex * EXPRESSWAY.SEGMENT_LENGTH;
      // When in JCT branch or IC local road mode, clamp rows behind s0 so nothing overlaps behind the exit mouth!
      const roadS =
        (activeJctBranchMilestone || activeIcLocalMilestone) && branchS0 > -Infinity
          ? Math.max(branchS0 - (inLocalRoad ? 25 : 0), s)
          : s;
      const cx = roadCenterX(roadS);
      const cy = roadElevationY(roadS);
      const z = -roadS;

      const dx = roadCenterDX(roadS);
      const lenXZ = Math.hypot(dx, 1);
      const rightX = 1 / lenXZ;
      const rightZ = dx / lenXZ;

      const vCoord = (roadS / EXPRESSWAY.SEGMENT_LENGTH) * 0.25;
      const prof = getFacilityProfileAt(roadS);

      // Main & Oncoming Carriageways (or 2-lane + sidewalks local road carriage)
      const rIdx = r * 2;
      const roadLeftX = inLocalRoad ? -7.75 : EDGE;
      const roadRightX = inLocalRoad ? 7.25 : EXPRESSWAY.ROAD_RIGHT_EDGE;
      roadPos.setXYZ(rIdx, cx + rightX * roadLeftX, cy, z + rightZ * roadLeftX);
      roadPos.setXYZ(rIdx + 1, cx + rightX * roadRightX, cy, z + rightZ * roadRightX);
      roadNorm.setXYZ(rIdx, 0, 1, 0);
      roadNorm.setXYZ(rIdx + 1, 0, 1, 0);
      roadUv.setXY(rIdx, 0, vCoord);
      roadUv.setXY(rIdx + 1, 1, vCoord);

      oncPos.setXYZ(rIdx, cx + rightX * 8.575, cy, z + rightZ * 8.575);
      oncPos.setXYZ(rIdx + 1, cx + rightX * 24.075, cy, z + rightZ * 24.075);
      oncNorm.setXYZ(rIdx, 0, 1, 0);
      oncNorm.setXYZ(rIdx + 1, 0, 1, 0);
      oncUv.setXY(rIdx, 1, -vCoord);
      oncUv.setXY(rIdx + 1, 0, -vCoord);

      const rampY = prof.hasRamp ? prof.facilityY : cy;

      // Dynamic Curved Ramp / Decel / Accel Asphalt Ribbon (smoothly covers solid shoulder line during guide zones)
      if (prof.hasRamp) {
        const rampOuterX = prof.outerX;
        const rampInnerX = prof.innerX;
        rampPos.setXYZ(rIdx, cx + rightX * rampOuterX, rampY + 0.015, z + rightZ * rampOuterX);
        rampPos.setXYZ(rIdx + 1, cx + rightX * rampInnerX, rampY + 0.015, z + rightZ * rampInnerX);
      } else {
        rampPos.setXYZ(rIdx, cx + rightX * EDGE, cy + 0.015, z + rightZ * EDGE);
        rampPos.setXYZ(rIdx + 1, cx + rightX * EDGE, cy + 0.015, z + rightZ * EDGE);
      }
      rampNorm.setXYZ(rIdx, 0, 1, 0);
      rampNorm.setXYZ(rIdx + 1, 0, 1, 0);
      rampUv.setXY(rIdx, 0, vCoord * 0.5);
      rampUv.setXY(rIdx + 1, 1, vCoord * 0.5);

      // SA / PA Parking Bay Markings Overlay (level on SA terrace)
      const plazaHalfSpan = prof.milestone?.type === 'pa' ? 50 : 70;
      if (prof.isPlaza && Math.abs(prof.ds) <= plazaHalfSpan) {
        plazaPos.setXYZ(rIdx, cx + rightX * prof.outerX, rampY + 0.024, z + rightZ * prof.outerX);
        plazaPos.setXYZ(rIdx + 1, cx + rightX * prof.innerX, rampY + 0.024, z + rightZ * prof.innerX);
      } else {
        const midX = prof.hasRamp ? (prof.outerX + prof.innerX) * 0.5 : EDGE;
        plazaPos.setXYZ(rIdx, cx + rightX * midX, rampY + 0.024, z + rightZ * midX);
        plazaPos.setXYZ(rIdx + 1, cx + rightX * midX, rampY + 0.024, z + rightZ * midX);
      }
      plazaNorm.setXYZ(rIdx, 0, 1, 0);
      plazaNorm.setXYZ(rIdx + 1, 0, 1, 0);
      plazaUv.setXY(rIdx, 0, vCoord * 0.16);
      plazaUv.setXY(rIdx + 1, 1, vCoord * 0.16);

      // Diverge / Merge Lane Dashed Guide Line & Pavement Arrows
      if (prof.hasGuide) {
        const gLeft = Math.min(-7.8, prof.outerX + 0.35);
        const gRight = -5.52;
        guidePos.setXYZ(rIdx, cx + rightX * gLeft, cy + 0.03, z + rightZ * gLeft);
        guidePos.setXYZ(rIdx + 1, cx + rightX * gRight, cy + 0.03, z + rightZ * gRight);
      } else {
        guidePos.setXYZ(rIdx, cx + rightX * -5.625, cy + 0.03, z + rightZ * -5.625);
        guidePos.setXYZ(rIdx + 1, cx + rightX * -5.625, cy + 0.03, z + rightZ * -5.625);
      }
      guideNorm.setXYZ(rIdx, 0, 1, 0);
      guideNorm.setXYZ(rIdx + 1, 0, 1, 0);
      guideUv.setXY(rIdx, 0, vCoord * 0.6);
      guideUv.setXY(rIdx + 1, 1, vCoord * 0.6);

      // Gore Chevron Zebra Wedge (導流帯ゼブラゾーン)
      if (prof.goreRightX > prof.goreLeftX + 0.05) {
        gorePos.setXYZ(rIdx, cx + rightX * prof.goreLeftX, cy + 0.034, z + rightZ * prof.goreLeftX);
        gorePos.setXYZ(rIdx + 1, cx + rightX * prof.goreRightX, cy + 0.034, z + rightZ * prof.goreRightX);
      } else {
        gorePos.setXYZ(rIdx, cx + rightX * EDGE, cy + 0.034, z + rightZ * EDGE);
        gorePos.setXYZ(rIdx + 1, cx + rightX * EDGE, cy + 0.034, z + rightZ * EDGE);
      }
      goreNorm.setXYZ(rIdx, 0, 1, 0);
      goreNorm.setXYZ(rIdx + 1, 0, 1, 0);
      goreUv.setXY(rIdx, 0, vCoord * 0.7);
      goreUv.setXY(rIdx + 1, 1, vCoord * 0.7);

      // Grassy Landscaped Embankment separating mainline & SA/PA/IC/JCT ramp
      const mIdx = r * 4;
      if (prof.hasIsland) {
        const curbIn = Math.min(0.28, (prof.islandRightX - prof.islandLeftX) * 0.14);
        islandPos.setXYZ(mIdx, cx + rightX * prof.islandLeftX, rampY, z + rightZ * prof.islandLeftX);
        islandPos.setXYZ(
          mIdx + 1,
          cx + rightX * (prof.islandLeftX + curbIn),
          rampY + 0.24,
          z + rightZ * (prof.islandLeftX + curbIn),
        );
        islandPos.setXYZ(
          mIdx + 2,
          cx + rightX * (prof.islandRightX - curbIn),
          cy + 0.28,
          z + rightZ * (prof.islandRightX - curbIn),
        );
        islandPos.setXYZ(mIdx + 3, cx + rightX * prof.islandRightX, cy, z + rightZ * prof.islandRightX);
      } else {
        islandPos.setXYZ(mIdx, cx + rightX * EDGE, cy, z + rightZ * EDGE);
        islandPos.setXYZ(mIdx + 1, cx + rightX * EDGE, cy, z + rightZ * EDGE);
        islandPos.setXYZ(mIdx + 2, cx + rightX * EDGE, cy, z + rightZ * EDGE);
        islandPos.setXYZ(mIdx + 3, cx + rightX * EDGE, cy, z + rightZ * EDGE);
      }
      islandNorm.setXYZ(mIdx, -0.5, 0.85, 0);
      islandNorm.setXYZ(mIdx + 1, 0, 1, 0);
      islandNorm.setXYZ(mIdx + 2, 0, 1, 0);
      islandNorm.setXYZ(mIdx + 3, 0.5, 0.85, 0);
      islandUv.setXY(mIdx, 0, vCoord * 0.5);
      islandUv.setXY(mIdx + 1, 0.1, vCoord * 0.5);
      islandUv.setXY(mIdx + 2, 0.9, vCoord * 0.5);
      islandUv.setXY(mIdx + 3, 1, vCoord * 0.5);

      // Divider Island Guardrail along mainline left shoulder
      const igX = EDGE - 0.22;
      if (prof.hasIsland) {
        grIslandPos.setXYZ(rIdx, cx + rightX * igX, cy + 0.25, z + rightZ * igX);
        grIslandPos.setXYZ(rIdx + 1, cx + rightX * igX, cy + 0.9, z + rightZ * igX);
      } else {
        grIslandPos.setXYZ(rIdx, cx + rightX * igX, cy + 0.25, z + rightZ * igX);
        grIslandPos.setXYZ(rIdx + 1, cx + rightX * igX, cy + 0.25, z + rightZ * igX);
      }
      grIslandNorm.setXYZ(rIdx, 1, 0, 0);
      grIslandNorm.setXYZ(rIdx + 1, 1, 0, 0);
      grIslandUv.setXY(rIdx, vCoord, 0);
      grIslandUv.setXY(rIdx + 1, vCoord, 1);

      // Concrete Median
      medPos.setXYZ(mIdx, cx + rightX * 7.125, cy, z + rightZ * 7.125);
      medPos.setXYZ(mIdx + 1, cx + rightX * 7.375, cy + 1.05, z + rightZ * 7.375);
      medPos.setXYZ(mIdx + 2, cx + rightX * 8.325, cy + 1.05, z + rightZ * 8.325);
      medPos.setXYZ(mIdx + 3, cx + rightX * 8.575, cy, z + rightZ * 8.575);
      medNorm.setXYZ(mIdx, -1, 0.3, 0);
      medNorm.setXYZ(mIdx + 1, -0.4, 1, 0);
      medNorm.setXYZ(mIdx + 2, 0.4, 1, 0);
      medNorm.setXYZ(mIdx + 3, 1, 0.3, 0);
      medUv.setXY(mIdx, vCoord, 0);
      medUv.setXY(mIdx + 1, vCoord, 0.8);
      medUv.setXY(mIdx + 2, vCoord, 0.8);
      medUv.setXY(mIdx + 3, vCoord, 0);

      // Left & Right Guardrails (or low suburban sidewalk guardpipes during IC 1km local road)
      const grLeftX = inLocalRoad ? -5.65 : prof.hasRamp ? prof.outerX - 0.28 : -8.55;
      const grBot = inLocalRoad ? 0.15 : prof.isPlaza ? 0.1 : 0.25;
      const grTop = inLocalRoad ? 0.72 : prof.rampCollapsed ? grBot : prof.isPlaza ? 0.44 : 0.92;
      grLPos.setXYZ(rIdx, cx + rightX * grLeftX, rampY + grBot, z + rightZ * grLeftX);
      grLPos.setXYZ(rIdx + 1, cx + rightX * grLeftX, rampY + grTop, z + rightZ * grLeftX);
      grLNorm.setXYZ(rIdx, 1, 0, 0);
      grLNorm.setXYZ(rIdx + 1, 1, 0, 0);
      grLUv.setXY(rIdx, vCoord, 0);
      grLUv.setXY(rIdx + 1, vCoord, 1);

      const grRightX = inLocalRoad ? 5.15 : 24.25;
      grRPos.setXYZ(rIdx, cx + rightX * grRightX, cy + grBot, z + rightZ * grRightX);
      grRPos.setXYZ(rIdx + 1, cx + rightX * grRightX, cy + (inLocalRoad ? 0.72 : 0.92), z + rightZ * grRightX);
      grRNorm.setXYZ(rIdx, -1, 0, 0);
      grRNorm.setXYZ(rIdx + 1, -1, 0, 0);
      grRUv.setXY(rIdx, vCoord, 0);
      grRUv.setXY(rIdx + 1, vCoord, 1);

      // Shizuoka Tea-Field Hillsides & Grounded Outer Mountain Skirts (shared cross-profile math guarantees 100% flush tree/pylon contact!)
      const terS =
        (activeJctBranchMilestone || activeIcLocalMilestone) && branchS0 > -Infinity
          ? Math.max(branchS0 - (inLocalRoad ? 35 : 260), s)
          : s;
      const tz = -terS;
      const tVCoord = (terS / EXPRESSWAY.SEGMENT_LENGTH) * 0.25;
      const tp = computeTerrainCrossProfile(terS, branchS0);
      const tIdx = r * 5;

      for (let col = 0; col < 5; col++) {
        terLPos.setXYZ(
          tIdx + col,
          tp.tcx + tp.tRightX * tp.lx[col],
          tp.ly[col],
          tz + tp.tRightZ * tp.lx[col],
        );
        terRPos.setXYZ(
          tIdx + col,
          tp.tcx + tp.tRightX * tp.rx[col],
          tp.ry[col],
          tz + tp.tRightZ * tp.rx[col],
        );
      }
      terLNorm.setXYZ(tIdx, 0, 1, 0);
      terLNorm.setXYZ(tIdx + 1, 0.35, 0.92, 0);
      terLNorm.setXYZ(tIdx + 2, 0.3, 0.95, 0);
      terLNorm.setXYZ(tIdx + 3, 0.2, 0.97, 0);
      terLNorm.setXYZ(tIdx + 4, 0.15, 0.98, 0);
      terLUv.setXY(tIdx, 0, tVCoord * 0.3);
      terLUv.setXY(tIdx + 1, 0.25, tVCoord * 0.3);
      terLUv.setXY(tIdx + 2, 0.5, tVCoord * 0.3);
      terLUv.setXY(tIdx + 3, 0.75, tVCoord * 0.3);
      terLUv.setXY(tIdx + 4, 1, tVCoord * 0.3);

      terRNorm.setXYZ(tIdx, 0, 1, 0);
      terRNorm.setXYZ(tIdx + 1, -0.35, 0.92, 0);
      terRNorm.setXYZ(tIdx + 2, -0.3, 0.95, 0);
      terRNorm.setXYZ(tIdx + 3, -0.2, 0.97, 0);
      terRNorm.setXYZ(tIdx + 4, -0.15, 0.98, 0);
      terRUv.setXY(tIdx, 0, tVCoord * 0.3);
      terRUv.setXY(tIdx + 1, 0.25, tVCoord * 0.3);
      terRUv.setXY(tIdx + 2, 0.5, tVCoord * 0.3);
      terRUv.setXY(tIdx + 3, 0.75, tVCoord * 0.3);
      terRUv.setXY(tIdx + 4, 1, tVCoord * 0.3);

      // Segment-level props (5m ribbon step -> 10m/20m/40m props aligned via segIndex modulo)
      if (r < TOTAL_SEGMENTS) {
        const midS = s + EXPRESSWAY.SEGMENT_LENGTH * 0.5;
        const propActive = !inLocalRoad && (!activeJctBranchMilestone || midS >= branchS0 + 1.5);
        const midX = roadCenterX(midS);
        const midY = roadElevationY(midS);
        const yaw = -Math.atan2(roadCenterDX(midS), 1);
        const inTunnel = propActive && isTunnelAt(midS);
        const midProf = getFacilityProfileAt(midS);
        const midInRamp = midProf.hasRamp && midProf.outerX < -9.2;
        const jctNearProp = !activeJctBranchMilestone && !inLocalRoad ? getMilestoneNear(midS, 420, 'jct') : null;
        const jctRightTreeBlock = !activeJctBranchMilestone && !inLocalRoad ? getMilestoneNear(midS, 940, 'jct') : null;

        // Cat's eyes (every 10m = even segIndex, hidden on local road)
        if (propActive && segIndex % 2 === 0) {
          for (const divX of [-1.875, 1.875]) {
            if (catsIdx < this.catsEyeMesh.count) {
              this._dummy.position.set(cx + rightX * divX, cy + 0.02, z + rightZ * divX);
              this._dummy.rotation.set(0, yaw, 0);
              this._dummy.scale.set(1, 1, 1);
              this._dummy.updateMatrix();
              this.catsEyeMesh.setMatrixAt(catsIdx++, this._dummy.matrix);
            }
          }
        } else if (!propActive && segIndex % 2 === 0) {
          for (let k = 0; k < 2; k++) {
            if (catsIdx < this.catsEyeMesh.count) {
              this._dummy.position.set(0, -900, 0);
              this._dummy.scale.set(0.001, 0.001, 0.001);
              this._dummy.updateMatrix();
              this.catsEyeMesh.setMatrixAt(catsIdx++, this._dummy.matrix);
            }
          }
        }

        // Reflective shoulder delineator posts (every 10m)
        if (propActive && segIndex % 2 === 0) {
          if (!prof.isPlaza && delIdx < this.delineatorMesh.count) {
            const delLeftX = prof.hasRamp ? prof.outerX - 0.18 : -8.5;
            this._dummy.position.set(cx + rightX * delLeftX, rampY, z + rightZ * delLeftX);
            this._dummy.rotation.set(0, yaw, 0);
            this._dummy.scale.set(1, 1, 1);
            this._dummy.updateMatrix();
            this.delineatorMesh.setMatrixAt(delIdx++, this._dummy.matrix);
          }
          if (delIdx < this.delineatorMesh.count) {
            this._dummy.position.set(cx + rightX * 24.2, cy, z + rightZ * 24.2);
            this._dummy.rotation.set(0, yaw, 0);
            this._dummy.scale.set(1, 1, 1);
            this._dummy.updateMatrix();
            this.delineatorMesh.setMatrixAt(delIdx++, this._dummy.matrix);
          }
        }

        // Median anti-glare paddles (every 2.5m)
        for (let p = 0; p < 2; p++) {
          if (paddleIdx < this.glarePaddleMesh.count) {
            const ps = s + p * 2.5;
            if (!inLocalRoad && (!activeJctBranchMilestone || ps >= branchS0 + 2.0)) {
              this._dummy.position.set(roadCenterX(ps) + EXPRESSWAY.MEDIAN_X, roadElevationY(ps) + 1.35, -ps);
              this._dummy.rotation.set(0, -Math.atan2(roadCenterDX(ps), 1), 0);
              this._dummy.scale.set(1, 1, 1);
            } else {
              this._dummy.position.set(0, -900, 0);
              this._dummy.scale.set(0.001, 0.001, 0.001);
            }
            this._dummy.updateMatrix();
            this.glarePaddleMesh.setMatrixAt(paddleIdx++, this._dummy.matrix);
          }
        }

        // 20m-aligned props (Sound Barriers & Tunnel Arches)
        if (propActive && segIndex % 4 === 0) {
          const midS20 = s + 10;
          const midX20 = roadCenterX(midS20);
          const midY20 = roadElevationY(midS20);
          const yaw20 = -Math.atan2(roadCenterDX(midS20), 1);
          const pitch20 = Math.atan(roadElevationDY(midS20));

          if (isSoundBarrierAt(midS20) && sbIdx + 2 <= this.soundBarrierMesh.count) {
            this._dummy.position.set(midX20 - 8.75, midY20, -midS20);
            this._dummy.rotation.set(pitch20, yaw20, 0);
            this._dummy.scale.set(1, 1, 1);
            this._dummy.updateMatrix();
            this.soundBarrierMesh.setMatrixAt(sbIdx++, this._dummy.matrix);

            this._dummy.position.set(midX20 + 24.45, midY20, -midS20);
            this._dummy.updateMatrix();
            this.soundBarrierMesh.setMatrixAt(sbIdx++, this._dummy.matrix);
          }

          if (isTunnelAt(midS20) && tunnelPoolIdx < this.tunnelPool.length) {
            const tGroup = this.tunnelPool[tunnelPoolIdx++];
            tGroup.visible = true;
            tGroup.position.set(midX20, midY20, -midS20);
            tGroup.rotation.set(pitch20, yaw20, 0);
            const prevInTunnel = isTunnelAt(midS20 - 20);
            const portal = tGroup.userData.portal as THREE.Group;
            portal.visible = !prevInTunnel;
          }
        }

        // Local road utility poles (every 30m) & Japanese suburban houses/shops (every 25m)
        if (inLocalRoad && midS >= branchS0 + 18) {
          if (segIndex % 6 === 0 && localPoleIdx + 2 <= this.localPoleMesh.count) {
            this._dummy.position.set(cx + rightX * -7.35, cy, z + rightZ * -7.35);
            this._dummy.rotation.set(0, yaw, 0);
            this._dummy.scale.set(1, 1, 1);
            this._dummy.updateMatrix();
            this.localPoleMesh.setMatrixAt(localPoleIdx++, this._dummy.matrix);

            this._dummy.position.set(cx + rightX * 6.85, cy, z + rightZ * 6.85);
            this._dummy.rotation.set(0, yaw + Math.PI, 0);
            this._dummy.updateMatrix();
            this.localPoleMesh.setMatrixAt(localPoleIdx++, this._dummy.matrix);
          }
          if (segIndex % 5 === 0 && localBldgIdx + 2 <= this.localBuildingMesh.count) {
            const hashB = Math.abs(Math.sin(segIndex * 7.13) * 43758.5);
            const sScale = 0.8 + (hashB % 0.45);
            const lSideOff = -14.2 - (hashB % 2.5);
            const rSideOff = 13.7 + ((hashB * 3.1) % 2.5);
            this._dummy.position.set(midX + tp.tRightX * lSideOff, midY - 0.15, -midS + tp.tRightZ * lSideOff);
            this._dummy.rotation.set(0, yaw, 0);
            this._dummy.scale.set(0.95, sScale, 0.95);
            this._dummy.updateMatrix();
            this.localBuildingMesh.setMatrixAt(localBldgIdx++, this._dummy.matrix);

            this._dummy.position.set(midX + tp.tRightX * rSideOff, midY - 0.15, -midS + tp.tRightZ * rSideOff);
            this._dummy.rotation.set(0, yaw + Math.PI, 0);
            this._dummy.scale.set(0.95, 0.85 + ((hashB * 2.1) % 0.45), 0.95);
            this._dummy.updateMatrix();
            this.localBuildingMesh.setMatrixAt(localBldgIdx++, this._dummy.matrix);
          }
        }

        // Viaduct bridge piers (every 40m)
        if (propActive && midY > 1.2 && !midInRamp && segIndex % 8 === 0 && pierIdx < this.viaductPierMesh.count) {
          this._dummy.position.set(midX + 7.85, midY - 0.5, -midS);
          this._dummy.rotation.set(0, yaw, 0);
          this._dummy.scale.set(1, 1, 1);
          this._dummy.updateMatrix();
          this.viaductPierMesh.setMatrixAt(pierIdx++, this._dummy.matrix);
        }

        // Emergency Telephones (every 160m)
        if (propActive && !inTunnel && !midInRamp && segIndex % 32 === 0 && emergIdx < this.emergencyBoxMesh.count) {
          this._dummy.position.set(midX - 8.3, midY, -midS);
          this._dummy.rotation.set(0, yaw, 0);
          this._dummy.scale.set(1, 1, 1);
          this._dummy.updateMatrix();
          this.emergencyBoxMesh.setMatrixAt(emergIdx++, this._dummy.matrix);
        }

        // Transmission Pylon Towers (every 80m, anchored via exact terrain height profile!)
        const branchTreeOrPylonClear = activeJctBranchMilestone ? midS - branchS0 < 300 : false;
        const icNearPylon = !activeJctBranchMilestone && !inLocalRoad ? getMilestoneNear(midS, 360, 'ic') : null;
        if (
          propActive &&
          !inTunnel &&
          tp.viaductWL < 0.15 &&
          tp.viaductWR < 0.15 &&
          !midProf.milestone &&
          !icNearPylon &&
          !jctNearProp &&
          !branchTreeOrPylonClear &&
          segIndex % 16 === 0 &&
          pylonIdx < this.pylonMesh.count
        ) {
          const pylonProfile = computeTerrainCrossProfile(midS, branchS0);
          const side = segIndex % 32 === 0 ? -1 : 1;
          const pylonOffX = side < 0 ? -74 : 84;
          const groundHit = sampleProfileYAndSlope(
            side < 0 ? pylonProfile.lx : pylonProfile.rx,
            side < 0 ? pylonProfile.ly : pylonProfile.ry,
            pylonOffX,
            side < 0,
          );
          if (groundHit.y >= pylonProfile.tcy - 8) {
            this._dummy.position.set(
              pylonProfile.tcx + pylonProfile.tRightX * pylonOffX,
              groundHit.y - 0.35,
              -midS + pylonProfile.tRightZ * pylonOffX,
            );
            this._dummy.rotation.set(0, (segIndex * 0.4) % Math.PI, 0);
            this._dummy.scale.set(1, 1, 1);
            this._dummy.updateMatrix();
            this.pylonMesh.setMatrixAt(pylonIdx++, this._dummy.matrix);
          }
        }

        // Multi-species Roadside Cedar & Broadleaf Forest (100% grounded via exact terrain cross-profile height!)
        if (!inTunnel && segIndex % 4 === 0) {
          const hash = Math.abs(Math.sin(segIndex * 12.9898) * 43758.5453);
          const frac1 = hash - Math.floor(hash);
          const frac2 = (hash * 3.7) % 1;
          const frac3 = (hash * 7.13) % 1;

          const skipLeftTrees =
            (!inLocalRoad && (midInRamp || Boolean(midProf.milestone))) ||
            Boolean(jctNearProp) ||
            branchTreeOrPylonClear ||
            (inLocalRoad && midS < branchS0 + 25);
          const skipRightTrees =
            branchTreeOrPylonClear ||
            Boolean(jctNearProp) ||
            (jctRightTreeBlock !== null && jctRightTreeBlock.ds > -280 && jctRightTreeBlock.ds < 940) ||
            (inLocalRoad && midS < branchS0 + 25);

          if (!skipLeftTrees) {
            for (let k = 0; k < 3; k++) {
              const treeS = midS - (k - 1) * 6.8;
              const treeProf = computeTerrainCrossProfile(treeS, branchS0);
              const off = (inLocalRoad ? -23.5 : -17.5) - frac1 * 18 - k * 12.0;
              if (treeProf.surugaW > 0.25 || off > Math.min(treeProf.lx[0] - 4.0, -15.0)) continue;
              const hit = sampleProfileYAndSlope(treeProf.lx, treeProf.ly, off, true);
              if (hit.y < treeProf.tcy - 8.5 || Math.abs(hit.slope) > 0.95) continue;

              const scale = 0.84 + ((frac2 + k * 0.27) % 0.62);
              const leanX = (frac3 - 0.5) * 0.05;
              const leanZ = (frac1 - 0.5) * 0.05;
              this._dummy.position.set(
                treeProf.tcx + treeProf.tRightX * off,
                hit.y - 0.14,
                -treeS + treeProf.tRightZ * off,
              );
              this._dummy.rotation.set(leanX, (frac1 + k * 0.67) * Math.PI, leanZ);
              this._dummy.scale.set(scale * (0.95 + (k % 2) * 0.1), scale, scale * (0.95 + (k % 2) * 0.1));
              this._dummy.updateMatrix();
              if (k === 1 && segIndex % 8 === 0 && broadleafIdx < this.broadleafTrunkMesh.count) {
                this.broadleafTrunkMesh.setMatrixAt(broadleafIdx, this._dummy.matrix);
                this.broadleafCrownMesh.setMatrixAt(broadleafIdx, this._dummy.matrix);
                broadleafIdx++;
              } else if (treeIdx < this.treeTrunkMesh.count) {
                this.treeTrunkMesh.setMatrixAt(treeIdx, this._dummy.matrix);
                this.treeLowerCrownMesh.setMatrixAt(treeIdx, this._dummy.matrix);
                this.treeMidCrownMesh.setMatrixAt(treeIdx, this._dummy.matrix);
                this.treeUpperCrownMesh.setMatrixAt(treeIdx, this._dummy.matrix);
                treeIdx++;
              }
            }
          }

          if (!skipRightTrees) {
            for (let k = 0; k < 3; k++) {
              const treeS = midS - (k - 1) * 7.2;
              const treeProf = computeTerrainCrossProfile(treeS, branchS0);
              const off = (inLocalRoad ? 22.5 : 31.0) + frac2 * 18 + k * 12.0;
              if (off < treeProf.rx[0] + 4.0) continue;
              const hit = sampleProfileYAndSlope(treeProf.rx, treeProf.ry, off, false);
              if (hit.y < treeProf.tcy - 8.5 || Math.abs(hit.slope) > 0.95) continue;

              const scale = 0.84 + ((frac1 + k * 0.29) % 0.62);
              const leanX = (frac2 - 0.5) * 0.05;
              const leanZ = (frac3 - 0.5) * 0.05;
              this._dummy.position.set(
                treeProf.tcx + treeProf.tRightX * off,
                hit.y - 0.14,
                -treeS + treeProf.tRightZ * off,
              );
              this._dummy.rotation.set(leanX, (frac2 + k * 0.71) * Math.PI, leanZ);
              this._dummy.scale.set(scale, scale * (0.96 + (k % 2) * 0.12), scale);
              this._dummy.updateMatrix();
              if (k === 0 && segIndex % 8 === 4 && broadleafIdx < this.broadleafTrunkMesh.count) {
                this.broadleafTrunkMesh.setMatrixAt(broadleafIdx, this._dummy.matrix);
                this.broadleafCrownMesh.setMatrixAt(broadleafIdx, this._dummy.matrix);
                broadleafIdx++;
              } else if (treeIdx < this.treeTrunkMesh.count) {
                this.treeTrunkMesh.setMatrixAt(treeIdx, this._dummy.matrix);
                this.treeLowerCrownMesh.setMatrixAt(treeIdx, this._dummy.matrix);
                this.treeMidCrownMesh.setMatrixAt(treeIdx, this._dummy.matrix);
                this.treeUpperCrownMesh.setMatrixAt(treeIdx, this._dummy.matrix);
                treeIdx++;
              }
            }
          }
        }
      }
    }

    const hideUnused = (mesh: THREE.InstancedMesh, fromIdx: number) => {
      this._dummy.position.set(0, -900, 0);
      this._dummy.scale.set(0.001, 0.001, 0.001);
      this._dummy.updateMatrix();
      for (let i = fromIdx; i < mesh.count; i++) {
        mesh.setMatrixAt(i, this._dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    hideUnused(this.treeTrunkMesh, treeIdx);
    hideUnused(this.treeLowerCrownMesh, treeIdx);
    hideUnused(this.treeMidCrownMesh, treeIdx);
    hideUnused(this.treeUpperCrownMesh, treeIdx);
    hideUnused(this.broadleafTrunkMesh, broadleafIdx);
    hideUnused(this.broadleafCrownMesh, broadleafIdx);

    hideUnused(this.delineatorMesh, delIdx);
    hideUnused(this.soundBarrierMesh, sbIdx);
    hideUnused(this.viaductPierMesh, pierIdx);
    hideUnused(this.emergencyBoxMesh, emergIdx);
    hideUnused(this.pylonMesh, pylonIdx);
    hideUnused(this.localPoleMesh, localPoleIdx);
    hideUnused(this.localBuildingMesh, localBldgIdx);
    hideUnused(this.catsEyeMesh, catsIdx);
    hideUnused(this.glarePaddleMesh, paddleIdx);

    roadPos.needsUpdate = true;
    roadNorm.needsUpdate = true;
    roadUv.needsUpdate = true;

    oncPos.needsUpdate = true;
    oncNorm.needsUpdate = true;
    oncUv.needsUpdate = true;

    rampPos.needsUpdate = true;
    rampNorm.needsUpdate = true;
    rampUv.needsUpdate = true;

    plazaPos.needsUpdate = true;
    plazaNorm.needsUpdate = true;
    plazaUv.needsUpdate = true;

    guidePos.needsUpdate = true;
    guideNorm.needsUpdate = true;
    guideUv.needsUpdate = true;

    gorePos.needsUpdate = true;
    goreNorm.needsUpdate = true;
    goreUv.needsUpdate = true;

    islandPos.needsUpdate = true;
    islandNorm.needsUpdate = true;
    islandUv.needsUpdate = true;

    grIslandPos.needsUpdate = true;
    grIslandNorm.needsUpdate = true;
    grIslandUv.needsUpdate = true;

    medPos.needsUpdate = true;
    medNorm.needsUpdate = true;
    medUv.needsUpdate = true;

    grLPos.needsUpdate = true;
    grLNorm.needsUpdate = true;
    grLUv.setUsage(THREE.DynamicDrawUsage);
    grLUv.needsUpdate = true;

    grRPos.needsUpdate = true;
    grRNorm.needsUpdate = true;
    grRUv.needsUpdate = true;

    terLPos.needsUpdate = true;
    terLNorm.needsUpdate = true;
    terLUv.needsUpdate = true;

    terRPos.needsUpdate = true;
    terRNorm.needsUpdate = true;
    terRUv.needsUpdate = true;

    this.catsEyeMesh.instanceMatrix.needsUpdate = true;
    this.glarePaddleMesh.instanceMatrix.needsUpdate = true;

    // Streetlamps at 40m intervals (8 * 5m segments, hidden in tunnels & local roads)
    const firstLampSeg = Math.ceil(startSeg / 8) * 8;
    for (let i = 0; i < this.lamps.length; i++) {
      const lampS = (firstLampSeg + i * 8) * EXPRESSWAY.SEGMENT_LENGTH;
      const lamp = this.lamps[i];
      if (inLocalRoad || (activeJctBranchMilestone && lampS < branchS0 + 18) || isTunnelAt(lampS)) {
        lamp.group.visible = false;
      } else {
        lamp.group.visible = true;
        const lx = roadCenterX(lampS) + EXPRESSWAY.MEDIAN_X;
        const ly = roadElevationY(lampS) + 0.5;
        const yaw = -Math.atan2(roadCenterDX(lampS), 1);
        lamp.group.position.set(lx, ly, -lampS);
        lamp.group.rotation.set(0, yaw + Math.PI, 0);
      }
    }

    if (!inLocalRoad) {
      const playerS = baseSeg * EXPRESSWAY.SEGMENT_LENGTH;
      for (const g of this.gantries) {
        if (g.sPos < minS - 40) {
          g.sPos += this.gantries.length * EXPRESSWAY.GANTRY_INTERVAL_M;
          if (g.sPos < playerS + 160) g.sPos = playerS + 260;
        }
        let gs = g.sPos;
        if (isTunnelAt(gs) || getMilestoneNear(gs, 160, 'jct')) {
          gs += 220;
          g.sPos = gs;
        }
        g.group.visible = true;
        g.group.position.set(roadCenterX(gs), roadElevationY(gs), -gs);
        g.group.rotation.set(0, -Math.atan2(roadCenterDX(gs), 1), 0);
      }
    }
  }

  public dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.roadGeo.dispose();
    this.oncomingRoadGeo.dispose();
    this.rampRoadGeo.dispose();
    this.plazaOverlayGeo.dispose();
    this.rampGuideGeo.dispose();
    this.goreGeo.dispose();
    this.islandGeo.dispose();
    this.islandGuardrailGeo.dispose();
    this.medianGeo.dispose();
    this.terrainLeftGeo.dispose();
    this.terrainRightGeo.dispose();
    this.guardrailLeftGeo.dispose();
    this.guardrailRightGeo.dispose();
    this.roadMaterial.dispose();
    this.terrainMaterial.dispose();
    this.groundFloorMesh.geometry.dispose();
    this.groundFloorMat.dispose();
    this.mountainRingMesh.geometry.dispose();
    this.mountainRingMat.dispose();
    this.fujiMaterial.dispose();
    this.rainMat.dispose();
    this.rainLines.geometry.dispose();
    this.sprayMat.dispose();
    this.sprayPoints.geometry.dispose();
    this.windMat.dispose();
    this.windLines.geometry.dispose();
    this.gpuMistMat.dispose();
    this.gpuMistPoints.geometry.dispose();
    this.sparkMat.dispose();
    this.sparkLines.geometry.dispose();
    this.debrisMat.dispose();
    this.debrisPoints.geometry.dispose();
    this.smokeMat.dispose();
    this.smokePoints.geometry.dispose();
    this.treeTrunkMesh.geometry.dispose();
    (this.treeTrunkMesh.material as THREE.Material).dispose();
    this.treeLowerCrownMesh.geometry.dispose();
    this.treeMidCrownMesh.geometry.dispose();
    this.treeUpperCrownMesh.geometry.dispose();
    (this.treeLowerCrownMesh.material as THREE.Material).dispose();
    this.broadleafTrunkMesh.geometry.dispose();
    this.broadleafCrownMesh.geometry.dispose();
    this.localPoleMesh.geometry.dispose();
    (this.localPoleMesh.material as THREE.Material).dispose();
    this.localBuildingMesh.geometry.dispose();
    (this.localBuildingMesh.material as THREE.Material).dispose();
    for (const sig of this.localSignalPool) {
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
}
