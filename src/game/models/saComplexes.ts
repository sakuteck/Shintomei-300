import * as THREE from 'three';
import { PARKING_BAY_COORDS } from '../constants';
import { ProceduralTexturePack } from '../textures';
import {
  addEvChargerStation,
  addFuelStation,
  addPlayerParkingBay,
  addPlazaParkedVehicles,
  addSaExitGate,
  createPalmTree,
  createParkedMotorcycleMesh,
  createParkedVehicleMesh,
} from './saProps';

// 1. NEOPASA 駿河湾沼津 (SA): 地中海リゾート風・駿河湾展望テラス＆鐘の広場・アーチ列柱・EVスタンド
export function createSurugaSaComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const fTex = textures.facilityTextures['suruga-sa'];

  // Suruga Bay Ocean Vista + horizon glint strip
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0369a1,
    roughness: 0.16,
    metalness: 0.58,
    envMapIntensity: 0.9,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(580, 1200), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-355, -32, 0);
  group.add(ocean);

  const shoalMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.22,
    metalness: 0.35,
    transparent: true,
    opacity: 0.36,
  });
  const shoal = new THREE.Mesh(new THREE.PlaneGeometry(46, 1200), shoalMat);
  shoal.rotation.x = -Math.PI / 2;
  shoal.position.set(-92, -31.8, 0);
  group.add(shoal);

  // Coastal retaining wall, cliff outcrops & sunlit boardwalk promenade
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const terraceWall = new THREE.Mesh(new THREE.BoxGeometry(24, 4.4, 180), wallMat);
  terraceWall.position.set(-57.5, -2.1, 0);
  group.add(terraceWall);

  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.94 });
  const cliffGeo = new THREE.DodecahedronGeometry(6.5, 1);
  for (let cz = -80; cz <= 80; cz += 20) {
    const rock = new THREE.Mesh(cliffGeo, cliffMat);
    rock.scale.set(1.4, 1.2, 2.2);
    rock.position.set(-72, -16 - Math.abs(Math.sin(cz * 0.2)) * 4, cz);
    group.add(rock);
  }

  const deckMat = new THREE.MeshStandardMaterial({ color: 0xdfd2be, roughness: 0.8 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(24.5, 0.42, 180), deckMat);
  deck.position.set(-57.5, 0.16, 0);
  group.add(deck);

  const timberDeckMat = new THREE.MeshStandardMaterial({ color: 0x92623a, roughness: 0.78 });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 174), timberDeckMat);
  boardwalk.position.set(-66.4, 0.4, 0);
  group.add(boardwalk);

  // Scenic ocean overlook timber/steel railing along X = -68.5
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.68 });
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 178), railMat);
  railTop.position.set(-68.5, 1.38, 0);
  group.add(railTop);
  const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 178), railMat);
  railMid.position.set(-68.5, 0.92, 0);
  group.add(railMid);
  for (let rz = -84; rz <= 84; rz += 10.5) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.25, 0.2), railMat);
    post.position.set(-68.5, 0.78, rz);
    group.add(post);
  }

  // Mediterranean Stucco Terminal Building with Arched Colonnade & Terracotta Eaves
  const facadeMat = new THREE.MeshStandardMaterial({
    map: fTex.facade,
    emissive: 0x451a03,
    emissiveMap: fTex.facade,
    emissiveIntensity: 0.36,
    roughness: 0.42,
  });
  const stuccoMat = new THREE.MeshStandardMaterial({ color: 0xeee6d8, roughness: 0.76 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb85227, roughness: 0.58 });
  const glassCanopyMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.48,
  });

  const building = new THREE.Mesh(new THREE.BoxGeometry(12, 7.2, 88), [
    facadeMat,
    stuccoMat,
    stuccoMat,
    stuccoMat,
    stuccoMat,
    stuccoMat,
  ]);
  building.position.set(-55, 3.6, 0);
  group.add(building);

  // Physical Arched Mediterranean Arcade Colonnade facing plaza
  for (let az = -40; az <= 40; az += 8) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 6.2, 12), stuccoMat);
    col.position.set(-48.4, 3.1, az);
    group.add(col);

    if (az < 40) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.28, 8, 16, Math.PI), stuccoMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(-48.4, 3.5, az + 4.0);
      group.add(arch);
    }
  }

  // Glazed glass atrium entrance canopy + terracotta cornice
  const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 24), glassCanopyMat);
  entranceCanopy.position.set(-46.8, 4.1, 0);
  entranceCanopy.rotation.z = -0.08;
  group.add(entranceCanopy);

  // Two-tier hipped terracotta roof
  const roofLower = new THREE.Mesh(new THREE.ConeGeometry(11.6, 3.4, 4), terracottaMat);
  roofLower.rotation.y = Math.PI / 4;
  roofLower.scale.set(1.06, 1.0, 6.4);
  roofLower.position.set(-55, 8.9, 0);
  group.add(roofLower);

  const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.2, 4), terracottaMat);
  roofUpper.rotation.y = Math.PI / 4;
  roofUpper.scale.set(1.0, 1.0, 4.6);
  roofUpper.position.set(-55, 10.6, 0);
  group.add(roofUpper);

  // Multi-Tier Bell Observation Tower ("鐘の広場") with open Belfry & Suspended Bronze Bell
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 11.8, 4.6), stuccoMat);
  towerBase.position.set(-48.5, 5.9, 0);
  group.add(towerBase);

  for (const [cx, cz] of [
    [-46.6, -1.9],
    [-46.6, 1.9],
    [-50.4, -1.9],
    [-50.4, 1.9],
  ]) {
    const belfryCol = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 10), stuccoMat);
    belfryCol.position.set(cx, 13.7, cz);
    group.add(belfryCol);
  }

  const bronzeBell = new THREE.Mesh(
    new THREE.ConeGeometry(0.68, 1.1, 16),
    new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.82, roughness: 0.28 }),
  );
  bronzeBell.position.set(-48.5, 13.9, 0);
  group.add(bronzeBell);

  const towerCap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.1, 4), terracottaMat);
  towerCap.rotation.y = Math.PI / 4;
  towerCap.position.set(-48.5, 17.15, 0);
  group.add(towerCap);

  const clockRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.08, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.65, roughness: 0.35 }),
  );
  clockRing.rotation.y = Math.PI / 2;
  clockRing.position.set(-46.15, 10.2, 0);
  group.add(clockRing);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.16, 24),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.4 }),
  );
  clockFace.rotation.y = Math.PI / 2;
  clockFace.position.set(-46.18, 10.2, 0);
  group.add(clockFace);

  // Café Resort Parasols & Flower Planters on Promenade
  const umbrellaMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55 });
  for (const uz of [-28, -16, 16, 28]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), tableMat);
    pole.position.set(-46.4, 1.55, uz);
    group.add(pole);

    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.55, 8), umbrellaMat);
    canopy.position.set(-46.4, 2.75, uz);
    group.add(canopy);
  }

  // Illuminated Signboard
  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.62,
    roughness: 0.28,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 24), [
    signMat,
    stuccoMat,
    stuccoMat,
    stuccoMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-48.4, 9.2, 16);
  group.add(signBoard);

  // Lush Palm trees along promenade
  for (const pz of [-64, -44, -22, 22, 44, 64]) {
    const palm = createPalmTree(7.6 + (Math.abs(pz) % 3) * 0.45);
    palm.position.set(-46.6, 0.3, pz);
    group.add(palm);
  }

  addFuelStation(group, -41.2, -52, 0xea580c, 0x0284c7);
  addEvChargerStation(group, -42.5, 58);
  addPlazaParkedVehicles(group, -41.5, -21.5, [-28, -12, 6, 22, 38], [-24, 4, 30], textures);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.sa.laneOffset, PARKING_BAY_COORDS.sa.ds);
  addSaExitGate(group, false, textures);
  return group;
}

// 2. NEOPASA 清水 (PA): 赤レンガ＆黒鉄骨ガレージ・ガラス名車展示ピット・二輪駐輪シェルター
export function createShimizuPaComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const fTex = textures.facilityTextures['shimizu-pa'];

  // Compact PA Concrete Apron + foundation skirt behind curb
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 3.4, 108),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }),
  );
  apron.position.set(-40, -1.4, 0);
  group.add(apron);

  // Motorsport FIA red/white pit-lane apron curb stripe
  for (let i = 0; i < 24; i++) {
    const kMat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0xdc2626 : 0xf8fafc,
      roughness: 0.65,
    });
    const kurb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 4.3), kMat);
    kurb.position.set(-33.1, 0.34, -49.5 + i * 4.3);
    group.add(kurb);
  }

  // Red-Brick & Steel Garage Building
  const facadeMat = new THREE.MeshStandardMaterial({
    map: fTex.facade,
    emissive: 0x3b1806,
    emissiveMap: fTex.facade,
    emissiveIntensity: 0.36,
    roughness: 0.42,
  });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.38, metalness: 0.78 });
  const glassVitrineMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.04,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.32,
  });

  const building = new THREE.Mesh(new THREE.BoxGeometry(9.6, 6.2, 52), [
    facadeMat,
    brickMat,
    steelMat,
    steelMat,
    brickMat,
    brickMat,
  ]);
  building.position.set(-40.5, 3.1, 0);
  group.add(building);

  // Exposed Black Steel Garage Truss Canopy + Vertical I-Beam Columns & Cross-Braces
  const trussRoof = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.42, 56), steelMat);
  trussRoof.position.set(-38.6, 6.45, 0);
  group.add(trussRoof);

  // Sawtooth skylight monitors atop garage roof
  const skylightMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  for (const sz of [-18, 0, 18]) {
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.9, 8.5), steelMat);
    monitor.position.set(-40.5, 7.05, sz);
    group.add(monitor);
    const monitorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 7.8), skylightMat);
    monitorGlass.position.set(-36.35, 7.05, sz);
    group.add(monitorGlass);
  }

  for (let cz = -24; cz <= 24; cz += 12) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.4, 0.32), steelMat);
    col.position.set(-32.4, 3.2, cz);
    group.add(col);
  }

  // Glass Motorsport Showcase Pavilion at plaza front (with 2 high-poly display sports cars!)
  const bayFloor = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.26, 15.2),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.15 }),
  );
  bayFloor.position.set(-34.6, 0.28, 12);
  group.add(bayFloor);

  const vitrineGlass = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.1, 14.8), glassVitrineMat);
  vitrineGlass.position.set(-34.6, 1.96, 12);
  group.add(vitrineGlass);

  const vitrineCap = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 15.2), steelMat);
  vitrineCap.position.set(-34.6, 3.62, 12);
  group.add(vitrineCap);

  const displayCar1 = createParkedVehicleMesh('sports', 0xdc2626, textures);
  displayCar1.position.set(-34.5, 0.41, 8.5);
  displayCar1.rotation.y = 0.25;
  group.add(displayCar1);

  const displayCar2 = createParkedVehicleMesh('sports', 0x0284c7, textures);
  displayCar2.position.set(-34.5, 0.41, 15.5);
  displayCar2.rotation.y = -0.25;
  group.add(displayCar2);

  // Curved Arched Polycarbonate Motorcycle Shelter (二輪車駐輪スペース) with parked bikes!
  const motoCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.3, 14.4, 16, 1, true, 0, Math.PI),
    glassVitrineMat,
  );
  motoCanopy.rotation.x = Math.PI / 2;
  motoCanopy.rotation.z = Math.PI / 2;
  motoCanopy.position.set(-34.5, 1.9, -22);
  group.add(motoCanopy);

  for (const mz of [-28.5, -22, -15.5]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.08, 8, 18, Math.PI), steelMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(-34.5, 1.9, mz);
    group.add(arch);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.9, 8), steelMat);
    post.position.set(-34.5, 0.95, mz);
    group.add(post);
  }
  for (const [bz, bColor] of [
    [-25.8, 0xdc2626],
    [-22.0, 0x0284c7],
    [-18.2, 0xf59e0b],
  ] as const) {
    const bike = createParkedMotorcycleMesh(bColor);
    bike.position.set(-34.2, 0.3, bz);
    bike.rotation.y = Math.PI * 0.42;
    group.add(bike);
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.62,
    roughness: 0.28,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.0, 20), [
    signMat,
    steelMat,
    steelMat,
    steelMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-35.4, 8.2, -4);
  group.add(signBoard);

  addPlazaParkedVehicles(group, -29.2, -17.8, [-28, -14, 14, 26], [-22, 4, 28], textures);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.pa.laneOffset, PARKING_BAY_COORDS.pa.ds);
  addSaExitGate(group, true, textures);
  return group;
}

// 3. NEOPASA 静岡 (SA): 静岡杉ルーバー建築・茶畑テラス＆しずおかマルシェ・給油所
export function createShizuokaSaComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const fTex = textures.facilityTextures['shizuoka-sa'];

  const terracePad = new THREE.Mesh(
    new THREE.BoxGeometry(20, 3.8, 168),
    new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 }),
  );
  terracePad.position.set(-56, -1.56, 0);
  group.add(terracePad);

  const facadeMat = new THREE.MeshStandardMaterial({
    map: fTex.facade,
    emissive: 0x2c1b06,
    emissiveMap: fTex.facade,
    emissiveIntensity: 0.4,
    roughness: 0.4,
  });
  const cedarMat = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.7 });
  const warmCedarMat = new THREE.MeshStandardMaterial({ color: 0xa16236, roughness: 0.66 });
  const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.54, metalness: 0.25 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.85,
  });

  const building = new THREE.Mesh(new THREE.BoxGeometry(11.5, 7.6, 86), [
    facadeMat,
    cedarMat,
    darkRoofMat,
    darkRoofMat,
    cedarMat,
    cedarMat,
  ]);
  building.position.set(-55, 3.8, 0);
  group.add(building);

  // Physical 3D Shizuoka Cedar Louver Fins & Exposed Timber Eave Rafters
  for (let lz = -40; lz <= 40; lz += 3.2) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.4, 0.24), warmCedarMat);
    louver.position.set(-48.6, 3.7, lz);
    group.add(louver);

    const rafter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 0.18), cedarMat);
    rafter.position.set(-47.4, 7.55, lz);
    rafter.rotation.z = -0.09;
    group.add(rafter);
  }

  // Sweeping Double-Tiered Japanese Modern Hisashi Roof
  const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.36, 94), darkRoofMat);
  lowerEave.position.set(-51.8, 7.95, 0);
  lowerEave.rotation.z = -0.08;
  group.add(lowerEave);

  const upperEave = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.36, 72), darkRoofMat);
  upperEave.position.set(-54.8, 9.45, 0);
  upperEave.rotation.z = -0.06;
  group.add(upperEave);

  // Outdoor Shizuoka Marche Timber Pergola & Warm Paper Lanterns
  for (const mz of [-22, 22]) {
    const pergolaRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 12), cedarMat);
    pergolaRoof.position.set(-46.8, 3.45, mz);
    group.add(pergolaRoof);

    for (const pzOff of [-5.2, 5.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.4, 10), cedarMat);
      post.position.set(-45.1, 1.7, mz + pzOff);
      group.add(post);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), lanternMat);
      lantern.scale.set(0.85, 1.25, 0.85);
      lantern.position.set(-45.1, 3.1, mz + pzOff * 0.55);
      group.add(lantern);
    }
  }

  // Sculpted Terraced Green Tea-Bush Planters (茶畑テラス) with rounded double rows
  const teaBushMat = new THREE.MeshStandardMaterial({ color: 0x2f7529, roughness: 0.88 });
  const planterWallMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
  for (const [tz, len] of [
    [-40, 20],
    [0, 18],
    [40, 20],
  ] as const) {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, len), planterWallMat);
    planter.position.set(-46.8, 0.32, tz);
    group.add(planter);

    for (const rowOff of [-0.68, 0.68]) {
      const teaRow = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, len - 1.8, 6, 12), teaBushMat);
      teaRow.rotation.x = Math.PI / 2;
      teaRow.position.set(-46.8 + rowOff, 0.86, tz);
      group.add(teaRow);
    }
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.62,
    roughness: 0.28,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 24), [
    signMat,
    darkRoofMat,
    darkRoofMat,
    darkRoofMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-48.5, 10.6, 0);
  group.add(signBoard);

  addFuelStation(group, -41.2, -52, 0xb91c1c, 0xf8fafc);
  addEvChargerStation(group, -42.5, 58);
  addPlazaParkedVehicles(group, -41.5, -21.5, [-28, -12, 10, 26, 42], [-22, 8, 34], textures);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.sa.laneOffset, PARKING_BAY_COORDS.sa.ds);
  addSaExitGate(group, false, textures);
  return group;
}

// 4. 掛川 PA: 落ち着きある小型パーキング（和風宿場モダン休憩棟・格子スクリーン・茶垣・石灯籠）
export function createKakegawaPaComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const fTex = textures.facilityTextures['kakegawa-pa'];

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(13.5, 3.4, 96),
    new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.88 }),
  );
  apron.position.set(-39.5, -1.4, 0);
  group.add(apron);

  const facadeMat = new THREE.MeshStandardMaterial({
    map: fTex.facade,
    emissive: 0x2e230b,
    emissiveMap: fTex.facade,
    emissiveIntensity: 0.38,
    roughness: 0.42,
  });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xdedbd0, roughness: 0.82 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.6 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.72 });

  // Compact low-profile PA rest house with timber veranda engawa deck
  const building = new THREE.Mesh(new THREE.BoxGeometry(8.8, 5.2, 42), [
    facadeMat,
    plasterMat,
    slateMat,
    slateMat,
    plasterMat,
    plasterMat,
  ]);
  building.position.set(-40, 2.6, 0);
  group.add(building);

  const engawa = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 42), timberMat);
  engawa.position.set(-34.6, 0.32, 0);
  group.add(engawa);

  // Physical 3D Koshi Timber Lattice Screens along veranda
  for (let kz = -18; kz <= 18; kz += 1.4) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.6, 0.08), timberMat);
    slat.position.set(-35.4, 2.65, kz);
    group.add(slat);
  }

  // Pitched Kawara Roof + Ridge Beam
  const gableRoof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 2.4, 4), slateMat);
  gableRoof.rotation.y = Math.PI / 4;
  gableRoof.scale.set(1.0, 1.0, 4.2);
  gableRoof.position.set(-39.8, 6.3, 0);
  group.add(gableRoof);

  const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 44), slateMat);
  lowerEave.position.set(-34.6, 4.2, 0);
  lowerEave.rotation.z = -0.14;
  group.add(lowerEave);

  // Trimmed rounded Kakegawa green tea hedges + multi-tier stone Toro lanterns
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2d6d30, roughness: 0.88 });
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.84 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 1.75 });

  for (const hz of [-28, 28]) {
    const hedge = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 10.5, 6, 12), hedgeMat);
    hedge.rotation.x = Math.PI / 2;
    hedge.position.set(-34.2, 0.65, hz);
    group.add(hedge);

    const lx = -34.2;
    const lz = hz + (hz < 0 ? 7.6 : -7.6);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.3, 6), lanternMat);
    plinth.position.set(lx, 0.3, lz);
    group.add(plinth);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.15, 8), lanternMat);
    shaft.position.set(lx, 0.95, lz);
    group.add(shaft);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), glowMat);
    lamp.position.set(lx, 1.72, lz);
    group.add(lamp);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.42, 6), lanternMat);
    cap.position.set(lx, 2.12, lz);
    group.add(cap);
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.6,
    roughness: 0.28,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.8, 18), [
    signMat,
    slateMat,
    slateMat,
    slateMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-35.2, 7.6, 0);
  group.add(signBoard);

  addPlazaParkedVehicles(group, -29.2, -17.8, [-22, -8, 10, 22], [-18, 10], textures);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.pa.laneOffset, PARKING_BAY_COORDS.pa.ds);
  addSaExitGate(group, true, textures);
  return group;
}

// 5. NEOPASA 浜松 (SA): 音楽のまち浜松・巨大ピアノ鍵盤ファサード＆音楽ドーム＆音符モニュメント
export function createHamamatsuSaComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const fTex = textures.facilityTextures['hamamatsu-sa'];

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(20, 3.8, 168),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }),
  );
  apron.position.set(-56, -1.56, 0);
  group.add(apron);

  const facadeMat = new THREE.MeshStandardMaterial({
    map: fTex.facade,
    emissive: 0x1e293b,
    emissiveMap: fTex.facade,
    emissiveIntensity: 0.36,
    roughness: 0.3,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.14 });
  const ebonyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.42 });
  const chromeAccentMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.16 });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.85,
  });

  const building = new THREE.Mesh(new THREE.BoxGeometry(11.5, 7.8, 88), [
    facadeMat,
    ivoryMat,
    ebonyMat,
    ebonyMat,
    ivoryMat,
    ivoryMat,
  ]);
  building.position.set(-55, 3.9, 0);
  group.add(building);

  // Sweeping Sculpted Grand-Piano Canopy Curve over the facade
  const pianoWingShape = new THREE.Shape();
  pianoWingShape.moveTo(-45, 7.8);
  pianoWingShape.quadraticCurveTo(-20, 9.6, 0, 10.2);
  pianoWingShape.quadraticCurveTo(22, 9.5, 45, 7.8);
  pianoWingShape.lineTo(45, 8.2);
  pianoWingShape.quadraticCurveTo(22, 10.1, 0, 10.8);
  pianoWingShape.quadraticCurveTo(-20, 10.1, -45, 8.2);
  pianoWingShape.closePath();
  const wingRoofGeo = new THREE.ExtrudeGeometry(pianoWingShape, {
    depth: 14.5,
    curveSegments: 24,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 3,
  });
  wingRoofGeo.rotateY(-Math.PI / 2);
  const wingRoof = new THREE.Mesh(wingRoofGeo, ebonyMat);
  wingRoof.position.set(-46.5, 0, 0);
  group.add(wingRoof);

  // Physical 3D Beveled Ivory & Ebony Piano Keyboard Keys across entire facade
  const keyCount = 24;
  for (let i = 0; i < keyCount; i++) {
    const kz = -42 + i * 3.6;
    const whiteKey = new THREE.Mesh(new THREE.BoxGeometry(0.62, 7.6, 3.2), ivoryMat);
    whiteKey.position.set(-49.05, 3.8, kz);
    group.add(whiteKey);

    const note = i % 7;
    if (note !== 2 && note !== 6) {
      const blackKey = new THREE.Mesh(new THREE.BoxGeometry(1.04, 5.15, 1.48), ebonyMat);
      blackKey.position.set(-48.62, 5.12, kz + 1.6);
      group.add(blackKey);
    }
  }

  // Glazed Musical Sound-Stage Dome Conservatory with Cyan Structural Ribs
  const domeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.45,
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(5.6, 24, 14, 0, Math.PI, 0, Math.PI * 0.5),
    domeGlassMat,
  );
  dome.rotation.y = Math.PI / 2;
  dome.position.set(-48.8, 7.8, 0);
  group.add(dome);

  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(5.75, 0.2, 10, 28, Math.PI), cyanGlowMat);
  glowRing.rotation.y = Math.PI / 2;
  glowRing.position.set(-48.2, 7.8, 0);
  group.add(glowRing);

  // Stylized Plaza Musical Tuning-Fork Monument Sculpture
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.55, 16), ebonyMat);
  plinth.position.set(-46.4, 0.28, 22);
  group.add(plinth);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.2, 12), chromeAccentMat);
  stem.position.set(-46.4, 1.6, 22);
  group.add(stem);
  const forkU = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.11, 10, 18, Math.PI), chromeAccentMat);
  forkU.rotation.z = Math.PI;
  forkU.position.set(-46.4, 3.25, 22);
  group.add(forkU);
  for (const fx of [-0.65, 0.65]) {
    const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.85, 10), chromeAccentMat);
    tine.position.set(-46.4 + fx, 4.18, 22);
    group.add(tine);
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.62,
    roughness: 0.28,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 24), [
    signMat,
    ebonyMat,
    ebonyMat,
    ebonyMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-48.2, 11.4, 0);
  group.add(signBoard);

  addFuelStation(group, -41.2, -52, 0x0284c7, 0xf97316);
  addEvChargerStation(group, -42.5, 58);
  addPlazaParkedVehicles(group, -41.5, -21.5, [-26, -10, 10, 26, 40], [-20, 8, 36], textures);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.sa.laneOffset, PARKING_BAY_COORDS.sa.ds);
  addSaExitGate(group, false, textures);
  return group;
}
