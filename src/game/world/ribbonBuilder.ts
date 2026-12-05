import * as THREE from 'three';
import {
  EXPRESSWAY,
  FacilityStyleId,
  IC_LOCAL_SIG_DISTANCES,
  ROUTE_TOTAL_LENGTH_M,
  SHIN_TOMEI_ROUTE,
} from '../constants';
import {
  LOCAL_STORE_SLOTS,
  STORE_INTERIOR_SPECS,
  getStoreAnchorOffset,
} from './localStoreLayout';
import {
  getActiveIcLocal,
  getActiveIcLocalAnchor,
  getActiveJctBranch,
  getActiveJctBranchAnchor,
  getFacilityProfileAt,
  getJctBranchEndS,
  getMilestoneNear,
  getUrbanDensityAt,
  isIcLocalCurbGapSide,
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
  smoothstep,
} from './routeGeometry';
import { WorldSceneryAssets } from './sceneryBuilders';
import {
  ROW_COUNT,
  TOTAL_SEGMENTS,
  TerrainCrossProfile,
  computeTerrainCrossProfile,
  sampleProfileYAndSlope,
} from './terrainProfile';

const _dummy = new THREE.Object3D();
const _facilityPoolIdx = new Map<FacilityStyleId, number>();
const _cityTint = new THREE.Color();
const _treeBarkTint = new THREE.Color();
const _treeCrownTint = new THREE.Color();

const getMaxCount = (mesh: THREE.InstancedMesh): number =>
  (mesh.userData.maxCount as number | undefined) ?? mesh.instanceMatrix.count;

const setActiveCount = (mesh: THREE.InstancedMesh, activeCount: number, hasColor = false): void => {
  const count = Math.min(activeCount, getMaxCount(mesh));
  mesh.count = count;
  mesh.visible = count > 0;
  if (count > 0) {
    mesh.instanceMatrix.needsUpdate = true;
    if (hasColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
};

// Cohesive Tokyo/Yokohama architectural district color palettes (deterministic per city block)
const FACTORY_BLOCK_PALETTE = [0xd4dce6, 0xcbd5e1, 0xd8e2ec, 0xe2e8f0] as const;
const MANSION_BLOCK_PALETTE = [0xefeae2, 0xe5dfd5, 0xddd9d3, 0xe8e2d9, 0xd8dee6] as const;
const TOWER_BLOCK_PALETTE = [0xcad9ec, 0xd6e2ef, 0xbdd0e6, 0xdfe7f2] as const;
const HOUSE_CARPORT_COLORS = [0xf1f5f9, 0x334155, 0x1e3a8a, 0xd1d5db, 0x7f1d1d, 0x0f172a] as const;
const _parkedUsed = new Uint8Array(64);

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
  let nearTreeIdx = 0;
  let nearBroadleafIdx = 0;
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
  const localHouseIdx: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  const localStoreIdx: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const sig of assets.localSignalPool) sig.visible = false;
  _parkedUsed.fill(0);
  for (let p = 0; p < assets.localParkedCarPool.length; p++) {
    assets.localParkedCarPool[p].rig.root.visible = false;
  }

  const placeLocalParkedCar = (
    kind: 'kei' | 'sedan' | 'sports' | 'truck',
    colorHex: number,
    wx: number,
    wy: number,
    wz: number,
    rotY: number,
  ): void => {
    const pool = assets.localParkedCarPool;
    let chosenIdx = -1;
    for (let i = 0; i < pool.length; i++) {
      if (!_parkedUsed[i] && pool[i].kind === kind) {
        chosenIdx = i;
        break;
      }
    }
    if (chosenIdx < 0) {
      for (let i = 0; i < pool.length; i++) {
        if (!_parkedUsed[i]) {
          chosenIdx = i;
          break;
        }
      }
    }
    if (chosenIdx < 0) return;
    _parkedUsed[chosenIdx] = 1;
    const rig = pool[chosenIdx].rig;
    rig.root.visible = true;
    rig.root.position.set(wx, wy, wz);
    rig.root.rotation.set(0, rotY, 0);
    rig.bodyPaintMat?.color.setHex(colorHex);
  };

  const activeIcLocalMilestone = getActiveIcLocal();
  const activeIcLocalAnchor = getActiveIcLocalAnchor();
  const activeJctBranchMilestone = getActiveJctBranch();
  const activeJctBranchAnchor = getActiveJctBranchAnchor();

  if (activeIcLocalMilestone && activeIcLocalAnchor) {
    assets.jctEndGate.visible = false;
    const localS0 = activeIcLocalAnchor.s0;
    IC_LOCAL_SIG_DISTANCES.forEach((uDist, idx) => {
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
  const behindPropCutoff = Math.max(0, EXPRESSWAY.VISIBLE_SEGMENTS_BEHIND - 2);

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

    const inLocalGapL = inLocalRoad && isIcLocalCurbGapSide(roadS, -1);
    const inLocalGapR = inLocalRoad && isIcLocalCurbGapSide(roadS, 1);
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
    if (prof.rampCollapsed || inLocalGapL) {
      for (let k = 0; k < 4; k++) {
        grLPos.setXYZ(mIdx + k, cx + rightX * grLeftX, (inLocalGapL ? cy : rampY) - 0.38, z + rightZ * grLeftX);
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
    if (inLocalGapR) {
      for (let k = 0; k < 4; k++) {
        grRPos.setXYZ(mIdx + k, cx + rightX * grRightX, cy - 0.38, z + rightZ * grRightX);
      }
    } else {
      grRPos.setXYZ(mIdx, cx + rightX * (grRightX - halfBaseR), cy - 0.04, z + rightZ * (grRightX - halfBaseR));
      grRPos.setXYZ(mIdx + 1, cx + rightX * (grRightX - halfTopR), cy + wallHR, z + rightZ * (grRightX - halfTopR));
      grRPos.setXYZ(mIdx + 2, cx + rightX * (grRightX + halfTopR), cy + wallHR, z + rightZ * (grRightX + halfTopR));
      grRPos.setXYZ(mIdx + 3, cx + rightX * (grRightX + halfBaseR), cy - 0.18, z + rightZ * (grRightX + halfBaseR));
    }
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
    const tIdx = r * 9;

    for (let col = 0; col < 9; col++) {
      terLPos.setXYZ(tIdx + col, tp.tcx + tp.tRightX * tp.lx9[col], tp.ly9[col], tz + tp.tRightZ * tp.lx9[col]);
      terRPos.setXYZ(tIdx + col, tp.tcx + tp.tRightX * tp.rx9[col], tp.ry9[col], tz + tp.tRightZ * tp.rx9[col]);

      const urbMask = col <= 6 ? terUrbanW * (col >= 5 ? 0.55 : 1.0) : 0;
      const cR = THREE.MathUtils.lerp(1.0, 0.56, urbMask);
      const cG = THREE.MathUtils.lerp(1.0, 0.54, urbMask);
      const cB = THREE.MathUtils.lerp(1.0, 0.58, urbMask);
      terLCol.setXYZ(tIdx + col, cR, cG, cB);
      terRCol.setXYZ(tIdx + col, cR, cG, cB);

      const uFrac = col / 8;
      terLUv.setXY(tIdx + col, uFrac, tVCoord * 0.3);
      terRUv.setXY(tIdx + col, uFrac, tVCoord * 0.3);
    }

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
      const jctNearProp = !activeJctBranchMilestone && !inLocalRoad ? getMilestoneNear(midS, 450, 'jct') : null;
      const jctRightTreeBlock =
        !activeJctBranchMilestone && !inLocalRoad ? getMilestoneNear(midS, 1340, 'jct') : null;
      const jctDs = jctNearProp ? jctNearProp.ds : 9999;

      let cachedMidProf: TerrainCrossProfile | null = null;
      const getMidProf = (): TerrainCrossProfile => {
        if (!cachedMidProf) cachedMidProf = computeTerrainCrossProfile(midS, branchS0);
        return cachedMidProf;
      };

      const visibleLaneProp = r >= behindPropCutoff;
      const visibleLargeProp = r >= behindPropCutoff - 1;
      const visibleLongSpanProp = r >= behindPropCutoff - 2;

      if (visibleLaneProp && propActive && segIndex % 2 === 0) {
        const catsMax = getMaxCount(assets.catsEyeMesh);
        for (const divX of [-1.875, 1.875]) {
          if (catsIdx < catsMax) {
            _dummy.position.set(cx + rightX * divX, cy + 0.02, z + rightZ * divX);
            _dummy.rotation.set(0, yaw, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            assets.catsEyeMesh.setMatrixAt(catsIdx++, _dummy.matrix);
          }
        }
      }

      if (visibleLaneProp && propActive && segIndex % 2 === 0) {
        const delBaseY = inTunnel ? 1.1 : rampY > 1.2 || cy > 1.2 ? 1.48 : 1.32;
        const delMax = getMaxCount(assets.delineatorMesh);
        if (!prof.isPlaza && !prof.rampCollapsed && delIdx < delMax) {
          const delLeftX = prof.hasRamp ? prof.outerX - 0.24 : -8.52;
          _dummy.position.set(cx + rightX * delLeftX, rampY + delBaseY, z + rightZ * delLeftX);
          _dummy.rotation.set(0, yaw, 0);
          _dummy.scale.set(1, 0.65, 1);
          _dummy.updateMatrix();
          assets.delineatorMesh.setMatrixAt(delIdx++, _dummy.matrix);
        }
        if (delIdx < delMax) {
          _dummy.position.set(cx + rightX * 24.22, cy + delBaseY, z + rightZ * 24.22);
          _dummy.rotation.set(0, yaw, 0);
          _dummy.scale.set(1, 0.65, 1);
          _dummy.updateMatrix();
          assets.delineatorMesh.setMatrixAt(delIdx++, _dummy.matrix);
        }
      }

      if (visibleLaneProp && !inLocalRoad) {
        const paddleMax = getMaxCount(assets.glarePaddleMesh);
        for (let p = 0; p < 2; p++) {
          if (paddleIdx < paddleMax) {
            const ps = s + p * 2.5;
            if (!activeJctBranchMilestone || ps >= branchS0 + 2.0) {
              const pDx = roadCenterDX(ps);
              const pLen = Math.hypot(pDx, 1);
              _dummy.position.set(
                roadCenterX(ps) + (1 / pLen) * EXPRESSWAY.MEDIAN_X,
                roadElevationY(ps) + 1.35,
                -ps + (pDx / pLen) * EXPRESSWAY.MEDIAN_X,
              );
              _dummy.rotation.set(0, -Math.atan2(pDx, 1), 0);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              assets.glarePaddleMesh.setMatrixAt(paddleIdx++, _dummy.matrix);
            }
          }
        }
      }

      if (propActive && segIndex % 4 === 0) {
        const midS20 = s + 10;
        const midX20 = roadCenterX(midS20);
        const midY20 = roadElevationY(midS20);
        const dx20 = roadCenterDX(midS20);
        const len20 = Math.hypot(dx20, 1);
        const rX20 = 1 / len20;
        const rZ20 = dx20 / len20;
        const yaw20 = -Math.atan2(dx20, 1);
        const pitch20 = Math.atan(roadElevationDY(midS20));

        if (visibleLongSpanProp && isSoundBarrierAt(midS20) && sbIdx + 2 <= getMaxCount(assets.soundBarrierMesh)) {
          _dummy.position.set(midX20 + rX20 * -8.75, midY20, -midS20 + rZ20 * -8.75);
          _dummy.rotation.set(pitch20, yaw20, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          assets.soundBarrierMesh.setMatrixAt(sbIdx++, _dummy.matrix);

          _dummy.position.set(midX20 + rX20 * 24.45, midY20, -midS20 + rZ20 * 24.45);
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
          if (tGroup.userData.tunnelEndCap) {
            (tGroup.userData.tunnelEndCap as THREE.Mesh).visible = nextInTunnel && midS20 + 20 >= maxS;
          }
        }
      }

      if (visibleLargeProp && propActive && urbanW > 0.06 && !inTunnel && segIndex % 5 === 0) {
        const nearHorizonEase = 1 - smoothstep(maxS - 190, maxS - 15, midS);
        const urbanEase = smoothstep(0.06, 0.36, urbanW);
        const buildingScaleEnv = urbanEase * nearHorizonEase;
        if (buildingScaleEnv > 0.02) {
          const hashU = Math.abs(Math.sin(segIndex * 19.31) * 43758.5);
          const uFrac = hashU - Math.floor(hashU);
          const uFrac2 = (hashU * 2.71) % 1;
          const uFrac3 = (hashU * 5.33) % 1;
          const blockId = Math.floor(Math.max(0, midS) / 110);

          const cityLeftBlocked = midInRamp || Boolean(midProf.milestone) || (jctDs > -140 && jctDs < 165);
          const cityRightBlocked = jctDs > -140 && jctDs < 215;
          const jctRightInnerCap = jctDs >= 215 && jctDs < 440;

          const cityFacMax = getMaxCount(assets.cityFactoryMesh);
          const cityManMax = getMaxCount(assets.cityMansionMesh);
          const cityTowMax = getMaxCount(assets.cityTowerMesh);

          const placeCitySide = (isLeft: boolean) => {
            const profB = getMidProf();
            const arrX = isLeft ? profB.lx : profB.rx;
            const arrY = isLeft ? profB.ly : profB.ry;
            const sign = isLeft ? -1 : 1;
            const sideSeed = Math.abs(segIndex) * 7 + (isLeft ? 3 : 11);
            const blockTheme = (blockId + (isLeft ? 0 : 1)) % 4;
            const shadeVar = 0.93 + (sideSeed % 5) * 0.025;

            const offNear = sign * ((isLeft ? 34 : 44) + uFrac * 18);
            const hitNear = sampleProfileYAndSlope(arrX, arrY, offNear, isLeft);
            if (hitNear.y >= profB.tcy - 12 && Math.abs(hitNear.slope) < 0.55) {
              if (uFrac2 > 0.45 && cityFacIdx < cityFacMax) {
                _dummy.position.set(profB.tcx + profB.tRightX * offNear, hitNear.y - 0.35, -midS + profB.tRightZ * offNear);
                _dummy.rotation.set(0, yaw + (isLeft ? Math.PI * 0.5 : -Math.PI * 0.5), 0);
                _dummy.scale.set(0.85 + uFrac * 0.35, (0.75 + uFrac3 * 0.5) * buildingScaleEnv, 0.85 + uFrac2 * 0.35);
                _dummy.updateMatrix();
                assets.cityFactoryMesh.setMatrixAt(cityFacIdx, _dummy.matrix);
                _cityTint.setHex(FACTORY_BLOCK_PALETTE[blockTheme % FACTORY_BLOCK_PALETTE.length]).multiplyScalar(shadeVar);
                assets.cityFactoryMesh.setColorAt(cityFacIdx, _cityTint);
                cityFacIdx++;
              } else if (cityManIdx < cityManMax) {
                _dummy.position.set(profB.tcx + profB.tRightX * offNear, hitNear.y - 0.35, -midS + profB.tRightZ * offNear);
                _dummy.rotation.set(0, yaw + (isLeft ? 0 : Math.PI), 0);
                _dummy.scale.set(0.9 + uFrac2 * 0.35, (0.65 + uFrac3 * 0.55) * buildingScaleEnv, 0.9 + uFrac * 0.3);
                _dummy.updateMatrix();
                assets.cityMansionMesh.setMatrixAt(cityManIdx, _dummy.matrix);
                _cityTint.setHex(MANSION_BLOCK_PALETTE[blockTheme % MANSION_BLOCK_PALETTE.length]).multiplyScalar(shadeVar);
                assets.cityMansionMesh.setColorAt(cityManIdx, _cityTint);
                cityManIdx++;
              }
            }

            const rawFarDist = (isLeft ? 74 : 84) + uFrac2 * 38;
            const offFar = sign * (jctRightInnerCap && !isLeft ? Math.min(96, rawFarDist) : rawFarDist);
            const hitFar = sampleProfileYAndSlope(arrX, arrY, offFar, isLeft);
            if (hitFar.y >= profB.tcy - 14 && Math.abs(hitFar.slope) < 0.65) {
              if (uFrac3 > 0.42 && cityTowIdx < cityTowMax) {
                _dummy.position.set(profB.tcx + profB.tRightX * offFar, hitFar.y - 0.45, -midS + profB.tRightZ * offFar);
                _dummy.rotation.set(0, yaw + (isLeft ? 0 : Math.PI), 0);
                _dummy.scale.set(0.85 + uFrac * 0.4, (0.75 + uFrac2 * 0.7) * buildingScaleEnv, 0.85 + uFrac3 * 0.4);
                _dummy.updateMatrix();
                assets.cityTowerMesh.setMatrixAt(cityTowIdx, _dummy.matrix);
                _cityTint.setHex(TOWER_BLOCK_PALETTE[blockTheme % TOWER_BLOCK_PALETTE.length]).multiplyScalar(shadeVar);
                assets.cityTowerMesh.setColorAt(cityTowIdx, _cityTint);
                cityTowIdx++;
              } else if (cityManIdx < cityManMax) {
                _dummy.position.set(profB.tcx + profB.tRightX * offFar, hitFar.y - 0.4, -midS + profB.tRightZ * offFar);
                _dummy.rotation.set(0, yaw + (isLeft ? 0 : Math.PI), 0);
                _dummy.scale.set(1.0 + uFrac3 * 0.35, (0.8 + uFrac * 0.55) * buildingScaleEnv, 0.95 + uFrac2 * 0.35);
                _dummy.updateMatrix();
                assets.cityMansionMesh.setMatrixAt(cityManIdx, _dummy.matrix);
                _cityTint.setHex(MANSION_BLOCK_PALETTE[(blockTheme + 1) % MANSION_BLOCK_PALETTE.length]).multiplyScalar(shadeVar);
                assets.cityMansionMesh.setColorAt(cityManIdx, _cityTint);
                cityManIdx++;
              }
            }
          };

          if (!cityLeftBlocked) placeCitySide(true);
          if (!cityRightBlocked) placeCitySide(false);
        }
      }

      const nearLocalSignal = (testS: number, clearanceM: number): boolean => {
        if (!inLocalRoad) return false;
        const uLoc = testS - branchS0;
        for (let i = 0; i < IC_LOCAL_SIG_DISTANCES.length; i++) {
          if (Math.abs(uLoc - IC_LOCAL_SIG_DISTANCES[i]) < clearanceM) return true;
        }
        return false;
      };

      if (inLocalRoad && midS >= branchS0 + 20) {
        const uLocal = midS - branchS0;
        const visibleStoreProp = r >= Math.max(0, behindPropCutoff - 3);

        const isStoreZone = (uVal: number, side: -1 | 1, padM: number): boolean => {
          for (let si = 0; si < LOCAL_STORE_SLOTS.length; si++) {
            const sl = LOCAL_STORE_SLOTS[si];
            if (sl.side === side && Math.abs(uVal - sl.uCenter) < sl.halfSpanZ + padM) return true;
          }
          return false;
        };

        const visibleParkedCar = r >= behindPropCutoff - 2 && r <= behindPropCutoff + 48;

        if (visibleStoreProp && uLocal <= 985) {
          for (let si = 0; si < LOCAL_STORE_SLOTS.length; si++) {
            const slot = LOCAL_STORE_SLOTS[si];
            if (uLocal >= slot.uCenter - 2.5 && uLocal < slot.uCenter + 2.5) {
              const sMesh = assets.localStoreMeshes[slot.type];
              const siMesh = assets.localStoreInteriorMeshes[slot.type];
              const sgMesh = assets.localStoreGlassMeshes[slot.type];
              if (sMesh && localStoreIdx[slot.type] < getMaxCount(sMesh)) {
                const sProf = getMidProf();
                const sOff = getStoreAnchorOffset(slot.side);
                const hitS = sampleProfileYAndSlope(
                  slot.side < 0 ? sProf.lx : sProf.rx,
                  slot.side < 0 ? sProf.ly : sProf.ry,
                  sOff,
                  slot.side < 0,
                );
                const groundY = Math.min(midY - 0.03, hitS.y + 0.02);
                const storePosX = sProf.tcx + sProf.tRightX * sOff;
                const storePosZ = -midS + sProf.tRightZ * sOff;
                const storeYaw = slot.side < 0 ? yaw : yaw + Math.PI;
                _dummy.position.set(storePosX, groundY, storePosZ);
                _dummy.rotation.set(0, storeYaw, 0);
                _dummy.scale.set(1, 1, 1);
                _dummy.updateMatrix();
                const instIdx = localStoreIdx[slot.type]++;
                sMesh.setMatrixAt(instIdx, _dummy.matrix);
                siMesh?.setMatrixAt(instIdx, _dummy.matrix);
                sgMesh?.setMatrixAt(instIdx, _dummy.matrix);

                if (visibleParkedCar) {
                  const spec = STORE_INTERIOR_SPECS[slot.type];
                  const cosS = Math.cos(storeYaw);
                  const sinS = Math.sin(storeYaw);
                  for (let pi = 0; pi < spec.parkedCars.length; pi++) {
                    const pc = spec.parkedCars[pi];
                    const wx = storePosX + cosS * pc.locX + sinS * pc.locZ;
                    const wz = storePosZ - sinS * pc.locX + cosS * pc.locZ;
                    placeLocalParkedCar(pc.kind, pc.colorHex, wx, groundY + 0.02, wz, storeYaw + pc.rotY);
                  }
                }
              }
            }
          }
        }

        if (visibleLargeProp && visibleLaneProp && segIndex % 6 === 0 && !nearLocalSignal(midS, 20)) {
          if (!isStoreZone(uLocal, -1, -2) && localPoleIdx < getMaxCount(assets.localPoleMesh)) {
            _dummy.position.set(cx + rightX * -7.35, cy, z + rightZ * -7.35);
            _dummy.rotation.set(0, yaw, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            assets.localPoleMesh.setMatrixAt(localPoleIdx++, _dummy.matrix);
          }
          if (!isStoreZone(uLocal, 1, -2) && localPoleIdx < getMaxCount(assets.localPoleMesh)) {
            _dummy.position.set(cx + rightX * 6.85, cy, z + rightZ * 6.85);
            _dummy.rotation.set(0, yaw + Math.PI, 0);
            _dummy.updateMatrix();
            assets.localPoleMesh.setMatrixAt(localPoleIdx++, _dummy.matrix);
          }
        }

        if (visibleLargeProp && segIndex % 3 === 0 && !nearLocalSignal(midS, 29) && uLocal >= 24 && uLocal <= 976) {
          const lotNum = Math.floor(segIndex / 3);
          const hashB = Math.abs(Math.sin(segIndex * 7.13) * 43758.5);
          const hProf = getMidProf();

          const pickHouseType = (seed: number, isApartTurn: boolean, nearCross: boolean): number => {
            if (isApartTurn) return 5;
            if (nearCross && seed % 3 === 0) return 2;
            const rMod = seed % 11;
            if (rMod <= 2) return 0; // modern
            if (rMod <= 4) return 3; // hipped
            if (rMod <= 6) return 4; // cube
            if (rMod <= 8) return 1; // trad
            return 2; // neighborhood shop-house
          };

          const nearCrossHub = nearLocalSignal(midS, 52);

          if (!isStoreZone(uLocal, -1, 7.5)) {
            const lType = pickHouseType(Math.floor(hashB), lotNum % 5 === 2, nearCrossHub);
            const lMesh = assets.localBuildingMeshes[lType];
            if (lMesh && localHouseIdx[lType] < getMaxCount(lMesh)) {
              const lSideOff = -14.6 - (hashB % 1.4);
              const hitL = sampleProfileYAndSlope(hProf.lx, hProf.ly, lSideOff, true);
              const groundY = Math.min(midY - 0.03, hitL.y + 0.01);
              const sx = 0.95 + (hashB % 0.1);
              const sy = 0.94 + ((hashB * 1.7) % 0.14);
              const sz = lType === 5 ? 0.96 : 0.95 + ((hashB * 2.3) % 0.1);
              const hx = hProf.tcx + hProf.tRightX * lSideOff;
              const hz = -midS + hProf.tRightZ * lSideOff;
              _dummy.position.set(hx, groundY, hz);
              _dummy.rotation.set(0, yaw, 0);
              _dummy.scale.set(sx, sy, sz);
              _dummy.updateMatrix();
              lMesh.setMatrixAt(localHouseIdx[lType]++, _dummy.matrix);

              if (lType === 3 && visibleParkedCar) {
                const cosH = Math.cos(yaw);
                const sinH = Math.sin(yaw);
                const lx = 1.65 * sx;
                const lz = 3.9 * sz;
                placeLocalParkedCar(
                  lotNum % 2 === 0 ? 'kei' : 'sedan',
                  HOUSE_CARPORT_COLORS[lotNum % HOUSE_CARPORT_COLORS.length],
                  hx + cosH * lx + sinH * lz,
                  groundY + 0.02,
                  hz - sinH * lx + cosH * lz,
                  yaw + (lotNum % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
                );
              }
            }
          }

          if (!isStoreZone(uLocal, 1, 7.5)) {
            const rType = pickHouseType(Math.floor(hashB * 3.17) + 4, (lotNum + 2) % 5 === 3, nearCrossHub);
            const rMesh = assets.localBuildingMeshes[rType];
            if (rMesh && localHouseIdx[rType] < getMaxCount(rMesh)) {
              const rSideOff = 14.1 + ((hashB * 3.1) % 1.4);
              const hitR = sampleProfileYAndSlope(hProf.rx, hProf.ry, rSideOff, false);
              const groundY = Math.min(midY - 0.03, hitR.y + 0.01);
              const sx = 0.95 + ((hashB * 1.3) % 0.1);
              const sy = 0.94 + ((hashB * 2.9) % 0.14);
              const sz = rType === 5 ? 0.96 : 0.95 + ((hashB * 1.9) % 0.1);
              const hx = hProf.tcx + hProf.tRightX * rSideOff;
              const hz = -midS + hProf.tRightZ * rSideOff;
              const hYawR = yaw + Math.PI;
              _dummy.position.set(hx, groundY, hz);
              _dummy.rotation.set(0, hYawR, 0);
              _dummy.scale.set(sx, sy, sz);
              _dummy.updateMatrix();
              rMesh.setMatrixAt(localHouseIdx[rType]++, _dummy.matrix);

              if (rType === 3 && visibleParkedCar) {
                const cosH = Math.cos(hYawR);
                const sinH = Math.sin(hYawR);
                const lx = 1.65 * sx;
                const lz = 3.9 * sz;
                placeLocalParkedCar(
                  (lotNum + 1) % 2 === 0 ? 'kei' : 'sedan',
                  HOUSE_CARPORT_COLORS[(lotNum + 3) % HOUSE_CARPORT_COLORS.length],
                  hx + cosH * lx + sinH * lz,
                  groundY + 0.02,
                  hz - sinH * lx + cosH * lz,
                  hYawR + (lotNum % 2 === 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
                );
              }
            }
          }
        }
      }

      const midDx = roadCenterDX(midS);
      const midLenXZ = Math.hypot(midDx, 1);
      const midRx = 1 / midLenXZ;
      const midRz = midDx / midLenXZ;

      if (visibleLongSpanProp && propActive && midY > 1.2 && !midInRamp && segIndex % 8 === 0 && pierIdx < getMaxCount(assets.viaductPierMesh)) {
        _dummy.position.set(midX + midRx * 7.85, midY - 0.5, -midS + midRz * 7.85);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        assets.viaductPierMesh.setMatrixAt(pierIdx++, _dummy.matrix);
      }

      if (visibleLaneProp && propActive && !inTunnel && !midInRamp && segIndex % 32 === 0 && emergIdx < getMaxCount(assets.emergencyBoxMesh)) {
        _dummy.position.set(midX + midRx * -8.3, midY, -midS + midRz * -8.3);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        assets.emergencyBoxMesh.setMatrixAt(emergIdx++, _dummy.matrix);
      }

      const branchTreeOrPylonClear = activeJctBranchMilestone ? midS - branchS0 < 560 : false;
      const icNearPylon = !activeJctBranchMilestone && !inLocalRoad ? getMilestoneNear(midS, 360, 'ic') : null;
      if (
        visibleLargeProp &&
        propActive &&
        !inTunnel &&
        tp.viaductWL < 0.15 &&
        tp.viaductWR < 0.15 &&
        !midProf.milestone &&
        !icNearPylon &&
        !jctNearProp &&
        !branchTreeOrPylonClear &&
        segIndex % 16 === 0 &&
        pylonIdx < getMaxCount(assets.pylonMesh)
      ) {
        const pylonProfile = getMidProf();
        const side = segIndex % 32 === 0 ? -1 : 1;
        const pylonOffX = side < 0 ? -74 : 84;
        const groundHit = sampleProfileYAndSlope(
          side < 0 ? pylonProfile.lx : pylonProfile.rx,
          side < 0 ? pylonProfile.ly : pylonProfile.ry,
          pylonOffX,
          side < 0,
        );
        if (groundHit.y >= pylonProfile.tcy - 8) {
          const pylonFade = 1 - smoothstep(maxS - 110, maxS - 12, midS);
          if (pylonFade > 0.03) {
            _dummy.position.set(
              pylonProfile.tcx + pylonProfile.tRightX * pylonOffX,
              groundHit.y - 0.35,
              -midS + pylonProfile.tRightZ * pylonOffX,
            );
            _dummy.rotation.set(0, (segIndex * 0.4) % Math.PI, 0);
            _dummy.scale.set(1, pylonFade, 1);
            _dummy.updateMatrix();
            assets.pylonMesh.setMatrixAt(pylonIdx++, _dummy.matrix);
          }
        }
      }

      if (visibleLargeProp && !inTunnel && segIndex % 4 === 0) {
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

        const treeMax = getMaxCount(assets.treeTrunkMesh);
        const broadleafMax = getMaxCount(assets.broadleafTrunkMesh);
        const nearTreeMax = getMaxCount(assets.nearTreeTrunkMesh);
        const nearBroadleafMax = getMaxCount(assets.nearBroadleafTrunkMesh);
        const isNearTreeZone = r >= behindPropCutoff && r <= behindPropCutoff + 23;

        const emitTreeInstance = (isBroadleaf: boolean, seedFrac1: number, seedFrac2: number) => {
          _treeBarkTint.setHSL(
            (isBroadleaf ? 0.08 : 0.075) + (seedFrac1 - 0.5) * 0.022,
            (isBroadleaf ? 0.25 : 0.32) + seedFrac2 * 0.12,
            (isBroadleaf ? 0.22 : 0.18) + seedFrac1 * 0.07,
          );
          _treeCrownTint.setHSL(
            (isBroadleaf ? 0.28 : 0.32) + (seedFrac2 - 0.5) * 0.06,
            (isBroadleaf ? 0.42 : 0.38) + seedFrac1 * 0.17,
            (isBroadleaf ? 0.20 : 0.16) + seedFrac2 * 0.09,
          );

          if (isBroadleaf) {
            if (isNearTreeZone && nearBroadleafIdx < nearBroadleafMax) {
              assets.nearBroadleafTrunkMesh.setMatrixAt(nearBroadleafIdx, _dummy.matrix);
              assets.nearBroadleafCrownMesh.setMatrixAt(nearBroadleafIdx, _dummy.matrix);
              assets.nearBroadleafTrunkMesh.setColorAt(nearBroadleafIdx, _treeBarkTint);
              assets.nearBroadleafCrownMesh.setColorAt(nearBroadleafIdx, _treeCrownTint);
              nearBroadleafIdx++;
            } else if (broadleafIdx < broadleafMax) {
              assets.broadleafTrunkMesh.setMatrixAt(broadleafIdx, _dummy.matrix);
              assets.broadleafCrownMesh.setMatrixAt(broadleafIdx, _dummy.matrix);
              assets.broadleafTrunkMesh.setColorAt(broadleafIdx, _treeBarkTint);
              assets.broadleafCrownMesh.setColorAt(broadleafIdx, _treeCrownTint);
              broadleafIdx++;
            }
          } else {
            if (isNearTreeZone && nearTreeIdx < nearTreeMax) {
              assets.nearTreeTrunkMesh.setMatrixAt(nearTreeIdx, _dummy.matrix);
              assets.nearTreeCrownMesh.setMatrixAt(nearTreeIdx, _dummy.matrix);
              assets.nearTreeTrunkMesh.setColorAt(nearTreeIdx, _treeBarkTint);
              assets.nearTreeCrownMesh.setColorAt(nearTreeIdx, _treeCrownTint);
              nearTreeIdx++;
            } else if (treeIdx < treeMax) {
              assets.treeTrunkMesh.setMatrixAt(treeIdx, _dummy.matrix);
              assets.treeCrownMesh.setMatrixAt(treeIdx, _dummy.matrix);
              assets.treeTrunkMesh.setColorAt(treeIdx, _treeBarkTint);
              assets.treeCrownMesh.setColorAt(treeIdx, _treeCrownTint);
              treeIdx++;
            }
          }
        };

        const treeHorizonFade = 1 - smoothstep(maxS - 95, maxS - 8, midS);
        if (!skipLeftTrees && treeHorizonFade > 0.04) {
          for (let k = 0; k < 3; k++) {
            const treeS = midS - (k - 1) * 6.8;
            if (nearLocalSignal(treeS, 28)) continue;
            const treeProf = k === 1 ? getMidProf() : computeTerrainCrossProfile(treeS, branchS0);
            const off = (inLocalRoad ? -43.5 : -17.5) - frac1 * 18 - k * 12.0;
            if (urbanW > 0.35 && Math.abs(off) < 135) continue;
            if (treeProf.surugaW > 0.25 || off > Math.min(treeProf.lx[0] - 4.0, -15.0)) continue;
            const hit = sampleProfileYAndSlope(treeProf.lx, treeProf.ly, off, true);
            if (hit.y < treeProf.tcy - 8.5 || Math.abs(hit.slope) > 0.95) continue;

            const scale = (0.84 + ((frac2 + k * 0.27) % 0.62)) * treeHorizonFade;
            const leanX = (frac3 - 0.5) * 0.05;
            const leanZ = (frac1 - 0.5) * 0.05;
            _dummy.position.set(treeProf.tcx + treeProf.tRightX * off, hit.y - 0.14, -treeS + treeProf.tRightZ * off);
            _dummy.rotation.set(leanX, (frac1 + k * 0.67) * Math.PI, leanZ);
            _dummy.scale.set(scale * (0.95 + (k % 2) * 0.1), scale, scale * (0.95 + (k % 2) * 0.1));
            _dummy.updateMatrix();
            emitTreeInstance(k === 1 && segIndex % 8 === 0, (frac1 + k * 0.31) % 1, (frac2 + k * 0.19) % 1);
          }
        }

        if (!skipRightTrees && treeHorizonFade > 0.04) {
          for (let k = 0; k < 3; k++) {
            const treeS = midS - (k - 1) * 7.2;
            if (nearLocalSignal(treeS, 28)) continue;
            const treeProf = k === 1 ? getMidProf() : computeTerrainCrossProfile(treeS, branchS0);
            const off = (inLocalRoad ? 43.0 : 31.0) + frac2 * 18 + k * 12.0;
            if (urbanW > 0.35 && off < 142) continue;
            if (off < treeProf.rx[0] + 4.0) continue;
            const hit = sampleProfileYAndSlope(treeProf.rx, treeProf.ry, off, false);
            if (hit.y < treeProf.tcy - 8.5 || Math.abs(hit.slope) > 0.95) continue;

            const scale = (0.84 + ((frac1 + k * 0.29) % 0.62)) * treeHorizonFade;
            const leanX = (frac2 - 0.5) * 0.05;
            const leanZ = (frac3 - 0.5) * 0.05;
            _dummy.position.set(treeProf.tcx + treeProf.tRightX * off, hit.y - 0.14, -treeS + treeProf.tRightZ * off);
            _dummy.rotation.set(leanX, (frac2 + k * 0.71) * Math.PI, leanZ);
            _dummy.scale.set(scale, scale * (0.96 + (k % 2) * 0.12), scale);
            _dummy.updateMatrix();
            emitTreeInstance(k === 0 && segIndex % 8 === 4, (frac2 + k * 0.37) % 1, (frac3 + k * 0.23) % 1);
          }
        }
      }
    }
  }

  setActiveCount(assets.treeTrunkMesh, treeIdx, true);
  setActiveCount(assets.treeCrownMesh, treeIdx, true);
  setActiveCount(assets.broadleafTrunkMesh, broadleafIdx, true);
  setActiveCount(assets.broadleafCrownMesh, broadleafIdx, true);
  setActiveCount(assets.nearTreeTrunkMesh, nearTreeIdx, true);
  setActiveCount(assets.nearTreeCrownMesh, nearTreeIdx, true);
  setActiveCount(assets.nearBroadleafTrunkMesh, nearBroadleafIdx, true);
  setActiveCount(assets.nearBroadleafCrownMesh, nearBroadleafIdx, true);

  setActiveCount(assets.delineatorMesh, delIdx);
  setActiveCount(assets.soundBarrierMesh, sbIdx);
  setActiveCount(assets.viaductPierMesh, pierIdx);
  setActiveCount(assets.emergencyBoxMesh, emergIdx);
  setActiveCount(assets.pylonMesh, pylonIdx);
  setActiveCount(assets.localPoleMesh, localPoleIdx);
  assets.localBuildingMeshes.forEach((hm, idx) => setActiveCount(hm, localHouseIdx[idx]));
  assets.localStoreMeshes.forEach((sm, idx) => setActiveCount(sm, localStoreIdx[idx]));
  assets.localStoreInteriorMeshes.forEach((sim, idx) => setActiveCount(sim, localStoreIdx[idx]));
  assets.localStoreGlassMeshes.forEach((sgm, idx) => setActiveCount(sgm, localStoreIdx[idx]));
  const computeSmoothTerrainNormals = (
    posAttr: THREE.BufferAttribute,
    normAttr: THREE.BufferAttribute,
  ) => {
    for (let r = 0; r < ROW_COUNT; r++) {
      const rPrev = r > 0 ? r - 1 : r;
      const rNext = r < ROW_COUNT - 1 ? r + 1 : r;
      for (let c = 0; c < 9; c++) {
        const cPrev = c > 0 ? c - 1 : c;
        const cNext = c < 8 ? c + 1 : c;
        const idx = r * 9 + c;
        const iC0 = r * 9 + cPrev;
        const iC1 = r * 9 + cNext;
        const iR0 = rPrev * 9 + c;
        const iR1 = rNext * 9 + c;

        const dcx = posAttr.getX(iC1) - posAttr.getX(iC0);
        const dcy = posAttr.getY(iC1) - posAttr.getY(iC0);
        const dcz = posAttr.getZ(iC1) - posAttr.getZ(iC0);

        const drx = posAttr.getX(iR1) - posAttr.getX(iR0);
        const dry = posAttr.getY(iR1) - posAttr.getY(iR0);
        const drz = posAttr.getZ(iR1) - posAttr.getZ(iR0);

        let nx = dcy * drz - dcz * dry;
        let ny = dcz * drx - dcx * drz;
        let nz = dcx * dry - dcy * drx;
        if (ny < 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-5) {
          normAttr.setXYZ(idx, nx / len, ny / len, nz / len);
        } else {
          normAttr.setXYZ(idx, 0, 1, 0);
        }
      }
    }
  };

  computeSmoothTerrainNormals(terLPos, terLNorm);
  computeSmoothTerrainNormals(terRPos, terRNorm);

  setActiveCount(assets.cityFactoryMesh, cityFacIdx, true);
  setActiveCount(assets.cityMansionMesh, cityManIdx, true);
  setActiveCount(assets.cityTowerMesh, cityTowIdx, true);
  setActiveCount(assets.catsEyeMesh, catsIdx);
  setActiveCount(assets.glarePaddleMesh, paddleIdx);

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

  let lampIdx = 0;
  if (!inLocalRoad) {
    const lampMax = getMaxCount(assets.lampPoleMesh);
    const firstLampSeg = Math.ceil((startSeg + behindPropCutoff - 1) / 8) * 8;
    for (let i = 0; i < lampMax; i++) {
      const lampS = (firstLampSeg + i * 8) * EXPRESSWAY.SEGMENT_LENGTH;
      if (lampS > maxS) break;
      if ((activeJctBranchMilestone && lampS < branchS0 + 18) || isTunnelAt(lampS)) continue;
      const lDx = roadCenterDX(lampS);
      const lLen = Math.hypot(lDx, 1);
      const lx = roadCenterX(lampS) + (1 / lLen) * EXPRESSWAY.MEDIAN_X;
      const ly = roadElevationY(lampS) + 0.5;
      const lz = -lampS + (lDx / lLen) * EXPRESSWAY.MEDIAN_X;
      const yaw = -Math.atan2(lDx, 1);
      _dummy.position.set(lx, ly, lz);
      _dummy.rotation.set(0, yaw + Math.PI, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      assets.lampPoleMesh.setMatrixAt(lampIdx, _dummy.matrix);
      assets.lampBulbMesh.setMatrixAt(lampIdx, _dummy.matrix);
      lampIdx++;
    }
  }
  setActiveCount(assets.lampPoleMesh, lampIdx);
  setActiveCount(assets.lampBulbMesh, lampIdx);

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

export function rebuildFarCitySkyline(assets: WorldSceneryAssets, playerS: number): void {
  if (getActiveIcLocal() || getActiveJctBranch()) {
    setActiveCount(assets.farCityMesh, 0);
    return;
  }

  const maxCount = getMaxCount(assets.farCityMesh);
  let idx = 0;

  // Deep far-horizon skyline (200..2650m ahead) with smooth near/far height blending to eliminate pop-in
  const stepM = 44;
  const nearAheadStart = Math.max(200, Math.floor((playerS + 200) / stepM) * stepM);
  const horizonEnd = Math.min(ROUTE_TOTAL_LENGTH_M + 550, playerS + 2650);

  for (let s = nearAheadStart; s <= horizonEnd && idx < maxCount; s += stepM) {
    const urbanW = getUrbanDensityAt(s);
    if (urbanW <= 0.05 || isTunnelAt(s)) continue;

    const horizonFade = 1 - smoothstep(playerS + 2150, playerS + 2650, s);
    if (horizonFade <= 0.02) continue;
    const outerNearRamp = smoothstep(playerS + 180, playerS + 280, s);
    const innerOverlapBlend = smoothstep(playerS + 460, playerS + 640, s);
    const urbanEase = smoothstep(0.05, 0.35, urbanW);

    const dx = roadCenterDX(s);
    const lenXZ = Math.hypot(dx, 1);
    const rX = 1 / lenXZ;
    const rZ = dx / lenXZ;
    const cx = roadCenterX(s);
    const baseY = roadElevationY(s) - 7.5;
    const yaw = -Math.atan2(dx, 1);

    const jct = getMilestoneNear(s, 450, 'jct');
    const jctDs = jct ? jct.ds : 9999;

    const hash = Math.abs(Math.sin(s * 0.137 + 1.9) * 43758.54);
    const f1 = hash - Math.floor(hash);
    const f2 = (hash * 3.17) % 1;
    const f3 = (hash * 7.41) % 1;
    const blockTheme = Math.floor(s / 140) % TOWER_BLOCK_PALETTE.length;

    const placeFarTower = (sideSign: -1 | 1, latDist: number, heightScale: number, tierVar: number, distEnv: number) => {
      if (idx >= maxCount || distEnv <= 0.02) return;
      const wX = 15 + tierVar * 12;
      const wZ = 15 + ((tierVar * 1.7) % 1) * 12;
      const hY = (24 + tierVar * 56) * heightScale * urbanEase * horizonFade * distEnv;
      const off = sideSign * latDist;
      _dummy.position.set(cx + rX * off, baseY, -s + rZ * off);
      _dummy.rotation.set(0, yaw + (tierVar > 0.5 ? Math.PI * 0.5 : 0), 0);
      _dummy.scale.set(wX, hY, wZ);
      _dummy.updateMatrix();
      assets.farCityMesh.setMatrixAt(idx, _dummy.matrix);

      const palette = tierVar > 0.42 ? TOWER_BLOCK_PALETTE : MANSION_BLOCK_PALETTE;
      const shade = 0.88 + (idx % 5) * 0.03;
      _cityTint.setHex(palette[(blockTheme + (sideSign < 0 ? 0 : 1)) % palette.length]).multiplyScalar(shade);
      assets.farCityMesh.setColorAt(idx, _cityTint);
      idx++;
    };

    const leftOuterAllowed = jctDs < -120 || jctDs > 190;
    if (leftOuterAllowed) {
      placeFarTower(-1, 142 + f1 * 95, 0.85 + f2 * 0.45, f3, outerNearRamp);
      if (innerOverlapBlend > 0.03) {
        placeFarTower(-1, 48 + f2 * 64, 0.72 + f3 * 0.42, (f1 + 0.37) % 1, innerOverlapBlend);
      }
    }

    const rightOuterAllowed = jctDs < -120 || jctDs > 430;
    if (rightOuterAllowed) {
      placeFarTower(1, 146 + f2 * 98, 0.88 + f3 * 0.48, f1, outerNearRamp);
      if (innerOverlapBlend > 0.03) {
        placeFarTower(1, 52 + f3 * 68, 0.75 + f1 * 0.45, (f2 + 0.51) % 1, innerOverlapBlend);
      }
    }
  }

  setActiveCount(assets.farCityMesh, idx, true);
}

