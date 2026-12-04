import * as THREE from 'three';

export interface FacilityTextureSet {
  facade: THREE.CanvasTexture;
  sign: THREE.CanvasTexture;
}

export interface ProceduralTexturePack {
  roadAlbedo: THREE.CanvasTexture;
  localRoadAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  roadNormalTexture: THREE.CanvasTexture;
  rampAsphaltTexture: THREE.CanvasTexture;
  rampGuideTexture: THREE.CanvasTexture;
  goreChevronTexture: THREE.CanvasTexture;
  islandGrassTexture: THREE.CanvasTexture;
  saParkingTexture: THREE.CanvasTexture;
  medianTexture: THREE.CanvasTexture;
  tunnelWallTexture: THREE.CanvasTexture;
  teaTerrainTexture: THREE.CanvasTexture;
  soundBarrierTexture: THREE.CanvasTexture;
  urbanMansionTexture: THREE.CanvasTexture;
  urbanMansionEmissive: THREE.CanvasTexture;
  urbanTowerTexture: THREE.CanvasTexture;
  urbanTowerEmissive: THREE.CanvasTexture;
  urbanFactoryTexture: THREE.CanvasTexture;
  urbanFactoryEmissive: THREE.CanvasTexture;
  farCityAlbedo: THREE.CanvasTexture;
  farCityEmissive: THREE.CanvasTexture;
  localHouseModernTexture: THREE.CanvasTexture;
  localHouseModernEmissive: THREE.CanvasTexture;
  localHouseTradTexture: THREE.CanvasTexture;
  localHouseTradEmissive: THREE.CanvasTexture;
  localHouseShopTexture: THREE.CanvasTexture;
  localHouseShopEmissive: THREE.CanvasTexture;
  localHouseHippedTexture: THREE.CanvasTexture;
  localHouseHippedEmissive: THREE.CanvasTexture;
  localHouseCubeTexture: THREE.CanvasTexture;
  localHouseCubeEmissive: THREE.CanvasTexture;
  localHouseApartTexture: THREE.CanvasTexture;
  localHouseApartEmissive: THREE.CanvasTexture;
  storeSupermarketAlbedo: THREE.CanvasTexture;
  storeSupermarketEmissive: THREE.CanvasTexture;
  storeKonbiniAlbedo: THREE.CanvasTexture;
  storeKonbiniEmissive: THREE.CanvasTexture;
  storeFamiresAlbedo: THREE.CanvasTexture;
  storeFamiresEmissive: THREE.CanvasTexture;
  storeGasStationAlbedo: THREE.CanvasTexture;
  storeGasStationEmissive: THREE.CanvasTexture;
  storeDrugstoreAlbedo: THREE.CanvasTexture;
  storeDrugstoreEmissive: THREE.CanvasTexture;
  storeInteriorAlbedo: THREE.CanvasTexture;
  storeInteriorEmissive: THREE.CanvasTexture;
  carbonTexture: THREE.CanvasTexture;
  carbonNormalTexture: THREE.CanvasTexture;
  neopasaFacadeTexture: THREE.CanvasTexture;
  neopasaSignTexture: THREE.CanvasTexture;
  facilityTextures: Record<'suruga-sa' | 'shimizu-pa' | 'shizuoka-sa' | 'kakegawa-pa' | 'hamamatsu-sa', FacilityTextureSet>;
  icTollSignTexture: THREE.CanvasTexture;
  saExitSignTexture: THREE.CanvasTexture;
  jctRampSignTexture: THREE.CanvasTexture;
  mergeWarningSignTexture: THREE.CanvasTexture;
  goreSplitSignTexture: THREE.CanvasTexture;
  tunnelNameTexture: THREE.CanvasTexture;
  speed300Sign: THREE.CanvasTexture;
  gantryCanvases: HTMLCanvasElement[];
  gantrySigns: THREE.CanvasTexture[];
  ledCanvas: HTMLCanvasElement;
  ledTexture: THREE.CanvasTexture;
  bikeDashCanvas: HTMLCanvasElement;
  bikeDashTexture: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  plateWhite: THREE.CanvasTexture;
  plateYellow: THREE.CanvasTexture;
  plateGreen: THREE.CanvasTexture;
  fujiBackdrop: THREE.CanvasTexture;
  dispose: () => void;
}

export function configureTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor: boolean,
  repeat = false,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}
