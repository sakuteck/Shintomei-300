import * as THREE from 'three';
import { CAR_PAINTS } from '../constants';
import { CarPaintId } from '../../types/game';
import { ProceduralTexturePack } from '../textures';
import { PlayerCarRig } from './types';
import {
  createCurvedGlassGeo,
  createExhaustTipLatheGeo,
  createRimBarrelLatheGeo,
  createSmoothExtrudedShape,
  createTireLatheGeo,
  sharedCaliperGeo,
  sharedCaliperMat,
  sharedChromeMat,
  sharedDarkRimMat,
  sharedDarkTrimMat,
  sharedInteriorMat,
  sharedMirrorGlassMat,
  sharedRotorMat,
  sharedSeatMat,
  sharedTireMat,
} from './sharedParts';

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
  const tankGeo = createSmoothExtrudedShape(tankShape, 0.35, 0.052, 6, 28);
  const tank = new THREE.Mesh(tankGeo, paintMaterial);
  tank.castShadow = !isSoftwareGl;
  bodyPivot.add(tank);

  // CNC Anodized Fuel Filler Cap + Carbon Spine Tank Pad & Stomp-Grip Knee Pads
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.018, 28), alloyMat);
  fuelCap.position.set(0, 0.935, -0.18);
  fuelCap.rotation.x = 0.08;
  bodyPivot.add(fuelCap);

  const fuelCapInner = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 24), sharedDarkRimMat);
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
  const noseGeo = createSmoothExtrudedShape(noseShape, 0.42, 0.044, 6, 26);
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

  // Carbon Instrument Housing Hood, Brushed Titanium Bezel, Shift-Light Brow + Live 5.5-inch Full-Color MotoGP TFT Display
  const dashHood = new THREE.Mesh(new THREE.BoxGeometry(0.312, 0.168, 0.042), carbonMat);
  dashHood.position.set(0, 1.008, -0.712);
  dashHood.rotation.x = -0.46;
  bodyPivot.add(dashHood);

  const dashBezelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.85,
    roughness: 0.22,
    envMapIntensity: 0.85,
  });
  const dashBezel = new THREE.Mesh(new THREE.BoxGeometry(0.288, 0.15, 0.012), dashBezelMat);
  dashBezel.position.set(0, 1.008, -0.691);
  dashBezel.rotation.x = -0.46;
  bodyPivot.add(dashBezel);

  const dashVisorLip = new THREE.Mesh(new THREE.BoxGeometry(0.316, 0.012, 0.062), sharedDarkTrimMat);
  dashVisorLip.position.set(0, 1.084, -0.718);
  dashVisorLip.rotation.x = -0.26;
  bodyPivot.add(dashVisorLip);

  const shiftLightPod = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.014, 0.018), sharedInteriorMat);
  shiftLightPod.position.set(0, 1.074, -0.702);
  shiftLightPod.rotation.x = -0.44;
  bodyPivot.add(shiftLightPod);

  const tftScreenMat = new THREE.MeshStandardMaterial({
    map: textures.bikeDashTexture,
    emissive: 0xffffff,
    emissiveMap: textures.bikeDashTexture,
    emissiveIntensity: 1.42,
    roughness: 0.08,
    metalness: 0.04,
  });
  const tftDash = new THREE.Mesh(new THREE.PlaneGeometry(0.278, 0.142), tftScreenMat);
  tftDash.position.set(0, 1.009, -0.684);
  tftDash.rotation.x = -0.46;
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

  // Low-profile CNC Upper Triple Clamp & Cleanly Tucked Steering Damper + Raised Clip-On Handlebars
  const upperTriple = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.018, 0.085), alloyMat);
  upperTriple.position.set(0, 0.602, 0.19);
  upperTriple.rotation.x = -0.38;
  frontSteerPivot.add(upperTriple);

  const stemNut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.008, 6), goldForkMat);
  stemNut.position.set(0, 0.612, 0.19);
  stemNut.rotation.x = -0.38;
  frontSteerPivot.add(stemNut);

  const damperBody = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 12), goldForkMat);
  damperBody.rotation.z = Math.PI / 2;
  damperBody.position.set(0.02, 0.614, 0.232);
  frontSteerPivot.add(damperBody);

  const damperRod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.21, 10), sharedChromeMat);
  damperRod.rotation.z = Math.PI / 2;
  damperRod.position.set(-0.01, 0.614, 0.232);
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
    const forkOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.42, 16), goldForkMat);
    forkOuter.position.set(side * 0.105, 0.43, 0.11);
    forkOuter.rotation.x = -0.38;
    frontSteerPivot.add(forkOuter);

    // Compact fork preload cap tucked cleanly below dash sightline
    const forkCap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.021, 0.012, 12), blueAnodizedMat);
    forkCap.position.set(side * 0.105, 0.612, 0.195);
    forkCap.rotation.x = -0.38;
    frontSteerPivot.add(forkCap);

    const preloadDial = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 6), goldForkMat);
    preloadDial.position.set(side * 0.105, 0.619, 0.2);
    preloadDial.rotation.x = -0.38;
    frontSteerPivot.add(preloadDial);

    const forkInner = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.32, 14), sharedChromeMat);
    forkInner.position.set(side * 0.105, 0.18, -0.01);
    forkInner.rotation.x = -0.38;
    frontSteerPivot.add(forkInner);

    // Prominent raised clip-on bars, rubber grips, bar-end weights & switchcubes framing lower Hood view
    const clipOn = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.25, 14), sharedDarkTrimMat);
    clipOn.rotation.z = Math.PI / 2;
    clipOn.rotation.y = side * 0.15;
    clipOn.position.set(side * 0.215, 0.674, 0.198);
    frontSteerPivot.add(clipOn);

    if (side > 0) {
      throttleGripPivot = new THREE.Group();
      throttleGripPivot.position.set(0.268, 0.674, 0.208);
      throttleGripPivot.rotation.y = 0.15;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.12, 18), sharedInteriorMat);
      grip.rotation.z = Math.PI / 2;
      throttleGripPivot.add(grip);
      const gripStripe = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.012), redSwitchMat);
      gripStripe.position.set(-0.044, 0.02, -0.005);
      throttleGripPivot.add(gripStripe);
      frontSteerPivot.add(throttleGripPivot);
    } else {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.12, 18), sharedInteriorMat);
      grip.rotation.z = Math.PI / 2;
      grip.rotation.y = side * 0.15;
      grip.position.set(side * 0.268, 0.674, 0.208);
      frontSteerPivot.add(grip);
    }

    const barEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.03, 14), alloyMat);
    barEnd.rotation.z = Math.PI / 2;
    barEnd.rotation.y = side * 0.15;
    barEnd.position.set(side * 0.34, 0.674, 0.218);
    frontSteerPivot.add(barEnd);

    const switchPod = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.04, 0.044), sharedDarkTrimMat);
    switchPod.position.set(side * 0.194, 0.678, 0.194);
    frontSteerPivot.add(switchPod);

    const switchBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.018, 0.014),
      side > 0 ? redSwitchMat : blueAnodizedMat,
    );
    switchBtn.position.set(side * 0.194, 0.684, 0.215);
    frontSteerPivot.add(switchBtn);

    const leverPivot = new THREE.Group();
    leverPivot.position.set(side * 0.202, 0.668, 0.16);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.013, 0.015), alloyMat);
    lever.position.set(side * 0.06, 0, -0.008);
    lever.rotation.y = side * -0.15;
    leverPivot.add(lever);
    const leverBall = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 12, 10), alloyMat);
    leverBall.position.set(side * 0.12, 0, -0.017);
    leverPivot.add(leverBall);
    frontSteerPivot.add(leverPivot);
    if (side > 0) {
      brakeLeverPivot = leverPivot;
    } else {
      clutchLeverPivot = leverPivot;
    }

    if (side > 0) {
      // Compact low-profile Brembo brake fluid cup tucked cleanly beside right clip-on
      const resCup = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.024, 14), amberFluidMat);
      resCup.position.set(0.172, 0.668, 0.155);
      frontSteerPivot.add(resCup);
      const resCap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 14), sharedDarkTrimMat);
      resCap.position.set(0.172, 0.682, 0.155);
      frontSteerPivot.add(resCap);
    }

    const frontCaliper = new THREE.Mesh(sharedCaliperGeo, sharedCaliperMat);
    frontCaliper.scale.setScalar(0.86);
    frontCaliper.position.set(side * 0.075, 0, 0);
    if (side < 0) frontCaliper.rotation.y = Math.PI;
    frontSteerPivot.add(frontCaliper);
  }

  // Curved carbon front mudguard hugging front tire
  const frontFenderGeo = new THREE.CylinderGeometry(0.325, 0.325, 0.155, 28, 1, true, -0.68, 1.36);
  frontFenderGeo.rotateZ(Math.PI / 2);
  const frontFender = new THREE.Mesh(frontFenderGeo, carbonMat);
  frontSteerPivot.add(frontFender);

  const bikeFrontTireGeo = createTireLatheGeo(0.305, 0.215, 0.125, 48);
  const bikeFrontRimGeo = createRimBarrelLatheGeo(0.215, 0.11, 48);
  const bikeFrontWheelSpin = new THREE.Group();
  const fTire = new THREE.Mesh(bikeFrontTireGeo, sharedTireMat);
  fTire.castShadow = !isSoftwareGl;
  bikeFrontWheelSpin.add(fTire);
  bikeFrontWheelSpin.add(new THREE.Mesh(bikeFrontRimGeo, sharedDarkRimMat));
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const splay of [-0.18, 0.18]) {
      const spk = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.165, 4, 8), sharedDarkRimMat);
      const sa = baseAngle + splay * 0.55;
      spk.rotation.x = baseAngle + splay;
      spk.position.set(0, Math.cos(sa) * 0.112, Math.sin(sa) * 0.112);
      bikeFrontWheelSpin.add(spk);
    }
  }
  const bobbinGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.018, 10).rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.175, 0.014, 40).rotateZ(Math.PI / 2),
      brakeRotorMat,
    );
    rotor.position.x = side * 0.072;
    bikeFrontWheelSpin.add(rotor);

    const carrier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.112, 0.018, 32).rotateZ(Math.PI / 2),
      goldForkMat,
    );
    carrier.position.x = side * 0.072;
    bikeFrontWheelSpin.add(carrier);

    // 8 floating brake rotor bobbins per front disc
    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2;
      const bobbin = new THREE.Mesh(bobbinGeo, alloyMat);
      bobbin.position.set(side * 0.072, Math.cos(ba) * 0.108, Math.sin(ba) * 0.108);
      bikeFrontWheelSpin.add(bobbin);
    }
  }
  frontSteerPivot.add(bikeFrontWheelSpin);
  wheels.push(bikeFrontWheelSpin);

  // Carbon Rear Hugger Fender + Drive Chain Loop
  const rearHuggerGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.21, 28, 1, true, -0.35, 1.15);
  rearHuggerGeo.rotateZ(Math.PI / 2);
  const rearHugger = new THREE.Mesh(rearHuggerGeo, carbonMat);
  rearHugger.position.set(0, 0.305, 0.73);
  bodyPivot.add(rearHugger);

  const chainLoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.125, 0.01, 6, 20),
    sharedDarkTrimMat,
  );
  chainLoop.rotation.y = Math.PI / 2;
  chainLoop.scale.set(2.4, 0.9, 1);
  chainLoop.position.set(-0.105, 0.31, 0.49);
  bodyPivot.add(chainLoop);

  // Rear 17" Fat 195-section Sportbike Tire, Y-Spokes, Sprocket & Rotor
  const bikeRearTireGeo = createTireLatheGeo(0.305, 0.215, 0.195, 48);
  const bikeRearRimGeo = createRimBarrelLatheGeo(0.215, 0.17, 48);
  const rearWheelSpin = new THREE.Group();
  rearWheelSpin.position.set(0, 0.305, 0.73);
  const rTire = new THREE.Mesh(bikeRearTireGeo, sharedTireMat);
  rTire.castShadow = !isSoftwareGl;
  rearWheelSpin.add(rTire);
  rearWheelSpin.add(new THREE.Mesh(bikeRearRimGeo, sharedDarkRimMat));
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const splay of [-0.18, 0.18]) {
      const spk = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.165, 4, 8), sharedDarkRimMat);
      const sa = baseAngle + splay * 0.55;
      spk.rotation.x = baseAngle + splay;
      spk.position.set(0, Math.cos(sa) * 0.112, Math.sin(sa) * 0.112);
      rearWheelSpin.add(spk);
    }
  }
  const rRotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.016, 36).rotateZ(Math.PI / 2),
    brakeRotorMat,
  );
  rRotor.position.x = 0.105;
  rearWheelSpin.add(rRotor);
  const sprocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.135, 0.012, 32).rotateZ(Math.PI / 2),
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
