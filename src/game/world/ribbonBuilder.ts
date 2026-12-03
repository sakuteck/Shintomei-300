import * as THREE from 'three';
import {
  EXPRESSWAY,
  FacilityStyleId,
  IC_LOCAL_LENGTH_M,
  ROUTE_TOTAL_LENGTH_M,
  SHIN_TOMEI_ROUTE,
} from '../constants';
import {
  getActiveIcLocal,
  getActiveIcLocalAnchor,
  getActiveJctBranch,
  getActiveJctBranchAnchor,
  getFacilityProfileAt,
  getJctBranchEndS,
  getMilestoneNear,
  getUrbanDensityAt,
  isSoundBarrierAt,
  isTunnelAt,
  mainRoadCenterDX,
  mainRoadCenterX,
  mainRoadElevationDY,
  mainRoadElevationY,
  roadCenterDX,
  roadCenterX,
  roadElevationDY,
  roadElevationY,
} from './routeGeometry';
import { WorldSceneryAssets } from './sceneryBuilders';
import {
  ROW_COUNT,
  TOTAL_SEGMENTS,
  computeTerrainCrossProfile,
  sampleProfileYAndSlope,
} from './terrainProfile';

const _dummy = new THREE.Object3D();
const _facilityPoolIdx = new Map<FacilityStyleId, number>();

export function rebuildWorldRibbons(assets: WorldSceneryAssets, baseSeg: number): void {
  const startSeg = baseSeg - EXPRESSWAY.VISIBLE_SEGMENTS_BEHIND;
  const minS = startSeg * EXPRESSWAY.SEGMENT_LENGTH;
  const maxS = (startSeg + TOTAL_SEGMENTS) * EXPRESSWAY.SEGMENT_LENGTH;

  const roadPos = assets.roadGeo.attributes.position as THREE.BufferAttribute;
  const roadNorm = assets.roadGeo.attributes.normal as THREE.BufferAttribute;
  const roadUv = assets.roadGeo.attributes.uv as THREE.BufferAttribute;

  const oncPos = assets.oncomingRoadGeo.attributes.position as THREE.BufferAttribute;
  const oncNorm = assets.oncomingRoadGeo.attributes.normal as THREE.BufferAttribute;
  const oncUv = assets.oncomingRoadGeo.attributes.uv as THREE.BufferAttribute;

  const rampPos = assets.rampRoadGeo.attributes.position as THREE.BufferAttribute;
  const rampNorm = assets.rampRoadGeo.attributes.normal as THREE.BufferAttribute;
  const rampUv = assets.rampRoadGeo.attributes.uv as THREE.BufferAttribute;

  const plazaPos = assets.plazaOverlayGeo.attributes.position as THREE.BufferAttribute;
  const plazaNorm = assets.plazaOverlayGeo.attributes.normal as THREE.BufferAttribute;
  const plazaUv = assets.plazaOverlayGeo.attributes.uv as THREE.BufferAttribute;

  const guidePos = assets.rampGuideGeo.attributes.position as THREE.BufferAttribute;
  const guideNorm = assets.rampGuideGeo.attributes.normal as THREE.BufferAttribute;
  const guideUv = assets.rampGuideGeo.attributes.uv as THREE.BufferAttribute;

  const gorePos = assets.goreGeo.attributes.position as THREE.BufferAttribute;
  const goreNorm = assets.goreGeo.attributes.normal as THREE.BufferAttribute;
  const goreUv = assets.goreGeo.attributes.uv as THREE.BufferAttribute;

  const islandPos = assets.islandGeo.attributes.position as THREE.BufferAttribute;
  const islandNorm = assets.islandGeo.attributes.normal as THREE.BufferAttribute;
  const islandUv = assets.islandGeo.attributes.uv as THREE.BufferAttribute;

  const grIslandPos = assets.islandGuardrailGeo.attributes.position as THREE.BufferAttribute;
  const grIslandNorm = assets.islandGuardrailGeo.attributes.normal as THREE.BufferAttribute;
  const grIslandUv = assets.islandGuardrailGeo.attributes.uv as THREE.BufferAttribute;

  const medPos = assets.medianGeo.attributes.position as THREE.BufferAttribute;
  const medNorm = assets.medianGeo.attributes.normal as THREE.BufferAttribute;
  const medUv = assets.medianGeo.attributes.uv as THREE.BufferAttribute;

  const grLPos = assets.guardrailLeftGeo.attributes.position as THREE.BufferAttribute;
  const grLNorm = assets.guardrailLeftGeo.attributes.normal as THREE.BufferAttribute;
  const grLUv = assets.guardrailLeftGeo.attributes.uv as THREE.BufferAttribute;

  const grRPos = assets.guardrailRightGeo.attributes.position as THREE.BufferAttribute;
  const grRNorm = assets.guardrailRightGeo.attributes.normal as THREE.BufferAttribute;
  const grRUv = assets.guardrailRightGeo.attributes.uv as THREE.BufferAttribute;

  const terLPos = assets.terrainLeftGeo.attributes.position as THREE.BufferAttribute;
  const terLNorm = assets.terrainLeftGeo.attributes.normal as THREE.BufferAttribute;
  const terLUv = assets.terrainLeftGeo.attributes.uv as THREE.BufferAttribute;

  const terRPos = assets.terrainRightGeo.attributes.position as THREE.BufferAttribute;
  const terRNorm = assets.terrainRightGeo.attributes.normal as THREE.BufferAttribute;
  const terRUv = assets.terrainRightGeo.attributes.uv as THREE.BufferAttribute;

  const terLCol = assets.terrainLeftGeo.attributes.color as THREE.BufferAttribute;
  const terRCol = assets.terrainRightGeo.attributes.color as THREE.BufferAttribute;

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
  let cityFacIdx = 0;
  let cityManIdx = 0;
  let cityTowIdx = 0;

  for (const t of assets.tunnelPool) t.visible = false;

  let divGoreIdx = 0;
  let mrgGoreIdx = 0;
  _facilityPoolIdx.clear();
  for (const pool of assets.facilityPools.values()) {
    for (const grp of pool) grp.visible = false;
  }
  for (const dg of assets.divergeGorePool) dg.visible = false;
  for (const mg of assets.mergeGorePool) mg.visible = false;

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
  const localHouseIdx: [number, number, number] = [0, 0, 0];
  for (const sig of assets.localSignalPool) sig.visible = false;

  const activeIcLocalMilestone = getActiveIcLocal();
  const activeIcLocalAnchor = getActiveIcLocalAnchor();
  const activeJctBranchMilestone = getActiveJctBranch();
  const activeJctBranchAnchor = getActiveJctBranchAnchor();

  if (activeIcLocalMilestone && activeIcLocalAnchor) {
    assets.jctEndGate.visible = false;
    const localS0 = activeIcLocalAnchor.s0;
    const sigDistances = [330, 670, IC_LOCAL_LENGTH_M];
    sigDistances.forEach((uDist, idx) => {
      const sig = assets.localSignalPool[idx];
      const ss = localS0 + uDist;
      if (sig && ss >= minS - 40 && ss <= maxS + 40) {
        sig.visible = true;
        sig.position.set(roadCenterX(ss), roadElevationY(ss), -ss);
        sig.rotation.set(Math.atan(roadElevationDY(ss)), -Math.atan2(roadCenterDX(ss), 1), 0);
      }
    });

    const ms = activeIcLocalMilestone.sPos;
    if (ms >= minS - 500 && ms <= maxS + 300) {
      const icPool = assets.facilityPools.get('ic-exit');
      const icGrp = icPool && icPool.length > 0 ? icPool[0] : null;
      if (icGrp) {
        _facilityPoolIdx.set('ic-exit', 1);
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
      assets.jctEndGate.visible = true;
      assets.jctEndGate.position.set(
        roadCenterX(branchEndS),
        roadElevationY(branchEndS),
        -branchEndS,
      );
      assets.jctEndGate.rotation.set(
        Math.atan(roadElevationDY(branchEndS)),
        -Math.atan2(roadCenterDX(branchEndS), 1),
        0,
      );
    } else {
      assets.jctEndGate.visible = false;
    }

    const ms = activeJctBranchMilestone.sPos;
    if (ms >= minS - 1200 && ms <= maxS + 460) {
      const jctKey = activeJctBranchMilestone.styleId;
      const pool = assets.facilityPools.get(jctKey);
      const facilityGrp = pool && pool.length > 0 ? pool[0] : null;
      if (facilityGrp) {
        _facilityPoolIdx.set(jctKey, 1);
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
      assets.jctEndGate.visible = true;
      assets.jctEndGate.position.set(
        roadCenterX(ROUTE_TOTAL_LENGTH_M),
        roadElevationY(ROUTE_TOTAL_LENGTH_M),
        -ROUTE_TOTAL_LENGTH_M,
      );
      assets.jctEndGate.rotation.set(
        Math.atan(roadElevationDY(ROUTE_TOTAL_LENGTH_M)),
        -Math.atan2(roadCenterDX(ROUTE_TOTAL_LENGTH_M), 1),
        0,
      );
    } else {
      assets.jctEndGate.visible = false;
    }

    for (const m of SHIN_TOMEI_ROUTE) {
      const ms = m.sPos;
      if (ms < minS - 660 || ms > maxS + 1350) continue;

      const mx = roadCenterX(ms);
      const my = roadElevationY(ms);
      const mYaw = -Math.atan2(roadCenterDX(ms), 1);
      const mPitch = Math.atan(roadElevationDY(ms));

      const pool = assets.facilityPools.get(m.styleId);
      const usedIdx = _facilityPoolIdx.get(m.styleId) ?? 0;
      const facilityGrp = pool && usedIdx < pool.length ? pool[usedIdx] : null;
      if (facilityGrp) {
        _facilityPoolIdx.set(m.styleId, usedIdx + 1);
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

      const divergeDs = m.type === 'sa' ? -170 : m.type === 'ic' ? -165 : m.type === 'pa' ? -140 : -155;
      const goreWidthX = m.type === 'sa' || m.type === 'ic' ? -9.625 : -9.475;
      divGoreIdx = placeGore(assets.divergeGorePool, divGoreIdx, ms + divergeDs, goreWidthX);

      if (m.type === 'sa') {
        mrgGoreIdx = placeGore(assets.mergeGorePool, mrgGoreIdx, ms + 235, -9.625);
      } else if (m.type === 'pa') {
        mrgGoreIdx = placeGore(assets.mergeGorePool, mrgGoreIdx, ms + 195, -9.475);
      }
    }
  }

  const EDGE = EXPRESSWAY.ROAD_LEFT_EDGE;
  const branchS0 =
    activeJctBranchMilestone && activeJctBranchAnchor
      ? activeJctBranchAnchor.s0
      : activeIcLocalMilestone && activeIcLocalAnchor
        ? activeIcLocalAnchor.s0
        : -Infinity;
  const inLocalRoad = Boolean(activeIcLocalMilestone && activeIcLocalAnchor);

  for (let r = 0; r < ROW_COUNT; r++) {
    const segIndex = startSeg + r;
    const s = segIndex * EXPRESSWAY.SEGMENT_LENGTH;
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

    if (prof.hasRamp && !prof.rampCollapsed) {
      rampPos.setXYZ(rIdx, cx + rightX * prof.outerX, rampY + 0.015, z + rightZ * prof.outerX);
      rampPos.setXYZ(rIdx + 1, cx + rightX * prof.innerX, rampY + 0.015, z + rightZ * prof.innerX);
    } else if (prof.rampCollapsed) {
      const midX = prof.milestone?.type === 'jct' ? -20.2 : prof.milestone?.type === 'ic' ? -65.0 : EDGE;
      rampPos.setXYZ(rIdx, cx + rightX * midX, rampY - 0.38, z + rightZ * midX);
      rampPos.setXYZ(rIdx + 1, cx + rightX * midX, rampY - 0.38, z + rightZ * midX);
    } else {
      rampPos.setXYZ(rIdx, cx + rightX * EDGE, cy + 0.015, z + rightZ * EDGE);
      rampPos.setXYZ(rIdx + 1, cx + rightX * EDGE, cy + 0.015, z + rightZ * EDGE);
    }
    rampNorm.setXYZ(rIdx, 0, 1, 0);
    rampNorm.setXYZ(rIdx + 1, 0, 1, 0);
    rampUv.setXY(rIdx, 0, vCoord * 0.5);
    rampUv.setXY(rIdx + 1, 1, vCoord * 0.5);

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

    if (prof.goreRightX > prof.goreLeftX + 0.05) {
      gorePos.setXYZ(rIdx, cx + rightX * prof.goreLeftX, cy + 0.034, z + rightZ * prof.goreLeftX);
      gorePos.setXYZ(rIdx + 1, cx + rightX * prof.goreRightX, cy + 0.034, z + rightZ * prof.goreRightX);
    } else {
      gorePos.setXYZ(rIdx, cx + rightX * EDGE, cy + 0.034, z + rightZ * EDGE);
      gorePos.setXYZ(rIdx + 1, cx + rightX * EDGE, cy + 0.034, z + rightZ * EDGE);
    }
    goreNorm.setXYZ(rIdx, 0, 1, 0);
    goreNorm.setXYZ(rIdx + 1, 0, 1, 0);
    const goreU0 = prof.isMergeLane ? 1 : 0;
    const goreU1 = prof.isMergeLane ? 0 : 1;
    goreUv.setXY(rIdx, goreU0, vCoord * 0.7);
    goreUv.setXY(rIdx + 1, goreU1, vCoord * 0.7);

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

    medPos.setXYZ(mIdx, cx + rightX * 7.125, cy - 0.08, z + rightZ * 7.125);
    medPos.setXYZ(mIdx + 1, cx + rightX * 7.39, cy + 1.2, z + rightZ * 7.39);
    medPos.setXYZ(mIdx + 2, cx + rightX * 8.31, cy + 1.2, z + rightZ * 8.31);
    medPos.setXYZ(mIdx + 3, cx + rightX * 8.575, cy - 0.08, z + rightZ * 8.575);
    medNorm.setXYZ(mIdx, -1, 0.3, 0);
    medNorm.setXYZ(mIdx + 1, -0.4, 1, 0);
    medNorm.setXYZ(mIdx + 2, 0.4, 1, 0);
    medNorm.setXYZ(mIdx + 3, 1, 0.3, 0);
    medUv.setXY(mIdx, vCoord, 0);
    medUv.setXY(mIdx + 1, vCoord, 0.8);
    medUv.setXY(mIdx + 2, vCoord, 0.8);
    medUv.setXY(mIdx + 3, vCoord, 0);

    const igHalfSpan = Math.min(0.22, Math.max(0.05, (prof.islandRightX - prof.islandLeftX) * 0.28));
    const igX = THREE.MathUtils.clamp(
      EDGE - 0.28,
      prof.islandLeftX + igHalfSpan + 0.04,
      EDGE - igHalfSpan - 0.02,
    );
    if (prof.hasIsland && prof.islandWallFactor > 0.01) {
      const igTopY = cy + THREE.MathUtils.lerp(0.24, 1.26, prof.islandWallFactor);
      const igTopHalf = igHalfSpan * 0.65;
      grIslandPos.setXYZ(mIdx, cx + rightX * (igX - igHalfSpan), cy + 0.05, z + rightZ * (igX - igHalfSpan));
      grIslandPos.setXYZ(mIdx + 1, cx + rightX * (igX - igTopHalf), igTopY, z + rightZ * (igX - igTopHalf));
      grIslandPos.setXYZ(mIdx + 2, cx + rightX * (igX + igTopHalf), igTopY, z + rightZ * (igX + igTopHalf));
      grIslandPos.setXYZ(mIdx + 3, cx + rightX * (igX + igHalfSpan), cy + 0.05, z + rightZ * (igX + igHalfSpan));
    } else {
      grIslandPos.setXYZ(mIdx, cx + rightX * igX, cy - 0.25, z + rightZ * igX);
      grIslandPos.setXYZ(mIdx + 1, cx + rightX * igX, cy - 0.25, z + rightZ * igX);
      grIslandPos.setXYZ(mIdx + 2, cx + rightX * igX, cy - 0.25, z + rightZ * igX);
      grIslandPos.setXYZ(mIdx + 3, cx + rightX * igX, cy - 0.25, z + rightZ * igX);
    }
    grIslandNorm.setXYZ(mIdx, -0.95, 0.3, 0);
    grIslandNorm.setXYZ(mIdx + 1, -0.3, 0.95, 0);
    grIslandNorm.setXYZ(mIdx + 2, 0.3, 0.95, 0);
    grIslandNorm.setXYZ(mIdx + 3, 0.95, 0.3, 0);
    grIslandUv.setXY(mIdx, vCoord, 0);
    grIslandUv.setXY(mIdx + 1, vCoord, 0.8);
    grIslandUv.setXY(mIdx + 2, vCoord, 0.8);
    grIslandUv.setXY(mIdx + 3, vCoord, 0);

    const grLeftX = inLocalRoad
      ? -5.68
      : prof.rampCollapsed
        ? prof.milestone?.type === 'jct'
          ? -24.55
          : prof.milestone?.type === 'ic'
            ? -73.1
            : -8.52
        : prof.hasRamp
          ? prof.outerX - 0.24
          : -8.52;
    const inTunRow = !inLocalRoad && isTunnelAt(roadS);
    const wallHL = inLocalRoad
      ? 0.28
      : prof.rampCollapsed
        ? -0.25
        : prof.isPlaza
          ? 0.45
          : inTunRow
            ? 1.18
            : rampY > 1.2 || cy > 1.2
              ? 1.54
              : 1.38;
    if (prof.rampCollapsed) {
      for (let k = 0; k < 4; k++) {
        grLPos.setXYZ(mIdx + k, cx + rightX * grLeftX, rampY - 0.35, z + rightZ * grLeftX);
      }
    } else {
      const halfBaseL = inLocalRoad ? 0.14 : 0.28;
      const halfTopL = inLocalRoad ? 0.1 : 0.14;
      grLPos.setXYZ(mIdx, cx + rightX * (grLeftX - halfBaseL), rampY - 0.18, z + rightZ * (grLeftX - halfBaseL));
      grLPos.setXYZ(mIdx + 1, cx + rightX * (grLeftX - halfTopL), rampY + wallHL, z + rightZ * (grLeftX - halfTopL));
      grLPos.setXYZ(mIdx + 2, cx + rightX * (grLeftX + halfTopL), rampY + wallHL, z + rightZ * (grLeftX + halfTopL));
      grLPos.setXYZ(mIdx + 3, cx + rightX * (grLeftX + halfBaseL), rampY - 0.04, z + rightZ * (grLeftX + halfBaseL));
    }
    grLNorm.setXYZ(mIdx, -0.95, 0.25, 0);
    grLNorm.setXYZ(mIdx + 1, -0.3, 0.95, 0);
    grLNorm.setXYZ(mIdx + 2, 0.3, 0.95, 0);
    grLNorm.setXYZ(mIdx + 3, 0.95, 0.25, 0);
    grLUv.setXY(mIdx, vCoord, 0);
    grLUv.setXY(mIdx + 1, vCoord, 0.8);
    grLUv.setXY(mIdx + 2, vCoord, 0.8);
    grLUv.setXY(mIdx + 3, vCoord, 0);

    const grRightX = inLocalRoad ? 5.18 : 24.22;
    const wallHR = inLocalRoad ? 0.28 : inTunRow ? 1.18 : cy > 1.2 ? 1.54 : 1.38;
    const halfBaseR = inLocalRoad ? 0.14 : 0.28;
    const halfTopR = inLocalRoad ? 0.1 : 0.14;
    grRPos.setXYZ(mIdx, cx + rightX * (grRightX - halfBaseR), cy - 0.04, z + rightZ * (grRightX - halfBaseR));
    grRPos.setXYZ(mIdx + 1, cx + rightX * (grRightX - halfTopR), cy + wallHR, z + rightZ * (grRightX - halfTopR));
    grRPos.setXYZ(mIdx + 2, cx + rightX * (grRightX + halfTopR), cy + wallHR, z + rightZ * (grRightX + halfTopR));
    grRPos.setXYZ(mIdx + 3, cx + rightX * (grRightX + halfBaseR), cy - 0.18, z + rightZ * (grRightX + halfBaseR));
    grRNorm.setXYZ(mIdx, -0.95, 0.25, 0);
    grRNorm.setXYZ(mIdx + 1, -0.3, 0.95, 0);
    grRNorm.setXYZ(mIdx + 2, 0.3, 0.95, 0);
    grRNorm.setXYZ(mIdx + 3, 0.95, 0.25, 0);
    grRUv.setXY(mIdx, vCoord, 0);
    grRUv.setXY(mIdx + 1, vCoord, 0.8);
    grRUv.setXY(mIdx + 2, vCoord, 0.8);
    grRUv.setXY(mIdx + 3, vCoord, 0);

    const terS =
      (activeJctBranchMilestone || activeIcLocalMilestone) && branchS0 > -Infinity
        ? Math.max(branchS0 - (inLocalRoad ? 35 : 260), s)
        : s;
    const tz = -terS;
    const tVCoord = (terS / EXPRESSWAY.SEGMENT_LENGTH) * 0.25;
    const tp = computeTerrainCrossProfile(terS, branchS0);
    const terUrbanW = inLocalRoad ? 0.45 : getUrbanDensityAt(terS) * (1 - tp.surugaW);
    const tIdx = r * 5;

    for (let col = 0; col < 5; col++) {
      terLPos.setXYZ(tIdx + col, tp.tcx + tp.tRightX * tp.lx[col], tp.ly[col], tz + tp.tRightZ * tp.lx[col]);
      terRPos.setXYZ(tIdx + col, tp.tcx + tp.tRightX * tp.rx[col], tp.ry[col], tz + tp.tRightZ * tp.rx[col]);

      const urbMask = col <= 3 ? terUrbanW * (col === 3 ? 0.55 : 1.0) : 0;
      const cR = THREE.MathUtils.lerp(1.0, 0.56, urbMask);
      const cG = THREE.MathUtils.lerp(1.0, 0.54, urbMask);
      const cB = THREE.MathUtils.lerp(1.0, 0.58, urbMask);
      terLCol.setXYZ(tIdx + col, cR, cG, cB);
      terRCol.setXYZ(tIdx + col, cR, cG, cB);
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

    if (r < TOTAL_SEGMENTS) {
      const midS = s + EXPRESSWAY.SEGMENT_LENGTH * 0.5;
      const propActive = !inLocalRoad && (!activeJctBranchMilestone || midS >= branchS0 + 1.5);
      const midX = roadCenterX(midS);
      const midY = roadElevationY(midS);
      const yaw = -Math.atan2(roadCenterDX(midS), 1);
      const inTunnel = propActive && isTunnelAt(midS);
      const urbanW = propActive ? getUrbanDensityAt(midS) : 0;
      const midProf = getFacilityProfileAt(midS);
      const midInRamp = midProf.hasRamp && midProf.outerX < -9.2;
      const jctNearProp = !activeJctBranchMilestone && !inLocalRoad ? getMilestoneNear(midS, 680, 'jct') : null;
      const jctRightTreeBlock =
        !activeJctBranchMilestone && !inLocalRoad ? getMilestoneNear(midS, 1340, 'jct') : null;

      if (propActive && segIndex % 2 === 0) {
        for (const divX of [-1.875, 1.875]) {
          if (catsIdx < assets.catsEyeMesh.count) {
            _dummy.position.set(cx + rightX * divX, cy + 0.02, z + rightZ * divX);
            _dummy.rotation.set(0, yaw, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            assets.catsEyeMesh.setMatrixAt(catsIdx++, _dummy.matrix);
          }
        }
      } else if (!propActive && segIndex % 2 === 0) {
        for (let k = 0; k < 2; k++) {
          if (catsIdx < assets.catsEyeMesh.count) {
            _dummy.position.set(0, -900, 0);
            _dummy.scale.set(0.001, 0.001, 0.001);
            _dummy.updateMatrix();
            assets.catsEyeMesh.setMatrixAt(catsIdx++, _dummy.matrix);
          }
        }
      }

      if (propActive && segIndex % 2 === 0) {
        const delBaseY = inTunnel ? 1.1 : rampY > 1.2 || cy > 1.2 ? 1.48 : 1.32;
        if (!prof.isPlaza && !prof.rampCollapsed && delIdx < assets.delineatorMesh.count) {
          const delLeftX = prof.hasRamp ? prof.outerX - 0.24 : -8.52;
          _dummy.position.set(cx + rightX * delLeftX, rampY + delBaseY, z + rightZ * delLeftX);
          _dummy.rotation.set(0, yaw, 0);
          _dummy.scale.set(1, 0.65, 1);
          _dummy.updateMatrix();
          assets.delineatorMesh.setMatrixAt(delIdx++, _dummy.matrix);
        }
        if (delIdx < assets.delineatorMesh.count) {
          _dummy.position.set(cx + rightX * 24.22, cy + delBaseY, z + rightZ * 24.22);
          _dummy.rotation.set(0, yaw, 0);
          _dummy.scale.set(1, 0.65, 1);
          _dummy.updateMatrix();
          assets.delineatorMesh.setMatrixAt(delIdx++, _dummy.matrix);
        }
      }

      for (let p = 0; p < 2; p++) {
        if (paddleIdx < assets.glarePaddleMesh.count) {
          const ps = s + p * 2.5;
          if (!inLocalRoad && (!activeJctBranchMilestone || ps >= branchS0 + 2.0)) {
            _dummy.position.set(roadCenterX(ps) + EXPRESSWAY.MEDIAN_X, roadElevationY(ps) + 1.35, -ps);
            _dummy.rotation.set(0, -Math.atan2(roadCenterDX(ps), 1), 0);
            _dummy.scale.set(1, 1, 1);
          } else {
            _dummy.position.set(0, -900, 0);
            _dummy.scale.set(0.001, 0.001, 0.001);
          }
          _dummy.updateMatrix();
          assets.glarePaddleMesh.setMatrixAt(paddleIdx++, _dummy.matrix);
        }
      }

      if (propActive && segIndex % 4 === 0) {
        const midS20 = s + 10;
        const midX20 = roadCenterX(midS20);
        const midY20 = roadElevationY(midS20);
        const yaw20 = -Math.atan2(roadCenterDX(midS20), 1);
        const pitch20 = Math.atan(roadElevationDY(midS20));

        if (isSoundBarrierAt(midS20) && sbIdx + 2 <= assets.soundBarrierMesh.count) {
          _dummy.position.set(midX20 - 8.75, midY20, -midS20);
          _dummy.rotation.set(pitch20, yaw20, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          assets.soundBarrierMesh.setMatrixAt(sbIdx++, _dummy.matrix);

          _dummy.position.set(midX20 + 24.45, midY20, -midS20);
          _dummy.updateMatrix();
          assets.soundBarrierMesh.setMatrixAt(sbIdx++, _dummy.matrix);
        }

        if (isTunnelAt(midS20) && tunnelPoolIdx < assets.tunnelPool.length) {
          const tGroup = assets.tunnelPool[tunnelPoolIdx++];
          tGroup.visible = true;
          tGroup.position.set(midX20, midY20, -midS20);
          tGroup.rotation.set(pitch20, yaw20, 0);
          const prevInTunnel = isTunnelAt(midS20 - 20);
          const nextInTunnel = isTunnelAt(midS20 + 20);
          (tGroup.userData.portalEntry as THREE.Group).visible = !prevInTunnel;
          (tGroup.userData.portalExit as THREE.Group).visible = !nextInTunnel;
        }
      }

      if (propActive && urbanW > 0.25 && !inTunnel && segIndex % 5 === 0) {
        const hashU = Math.abs(Math.sin(segIndex * 19.31) * 43758.5);
        const uFrac = hashU - Math.floor(hashU);
        const uFrac2 = (hashU * 2.71) % 1;
        const uFrac3 = (hashU * 5.33) % 1;

        const cityLeftBlocked = midInRamp || Boolean(midProf.milestone) || Boolean(jctNearProp);
        const cityRightBlocked =
          Boolean(jctNearProp) || (jctRightTreeBlock !== null && jctRightTreeBlock.ds > -320 && jctRightTreeBlock.ds < 1340);

        const placeCitySide = (isLeft: boolean) => {
          const profB = computeTerrainCrossProfile(midS, branchS0);
          const arrX = isLeft ? profB.lx : profB.rx;
          const arrY = isLeft ? profB.ly : profB.ry;
          const sign = isLeft ? -1 : 1;

          const offNear = sign * ((isLeft ? 34 : 44) + uFrac * 18);
          const hitNear = sampleProfileYAndSlope(arrX, arrY, offNear, isLeft);
          if (hitNear.y >= profB.tcy - 12 && Math.abs(hitNear.slope) < 0.55) {
            if (uFrac2 > 0.45 && cityFacIdx < assets.cityFactoryMesh.count) {
              _dummy.position.set(profB.tcx + profB.tRightX * offNear, hitNear.y - 0.35, -midS + profB.tRightZ * offNear);
              _dummy.rotation.set(0, yaw + (isLeft ? Math.PI * 0.5 : -Math.PI * 0.5), 0);
              _dummy.scale.set(0.85 + uFrac * 0.35, (0.75 + uFrac3 * 0.5) * urbanW, 0.85 + uFrac2 * 0.35);
              _dummy.updateMatrix();
              assets.cityFactoryMesh.setMatrixAt(cityFacIdx++, _dummy.matrix);
            } else if (cityManIdx < assets.cityMansionMesh.count) {
              _dummy.position.set(profB.tcx + profB.tRightX * offNear, hitNear.y - 0.35, -midS + profB.tRightZ * offNear);
              _dummy.rotation.set(0, yaw + (isLeft ? 0 : Math.PI), 0);
              _dummy.scale.set(0.9 + uFrac2 * 0.35, (0.65 + uFrac3 * 0.55) * urbanW, 0.9 + uFrac * 0.3);
              _dummy.updateMatrix();
              assets.cityMansionMesh.setMatrixAt(cityManIdx++, _dummy.matrix);
            }
          }

          const offFar = sign * ((isLeft ? 74 : 84) + uFrac2 * 38);
          const hitFar = sampleProfileYAndSlope(arrX, arrY, offFar, isLeft);
          if (hitFar.y >= profB.tcy - 14 && Math.abs(hitFar.slope) < 0.65) {
            if (uFrac3 > 0.42 && cityTowIdx < assets.cityTowerMesh.count) {
              _dummy.position.set(profB.tcx + profB.tRightX * offFar, hitFar.y - 0.45, -midS + profB.tRightZ * offFar);
              _dummy.rotation.set(0, yaw + Math.floor(uFrac * 4) * (Math.PI * 0.5), 0);
              _dummy.scale.set(0.85 + uFrac * 0.4, (0.75 + uFrac2 * 0.7) * urbanW, 0.85 + uFrac3 * 0.4);
              _dummy.updateMatrix();
              assets.cityTowerMesh.setMatrixAt(cityTowIdx++, _dummy.matrix);
            } else if (cityManIdx < assets.cityMansionMesh.count) {
              _dummy.position.set(profB.tcx + profB.tRightX * offFar, hitFar.y - 0.4, -midS + profB.tRightZ * offFar);
              _dummy.rotation.set(0, yaw + Math.PI * 0.5, 0);
              _dummy.scale.set(1.0 + uFrac3 * 0.35, (0.8 + uFrac * 0.55) * urbanW, 0.95 + uFrac2 * 0.35);
              _dummy.updateMatrix();
              assets.cityMansionMesh.setMatrixAt(cityManIdx++, _dummy.matrix);
            }
          }
        };

        if (!cityLeftBlocked) placeCitySide(true);
        if (!cityRightBlocked) placeCitySide(false);
      }

      if (inLocalRoad && midS >= branchS0 + 18) {
        if (segIndex % 6 === 0 && localPoleIdx + 2 <= assets.localPoleMesh.count) {
          _dummy.position.set(cx + rightX * -7.35, cy, z + rightZ * -7.35);
          _dummy.rotation.set(0, yaw, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          assets.localPoleMesh.setMatrixAt(localPoleIdx++, _dummy.matrix);

          _dummy.position.set(cx + rightX * 6.85, cy, z + rightZ * 6.85);
          _dummy.rotation.set(0, yaw + Math.PI, 0);
          _dummy.updateMatrix();
          assets.localPoleMesh.setMatrixAt(localPoleIdx++, _dummy.matrix);
        }
        if (segIndex % 3 === 0) {
          const hashB = Math.abs(Math.sin(segIndex * 7.13) * 43758.5);
          const hProf = computeTerrainCrossProfile(midS, branchS0);
          const lType = Math.floor(hashB) % 3;
          const rType = (lType + 1 + (Math.floor(hashB * 3) % 2)) % 3;
          const lSideOff = -14.8 - (hashB % 2.4);
          const rSideOff = 14.3 + ((hashB * 3.1) % 2.4);

          const lMesh = assets.localBuildingMeshes[lType];
          if (lMesh && localHouseIdx[lType] < lMesh.count) {
            const hitL = sampleProfileYAndSlope(hProf.lx, hProf.ly, lSideOff, true);
            const groundY = Math.max(midY - 0.1, hitL.y - 0.08);
            const sx = 0.94 + (hashB % 0.14);
            const sy = 0.92 + ((hashB * 1.7) % 0.18);
            const sz = 0.94 + ((hashB * 2.3) % 0.16);
            _dummy.position.set(hProf.tcx + hProf.tRightX * lSideOff, groundY, -midS + hProf.tRightZ * lSideOff);
            _dummy.rotation.set(0, yaw, 0);
            _dummy.scale.set(sx, sy, sz);
            _dummy.updateMatrix();
            lMesh.setMatrixAt(localHouseIdx[lType]++, _dummy.matrix);
          }

          const rMesh = assets.localBuildingMeshes[rType];
          if (rMesh && localHouseIdx[rType] < rMesh.count) {
            const hitR = sampleProfileYAndSlope(hProf.rx, hProf.ry, rSideOff, false);
            const groundY = Math.max(midY - 0.1, hitR.y - 0.08);
            const sx = 0.94 + ((hashB * 1.3) % 0.14);
            const sy = 0.92 + ((hashB * 2.9) % 0.18);
            const sz = 0.94 + ((hashB * 1.9) % 0.16);
            _dummy.position.set(hProf.tcx + hProf.tRightX * rSideOff, groundY, -midS + hProf.tRightZ * rSideOff);
            _dummy.rotation.set(0, yaw + Math.PI, 0);
            _dummy.scale.set(sx, sy, sz);
            _dummy.updateMatrix();
            rMesh.setMatrixAt(localHouseIdx[rType]++, _dummy.matrix);
          }
        }
      }

      if (propActive && midY > 1.2 && !midInRamp && segIndex % 8 === 0 && pierIdx < assets.viaductPierMesh.count) {
        _dummy.position.set(midX + 7.85, midY - 0.5, -midS);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        assets.viaductPierMesh.setMatrixAt(pierIdx++, _dummy.matrix);
      }

      if (propActive && !inTunnel && !midInRamp && segIndex % 32 === 0 && emergIdx < assets.emergencyBoxMesh.count) {
        _dummy.position.set(midX - 8.3, midY, -midS);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        assets.emergencyBoxMesh.setMatrixAt(emergIdx++, _dummy.matrix);
      }

      const branchTreeOrPylonClear = activeJctBranchMilestone ? midS - branchS0 < 560 : false;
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
        pylonIdx < assets.pylonMesh.count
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
          _dummy.position.set(
            pylonProfile.tcx + pylonProfile.tRightX * pylonOffX,
            groundHit.y - 0.35,
            -midS + pylonProfile.tRightZ * pylonOffX,
          );
          _dummy.rotation.set(0, (segIndex * 0.4) % Math.PI, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          assets.pylonMesh.setMatrixAt(pylonIdx++, _dummy.matrix);
        }
      }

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
          (jctRightTreeBlock !== null && jctRightTreeBlock.ds > -320 && jctRightTreeBlock.ds < 1340) ||
          (inLocalRoad && midS < branchS0 + 25);

        if (!skipLeftTrees) {
          for (let k = 0; k < 3; k++) {
            const treeS = midS - (k - 1) * 6.8;
            const treeProf = computeTerrainCrossProfile(treeS, branchS0);
            const off = (inLocalRoad ? -23.5 : -17.5) - frac1 * 18 - k * 12.0;
            if (urbanW > 0.35 && Math.abs(off) < 135) continue;
            if (treeProf.surugaW > 0.25 || off > Math.min(treeProf.lx[0] - 4.0, -15.0)) continue;
            const hit = sampleProfileYAndSlope(treeProf.lx, treeProf.ly, off, true);
            if (hit.y < treeProf.tcy - 8.5 || Math.abs(hit.slope) > 0.95) continue;

            const scale = 0.84 + ((frac2 + k * 0.27) % 0.62);
            const leanX = (frac3 - 0.5) * 0.05;
            const leanZ = (frac1 - 0.5) * 0.05;
            _dummy.position.set(treeProf.tcx + treeProf.tRightX * off, hit.y - 0.14, -treeS + treeProf.tRightZ * off);
            _dummy.rotation.set(leanX, (frac1 + k * 0.67) * Math.PI, leanZ);
            _dummy.scale.set(scale * (0.95 + (k % 2) * 0.1), scale, scale * (0.95 + (k % 2) * 0.1));
            _dummy.updateMatrix();
            if (k === 1 && segIndex % 8 === 0 && broadleafIdx < assets.broadleafTrunkMesh.count) {
              assets.broadleafTrunkMesh.setMatrixAt(broadleafIdx, _dummy.matrix);
              assets.broadleafCrownMesh.setMatrixAt(broadleafIdx, _dummy.matrix);
              broadleafIdx++;
            } else if (treeIdx < assets.treeTrunkMesh.count) {
              assets.treeTrunkMesh.setMatrixAt(treeIdx, _dummy.matrix);
              assets.treeLowerCrownMesh.setMatrixAt(treeIdx, _dummy.matrix);
              assets.treeMidCrownMesh.setMatrixAt(treeIdx, _dummy.matrix);
              assets.treeUpperCrownMesh.setMatrixAt(treeIdx, _dummy.matrix);
              treeIdx++;
            }
          }
        }

        if (!skipRightTrees) {
          for (let k = 0; k < 3; k++) {
            const treeS = midS - (k - 1) * 7.2;
            const treeProf = computeTerrainCrossProfile(treeS, branchS0);
            const off = (inLocalRoad ? 22.5 : 31.0) + frac2 * 18 + k * 12.0;
            if (urbanW > 0.35 && off < 142) continue;
            if (off < treeProf.rx[0] + 4.0) continue;
            const hit = sampleProfileYAndSlope(treeProf.rx, treeProf.ry, off, false);
            if (hit.y < treeProf.tcy - 8.5 || Math.abs(hit.slope) > 0.95) continue;

            const scale = 0.84 + ((frac1 + k * 0.29) % 0.62);
            const leanX = (frac2 - 0.5) * 0.05;
            const leanZ = (frac3 - 0.5) * 0.05;
            _dummy.position.set(treeProf.tcx + treeProf.tRightX * off, hit.y - 0.14, -treeS + treeProf.tRightZ * off);
            _dummy.rotation.set(leanX, (frac2 + k * 0.71) * Math.PI, leanZ);
            _dummy.scale.set(scale, scale * (0.96 + (k % 2) * 0.12), scale);
            _dummy.updateMatrix();
            if (k === 0 && segIndex % 8 === 4 && broadleafIdx < assets.broadleafTrunkMesh.count) {
              assets.broadleafTrunkMesh.setMatrixAt(broadleafIdx, _dummy.matrix);
              assets.broadleafCrownMesh.setMatrixAt(broadleafIdx, _dummy.matrix);
              broadleafIdx++;
            } else if (treeIdx < assets.treeTrunkMesh.count) {
              assets.treeTrunkMesh.setMatrixAt(treeIdx, _dummy.matrix);
              assets.treeLowerCrownMesh.setMatrixAt(treeIdx, _dummy.matrix);
              assets.treeMidCrownMesh.setMatrixAt(treeIdx, _dummy.matrix);
              assets.treeUpperCrownMesh.setMatrixAt(treeIdx, _dummy.matrix);
              treeIdx++;
            }
          }
        }
      }
    }
  }

  const hideUnused = (mesh: THREE.InstancedMesh, fromIdx: number) => {
    _dummy.position.set(0, -900, 0);
    _dummy.scale.set(0.001, 0.001, 0.001);
    _dummy.updateMatrix();
    for (let i = fromIdx; i < mesh.count; i++) {
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  hideUnused(assets.treeTrunkMesh, treeIdx);
  hideUnused(assets.treeLowerCrownMesh, treeIdx);
  hideUnused(assets.treeMidCrownMesh, treeIdx);
  hideUnused(assets.treeUpperCrownMesh, treeIdx);
  hideUnused(assets.broadleafTrunkMesh, broadleafIdx);
  hideUnused(assets.broadleafCrownMesh, broadleafIdx);

  hideUnused(assets.delineatorMesh, delIdx);
  hideUnused(assets.soundBarrierMesh, sbIdx);
  hideUnused(assets.viaductPierMesh, pierIdx);
  hideUnused(assets.emergencyBoxMesh, emergIdx);
  hideUnused(assets.pylonMesh, pylonIdx);
  hideUnused(assets.localPoleMesh, localPoleIdx);
  assets.localBuildingMeshes.forEach((hm, idx) => hideUnused(hm, localHouseIdx[idx]));
  hideUnused(assets.cityFactoryMesh, cityFacIdx);
  hideUnused(assets.cityMansionMesh, cityManIdx);
  hideUnused(assets.cityTowerMesh, cityTowIdx);
  hideUnused(assets.catsEyeMesh, catsIdx);
  hideUnused(assets.glarePaddleMesh, paddleIdx);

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
  terLCol.needsUpdate = true;

  terRPos.needsUpdate = true;
  terRNorm.needsUpdate = true;
  terRUv.needsUpdate = true;
  terRCol.needsUpdate = true;

  assets.catsEyeMesh.instanceMatrix.needsUpdate = true;
  assets.glarePaddleMesh.instanceMatrix.needsUpdate = true;

  const firstLampSeg = Math.ceil(startSeg / 8) * 8;
  for (let i = 0; i < assets.lamps.length; i++) {
    const lampS = (firstLampSeg + i * 8) * EXPRESSWAY.SEGMENT_LENGTH;
    const lamp = assets.lamps[i];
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
    for (const g of assets.gantries) {
      if (g.sPos < minS - 40) {
        g.sPos += assets.gantries.length * EXPRESSWAY.GANTRY_INTERVAL_M;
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
