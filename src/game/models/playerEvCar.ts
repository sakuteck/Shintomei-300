import * as THREE from 'three';
import { CAR_PAINTS } from '../constants';
import { CarPaintId } from '../../types/game';
import { ProceduralTexturePack } from '../textures';
import { PlayerCarRig } from './types';
import {
  addInteriorCabin,
  addWheelArchLiners,
  createCurvedBumperGeo,
  createCurvedGlassGeo,
  createDetailedWheel,
  createSideWindowGeo,
  createSmoothExtrudedShape,
  sharedDarkRimMat,
  sharedDarkTrimMat,
  sharedInteriorMat,
  sharedMirrorGlassMat,
  sharedWindowGlassMat,
} from './sharedParts';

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

  const lowerBodyGeo = createSmoothExtrudedShape(lowerProfile, 1.82, 0.092, 7, 30);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, paintMaterial);
  lowerBody.castShadow = !isSoftwareGl;
  lowerBody.receiveShadow = true;
  bodyPivot.add(lowerBody);

  // Flared EV wheel-arch blisters & flush door handles
  const evFlareGeo = new THREE.TorusGeometry(0.415, 0.032, 14, 34, Math.PI);
  evFlareGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const fFlare = new THREE.Mesh(evFlareGeo, paintMaterial);
    fFlare.position.set(side * 0.96, 0.34, -1.44);
    bodyPivot.add(fFlare);

    const rFlare = new THREE.Mesh(evFlareGeo, paintMaterial);
    rFlare.position.set(side * 0.98, 0.34, 1.44);
    bodyPivot.add(rFlare);

    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.14, 4, 8), evCyanMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(side * 0.91, 0.71, 0.26);
    bodyPivot.add(handle);
  }

  // Interior + glowing cyan EV widescreen cockpit
  addInteriorCabin(bodyPivot, 1.6, 0.53, 0.1, true);
  const evDashStrip = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.05), evCyanMat);
  evDashStrip.position.set(0, 0.77, -0.5);
  bodyPivot.add(evDashStrip);

  // 2. Curved 3D Panoramic Glass Canopy & Teardrop Roof Rails
  const panoRoofGeo = createCurvedGlassGeo(1.28, 1.4, 0.048, 0.035, 22, 14);
  const panoRoof = new THREE.Mesh(panoRoofGeo, sharedWindowGlassMat);
  panoRoof.position.set(0, 1.19, 0.28);
  panoRoof.renderOrder = 2;
  bodyPivot.add(panoRoof);

  const finShape = new THREE.Shape();
  finShape.moveTo(-0.35, 0);
  finShape.quadraticCurveTo(0.05, 0.075, 0.38, 0.03);
  finShape.lineTo(0.42, 0);
  finShape.closePath();
  const dorsalFinGeo = createSmoothExtrudedShape(finShape, 0.028, 0.005, 4, 16);
  const dorsalFin = new THREE.Mesh(dorsalFinGeo, carbonMat);
  dorsalFin.position.set(0, 1.2, 0.85);
  bodyPivot.add(dorsalFin);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 1.42, 6, 12), paintMaterial);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(side * 0.65, 1.19, 0.28);
    bodyPivot.add(rail);

    const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.78, 14), sharedDarkTrimMat);
    aPillar.position.set(side * 0.65, 0.99, -0.62);
    aPillar.rotation.x = Math.PI / 2 - 0.56;
    aPillar.rotation.z = side * 0.14;
    bodyPivot.add(aPillar);

    const cPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.04, 1.08, 14), paintMaterial);
    cPillar.position.set(side * 0.65, 1.02, 1.22);
    cPillar.rotation.x = Math.PI / 2 + 0.36;
    cPillar.rotation.z = side * -0.14;
    bodyPivot.add(cPillar);
  }

  const windshieldGeo = createCurvedGlassGeo(1.28, 0.77, 0.048, 0.025, 22, 12);
  const windshield = new THREE.Mesh(windshieldGeo, sharedWindowGlassMat);
  windshield.position.set(0, 0.99, -0.62);
  windshield.rotation.x = -0.56;
  windshield.renderOrder = 2;
  bodyPivot.add(windshield);

  const rearGlassGeo = createCurvedGlassGeo(1.25, 1.06, 0.04, 0.022, 22, 12);
  const rearGlass = new THREE.Mesh(rearGlassGeo, sharedWindowGlassMat);
  rearGlass.position.set(0, 1.02, 1.22);
  rearGlass.rotation.x = 0.36;
  rearGlass.renderOrder = 2;
  bodyPivot.add(rearGlass);

  for (const side of [-1, 1] as const) {
    const bPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.4, 4, 10), sharedDarkTrimMat);
    bPillar.scale.set(0.68, 1, 1.5);
    bPillar.position.set(side * 0.72, 0.99, 0.16);
    bPillar.rotation.z = side * 0.25;
    bodyPivot.add(bPillar);

    const sideWinGeo = createSideWindowGeo(
      side,
      -0.31,
      -0.93,
      0.78,
      1.68,
      0.78,
      1.18,
      0.785,
      0.65,
      0.025,
      16,
      8,
    );
    const sideWin = new THREE.Mesh(sideWinGeo, sharedWindowGlassMat);
    sideWin.renderOrder = 2;
    bodyPivot.add(sideWin);
  }

  // 3. Aero Side Skirts, Curved Carbon Splitter, Side Air Curtains & Active Rear Aero Spoiler / 6-Fin Diffuser
  const frontLip = new THREE.Mesh(createCurvedBumperGeo(2.04, 0.055, 0.42, 0.15), carbonMat);
  frontLip.position.set(0, 0.15, -2.42);
  bodyPivot.add(frontLip);

  for (const side of [-1, 1]) {
    const intakePocket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), sharedInteriorMat);
    intakePocket.position.set(side * 0.78, 0.32, -2.43);
    intakePocket.rotation.y = side * -0.18;
    bodyPivot.add(intakePocket);

    const cyanBlade = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.02, 0.09), evCyanMat);
    cyanBlade.position.set(side * 0.78, 0.32, -2.445);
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

    const camLens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 12), sharedMirrorGlassMat);
    camLens.position.set(side * 1.05, 0.84, -0.65);
    bodyPivot.add(camLens);
  }

  // Full-Width Multi-Pixel Front EV Lightblade & Matrix Projector Cubes
  const headLightEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xe0f7ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 1.35,
    roughness: 0.14,
  });
  const frontBlade = new THREE.Mesh(createCurvedBumperGeo(1.68, 0.032, 0.05, 0.06), headLightEmissiveMat);
  frontBlade.position.set(0, 0.51, -2.425);
  bodyPivot.add(frontBlade);

  for (const side of [-1, 1]) {
    for (let px = 0; px < 3; px++) {
      const matrixCube = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.025, 4, 8), headLightEmissiveMat);
      matrixCube.rotation.z = Math.PI / 2;
      matrixCube.position.set(side * (0.62 + px * 0.075), 0.555, -2.445);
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
  headLightBeamLeft.position.set(-0.74, 0.52, -2.47);
  bodyPivot.add(headLightBeamLeft);

  const headLightBeamRight = new THREE.Mesh(beamGeo, beamMat);
  headLightBeamRight.position.set(0.74, 0.52, -2.47);
  bodyPivot.add(headLightBeamRight);

  // Full-Width Futuristic Rear LED Lightblade + Curved Rear Fascia
  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xff1133,
    emissiveIntensity: 1.7,
    roughness: 0.18,
  });
  const rearFascia = new THREE.Mesh(createCurvedBumperGeo(1.86, 0.16, 0.05, 0.04), sharedDarkTrimMat);
  rearFascia.rotation.y = Math.PI;
  rearFascia.position.set(0, 0.65, 2.39);
  bodyPivot.add(rearFascia);

  const rearBlade = new THREE.Mesh(createCurvedBumperGeo(1.76, 0.042, 0.035, 0.04), tailLightMaterial);
  rearBlade.rotation.y = Math.PI;
  rearBlade.position.set(0, 0.67, 2.425);
  bodyPivot.add(rearBlade);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.18),
    new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
  );
  rearPlate.position.set(0, 0.46, 2.435);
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
