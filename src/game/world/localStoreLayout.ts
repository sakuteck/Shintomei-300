export type LocalStoreType = 0 | 1 | 2 | 3 | 4;

export interface LocalStoreSlot {
  uCenter: number;
  side: -1 | 1;
  type: LocalStoreType;
  halfSpanZ: number;
}

export interface StoreParkedCarDef {
  locX: number;
  locZ: number;
  rotY: number;
  kind: 'kei' | 'sedan' | 'sports' | 'truck';
  colorHex: number;
}

export interface StoreColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface StoreInteriorSpec {
  nameJa: string;
  categoryJa: string;
  lotHalfZ: number;
  lotFrontX: number;
  backWallX: number;
  facadeX: number;
  sideWallHalfZ: number;
  doorHalfZ: number;
  doorHeightY: number;
  ceilingY: number;
  parkedCars: StoreParkedCarDef[];
  colliders: StoreColliderBox[];
}

export const LOCAL_STORE_SLOTS: readonly LocalStoreSlot[] = [
  // Block 1 (IC Gateway & Commercial Strip before Signal 1 @ 330m)
  { uCenter: 72, side: -1, type: 3, halfSpanZ: 14 },
  { uCenter: 68, side: 1, type: 1, halfSpanZ: 12 },
  { uCenter: 152, side: 1, type: 2, halfSpanZ: 14 },
  { uCenter: 185, side: -1, type: 0, halfSpanZ: 19 },
  { uCenter: 242, side: 1, type: 4, halfSpanZ: 16 },

  // Block 2 (Mid-Corridor Suburban Town & Retail between Signal 1 @ 330m and Signal 2 @ 670m)
  { uCenter: 420, side: -1, type: 1, halfSpanZ: 12 },
  { uCenter: 485, side: 1, type: 2, halfSpanZ: 14 },
  { uCenter: 540, side: -1, type: 4, halfSpanZ: 16 },

  // Block 3 (Route Terminus Retail Hub between Signal 2 @ 670m and Signal 3 @ 1000m)
  { uCenter: 775, side: -1, type: 3, halfSpanZ: 14 },
  { uCenter: 815, side: 1, type: 0, halfSpanZ: 19 },
  { uCenter: 890, side: -1, type: 1, halfSpanZ: 12 },
];

export const STORE_INTERIOR_SPECS: Record<LocalStoreType, StoreInteriorSpec> = {
  // 0: Large Roadside Supermarket / Home Center (30m wide, huge open central drive-in entrance)
  0: {
    nameJa: '富士フードガーデン',
    categoryJa: '大型スーパー',
    lotHalfZ: 14.8,
    lotFrontX: 15.0,
    backWallX: -13.6,
    facadeX: 0.4,
    sideWallHalfZ: 13.7,
    doorHalfZ: 4.1,
    doorHeightY: 4.1,
    ceilingY: 6.6,
    parkedCars: [
      { locX: 10.6, locZ: -10.8, rotY: Math.PI * 0.5, kind: 'sedan', colorHex: 0xf1f5f9 },
      { locX: 10.6, locZ: -6.8, rotY: -Math.PI * 0.5, kind: 'kei', colorHex: 0x334155 },
      { locX: 10.6, locZ: 6.8, rotY: Math.PI * 0.5, kind: 'sedan', colorHex: 0x1d4ed8 },
      { locX: 10.6, locZ: 10.8, rotY: -Math.PI * 0.5, kind: 'sports', colorHex: 0xb91c1c },
    ],
    colliders: [
      // Rear refrigerated wall + structural back wall
      { minX: -14.4, maxX: -11.4, minZ: -14.0, maxZ: 14.0 },
      // Left & right outer building walls
      { minX: -14.2, maxX: 0.8, minZ: -14.2, maxZ: -13.2 },
      { minX: -14.2, maxX: 0.8, minZ: 13.2, maxZ: 14.2 },
      // Front glass walls flanking 8.2m wide open sliding doors (|Z| < 4.1 is OPEN)
      { minX: 0.05, maxX: 0.75, minZ: -14.0, maxZ: -4.1 },
      { minX: 0.05, maxX: 0.75, minZ: 4.1, maxZ: 14.0 },
      // Left & right shopping gondola + checkout register wings (leaving 9m wide clear central hall!)
      { minX: -10.6, maxX: -0.7, minZ: -13.1, maxZ: -4.65 },
      { minX: -10.6, maxX: -0.7, minZ: 4.65, maxZ: 13.1 },
      // Exterior shopping cart shelter + roadside pylon pole
      { minX: 1.0, maxX: 3.1, minZ: -13.1, maxZ: -8.0 },
      { minX: 12.9, maxX: 14.3, minZ: -12.6, maxZ: -10.6 },
    ],
  },

  // 1: 24H Convenience Store (18.4m wide)
  1: {
    nameJa: '24H 富士マート',
    categoryJa: 'コンビニ',
    lotHalfZ: 9.1,
    lotFrontX: 15.0,
    backWallX: -4.2,
    facadeX: 5.2,
    sideWallHalfZ: 8.0,
    doorHalfZ: 3.1,
    doorHeightY: 3.6,
    ceilingY: 4.4,
    parkedCars: [
      { locX: 10.2, locZ: -5.8, rotY: Math.PI * 0.5, kind: 'kei', colorHex: 0xe2e8f0 },
      { locX: 10.2, locZ: 5.8, rotY: -Math.PI * 0.5, kind: 'sedan', colorHex: 0x0f172a },
    ],
    colliders: [
      // Rear beverage cooler wall
      { minX: -4.7, maxX: -2.9, minZ: -8.3, maxZ: 8.3 },
      // Left & right side walls
      { minX: -4.5, maxX: 5.5, minZ: -8.35, maxZ: -7.7 },
      { minX: -4.5, maxX: 5.5, minZ: 7.7, maxZ: 8.35 },
      // Front glass walls flanking 6.2m wide open automatic door
      { minX: 4.9, maxX: 5.5, minZ: -8.2, maxZ: -3.1 },
      { minX: 4.9, maxX: 5.5, minZ: 3.1, maxZ: 8.2 },
      // Left checkout counter & right snack shelves (center |Z| < 3.4 clear!)
      { minX: -2.2, maxX: 4.1, minZ: -7.6, maxZ: -3.5 },
      { minX: -2.2, maxX: 4.1, minZ: 3.5, maxZ: 7.6 },
      // Roadside pole sign base
      { minX: 13.2, maxX: 14.3, minZ: 6.6, maxZ: 7.8 },
    ],
  },

  // 2: Family Restaurant (21m wide)
  2: {
    nameJa: 'ファミレス 駿河亭',
    categoryJa: 'ファミレス',
    lotHalfZ: 10.4,
    lotFrontX: 15.0,
    backWallX: -6.2,
    facadeX: 4.2,
    sideWallHalfZ: 8.6,
    doorHalfZ: 3.0,
    doorHeightY: 3.6,
    ceilingY: 4.5,
    parkedCars: [
      { locX: 9.8, locZ: -7.0, rotY: Math.PI * 0.5, kind: 'sedan', colorHex: 0x475569 },
      { locX: 9.8, locZ: 7.0, rotY: -Math.PI * 0.5, kind: 'kei', colorHex: 0xf8fafc },
    ],
    colliders: [
      // Back kitchen counter & drink bar
      { minX: -6.7, maxX: -4.3, minZ: -8.9, maxZ: 8.9 },
      // Left & right exterior walls
      { minX: -6.5, maxX: 4.5, minZ: -9.0, maxZ: -8.35 },
      { minX: -6.5, maxX: 4.5, minZ: 8.35, maxZ: 9.0 },
      // Front glass walls flanking 6.0m wide open vestibule entry
      { minX: 3.9, maxX: 4.5, minZ: -8.8, maxZ: -3.0 },
      { minX: 3.9, maxX: 4.5, minZ: 3.0, maxZ: 8.8 },
      // Left & right booth dining seating bays (center atrium aisle |Z| < 3.4 clear!)
      { minX: -3.8, maxX: 3.4, minZ: -8.2, maxZ: -3.45 },
      { minX: -3.8, maxX: 3.4, minZ: 3.45, maxZ: 8.2 },
      // Pylon pole sign
      { minX: 13.1, maxX: 14.3, minZ: -9.1, maxZ: -7.9 },
    ],
  },

  // 3: Roadside Self-Serve Gas Station (22m wide: drive-through canopy forecourt + enterable service shop)
  3: {
    nameJa: 'FUJI OIL セルフ24H',
    categoryJa: 'ガソリンスタンド',
    lotHalfZ: 10.9,
    lotFrontX: 15.0,
    backWallX: -10.5,
    facadeX: -1.6,
    sideWallHalfZ: 8.8,
    doorHalfZ: 3.2,
    doorHeightY: 4.1,
    ceilingY: 4.8,
    parkedCars: [
      { locX: 5.5, locZ: 2.3, rotY: 0, kind: 'sedan', colorHex: 0xf1f5f9 },
    ],
    colliders: [
      // 3 Fuel Pump Islands under forecourt canopy (wide drive-through lanes at Z = -2.4 and +2.4)
      { minX: 6.9, maxX: 8.7, minZ: -6.0, maxZ: -3.7 },
      { minX: 6.9, maxX: 8.7, minZ: -1.1, maxZ: 1.1 },
      { minX: 6.9, maxX: 8.7, minZ: 3.7, maxZ: 6.0 },
      // Rear service building back & side walls
      { minX: -11.0, maxX: -9.4, minZ: -9.1, maxZ: 9.1 },
      { minX: -10.8, maxX: -1.3, minZ: -9.1, maxZ: -8.45 },
      { minX: -10.8, maxX: -1.3, minZ: 8.45, maxZ: 9.1 },
      // Service building front wall flanking 6.4m wide open bay portal
      { minX: -1.9, maxX: -1.3, minZ: -9.0, maxZ: -3.2 },
      { minX: -1.9, maxX: -1.3, minZ: 3.2, maxZ: 9.0 },
      // Left tool bench / lift column & right waiting lounge counter inside shop
      { minX: -9.1, maxX: -2.3, minZ: -8.3, maxZ: -3.8 },
      { minX: -9.1, maxX: -2.3, minZ: 3.8, maxZ: 8.3 },
      // Price totem signboard
      { minX: 13.0, maxX: 14.3, minZ: 7.7, maxZ: 10.6 },
    ],
  },

  // 4: Roadside Drugstore (25m wide)
  4: {
    nameJa: 'クスリの富士ドラッグ',
    categoryJa: 'ドラッグストア',
    lotHalfZ: 12.4,
    lotFrontX: 15.0,
    backWallX: -8.8,
    facadeX: 3.2,
    sideWallHalfZ: 11.4,
    doorHalfZ: 3.5,
    doorHeightY: 3.8,
    ceilingY: 5.5,
    parkedCars: [
      { locX: 10.0, locZ: -8.4, rotY: Math.PI * 0.5, kind: 'kei', colorHex: 0x0284c7 },
      { locX: 10.0, locZ: 8.4, rotY: -Math.PI * 0.5, kind: 'sedan', colorHex: 0xdcdfe3 },
    ],
    colliders: [
      // Rear pharmacy counter & dispensing station
      { minX: -9.3, maxX: -7.1, minZ: -11.7, maxZ: 11.7 },
      // Left & right side walls
      { minX: -9.1, maxX: 3.5, minZ: -11.8, maxZ: -11.1 },
      { minX: -9.1, maxX: 3.5, minZ: 11.1, maxZ: 11.8 },
      // Front glass walls flanking 7.0m wide open sliding doors
      { minX: 2.9, maxX: 3.5, minZ: -11.6, maxZ: -3.5 },
      { minX: 2.9, maxX: 3.5, minZ: 3.5, maxZ: 11.6 },
      // Left & right retail shelves + front checkout counter
      { minX: -6.6, maxX: 2.3, minZ: -10.9, maxZ: -4.1 },
      { minX: -6.6, maxX: 2.3, minZ: 4.1, maxZ: 10.9 },
      // Roadside pylon sign
      { minX: 13.1, maxX: 14.3, minZ: -11.8, maxZ: -8.6 },
    ],
  },
};

export function getStoreAnchorOffset(side: -1 | 1): number {
  return side < 0 ? -22.95 : 22.45;
}

export function roadToStoreLocal(
  slot: LocalStoreSlot,
  uLocal: number,
  laneOffset: number,
): { locX: number; locZ: number } {
  const anchorOff = getStoreAnchorOffset(slot.side);
  return {
    locX: -slot.side * (laneOffset - anchorOff),
    locZ: slot.side * (uLocal - slot.uCenter),
  };
}

export function storeLocalToRoad(
  slot: LocalStoreSlot,
  locX: number,
  locZ: number,
): { uLocal: number; laneOffset: number } {
  const anchorOff = getStoreAnchorOffset(slot.side);
  return {
    uLocal: slot.uCenter + slot.side * locZ,
    laneOffset: anchorOff - slot.side * locX,
  };
}

export function findStoreSlotByUAndSide(
  uLocal: number,
  side: -1 | 1,
  padZ = 0,
): LocalStoreSlot | null {
  for (let i = 0; i < LOCAL_STORE_SLOTS.length; i++) {
    const sl = LOCAL_STORE_SLOTS[i];
    if (sl.side === side && Math.abs(uLocal - sl.uCenter) <= sl.halfSpanZ + padZ) {
      return sl;
    }
  }
  return null;
}

export function isLocalRoadStoreApron(uLocal: number, side: -1 | 1): boolean {
  for (let i = 0; i < LOCAL_STORE_SLOTS.length; i++) {
    const sl = LOCAL_STORE_SLOTS[i];
    if (sl.side === side && Math.abs(uLocal - sl.uCenter) < sl.halfSpanZ - 1.1) {
      return true;
    }
  }
  return false;
}
