import * as THREE from 'three';
import { TrafficArchetype } from '../../types/game';
import { ProceduralTexturePack } from '../textures';
import { createTrafficCar } from './trafficCar';
import {
  createExhaustTipLatheGeo,
  createSmoothExtrudedShape,
  sharedChromeMat,
  sharedRimMat,
  sharedTireGeo,
  sharedTireMat,
} from './sharedParts';

export function createParkedVehicleMesh(
  kind: 'sedan' | 'kei' | 'sports' | 'truck',
  colorHex: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const archetype =
    kind === 'kei'
      ? TrafficArchetype.KeiWagon
      : kind === 'sports'
        ? TrafficArchetype.SportsCoupe
        : kind === 'truck'
          ? TrafficArchetype.BoxTruck
          : TrafficArchetype.Sedan;
  return createTrafficCar(archetype, colorHex, textures, true).root;
}

export function createParkedMotorcycleMesh(colorHex = 0xdc2626): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.18,
    metalness: 0.45,
    clearcoat: 0.9,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.32 });
  const tireGeo = new THREE.TorusGeometry(0.26, 0.068, 12, 24);
  tireGeo.rotateY(Math.PI / 2);

  for (const wz of [-0.66, 0.66]) {
    const tire = new THREE.Mesh(tireGeo, sharedTireMat);
    tire.position.set(0, 0.32, wz);
    g.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 16), sharedRimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(0, 0.32, wz);
    g.add(rim);
  }

  const fairingShape = new THREE.Shape();
  fairingShape.moveTo(-0.85, 0.56);
  fairingShape.quadraticCurveTo(-0.62, 1.05, -0.25, 1.04);
  fairingShape.quadraticCurveTo(0.08, 0.82, 0.55, 0.84);
  fairingShape.lineTo(0.74, 0.92);
  fairingShape.lineTo(0.55, 0.62);
  fairingShape.lineTo(-0.55, 0.42);
  fairingShape.closePath();
  g.add(new THREE.Mesh(createSmoothExtrudedShape(fairingShape, 0.42, 0.04, 4, 14), bodyMat));

  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.46), frameMat);
  engine.position.set(0, 0.48, 0);
  g.add(engine);

  const exhaust = new THREE.Mesh(createExhaustTipLatheGeo(0.055, 0.042, 0.58, 16), sharedChromeMat);
  exhaust.position.set(0.21, 0.38, 0.35);
  exhaust.rotation.x = 0.22;
  g.add(exhaust);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.38, 6), frameMat);
  stand.position.set(-0.14, 0.19, 0.1);
  stand.rotation.z = -0.35;
  g.add(stand);

  g.rotation.z = 0.09; // Parked gracefully on kickstand!
  return g;
}

export function createPalmTree(height = 7.5): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7535, roughness: 0.72, side: THREE.DoubleSide });
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });

  const trunkPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const flare = Math.pow(Math.max(0, 1 - t * 4), 2) * 0.18;
    const r = THREE.MathUtils.lerp(0.32, 0.16, t) + flare + Math.sin(t * 36) * 0.015;
    trunkPts.push(new THREE.Vector2(r, t * height));
  }
  const trunkGeo = new THREE.LatheGeometry(trunkPts, 16);
  const pos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / height;
    pos.setX(i, pos.getX(i) + Math.sin(t * Math.PI * 0.72) * 0.32);
  }
  trunkGeo.computeVertexNormals();
  g.add(new THREE.Mesh(trunkGeo, trunkMat));

  // Coconut cluster beneath palm crown
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2 + 0.3;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), nutMat);
    nut.position.set(0.3 + Math.cos(a) * 0.18, height - 0.38, Math.sin(a) * 0.18);
    g.add(nut);
  }

  const frondGeo = new THREE.PlaneGeometry(0.84, 3.35, 6, 14);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i) + 1.675;
    const t = fy / 3.35;
    const taper = Math.sin(t * Math.PI) * 1.08;
    const droop = -Math.pow(t, 1.85) * 1.25;
    const vFold = -Math.abs(fx) * 0.3;
    fPos.setXYZ(i, fx * taper, droop + vFold, fy);
  }
  frondGeo.computeVertexNormals();

  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const tierPitch = i % 3 === 0 ? 0.28 : i % 3 === 1 ? 0.04 : -0.2;
    const frond = new THREE.Mesh(frondGeo, leafMat);
    frond.position.set(0.3, height - 0.12, 0);
    frond.rotation.y = angle;
    frond.rotation.x = tierPitch;
    g.add(frond);
  }
  return g;
}

export function addFuelStation(
  group: THREE.Group,
  x: number,
  z: number,
  brandColor: number,
  stripeColor: number,
): void {
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.42 });
  const darkBaseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.25 });
  const roofMat = new THREE.MeshStandardMaterial({ color: brandColor, roughness: 0.35, metalness: 0.28 });
  const fasciaMat = new THREE.MeshStandardMaterial({
    color: stripeColor,
    emissive: stripeColor,
    emissiveIntensity: 0.65,
    roughness: 0.28,
  });
  const soffitLedMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.65,
  });
  const pumpBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, metalness: 0.15 });
  const pumpScreenMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.25 });

  // Sculpted cantilevered chamfered wing canopy
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-4.6, 4.95);
  canopyShape.quadraticCurveTo(-4.75, 5.42, -4.15, 5.56);
  canopyShape.lineTo(4.15, 5.56);
  canopyShape.quadraticCurveTo(4.75, 5.42, 4.6, 4.95);
  canopyShape.closePath();
  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 17.6,
    curveSegments: 14,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 3,
  });
  canopyGeo.translate(0, 0, -8.8);
  const roof = new THREE.Mesh(canopyGeo, roofMat);
  roof.position.set(x, 0, z);
  group.add(roof);

  // Illuminated brand fascia collar around the canopy skirt
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(9.35, 0.24, 17.95), fasciaMat);
  fascia.position.set(x, 4.98, z);
  group.add(fascia);

  // Recessed LED soffit lighting panels under canopy ceiling
  for (const lz of [-5.8, -1.9, 1.9, 5.8]) {
    const ledPanel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.06, 1.35), soffitLedMat);
    ledPanel.position.set(x, 4.92, z + lz);
    group.add(ledPanel);
  }

  // Tapered cylindrical structural columns on plinth pedestals + dual-sided dispenser islands
  for (const pz of [z - 5.2, z + 5.2]) {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.48, 16), darkBaseMat);
    plinth.position.set(x, 0.24, pz);
    group.add(plinth);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.65, 16), pillarMat);
    pillar.position.set(x, 2.72, pz);
    group.add(pillar);

    // Pump Island Curb + Dispenser + Nozzle Hose + Protective Bollards
    const pumpZ = pz + (pz < z ? 2.2 : -2.2);
    const islandCurb = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 2.55), darkBaseMat);
    islandCurb.position.set(x, 0.11, pumpZ);
    group.add(islandCurb);

    const pumpHousing = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.56, 1.15), pumpBodyMat);
    pumpHousing.position.set(x, 0.96, pumpZ);
    group.add(pumpHousing);

    const pumpTopCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 1.24), roofMat);
    pumpTopCap.position.set(x, 1.82, pumpZ);
    group.add(pumpTopCap);

    const pumpFace = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 0.72), pumpScreenMat);
    pumpFace.position.set(x, 1.32, pumpZ);
    group.add(pumpFace);

    // Curved rubber fuel hoses hanging on both sides of the dispenser
    for (const side of [-1, 1]) {
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x + side * 0.38, 1.48, pumpZ + 0.18),
        new THREE.Vector3(x + side * 0.48, 0.92, pumpZ + 0.32),
        new THREE.Vector3(x + side * 0.42, 1.18, pumpZ + 0.42),
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.025, 6, false), hoseMat);
      group.add(hose);
    }

    for (const bzOff of [-1.38, 1.38]) {
      for (const bxOff of [-0.66, 0.66]) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.95, 10), bollardMat);
        bollard.position.set(x + bxOff, 0.48, pumpZ + bzOff);
        group.add(bollard);
      }
    }
  }
}

export function addEvChargerStation(group: THREE.Group, x: number, z: number): void {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.55 });
  const evCyanMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const chargerBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

  // Modern sweeping EV canopy arch
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 12.2), frameMat);
  canopy.position.set(x, 3.65, z);
  canopy.rotation.z = -0.06;
  group.add(canopy);

  const glowEdge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 12.25), evCyanMat);
  glowEdge.position.set(x + 2.86, 3.48, z);
  group.add(glowEdge);

  for (const dz of [-4.2, 0, 4.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 12), frameMat);
    post.position.set(x - 1.6, 1.8, z + dz);
    group.add(post);

    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.72, 0.72), chargerBodyMat);
    kiosk.position.set(x - 0.6, 0.86, z + dz);
    group.add(kiosk);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.45, 0.48), evCyanMat);
    screen.position.set(x - 0.58, 1.22, z + dz);
    group.add(screen);
  }
}

export function addPlazaParkedVehicles(
  group: THREE.Group,
  passengerX: number,
  truckX: number,
  zOffsetsPassenger: number[],
  zOffsetsTruck: number[],
  textures: ProceduralTexturePack,
): void {
  const carColors = [0xdcdfe3, 0x1e293b, 0x991b1b, 0x1d4ed8, 0x64748b, 0xd97706];
  const truckColors = [0xe2e8f0, 0x1d4ed8, 0x15803d, 0x94a3b8];

  zOffsetsPassenger.forEach((pz, i) => {
    const kind = i % 3 === 0 ? 'kei' : i % 4 === 2 ? 'sports' : 'sedan';
    const car = createParkedVehicleMesh(kind, carColors[i % carColors.length], textures);
    car.position.set(passengerX, 0.02, pz);
    car.rotation.y = Math.PI / 2;
    group.add(car);
  });

  zOffsetsTruck.forEach((tz, i) => {
    const truck = createParkedVehicleMesh('truck', truckColors[i % truckColors.length], textures);
    truck.position.set(truckX, 0.02, tz);
    truck.rotation.y = 0.22;
    group.add(truck);
  });
}

export function addPlayerParkingBay(group: THREE.Group, x: number, z: number): void {
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.45,
    roughness: 0.3,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x064e3b,
    emissive: 0x065f46,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.52,
    roughness: 0.8,
  });

  const bayW = 4.2;
  const bayL = 7.4;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 0.25, bayL - 0.25), padMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(x, 0.032, z);
  group.add(floor);

  const leftLine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, bayL), lineMat);
  leftLine.position.set(x - bayW * 0.5, 0.038, z);
  group.add(leftLine);

  const rightLine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, bayL), lineMat);
  rightLine.position.set(x + bayW * 0.5, 0.038, z);
  group.add(rightLine);

  const frontLine = new THREE.Mesh(new THREE.BoxGeometry(bayW + 0.18, 0.025, 0.2), lineMat);
  frontLine.position.set(x, 0.038, z - bayL * 0.5);
  group.add(frontLine);

  const rearLine = new THREE.Mesh(new THREE.BoxGeometry(bayW + 0.18, 0.025, 0.14), lineMat);
  rearLine.position.set(x, 0.038, z + bayL * 0.5);
  group.add(rearLine);

  // Chamfered twin wheel stop blocks
  const stopperMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
  for (const sx of [-0.72, 0.72]) {
    const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.88, 6), stopperMat);
    stopper.rotation.z = Math.PI / 2;
    stopper.position.set(x + sx, 0.075, z - bayL * 0.5 + 0.55);
    group.add(stopper);
  }

  // Roadside "P" illuminated pole beacon
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.08, 2.75, 12),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 }),
  );
  pole.position.set(x - bayW * 0.5 - 0.45, 1.375, z - bayL * 0.35);
  group.add(pole);

  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.98, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x059669, emissive: 0x10b981, emissiveIntensity: 1.15, roughness: 0.28 }),
  );
  badge.position.set(x - bayW * 0.5 - 0.45, 2.78, z - bayL * 0.35);
  group.add(badge);

  const whiteLetterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.95 });
  const pVertical = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.2), whiteLetterMat);
  pVertical.position.set(x - bayW * 0.5 - 0.58, 2.78, z - bayL * 0.35);
  group.add(pVertical);

  const pLoop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.055, 8, 14, Math.PI), whiteLetterMat);
  pLoop.rotation.z = -Math.PI / 2;
  pLoop.position.set(x - bayW * 0.5 - 0.52, 2.9, z - bayL * 0.35);
  group.add(pLoop);
}

export function addSaExitGate(group: THREE.Group, isPa: boolean, textures: ProceduralTexturePack): void {
  const exitZ = isPa ? -56 : -76;
  const centerX = isPa ? -23.6 : -30.5;
  const spanW = isPa ? 15.5 : 23.0;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x7a8796, metalness: 0.72, roughness: 0.34 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  // Steel truss portal gantry columns with concrete base plinths
  const pillarGeo = new THREE.CylinderGeometry(0.19, 0.24, 6.4, 12);
  const plinthGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.7, 12);
  for (const px of [centerX - spanW * 0.5, centerX + spanW * 0.5]) {
    const plinth = new THREE.Mesh(plinthGeo, concreteMat);
    plinth.position.set(px, 0.35, exitZ);
    group.add(plinth);

    const pillar = new THREE.Mesh(pillarGeo, steelMat);
    pillar.position.set(px, 3.2, exitZ);
    group.add(pillar);
  }

  // Twin truss cross-beams + diagonal web struts
  for (const by of [5.55, 6.45]) {
    const chord = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, spanW + 0.8, 10), steelMat);
    chord.rotation.z = Math.PI / 2;
    chord.position.set(centerX, by, exitZ);
    group.add(chord);
  }
  const strutGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.32, 8);
  const steps = Math.max(6, Math.round(spanW / 1.8));
  for (let i = 0; i < steps; i++) {
    const xA = centerX - spanW * 0.46 + (i / steps) * (spanW * 0.92);
    const strut = new THREE.Mesh(strutGeo, steelMat);
    strut.position.set(xA + 0.75, 6.0, exitZ);
    strut.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.72;
    group.add(strut);
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: textures.saExitSignTexture,
    emissive: 0xffffff,
    emissiveMap: textures.saExitSignTexture,
    emissiveIntensity: 0.72,
    roughness: 0.3,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(Math.min(16.5, spanW - 1.2), 2.55, 0.22), [
    frameMat,
    frameMat,
    frameMat,
    frameMat,
    signMat,
    frameMat,
  ]);
  signBoard.position.set(centerX, 6.08, exitZ + 0.3);
  group.add(signBoard);

  // Dual amber caution beacons atop exit gantry
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.3,
  });
  for (const sx of [centerX - 4.2, centerX + 4.2]) {
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), beaconMat);
    beacon.position.set(sx, 7.65, exitZ + 0.3);
    group.add(beacon);
  }

  // Painted white exit directional arrows on plaza/throat asphalt pointing toward exit ramp (-Z)
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.4,
    roughness: 0.65,
  });
  for (const az of [exitZ + 22, exitZ + 6, exitZ - 12]) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 3.2), arrowMat);
    shaft.position.set(centerX, 0.036, az);
    group.add(shaft);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.5, 3), arrowMat);
    head.rotation.x = -Math.PI / 2;
    head.scale.set(1, 1, 0.03);
    head.position.set(centerX, 0.038, az - 2.1);
    group.add(head);
  }

  // Reflective orange/white channelizing guide posts flanking the exit throat
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.48,
    roughness: 0.4,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  for (let i = 0; i < 4; i++) {
    const bz = exitZ + 8 - i * 8;
    for (const side of [-1, 1]) {
      const bx = centerX + side * spanW * 0.46;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 0.88, 12), bollardMat);
      b.position.set(bx, 0.44, bz);
      group.add(b);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.18, 12), bandMat);
      band.position.set(bx, 0.64, bz);
      group.add(band);
    }
  }
}

export function createGoreNoseAssembly(
  textures: ProceduralTexturePack,
  mode: 'diverge' | 'merge',
): THREE.Group {
  const g = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.68, roughness: 0.36 });
  const tex = mode === 'diverge' ? textures.goreSplitSignTexture : textures.mergeWarningSignTexture;
  const signMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.58,
    roughness: 0.38,
  });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });

  if (mode === 'diverge') {
    // Authentic NEXCO multi-cell yellow/black crash cushion attenuator assembly + side steel rails
    const drumMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.68 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.35 });

    for (let i = 0; i < 4; i++) {
      const radius = 0.34 + i * 0.045;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.03, 0.94, 18), drumMat);
      drum.position.set(0, 0.47, 0.65 - i * 1.02);
      g.add(drum);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.015, radius + 0.015, 0.22, 18), stripeMat);
      band.position.set(0, 0.64, 0.65 - i * 1.02);
      g.add(band);
    }

    for (const side of [-1, 1]) {
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 3.6), railMat);
      fender.position.set(side * 0.58, 0.52, -0.95);
      fender.rotation.y = side * -0.07;
      g.add(fender);
    }

    for (const px of [-0.65, 0.65]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.7, 12), poleMat);
      pole.position.set(px, 1.85, -2.95);
      g.add(pole);
    }

    const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.75, 0.16), [
      backMat,
      backMat,
      backMat,
      backMat,
      signMat,
      backMat,
    ]);
    board.position.set(0, 3.65, -2.95);
    g.add(board);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.3,
    });
    for (const bx of [-0.95, 0.95]) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), beaconMat);
      beacon.position.set(bx, 4.72, -2.95);
      g.add(beacon);
    }
  } else {
    // Merge gore: twin-post downstream sign right at the raised island tip + reflective bollards down the zebra wedge
    for (const px of [-0.62, 0.62]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.65, 12), poleMat);
      pole.position.set(px, 1.825, 0.9);
      g.add(pole);
    }

    const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.65, 0.16), [
      backMat,
      backMat,
      backMat,
      backMat,
      signMat,
      backMat,
    ]);
    board.position.set(0, 3.6, 0.9);
    g.add(board);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 2.25 }),
    );
    beacon.position.set(0, 4.62, 0.9);
    g.add(beacon);

    const bollardMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffffff,
      emissiveIntensity: 0.42,
      roughness: 0.3,
    });
    for (let i = 0; i < 5; i++) {
      const bz = -2.4 - i * 4.4;
      const bx = i * 0.22;
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.84, 12), bollardMat);
      bollard.position.set(bx, 0.42, bz);
      g.add(bollard);

      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.087, 0.087, 0.17, 12), bandMat);
      stripe.position.set(bx, 0.64, bz);
      g.add(stripe);
    }
  }

  return g;
}
