import * as THREE from 'three';
import {
  configureTexture,
  FacilityTextureSet,
  ProceduralTexturePack,
} from './textures/types';
import {
  createContactShadow,
  createGoreChevronTexture,
  createIslandGrassTexture,
  createLocalRoadAlbedo,
  createMedianTexture,
  createRampAsphaltTexture,
  createRampGuideTexture,
  createRoadAlbedo,
  createRoadNormal,
  createRoadRoughness,
  createSaParkingTexture,
  createTunnelWallTexture,
} from './textures/roadTextures';
import {
  createCarbonNormal,
  createCarbonTexture,
  createFarCityTextures,
  createFujiBackdrop,
  createLicensePlate,
  createSoundBarrierTexture,
  createTeaFieldTerrainTexture,
  createUrbanFactoryTextures,
  createUrbanMansionTextures,
  createUrbanTowerTextures,
} from './textures/environmentTextures';
import {
  createLocalHouseApartTextures,
  createLocalHouseCubeTextures,
  createLocalHouseHippedTextures,
  createLocalHouseModernTextures,
  createLocalHouseShopTextures,
  createLocalHouseTradTextures,
  createStoreDrugstoreTextures,
  createStoreFamiresTextures,
  createStoreGasStationTextures,
  createStoreInteriorTextures,
  createStoreKonbiniTextures,
  createStoreSupermarketTextures,
} from './textures/localTownTextures';
import {
  createFacilitySignTexture,
  createHamamatsuFacadeTexture,
  createKakegawaFacadeTexture,
  createNeopasaFacadeTexture,
  createNeopasaSignTexture,
  createShimizuFacadeTexture,
  createShizuokaFacadeTexture,
  createSurugaFacadeTexture,
} from './textures/facilityTextures';
import {
  createGoreSplitSignTexture,
  createIcTollSignTexture,
  createJctRampSignTexture,
  createMergeWarningSignTexture,
  createSaExitSignTexture,
  createSpeedLimit300Sign,
  createTunnelNameTexture,
  updateBikeDashCanvas,
  updateGantrySignForJctBranch,
  updateGantrySignForMilestone,
  updateLedBoardCanvas,
} from './textures/signTextures';

export type { FacilityTextureSet, ProceduralTexturePack };
export {
  updateGantrySignForJctBranch,
  updateGantrySignForMilestone,
  updateLedBoardCanvas,
  updateBikeDashCanvas,
};

export function createProceduralTexturePack(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());

  const roadAlbedo = createRoadAlbedo(maxAniso);
  const localRoadAlbedo = createLocalRoadAlbedo(maxAniso);
  const roadRoughness = createRoadRoughness(maxAniso);
  const roadNormalTexture = createRoadNormal(maxAniso);
  const rampAsphaltTexture = createRampAsphaltTexture(maxAniso);
  const rampGuideTexture = createRampGuideTexture(maxAniso);
  const goreChevronTexture = createGoreChevronTexture(maxAniso);
  const islandGrassTexture = createIslandGrassTexture(maxAniso);
  const saParkingTexture = createSaParkingTexture(maxAniso);
  saParkingTexture.repeat.set(1, 6);
  const medianTexture = createMedianTexture(maxAniso);
  const tunnelWallTexture = createTunnelWallTexture(maxAniso);
  const teaTerrainTexture = createTeaFieldTerrainTexture(maxAniso);
  teaTerrainTexture.repeat.set(3, 1);
  const soundBarrierTexture = createSoundBarrierTexture(maxAniso);
  const urbanMansion = createUrbanMansionTextures(maxAniso);
  const urbanTower = createUrbanTowerTextures(maxAniso);
  const urbanFactory = createUrbanFactoryTextures(maxAniso);
  const farCity = createFarCityTextures(maxAniso);
  const localHouseModern = createLocalHouseModernTextures(maxAniso);
  const localHouseTrad = createLocalHouseTradTextures(maxAniso);
  const localHouseShop = createLocalHouseShopTextures(maxAniso);
  const localHouseHipped = createLocalHouseHippedTextures(maxAniso);
  const localHouseCube = createLocalHouseCubeTextures(maxAniso);
  const localHouseApart = createLocalHouseApartTextures(maxAniso);
  const storeSupermarket = createStoreSupermarketTextures(maxAniso);
  const storeKonbini = createStoreKonbiniTextures(maxAniso);
  const storeFamires = createStoreFamiresTextures(maxAniso);
  const storeGasStation = createStoreGasStationTextures(maxAniso);
  const storeDrugstore = createStoreDrugstoreTextures(maxAniso);
  const storeInterior = createStoreInteriorTextures(maxAniso);
  const carbonTexture = createCarbonTexture(maxAniso);
  carbonTexture.repeat.set(4, 4);
  const carbonNormalTexture = createCarbonNormal(maxAniso);
  carbonNormalTexture.repeat.set(4, 4);
  const neopasaFacadeTexture = createNeopasaFacadeTexture(maxAniso);
  const neopasaSignTexture = createNeopasaSignTexture(maxAniso);

  const facilityTextures: Record<
    'suruga-sa' | 'shimizu-pa' | 'shizuoka-sa' | 'kakegawa-pa' | 'hamamatsu-sa',
    FacilityTextureSet
  > = {
    'suruga-sa': {
      facade: createSurugaFacadeTexture(maxAniso),
      sign: createFacilitySignTexture(
        maxAniso,
        '#0c2440',
        '#38bdf8',
        'NEOPASA 駿河湾沼津',
        '地中海リゾート・駿河湾オーシャンテラス / 給油',
      ),
    },
    'shimizu-pa': {
      facade: createShimizuFacadeTexture(maxAniso),
      sign: createFacilitySignTexture(
        maxAniso,
        '#18181b',
        '#f59e0b',
        'NEOPASA 清水 (PA)',
        'くるま旅・赤レンガ＆モータースポーツガレージ',
      ),
    },
    'shizuoka-sa': {
      facade: createShizuokaFacadeTexture(maxAniso),
      sign: createFacilitySignTexture(
        maxAniso,
        '#143321',
        '#86efac',
        'NEOPASA 静岡',
        '静岡杉ルーバー・茶畑テラス＆しずおかマルシェ',
      ),
    },
    'kakegawa-pa': {
      facade: createKakegawaFacadeTexture(maxAniso),
      sign: createFacilitySignTexture(
        maxAniso,
        '#1c241e',
        '#fde047',
        '掛川 PA (下り)',
        '茶処・和風宿場モダン休憩所（24Hコンビニ）',
      ),
    },
    'hamamatsu-sa': {
      facade: createHamamatsuFacadeTexture(maxAniso),
      sign: createFacilitySignTexture(
        maxAniso,
        '#0f172a',
        '#e2e8f0',
        'NEOPASA 浜松',
        '音楽のまち浜松・ピアノ鍵盤ファサード / 給油',
      ),
    },
  };

  const icTollSignTexture = createIcTollSignTexture(maxAniso);
  const saExitSignTexture = createSaExitSignTexture(maxAniso);
  const jctRampSignTexture = createJctRampSignTexture(maxAniso);
  const mergeWarningSignTexture = createMergeWarningSignTexture(maxAniso);
  const goreSplitSignTexture = createGoreSplitSignTexture(maxAniso);
  const tunnelNameTexture = createTunnelNameTexture(maxAniso);
  const speed300Sign = createSpeedLimit300Sign(maxAniso);

  const gantryCanvases: HTMLCanvasElement[] = [];
  const gantrySigns: THREE.CanvasTexture[] = [];
  for (let i = 0; i < 3; i++) {
    const c = document.createElement('canvas');
    c.width = 1536;
    c.height = 576;
    gantryCanvases.push(c);
    gantrySigns.push(configureTexture(new THREE.CanvasTexture(c), maxAniso, true, false));
  }

  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 1280;
  ledCanvas.height = 200;
  const ledTexture = configureTexture(new THREE.CanvasTexture(ledCanvas), maxAniso, true, false);
  updateLedBoardCanvas(ledCanvas, ledTexture, 'この先 最高速度 300km/h（ゲーム内特例）');

  const bikeDashCanvas = document.createElement('canvas');
  bikeDashCanvas.width = 768;
  bikeDashCanvas.height = 384;
  const bikeDashTexture = configureTexture(new THREE.CanvasTexture(bikeDashCanvas), maxAniso, true, false);
  updateBikeDashCanvas(bikeDashCanvas, bikeDashTexture, {
    speedKmh: 120,
    rpm: 6800,
    gear: 4,
    leanDeg: 0,
  });

  const contactShadow = createContactShadow(maxAniso);
  const plateWhite = createLicensePlate(maxAniso, '#f1f5f9', '#0f5132', '静岡 330', '30-00');
  const plateYellow = createLicensePlate(maxAniso, '#eab308', '#1e293b', '沼津 580', '86-24');
  const plateGreen = createLicensePlate(maxAniso, '#14532d', '#f1f5f9', '浜松 100', '10-48');
  const fujiBackdrop = createFujiBackdrop(maxAniso);

  return {
    roadAlbedo,
    localRoadAlbedo,
    roadRoughness,
    roadNormalTexture,
    rampAsphaltTexture,
    rampGuideTexture,
    goreChevronTexture,
    islandGrassTexture,
    saParkingTexture,
    medianTexture,
    tunnelWallTexture,
    teaTerrainTexture,
    soundBarrierTexture,
    urbanMansionTexture: urbanMansion.albedo,
    urbanMansionEmissive: urbanMansion.emissive,
    urbanTowerTexture: urbanTower.albedo,
    urbanTowerEmissive: urbanTower.emissive,
    urbanFactoryTexture: urbanFactory.albedo,
    urbanFactoryEmissive: urbanFactory.emissive,
    farCityAlbedo: farCity.albedo,
    farCityEmissive: farCity.emissive,
    localHouseModernTexture: localHouseModern.albedo,
    localHouseModernEmissive: localHouseModern.emissive,
    localHouseTradTexture: localHouseTrad.albedo,
    localHouseTradEmissive: localHouseTrad.emissive,
    localHouseShopTexture: localHouseShop.albedo,
    localHouseShopEmissive: localHouseShop.emissive,
    localHouseHippedTexture: localHouseHipped.albedo,
    localHouseHippedEmissive: localHouseHipped.emissive,
    localHouseCubeTexture: localHouseCube.albedo,
    localHouseCubeEmissive: localHouseCube.emissive,
    localHouseApartTexture: localHouseApart.albedo,
    localHouseApartEmissive: localHouseApart.emissive,
    storeSupermarketAlbedo: storeSupermarket.albedo,
    storeSupermarketEmissive: storeSupermarket.emissive,
    storeKonbiniAlbedo: storeKonbini.albedo,
    storeKonbiniEmissive: storeKonbini.emissive,
    storeFamiresAlbedo: storeFamires.albedo,
    storeFamiresEmissive: storeFamires.emissive,
    storeGasStationAlbedo: storeGasStation.albedo,
    storeGasStationEmissive: storeGasStation.emissive,
    storeDrugstoreAlbedo: storeDrugstore.albedo,
    storeDrugstoreEmissive: storeDrugstore.emissive,
    storeInteriorAlbedo: storeInterior.albedo,
    storeInteriorEmissive: storeInterior.emissive,
    carbonTexture,
    carbonNormalTexture,
    neopasaFacadeTexture,
    neopasaSignTexture,
    facilityTextures,
    icTollSignTexture,
    saExitSignTexture,
    jctRampSignTexture,
    mergeWarningSignTexture,
    goreSplitSignTexture,
    tunnelNameTexture,
    speed300Sign,
    gantryCanvases,
    gantrySigns,
    ledCanvas,
    ledTexture,
    bikeDashCanvas,
    bikeDashTexture,
    contactShadow,
    plateWhite,
    plateYellow,
    plateGreen,
    fujiBackdrop,
    dispose: () => {
      roadAlbedo.dispose();
      localRoadAlbedo.dispose();
      roadRoughness.dispose();
      roadNormalTexture.dispose();
      rampAsphaltTexture.dispose();
      rampGuideTexture.dispose();
      goreChevronTexture.dispose();
      islandGrassTexture.dispose();
      saParkingTexture.dispose();
      medianTexture.dispose();
      tunnelWallTexture.dispose();
      teaTerrainTexture.dispose();
      soundBarrierTexture.dispose();
      urbanMansion.albedo.dispose();
      urbanMansion.emissive.dispose();
      urbanTower.albedo.dispose();
      urbanTower.emissive.dispose();
      urbanFactory.albedo.dispose();
      urbanFactory.emissive.dispose();
      farCity.albedo.dispose();
      farCity.emissive.dispose();
      localHouseModern.albedo.dispose();
      localHouseModern.emissive.dispose();
      localHouseTrad.albedo.dispose();
      localHouseTrad.emissive.dispose();
      localHouseShop.albedo.dispose();
      localHouseShop.emissive.dispose();
      localHouseHipped.albedo.dispose();
      localHouseHipped.emissive.dispose();
      localHouseCube.albedo.dispose();
      localHouseCube.emissive.dispose();
      localHouseApart.albedo.dispose();
      localHouseApart.emissive.dispose();
      storeSupermarket.albedo.dispose();
      storeSupermarket.emissive.dispose();
      storeKonbini.albedo.dispose();
      storeKonbini.emissive.dispose();
      storeFamires.albedo.dispose();
      storeFamires.emissive.dispose();
      storeGasStation.albedo.dispose();
      storeGasStation.emissive.dispose();
      storeDrugstore.albedo.dispose();
      storeDrugstore.emissive.dispose();
      storeInterior.albedo.dispose();
      storeInterior.emissive.dispose();
      carbonTexture.dispose();
      carbonNormalTexture.dispose();
      neopasaFacadeTexture.dispose();
      neopasaSignTexture.dispose();
      Object.values(facilityTextures).forEach((f) => {
        f.facade.dispose();
        f.sign.dispose();
      });
      icTollSignTexture.dispose();
      saExitSignTexture.dispose();
      jctRampSignTexture.dispose();
      mergeWarningSignTexture.dispose();
      goreSplitSignTexture.dispose();
      tunnelNameTexture.dispose();
      speed300Sign.dispose();
      gantrySigns.forEach((g) => g.dispose());
      ledTexture.dispose();
      bikeDashTexture.dispose();
      contactShadow.dispose();
      plateWhite.dispose();
      plateYellow.dispose();
      plateGreen.dispose();
      fujiBackdrop.dispose();
    },
  };
}
