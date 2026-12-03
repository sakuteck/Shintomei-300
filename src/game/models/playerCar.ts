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
  createExhaustTipLatheGeo,
  createSmoothExtrudedShape,
  sharedChromeMat,
  sharedDarkRimMat,
  sharedDarkTrimMat,
  sharedInteriorMat,
  sharedMirrorGlassMat,
  sharedRotorMat,
  sharedWindowGlassMat,
} from './sharedParts';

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

  const lowerBodyGeo = createSmoothExtrudedShape(lowerProfile, 1.78, 0.088, 7, 30);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, paintMaterial);
  lowerBody.castShadow = !isSoftwareGl;
  lowerBody.receiveShadow = true;
  bodyPivot.add(lowerBody);

  // 2. Interior Cabin (Visible through curved Front, Side, and Rear Window Glass!)
  addInteriorCabin(bodyPivot, 1.56, 0.54, 0.1, true);

  // 3. Sculpted Cambered Carbon Double-Bubble Roof + Pillars
  const roofSection = new THREE.Shape();
  roofSection.moveTo(-0.62, 0);
  roofSection.quadraticCurveTo(0, 0.088, 0.62, 0);
  roofSection.lineTo(0.62, -0.04);
  roofSection.quadraticCurveTo(0, 0.03, -0.62, -0.04);
  roofSection.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofSection, {
    depth: 1.0,
    curveSegments: 22,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 5,
  });
  roofGeo.translate(0, 1.21, -0.28);
  const roof = new THREE.Mesh(roofGeo, carbonMat);
  roof.castShadow = !isSoftwareGl;
  bodyPivot.add(roof);

  // Swept aerodynamic shark-fin antenna
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.11, 0);
  finShape.quadraticCurveTo(0.02, 0.078, 0.095, 0.094);
  finShape.lineTo(0.115, 0);
  finShape.closePath();
  const finGeo = createSmoothExtrudedShape(finShape, 0.032, 0.006, 4, 14);
  const fin = new THREE.Mesh(finGeo, carbonMat);
  fin.position.set(0, 1.24, 0.6);
  bodyPivot.add(fin);

  // Sculpted A-pillars, B-pillars, and fastback C-pillars
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.74, 14), sharedDarkTrimMat);
    aPillar.position.set(side * 0.65, 1.02, -0.59);
    aPillar.rotation.x = Math.PI / 2 - 0.6;
    aPillar.rotation.z = side * 0.14;
    bodyPivot.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.38, 4, 10), sharedDarkTrimMat);
    bPillar.scale.set(0.7, 1, 1.6);
    bPillar.position.set(side * 0.71, 1.01, 0.14);
    bPillar.rotation.z = side * 0.24;
    bodyPivot.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 1.04, 14), paintMaterial);
    cPillar.position.set(side * 0.65, 1.03, 1.18);
    cPillar.rotation.x = Math.PI / 2 + 0.4;
    cPillar.rotation.z = side * -0.14;
    bodyPivot.add(cPillar);
  }

  // 4. 3D Curved Reflective Glass (Windshield, Rear Fastback Glass, Side Windows)
  const windshieldGeo = createCurvedGlassGeo(1.28, 0.73, 0.045, 0.025, 22, 12);
  const windshield = new THREE.Mesh(windshieldGeo, sharedWindowGlassMat);
  windshield.position.set(0, 1.02, -0.59);
  windshield.rotation.x = -0.6;
  windshield.renderOrder = 2;
  bodyPivot.add(windshield);

  const rearGlassGeo = createCurvedGlassGeo(1.24, 1.04, 0.04, 0.02, 22, 12);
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
  const frontFenderGeo = createSmoothExtrudedShape(frontFenderShape, 0.24, 0.048, 6, 26);

  const rearFenderShape = new THREE.Shape();
  rearFenderShape.moveTo(0.65, 0.24);
  rearFenderShape.lineTo(0.68, 0.86);
  rearFenderShape.bezierCurveTo(1.18, 0.96, 1.82, 0.9, 2.18, 0.74);
  rearFenderShape.lineTo(2.24, 0.26);
  rearFenderShape.closePath();
  const rearFenderGeo = createSmoothExtrudedShape(rearFenderShape, 0.26, 0.048, 6, 26);

  const flareArcGeo = new THREE.TorusGeometry(0.415, 0.032, 14, 34, Math.PI);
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

  // 11. Curved Front Grille + Intercooler Core, Rolled Quad Exhausts, Taillights & Multi-Projector Headlights
  const grille = new THREE.Mesh(createCurvedBumperGeo(1.44, 0.24, 0.08, 0.07), sharedInteriorMat);
  grille.position.set(0, 0.34, -2.35);
  bodyPivot.add(grille);

  const grilleSurround = new THREE.Mesh(createCurvedBumperGeo(1.48, 0.032, 0.085, 0.07), carbonMat);
  grilleSurround.position.set(0, 0.45, -2.355);
  bodyPivot.add(grilleSurround);

  const intercooler = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 0.04), sharedRotorMat);
  intercooler.position.set(0, 0.33, -2.34);
  bodyPivot.add(intercooler);

  for (const side of [-1, 1]) {
    const sideIntake = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.18, 6, 12), sharedInteriorMat);
    sideIntake.rotation.z = Math.PI / 2;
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
  const exhaustTipGeo = createExhaustTipLatheGeo(0.072, 0.054, 0.2, 32);
  const burntSleeveGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.08, 28, 1, true);
  burntSleeveGeo.rotateX(Math.PI / 2);

  const exhaustFlameGroup = new THREE.Group();
  const exhaustFlameMat = new THREE.MeshBasicMaterial({
    color: 0xff9f43,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameGeo = new THREE.ConeGeometry(0.052, 0.48, 14);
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

  const rearFascia = new THREE.Mesh(createCurvedBumperGeo(1.86, 0.24, 0.05, 0.04), sharedDarkTrimMat);
  rearFascia.rotation.y = Math.PI;
  rearFascia.position.set(0, 0.64, 2.31);
  bodyPivot.add(rearFascia);

  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xcc1420,
    emissive: 0xff1122,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const tailRingGeo = new THREE.TorusGeometry(0.084, 0.022, 16, 36);
  const innerTailRingGeo = new THREE.TorusGeometry(0.046, 0.012, 12, 28);
  for (const rx of [-0.74, -0.52, 0.52, 0.74]) {
    const ring = new THREE.Mesh(tailRingGeo, tailLightMaterial);
    ring.position.set(rx, 0.64, 2.345);
    bodyPivot.add(ring);

    const innerRing = new THREE.Mesh(innerTailRingGeo, tailLightMaterial);
    innerRing.position.set(rx, 0.64, 2.348);
    bodyPivot.add(innerRing);
  }
  const centerTailBar = new THREE.Mesh(createCurvedBumperGeo(0.86, 0.032, 0.03, 0.01), tailLightMaterial);
  centerTailBar.rotation.y = Math.PI;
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
