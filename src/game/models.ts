import * as THREE from 'three';
import { CAR_PAINTS, PARKING_BAY_COORDS, TRAFFIC_SPECS } from './constants';
import { CarPaintId, TrafficArchetype } from '../types/game';
import { ProceduralTexturePack } from './textures';

export interface PlayerCarRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  tailLightMaterial: THREE.MeshStandardMaterial;
  headLightBeamLeft: THREE.Mesh;
  headLightBeamRight: THREE.Mesh;
  headLightEmissiveMat: THREE.MeshStandardMaterial;
  brakeRotorMat: THREE.MeshStandardMaterial;
  exhaustFlameGroup: THREE.Group;
  exhaustFlameMat: THREE.MeshBasicMaterial;
  riderGroup?: THREE.Group;
  throttleGripPivot?: THREE.Group;
  brakeLeverPivot?: THREE.Group;
  clutchLeverPivot?: THREE.Group;
}

export interface TrafficCarRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Group[];
  tailLightMat: THREE.MeshStandardMaterial;
  headLightMat: THREE.MeshStandardMaterial;
  leftBlinkerMat: THREE.MeshStandardMaterial;
  rightBlinkerMat: THREE.MeshStandardMaterial;
  patrolLightLeftMat?: THREE.MeshStandardMaterial;
  patrolLightRightMat?: THREE.MeshStandardMaterial;
  patrolFrontFlashMat?: THREE.MeshStandardMaterial;
}

function createTireLatheGeo(outerR: number, innerR: number, width: number, radialSegs = 36): THREE.BufferGeometry {
  const hw = width * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hw * 0.88),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.25, -hw * 1.02),
    new THREE.Vector2(outerR * 0.91, -hw * 1.01),
    new THREE.Vector2(outerR * 0.975, -hw * 0.88),
    new THREE.Vector2(outerR, -hw * 0.68),
    new THREE.Vector2(outerR, 0),
    new THREE.Vector2(outerR, hw * 0.68),
    new THREE.Vector2(outerR * 0.975, hw * 0.88),
    new THREE.Vector2(outerR * 0.91, hw * 1.01),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.25, hw * 1.02),
    new THREE.Vector2(innerR, hw * 0.88),
    new THREE.Vector2(innerR, -hw * 0.88),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createRimBarrelLatheGeo(rimR: number, width: number, radialSegs = 36): THREE.BufferGeometry {
  const hw = width * 0.45;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.015, -hw),
    new THREE.Vector2(rimR - 0.032, -hw * 0.45),
    new THREE.Vector2(rimR - 0.032, hw * 0.45),
    new THREE.Vector2(rimR, hw * 0.85),
    new THREE.Vector2(rimR + 0.014, hw * 0.98),
    new THREE.Vector2(rimR + 0.014, hw * 1.04),
    new THREE.Vector2(rimR - 0.008, hw * 1.04),
    new THREE.Vector2(rimR - 0.016, hw * 0.84),
    new THREE.Vector2(rimR - 0.044, hw * 0.45),
    new THREE.Vector2(rimR - 0.044, -hw * 0.45),
    new THREE.Vector2(rimR - 0.025, -hw),
    new THREE.Vector2(rimR - 0.015, -hw),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createExhaustTipLatheGeo(outerR: number, innerR: number, length: number, radialSegs = 24): THREE.BufferGeometry {
  const hl = length * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hl),
    new THREE.Vector2(outerR, -hl),
    new THREE.Vector2(outerR, hl * 0.78),
    new THREE.Vector2(outerR * 0.97, hl),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.35, hl),
    new THREE.Vector2(innerR, hl * 0.72),
    new THREE.Vector2(innerR * 0.94, -hl * 0.92),
    new THREE.Vector2(innerR, -hl),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedGlassGeo(
  width: number,
  length: number,
  camberX: number,
  camberZ: number,
  segX = 16,
  segZ = 8,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = Math.max(0.001, width * 0.5);
  const hl = Math.max(0.001, length * 0.5);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / hw;
    const nz = z / hl;
    const arch = (1 - nx * nx) * camberX + (1 - nz * nz) * camberZ;
    pos.setY(i, pos.getY(i) + arch);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCaliperGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.198, -0.52, 0.52, false);
  shape.absarc(0, 0, 0.125, 0.52, -0.52, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.068,
    curveSegments: 14,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.034);
  geo.rotateY(Math.PI / 2);
  geo.rotateX(-0.55);
  return geo;
}

function createSmoothExtrudedShape(
  shape: THREE.Shape,
  width: number,
  bevel = 0.055,
  bevelSegments = 5,
  curveSegments = 20,
): THREE.BufferGeometry {
  const innerDepth = Math.max(0.02, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    curveSegments,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
  });
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function buildExtrudedProfile(
  pts: [number, number][],
  width: number,
  bevel = 0.05,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  return createSmoothExtrudedShape(shape, width, bevel, 4, 14);
}

const sharedTireGeo = createTireLatheGeo(0.34, 0.228, 0.255, 36);
const sharedRimBarrelGeo = createRimBarrelLatheGeo(0.228, 0.22, 36);
const sharedHubGeo = new THREE.CylinderGeometry(0.058, 0.064, 0.22, 20);
sharedHubGeo.rotateZ(Math.PI / 2);
const sharedCenterCapGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.03, 20);
sharedCenterCapGeo.rotateZ(Math.PI / 2);
const sharedLugBoltGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.028, 10);
sharedLugBoltGeo.rotateZ(Math.PI / 2);
const sharedYSpokeHalfGeo = new THREE.BoxGeometry(0.026, 0.185, 0.022);
const sharedSpokeGeo = new THREE.BoxGeometry(0.028, 0.39, 0.028);
const sharedRotorGeo = new THREE.CylinderGeometry(0.188, 0.188, 0.034, 32);
sharedRotorGeo.rotateZ(Math.PI / 2);
const sharedRotorHatGeo = new THREE.CylinderGeometry(0.102, 0.112, 0.048, 24);
sharedRotorHatGeo.rotateZ(Math.PI / 2);
const sharedCaliperGeo = createCaliperGeo();
const sharedWheelWellGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.31, 24, 1, true, 0, Math.PI);
sharedWheelWellGeo.rotateZ(Math.PI / 2);

const sharedTireMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.88, metalness: 0.05 });
const sharedRimMat = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, roughness: 0.2, metalness: 0.9, envMapIntensity: 0.78 });
const sharedDarkRimMat = new THREE.MeshStandardMaterial({ color: 0x282e38, roughness: 0.24, metalness: 0.86, envMapIntensity: 0.75 });
const sharedRotorMat = new THREE.MeshStandardMaterial({ color: 0x949ca8, roughness: 0.3, metalness: 0.86, envMapIntensity: 0.65 });
const sharedCaliperMat = new THREE.MeshStandardMaterial({ color: 0xd91c2b, roughness: 0.28, metalness: 0.38, envMapIntensity: 0.6 });
const sharedDarkTrimMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.76, metalness: 0.18, envMapIntensity: 0.35 });
const sharedInteriorMat = new THREE.MeshStandardMaterial({ color: 0x13151a, roughness: 0.94, metalness: 0.05 });
const sharedSeatMat = new THREE.MeshStandardMaterial({ color: 0x1e232c, roughness: 0.88, metalness: 0.06 });
const sharedChromeMat = new THREE.MeshStandardMaterial({ color: 0xd6dde8, roughness: 0.14, metalness: 0.94, envMapIntensity: 0.82 });

// Real transparent, reflective automotive window glass!
const sharedWindowGlassMat = new THREE.MeshPhysicalMaterial({
  color: 0x0b1626,
  roughness: 0.04,
  metalness: 0.12,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  envMapIntensity: 1.15,
  transparent: true,
  opacity: 0.44,
  depthWrite: false,
  side: THREE.DoubleSide,
});

const sharedMirrorGlassMat = new THREE.MeshStandardMaterial({
  color: 0xaab9cc,
  roughness: 0.05,
  metalness: 0.96,
  envMapIntensity: 0.85,
});

function createDetailedWheel(
  isLeftSide: boolean,
  isPlayer: boolean,
  darkAlloy = false,
  playerRotorMat?: THREE.MeshStandardMaterial,
): { hubCarrier: THREE.Group; spinGroup: THREE.Group } {
  const hubCarrier = new THREE.Group();
  const spinGroup = new THREE.Group();
  hubCarrier.add(spinGroup);

  const tire = new THREE.Mesh(sharedTireGeo, sharedTireMat);
  tire.castShadow = isPlayer;
  spinGroup.add(tire);

  const sideSign = isLeftSide ? -1 : 1;
  const rimMat = darkAlloy ? sharedDarkRimMat : sharedRimMat;

  const rimBarrel = new THREE.Mesh(sharedRimBarrelGeo, rimMat);
  rimBarrel.position.x = sideSign * 0.012;
  if (isLeftSide) rimBarrel.rotation.y = Math.PI;
  spinGroup.add(rimBarrel);

  const hub = new THREE.Mesh(sharedHubGeo, rimMat);
  spinGroup.add(hub);

  const centerCap = new THREE.Mesh(sharedCenterCapGeo, isPlayer ? sharedCaliperMat : sharedChromeMat);
  centerCap.position.x = sideSign * 0.112;
  spinGroup.add(centerCap);

  // 5-lug pattern on hub flange
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(sharedLugBoltGeo, sharedChromeMat);
    lug.position.set(sideSign * 0.108, Math.sin(a) * 0.044, Math.cos(a) * 0.044);
    spinGroup.add(lug);
  }

  if (isPlayer) {
    // Forged 10-Spoke Y-Pattern Alloy Wheel
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      for (const splay of [-0.19, 0.19]) {
        const spoke = new THREE.Mesh(sharedYSpokeHalfGeo, rimMat);
        const spokeAngle = baseAngle + splay * 0.55;
        spoke.rotation.x = baseAngle + splay;
        spoke.position.set(
          sideSign * 0.105,
          Math.cos(spokeAngle) * 0.118,
          Math.sin(spokeAngle) * 0.118,
        );
        spinGroup.add(spoke);
      }
    }

    const rotor = new THREE.Mesh(sharedRotorGeo, playerRotorMat ?? sharedRotorMat);
    rotor.position.x = sideSign * 0.036;
    spinGroup.add(rotor);

    const rotorHat = new THREE.Mesh(sharedRotorHatGeo, sharedDarkRimMat);
    rotorHat.position.x = sideSign * 0.044;
    spinGroup.add(rotorHat);

    const caliper = new THREE.Mesh(sharedCaliperGeo, sharedCaliperMat);
    caliper.position.set(sideSign * 0.042, 0, 0);
    if (isLeftSide) caliper.rotation.y = Math.PI;
    hubCarrier.add(caliper);
  } else {
    // 6-spoke split-style alloy for traffic vehicles
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(sharedSpokeGeo, rimMat);
      spoke.rotation.x = (i / 3) * Math.PI;
      spoke.position.x = sideSign * 0.102;
      spinGroup.add(spoke);
    }
    const rotor = new THREE.Mesh(sharedRotorGeo, sharedRotorMat);
    rotor.position.x = sideSign * 0.03;
    spinGroup.add(rotor);
  }

  return { hubCarrier, spinGroup };
}

function addWheelArchLiners(
  parent: THREE.Group,
  coords: [number, number, boolean, boolean][],
  yCenter = 0.34,
): void {
  const archWellMat = sharedInteriorMat;
  for (const [wx, wz] of coords) {
    const well = new THREE.Mesh(sharedWheelWellGeo, archWellMat);
    well.position.set(wx * 0.94, yCenter, wz);
    parent.add(well);
  }
}

function addInteriorCabin(parent: THREE.Group, width: number, yFloor: number, zCenter: number, isCoupe: boolean): void {
  // Dark interior tub, center console tunnel & bolstered dashboard
  const tub = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.18, 1.52), sharedInteriorMat);
  tub.position.set(0, yFloor, zCenter);
  parent.add(tub);

  const consoleTunnel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 1.25), sharedInteriorMat);
  consoleTunnel.position.set(0, yFloor + 0.14, zCenter - 0.06);
  parent.add(consoleTunnel);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, 0.22, 0.36), sharedInteriorMat);
  dash.position.set(0, yFloor + 0.19, zCenter - 0.58);
  parent.add(dash);

  const binnacle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 16, 1, false, 0, Math.PI), sharedDarkTrimMat);
  binnacle.rotation.z = Math.PI / 2;
  binnacle.rotation.y = Math.PI / 2;
  binnacle.position.set(0.32, yFloor + 0.31, zCenter - 0.56);
  parent.add(binnacle);

  // Right-hand drive multi-spoke racing steering wheel (Japan!)
  const steerGroup = new THREE.Group();
  steerGroup.position.set(0.32, yFloor + 0.26, zCenter - 0.38);
  steerGroup.rotation.x = 0.36;
  const steerRim = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.02, 12, 24), sharedDarkTrimMat);
  steerGroup.add(steerRim);
  const steerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 14), sharedChromeMat);
  steerHub.rotation.x = Math.PI / 2;
  steerGroup.add(steerHub);
  for (const ang of [0, Math.PI * 0.5, -Math.PI * 0.5]) {
    const spk = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.125, 0.014), sharedChromeMat);
    spk.rotation.z = ang + Math.PI;
    spk.position.set(Math.sin(ang) * 0.06, -Math.cos(ang) * 0.06, 0);
    steerGroup.add(spk);
  }
  parent.add(steerGroup);

  // Left & Right bolstered racing bucket seats + headrests
  for (const side of [-1, 1]) {
    const seatGroup = new THREE.Group();
    seatGroup.position.set(side * (width * 0.21), yFloor + 0.12, zCenter + 0.12);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.42), sharedSeatMat);
    cushion.position.set(0, 0.02, -0.06);
    seatGroup.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.1), sharedSeatMat);
    backrest.position.set(0, 0.24, 0.08);
    backrest.rotation.x = isCoupe ? 0.24 : 0.16;
    seatGroup.add(backrest);

    for (const bs of [-1, 1]) {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.14), sharedDarkTrimMat);
      bolster.position.set(bs * 0.18, 0.22, 0.04);
      bolster.rotation.x = isCoupe ? 0.24 : 0.16;
      seatGroup.add(bolster);
    }

    const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.09, 6, 12), sharedSeatMat);
    headrest.rotation.z = Math.PI / 2;
    headrest.position.set(0, 0.52, 0.16);
    seatGroup.add(headrest);
    parent.add(seatGroup);
  }
}

export function createPlayerCar(
  textures: ProceduralTexturePack,
  initialPaint: CarPaintId,
  isSoftwareGl: boolean,
): PlayerCarRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintSpec = CAR_PAINTS[initialPaint];
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: paintSpec.hex,
    metalness: paintSpec.metalness,
    roughness: paintSpec.roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.82,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: textures.carbonTexture,
    normalMap: textures.carbonNormalTexture,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.26,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.72,
  });

  const brakeRotorMat = new THREE.MeshStandardMaterial({
    color: 0x949ca8,
    roughness: 0.3,
    metalness: 0.86,
    emissive: 0xff4500,
    emissiveIntensity: 0.0,
    envMapIntensity: 0.65,
  });

  // Ground contact shadow plane
  const shadowGeo = new THREE.PlaneGeometry(2.75, 5.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);

  // 1. Sculpted Widebody Lower Shell (high curveSegments & 6 bevelSegments)
  const lowerProfile = new THREE.Shape();
  lowerProfile.moveTo(-2.34, 0.2);
  lowerProfile.lineTo(-2.38, 0.41);
  lowerProfile.bezierCurveTo(-2.22, 0.62, -1.68, 0.74, -1.12, 0.79);
  lowerProfile.lineTo(1.88, 0.84);
  lowerProfile.quadraticCurveTo(2.22, 0.82, 2.31, 0.73);
  lowerProfile.lineTo(2.33, 0.3);
  lowerProfile.lineTo(2.05, 0.2);
  lowerProfile.closePath();

  const lowerBodyGeo = createSmoothExtrudedShape(lowerProfile, 1.78, 0.085, 6, 24);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, paintMaterial);
  lowerBody.castShadow = !isSoftwareGl;
  lowerBody.receiveShadow = true;
  bodyPivot.add(lowerBody);

  // 2. Interior Cabin (Visible through curved Front, Side, and Rear Window Glass!)
  addInteriorCabin(bodyPivot, 1.56, 0.54, 0.1, true);

  // 3. Sculpted Cambered Carbon Double-Bubble Roof + Pillars
  const roofSection = new THREE.Shape();
  roofSection.moveTo(-0.62, 0);
  roofSection.quadraticCurveTo(0, 0.085, 0.62, 0);
  roofSection.lineTo(0.62, -0.04);
  roofSection.quadraticCurveTo(0, 0.03, -0.62, -0.04);
  roofSection.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofSection, {
    depth: 1.0,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 4,
  });
  roofGeo.translate(0, 1.21, -0.28);
  const roof = new THREE.Mesh(roofGeo, carbonMat);
  roof.castShadow = !isSoftwareGl;
  bodyPivot.add(roof);

  // Swept aerodynamic shark-fin antenna
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.11, 0);
  finShape.quadraticCurveTo(0.02, 0.075, 0.09, 0.09);
  finShape.lineTo(0.11, 0);
  finShape.closePath();
  const finGeo = createSmoothExtrudedShape(finShape, 0.032, 0.006, 3, 10);
  const fin = new THREE.Mesh(finGeo, carbonMat);
  fin.position.set(0, 1.24, 0.6);
  bodyPivot.add(fin);

  // Sculpted A-pillars, B-pillars, and fastback C-pillars
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.74, 10), sharedDarkTrimMat);
    aPillar.position.set(side * 0.65, 1.02, -0.59);
    aPillar.rotation.x = Math.PI / 2 - 0.6;
    aPillar.rotation.z = side * 0.14;
    bodyPivot.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.068), sharedDarkTrimMat);
    bPillar.position.set(side * 0.71, 1.01, 0.14);
    bPillar.rotation.z = side * 0.24;
    bodyPivot.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 1.04, 10), paintMaterial);
    cPillar.position.set(side * 0.65, 1.03, 1.18);
    cPillar.rotation.x = Math.PI / 2 + 0.4;
    cPillar.rotation.z = side * -0.14;
    bodyPivot.add(cPillar);
  }

  // 4. 3D Curved Reflective Glass (Windshield, Rear Fastback Glass, Side Windows)
  const windshieldGeo = createCurvedGlassGeo(1.28, 0.73, 0.045, 0.025, 16, 8);
  const windshield = new THREE.Mesh(windshieldGeo, sharedWindowGlassMat);
  windshield.position.set(0, 1.02, -0.59);
  windshield.rotation.x = -0.6;
  windshield.renderOrder = 2;
  bodyPivot.add(windshield);

  const rearGlassGeo = createCurvedGlassGeo(1.24, 1.04, 0.04, 0.02, 16, 8);
  const rearGlass = new THREE.Mesh(rearGlassGeo, sharedWindowGlassMat);
  rearGlass.position.set(0, 1.03, 1.18);
  rearGlass.rotation.x = 0.4;
  rearGlass.renderOrder = 2;
  bodyPivot.add(rearGlass);

  const sideWinShape = new THREE.Shape();
  sideWinShape.moveTo(-0.82, -0.18);
  sideWinShape.quadraticCurveTo(-0.56, 0.04, -0.28, 0.2);
  sideWinShape.lineTo(0.68, 0.18);
  sideWinShape.quadraticCurveTo(0.98, 0.02, 1.28, -0.15);
  sideWinShape.closePath();
  const sideWinGeo = new THREE.ShapeGeometry(sideWinShape, 14);
  sideWinGeo.rotateY(-Math.PI / 2);

  for (const side of [-1, 1]) {
    const sideWin = new THREE.Mesh(sideWinGeo, sharedWindowGlassMat);
    sideWin.position.set(side * 0.71, 1.01, 0);
    sideWin.rotation.z = side * 0.24;
    sideWin.renderOrder = 2;
    bodyPivot.add(sideWin);
  }

  // 5. Muscular Widebody Fenders, Wheel Arch Flare Lips & Side Fender Gills
  const frontFenderShape = new THREE.Shape();
  frontFenderShape.moveTo(-2.22, 0.24);
  frontFenderShape.bezierCurveTo(-2.05, 0.7, -1.5, 0.84, -1.12, 0.83);
  frontFenderShape.lineTo(-0.7, 0.8);
  frontFenderShape.lineTo(-0.7, 0.26);
  frontFenderShape.closePath();
  const frontFenderGeo = createSmoothExtrudedShape(frontFenderShape, 0.24, 0.045, 5, 20);

  const rearFenderShape = new THREE.Shape();
  rearFenderShape.moveTo(0.65, 0.24);
  rearFenderShape.lineTo(0.68, 0.86);
  rearFenderShape.bezierCurveTo(1.18, 0.96, 1.82, 0.9, 2.18, 0.74);
  rearFenderShape.lineTo(2.24, 0.26);
  rearFenderShape.closePath();
  const rearFenderGeo = createSmoothExtrudedShape(rearFenderShape, 0.26, 0.045, 5, 20);

  const flareArcGeo = new THREE.TorusGeometry(0.415, 0.032, 10, 24, Math.PI);
  flareArcGeo.rotateY(Math.PI / 2);

  for (const side of [-1, 1]) {
    const ff = new THREE.Mesh(frontFenderGeo, paintMaterial);
    ff.position.x = side * 0.86;
    ff.castShadow = !isSoftwareGl;
    bodyPivot.add(ff);

    const rf = new THREE.Mesh(rearFenderGeo, paintMaterial);
    rf.position.x = side * 0.87;
    rf.castShadow = !isSoftwareGl;
    bodyPivot.add(rf);

    const fFlare = new THREE.Mesh(flareArcGeo, paintMaterial);
    fFlare.position.set(side * 0.985, 0.34, -1.42);
    bodyPivot.add(fFlare);

    const rFlare = new THREE.Mesh(flareArcGeo, paintMaterial);
    rFlare.position.set(side * 1.005, 0.34, 1.42);
    bodyPivot.add(rFlare);

    // Side fender air-extractor louver behind front wheel + flush aero door handle
    const gillPocket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.16), sharedInteriorMat);
    gillPocket.position.set(side * 0.93, 0.56, -0.92);
    bodyPivot.add(gillPocket);

    for (let g = 0; g < 3; g++) {
      const gillVane = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.14), carbonMat);
      gillVane.position.set(side * 0.938, 0.48 + g * 0.075, -0.92);
      gillVane.rotation.x = 0.22;
      bodyPivot.add(gillVane);
    }

    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.13, 4, 8), sharedChromeMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(side * 0.895, 0.72, 0.28);
    bodyPivot.add(handle);
  }

  // 6. Sculpted Hood Power Dome & Twin Recessed Carbon NACA Vents
  const domeShape = new THREE.Shape();
  domeShape.moveTo(-2.0, 0);
  domeShape.quadraticCurveTo(-1.55, 0.07, -0.82, 0.065);
  domeShape.lineTo(-0.82, -0.02);
  domeShape.lineTo(-2.0, -0.02);
  domeShape.closePath();
  const domeGeo = createSmoothExtrudedShape(domeShape, 0.62, 0.03, 4, 16);
  const dome = new THREE.Mesh(domeGeo, paintMaterial);
  dome.position.set(0, 0.76, 0);
  dome.rotation.x = 0.09;
  bodyPivot.add(dome);

  for (const side of [-1, 1]) {
    const ventBezel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.42), carbonMat);
    ventBezel.position.set(side * 0.43, 0.785, -1.36);
    ventBezel.rotation.x = 0.095;
    ventBezel.rotation.y = side * -0.06;
    bodyPivot.add(ventBezel);

    for (let s = 0; s < 3; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.04), sharedDarkTrimMat);
      slat.position.set(side * 0.43, 0.8, -1.48 + s * 0.11);
      slat.rotation.x = 0.35;
      bodyPivot.add(slat);
    }

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 1.18), paintMaterial);
    ridge.position.set(side * 0.84, 0.795, -1.44);
    ridge.rotation.x = 0.08;
    bodyPivot.add(ridge);
  }

  // 7. Carbon Aero Splitter with Corner Canards, Side Skirts & 6-Fin Venturi Diffuser
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(-1.04, 0.1);
  splitterShape.quadraticCurveTo(0, 0.42, 1.04, 0.1);
  splitterShape.lineTo(1.02, -0.28);
  splitterShape.lineTo(-1.02, -0.28);
  splitterShape.closePath();
  const frontLipGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.042,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  frontLipGeo.rotateX(-Math.PI / 2);
  const frontLip = new THREE.Mesh(frontLipGeo, carbonMat);
  frontLip.position.set(0, 0.15, -2.14);
  bodyPivot.add(frontLip);

  for (const side of [-1, 1]) {
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.28), carbonMat);
    canard.position.set(side * 0.99, 0.32, -2.22);
    canard.rotation.z = side * 0.25;
    canard.rotation.y = side * -0.18;
    bodyPivot.add(canard);

    const skirtWinglet = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.13, 0.36), carbonMat);
    skirtWinglet.position.set(side * 1.04, 0.22, 0.96);
    bodyPivot.add(skirtWinglet);
  }

  const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.075, 2.82), carbonMat);
  sideSkirt.position.set(0, 0.18, 0.0);
  bodyPivot.add(sideSkirt);

  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.54), carbonMat);
  diffuserBase.position.set(0, 0.22, 2.15);
  bodyPivot.add(diffuserBase);

  for (const sx of [-0.72, -0.42, -0.14, 0.14, 0.42, 0.72]) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.2, 0.5), carbonMat);
    strake.position.set(sx, 0.21, 2.19);
    bodyPivot.add(strake);
  }

  // 8. Windshield Cowl & Animated Wipers
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 0.18), sharedDarkTrimMat);
  cowl.position.set(0, 0.81, -0.88);
  bodyPivot.add(cowl);

  const wiperLeft = new THREE.Group();
  wiperLeft.position.set(-0.55, 0.835, -0.84);
  const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.02, 0.026), sharedDarkTrimMat);
  bladeL.position.set(0.28, 0.01, -0.02);
  wiperLeft.add(bladeL);
  bodyPivot.add(wiperLeft);

  const wiperRight = new THREE.Group();
  wiperRight.position.set(0.02, 0.835, -0.84);
  const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.02, 0.026), sharedDarkTrimMat);
  bladeR.position.set(0.27, 0.01, -0.02);
  wiperRight.add(bladeR);
  bodyPivot.add(wiperRight);

  // 9. Sculpted Teardrop Aero Side Mirrors
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.16, 8), sharedDarkTrimMat);
    stalk.rotation.z = side * -1.25;
    stalk.position.set(side * 0.94, 0.85, -0.68);
    bodyPivot.add(stalk);

    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), carbonMat);
    housing.scale.set(1.22, 0.64, 0.92);
    housing.position.set(side * 1.05, 0.88, -0.65);
    housing.rotation.y = side * -0.18;
    bodyPivot.add(housing);

    const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.075), sharedMirrorGlassMat);
    mirrorFace.position.set(side * 1.05, 0.88, -0.578);
    mirrorFace.rotation.y = side * -0.18;
    bodyPivot.add(mirrorFace);
  }

  // 10. Cambered Airfoil Swan-Neck Carbon GT Wing
  const airfoil = new THREE.Shape();
  airfoil.moveTo(-0.18, 0.01);
  airfoil.quadraticCurveTo(0, 0.048, 0.18, 0.018);
  airfoil.lineTo(0.18, -0.005);
  airfoil.quadraticCurveTo(0, 0.008, -0.18, -0.01);
  airfoil.closePath();
  const wingGeo = createSmoothExtrudedShape(airfoil, 1.96, 0.008, 3, 16);
  const wingMain = new THREE.Mesh(wingGeo, carbonMat);
  wingMain.position.set(0, 1.19, 2.06);
  wingMain.rotation.x = 0.09;
  wingMain.castShadow = !isSoftwareGl;
  bodyPivot.add(wingMain);

  const gurneyFlap = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.028, 0.035), paintMaterial);
  gurneyFlap.position.set(0, 1.205, 2.24);
  bodyPivot.add(gurneyFlap);

  const endplateShape = new THREE.Shape();
  endplateShape.moveTo(-0.22, -0.09);
  endplateShape.lineTo(-0.14, 0.12);
  endplateShape.lineTo(0.22, 0.11);
  endplateShape.lineTo(0.16, -0.11);
  endplateShape.closePath();
  const endplateGeo = createSmoothExtrudedShape(endplateShape, 0.03, 0.006, 3, 10);

  const swanNeckShape = new THREE.Shape();
  swanNeckShape.moveTo(-0.07, -0.2);
  swanNeckShape.quadraticCurveTo(0.05, -0.02, 0.06, 0.22);
  swanNeckShape.lineTo(-0.06, 0.22);
  swanNeckShape.quadraticCurveTo(-0.04, 0.02, -0.13, -0.2);
  swanNeckShape.closePath();
  const swanNeckGeo = createSmoothExtrudedShape(swanNeckShape, 0.036, 0.006, 3, 12);

  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(endplateGeo, paintMaterial);
    plate.position.set(side * 0.98, 1.17, 2.06);
    bodyPivot.add(plate);

    const upright = new THREE.Mesh(swanNeckGeo, sharedDarkRimMat);
    upright.position.set(side * 0.44, 1.03, 2.02);
    bodyPivot.add(upright);
  }

  // 11. Front Grille + Intercooler Core, Rolled Quad Exhausts, Taillights & Multi-Projector Headlights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.24, 0.08), sharedInteriorMat);
  grille.position.set(0, 0.34, -2.35);
  bodyPivot.add(grille);

  const intercooler = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 0.04), sharedRotorMat);
  intercooler.position.set(0, 0.33, -2.34);
  bodyPivot.add(intercooler);

  for (const side of [-1, 1]) {
    const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.07), sharedInteriorMat);
    sideIntake.position.set(side * 0.83, 0.33, -2.31);
    sideIntake.rotation.y = side * -0.16;
    bodyPivot.add(sideIntake);

    const intakeBar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.022, 0.08), carbonMat);
    intakeBar.position.set(side * 0.83, 0.33, -2.32);
    intakeBar.rotation.y = side * -0.16;
    bodyPivot.add(intakeBar);
  }

  const exhaustOuterMat = new THREE.MeshStandardMaterial({ color: 0xa8b8cf, metalness: 0.94, roughness: 0.18, envMapIntensity: 0.78 });
  const exhaustBlueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.88, roughness: 0.24, envMapIntensity: 0.65 });
  const exhaustTipGeo = createExhaustTipLatheGeo(0.072, 0.054, 0.2, 24);
  const burntSleeveGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.08, 20, 1, true);
  burntSleeveGeo.rotateX(Math.PI / 2);

  const exhaustFlameGroup = new THREE.Group();
  const exhaustFlameMat = new THREE.MeshBasicMaterial({
    color: 0xff9f43,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameGeo = new THREE.ConeGeometry(0.052, 0.48, 12);
  flameGeo.rotateX(Math.PI / 2);

  for (const sx of [-0.6, -0.44, 0.44, 0.6]) {
    const pipe = new THREE.Mesh(exhaustTipGeo, exhaustOuterMat);
    pipe.position.set(sx, 0.25, 2.34);
    bodyPivot.add(pipe);

    const burntTip = new THREE.Mesh(burntSleeveGeo, exhaustBlueMat);
    burntTip.position.set(sx, 0.25, 2.4);
    bodyPivot.add(burntTip);

    const flame = new THREE.Mesh(flameGeo, exhaustFlameMat);
    flame.position.set(sx, 0.25, 2.58);
    exhaustFlameGroup.add(flame);
  }
  exhaustFlameGroup.visible = false;
  bodyPivot.add(exhaustFlameGroup);

  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.24, 0.05), sharedDarkTrimMat);
  rearFascia.position.set(0, 0.64, 2.31);
  bodyPivot.add(rearFascia);

  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xcc1420,
    emissive: 0xff1122,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const tailRingGeo = new THREE.TorusGeometry(0.084, 0.022, 12, 28);
  const innerTailRingGeo = new THREE.TorusGeometry(0.046, 0.012, 8, 20);
  for (const rx of [-0.74, -0.52, 0.52, 0.74]) {
    const ring = new THREE.Mesh(tailRingGeo, tailLightMaterial);
    ring.position.set(rx, 0.64, 2.345);
    bodyPivot.add(ring);

    const innerRing = new THREE.Mesh(innerTailRingGeo, tailLightMaterial);
    innerRing.position.set(rx, 0.64, 2.348);
    bodyPivot.add(innerRing);
  }
  const centerTailBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.035, 0.03), tailLightMaterial);
  centerTailBar.position.set(0, 0.64, 2.345);
  bodyPivot.add(centerTailBar);

  // F1 center diffuser rain light
  const rainLight = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.06, 3), tailLightMaterial);
  rainLight.rotation.z = Math.PI;
  rainLight.position.set(0, 0.24, 2.41);
  bodyPivot.add(rainLight);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.18),
    new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
  );
  rearPlate.position.set(0, 0.44, 2.35);
  bodyPivot.add(rearPlate);

  const headLightEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xeef6ff,
    emissive: 0xdbeafe,
    emissiveIntensity: 1.2,
    roughness: 0.15,
  });
  const shroudRingGeo = new THREE.TorusGeometry(0.044, 0.008, 8, 18);
  const projLensGeo = new THREE.SphereGeometry(0.036, 14, 12);
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.13), sharedDarkTrimMat);
    housing.position.set(side * 0.74, 0.54, -2.24);
    housing.rotation.y = side * -0.1;
    bodyPivot.add(housing);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.028, 0.04), headLightEmissiveMat);
    drl.position.set(side * 0.74, 0.5, -2.305);
    drl.rotation.y = side * -0.1;
    bodyPivot.add(drl);

    for (const px of [-0.08, 0.07]) {
      const proj = new THREE.Mesh(projLensGeo, headLightEmissiveMat);
      proj.position.set(side * 0.74 + px, 0.56, -2.29);
      bodyPivot.add(proj);

      const shroud = new THREE.Mesh(shroudRingGeo, sharedChromeMat);
      shroud.position.set(side * 0.74 + px, 0.56, -2.285);
      bodyPivot.add(shroud);
    }
  }

  const beamGeo = new THREE.ConeGeometry(2.8, 26, 20, 1, true);
  beamGeo.translate(0, -13, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe6f2ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const headLightBeamLeft = new THREE.Mesh(beamGeo, beamMat);
  headLightBeamLeft.position.set(-0.74, 0.54, -2.35);
  bodyPivot.add(headLightBeamLeft);

  const headLightBeamRight = new THREE.Mesh(beamGeo, beamMat);
  headLightBeamRight.position.set(0.74, 0.54, -2.35);
  bodyPivot.add(headLightBeamRight);

  // 12. High-Poly 10-Spoke Y-Forged Wheels, Wheel-Well Liners & Calipers
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelCoords: [number, number, boolean, boolean][] = [
    [-0.95, -1.42, true, true],
    [0.95, -1.42, false, true],
    [-0.97, 1.42, true, false],
    [0.97, 1.42, false, false],
  ];
  addWheelArchLiners(bodyPivot, wheelCoords, 0.34);

  for (const [wx, wz, isLeft, isFront] of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.34, wz);
    root.add(steerPivot);

    const { hubCarrier, spinGroup } = createDetailedWheel(isLeft, true, true, brakeRotorMat);
    steerPivot.add(hubCarrier);
    wheels.push(spinGroup);
    if (isFront) frontSteerPivots.push(steerPivot);
  }

  return {
    root,
    bodyPivot,
    paintMaterial,
    wheels,
    frontSteerPivots,
    wiperLeft,
    wiperRight,
    tailLightMaterial,
    headLightBeamLeft,
    headLightBeamRight,
    headLightEmissiveMat,
    brakeRotorMat,
    exhaustFlameGroup,
    exhaustFlameMat,
  };
}

export function createPlayerBike(
  textures: ProceduralTexturePack,
  initialPaint: CarPaintId,
  isSoftwareGl: boolean,
): PlayerCarRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintSpec = CAR_PAINTS[initialPaint];
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: paintSpec.hex,
    metalness: paintSpec.metalness,
    roughness: paintSpec.roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.85,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: textures.carbonTexture,
    normalMap: textures.carbonNormalTexture,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.25,
    clearcoat: 0.75,
    envMapIntensity: 0.72,
  });

  const goldForkMat = new THREE.MeshStandardMaterial({
    color: 0xd4a024,
    metalness: 0.88,
    roughness: 0.2,
    envMapIntensity: 0.78,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b8,
    metalness: 0.84,
    roughness: 0.26,
    envMapIntensity: 0.68,
  });

  const titaniumPipeMat = new THREE.MeshStandardMaterial({
    color: 0xb79b76,
    metalness: 0.9,
    roughness: 0.24,
    envMapIntensity: 0.75,
  });

  const brakeRotorMat = new THREE.MeshStandardMaterial({
    color: 0x949ca8,
    roughness: 0.3,
    metalness: 0.86,
    emissive: 0xff4500,
    emissiveIntensity: 0.0,
    envMapIntensity: 0.65,
  });

  // Narrow contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.15, 2.7);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);

  // 1. Engine Block, Cylinder Ribs, Crankcase Covers, Curved Radiator & Twin-Spar Frame
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.46), sharedDarkTrimMat);
  engineBlock.position.set(0, 0.44, -0.04);
  engineBlock.castShadow = !isSoftwareGl;
  bodyPivot.add(engineBlock);

  const clutchCover = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.07, 20), titaniumPipeMat);
  clutchCover.rotation.z = Math.PI / 2;
  clutchCover.position.set(0.17, 0.36, 0.04);
  bodyPivot.add(clutchCover);

  const statorCover = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.06, 20), sharedDarkRimMat);
  statorCover.rotation.z = Math.PI / 2;
  statorCover.position.set(-0.165, 0.37, -0.05);
  bodyPivot.add(statorCover);

  // Curved cooling radiator behind front wheel
  const radiator = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.3, 16, 1, true, -0.35, 0.7),
    sharedRotorMat,
  );
  radiator.rotation.y = Math.PI;
  radiator.position.set(0, 0.52, -0.2);
  bodyPivot.add(radiator);

  // Sculpted Twin-Spar Aluminum Perimeter Frame
  const sparShape = new THREE.Shape();
  sparShape.moveTo(-0.42, 0.82);
  sparShape.quadraticCurveTo(-0.12, 0.76, 0.24, 0.56);
  sparShape.lineTo(0.28, 0.38);
  sparShape.lineTo(0.16, 0.4);
  sparShape.quadraticCurveTo(-0.1, 0.63, -0.44, 0.71);
  sparShape.closePath();
  const sparGeo = createSmoothExtrudedShape(sparShape, 0.045, 0.008, 3, 16);
  for (const side of [-1, 1]) {
    const spar = new THREE.Mesh(sparGeo, alloyMat);
    spar.position.x = side * 0.175;
    bodyPivot.add(spar);
  }

  // 2. Sculpted Superbike Fuel Tank, Open Cockpit Bay, Ram-Air Nose Fairing, Side Fairings & MotoGP Winglets
  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.42, 0.72);
  tankShape.bezierCurveTo(-0.34, 0.955, -0.08, 0.96, 0.18, 0.84);
  tankShape.lineTo(0.16, 0.72);
  tankShape.lineTo(-0.38, 0.68);
  tankShape.closePath();
  const tankGeo = createSmoothExtrudedShape(tankShape, 0.35, 0.05, 5, 20);
  const tank = new THREE.Mesh(tankGeo, paintMaterial);
  tank.castShadow = !isSoftwareGl;
  bodyPivot.add(tank);

  // CNC Anodized Fuel Filler Cap + Carbon Spine Tank Pad & Stomp-Grip Knee Pads
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.018, 24), alloyMat);
  fuelCap.position.set(0, 0.935, -0.18);
  fuelCap.rotation.x = 0.08;
  bodyPivot.add(fuelCap);

  const fuelCapInner = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 18), sharedDarkRimMat);
  fuelCapInner.position.set(0, 0.937, -0.18);
  fuelCapInner.rotation.x = 0.08;
  bodyPivot.add(fuelCapInner);

  const tankPad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.008, 0.22), carbonMat);
  tankPad.position.set(0, 0.915, -0.02);
  tankPad.rotation.x = 0.32;
  bodyPivot.add(tankPad);

  for (const side of [-1, 1]) {
    const kneeGrip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.24), sharedDarkTrimMat);
    kneeGrip.position.set(side * 0.172, 0.82, -0.05);
    kneeGrip.rotation.y = side * -0.16;
    bodyPivot.add(kneeGrip);
  }

  // Sculpted MotoGP Shark-Nose Upper Fairing (keeps cockpit cavity behind z=-0.73 completely open!)
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-0.99, 0.68);
  noseShape.quadraticCurveTo(-0.88, 0.93, -0.71, 0.96);
  noseShape.lineTo(-0.68, 0.72);
  noseShape.quadraticCurveTo(-0.82, 0.62, -0.97, 0.63);
  noseShape.closePath();
  const noseGeo = createSmoothExtrudedShape(noseShape, 0.42, 0.042, 5, 20);
  const upperFairing = new THREE.Mesh(noseGeo, paintMaterial);
  upperFairing.castShadow = !isSoftwareGl;
  bodyPivot.add(upperFairing);

  // Left & right upper cowl flanks framing the cockpit without blocking the TFT dash or clip-ons
  const cowlFlankShape = new THREE.Shape();
  cowlFlankShape.moveTo(-0.74, 0.76);
  cowlFlankShape.quadraticCurveTo(-0.6, 0.96, -0.44, 0.93);
  cowlFlankShape.lineTo(-0.42, 0.75);
  cowlFlankShape.closePath();
  const cowlFlankGeo = createSmoothExtrudedShape(cowlFlankShape, 0.042, 0.012, 3, 14);
  for (const side of [-1, 1]) {
    const flank = new THREE.Mesh(cowlFlankGeo, paintMaterial);
    flank.position.x = side * 0.21;
    bodyPivot.add(flank);
  }

  // Central Ram-Air Intake Scoop
  const ramScoop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.12), carbonMat);
  ramScoop.position.set(0, 0.76, -0.96);
  bodyPivot.add(ramScoop);
  const ramInner = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.13), sharedInteriorMat);
  ramInner.position.set(0, 0.76, -0.965);
  bodyPivot.add(ramInner);

  // Contoured Carbon Belly Pan
  const bellyShape = new THREE.Shape();
  bellyShape.moveTo(-0.62, 0.32);
  bellyShape.lineTo(-0.56, 0.52);
  bellyShape.lineTo(0.28, 0.44);
  bellyShape.lineTo(0.32, 0.24);
  bellyShape.quadraticCurveTo(-0.18, 0.21, -0.62, 0.32);
  bellyShape.closePath();
  const bellyGeo = createSmoothExtrudedShape(bellyShape, 0.34, 0.035, 4, 16);
  const lowerBellyPan = new THREE.Mesh(bellyGeo, carbonMat);
  bodyPivot.add(lowerBellyPan);

  // Layered Aero Side Fairings, Shark-Gill Vents & Bi-Plane MotoGP Carbon Winglets
  const sideCowlingShape = new THREE.Shape();
  sideCowlingShape.moveTo(-0.84, 0.44);
  sideCowlingShape.quadraticCurveTo(-0.74, 0.82, -0.34, 0.86);
  sideCowlingShape.lineTo(-0.1, 0.56);
  sideCowlingShape.lineTo(-0.34, 0.38);
  sideCowlingShape.closePath();
  const sideCowlingGeo = createSmoothExtrudedShape(sideCowlingShape, 0.048, 0.014, 4, 18);

  const wingletShape = new THREE.Shape();
  wingletShape.moveTo(-0.16, 0);
  wingletShape.quadraticCurveTo(0, 0.026, 0.16, 0.005);
  wingletShape.lineTo(0.14, -0.01);
  wingletShape.lineTo(-0.16, -0.012);
  wingletShape.closePath();
  const wingletGeo = new THREE.ExtrudeGeometry(wingletShape, {
    depth: 0.16,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  wingletGeo.rotateY(Math.PI / 2);

  for (const side of [-1, 1]) {
    const sideCowling = new THREE.Mesh(sideCowlingGeo, paintMaterial);
    sideCowling.position.x = side * 0.205;
    bodyPivot.add(sideCowling);

    for (let g = 0; g < 3; g++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.16), sharedInteriorMat);
      gill.position.set(side * 0.228, 0.58 + g * 0.06, -0.32);
      gill.rotation.x = 0.25;
      bodyPivot.add(gill);
    }

    const winglet = new THREE.Mesh(wingletGeo, carbonMat);
    winglet.position.set(side > 0 ? 0.2 : -0.36, 0.74, -0.68);
    winglet.rotation.z = side * -0.16;
    bodyPivot.add(winglet);
  }

  // 3. Optical Double-Bubble Smoked Racing Windscreen + Black Ceramic Mask + MotoGP Carbon Cockpit Binnacle
  const bikeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    roughness: 0.03,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 0.72,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windscreenGeo = createCurvedGlassGeo(0.42, 0.36, 0.078, 0.04, 22, 12);
  const windscreen = new THREE.Mesh(windscreenGeo, bikeGlassMat);
  windscreen.position.set(0, 1.01, -0.705);
  windscreen.rotation.x = -0.78;
  windscreen.renderOrder = 3;
  bodyPivot.add(windscreen);

  // Flush curved rubber edge trim along the exact top lip of the double-bubble racing screen
  const screenRimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.21, 1.137, -0.577),
    new THREE.Vector3(-0.11, 1.177, -0.617),
    new THREE.Vector3(0, 1.192, -0.632),
    new THREE.Vector3(0.11, 1.177, -0.617),
    new THREE.Vector3(0.21, 1.137, -0.577),
  ]);
  const screenRim = new THREE.Mesh(new THREE.TubeGeometry(screenRimCurve, 22, 0.0055, 8, false), sharedDarkTrimMat);
  bodyPivot.add(screenRim);

  // Ceramic-black lower screen mask & fairing nose frame + titanium screen bolts
  const screenMaskGeo = createCurvedGlassGeo(0.415, 0.11, 0.072, 0.012, 16, 4);
  const screenMask = new THREE.Mesh(screenMaskGeo, sharedDarkTrimMat);
  screenMask.position.set(0, 0.926, -0.79);
  screenMask.rotation.x = -0.78;
  bodyPivot.add(screenMask);

  for (const side of [-1, 1]) {
    for (const [bx, by, bz] of [
      [0.145, 0.975, -0.765],
      [0.19, 1.015, -0.665],
    ]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.01, 10), goldForkMat);
      bolt.position.set(side * bx, by, bz);
      bolt.rotation.x = -0.75;
      bodyPivot.add(bolt);
    }

    // Carbon inner fairing cockpit infill & stealth fairing mirror with chrome mirror glass
    const innerInfill = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.016, 0.31), carbonMat);
    innerInfill.position.set(side * 0.185, 0.915, -0.59);
    innerInfill.rotation.z = side * -0.22;
    innerInfill.rotation.x = -0.14;
    bodyPivot.add(innerInfill);

    const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.011, 0.12, 8), sharedDarkTrimMat);
    mirrorStalk.position.set(side * 0.245, 1.045, -0.68);
    mirrorStalk.rotation.z = side * -0.88;
    mirrorStalk.rotation.x = -0.22;
    bodyPivot.add(mirrorStalk);

    const mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.048, 0.03), carbonMat);
    mirrorPod.position.set(side * 0.32, 1.078, -0.66);
    mirrorPod.rotation.y = side * -0.24;
    mirrorPod.rotation.z = side * 0.08;
    bodyPivot.add(mirrorPod);

    const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.102, 0.036), sharedMirrorGlassMat);
    mirrorFace.position.set(side * 0.32, 1.078, -0.644);
    mirrorFace.rotation.y = side * -0.24;
    mirrorFace.rotation.z = side * 0.08;
    bodyPivot.add(mirrorFace);
  }

  // Carbon Instrument Housing Hood + Live 5-inch Full-Color MotoGP TFT Display
  const dashHood = new THREE.Mesh(new THREE.BoxGeometry(0.224, 0.122, 0.038), carbonMat);
  dashHood.position.set(0, 0.992, -0.715);
  dashHood.rotation.x = -0.66;
  bodyPivot.add(dashHood);

  const dashVisorLip = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.013, 0.062), sharedDarkTrimMat);
  dashVisorLip.position.set(0, 1.042, -0.722);
  dashVisorLip.rotation.x = -0.35;
  bodyPivot.add(dashVisorLip);

  const tftScreenMat = new THREE.MeshStandardMaterial({
    map: textures.bikeDashTexture,
    emissive: 0xffffff,
    emissiveMap: textures.bikeDashTexture,
    emissiveIntensity: 1.05,
    roughness: 0.12,
  });
  const tftDash = new THREE.Mesh(new THREE.PlaneGeometry(0.198, 0.102), tftScreenMat);
  tftDash.position.set(0, 0.994, -0.694);
  tftDash.rotation.x = -0.66;
  bodyPivot.add(tftDash);

  // 4. Contoured Seat, Bump-Stop & Hollow-Vented MotoGP Tail Cowl
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 6, 14), sharedSeatMat);
  seat.scale.set(1.25, 0.45, 1.0);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, 0.81, 0.28);
  bodyPivot.add(seat);

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0.36, 0.79);
  tailShape.quadraticCurveTo(0.62, 0.98, 0.96, 1.04);
  tailShape.lineTo(0.92, 0.92);
  tailShape.quadraticCurveTo(0.64, 0.84, 0.4, 0.74);
  tailShape.closePath();
  const tailGeo = createSmoothExtrudedShape(tailShape, 0.28, 0.032, 4, 18);
  const tailCowl = new THREE.Mesh(tailGeo, paintMaterial);
  tailCowl.castShadow = !isSoftwareGl;
  bodyPivot.add(tailCowl);

  // 5. Cast-Aluminum Gull-Wing Swingarm, Rear Sprocket & Drive Chain + Swept 4-into-2 Titanium Exhausts
  const swingShape = new THREE.Shape();
  swingShape.moveTo(0.14, 0.39);
  swingShape.quadraticCurveTo(0.45, 0.44, 0.75, 0.31);
  swingShape.lineTo(0.75, 0.26);
  swingShape.quadraticCurveTo(0.44, 0.33, 0.14, 0.31);
  swingShape.closePath();
  const swingGeo = createSmoothExtrudedShape(swingShape, 0.048, 0.008, 3, 14);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(swingGeo, alloyMat);
    arm.position.x = side * 0.145;
    bodyPivot.add(arm);
  }

  // Swept 4-into-2 Titanium Header Pipes (TubeGeometry) & Akrapovic-style Tapered Cans
  for (const side of [-1, 1]) {
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.08, 0.56, -0.24),
      new THREE.Vector3(side * 0.11, 0.28, -0.26),
      new THREE.Vector3(side * 0.12, 0.23, 0.12),
      new THREE.Vector3(side * 0.135, 0.46, 0.56),
      new THREE.Vector3(side * 0.14, 0.66, 0.68),
    ]);
    const headerPipe = new THREE.Mesh(new THREE.TubeGeometry(headerCurve, 26, 0.022, 10, false), titaniumPipeMat);
    bodyPivot.add(headerPipe);
  }

  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0xb2c0d4, metalness: 0.92, roughness: 0.2, envMapIntensity: 0.78 });
  const mufflerTipGeo = createExhaustTipLatheGeo(0.056, 0.036, 0.44, 24);
  const mufflerCapGeo = new THREE.CylinderGeometry(0.058, 0.052, 0.09, 20);
  mufflerCapGeo.rotateX(Math.PI / 2);

  const exhaustFlameGroup = new THREE.Group();
  const exhaustFlameMat = new THREE.MeshBasicMaterial({
    color: 0xff9f43,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameGeo = new THREE.ConeGeometry(0.044, 0.42, 12);
  flameGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1]) {
    const can = new THREE.Mesh(mufflerTipGeo, exhaustMat);
    can.rotation.x = -0.24;
    can.position.set(side * 0.14, 0.74, 0.85);
    bodyPivot.add(can);

    const endCap = new THREE.Mesh(mufflerCapGeo, carbonMat);
    endCap.rotation.x = -0.24;
    endCap.position.set(side * 0.14, 0.78, 1.03);
    bodyPivot.add(endCap);

    const flame = new THREE.Mesh(flameGeo, exhaustFlameMat);
    flame.position.set(side * 0.14, 0.8, 1.18);
    exhaustFlameGroup.add(flame);
  }
  exhaustFlameGroup.visible = false;
  bodyPivot.add(exhaustFlameGroup);

  // Rear Boomerang LED Taillight & Plate
  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xcc1420,
    emissive: 0xff1122,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  for (const side of [-1, 1]) {
    const tailBlade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.04), tailLightMaterial);
    tailBlade.position.set(side * 0.065, 0.99, 0.95);
    tailBlade.rotation.y = side * -0.28;
    tailBlade.rotation.z = side * 0.15;
    bodyPivot.add(tailBlade);
  }

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.12),
    new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
  );
  rearPlate.position.set(0, 0.72, 1.0);
  bodyPivot.add(rearPlate);

  // Twin Slanted LED Projector Headlights + DRL Eyebrows
  const headLightEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xeef6ff,
    emissive: 0xdbeafe,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  for (const side of [-1, 1]) {
    const drlBrow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.04), headLightEmissiveMat);
    drlBrow.position.set(side * 0.115, 0.81, -0.92);
    drlBrow.rotation.z = side * 0.18;
    bodyPivot.add(drlBrow);

    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), headLightEmissiveMat);
    lens.position.set(side * 0.11, 0.77, -0.92);
    bodyPivot.add(lens);
  }

  const beamGeo = new THREE.ConeGeometry(2.3, 24, 18, 1, true);
  beamGeo.translate(0, -12, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe6f2ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const headLightBeamLeft = new THREE.Mesh(beamGeo, beamMat);
  headLightBeamLeft.position.set(-0.1, 0.78, -0.96);
  bodyPivot.add(headLightBeamLeft);

  const headLightBeamRight = new THREE.Mesh(beamGeo, beamMat);
  headLightBeamRight.position.set(0.1, 0.78, -0.96);
  bodyPivot.add(headLightBeamRight);

  // 6. High-Poly Articulated MotoGP Rider (CapsuleGeometry limbs, armor pads, aero hump & sculpted helmet)
  const riderGroup = new THREE.Group();
  bodyPivot.add(riderGroup);

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.58, metalness: 0.15 });
  const accentSuitMat = new THREE.MeshStandardMaterial({ color: paintSpec.hex, roughness: 0.42, metalness: 0.2 });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x09111f,
    metalness: 0.72,
    roughness: 0.06,
    clearcoat: 1.0,
    envMapIntensity: 1.0,
  });

  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.12, 6, 14), suitMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.position.set(0, 0.92, 0.25);
  riderGroup.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.28, 8, 16), suitMat);
  torso.scale.set(1.12, 1.0, 0.78);
  torso.position.set(0, 1.15, 0.05);
  torso.rotation.x = -0.86;
  torso.castShadow = !isSoftwareGl;
  riderGroup.add(torso);

  const humpShape = new THREE.Shape();
  humpShape.moveTo(-0.14, 0);
  humpShape.quadraticCurveTo(0, 0.1, 0.14, 0.06);
  humpShape.lineTo(0.14, 0);
  humpShape.closePath();
  const humpGeo = createSmoothExtrudedShape(humpShape, 0.17, 0.02, 3, 12);
  const speedHump = new THREE.Mesh(humpGeo, accentSuitMat);
  speedHump.position.set(0, 1.24, 0.14);
  speedHump.rotation.x = -0.82;
  riderGroup.add(speedHump);

  // Sculpted MotoGP Helmet with Chin Guard, Rear Aero Spoiler & Curved Iridium Visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 18), paintMaterial);
  helmet.position.set(0, 1.35, -0.2);
  helmet.scale.set(0.92, 1.0, 1.18);
  helmet.castShadow = !isSoftwareGl;
  riderGroup.add(helmet);

  const helmetSpoiler = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.12), carbonMat);
  helmetSpoiler.position.set(0, 1.42, -0.06);
  helmetSpoiler.rotation.x = -0.25;
  riderGroup.add(helmetSpoiler);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.138, 22, 14, 0, Math.PI, 0.35, 0.7), visorMat);
  visor.rotation.y = Math.PI;
  visor.position.set(0, 1.35, -0.23);
  riderGroup.add(visor);

  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), accentSuitMat);
    shoulder.position.set(side * 0.2, 1.22, -0.09);
    riderGroup.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 6, 12), suitMat);
    upperArm.position.set(side * 0.21, 1.1, -0.19);
    upperArm.rotation.x = 0.72;
    riderGroup.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.18, 6, 12), suitMat);
    forearm.position.set(side * 0.22, 0.99, -0.36);
    forearm.rotation.x = 1.18;
    riderGroup.add(forearm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), accentSuitMat);
    glove.position.set(side * 0.23, 0.94, -0.49);
    riderGroup.add(glove);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 6, 12), suitMat);
    thigh.position.set(side * 0.17, 0.78, 0.11);
    thigh.rotation.x = -0.95;
    riderGroup.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.24, 6, 12), suitMat);
    shin.position.set(side * 0.18, 0.56, 0.13);
    shin.rotation.x = 0.42;
    riderGroup.add(shin);

    const kneeSlider = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.09, 0.08), accentSuitMat);
    kneeSlider.position.set(side * 0.22, 0.67, -0.02);
    riderGroup.add(kneeSlider);

    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 6, 10), sharedDarkTrimMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(side * 0.17, 0.39, 0.2);
    riderGroup.add(boot);
  }

  // 7. Front Steer Assembly (Ohlins USD Gold Forks, CNC Triple Clamps, Levers, Sculpted Carbon Fender, 36-seg 17" Tire & Floating Twin Discs)
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, 0.305, -0.73);
  bodyPivot.add(frontSteerPivot);
  frontSteerPivots.push(frontSteerPivot);

  // CNC Machined Billet Upper Triple Clamp, Anodized Fork Preload Caps, Gold Steering Damper & Clip-Ons
  const upperTriple = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.024, 0.095), alloyMat);
  upperTriple.position.set(0, 0.63, 0.19);
  upperTriple.rotation.x = -0.38;
  frontSteerPivot.add(upperTriple);

  const stemNut = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.016, 6), goldForkMat);
  stemNut.position.set(0, 0.646, 0.19);
  stemNut.rotation.x = -0.38;
  frontSteerPivot.add(stemNut);

  const damperBody = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 12), goldForkMat);
  damperBody.rotation.z = Math.PI / 2;
  damperBody.position.set(0.02, 0.655, 0.235);
  frontSteerPivot.add(damperBody);

  const damperRod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 10), sharedChromeMat);
  damperRod.rotation.z = Math.PI / 2;
  damperRod.position.set(-0.01, 0.655, 0.235);
  frontSteerPivot.add(damperRod);

  const blueAnodizedMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.88, roughness: 0.18 });
  const redSwitchMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const amberFluidMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    roughness: 0.12,
    transparent: true,
    opacity: 0.78,
  });

  let throttleGripPivot: THREE.Group | undefined;
  let brakeLeverPivot: THREE.Group | undefined;
  let clutchLeverPivot: THREE.Group | undefined;

  for (const side of [-1, 1]) {
    const forkOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.44, 16), goldForkMat);
    forkOuter.position.set(side * 0.105, 0.45, 0.11);
    forkOuter.rotation.x = -0.38;
    frontSteerPivot.add(forkOuter);

    // Top Ohlins preload hex cap visible in cockpit view
    const forkCap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.025, 0.018, 12), blueAnodizedMat);
    forkCap.position.set(side * 0.105, 0.652, 0.195);
    forkCap.rotation.x = -0.38;
    frontSteerPivot.add(forkCap);

    const preloadDial = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 6), goldForkMat);
    preloadDial.position.set(side * 0.105, 0.662, 0.2);
    preloadDial.rotation.x = -0.38;
    frontSteerPivot.add(preloadDial);

    const forkInner = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.32, 14), sharedChromeMat);
    forkInner.position.set(side * 0.105, 0.18, -0.01);
    forkInner.rotation.x = -0.38;
    frontSteerPivot.add(forkInner);

    // Clip-on bars, rubber grips, bar-end weights & switchcubes
    const clipOn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.23, 12), sharedDarkTrimMat);
    clipOn.rotation.z = Math.PI / 2;
    clipOn.rotation.y = side * 0.14;
    clipOn.position.set(side * 0.205, 0.642, 0.18);
    frontSteerPivot.add(clipOn);

    if (side > 0) {
      throttleGripPivot = new THREE.Group();
      throttleGripPivot.position.set(0.255, 0.642, 0.19);
      throttleGripPivot.rotation.y = 0.14;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.115, 16), sharedInteriorMat);
      grip.rotation.z = Math.PI / 2;
      throttleGripPivot.add(grip);
      const gripStripe = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.012), redSwitchMat);
      gripStripe.position.set(-0.044, 0.019, -0.005);
      throttleGripPivot.add(gripStripe);
      frontSteerPivot.add(throttleGripPivot);
    } else {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.115, 14), sharedInteriorMat);
      grip.rotation.z = Math.PI / 2;
      grip.rotation.y = side * 0.14;
      grip.position.set(side * 0.255, 0.642, 0.19);
      frontSteerPivot.add(grip);
    }

    const barEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.028, 12), alloyMat);
    barEnd.rotation.z = Math.PI / 2;
    barEnd.rotation.y = side * 0.14;
    barEnd.position.set(side * 0.325, 0.642, 0.2);
    frontSteerPivot.add(barEnd);

    const switchPod = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.046), sharedDarkTrimMat);
    switchPod.position.set(side * 0.185, 0.648, 0.175);
    frontSteerPivot.add(switchPod);

    const switchBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.018, 0.014),
      side > 0 ? redSwitchMat : blueAnodizedMat,
    );
    switchBtn.position.set(side * 0.185, 0.654, 0.198);
    frontSteerPivot.add(switchBtn);

    const leverPivot = new THREE.Group();
    leverPivot.position.set(side * 0.19, 0.635, 0.142);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.012, 0.015), alloyMat);
    lever.position.set(side * 0.056, 0, -0.007);
    lever.rotation.y = side * -0.14;
    leverPivot.add(lever);
    const leverBall = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), alloyMat);
    leverBall.position.set(side * 0.112, 0, -0.015);
    leverPivot.add(leverBall);
    frontSteerPivot.add(leverPivot);
    if (side > 0) {
      brakeLeverPivot = leverPivot;
    } else {
      clutchLeverPivot = leverPivot;
    }

    if (side > 0) {
      // Right-hand Brembo master-cylinder fluid cup visible in cockpit
      const resCup = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.018, 0.036, 14), amberFluidMat);
      resCup.position.set(0.16, 0.692, 0.145);
      frontSteerPivot.add(resCup);
      const resCap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 14), sharedDarkTrimMat);
      resCap.position.set(0.16, 0.712, 0.145);
      frontSteerPivot.add(resCap);
    }

    const frontCaliper = new THREE.Mesh(sharedCaliperGeo, sharedCaliperMat);
    frontCaliper.scale.setScalar(0.86);
    frontCaliper.position.set(side * 0.075, 0, 0);
    if (side < 0) frontCaliper.rotation.y = Math.PI;
    frontSteerPivot.add(frontCaliper);
  }

  // Curved carbon front mudguard hugging front tire
  const frontFenderGeo = new THREE.CylinderGeometry(0.325, 0.325, 0.155, 20, 1, true, -0.65, 1.3);
  frontFenderGeo.rotateZ(Math.PI / 2);
  const frontFender = new THREE.Mesh(frontFenderGeo, carbonMat);
  frontSteerPivot.add(frontFender);

  const bikeFrontTireGeo = createTireLatheGeo(0.305, 0.215, 0.125, 36);
  const bikeFrontRimGeo = createRimBarrelLatheGeo(0.215, 0.11, 36);
  const bikeFrontWheelSpin = new THREE.Group();
  const fTire = new THREE.Mesh(bikeFrontTireGeo, sharedTireMat);
  fTire.castShadow = !isSoftwareGl;
  bikeFrontWheelSpin.add(fTire);
  bikeFrontWheelSpin.add(new THREE.Mesh(bikeFrontRimGeo, sharedDarkRimMat));
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const splay of [-0.18, 0.18]) {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.175, 0.018), sharedDarkRimMat);
      const sa = baseAngle + splay * 0.55;
      spk.rotation.x = baseAngle + splay;
      spk.position.set(0, Math.cos(sa) * 0.112, Math.sin(sa) * 0.112);
      bikeFrontWheelSpin.add(spk);
    }
  }
  for (const side of [-1, 1]) {
    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.175, 0.014, 32).rotateZ(Math.PI / 2),
      brakeRotorMat,
    );
    rotor.position.x = side * 0.072;
    bikeFrontWheelSpin.add(rotor);

    const carrier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.112, 0.018, 24).rotateZ(Math.PI / 2),
      goldForkMat,
    );
    carrier.position.x = side * 0.072;
    bikeFrontWheelSpin.add(carrier);
  }
  frontSteerPivot.add(bikeFrontWheelSpin);
  wheels.push(bikeFrontWheelSpin);

  // Rear 17" Fat 195-section Sportbike Tire, Y-Spokes, Sprocket & Rotor
  const bikeRearTireGeo = createTireLatheGeo(0.305, 0.215, 0.195, 36);
  const bikeRearRimGeo = createRimBarrelLatheGeo(0.215, 0.17, 36);
  const rearWheelSpin = new THREE.Group();
  rearWheelSpin.position.set(0, 0.305, 0.73);
  const rTire = new THREE.Mesh(bikeRearTireGeo, sharedTireMat);
  rTire.castShadow = !isSoftwareGl;
  rearWheelSpin.add(rTire);
  rearWheelSpin.add(new THREE.Mesh(bikeRearRimGeo, sharedDarkRimMat));
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const splay of [-0.18, 0.18]) {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.175, 0.02), sharedDarkRimMat);
      const sa = baseAngle + splay * 0.55;
      spk.rotation.x = baseAngle + splay;
      spk.position.set(0, Math.cos(sa) * 0.112, Math.sin(sa) * 0.112);
      rearWheelSpin.add(spk);
    }
  }
  const rRotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.016, 28).rotateZ(Math.PI / 2),
    brakeRotorMat,
  );
  rRotor.position.x = 0.105;
  rearWheelSpin.add(rRotor);
  const sprocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.135, 0.012, 24).rotateZ(Math.PI / 2),
    goldForkMat,
  );
  sprocket.position.x = -0.105;
  rearWheelSpin.add(sprocket);

  bodyPivot.add(rearWheelSpin);
  wheels.push(rearWheelSpin);

  // Dummy wiper groups so shared PlayerCarRig contract stays clean
  const wiperLeft = new THREE.Group();
  const wiperRight = new THREE.Group();

  return {
    root,
    bodyPivot,
    paintMaterial,
    wheels,
    frontSteerPivots,
    wiperLeft,
    wiperRight,
    tailLightMaterial,
    headLightBeamLeft,
    headLightBeamRight,
    headLightEmissiveMat,
    brakeRotorMat,
    exhaustFlameGroup,
    exhaustFlameMat,
    riderGroup,
    throttleGripPivot,
    brakeLeverPivot,
    clutchLeverPivot,
  };
}

export function createPlayerEvCar(
  textures: ProceduralTexturePack,
  initialPaint: CarPaintId,
  isSoftwareGl: boolean,
): PlayerCarRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintSpec = CAR_PAINTS[initialPaint];
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: paintSpec.hex,
    metalness: paintSpec.metalness,
    roughness: paintSpec.roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.88,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: textures.carbonTexture,
    normalMap: textures.carbonNormalTexture,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.26,
    clearcoat: 0.78,
    envMapIntensity: 0.72,
  });

  const evCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  const brakeRotorMat = new THREE.MeshStandardMaterial({
    color: 0x949ca8,
    roughness: 0.28,
    metalness: 0.88,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.0,
    envMapIntensity: 0.65,
  });

  const shadowGeo = new THREE.PlaneGeometry(2.75, 5.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);

  // 1. Sleek Wind-Tunnel Wedge EV Hypercar Fuselage (high curve & bevel segments)
  const lowerProfile = new THREE.Shape();
  lowerProfile.moveTo(-2.36, 0.18);
  lowerProfile.lineTo(-2.39, 0.38);
  lowerProfile.bezierCurveTo(-2.14, 0.6, -1.6, 0.72, -1.12, 0.76);
  lowerProfile.lineTo(1.94, 0.85);
  lowerProfile.quadraticCurveTo(2.26, 0.84, 2.31, 0.76);
  lowerProfile.lineTo(2.33, 0.26);
  lowerProfile.lineTo(2.04, 0.18);
  lowerProfile.closePath();

  const lowerBodyGeo = createSmoothExtrudedShape(lowerProfile, 1.82, 0.09, 6, 24);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, paintMaterial);
  lowerBody.castShadow = !isSoftwareGl;
  lowerBody.receiveShadow = true;
  bodyPivot.add(lowerBody);

  // Flared EV wheel-arch blisters & flush door handles
  const evFlareGeo = new THREE.TorusGeometry(0.415, 0.032, 10, 24, Math.PI);
  evFlareGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const fFlare = new THREE.Mesh(evFlareGeo, paintMaterial);
    fFlare.position.set(side * 0.96, 0.34, -1.44);
    bodyPivot.add(fFlare);

    const rFlare = new THREE.Mesh(evFlareGeo, paintMaterial);
    rFlare.position.set(side * 0.98, 0.34, 1.44);
    bodyPivot.add(rFlare);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.16), evCyanMat);
    handle.position.set(side * 0.91, 0.71, 0.26);
    bodyPivot.add(handle);
  }

  // Interior + glowing cyan EV widescreen cockpit
  addInteriorCabin(bodyPivot, 1.6, 0.53, 0.1, true);
  const evDashStrip = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.05), evCyanMat);
  evDashStrip.position.set(0, 0.77, -0.5);
  bodyPivot.add(evDashStrip);

  // 2. Curved 3D Panoramic Glass Canopy & Teardrop Roof Rails
  const panoRoofGeo = createCurvedGlassGeo(1.28, 1.4, 0.048, 0.035, 16, 10);
  const panoRoof = new THREE.Mesh(panoRoofGeo, sharedWindowGlassMat);
  panoRoof.position.set(0, 1.19, 0.28);
  panoRoof.renderOrder = 2;
  bodyPivot.add(panoRoof);

  const finShape = new THREE.Shape();
  finShape.moveTo(-0.35, 0);
  finShape.quadraticCurveTo(0.05, 0.075, 0.38, 0.03);
  finShape.lineTo(0.42, 0);
  finShape.closePath();
  const dorsalFinGeo = createSmoothExtrudedShape(finShape, 0.028, 0.005, 3, 12);
  const dorsalFin = new THREE.Mesh(dorsalFinGeo, carbonMat);
  dorsalFin.position.set(0, 1.2, 0.85);
  bodyPivot.add(dorsalFin);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 1.48), paintMaterial);
    rail.position.set(side * 0.65, 1.19, 0.28);
    bodyPivot.add(rail);

    const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.78, 10), sharedDarkTrimMat);
    aPillar.position.set(side * 0.65, 0.99, -0.62);
    aPillar.rotation.x = Math.PI / 2 - 0.56;
    aPillar.rotation.z = side * 0.14;
    bodyPivot.add(aPillar);

    const cPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.04, 1.08, 10), paintMaterial);
    cPillar.position.set(side * 0.65, 1.02, 1.22);
    cPillar.rotation.x = Math.PI / 2 + 0.36;
    cPillar.rotation.z = side * -0.14;
    bodyPivot.add(cPillar);
  }

  const windshieldGeo = createCurvedGlassGeo(1.28, 0.77, 0.048, 0.025, 16, 8);
  const windshield = new THREE.Mesh(windshieldGeo, sharedWindowGlassMat);
  windshield.position.set(0, 0.99, -0.62);
  windshield.rotation.x = -0.56;
  windshield.renderOrder = 2;
  bodyPivot.add(windshield);

  const rearGlassGeo = createCurvedGlassGeo(1.25, 1.06, 0.04, 0.022, 16, 8);
  const rearGlass = new THREE.Mesh(rearGlassGeo, sharedWindowGlassMat);
  rearGlass.position.set(0, 1.02, 1.22);
  rearGlass.rotation.x = 0.36;
  rearGlass.renderOrder = 2;
  bodyPivot.add(rearGlass);

  // 3. Aero Side Skirts, Sealed EV Nose, Side Air Curtains & Active Rear Aero Spoiler / 6-Fin Diffuser
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.052, 0.56), carbonMat);
  frontLip.position.set(0, 0.16, -2.24);
  bodyPivot.add(frontLip);

  for (const side of [-1, 1]) {
    const intakePocket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), sharedInteriorMat);
    intakePocket.position.set(side * 0.78, 0.32, -2.33);
    intakePocket.rotation.y = side * -0.18;
    bodyPivot.add(intakePocket);

    const cyanBlade = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.02, 0.09), evCyanMat);
    cyanBlade.position.set(side * 0.78, 0.32, -2.34);
    cyanBlade.rotation.y = side * -0.18;
    bodyPivot.add(cyanBlade);
  }

  const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.075, 2.86), carbonMat);
  sideSkirt.position.set(0, 0.17, 0);
  bodyPivot.add(sideSkirt);

  const cyanSkirtAccent = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.024, 2.4), evCyanMat);
  cyanSkirtAccent.position.set(0, 0.21, 0);
  bodyPivot.add(cyanSkirtAccent);

  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.15, 0.54), carbonMat);
  diffuserBase.position.set(0, 0.23, 2.16);
  bodyPivot.add(diffuserBase);

  for (const sx of [-0.74, -0.44, -0.15, 0.15, 0.44, 0.74]) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.2, 0.5), carbonMat);
    strake.position.set(sx, 0.23, 2.2);
    bodyPivot.add(strake);
  }

  const activeWingShape = new THREE.Shape();
  activeWingShape.moveTo(-0.15, 0.005);
  activeWingShape.quadraticCurveTo(0, 0.04, 0.15, 0.012);
  activeWingShape.lineTo(0.15, -0.008);
  activeWingShape.lineTo(-0.15, -0.01);
  activeWingShape.closePath();
  const activeWingGeo = createSmoothExtrudedShape(activeWingShape, 1.72, 0.007, 3, 14);
  const ducktail = new THREE.Mesh(activeWingGeo, carbonMat);
  ducktail.position.set(0, 0.94, 2.18);
  ducktail.rotation.x = 0.12;
  bodyPivot.add(ducktail);

  for (const side of [-1, 1]) {
    const actuator = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.09), sharedDarkRimMat);
    actuator.position.set(side * 0.52, 0.87, 2.15);
    bodyPivot.add(actuator);
  }

  // Wipers
  const wiperLeft = new THREE.Group();
  wiperLeft.position.set(-0.55, 0.81, -0.88);
  const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.02, 0.026), sharedDarkTrimMat);
  bladeL.position.set(0.28, 0.01, -0.02);
  wiperLeft.add(bladeL);
  bodyPivot.add(wiperLeft);

  const wiperRight = new THREE.Group();
  wiperRight.position.set(0.02, 0.81, -0.88);
  const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.02, 0.026), sharedDarkTrimMat);
  bladeR.position.set(0.27, 0.01, -0.02);
  wiperRight.add(bladeR);
  bodyPivot.add(wiperRight);

  // Sleek Camera-Pod Side Mirrors
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.16, 6, 10), carbonMat);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(side * 0.99, 0.84, -0.68);
    bodyPivot.add(pod);
  }

  // Full-Width Multi-Pixel Front EV Lightblade & Matrix Projector Cubes
  const headLightEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xe0f7ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 1.35,
    roughness: 0.14,
  });
  const frontBlade = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.032, 0.05), headLightEmissiveMat);
  frontBlade.position.set(0, 0.51, -2.36);
  bodyPivot.add(frontBlade);

  for (const side of [-1, 1]) {
    for (let px = 0; px < 3; px++) {
      const matrixCube = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.036, 0.04), headLightEmissiveMat);
      matrixCube.position.set(side * (0.62 + px * 0.075), 0.555, -2.35);
      bodyPivot.add(matrixCube);
    }
  }

  const beamGeo = new THREE.ConeGeometry(2.8, 26, 20, 1, true);
  beamGeo.translate(0, -13, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe6f6ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const headLightBeamLeft = new THREE.Mesh(beamGeo, beamMat);
  headLightBeamLeft.position.set(-0.74, 0.52, -2.37);
  bodyPivot.add(headLightBeamLeft);

  const headLightBeamRight = new THREE.Mesh(beamGeo, beamMat);
  headLightBeamRight.position.set(0.74, 0.52, -2.37);
  bodyPivot.add(headLightBeamRight);

  // Full-Width Futuristic Rear LED Lightblade + Vertical Aero Fin Light Elements
  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xff1133,
    emissiveIntensity: 1.7,
    roughness: 0.18,
  });
  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 0.05), sharedDarkTrimMat);
  rearFascia.position.set(0, 0.65, 2.31);
  bodyPivot.add(rearFascia);

  const rearBlade = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.042, 0.035), tailLightMaterial);
  rearBlade.position.set(0, 0.67, 2.345);
  bodyPivot.add(rearBlade);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.18),
    new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
  );
  rearPlate.position.set(0, 0.46, 2.35);
  bodyPivot.add(rearPlate);

  // Aero Turbine Wheels + Wheel-Well Liners
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelCoords: [number, number, boolean, boolean][] = [
    [-0.95, -1.44, true, true],
    [0.95, -1.44, false, true],
    [-0.97, 1.44, true, false],
    [0.97, 1.44, false, false],
  ];
  addWheelArchLiners(bodyPivot, wheelCoords, 0.34);

  for (const [wx, wz, isLeft, isFront] of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.34, wz);
    root.add(steerPivot);

    const { hubCarrier, spinGroup } = createDetailedWheel(isLeft, true, true, brakeRotorMat);
    steerPivot.add(hubCarrier);
    wheels.push(spinGroup);
    if (isFront) frontSteerPivots.push(steerPivot);
  }

  const exhaustFlameGroup = new THREE.Group();
  const exhaustFlameMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });

  return {
    root,
    bodyPivot,
    paintMaterial,
    wheels,
    frontSteerPivots,
    wiperLeft,
    wiperRight,
    tailLightMaterial,
    headLightBeamLeft,
    headLightBeamRight,
    headLightEmissiveMat,
    brakeRotorMat,
    exhaustFlameGroup,
    exhaustFlameMat,
  };
}

function createCurvedBumperGeo(width: number, height: number, depth: number, wrapCurve: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, wrapCurve);
  shape.quadraticCurveTo(0, -wrapCurve, hw, wrapCurve);
  shape.lineTo(hw, wrapCurve + depth);
  shape.quadraticCurveTo(0, -wrapCurve + depth, -hw, wrapCurve + depth);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.04, height - 0.04),
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, height * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

const sharedWheelFlareGeo = (() => {
  const geo = new THREE.TorusGeometry(0.39, 0.042, 8, 22, Math.PI);
  geo.rotateY(Math.PI / 2);
  return geo;
})();

const sharedBumperWrapGeo = createCurvedBumperGeo(1.76, 0.26, 0.2, 0.12);

function addSculptedWheelFlares(
  parent: THREE.Group,
  coords: [number, number, boolean, boolean][],
  mat: THREE.Material,
  yCenter = 0.34,
): void {
  for (const [wx, wz] of coords) {
    const flare = new THREE.Mesh(sharedWheelFlareGeo, mat);
    flare.position.set(wx * 1.02, yCenter + 0.02, wz);
    parent.add(flare);
  }
}

function addSedanGreenhouse(
  bodyPivot: THREE.Group,
  w: number,
  roofMat: THREE.Material,
  pillarMat: THREE.Material,
  roofY: number,
  beltY: number,
  zFront: number,
  zRear: number,
): void {
  const glassCenterZ = (zFront + zRear) * 0.5;
  const greenhouseSpan = zRear - zFront;
  const hGlass = roofY - beltY;

  // Cambered aerodynamic roof dome with subtle curvature
  const roofSection = new THREE.Shape();
  const rw = w * 0.385;
  roofSection.moveTo(-rw, -0.02);
  roofSection.quadraticCurveTo(0, 0.055, rw, -0.02);
  roofSection.lineTo(rw, -0.06);
  roofSection.quadraticCurveTo(0, -0.005, -rw, -0.06);
  roofSection.closePath();
  const roofLen = greenhouseSpan * 0.56;
  const roofGeo = new THREE.ExtrudeGeometry(roofSection, {
    depth: roofLen,
    curveSegments: 14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.02,
    bevelSegments: 4,
  });
  roofGeo.translate(0, roofY + 0.015, glassCenterZ - roofLen * 0.5);
  bodyPivot.add(new THREE.Mesh(roofGeo, roofMat));

  // Shark-fin roof antenna
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.06, 0.055, 0.14, 0.065);
  finShape.lineTo(0.15, 0);
  finShape.closePath();
  const finGeo = createSmoothExtrudedShape(finShape, 0.026, 0.005, 2, 8);
  const fin = new THREE.Mesh(finGeo, pillarMat);
  fin.position.set(0, roofY + 0.035, glassCenterZ + roofLen * 0.34);
  bodyPivot.add(fin);

  // Flush sculpted A/B/C pillars with body-colored outer cantrails (zero blocky sticks)
  const aTilt = Math.atan2(greenhouseSpan * 0.22, hGlass);
  const cTilt = Math.atan2(greenhouseSpan * 0.23, hGlass);
  const aLen = Math.hypot(greenhouseSpan * 0.22, hGlass) + 0.04;
  const cLen = Math.hypot(greenhouseSpan * 0.23, hGlass) + 0.04;

  for (const side of [-1, 1]) {
    const aP = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, aLen, 4, 8), roofMat);
    aP.position.set(side * (w * 0.405), (roofY + beltY) * 0.5, zFront + greenhouseSpan * 0.11);
    aP.rotation.x = aTilt;
    aP.rotation.z = side * 0.18;
    bodyPivot.add(aP);

    const bP = new THREE.Mesh(new THREE.BoxGeometry(0.032, hGlass + 0.02, 0.085), pillarMat);
    bP.position.set(side * (w * 0.415), (roofY + beltY) * 0.5, glassCenterZ - 0.04);
    bP.rotation.z = side * 0.19;
    bodyPivot.add(bP);

    const cP = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, cLen, 4, 8), roofMat);
    cP.position.set(side * (w * 0.405), (roofY + beltY) * 0.5, zRear - greenhouseSpan * 0.11);
    cP.rotation.x = -cTilt;
    cP.rotation.z = side * 0.18;
    bodyPivot.add(cP);
  }

  // 3D Curved Reflective Wrap-Around Glass
  const frontWinGeo = createCurvedGlassGeo(w * 0.77, aLen, 0.048, 0.024, 14, 6);
  const frontWin = new THREE.Mesh(frontWinGeo, sharedWindowGlassMat);
  frontWin.position.set(0, (roofY + beltY) * 0.5, zFront + greenhouseSpan * 0.115);
  frontWin.rotation.x = -Math.PI / 2 + aTilt;
  frontWin.renderOrder = 2;
  bodyPivot.add(frontWin);

  const rearWinGeo = createCurvedGlassGeo(w * 0.75, cLen, 0.044, 0.02, 14, 6);
  const rearWin = new THREE.Mesh(rearWinGeo, sharedWindowGlassMat);
  rearWin.position.set(0, (roofY + beltY) * 0.5, zRear - greenhouseSpan * 0.115);
  rearWin.rotation.x = Math.PI / 2 - cTilt;
  rearWin.renderOrder = 2;
  bodyPivot.add(rearWin);

  // Curved Tumblehome Side Daylight Opening (DLO) Glass
  const sideWinGeo = createCurvedGlassGeo(greenhouseSpan * 0.74, hGlass + 0.03, 0.035, 0.015, 12, 4);
  sideWinGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sideWinGeo, sharedWindowGlassMat);
    sw.position.set(side * (w * 0.415), (roofY + beltY) * 0.5, glassCenterZ);
    sw.rotation.z = side * 0.2;
    sw.renderOrder = 2;
    bodyPivot.add(sw);
  }
}

export function createTrafficCar(
  archetype: TrafficArchetype,
  colorHex: number,
  textures: ProceduralTexturePack,
): TrafficCarRig {
  const spec = TRAFFIC_SPECS[archetype];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowGeo = new THREE.PlaneGeometry(spec.width * 1.28, spec.length * 1.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.015;
  root.add(shadow);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: archetype === TrafficArchetype.BoxTruck ? 0.46 : 0.22,
    metalness: archetype === TrafficArchetype.BoxTruck ? 0.2 : 0.46,
    clearcoat: archetype === TrafficArchetype.BoxTruck ? 0.26 : 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.68,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xaa1118,
    emissive: 0xff1a24,
    emissiveIntensity: 0.75,
    roughness: 0.18,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.55,
    roughness: 0.16,
  });

  const leftBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.3,
  });

  const rightBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.3,
  });

  let patrolLightLeftMat: THREE.MeshStandardMaterial | undefined;
  let patrolLightRightMat: THREE.MeshStandardMaterial | undefined;
  let patrolFrontFlashMat: THREE.MeshStandardMaterial | undefined;

  const w = spec.width;
  const len = spec.length;
  const wheels: THREE.Group[] = [];

  if (archetype === TrafficArchetype.BoxTruck) {
    // Aerodynamic Japanese 10-Ton Hino/Isuzu Highway Freight Truck (curved cab, wind deflectors, ribbed aluminum body)
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-len * 0.5 + 0.06, 0.44);
    cabShape.quadraticCurveTo(-len * 0.5 - 0.04, 0.92, -len * 0.5 + 0.04, 1.38);
    cabShape.quadraticCurveTo(-len * 0.5 + 0.14, 1.46, -len * 0.5 + 2.08, 1.44);
    cabShape.lineTo(-len * 0.5 + 2.08, 0.46);
    cabShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(cabShape, w * 0.94, 0.085, 5, 16), bodyMat));

    const cabRoofShape = new THREE.Shape();
    cabRoofShape.moveTo(-len * 0.5 + 0.28, 2.26);
    cabRoofShape.quadraticCurveTo(-len * 0.5 + 0.38, 2.48, -len * 0.5 + 0.65, 2.49);
    cabRoofShape.lineTo(-len * 0.5 + 2.08, 2.48);
    cabRoofShape.lineTo(-len * 0.5 + 2.08, 2.26);
    cabRoofShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(cabRoofShape, w * 0.88, 0.06, 4, 14), bodyMat));

    // Curved corner wind-cheating deflectors on cab front
    for (const side of [-1, 1]) {
      const cornerVane = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.88, 10, 1, false, 0, Math.PI * 0.5), bodyMat);
      cornerVane.position.set(side * (w * 0.44), 1.82, -len * 0.5 + 0.22);
      cornerVane.rotation.y = side > 0 ? Math.PI * 0.5 : Math.PI;
      bodyPivot.add(cornerVane);
    }

    // Iconic Japanese 3-lamp green truck roof speed indicators
    const speedLampMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    for (const sx of [-0.22, 0, 0.22]) {
      const slamp = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), speedLampMat);
      slamp.position.set(sx, 2.52, -len * 0.5 + 0.44);
      bodyPivot.add(slamp);
    }

    addInteriorCabin(bodyPivot, w * 0.85, 1.25, -len * 0.5 + 1.0, false);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.9, 4, 8), bodyMat);
      post.position.set(side * (w * 0.425), 1.86, -len * 0.5 + 0.25);
      post.rotation.x = 0.16;
      bodyPivot.add(post);

      const sideWin = new THREE.Mesh(createCurvedGlassGeo(1.42, 0.78, 0.025, 0.015, 10, 4), sharedWindowGlassMat);
      sideWin.rotation.y = Math.PI / 2;
      sideWin.position.set(side * (w * 0.445), 1.86, -len * 0.5 + 1.05);
      bodyPivot.add(sideWin);
    }

    const cabWindshieldGeo = createCurvedGlassGeo(w * 0.84, 0.9, 0.065, 0.025, 14, 6);
    const cabWindshield = new THREE.Mesh(cabWindshieldGeo, sharedWindowGlassMat);
    cabWindshield.position.set(0, 1.86, -len * 0.5 + 0.17);
    cabWindshield.rotation.x = -Math.PI / 2 + 0.17;
    bodyPivot.add(cabWindshield);

    // Sleek sculpted aerodynamic wind deflector seamlessly meeting cargo box
    const deflectorShape = new THREE.Shape();
    deflectorShape.moveTo(-len * 0.5 + 0.42, 2.46);
    deflectorShape.bezierCurveTo(-len * 0.5 + 0.88, 2.96, -len * 0.5 + 1.48, 3.24, -len * 0.5 + 2.15, 3.28);
    deflectorShape.lineTo(-len * 0.5 + 2.15, 2.46);
    deflectorShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(deflectorShape, w * 0.9, 0.06, 5, 16), bodyMat));

    // Recessed matte grille with triple chrome louver bars
    const truckGrille = new THREE.Mesh(createCurvedBumperGeo(w * 0.72, 0.46, 0.08, 0.04), sharedDarkTrimMat);
    truckGrille.position.set(0, 1.02, -len * 0.5 - 0.01);
    bodyPivot.add(truckGrille);
    for (let bar = 0; bar < 3; bar++) {
      const gBar = new THREE.Mesh(createCurvedBumperGeo(w * 0.68, 0.045, 0.06, 0.04), sharedChromeMat);
      gBar.position.set(0, 0.88 + bar * 0.13, -len * 0.5 - 0.02);
      bodyPivot.add(gBar);
    }

    const bumper = new THREE.Mesh(createCurvedBumperGeo(w * 0.96, 0.3, 0.16, 0.08), sharedChromeMat);
    bumper.position.set(0, 0.46, -len * 0.5 - 0.04);
    bodyPivot.add(bumper);

    // Japanese truck side mirror arms + convex spotter mirrors + underrun bars
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 8), sharedChromeMat);
      arm.rotation.z = side * -1.35;
      arm.position.set(side * (w * 0.52), 1.98, -len * 0.5 + 0.18);
      bodyPivot.add(arm);

      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 4, 8), sharedDarkTrimMat);
      m.position.set(side * (w * 0.61), 1.82, -len * 0.5 + 0.14);
      bodyPivot.add(m);

      const underrun = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len * 0.36, 10), sharedChromeMat);
      underrun.rotation.x = Math.PI / 2;
      underrun.position.set(side * (w * 0.45), 0.44, -0.55);
      bodyPivot.add(underrun);

      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.03), sharedDarkTrimMat);
      mudflap.position.set(side * (w * 0.39), 0.24, len * 0.46);
      bodyPivot.add(mudflap);
    }

    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.35, 18), sharedChromeMat);
    fuelTank.rotation.x = Math.PI / 2;
    fuelTank.position.set(w * 0.36, 0.48, -0.55);
    bodyPivot.add(fuelTank);

    // Chamfered aluminum wing-van cargo box (extruded profile instead of raw brick)
    const cargoLen = len - 2.38;
    const cargoShape = new THREE.Shape();
    cargoShape.moveTo(-w * 0.5, 0.74);
    cargoShape.lineTo(-w * 0.5, 3.16);
    cargoShape.quadraticCurveTo(-w * 0.49, 3.3, -w * 0.4, 3.3);
    cargoShape.lineTo(w * 0.4, 3.3);
    cargoShape.quadraticCurveTo(w * 0.49, 3.3, w * 0.5, 3.16);
    cargoShape.lineTo(w * 0.5, 0.74);
    cargoShape.closePath();
    const cargoGeo = new THREE.ExtrudeGeometry(cargoShape, {
      depth: cargoLen,
      curveSegments: 8,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    cargoGeo.translate(0, 0, -cargoLen * 0.5 + 1.12);
    const cargoMat = new THREE.MeshStandardMaterial({ color: 0xd3dbe4, roughness: 0.42, metalness: 0.52, envMapIntensity: 0.48 });
    const cargo = new THREE.Mesh(cargoGeo, cargoMat);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    bodyPivot.add(cargo);

    const ribMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.7 });
    for (let z = -1.5; z <= 3.8; z += 1.32) {
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.42, 0.07), ribMat);
        rib.position.set(side * (w * 0.515), 2.02, z);
        bodyPivot.add(rib);
      }
    }

    for (const lx of [-0.34, 0.34]) {
      const latchRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.32, 10), sharedChromeMat);
      latchRod.position.set(lx, 2.02, len * 0.5 + 0.03);
      bodyPivot.add(latchRod);
    }

    const frame = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.42, len * 0.94), sharedDarkTrimMat);
    frame.position.set(0, 0.52, 0);
    bodyPivot.add(frame);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.21),
      new THREE.MeshStandardMaterial({ map: textures.plateGreen, roughness: 0.4 }),
    );
    plate.position.set(0, 0.55, len * 0.5 + 0.04);
    bodyPivot.add(plate);

    for (const wz of [-len * 0.36, len * 0.2, len * 0.37]) {
      for (const side of [-1, 1]) {
        const { hubCarrier, spinGroup } = createDetailedWheel(side < 0, false, false);
        hubCarrier.position.set(side * (w * 0.45), 0.43, wz);
        hubCarrier.scale.set(wz > 0 ? 1.52 : 1.26, 1.26, 1.26);
        root.add(hubCarrier);
        wheels.push(spinGroup);
      }
    }
  } else if (archetype === TrafficArchetype.KeiWagon) {
    // Japanese Sculpted Kei Tall Wagon (smooth rounded hood, wrap-around bumper & rear roof wing)
    const keiShape = new THREE.Shape();
    keiShape.moveTo(-len * 0.5 + 0.06, 0.23);
    keiShape.quadraticCurveTo(-len * 0.5 - 0.03, 0.52, -len * 0.5 + 0.03, 0.74);
    keiShape.bezierCurveTo(-len * 0.44, 0.9, -len * 0.34, 0.94, -len * 0.24, 0.96);
    keiShape.lineTo(len * 0.46, 0.96);
    keiShape.quadraticCurveTo(len * 0.51, 0.92, len * 0.49, 0.25);
    keiShape.closePath();
    const keiLower = createSmoothExtrudedShape(keiShape, w * 0.98, 0.07, 5, 18);
    bodyPivot.add(new THREE.Mesh(keiLower, bodyMat));
    addInteriorCabin(bodyPivot, w, 0.72, 0.15, false);
    addSedanGreenhouse(bodyPivot, w, bodyMat, sharedDarkTrimMat, 1.63, 0.95, -0.78, 1.38);

    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.045, 0.14), bodyMat);
    rearWing.position.set(0, 1.62, 1.34);
    bodyPivot.add(rearWing);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.4, 8), sharedDarkTrimMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side * (w * 0.34), 1.67, 0.3);
      bodyPivot.add(rail);
    }

    const keiBumper = new THREE.Mesh(createCurvedBumperGeo(w * 0.96, 0.22, 0.16, 0.09), bodyMat);
    keiBumper.position.set(0, 0.34, -len * 0.5 + 0.02);
    bodyPivot.add(keiBumper);

    const grille = new THREE.Mesh(createCurvedBumperGeo(w * 0.64, 0.17, 0.06, 0.05), sharedChromeMat);
    grille.position.set(0, 0.56, -len * 0.5 - 0.02);
    bodyPivot.add(grille);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.16),
      new THREE.MeshStandardMaterial({ map: textures.plateYellow, roughness: 0.4 }),
    );
    plate.position.set(0, 0.44, len * 0.5 + 0.03);
    bodyPivot.add(plate);
  } else if (archetype === TrafficArchetype.PatrolCar) {
    // Sleek Two-Tone Crown Expressway Patrol Interceptor
    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(-len * 0.5 + 0.08, 0.22);
    lowerShape.quadraticCurveTo(-len * 0.5 - 0.03, 0.44, -len * 0.5 + 0.02, 0.62);
    lowerShape.lineTo(-len * 0.22, 0.66);
    lowerShape.lineTo(len * 0.48, 0.66);
    lowerShape.quadraticCurveTo(len * 0.51, 0.46, len * 0.49, 0.24);
    lowerShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(lowerShape, w * 0.98, 0.065, 5, 18), sharedDarkTrimMat));

    const whiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xdcdfe3,
      roughness: 0.18,
      metalness: 0.24,
      clearcoat: 0.9,
      envMapIntensity: 0.68,
    });
    const upperBeltShape = new THREE.Shape();
    upperBeltShape.moveTo(-len * 0.48, 0.64);
    upperBeltShape.bezierCurveTo(-len * 0.38, 0.78, -len * 0.28, 0.84, -len * 0.18, 0.86);
    upperBeltShape.lineTo(len * 0.47, 0.85);
    upperBeltShape.quadraticCurveTo(len * 0.5, 0.76, len * 0.48, 0.64);
    upperBeltShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(upperBeltShape, w * 0.96, 0.06, 5, 18), whiteMat));

    const frontBumper = new THREE.Mesh(sharedBumperWrapGeo, sharedDarkTrimMat);
    frontBumper.scale.set(w / 1.84, 1, 1);
    frontBumper.position.set(0, 0.34, -len * 0.5 + 0.02);
    bodyPivot.add(frontBumper);

    addInteriorCabin(bodyPivot, w, 0.6, 0.1, false);
    addSedanGreenhouse(bodyPivot, w, whiteMat, sharedDarkTrimMat, 1.38, 0.85, -0.95, 1.25);

    const crownGrille = new THREE.Mesh(createCurvedBumperGeo(w * 0.48, 0.2, 0.06, 0.045), sharedChromeMat);
    crownGrille.position.set(0, 0.49, -len * 0.5 - 0.02);
    bodyPivot.add(crownGrille);

    const goldCrest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.03, 18),
      new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.88, roughness: 0.22 }),
    );
    goldCrest.rotation.x = Math.PI / 2;
    goldCrest.position.set(0, 0.52, -len * 0.5 - 0.035);
    bodyPivot.add(goldCrest);

    const bugDeflector = new THREE.Mesh(createCurvedGlassGeo(w * 0.76, 0.1, 0.035, 0.01, 10, 4), sharedWindowGlassMat);
    bugDeflector.position.set(0, 0.79, -len * 0.43);
    bugDeflector.rotation.x = -0.62;
    bodyPivot.add(bugDeflector);

    // Sculpted Aero Boomerang Patrol Lightbar
    const barRise = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.72, 4, 10), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    barRise.rotation.z = Math.PI / 2;
    barRise.position.set(0, 1.44, 0.08);
    bodyPivot.add(barRise);

    patrolLightLeftMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1111, emissiveIntensity: 2.2 });
    patrolLightRightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1111, emissiveIntensity: 0.4 });
    patrolFrontFlashMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1111, emissiveIntensity: 1.5 });

    const beaconL = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.36, 6, 12), patrolLightLeftMat);
    beaconL.rotation.z = Math.PI / 2;
    beaconL.rotation.y = 0.18;
    beaconL.position.set(-0.32, 1.56, 0.11);
    bodyPivot.add(beaconL);

    const beaconR = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.36, 6, 12), patrolLightRightMat);
    beaconR.rotation.z = Math.PI / 2;
    beaconR.rotation.y = -0.18;
    beaconR.position.set(0.32, 1.56, 0.11);
    bodyPivot.add(beaconR);

    for (const side of [-1, 1]) {
      const fFlash = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.08, 4, 8), patrolFrontFlashMat);
      fFlash.rotation.z = Math.PI / 2;
      fFlash.position.set(side * 0.28, 0.56, -len * 0.5 - 0.02);
      bodyPivot.add(fFlash);
    }

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, 0.17),
      new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
    );
    plate.position.set(0, 0.48, len * 0.5 + 0.03);
    bodyPivot.add(plate);
  } else {
    // Sleek Sculpted Sedan or Wide-Hip Sports Coupe (bezier body curves, wraparound bumpers & diffuser)
    const isCoupe = archetype === TrafficArchetype.SportsCoupe;
    const bodyShape = new THREE.Shape();
    if (isCoupe) {
      bodyShape.moveTo(-len * 0.5 + 0.08, 0.19);
      bodyShape.quadraticCurveTo(-len * 0.5 - 0.04, 0.38, -len * 0.5 + 0.02, 0.5);
      bodyShape.bezierCurveTo(-len * 0.42, 0.67, -len * 0.3, 0.72, -len * 0.22, 0.75);
      bodyShape.lineTo(1.38, 0.85);
      bodyShape.quadraticCurveTo(len * 0.48, 0.83, len * 0.49, 0.72);
      bodyShape.quadraticCurveTo(len * 0.51, 0.44, len * 0.48, 0.22);
    } else {
      bodyShape.moveTo(-len * 0.5 + 0.07, 0.21);
      bodyShape.quadraticCurveTo(-len * 0.5 - 0.03, 0.42, -len * 0.5 + 0.02, 0.55);
      bodyShape.bezierCurveTo(-len * 0.4, 0.72, -len * 0.28, 0.76, -len * 0.2, 0.79);
      bodyShape.lineTo(1.36, 0.87);
      bodyShape.quadraticCurveTo(len * 0.48, 0.85, len * 0.49, 0.78);
      bodyShape.quadraticCurveTo(len * 0.51, 0.46, len * 0.48, 0.24);
    }
    bodyShape.closePath();

    const beltGeo = createSmoothExtrudedShape(bodyShape, w * 0.98, 0.072, 5, 20);
    const lowerBodyMesh = new THREE.Mesh(beltGeo, bodyMat);
    lowerBodyMesh.castShadow = true;
    lowerBodyMesh.receiveShadow = true;
    bodyPivot.add(lowerBodyMesh);

    // Sculpted wraparound front & rear bumpers + side skirts
    const frontBump = new THREE.Mesh(sharedBumperWrapGeo, bodyMat);
    frontBump.scale.set(w / 1.84, 1, 1);
    frontBump.position.set(0, 0.33, -len * 0.5 + 0.02);
    bodyPivot.add(frontBump);

    const rearBump = new THREE.Mesh(sharedBumperWrapGeo, bodyMat);
    rearBump.scale.set(w / 1.84, 1, 1);
    rearBump.rotation.y = Math.PI;
    rearBump.position.set(0, 0.35, len * 0.5 - 0.02);
    bodyPivot.add(rearBump);

    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, len * 0.46, 4, 8), sharedDarkTrimMat);
      skirt.rotation.x = Math.PI / 2;
      skirt.position.set(side * (w * 0.48), 0.21, 0);
      bodyPivot.add(skirt);
    }

    addInteriorCabin(bodyPivot, w, 0.56, 0.12, isCoupe);
    addSedanGreenhouse(
      bodyPivot,
      w,
      bodyMat,
      sharedDarkTrimMat,
      isCoupe ? 1.2 : 1.36,
      isCoupe ? 0.78 : 0.84,
      isCoupe ? -0.92 : -0.96,
      isCoupe ? 1.22 : 1.26,
    );

    const grille = new THREE.Mesh(createCurvedBumperGeo(w * 0.56, 0.18, 0.06, 0.05), sharedInteriorMat);
    grille.position.set(0, 0.45, -len * 0.5 - 0.025);
    bodyPivot.add(grille);

    const grilleChrome = new THREE.Mesh(createCurvedBumperGeo(w * 0.52, 0.024, 0.06, 0.05), sharedChromeMat);
    grilleChrome.position.set(0, 0.47, -len * 0.5 - 0.03);
    bodyPivot.add(grilleChrome);

    if (isCoupe) {
      const wingShape = new THREE.Shape();
      wingShape.moveTo(-0.1, 0);
      wingShape.quadraticCurveTo(0, 0.032, 0.12, 0.01);
      wingShape.lineTo(0.11, -0.01);
      wingShape.lineTo(-0.1, -0.012);
      wingShape.closePath();
      const lipWing = new THREE.Mesh(createSmoothExtrudedShape(wingShape, w * 0.88, 0.012, 3, 10), sharedDarkTrimMat);
      lipWing.position.set(0, 0.96, len * 0.43);
      bodyPivot.add(lipWing);
      for (const side of [-1, 1]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.12, 0.09), sharedDarkTrimMat);
        pylon.position.set(side * (w * 0.24), 0.9, len * 0.42);
        bodyPivot.add(pylon);
      }
    }

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, 0.17),
      new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
    );
    plate.position.set(0, 0.46, len * 0.5 + 0.035);
    bodyPivot.add(plate);
  }

  if (archetype !== TrafficArchetype.BoxTruck) {
    for (const side of [-1, 1]) {
      const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 10), bodyMat);
      mirror.scale.set(1.28, 0.64, 0.92);
      mirror.position.set(side * (w * 0.53), 0.86, -0.52);
      bodyPivot.add(mirror);

      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.1, 4, 6), sharedChromeMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(side * (w * 0.502), 0.72, 0.14);
      bodyPivot.add(handle);
    }

    const exhaust = new THREE.Mesh(createExhaustTipLatheGeo(0.044, 0.032, 0.14, 16), sharedChromeMat);
    exhaust.position.set(w * 0.28, 0.24, len * 0.5 + 0.01);
    bodyPivot.add(exhaust);
    if (archetype === TrafficArchetype.SportsCoupe || archetype === TrafficArchetype.PatrolCar) {
      const exhaustL = new THREE.Mesh(createExhaustTipLatheGeo(0.044, 0.032, 0.14, 16), sharedChromeMat);
      exhaustL.position.set(-w * 0.28, 0.24, len * 0.5 + 0.01);
      bodyPivot.add(exhaustL);
    }

    const wheelZOff = len * 0.31;
    const wheelXOff = w * 0.46;
    const coords: [number, number, boolean, boolean][] = [
      [-wheelXOff, -wheelZOff, true, true],
      [wheelXOff, -wheelZOff, false, true],
      [-wheelXOff, wheelZOff, true, false],
      [wheelXOff, wheelZOff, false, false],
    ];
    addWheelArchLiners(bodyPivot, coords, 0.33);
    addSculptedWheelFlares(bodyPivot, coords, bodyMat, 0.33);

    for (const [wx, wz, isLeft] of coords) {
      const { hubCarrier, spinGroup } = createDetailedWheel(isLeft, false, archetype === TrafficArchetype.SportsCoupe);
      hubCarrier.position.set(wx, 0.33, wz);
      root.add(hubCarrier);
      wheels.push(spinGroup);
    }
  }

  // Sculpted wrap-around LED headlight & taillight clusters (angled capsules + projector pods)
  const lightY = archetype === TrafficArchetype.BoxTruck ? 0.72 : 0.58;
  const hlBezelGeo = new THREE.CapsuleGeometry(0.052, 0.24, 4, 10);
  hlBezelGeo.rotateZ(Math.PI / 2);
  const hlStripGeo = new THREE.CapsuleGeometry(0.022, 0.22, 4, 8);
  hlStripGeo.rotateZ(Math.PI / 2);
  const tlStripGeo = new THREE.CapsuleGeometry(0.036, 0.28, 4, 10);
  tlStripGeo.rotateZ(Math.PI / 2);
  const blinkPodGeo = new THREE.CapsuleGeometry(0.028, 0.08, 4, 8);
  blinkPodGeo.rotateZ(Math.PI / 2);

  for (const side of [-1, 1]) {
    const hlBezel = new THREE.Mesh(hlBezelGeo, sharedDarkTrimMat);
    hlBezel.position.set(side * (w * 0.34), lightY, -len * 0.49);
    hlBezel.rotation.y = side * -0.22;
    bodyPivot.add(hlBezel);

    const hl = new THREE.Mesh(hlStripGeo, headLightMat);
    hl.position.set(side * (w * 0.34), lightY + 0.01, -len * 0.505);
    hl.rotation.y = side * -0.22;
    bodyPivot.add(hl);

    const tlBezel = new THREE.Mesh(hlBezelGeo, sharedDarkTrimMat);
    tlBezel.position.set(side * (w * 0.34), lightY + 0.05, len * 0.485);
    tlBezel.rotation.y = side * 0.18;
    bodyPivot.add(tlBezel);

    const tl = new THREE.Mesh(tlStripGeo, tailLightMat);
    tl.position.set(side * (w * 0.33), lightY + 0.05, len * 0.5);
    tl.rotation.y = side * 0.18;
    bodyPivot.add(tl);

    const blinker = new THREE.Mesh(blinkPodGeo, side < 0 ? leftBlinkerMat : rightBlinkerMat);
    blinker.position.set(side * (w * 0.43), lightY + 0.05, len * 0.485);
    blinker.rotation.y = side * 0.28;
    bodyPivot.add(blinker);
  }

  return {
    root,
    bodyPivot,
    wheels,
    tailLightMat,
    headLightMat,
    leftBlinkerMat,
    rightBlinkerMat,
    patrolLightLeftMat,
    patrolLightRightMat,
    patrolFrontFlashMat,
  };
}

function createParkedVehicleMesh(
  kind: 'sedan' | 'kei' | 'sports' | 'truck',
  colorHex: number,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: kind === 'truck' ? 0.5 : 0.25,
    metalness: kind === 'truck' ? 0.15 : 0.45,
    clearcoat: kind === 'truck' ? 0.15 : 0.72,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.28 });

  if (kind === 'truck') {
    const cabGeo = buildExtrudedProfile(
      [
        [-4.0, 0.46],
        [-4.0, 2.35],
        [-3.75, 2.45],
        [-2.05, 2.45],
        [-2.05, 0.46],
      ],
      2.2,
      0.06,
    );
    g.add(new THREE.Mesh(cabGeo, bodyMat));

    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(2.36, 2.55, 6.2),
      new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.5, metalness: 0.35 }),
    );
    cargo.position.set(0, 1.95, 1.2);
    g.add(cargo);

    const wind = new THREE.Mesh(createCurvedGlassGeo(1.9, 0.74, 0.04, 0.015, 10, 4), glassMat);
    wind.rotation.x = -Math.PI / 2 + 0.14;
    wind.position.set(0, 1.85, -3.99);
    g.add(wind);

    for (const wz of [-2.8, 1.6, 3.1]) {
      for (const sx of [-1.05, 1.05]) {
        const w = new THREE.Mesh(sharedTireGeo, sharedTireMat);
        w.scale.set(1.22, 1.24, 1.24);
        w.position.set(sx, 0.42, wz);
        g.add(w);
      }
    }
  } else {
    const len = kind === 'kei' ? 3.35 : 4.55;
    const wid = kind === 'kei' ? 1.56 : 1.82;
    const h = kind === 'sports' ? 1.22 : kind === 'kei' ? 1.56 : 1.38;

    const lowerGeo = buildExtrudedProfile(
      [
        [-len * 0.5, 0.22],
        [-len * 0.5, 0.68],
        [-len * 0.24, 0.78],
        [len * 0.49, 0.78],
        [len * 0.5, 0.24],
      ],
      wid,
      0.05,
    );
    g.add(new THREE.Mesh(lowerGeo, bodyMat));

    const cabinGeo = buildExtrudedProfile(
      [
        [-len * 0.24, 0.76],
        [-len * 0.14, h - 0.04],
        [len * 0.24, h - 0.04],
        [len * 0.36, 0.76],
      ],
      wid * 0.84,
      0.04,
    );
    g.add(new THREE.Mesh(cabinGeo, glassMat));

    const roof = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.78, 0.07, len * 0.38), bodyMat);
    roof.position.set(0, h, 0.14);
    g.add(roof);

    for (const wz of [-len * 0.31, len * 0.31]) {
      for (const sx of [-wid * 0.46, wid * 0.46]) {
        const w = new THREE.Mesh(sharedTireGeo, sharedTireMat);
        w.scale.setScalar(0.88);
        w.position.set(sx, 0.3, wz);
        g.add(w);

        const hub = new THREE.Mesh(sharedHubGeo, sharedRimMat);
        hub.scale.setScalar(0.88);
        hub.position.set(sx, 0.3, wz);
        g.add(hub);
      }
    }
  }
  return g;
}

function createPalmTree(height = 7.5): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6e33, roughness: 0.74, side: THREE.DoubleSide });

  const trunkPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const r = THREE.MathUtils.lerp(0.34, 0.17, t) + Math.sin(t * 26) * 0.014;
    trunkPts.push(new THREE.Vector2(r, t * height));
  }
  const trunkGeo = new THREE.LatheGeometry(trunkPts, 12);
  const pos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / height;
    pos.setX(i, pos.getX(i) + Math.sin(t * Math.PI * 0.7) * 0.28);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  g.add(trunk);

  const frondGeo = new THREE.PlaneGeometry(0.75, 3.1, 4, 10);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i) + 1.55; // 0..3.1 along frond
    const t = fy / 3.1;
    const taper = Math.sin(t * Math.PI) * 1.05;
    const droop = -Math.pow(t, 1.8) * 1.15;
    const vFold = -Math.abs(fx) * 0.28;
    fPos.setXYZ(i, fx * taper, droop + vFold, fy);
  }
  frondGeo.computeVertexNormals();

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const tierPitch = i % 2 === 0 ? 0.18 : -0.15;
    const frond = new THREE.Mesh(frondGeo, leafMat);
    frond.position.set(0.26, height - 0.12, 0);
    frond.rotation.y = angle;
    frond.rotation.x = tierPitch;
    g.add(frond);
  }
  return g;
}

function addFuelStation(group: THREE.Group, x: number, z: number, brandColor: number, stripeColor: number): void {
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.3 });
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.55, 16.5),
    new THREE.MeshStandardMaterial({ color: brandColor, roughness: 0.38, metalness: 0.25 }),
  );
  roof.position.set(x, 5.1, z);
  group.add(roof);

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(8.7, 0.22, 16.6),
    new THREE.MeshStandardMaterial({ color: stripeColor, emissive: stripeColor, emissiveIntensity: 0.45 }),
  );
  fascia.position.set(x, 4.9, z);
  group.add(fascia);

  for (const pz of [z - 5.2, z + 5.2]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 5.0, 8), pillarMat);
    pillar.position.set(x, 2.5, pz);
    group.add(pillar);

    const pump = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 1.45, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    );
    pump.position.set(x, 0.72, pz + (pz < z ? 2.2 : -2.2));
    group.add(pump);
  }
}

function addPlazaParkedVehicles(
  group: THREE.Group,
  passengerX: number,
  truckX: number,
  zOffsetsPassenger: number[],
  zOffsetsTruck: number[],
): void {
  const carColors = [0xdcdfe3, 0x1e293b, 0x991b1b, 0x1d4ed8, 0x64748b, 0xd97706];
  const truckColors = [0xe2e8f0, 0x1d4ed8, 0x15803d, 0x94a3b8];

  zOffsetsPassenger.forEach((pz, i) => {
    const kind = i % 3 === 0 ? 'kei' : 'sedan';
    const car = createParkedVehicleMesh(kind, carColors[i % carColors.length]);
    car.position.set(passengerX, 0.02, pz);
    car.rotation.y = Math.PI / 2; // Parked perpendicular facing terminal building
    group.add(car);
  });

  zOffsetsTruck.forEach((tz, i) => {
    const truck = createParkedVehicleMesh('truck', truckColors[i % truckColors.length]);
    truck.position.set(truckX, 0.02, tz);
    truck.rotation.y = 0.22; // Angled pull-through truck bay
    group.add(truck);
  });
}

function addPlayerParkingBay(group: THREE.Group, x: number, z: number): void {
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.4,
    roughness: 0.35,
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

  // Translucent emerald bay highlight on asphalt
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 0.25, bayL - 0.25), padMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(x, 0.032, z);
  group.add(floor);

  // Crisp glowing U-frame lines (open on +Z entry side and -Z exit side)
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

  // Subtle yellow/black wheel stopper curb at the front (-Z) end
  const stopper = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.11, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 }),
  );
  stopper.position.set(x, 0.055, z - bayL * 0.5 + 0.45);
  group.add(stopper);

  // Roadside "P" illuminated pole beacon beside the left edge of the bay
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 2.7, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.4 }),
  );
  pole.position.set(x - bayW * 0.5 - 0.45, 1.35, z - bayL * 0.35);
  group.add(pole);

  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.95, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x059669, emissive: 0x10b981, emissiveIntensity: 1.1, roughness: 0.3 }),
  );
  badge.position.set(x - bayW * 0.5 - 0.45, 2.75, z - bayL * 0.35);
  group.add(badge);

  const pVertical = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.55, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }),
  );
  pVertical.position.set(x - bayW * 0.5 - 0.58, 2.75, z - bayL * 0.35);
  group.add(pVertical);

  const pLoop = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.28, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }),
  );
  pLoop.position.set(x - bayW * 0.5 - 0.41, 2.88, z - bayL * 0.35);
  group.add(pLoop);
}

function addSaExitGate(group: THREE.Group, isPa: boolean, textures: ProceduralTexturePack): void {
  const exitZ = isPa ? -56 : -76;
  const centerX = isPa ? -23.6 : -30.5;
  const spanW = isPa ? 15.5 : 23.0;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.38 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });

  // Overhead Cantilevered / Portal Green NEXCO Exit Gantry facing +Z (toward exiting cars!)
  const pillarGeo = new THREE.CylinderGeometry(0.18, 0.22, 6.2, 8);
  const leftPillar = new THREE.Mesh(pillarGeo, steelMat);
  leftPillar.position.set(centerX - spanW * 0.5, 3.1, exitZ);
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, steelMat);
  rightPillar.position.set(centerX + spanW * 0.5, 3.1, exitZ);
  group.add(rightPillar);

  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW + 0.8, 0.38, 0.38), steelMat);
  crossBeam.position.set(centerX, 6.0, exitZ);
  group.add(crossBeam);

  const signMat = new THREE.MeshStandardMaterial({
    map: textures.saExitSignTexture,
    emissive: 0xffffff,
    emissiveMap: textures.saExitSignTexture,
    emissiveIntensity: 0.72,
    roughness: 0.32,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(Math.min(16.5, spanW - 1.2), 2.55, 0.2), [
    frameMat,
    frameMat,
    frameMat,
    frameMat,
    signMat, // +Z facing approaching exiting player
    frameMat,
  ]);
  signBoard.position.set(centerX, 6.05, exitZ + 0.26);
  group.add(signBoard);

  // Dual amber caution beacons atop exit gantry
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
  });
  for (const sx of [centerX - 4.2, centerX + 4.2]) {
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), beaconMat);
    beacon.position.set(sx, 7.6, exitZ + 0.26);
    group.add(beacon);
  }

  // Painted white exit directional arrows on plaza/throat asphalt pointing toward exit ramp (-Z)
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.38,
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

  // Orange reflective channelizing bollards flanking the exit throat
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.5,
    roughness: 0.4,
  });
  for (let i = 0; i < 4; i++) {
    const bz = exitZ + 8 - i * 8;
    const bLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.85, 8), bollardMat);
    bLeft.position.set(centerX - spanW * 0.46, 0.42, bz);
    group.add(bLeft);

    const bRight = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.85, 8), bollardMat);
    bRight.position.set(centerX + spanW * 0.46, 0.42, bz);
    group.add(bRight);
  }
}

export function createGoreNoseAssembly(
  textures: ProceduralTexturePack,
  mode: 'diverge' | 'merge',
): THREE.Group {
  const g = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.4 });
  const tex = mode === 'diverge' ? textures.goreSplitSignTexture : textures.mergeWarningSignTexture;
  const signMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });

  if (mode === 'diverge') {
    // Yellow & black impact attenuator cushion drums at diverge gore tip
    const drumMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
    for (let i = 0; i < 3; i++) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.92, 12), drumMat);
      drum.position.set(0, 0.46, -i * 1.05);
      g.add(drum);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.2, 12), stripeMat);
      band.position.set(0, 0.62, -i * 1.05);
      g.add(band);
    }

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 8), poleMat);
    pole.position.set(0, 1.8, -2.5);
    g.add(pole);

    const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.75, 0.14), [
      backMat,
      backMat,
      backMat,
      backMat,
      signMat,
      backMat,
    ]);
    board.position.set(0, 3.55, -2.5);
    g.add(board);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 2.2 }),
    );
    beacon.position.set(0, 4.6, -2.5);
    g.add(beacon);
  } else {
    // Merge gore: sign pole right at the downstream island tip (z = +0.8), plus slim flexible bollards along zebra gore (-Z)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 8), poleMat);
    pole.position.set(0, 1.8, 0.8);
    g.add(pole);

    const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.65, 0.14), [
      backMat,
      backMat,
      backMat,
      backMat,
      signMat,
      backMat,
    ]);
    board.position.set(0, 3.55, 0.8);
    g.add(board);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 2.2 }),
    );
    beacon.position.set(0, 4.55, 0.8);
    g.add(beacon);

    // Slim orange reflective flexible bollards down the painted merge gore chevron wedge
    const bollardMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffffff,
      emissiveIntensity: 0.4,
      roughness: 0.3,
    });
    for (let i = 0; i < 4; i++) {
      const bz = -2.8 - i * 4.6;
      const bx = i * 0.22; // Follows tapering gore centerline toward mainline edge
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.82, 8), bollardMat);
      bollard.position.set(bx, 0.41, bz);
      g.add(bollard);

      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.16, 8), bandMat);
      stripe.position.set(bx, 0.62, bz);
      g.add(stripe);
    }
  }

  return g;
}

// 1. NEOPASA 駿河湾沼津 (SA): 地中海リゾート風・駿河湾展望テラス＆鐘の広場・ヤシの木・海景
export function createSurugaSaComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const fTex = textures.facilityTextures['suruga-sa'];

  // Suruga Bay Ocean Vista below the coastal bluff (-X)
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0369a1,
    roughness: 0.18,
    metalness: 0.55,
    envMapIntensity: 0.85,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(560, 1200), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-350, -32, 0);
  group.add(ocean);

  // Coastal retaining wall & grassy bluff slope beneath the elevated terrace
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
  const terraceWall = new THREE.Mesh(new THREE.BoxGeometry(24, 4.2, 180), wallMat);
  terraceWall.position.set(-57.5, -2.0, 0);
  group.add(terraceWall);

  // Coastal terrace platform & promenade deck behind plaza (X = -46 to -66)
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.85 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(24, 0.4, 180), deckMat);
  deck.position.set(-57.5, 0.15, 0);
  group.add(deck);

  // Scenic ocean overlook railing along X = -68.5
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.7 });
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 178), railMat);
  railTop.position.set(-68.5, 1.35, 0);
  group.add(railTop);
  for (let rz = -84; rz <= 84; rz += 14) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 0.22), railMat);
    post.position.set(-68.5, 0.75, rz);
    group.add(post);
  }

  // Mediterranean Stucco Terminal Building
  const facadeMat = new THREE.MeshStandardMaterial({
    map: fTex.facade,
    emissive: 0x451a03,
    emissiveMap: fTex.facade,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const stuccoMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.78 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.65 });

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

  // Pitched Terracotta Roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 3.2, 4), terracottaMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.0, 1.0, 6.2);
  roof.position.set(-55, 8.8, 0);
  group.add(roof);

  // Iconic Clock & Bell Observation Tower ("鐘の広場")
  const tower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 15.5, 4.4), stuccoMat);
  tower.position.set(-48.5, 7.75, 0);
  group.add(tower);

  const towerCap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.8, 4), terracottaMat);
  towerCap.rotation.y = Math.PI / 4;
  towerCap.position.set(-48.5, 16.9, 0);
  group.add(towerCap);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.4 }),
  );
  clockFace.rotation.y = Math.PI / 2;
  clockFace.position.set(-46.25, 12.8, 0);
  group.add(clockFace);

  // Illuminated Signboard
  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.4, 24), [
    signMat,
    stuccoMat,
    stuccoMat,
    stuccoMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-48.4, 9.2, 16);
  group.add(signBoard);

  // Palm trees along promenade
  for (const pz of [-58, -32, 32, 58]) {
    const palm = createPalmTree(7.4);
    palm.position.set(-47.5, 0.25, pz);
    group.add(palm);
  }

  addFuelStation(group, -41.2, -52, 0xea580c, 0x0284c7);
  addPlazaParkedVehicles(group, -41.5, -21.5, [-28, -12, 6, 22, 38], [-24, 4, 30]);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.sa.laneOffset, PARKING_BAY_COORDS.sa.ds);
  addSaExitGate(group, false, textures);
  return group;
}

// 2. NEOPASA 清水 (PA): 赤レンガ＆黒鉄骨ガレージ・名車展示ピット・二輪駐輪シェルター
export function createShimizuPaComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const fTex = textures.facilityTextures['shimizu-pa'];

  // Compact PA Concrete Apron + foundation skirt behind curb (X = -33 to -46)
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(14, 3.4, 108),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }),
  );
  apron.position.set(-40, -1.4, 0);
  group.add(apron);

  // Red-Brick & Steel Garage Building
  const facadeMat = new THREE.MeshStandardMaterial({
    map: fTex.facade,
    emissive: 0x3b1806,
    emissiveMap: fTex.facade,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.72 });

  const building = new THREE.Mesh(new THREE.BoxGeometry(9.5, 6.2, 52), [
    facadeMat,
    brickMat,
    steelMat,
    steelMat,
    brickMat,
    brickMat,
  ]);
  building.position.set(-40.5, 3.1, 0);
  group.add(building);

  // Exposed Black Steel Garage Truss Canopy
  const trussRoof = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.4, 56), steelMat);
  trussRoof.position.set(-38.8, 6.4, 0);
  group.add(trussRoof);

  // Glass Motorsport Showcase Bay at plaza front (with 2 bright display sports cars!)
  const bayFloor = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.25, 14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
  );
  bayFloor.position.set(-34.6, 0.28, 12);
  group.add(bayFloor);

  const displayCar1 = createParkedVehicleMesh('sports', 0xdc2626);
  displayCar1.position.set(-34.5, 0.4, 8.5);
  displayCar1.rotation.y = 0.25;
  group.add(displayCar1);

  const displayCar2 = createParkedVehicleMesh('sports', 0x0284c7);
  displayCar2.position.set(-34.5, 0.4, 15.5);
  displayCar2.rotation.y = -0.25;
  group.add(displayCar2);

  // Covered Motorcycle Parking Shelter (二輪車駐輪スペース)
  const motoRoof = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.18, 14),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 }),
  );
  motoRoof.position.set(-34.5, 2.7, -22);
  group.add(motoRoof);

  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.58,
    roughness: 0.3,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.0, 20), [
    signMat,
    steelMat,
    steelMat,
    steelMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-35.4, 8.0, -4);
  group.add(signBoard);

  addPlazaParkedVehicles(group, -29.2, -17.8, [-28, -14, 14, 26], [-22, 4, 28]);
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
    emissiveIntensity: 0.38,
    roughness: 0.42,
  });
  const cedarMat = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.72 });
  const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58 });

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

  // Physical 3D Shizuoka Cedar Louver Columns along front colonnade
  for (let lz = -40; lz <= 40; lz += 5.0) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.4, 0.32), cedarMat);
    louver.position.set(-48.6, 3.7, lz);
    group.add(louver);
  }

  // Sweeping Double-Tiered Japanese Modern Gable Canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.45, 92), cedarMat);
  canopy.position.set(-52, 7.9, 0);
  canopy.rotation.z = -0.07;
  group.add(canopy);

  // Terraced Green Tea-Bush Planters (茶畑テラス) along the plaza edge
  const teaBushMat = new THREE.MeshStandardMaterial({ color: 0x2f6b29, roughness: 0.9 });
  const planterWallMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
  for (const [tz, len] of [
    [-40, 22],
    [0, 22],
    [40, 22],
  ] as const) {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, len), planterWallMat);
    planter.position.set(-47.2, 0.35, tz);
    group.add(planter);

    const teaRow = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, len - 1, 8), teaBushMat);
    teaRow.rotation.x = Math.PI / 2;
    teaRow.position.set(-47.2, 0.95, tz);
    group.add(teaRow);
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.4, 24), [
    signMat,
    darkRoofMat,
    darkRoofMat,
    darkRoofMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-48.5, 9.8, 0);
  group.add(signBoard);

  addFuelStation(group, -41.2, -52, 0xb91c1c, 0xf8fafc);
  addPlazaParkedVehicles(group, -41.5, -21.5, [-28, -12, 10, 26, 42], [-22, 8, 34]);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.sa.laneOffset, PARKING_BAY_COORDS.sa.ds);
  addSaExitGate(group, false, textures);
  return group;
}

// 4. 掛川 PA: 落ち着きある小型パーキング（和風宿場モダン休憩棟・自販機・茶垣・石灯籠）
export function createKakegawaPaComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const fTex = textures.facilityTextures['kakegawa-pa'];

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(13, 3.4, 96),
    new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.88 }),
  );
  apron.position.set(-39.5, -1.4, 0);
  group.add(apron);

  const facadeMat = new THREE.MeshStandardMaterial({
    map: fTex.facade,
    emissive: 0x2e230b,
    emissiveMap: fTex.facade,
    emissiveIntensity: 0.36,
    roughness: 0.45,
  });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xd6d3c9, roughness: 0.82 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65 });

  // Compact low-profile PA rest house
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

  const gableRoof = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 46), slateMat);
  gableRoof.position.set(-39.2, 5.35, 0);
  gableRoof.rotation.z = -0.08;
  group.add(gableRoof);

  // Trimmed Kakegawa green tea hedges + warm stone lanterns
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2d6a30, roughness: 0.9 });
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.85 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 1.6 });

  for (const hz of [-28, 28]) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 12), hedgeMat);
    hedge.position.set(-34.2, 0.6, hz);
    group.add(hedge);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.55), lanternMat);
    post.position.set(-34.2, 0.8, hz + (hz < 0 ? 7.5 : -7.5));
    group.add(post);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, 0.4), glowMat);
    lamp.position.set(-34.2, 1.75, hz + (hz < 0 ? 7.5 : -7.5));
    group.add(lamp);
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.58,
    roughness: 0.3,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 18), [
    signMat,
    slateMat,
    slateMat,
    slateMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-35.2, 6.8, 0);
  group.add(signBoard);

  addPlazaParkedVehicles(group, -29.2, -17.8, [-22, -8, 10, 22], [-18, 10]);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.pa.laneOffset, PARKING_BAY_COORDS.pa.ds);
  addSaExitGate(group, true, textures);
  return group;
}

// 5. NEOPASA 浜松 (SA): 音楽のまち浜松・巨大ピアノ鍵盤ファサード＆音楽ドーム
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
    emissiveIntensity: 0.35,
    roughness: 0.32,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.12 });
  const ebonyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.35 });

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

  // Physical 3D Piano Keyboard Keys across the entire facade!
  const keyCount = 24;
  for (let i = 0; i < keyCount; i++) {
    const kz = -42 + i * 3.6;
    const whiteKey = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.6, 3.2), ivoryMat);
    whiteKey.position.set(-49.1, 3.8, kz);
    group.add(whiteKey);

    const note = i % 7;
    if (note !== 2 && note !== 6) {
      const blackKey = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.1, 1.45), ebonyMat);
      blackKey.position.set(-48.7, 5.1, kz + 1.6);
      group.add(blackKey);
    }
  }

  // Musical Sound-Stage Dome Pavilion at center
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(5.5, 6.2, 3.2, 20, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.45 }),
  );
  dome.rotation.y = Math.PI / 2;
  dome.position.set(-49, 7.8, 0);
  group.add(dome);

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(5.7, 0.2, 8, 24, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.8 }),
  );
  glowRing.rotation.y = Math.PI / 2;
  glowRing.position.set(-48.2, 7.8, 0);
  group.add(glowRing);

  const signMat = new THREE.MeshStandardMaterial({
    map: fTex.sign,
    emissive: 0xffffff,
    emissiveMap: fTex.sign,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.4, 24), [
    signMat,
    ebonyMat,
    ebonyMat,
    ebonyMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-48.2, 10.6, 0);
  group.add(signBoard);

  addFuelStation(group, -41.2, -52, 0x0284c7, 0xf97316);
  addPlazaParkedVehicles(group, -41.5, -21.5, [-26, -10, 10, 26, 40], [-20, 8, 36]);
  addPlayerParkingBay(group, PARKING_BAY_COORDS.sa.laneOffset, PARKING_BAY_COORDS.sa.ds);
  addSaExitGate(group, false, textures);
  return group;
}

export const JCT_RAMP_LOCAL_POINTS: THREE.Vector3[] = [
  new THREE.Vector3(-20.2, 0.015, 105),
  new THREE.Vector3(-20.2, 0.04, 86),
  new THREE.Vector3(-23.2, 0.65, 58),
  new THREE.Vector3(-31.8, 3.6, 26),
  new THREE.Vector3(-25.5, 9.2, -8),
  new THREE.Vector3(0.0, 12.6, -32),
  new THREE.Vector3(36.0, 11.7, -50),
  new THREE.Vector3(70.0, 8.2, -82),
  new THREE.Vector3(90.0, 4.0, -132),
  new THREE.Vector3(96.0, 1.0, -182),
  new THREE.Vector3(96.0, 0.0, -215),
  new THREE.Vector3(96.0, 0.0, -245),
  new THREE.Vector3(96.0, 0.0, -275),
];

export function createJctRampCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(JCT_RAMP_LOCAL_POINTS, false, 'catmullrom', 0.5);
}

function jctSmoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function buildExtrudedRibbonFromCurve(
  curve: THREE.CatmullRomCurve3,
  steps: number,
  halfWidth: number,
  yOffset: number | ((t: number) => number),
  thickness: number | ((t: number) => number),
): THREE.BufferGeometry {
  return buildVariableWidthRibbonFromCurve(
    curve,
    steps,
    () => -halfWidth,
    () => halfWidth,
    yOffset,
    thickness,
  );
}

function buildVariableWidthRibbonFromCurve(
  curve: THREE.CatmullRomCurve3,
  steps: number,
  leftOffsetFn: (t: number) => number,
  rightOffsetFn: (t: number) => number,
  yOffset: number | ((t: number) => number),
  thickness: number | ((t: number) => number),
  uvRepeatY = 24,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const isFlat = typeof thickness === 'number' && thickness <= 0.01;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const nUp = new THREE.Vector3().crossVectors(right, tan).normalize();

    const lo = leftOffsetFn(t);
    const ro = rightOffsetFn(t);
    const yo = typeof yOffset === 'function' ? yOffset(t) : yOffset;
    const th = typeof thickness === 'function' ? thickness(t) : thickness;

    const lx = pt.x + right.x * lo;
    const ly = pt.y + yo;
    const lz = pt.z + right.z * lo;
    const rx = pt.x + right.x * ro;
    const ry = pt.y + yo;
    const rz = pt.z + right.z * ro;

    if (isFlat) {
      pos.push(lx, ly, lz, rx, ry, rz);
      norm.push(nUp.x, nUp.y, nUp.z, nUp.x, nUp.y, nUp.z);
      uv.push(0, t * uvRepeatY, 1, t * uvRepeatY);
    } else {
      pos.push(
        lx, ly, lz,
        rx, ry, rz,
        rx, ry - th, rz,
        lx, ly - th, lz,
      );
      norm.push(0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0);
      uv.push(0, t * uvRepeatY, 1, t * uvRepeatY, 1, t * uvRepeatY, 0, t * uvRepeatY);
    }
  }

  if (isFlat) {
    for (let i = 0; i < steps; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = (i + 1) * 2;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  } else {
    for (let i = 0; i < steps; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
      idx.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
      idx.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      idx.push(a + 3, b + 3, a, a, b + 3, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function addViaductChevronSigns(
  group: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  tStart: number,
  tEnd: number,
  count: number,
  lateralSign: number,
  halfDeckWidth: number,
): void {
  const chevronCanvas = document.createElement('canvas');
  chevronCanvas.width = 128;
  chevronCanvas.height = 96;
  const ctx = chevronCanvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 8);
    ctx.fillRect(0, 88, 128, 8);
    ctx.beginPath();
    ctx.moveTo(28, 16);
    ctx.lineTo(66, 16);
    ctx.lineTo(100, 48);
    ctx.lineTo(66, 80);
    ctx.lineTo(28, 80);
    ctx.lineTo(62, 48);
    ctx.closePath();
    ctx.fill();
  }
  const chevTex = new THREE.CanvasTexture(chevronCanvas);
  chevTex.colorSpace = THREE.SRGBColorSpace;
  const chevFaceMat = new THREE.MeshStandardMaterial({
    map: chevTex,
    emissive: 0xfacc15,
    emissiveMap: chevTex,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
  const signGeo = new THREE.BoxGeometry(1.35, 0.95, 0.08);
  const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6);
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < count; i++) {
    const t = THREE.MathUtils.lerp(tStart, tEnd, i / Math.max(1, count - 1));
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const yaw = Math.atan2(-tan.x, -tan.z);

    const holder = new THREE.Group();
    holder.position.copy(pt).addScaledVector(right, lateralSign * (halfDeckWidth + 0.12));
    holder.rotation.y = yaw;

    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 1.15;
    holder.add(post);

    const board = new THREE.Mesh(signGeo, [
      backMat,
      backMat,
      backMat,
      backMat,
      chevFaceMat,
      backMat,
    ]);
    board.position.y = 1.75;
    holder.add(board);

    group.add(holder);
  }
}

function isPierClearOfRoadways(x: number, z: number): boolean {
  // Strictly clear of mainline E1A carriageway (-13.5..+28.5)
  if (x > -13.5 && x < 28.5) return false;
  // Strictly clear of Tier 1 touchdown / continuing JCT expressway corridor (83..125 for z < -180)
  if (z < -175 && x > 83 && x < 125) return false;
  return true;
}

function addHammerheadPier(
  group: THREE.Group,
  x: number,
  z: number,
  deckTopY: number,
  capWidth: number,
  yaw: number,
  concreteMat: THREE.Material,
  darkConcreteMat: THREE.Material,
): void {
  if (!isPierClearOfRoadways(x, z)) return;
  const pierGroup = new THREE.Group();
  pierGroup.position.set(x, 0, z);
  pierGroup.rotation.y = yaw;

  const girderUndersideY = deckTopY - 1.55;
  const colTopY = girderUndersideY - 1.25;
  const baseDepthY = -22;
  const colHeight = Math.max(2.0, colTopY - baseDepthY);

  // Tapered octagonal concrete column extending deep into valley floor
  const colWidth = capWidth > 10 ? 2.4 : 1.75;
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(colWidth * 0.65, colWidth * 0.78, colHeight, 8),
    concreteMat,
  );
  col.position.y = baseDepthY + colHeight * 0.5;
  pierGroup.add(col);

  // Ground-level concrete pier footing collar seated on valley basin
  const footing = new THREE.Mesh(
    new THREE.BoxGeometry(colWidth * 2.1, 2.8, 3.4),
    darkConcreteMat,
  );
  footing.position.y = -4.2;
  pierGroup.add(footing);

  // Hammerhead T-cap beam supporting steel box girders
  const capBeam = new THREE.Mesh(
    new THREE.BoxGeometry(capWidth, 1.28, 2.35),
    concreteMat,
  );
  capBeam.position.y = girderUndersideY - 0.64;
  pierGroup.add(capBeam);

  // Steel seismic elastomeric bearing shoes on top of pier cap
  const bearingGeo = new THREE.BoxGeometry(0.95, 0.35, 1.35);
  const spread = capWidth * 0.28;
  for (const bx of [-spread, spread]) {
    const bearing = new THREE.Mesh(bearingGeo, darkConcreteMat);
    bearing.position.set(bx, girderUndersideY + 0.14, 0);
    pierGroup.add(bearing);
  }

  group.add(pierGroup);
}

function addStraddlePortalBent(
  group: THREE.Group,
  x: number,
  z: number,
  deckTopY: number,
  spanWidth: number,
  yaw: number,
  concreteMat: THREE.Material,
  darkConcreteMat: THREE.Material,
  girderMat: THREE.Material,
): void {
  const bent = new THREE.Group();
  bent.position.set(x, 0, z);
  bent.rotation.y = yaw;

  const girderUndersideY = deckTopY - 1.55;
  const beamY = girderUndersideY - 0.85;
  const baseDepthY = -22;
  const legH = Math.max(4, beamY - baseDepthY);

  const halfSpan = spanWidth * 0.5;
  for (const sx of [-halfSpan, halfSpan]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(2.3, legH, 2.6), concreteMat);
    leg.position.set(sx, baseDepthY + legH * 0.5, 0);
    bent.add(leg);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 3.8), darkConcreteMat);
    foot.position.set(sx, -4.4, 0);
    bent.add(foot);
  }

  // Deep steel/PC cross-beam spanning over lower roadways without columns blocking traffic
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 2.6, 1.75, 2.5), girderMat);
  crossBeam.position.set(0, beamY, 0);
  bent.add(crossBeam);

  group.add(bent);
}

function buildAuxiliaryViaductDeck(
  group: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  steps: number,
  halfWidth: number,
  isDualCarriageway: boolean,
  pierSpecs: Array<{ t: number; capWidth: number }>,
  mats: {
    concreteMat: THREE.Material;
    darkConcreteMat: THREE.Material;
    girderMat: THREE.Material;
    parapetMat: THREE.Material;
    asphaltMat: THREE.Material;
    steelMat: THREE.Material;
    lampGlowMat: THREE.Material;
    screenMat: THREE.Material;
    stripeMat: THREE.Material;
  },
  skipLampIndices?: number[],
): void {
  const deckGeo = buildExtrudedRibbonFromCurve(curve, steps, halfWidth + 0.45, -0.05, 0.95);
  group.add(new THREE.Mesh(deckGeo, mats.concreteMat));

  if (isDualCarriageway) {
    const up = new THREE.Vector3(0, 1, 0);
    for (const offsetSign of [-1, 1]) {
      const subPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const pt = curve.getPointAt(t);
        const tan = curve.getTangentAt(t).normalize();
        const right = new THREE.Vector3().crossVectors(tan, up).normalize();
        subPts.push(pt.clone().addScaledVector(right, offsetSign * halfWidth * 0.48));
      }
      const subCurve = new THREE.CatmullRomCurve3(subPts);
      group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(subCurve, steps, 1.9, -0.9, 1.45), mats.girderMat));
    }
  } else {
    group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(curve, steps, 2.35, -0.9, 1.35), mats.girderMat));
  }

  const asphaltGeo = buildExtrudedRibbonFromCurve(curve, steps, halfWidth, 0.02, 0);
  group.add(new THREE.Mesh(asphaltGeo, mats.asphaltMat));

  const up = new THREE.Vector3(0, 1, 0);
  const makeOffsetCurve = (latOffset: number, tMin = 0, tMax = 1, segs = 40) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = THREE.MathUtils.lerp(tMin, tMax, i / segs);
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      pts.push(pt.clone().addScaledVector(right, latOffset));
    }
    return new THREE.CatmullRomCurve3(pts);
  };

  const leftWallCurve = makeOffsetCurve(-(halfWidth + 0.18), 0, 1, 40);
  const rightWallCurve = makeOffsetCurve(halfWidth + 0.18, 0, 1, 40);
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(leftWallCurve, steps, 0.2, 0.96, 1.0), mats.parapetMat));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(rightWallCurve, steps, 0.2, 0.96, 1.0), mats.parapetMat));

  if (isDualCarriageway) {
    group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(curve, steps, 0.32, 1.02, 1.04), mats.concreteMat));

    for (const side of [-1, 1]) {
      const screenCurve = makeOffsetCurve(side * (halfWidth + 0.22), 0.12, 0.88, 32);
      group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(screenCurve, 44, 0.05, 3.0, 2.1), mats.screenMat));
    }

    for (const sx of [-halfWidth + 0.35, -0.58, 0.58, halfWidth - 0.35]) {
      const stripeCurve = makeOffsetCurve(sx, 0, 1, 32);
      group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(stripeCurve, 48, 0.09, 0.035, 0), mats.stripeMat));
    }
  } else {
    for (const sx of [-halfWidth + 0.3, halfWidth - 0.3]) {
      const stripeCurve = makeOffsetCurve(sx, 0, 1, 32);
      group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(stripeCurve, 44, 0.08, 0.035, 0), mats.stripeMat));
    }
  }

  // Viaduct streetlamps along deck
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 6.2, 7);
  const armGeo = new THREE.BoxGeometry(1.75, 0.1, 0.1);
  const bulbGeo = new THREE.BoxGeometry(0.55, 0.08, 0.24);
  const lampCount = isDualCarriageway ? 8 : 6;
  for (let i = 1; i <= lampCount; i++) {
    if (skipLampIndices && skipLampIndices.includes(i)) continue;
    const t = i / (lampCount + 1);
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const yaw = Math.atan2(-tan.x, -tan.z);

    const lampHolder = new THREE.Group();
    lampHolder.position.copy(pt);
    if (!isDualCarriageway) lampHolder.position.addScaledVector(right, halfWidth + 0.12);
    lampHolder.rotation.y = yaw;

    const pole = new THREE.Mesh(poleGeo, mats.steelMat);
    pole.position.y = 3.1;
    lampHolder.add(pole);

    if (isDualCarriageway) {
      const armL = new THREE.Mesh(armGeo, mats.steelMat);
      armL.position.set(-0.9, 6.1, 0);
      lampHolder.add(armL);
      const bulbL = new THREE.Mesh(bulbGeo, mats.lampGlowMat);
      bulbL.position.set(-1.55, 6.02, 0);
      lampHolder.add(bulbL);

      const armR = new THREE.Mesh(armGeo, mats.steelMat);
      armR.position.set(0.9, 6.1, 0);
      lampHolder.add(armR);
      const bulbR = new THREE.Mesh(bulbGeo, mats.lampGlowMat);
      bulbR.position.set(1.55, 6.02, 0);
      lampHolder.add(bulbR);
    } else {
      const arm = new THREE.Mesh(armGeo, mats.steelMat);
      arm.position.set(-0.75, 6.1, 0);
      lampHolder.add(arm);
      const bulb = new THREE.Mesh(bulbGeo, mats.lampGlowMat);
      bulb.position.set(-1.35, 6.02, 0);
      lampHolder.add(bulb);
    }

    group.add(lampHolder);
  }

  for (const ps of pierSpecs) {
    const pt = curve.getPointAt(ps.t);
    const tan = curve.getTangentAt(ps.t).normalize();
    const yaw = Math.atan2(-tan.x, -tan.z);
    addHammerheadPier(group, pt.x, pt.z, pt.y, ps.capWidth, yaw, mats.concreteMat, mats.darkConcreteMat);
  }
}

export function createJctOverpass(
  textures?: ProceduralTexturePack,
  variant: '3way' | '4way' = '4way',
): THREE.Group {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x808790, roughness: 0.85 });
  const darkConcreteMat = new THREE.MeshStandardMaterial({ color: 0x525b66, roughness: 0.88 });
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.55, metalness: 0.5 });
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.8 });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures?.rampAsphaltTexture ?? null,
    color: textures ? 0xffffff : 0x262a31,
    roughness: 0.9,
  });
  const highwayAsphaltMat = new THREE.MeshStandardMaterial({
    map: textures?.roadAlbedo ?? textures?.rampAsphaltTexture ?? null,
    roughnessMap: textures?.roadRoughness ?? null,
    normalMap: textures?.roadNormalTexture ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: textures ? 0xffffff : 0x23272e,
    roughness: 0.88,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffd28a,
    emissiveIntensity: 1.8,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.2,
    metalness: 0.25,
    transparent: true,
    opacity: 0.36,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.6 });

  const sharedMats = {
    concreteMat,
    darkConcreteMat,
    girderMat,
    parapetMat,
    asphaltMat,
    steelMat,
    lampGlowMat,
    screenMat,
    stripeMat,
  };

  // === TIER 1 (Drivable): Main JCT Ramp Viaduct (SHARED_JCT_CURVE) ===
  // Smoothly emerges flush from mainline decel lane at t=0 (-20.2 ± 4.0) and flares cleanly at t=0.84..1.0 to [-8.375, +7.125]
  const curve = createJctRampCurve();
  const steps = 128;

  const tier1AsphLeft = (t: number) => THREE.MathUtils.lerp(-4.0, -8.375, jctSmoothstep(0.84, 1.0, t));
  const tier1AsphRight = (t: number) => THREE.MathUtils.lerp(4.0, 7.125, jctSmoothstep(0.84, 1.0, t));
  const tier1DeckLeft = (t: number) => tier1AsphLeft(t) - 0.38;
  const tier1DeckRight = (t: number) => tier1AsphRight(t) + 0.38;

  const deckThickFn = (t: number) => THREE.MathUtils.lerp(0.08, 0.95, jctSmoothstep(0.0, 0.075, t));
  const girderThickFn = (t: number) =>
    t < 0.06 ? 0.02 : 1.35 * jctSmoothstep(0.06, 0.14, t) * (1 - jctSmoothstep(0.86, 0.95, t));

  group.add(
    new THREE.Mesh(
      buildVariableWidthRibbonFromCurve(curve, steps, tier1DeckLeft, tier1DeckRight, -0.04, deckThickFn),
      concreteMat,
    ),
  );
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(curve, steps, 2.75, -0.9, girderThickFn), girderMat));
  group.add(new THREE.Mesh(buildVariableWidthRibbonFromCurve(curve, steps, tier1AsphLeft, tier1AsphRight, 0.012, 0), asphaltMat));

  // Crisp left/right edge white lines on Tier 1 + tapered parapet transition at entry seam
  const up = new THREE.Vector3(0, 1, 0);
  const leftStripePts: THREE.Vector3[] = [];
  const rightStripePts: THREE.Vector3[] = [];
  const leftWallPts: THREE.Vector3[] = [];
  const rightWallPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 56; i++) {
    const t = i / 56;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const al = tier1AsphLeft(t);
    const ar = tier1AsphRight(t);
    leftStripePts.push(pt.clone().addScaledVector(right, al + 0.32));
    rightStripePts.push(pt.clone().addScaledVector(right, ar - 0.32));
    leftWallPts.push(pt.clone().addScaledVector(right, al - 0.18));
    rightWallPts.push(pt.clone().addScaledVector(right, ar + 0.18));
  }
  const wallHeightFn = (t: number) => THREE.MathUtils.lerp(0.28, 0.96, jctSmoothstep(0.0, 0.07, t));
  const wallThickFn = (t: number) => THREE.MathUtils.lerp(0.28, 1.0, jctSmoothstep(0.0, 0.07, t));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(leftStripePts), steps, 0.09, 0.032, 0), stripeMat));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(rightStripePts), steps, 0.09, 0.032, 0), stripeMat));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(leftWallPts), steps, 0.2, wallHeightFn, wallThickFn), parapetMat));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(rightWallPts), steps, 0.2, wallHeightFn, wallThickFn), parapetMat));

  // Curved acoustic noise screen along the elevated span of the drivable ramp (t = 0.20..0.72)
  const drivableScreenPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = THREE.MathUtils.lerp(0.2, 0.72, i / 28);
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    drivableScreenPts.push(pt.clone().addScaledVector(right, -4.22));
  }
  group.add(
    new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(drivableScreenPts), 48, 0.05, 2.95, 2.05), screenMat),
  );

  // Steel bridge expansion joints across the drivable viaduct deck
  const jointGeo = new THREE.BoxGeometry(7.9, 0.03, 0.45);
  for (const jt of [0.14, 0.28, 0.42, 0.56, 0.72, 0.86]) {
    const pt = curve.getPointAt(jt);
    const tan = curve.getTangentAt(jt).normalize();
    const joint = new THREE.Mesh(jointGeo, jointMat);
    joint.position.set(pt.x, pt.y + 0.025, pt.z);
    joint.rotation.y = Math.atan2(-tan.x, -tan.z);
    group.add(joint);
  }

  addViaductChevronSigns(group, curve, 0.22, 0.66, 7, -1, 4.15);

  // Viaduct lamps spaced cleanly along the outer parapet
  const lampPoleGeo = new THREE.CylinderGeometry(0.07, 0.1, 6.2, 8);
  const lampArmGeo = new THREE.BoxGeometry(1.7, 0.1, 0.1);
  const lampBulbGeo = new THREE.BoxGeometry(0.55, 0.08, 0.24);
  for (let i = 1; i <= 8; i++) {
    const t = i / 9.2;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const yaw = Math.atan2(-tan.x, -tan.z);

    const lampHolder = new THREE.Group();
    lampHolder.position.copy(pt).addScaledVector(right, tier1AsphRight(t) + 0.15);
    lampHolder.rotation.y = yaw;

    const pole = new THREE.Mesh(lampPoleGeo, steelMat);
    pole.position.y = 3.1;
    lampHolder.add(pole);

    const arm = new THREE.Mesh(lampArmGeo, steelMat);
    arm.position.set(-0.75, 6.1, 0);
    lampHolder.add(arm);

    const bulb = new THREE.Mesh(lampBulbGeo, lampGlowMat);
    bulb.position.set(-1.35, 6.02, 0);
    lampHolder.add(bulb);

    group.add(lampHolder);
  }

  // Mainline straddle portal bent supporting Tier 1 at crossing (Z = -32) + flank piers
  addStraddlePortalBent(group, 8.0, -32, 12.6, 39.0, 0.42, concreteMat, darkConcreteMat, girderMat);
  for (const ptT of [0.22, 0.34, 0.62, 0.72, 0.83]) {
    const pt = curve.getPointAt(ptT);
    const tan = curve.getTangentAt(ptT).normalize();
    addHammerheadPier(group, pt.x, pt.z, pt.y, 7.6, Math.atan2(-tan.x, -tan.z), concreteMat, darkConcreteMat);
  }

  // Green JCT overhead directional portals at t = 0.44 and t = 0.89
  const jctTex = textures?.jctRampSignTexture ?? null;
  const signMat = jctTex
    ? new THREE.MeshStandardMaterial({
        map: jctTex,
        emissive: 0xffffff,
        emissiveMap: jctTex,
        emissiveIntensity: 0.65,
        roughness: 0.35,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x00663c,
        emissive: 0x059669,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });

  for (const portalT of [0.44, 0.89]) {
    const portalPt = curve.getPointAt(portalT);
    const portalTan = curve.getTangentAt(portalT).normalize();
    const portalYaw = Math.atan2(-portalTan.x, -portalTan.z);
    const portalGroup = new THREE.Group();
    portalGroup.position.copy(portalPt);
    portalGroup.rotation.y = portalYaw;

    const halfSpan = portalT > 0.8 ? 5.6 : 4.35;
    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.22, 6.2, 8);
    const pL = new THREE.Mesh(pillarGeo, steelMat);
    pL.position.set(-halfSpan, 3.1, 0);
    portalGroup.add(pL);
    const pR = new THREE.Mesh(pillarGeo, steelMat);
    pR.position.set(halfSpan, 3.1, 0);
    portalGroup.add(pR);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 0.6, 0.36, 0.36), steelMat);
    beam.position.set(0, 6.0, 0);
    portalGroup.add(beam);

    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.1, 0.2), [
      backMat,
      backMat,
      backMat,
      backMat,
      signMat,
      backMat,
    ]);
    signBoard.position.set(0, 5.85, 0.16);
    portalGroup.add(signBoard);

    group.add(portalGroup);
  }

  // === TIER 2: Crossing 4-Lane Divided Trunk Expressway (Y ~ 19.0m over mainline & above Tier 1!) ===
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-225, 8.6, 98),
    new THREE.Vector3(-124, 16.0, 28),
    new THREE.Vector3(-10, 19.0, -48),
    new THREE.Vector3(44, 18.8, -82),
    new THREE.Vector3(114, 16.2, -124),
    new THREE.Vector3(228, 9.2, -192),
  ]);
  buildAuxiliaryViaductDeck(
    group,
    trunkCurve,
    84,
    8.2,
    true,
    [
      { t: 0.12, capWidth: 14.5 },
      { t: 0.28, capWidth: 14.5 },
      { t: 0.68, capWidth: 14.5 },
      { t: 0.88, capWidth: 14.5 },
    ],
    sharedMats,
  );
  // Straddle bent carrying Tier 2 cleanly over mainline E1A without piers touching traffic lanes!
  addStraddlePortalBent(group, 8.0, -60, 19.0, 41.0, 0.56, concreteMat, darkConcreteMat, girderMat);

  // Overhead trunk gantry spanning the crossing 4-lane expressway
  const trunkGantryPt = trunkCurve.getPointAt(0.42);
  const trunkGantryTan = trunkCurve.getTangentAt(0.42).normalize();
  const trunkGantry = new THREE.Group();
  trunkGantry.position.copy(trunkGantryPt);
  trunkGantry.rotation.y = Math.atan2(-trunkGantryTan.x, -trunkGantryTan.z);
  const tgPillarGeo = new THREE.CylinderGeometry(0.24, 0.28, 6.8, 8);
  const tgL = new THREE.Mesh(tgPillarGeo, steelMat);
  tgL.position.set(-8.3, 3.4, 0);
  trunkGantry.add(tgL);
  const tgR = new THREE.Mesh(tgPillarGeo, steelMat);
  tgR.position.set(8.3, 3.4, 0);
  trunkGantry.add(tgR);
  const tgBeam = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.45, 0.42), steelMat);
  tgBeam.position.set(0, 6.6, 0);
  trunkGantry.add(tgBeam);
  const tgSign = new THREE.Mesh(new THREE.BoxGeometry(11.0, 2.5, 0.22), [
    backMat,
    backMat,
    backMat,
    backMat,
    signMat,
    signMat,
  ]);
  tgSign.position.set(0, 6.5, 0.22);
  trunkGantry.add(tgSign);
  group.add(trunkGantry);

  if (variant === '4way') {
    // === TIER 3 (4-Way Cross JCT Only): Sweeping Directional Flyover (4th directional leg) ===
    const upperFlyoverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(198, 10.6, -152),
      new THREE.Vector3(122, 19.2, -58),
      new THREE.Vector3(12, 23.8, -2),
      new THREE.Vector3(-88, 18.8, -32),
      new THREE.Vector3(-154, 10.4, -104),
      new THREE.Vector3(-192, 2.6, -198),
      new THREE.Vector3(-206, 0.2, -268),
    ]);
    buildAuxiliaryViaductDeck(
      group,
      upperFlyoverCurve,
      82,
      4.0,
      false,
      [
        { t: 0.14, capWidth: 7.4 },
        { t: 0.50, capWidth: 7.4 },
        { t: 0.72, capWidth: 7.4 },
        { t: 0.88, capWidth: 7.4 },
      ],
      sharedMats,
    );
    addStraddlePortalBent(group, 8.0, -3, 23.8, 39.0, 0.16, concreteMat, darkConcreteMat, girderMat);
    addViaductChevronSigns(group, upperFlyoverCurve, 0.30, 0.68, 6, -1, 4.1);
  }

  // === TIER 4B: Oncoming Branch Expressway Return Ramp (aligns flush with oncoming lanes at X = 112.325, Z = -275!) ===
  const oncomingApproachCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(112.325, 0.0, -275),
    new THREE.Vector3(112.325, 0.0, -245),
    new THREE.Vector3(112.325, 0.0, -215),
    new THREE.Vector3(120.0, 2.2, -182),
    new THREE.Vector3(144.0, 7.6, -144),
    new THREE.Vector3(172.0, 12.4, -158),
    new THREE.Vector3(212.0, 10.6, -184),
  ]);
  buildAuxiliaryViaductDeck(
    group,
    oncomingApproachCurve,
    60,
    7.75,
    false,
    [
      { t: 0.36, capWidth: 11.2 },
      { t: 0.64, capWidth: 11.2 },
      { t: 0.86, capWidth: 11.2 },
    ],
    sharedMats,
  );

  // === PRE-BRANCH CONTINUING 6-LANE DIVIDED EXPRESSWAY EXTENSION (Z = -275 -> -950 at X = 96.0) ===
  // Visible while approaching or driving across Tier 1 so the JCT visibly continues seamlessly into the horizon!
  // Hidden automatically at t = 1.0 when highwayWorld's 5,000m drivable expressway takes over from the exact seam at Z = -275!
  const preBranchExt = new THREE.Group();
  const extStartZ = -275;
  const extEndZ = -950;
  const extLen = extStartZ - extEndZ; // 675m
  const extMidZ = (extStartZ + extEndZ) * 0.5;
  const extCenterX = 96.0;

  // Downbound 3-lane carriageway ([-8.375 .. +7.125] relative to X = 96)
  const extRepeatV = extLen * 0.05; // 20m per tile matching highwayWorld vCoord
  const downGeo = new THREE.PlaneGeometry(15.5, extLen);
  const downUv = downGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < downUv.count; i++) {
    downUv.setY(i, downUv.getY(i) * extRepeatV);
  }
  const downSlab = new THREE.Mesh(downGeo, highwayAsphaltMat);
  downSlab.rotation.x = -Math.PI / 2;
  downSlab.position.set(extCenterX - 0.625, 0.005, extMidZ);
  preBranchExt.add(downSlab);

  // Oncoming 3-lane carriageway ([+8.575 .. +24.075] relative to X = 96)
  const oncGeo = new THREE.PlaneGeometry(15.5, extLen);
  const oncUv = oncGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < oncUv.count; i++) {
    oncUv.setXY(i, 1 - oncUv.getX(i), (1 - oncUv.getY(i)) * extRepeatV);
  }
  const oncSlab = new THREE.Mesh(oncGeo, highwayAsphaltMat);
  oncSlab.rotation.x = -Math.PI / 2;
  oncSlab.position.set(extCenterX + 16.325, 0.005, extMidZ);
  preBranchExt.add(oncSlab);

  // Under-deck concrete viaduct box structure + embankment piers
  const extDeckUnder = new THREE.Mesh(new THREE.BoxGeometry(34.2, 1.35, extLen), concreteMat);
  extDeckUnder.position.set(extCenterX + 7.85, -0.7, extMidZ);
  preBranchExt.add(extDeckUnder);

  // Concrete central median ([+7.125 .. +8.575])
  const extMedian = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, extLen), concreteMat);
  extMedian.position.set(extCenterX + 7.85, 0.525, extMidZ);
  preBranchExt.add(extMedian);

  // Outer guardrails
  const extRailL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, extLen), parapetMat);
  extRailL.position.set(extCenterX - 8.55, 0.45, extMidZ);
  preBranchExt.add(extRailL);

  const extRailR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, extLen), parapetMat);
  extRailR.position.set(extCenterX + 24.25, 0.45, extMidZ);
  preBranchExt.add(extRailR);

  // Median dual streetlamps & piers along continuing extension
  for (let z = -310; z >= -910; z -= 60) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 18, 3.4), darkConcreteMat);
    pier.position.set(extCenterX + 7.85, -10.2, z);
    preBranchExt.add(pier);

    const lampHolder = new THREE.Group();
    lampHolder.position.set(extCenterX + 7.85, 0.5, z);
    const pole = new THREE.Mesh(lampPoleGeo, steelMat);
    pole.position.y = 3.1;
    lampHolder.add(pole);
    const armL = new THREE.Mesh(lampArmGeo, steelMat);
    armL.position.set(-0.9, 6.1, 0);
    lampHolder.add(armL);
    const bulbL = new THREE.Mesh(lampBulbGeo, lampGlowMat);
    bulbL.position.set(-1.55, 6.02, 0);
    lampHolder.add(bulbL);
    const armR = new THREE.Mesh(lampArmGeo, steelMat);
    armR.position.set(0.9, 6.1, 0);
    lampHolder.add(armR);
    const bulbR = new THREE.Mesh(lampBulbGeo, lampGlowMat);
    bulbR.position.set(1.55, 6.02, 0);
    lampHolder.add(bulbR);
    preBranchExt.add(lampHolder);
  }

  // Overhead green directional gantry ahead on the continuing expressway
  const extGantry = new THREE.Group();
  extGantry.position.set(extCenterX, 0, -490);
  const egPillarGeo = new THREE.CylinderGeometry(0.22, 0.26, 6.8, 8);
  const egL = new THREE.Mesh(egPillarGeo, steelMat);
  egL.position.set(-8.6, 3.4, 0);
  extGantry.add(egL);
  const egR = new THREE.Mesh(egPillarGeo, steelMat);
  egR.position.set(7.4, 3.4, 0);
  extGantry.add(egR);
  const egBeam = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.45, 0.42), steelMat);
  egBeam.position.set(-0.6, 6.6, 0);
  extGantry.add(egBeam);
  const egSign = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.4, 0.22), [
    backMat,
    backMat,
    backMat,
    backMat,
    signMat,
    backMat,
  ]);
  egSign.position.set(-0.6, 6.5, 0.22);
  extGantry.add(egSign);
  preBranchExt.add(extGantry);

  group.add(preBranchExt);
  group.userData.preBranchExtension = preBranchExt;

  // === High-Mast 32m Interchange Floodlight Towers ===
  const mastPoleGeo = new THREE.CylinderGeometry(0.18, 0.42, 32, 8);
  const mastFootGeo = new THREE.BoxGeometry(2.2, 3.5, 2.2);
  const mastRingGeo = new THREE.TorusGeometry(1.5, 0.1, 6, 16);
  const mastFloodGeo = new THREE.BoxGeometry(0.75, 0.35, 0.45);
  for (const [tx, tz] of [
    [-46, -42],
    [40, -4],
    [52, -98],
  ]) {
    const tower = new THREE.Group();
    tower.position.set(tx, -5, tz);

    const foot = new THREE.Mesh(mastFootGeo, darkConcreteMat);
    foot.position.y = 2.0;
    tower.add(foot);

    const mast = new THREE.Mesh(mastPoleGeo, steelMat);
    mast.position.y = 16;
    tower.add(mast);

    const ring = new THREE.Mesh(mastRingGeo, steelMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 31.4;
    tower.add(ring);

    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const flood = new THREE.Mesh(mastFloodGeo, lampGlowMat);
      flood.position.set(Math.cos(ang) * 1.45, 31.2, Math.sin(ang) * 1.45);
      flood.rotation.y = -ang;
      flood.rotation.z = -0.35;
      tower.add(flood);
    }

    group.add(tower);
  }

  return group;
}

export function createJctBranchEndGate(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const centerX = -0.625;
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.4 });
  const boothMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  const greenBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 2.2,
  });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(17.5, 1.45, 7.5), canopyMat);
  roof.position.set(centerX, 6.4, 0);
  group.add(roof);

  const tollSignMat = new THREE.MeshStandardMaterial({
    map: textures.icTollSignTexture,
    emissive: 0xffffff,
    emissiveMap: textures.icTollSignTexture,
    emissiveIntensity: 0.72,
    roughness: 0.35,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(15.6, 2.5, 0.22), [
    wallMat,
    wallMat,
    wallMat,
    wallMat,
    tollSignMat,
    wallMat,
  ]);
  board.position.set(centerX, 6.45, 3.85);
  group.add(board);

  // Side pillars & non-stop clear beacons
  for (const bx of [-7.9, -1.875, 1.875, 6.65]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.8, 0.9), boothMat);
    pillar.position.set(bx, 2.9, 0);
    group.add(pillar);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.45), greenBeaconMat);
    beacon.position.set(bx, 5.1, 3.6);
    group.add(beacon);
  }

  return group;
}

export function createIcExitComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();

  // 4-Lane Toll Gate Canopy positioned over the flared IC Toll Plaza at ds = +45 (local Z = -45), X = -35.5 (width 22m: -46.5 to -24.5)
  const tollZ = -45;
  const centerX = -35.5;

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.38 });
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(23.5, 1.5, 10.5), canopyMat);
  canopyRoof.position.set(centerX, 6.2, tollZ);
  group.add(canopyRoof);

  // Illuminated 4-Lane ETC / 一般 Overhead Sign on Front (+Z) Face
  const tollSignMat = new THREE.MeshStandardMaterial({
    map: textures.icTollSignTexture,
    emissive: 0xffffff,
    emissiveMap: textures.icTollSignTexture,
    emissiveIntensity: 0.72,
    roughness: 0.35,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const tollSignBoard = new THREE.Mesh(new THREE.BoxGeometry(21.6, 3.0, 0.22), [
    wallMat,
    wallMat,
    wallMat,
    wallMat,
    tollSignMat, // +Z facing approaching player!
    wallMat,
  ]);
  tollSignBoard.position.set(centerX, 6.25, tollZ + 5.36);
  group.add(tollSignBoard);

  // 5 Toll Booth Islands defining 4 realistic NEXCO lanes (width 5.25m per lane)
  const boothMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48 });
  const purpleBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0x9333ea,
    emissiveIntensity: 2.4,
  });
  const greenBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 1.8,
  });

  const islandXs = [-46.0, -40.75, -35.5, -30.25, -25.0];
  islandXs.forEach((bx, idx) => {
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.68, 12.5), curbMat);
    island.position.set(bx, 0.34, tollZ);
    group.add(island);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 5.4, 1.3), boothMat);
    pillar.position.set(bx, 2.7, tollZ);
    group.add(pillar);

    // Booth cabin on manned lanes (islands 0, 1)
    if (idx <= 1) {
      const booth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.6, 3.2), boothMat);
      booth.position.set(bx, 1.5, tollZ - 0.5);
      group.add(booth);
    }

    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.32, 0.42),
      idx >= 2 ? purpleBeaconMat : greenBeaconMat,
    );
    beacon.position.set(bx, 4.9, tollZ + 5.1);
    group.add(beacon);
  });

  // Raised ETC Gate Bars on the two ETC 専用 lanes
  const barMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 });
  for (const laneX of [-32.875, -27.625]) {
    const gateBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), barMat);
    gateBar.position.set(laneX + 1.0, 2.4, tollZ - 3.6);
    gateBar.rotation.z = 0.72; // Raised open for non-stop pass
    group.add(gateBar);
  }

  // Post-Toll Local Road Exit Overpass Portal (X = -65, Z = -206): Open Underpass onto 1.0km Local General Road
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
  const bermGrassMat = new THREE.MeshStandardMaterial({ color: 0x355830, roughness: 0.95 });
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.55, metalness: 0.45 });
  const boreAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.9 });
  const boreLightMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xffb347,
    emissiveIntensity: 2.0,
  });

  const portalGroup = new THREE.Group();
  portalGroup.position.set(-65.0, 0, -206);
  portalGroup.rotation.y = 0;

  const boreDeck = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 32), boreAsphaltMat);
  boreDeck.rotation.x = -Math.PI / 2;
  boreDeck.position.set(0, 0.015, -2);
  portalGroup.add(boreDeck);

  const wallL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.6, 18), portalMat);
  wallL.position.set(-9.8, 3.1, -1);
  portalGroup.add(wallL);

  const wallR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.6, 18), portalMat);
  wallR.position.set(9.8, 3.1, -1);
  portalGroup.add(wallR);

  // Flared retaining wing walls keeping side embankments cleanly outside the 15.5m road width
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.2, 11), portalMat);
    wing.position.set(side * 12.6, 2.4, 11.5);
    wing.rotation.y = side * -0.34;
    portalGroup.add(wing);
  }

  const crossDeck = new THREE.Mesh(new THREE.BoxGeometry(28.4, 1.6, 18), girderMat);
  crossDeck.position.set(0, 6.6, -1);
  portalGroup.add(crossDeck);

  const parapetBeam = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.85, 0.45), portalMat);
  parapetBeam.position.set(0, 7.75, 7.9);
  portalGroup.add(parapetBeam);

  // Interior portal ceiling lights (open daylight/city road visible straight through!)
  for (const lx of [-3.6, 3.6]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 14), boreLightMat);
    strip.position.set(lx, 5.72, -1);
    portalGroup.add(strip);
  }

  // Green directional local-road exit sign
  const exitSignMat = new THREE.MeshStandardMaterial({
    map: textures.saExitSignTexture,
    emissive: 0xffffff,
    emissiveMap: textures.saExitSignTexture,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const greenExitBoard = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.1, 0.24), [
    wallMat,
    wallMat,
    wallMat,
    wallMat,
    exitSignMat,
    wallMat,
  ]);
  greenExitBoard.position.set(0, 8.75, 8.1);
  portalGroup.add(greenExitBoard);

  // Side embankment berms strictly outside wing walls
  const bermL = new THREE.Mesh(new THREE.ConeGeometry(11, 8.2, 12), bermGrassMat);
  bermL.scale.set(1.0, 1, 1.7);
  bermL.position.set(-26.5, 3.6, -3);
  portalGroup.add(bermL);

  const bermR = new THREE.Mesh(new THREE.ConeGeometry(10.5, 7.6, 12), bermGrassMat);
  bermR.scale.set(1.0, 1, 1.7);
  bermR.position.set(26.5, 3.3, -3);
  portalGroup.add(bermR);

  group.add(portalGroup);

  return group;
}

export function createGantryStructure(
  textures: ProceduralTexturePack,
  signIndex: number,
  includeLedBoard: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x7a8694,
    metalness: 0.72,
    roughness: 0.38,
    envMapIntensity: 0.55,
  });

  const leftX = -9.1;
  const rightX = 7.85;
  const spanWidth = rightX - leftX;
  const centerX = (leftX + rightX) / 2;
  const beamY = 7.25;

  const pillarGeo = new THREE.CylinderGeometry(0.24, 0.28, beamY + 0.7, 10);
  const leftPillar = new THREE.Mesh(pillarGeo, steelMat);
  leftPillar.position.set(leftX, (beamY + 0.7) / 2, 0);
  leftPillar.castShadow = true;
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, steelMat);
  rightPillar.position.set(rightX, (beamY + 0.7) / 2, 0);
  rightPillar.castShadow = true;
  group.add(rightPillar);

  const beamGeo = new THREE.BoxGeometry(spanWidth + 0.8, 0.42, 0.38);
  const upperBeam = new THREE.Mesh(beamGeo, steelMat);
  upperBeam.position.set(centerX, beamY + 0.55, 0);
  upperBeam.castShadow = true;
  group.add(upperBeam);

  const lowerBeam = new THREE.Mesh(beamGeo, steelMat);
  lowerBeam.position.set(centerX, beamY - 0.35, 0);
  lowerBeam.castShadow = true;
  group.add(lowerBeam);

  const signTex = textures.gantrySigns[signIndex % textures.gantrySigns.length];
  const signGeo = new THREE.BoxGeometry(11.2, 4.0, 0.14);
  const signFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 });
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.48,
    emissive: 0xffffff, // Multiply texture with white so Japanese text stays ultra-crisp & bright at range!
    emissiveMap: signTex,
    emissiveIntensity: 0.42,
  });
  const signBoard = new THREE.Mesh(signGeo, [
    signFrameMat,
    signFrameMat,
    signFrameMat,
    signFrameMat,
    signFaceMat,
    signFrameMat,
  ]);
  signBoard.position.set(-1.95, beamY + 0.3, 0.25);
  signBoard.castShadow = true;
  group.add(signBoard);

  const speedDiscGeo = new THREE.CylinderGeometry(1.35, 1.35, 0.08, 32);
  speedDiscGeo.rotateX(Math.PI / 2);
  const speedFaceMat = new THREE.MeshStandardMaterial({
    map: textures.speed300Sign,
    roughness: 0.45,
    emissive: 0xffffff,
    emissiveMap: textures.speed300Sign,
    emissiveIntensity: 0.35,
  });
  const speedSign = new THREE.Mesh(speedDiscGeo, [signFrameMat, speedFaceMat, signFrameMat]);
  speedSign.position.set(5.45, beamY + 0.3, 0.28);
  group.add(speedSign);

  if (includeLedBoard) {
    const ledGeo = new THREE.BoxGeometry(10.8, 1.75, 0.22);
    const ledFaceMat = new THREE.MeshStandardMaterial({
      map: textures.ledTexture,
      emissive: 0xffffff,
      emissiveMap: textures.ledTexture,
      emissiveIntensity: 1.15,
      roughness: 0.45,
    });
    const ledBoard = new THREE.Mesh(ledGeo, [
      signFrameMat,
      signFrameMat,
      signFrameMat,
      signFrameMat,
      ledFaceMat,
      signFrameMat,
    ]);
    ledBoard.position.set(centerX, beamY - 2.3, 0.25);
    group.add(ledBoard);
  }

  return group;
}

export function createStreetLamp(): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x828c99, metalness: 0.78, roughness: 0.34, envMapIntensity: 0.55 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 8.2, 8), poleMat);
  pole.position.y = 4.1;
  pole.castShadow = true;
  group.add(pole);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 8.1, 0),
    new THREE.Vector3(0.8, 8.75, 0),
    new THREE.Vector3(2.2, 8.9, 0),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.065, 6, false), poleMat);
  group.add(arm);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.34), poleMat);
  head.position.set(2.35, 8.9, 0);
  group.add(head);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d6,
    emissive: 0xffd28a,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.24), bulbMat);
  bulb.rotation.x = Math.PI / 2;
  bulb.position.set(2.35, 8.82, 0);
  group.add(bulb);

  return { group, bulbMat };
}
