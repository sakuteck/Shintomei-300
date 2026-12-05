import * as THREE from 'three';
import { EXPRESSWAY, RouteMilestone } from './constants';
import { GraphicsSettings } from '../types/game';
import {
  ProceduralTexturePack,
  updateGantrySignForJctBranch,
  updateGantrySignForMilestone,
  updateLedBoardCanvas,
} from './textures';
import { CollisionVfxSystem } from './world/collisionVfx';
import { rebuildFarCitySkyline, rebuildWorldRibbons } from './world/ribbonBuilder';
import {
  getActiveJctBranch,
  getJctBranchEndS,
  getNextMilestoneAhead,
  roadCenterDX,
  roadCenterX,
  roadElevationDY,
  roadElevationY,
  sampleJctOverpassWorld,
  setActiveIcLocalState,
  setActiveJctBranchState,
} from './world/routeGeometry';
import {
  WorldSceneryAssets,
  createWorldSceneryAssets,
  disposeWorldSceneryAssets,
} from './world/sceneryBuilders';
import { AtmosphereSystem, AtmosphereWeatherInput } from './world/skyAndAtmosphere';

export type { JctBranchAnchor, FacilityProfile } from './world/routeGeometry';
export {
  getActiveJctBranch,
  getJctBranchStartS,
  getJctBranchEndS,
  getActiveIcLocal,
  getIcLocalStartS,
  getIcLocalEndS,
  getIcLocalSignalInfo,
  isIcLocalCurbGap,
  isIcLocalCurbGapSide,
  roadCenterX,
  roadCenterDX,
  roadElevationY,
  roadElevationDY,
  getMilestoneNear,
  getNextMilestoneAhead,
  getFacilityProfileAt,
  getJctCurveLength,
  sampleJctOverpassWorld,
  getSurfaceElevationAt,
  getSurfaceSlopeAt,
  getOffMainlineBounds,
  getUrbanDensityAt,
  isTunnelAt,
} from './world/routeGeometry';

export class HighwayWorld {
  private textures: ProceduralTexturePack;
  private isSoftwareGl: boolean;
  private scenery: WorldSceneryAssets;
  private atmosphere: AtmosphereSystem;
  private collisionVfx: CollisionVfxSystem;

  private particlesEnabled = false;
  private dynamicLightsEnabled = false;
  private lastBaseSeg = Number.NaN;
  private lastFarCityBucket = Number.NaN;
  private ledMessageTimer = 0;
  private ledMessageIdx = 0;
  private elapsedTime = 0;

  constructor(scene: THREE.Scene, textures: ProceduralTexturePack, isSoftwareGl: boolean) {
    this.textures = textures;
    this.isSoftwareGl = isSoftwareGl;
    this.atmosphere = new AtmosphereSystem(scene, textures);
    this.scenery = createWorldSceneryAssets(scene, textures, isSoftwareGl);
    this.collisionVfx = new CollisionVfxSystem(scene, isSoftwareGl);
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
    this.collisionVfx.emitBurst(
      x,
      y,
      z,
      normalX,
      normalZ,
      vehicleSpeedMs,
      severity,
      kind,
      isScraping,
      this.particlesEnabled,
      this.dynamicLightsEnabled,
    );
  }

  public setJctBranch(
    milestone: RouteMilestone | null,
    exitPose?: { x: number; y: number; z: number; fwdX: number; fwdY: number; fwdZ: number },
  ): void {
    setActiveIcLocalState(null, null);
    this.scenery.roadMaterial.map = this.textures.roadAlbedo;
    this.scenery.roadMaterial.needsUpdate = true;
    this.scenery.oncomingMesh.visible = true;
    this.scenery.medianMesh.visible = true;
    this.scenery.glarePaddleMesh.visible = true;
    this.scenery.localPoleMesh.visible = false;
    for (const hm of this.scenery.localBuildingMeshes) hm.visible = false;
    for (const sm of this.scenery.localStoreMeshes) sm.visible = false;
    for (const sim of this.scenery.localStoreInteriorMeshes) sim.visible = false;
    for (const sgm of this.scenery.localStoreGlassMeshes) sgm.visible = false;
    for (const pc of this.scenery.localParkedCarPool) pc.rig.root.visible = false;
    for (const s of this.scenery.localSignalPool) s.visible = false;

    const branchSeed = milestone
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
      const anchor = {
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
      setActiveJctBranchState(milestone, branchSeed, anchor);
      this.scenery.gantries.forEach((g, idx) => {
        g.group.visible = true;
        g.sPos = anchor.s0 + 320 + idx * EXPRESSWAY.GANTRY_INTERVAL_M;
        g.lastBucket = -1;
        g.lastMilestoneId = '';
      });
    } else {
      setActiveJctBranchState(null, 0, null);
      this.scenery.gantries.forEach((g, idx) => {
        g.group.visible = true;
        g.sPos = 260 + idx * EXPRESSWAY.GANTRY_INTERVAL_M;
        g.lastBucket = -1;
        g.lastMilestoneId = '';
      });
    }

    for (const jctKey of ['jct-3way', 'jct-4way'] as const) {
      const jctPool = this.scenery.facilityPools.get(jctKey);
      if (jctPool) {
        for (const grp of jctPool) {
          if (grp.userData.preBranchExtension) {
            (grp.userData.preBranchExtension as THREE.Group).visible = !milestone;
          }
        }
      }
    }

    this.lastBaseSeg = Number.NaN;
    this.lastFarCityBucket = Number.NaN;
  }

  public setIcLocalBranch(
    milestone: RouteMilestone | null,
    exitPose?: { x: number; y: number; z: number; fwdX: number; fwdY: number; fwdZ: number },
  ): void {
    setActiveJctBranchState(null, 0, null);

    if (milestone && exitPose) {
      const safeFwdZ = Math.min(-0.3, exitPose.fwdZ);
      const anchor = {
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
      setActiveIcLocalState(milestone, anchor);
      this.scenery.roadMaterial.map = this.textures.localRoadAlbedo;
      this.scenery.roadMaterial.needsUpdate = true;
      this.scenery.oncomingMesh.visible = false;
      this.scenery.medianMesh.visible = false;
      this.scenery.glarePaddleMesh.visible = false;
      this.scenery.localPoleMesh.visible = true;
      for (const hm of this.scenery.localBuildingMeshes) hm.visible = true;
      for (const sm of this.scenery.localStoreMeshes) sm.visible = true;
      for (const sim of this.scenery.localStoreInteriorMeshes) sim.visible = true;
      for (const sgm of this.scenery.localStoreGlassMeshes) sgm.visible = true;
      for (const g of this.scenery.gantries) g.group.visible = false;
      this.scenery.lampPoleMesh.visible = false;
      this.scenery.lampBulbMesh.visible = false;
    } else {
      setActiveIcLocalState(null, null);
      this.scenery.roadMaterial.map = this.textures.roadAlbedo;
      this.scenery.roadMaterial.needsUpdate = true;
      this.scenery.oncomingMesh.visible = true;
      this.scenery.medianMesh.visible = true;
      this.scenery.glarePaddleMesh.visible = true;
      this.scenery.localPoleMesh.visible = false;
      for (const hm of this.scenery.localBuildingMeshes) hm.visible = false;
      for (const sm of this.scenery.localStoreMeshes) sm.visible = false;
      for (const sim of this.scenery.localStoreInteriorMeshes) sim.visible = false;
      for (const sgm of this.scenery.localStoreGlassMeshes) sgm.visible = false;
      for (const pc of this.scenery.localParkedCarPool) pc.rig.root.visible = false;
      for (const s of this.scenery.localSignalPool) s.visible = false;
      this.scenery.gantries.forEach((g, idx) => {
        g.group.visible = true;
        g.sPos = 260 + idx * EXPRESSWAY.GANTRY_INTERVAL_M;
        g.lastBucket = -1;
        g.lastMilestoneId = '';
      });
    }

    for (const jctKey of ['jct-3way', 'jct-4way'] as const) {
      const jctPool = this.scenery.facilityPools.get(jctKey);
      if (jctPool) {
        for (const grp of jctPool) {
          if (grp.userData.preBranchExtension) {
            (grp.userData.preBranchExtension as THREE.Group).visible = true;
          }
        }
      }
    }

    this.lastBaseSeg = Number.NaN;
    this.lastFarCityBucket = Number.NaN;
  }

  public forceRebuild(): void {
    this.lastBaseSeg = Number.NaN;
    this.lastFarCityBucket = Number.NaN;
  }

  public update(
    playerS: number,
    playerLaneOffset: number,
    playerSpeedMs: number,
    dt: number,
    fx: GraphicsSettings,
    weatherParams: AtmosphereWeatherInput,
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
      rebuildWorldRibbons(this.scenery, baseSeg);
    }

    const farBucket = Math.floor(playerS / 15);
    if (farBucket !== this.lastFarCityBucket) {
      this.lastFarCityBucket = farBucket;
      rebuildFarCitySkyline(this.scenery, playerS);
    }

    const activeJctBranch = getActiveJctBranch();
    if (!this.scenery.localPoleMesh.visible) {
      for (let i = 0; i < this.scenery.gantries.length; i++) {
        const g = this.scenery.gantries[i];
        if (g.sPos > playerS - 10) {
          if (activeJctBranch) {
            const remainingM = Math.max(0, getJctBranchEndS() - g.sPos);
            const bucket = Math.max(0, Math.round(remainingM / 50));
            if (g.lastMilestoneId !== activeJctBranch.id || g.lastBucket !== bucket) {
              g.lastMilestoneId = activeJctBranch.id;
              g.lastBucket = bucket;
              updateGantrySignForJctBranch(
                this.textures.gantryCanvases[i % this.textures.gantryCanvases.length],
                this.textures.gantrySigns[i % this.textures.gantrySigns.length],
                activeJctBranch,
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

    const lightningFlash = extraFx?.lightningFlash ?? 0;
    const crosswindNorm = extraFx?.crosswindNorm ?? 0;
    const poseYaw = extraFx?.carYaw ?? -Math.atan2(roadCenterDX(playerS), 1);
    const posePitch = extraFx?.carPitch ?? Math.atan(roadElevationDY(playerS));

    this.atmosphere.update(
      playerS,
      playerLaneOffset,
      playerSpeedMs,
      dt,
      this.elapsedTime,
      useSkyTerrain,
      useParticles,
      useDynamicLights,
      weatherParams,
      lightningFlash,
      crosswindNorm,
      poseYaw,
      posePitch,
    );

    this.scenery.roadShaderUniforms.uUltraRoadTime.value = this.elapsedTime;
    this.scenery.roadShaderUniforms.uUltraRoadRain.value = weatherParams.rainAmount;
    this.scenery.roadShaderUniforms.uUltraRoadFx.value = useRoadPuddles ? 1.0 : 0.0;
    this.scenery.terrainShaderUniforms.uUltraTerrainFx.value = useSkyTerrain && !this.isSoftwareGl ? 1.0 : 0.0;

    const isRoadWet = useRoadPuddles && weatherParams.rainAmount > 0.04;
    if (isRoadWet) {
      this.scenery.roadMaterial.clearcoat = Math.min(0.96, weatherParams.rainAmount * 0.96);
      this.scenery.roadMaterial.clearcoatRoughness = THREE.MathUtils.lerp(0.28, 0.07, weatherParams.rainAmount);
      this.scenery.roadMaterial.roughness = THREE.MathUtils.lerp(
        weatherParams.asphaltRoughness,
        0.16,
        weatherParams.rainAmount * 0.68,
      );
      this.scenery.roadMaterial.envMapIntensity = THREE.MathUtils.lerp(
        weatherParams.asphaltEnvIntensity,
        1.32,
        weatherParams.rainAmount,
      );
      this.scenery.guardrailMat.envMapIntensity = 0.65 + weatherParams.rainAmount * 0.48;
    } else {
      this.scenery.roadMaterial.clearcoat = 0.0;
      this.scenery.roadMaterial.roughness = weatherParams.asphaltRoughness;
      this.scenery.roadMaterial.envMapIntensity = weatherParams.asphaltEnvIntensity;
      this.scenery.guardrailMat.envMapIntensity = 0.35;
    }

    const reflectorGlow = Math.max(
      weatherParams.lampIntensity,
      weatherParams.tunnelBlend,
      weatherParams.rainAmount * 0.65,
    );
    this.scenery.catsEyeMat.emissiveIntensity = 0.45 + reflectorGlow * (fx.bloom ? 1.95 : 0.95);
    this.scenery.delMat.emissiveIntensity = 0.35 + reflectorGlow * (fx.bloom ? 1.55 : 0.8);

    this.scenery.lampBulbMat.emissiveIntensity = weatherParams.lampIntensity * (fx.bloom ? 4.2 : 3.0);

    const nightGlow = THREE.MathUtils.clamp(weatherParams.lampIntensity, 0, 1.2);
    const buildingBloomBoost = fx.bloom ? 1.0 : 0.78;
    (this.scenery.cityMansionMesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
      nightGlow * 1.32 * buildingBloomBoost;
    (this.scenery.cityTowerMesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
      nightGlow * 1.44 * buildingBloomBoost;
    (this.scenery.cityFactoryMesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
      nightGlow * 0.92 * buildingBloomBoost;
    this.scenery.farCityMat.emissiveIntensity = nightGlow * 1.28 * buildingBloomBoost;

    if (this.scenery.localPoleMesh.visible) {
      const houseGlow = nightGlow * 1.32 * buildingBloomBoost;
      for (const hm of this.scenery.localBuildingMeshes) {
        (hm.material as THREE.MeshStandardMaterial).emissiveIntensity = houseGlow;
      }
      for (const cm of this.scenery.crossHouseMats) {
        cm.emissiveIntensity = houseGlow;
      }
      const storeGlow = 0.04 + nightGlow * (fx.bloom ? 1.35 : 1.05);
      for (const sm of this.scenery.localStoreMeshes) {
        (sm.material as THREE.MeshStandardMaterial).emissiveIntensity = storeGlow;
      }
      if (this.scenery.localStoreInteriorMeshes.length > 0) {
        const interiorMat = this.scenery.localStoreInteriorMeshes[0].material as THREE.MeshStandardMaterial;
        interiorMat.emissiveIntensity = 0.56 + nightGlow * (fx.bloom ? 0.65 : 0.48);
      }
    }

    this.ledMessageTimer += dt;
    if (this.ledMessageTimer > 6.5 && ledMessages.length > 0) {
      this.ledMessageTimer = 0;
      this.ledMessageIdx = (this.ledMessageIdx + 1) % ledMessages.length;
      updateLedBoardCanvas(this.textures.ledCanvas, this.textures.ledTexture, ledMessages[this.ledMessageIdx]);
    }

    this.collisionVfx.step(dt, useDynamicLights);
  }

  public dispose(): void {
    this.atmosphere.dispose();
    this.collisionVfx.dispose();
    disposeWorldSceneryAssets(this.scenery);
  }
}
