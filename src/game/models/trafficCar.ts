import * as THREE from 'three';
import { TRAFFIC_SPECS } from '../constants';
import { TrafficArchetype } from '../../types/game';
import { ProceduralTexturePack } from '../textures';
import { TrafficCarRig } from './types';
import {
  addInteriorCabin,
  addMultiElementLightClusters,
  addSculptedWheelFlares,
  addSedanGreenhouse,
  addWheelArchLiners,
  createCurvedBumperGeo,
  createCurvedGlassGeo,
  createDetailedWheel,
  createExhaustTipLatheGeo,
  createSmoothExtrudedShape,
  sharedBumperWrapGeo,
  sharedChromeMat,
  sharedDarkRimMat,
  sharedDarkTrimMat,
  sharedInteriorMat,
  sharedMirrorGlassMat,
  sharedWindowGlassMat,
} from './sharedParts';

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
    roughness: archetype === TrafficArchetype.BoxTruck ? 0.42 : 0.2,
    metalness: archetype === TrafficArchetype.BoxTruck ? 0.22 : 0.48,
    clearcoat: archetype === TrafficArchetype.BoxTruck ? 0.35 : 0.9,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.72,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xaa1118,
    emissive: 0xff1a24,
    emissiveIntensity: 0.78,
    roughness: 0.18,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.62,
    roughness: 0.14,
  });

  const leftBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.28,
  });

  const rightBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.28,
  });

  let patrolLightLeftMat: THREE.MeshStandardMaterial | undefined;
  let patrolLightRightMat: THREE.MeshStandardMaterial | undefined;
  let patrolFrontFlashMat: THREE.MeshStandardMaterial | undefined;

  const w = spec.width;
  const len = spec.length;
  const wheels: THREE.Group[] = [];

  if (archetype === TrafficArchetype.BoxTruck) {
    // Detailed 10-Ton Hino/Isuzu Highway Wing-Van Freight Truck
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-len * 0.5 + 0.08, 0.46);
    cabShape.quadraticCurveTo(-len * 0.5 - 0.04, 0.92, -len * 0.5 + 0.04, 1.38);
    cabShape.quadraticCurveTo(-len * 0.5 + 0.14, 1.46, -len * 0.5 + 2.1, 1.44);
    cabShape.lineTo(-len * 0.5 + 2.1, 0.46);
    cabShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(cabShape, w * 0.94, 0.09, 6, 22), bodyMat));

    const cabRoofShape = new THREE.Shape();
    cabRoofShape.moveTo(-len * 0.5 + 0.28, 2.26);
    cabRoofShape.quadraticCurveTo(-len * 0.5 + 0.38, 2.49, -len * 0.5 + 0.66, 2.5);
    cabRoofShape.lineTo(-len * 0.5 + 2.1, 2.49);
    cabRoofShape.lineTo(-len * 0.5 + 2.1, 2.26);
    cabRoofShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(cabRoofShape, w * 0.88, 0.065, 5, 18), bodyMat));

    // Curved corner wind-curtain deflectors & lower fender step wells
    for (const side of [-1, 1]) {
      const cornerVane = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.125, 0.9, 14, 1, false, 0, Math.PI * 0.5),
        bodyMat,
      );
      cornerVane.position.set(side * (w * 0.44), 1.82, -len * 0.5 + 0.22);
      cornerVane.rotation.y = side > 0 ? Math.PI * 0.5 : Math.PI;
      bodyPivot.add(cornerVane);

      const stepPocket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.52), sharedDarkTrimMat);
      stepPocket.position.set(side * (w * 0.43), 0.62, -len * 0.5 + 1.42);
      bodyPivot.add(stepPocket);

      const doorHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.14, 4, 8), sharedDarkTrimMat);
      doorHandle.position.set(side * (w * 0.48), 1.24, -len * 0.5 + 1.56);
      bodyPivot.add(doorHandle);

      const wheelArch = new THREE.Mesh(
        new THREE.TorusGeometry(0.49, 0.055, 10, 24, Math.PI),
        sharedDarkTrimMat,
      );
      wheelArch.rotation.y = Math.PI / 2;
      wheelArch.position.set(side * (w * 0.46), 0.43, -len * 0.36);
      bodyPivot.add(wheelArch);
    }

    // Japanese 3-lamp green highway speed indicators on cab brow
    const speedLampMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    for (const sx of [-0.24, 0, 0.24]) {
      const slamp = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), speedLampMat);
      slamp.position.set(sx, 2.52, -len * 0.5 + 0.44);
      bodyPivot.add(slamp);
    }

    addInteriorCabin(bodyPivot, w * 0.85, 1.25, -len * 0.5 + 1.0, false);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.9, 6, 12), bodyMat);
      post.position.set(side * (w * 0.425), 1.86, -len * 0.5 + 0.25);
      post.rotation.x = 0.16;
      bodyPivot.add(post);

      const sideWin = new THREE.Mesh(createCurvedGlassGeo(1.42, 0.78, 0.025, 0.015, 14, 6), sharedWindowGlassMat);
      sideWin.rotation.y = Math.PI / 2;
      sideWin.position.set(side * (w * 0.445), 1.86, -len * 0.5 + 1.05);
      bodyPivot.add(sideWin);
    }

    const cabWindshieldGeo = createCurvedGlassGeo(w * 0.84, 0.9, 0.068, 0.028, 20, 10);
    const cabWindshield = new THREE.Mesh(cabWindshieldGeo, sharedWindowGlassMat);
    cabWindshield.position.set(0, 1.86, -len * 0.5 + 0.17);
    cabWindshield.rotation.x = -Math.PI / 2 + 0.17;
    bodyPivot.add(cabWindshield);

    // Dual truck wipers
    for (const wx of [-0.42, 0.35]) {
      const wiper = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.56, 4, 8), sharedDarkTrimMat);
      wiper.rotation.z = 1.28;
      wiper.position.set(wx, 1.48, -len * 0.5 + 0.08);
      bodyPivot.add(wiper);
    }

    // Sculpted aerodynamic roof wind deflector bridging seamlessly to cargo box
    const deflectorShape = new THREE.Shape();
    deflectorShape.moveTo(-len * 0.5 + 0.42, 2.46);
    deflectorShape.bezierCurveTo(-len * 0.5 + 0.88, 2.98, -len * 0.5 + 1.48, 3.26, -len * 0.5 + 2.15, 3.3);
    deflectorShape.lineTo(-len * 0.5 + 2.15, 2.46);
    deflectorShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(deflectorShape, w * 0.9, 0.065, 5, 20), bodyMat));

    // Recessed matte honeycomb grille + 3 curved chrome louvers + emblem
    const truckGrille = new THREE.Mesh(createCurvedBumperGeo(w * 0.72, 0.48, 0.08, 0.045), sharedDarkTrimMat);
    truckGrille.position.set(0, 1.03, -len * 0.5 - 0.01);
    bodyPivot.add(truckGrille);
    for (let bar = 0; bar < 3; bar++) {
      const gBar = new THREE.Mesh(createCurvedBumperGeo(w * 0.68, 0.045, 0.06, 0.045), sharedChromeMat);
      gBar.position.set(0, 0.89 + bar * 0.13, -len * 0.5 - 0.025);
      bodyPivot.add(gBar);
    }
    const truckBadge = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 10, 22), sharedChromeMat);
    truckBadge.scale.set(1.4, 0.85, 1.0);
    truckBadge.position.set(0, 1.29, -len * 0.5 - 0.055);
    bodyPivot.add(truckBadge);

    const bumper = new THREE.Mesh(createCurvedBumperGeo(w * 0.96, 0.32, 0.16, 0.08), sharedChromeMat);
    bumper.position.set(0, 0.47, -len * 0.5 - 0.04);
    bodyPivot.add(bumper);

    const lowerAirDam = new THREE.Mesh(createCurvedBumperGeo(w * 0.92, 0.12, 0.12, 0.075), sharedDarkTrimMat);
    lowerAirDam.position.set(0, 0.29, -len * 0.5 - 0.03);
    bodyPivot.add(lowerAirDam);

    // Japanese truck side mirror arms + convex spotter mirrors + underrun bars + reflector mudflaps
    const redReflectorMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const amberSideMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });

    for (const side of [-1, 1]) {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (w * 0.46), 2.18, -len * 0.5 + 0.34),
        new THREE.Vector3(side * (w * 0.6), 2.14, -len * 0.5 + 0.14),
        new THREE.Vector3(side * (w * 0.6), 1.62, -len * 0.5 + 0.16),
        new THREE.Vector3(side * (w * 0.46), 1.56, -len * 0.5 + 0.34),
      ]);
      bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 16, 0.015, 8, false), sharedChromeMat));

      const mirrorHousing = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.24, 6, 12), sharedDarkTrimMat);
      mirrorHousing.position.set(side * (w * 0.61), 1.88, -len * 0.5 + 0.14);
      bodyPivot.add(mirrorHousing);

      const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.26), sharedMirrorGlassMat);
      mirrorGlass.position.set(side * (w * 0.61), 1.88, -len * 0.5 + 0.2);
      bodyPivot.add(mirrorGlass);

      const spotterMirror = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.04, 14), sharedDarkTrimMat);
      spotterMirror.rotation.x = Math.PI / 2;
      spotterMirror.position.set(side * (w * 0.61), 1.66, -len * 0.5 + 0.14);
      bodyPivot.add(spotterMirror);

      const underrun = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len * 0.36, 12), sharedChromeMat);
      underrun.rotation.x = Math.PI / 2;
      underrun.position.set(side * (w * 0.45), 0.44, -0.55);
      bodyPivot.add(underrun);

      const underrunLower = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, len * 0.36, 12), sharedChromeMat);
      underrunLower.rotation.x = Math.PI / 2;
      underrunLower.position.set(side * (w * 0.45), 0.31, -0.55);
      bodyPivot.add(underrunLower);

      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.032), sharedDarkTrimMat);
      mudflap.position.set(side * (w * 0.39), 0.23, len * 0.46);
      bodyPivot.add(mudflap);

      const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.04), redReflectorMat);
      reflector.position.set(side * (w * 0.39), 0.14, len * 0.465);
      bodyPivot.add(reflector);
    }

    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.45, 24), sharedChromeMat);
    fuelTank.rotation.x = Math.PI / 2;
    fuelTank.position.set(w * 0.36, 0.48, -0.55);
    bodyPivot.add(fuelTank);

    const airTank = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.85, 18), sharedDarkTrimMat);
    airTank.rotation.x = Math.PI / 2;
    airTank.position.set(-w * 0.36, 0.48, -0.45);
    bodyPivot.add(airTank);

    // Chamfered aluminum wing-van cargo box + ribbed vertical posts + side marker lamps
    const cargoLen = len - 2.38;
    const cargoShape = new THREE.Shape();
    cargoShape.moveTo(-w * 0.5, 0.74);
    cargoShape.lineTo(-w * 0.5, 3.16);
    cargoShape.quadraticCurveTo(-w * 0.49, 3.32, -w * 0.4, 3.32);
    cargoShape.lineTo(w * 0.4, 3.32);
    cargoShape.quadraticCurveTo(w * 0.49, 3.32, w * 0.5, 3.16);
    cargoShape.lineTo(w * 0.5, 0.74);
    cargoShape.closePath();
    const cargoGeo = new THREE.ExtrudeGeometry(cargoShape, {
      depth: cargoLen,
      curveSegments: 14,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.035,
      bevelSegments: 4,
    });
    cargoGeo.translate(0, 0, -cargoLen * 0.5 + 1.12);
    const cargoMat = new THREE.MeshStandardMaterial({ color: 0xd3dbe4, roughness: 0.38, metalness: 0.56, envMapIntensity: 0.52 });
    const cargo = new THREE.Mesh(cargoGeo, cargoMat);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    bodyPivot.add(cargo);

    const ribMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.75 });
    for (let z = -1.6; z <= 3.9; z += 1.1) {
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 2.36, 4, 8), ribMat);
        rib.position.set(side * (w * 0.515), 2.02, z);
        bodyPivot.add(rib);

        const sideMarker = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), amberSideMat);
        sideMarker.position.set(side * (w * 0.515), 0.82, z);
        bodyPivot.add(sideMarker);
      }
    }

    // Rear top red clearance lamps & wing-van center hinge bar
    for (const side of [-1, 1]) {
      const topMarker = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), redReflectorMat);
      topMarker.position.set(side * (w * 0.42), 3.24, len * 0.5 + 0.03);
      bodyPivot.add(topMarker);
    }
    for (const lx of [-0.36, 0.36]) {
      const latchRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.34, 12), sharedChromeMat);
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
    plate.position.set(0, 0.55, len * 0.5 + 0.045);
    bodyPivot.add(plate);

    // Front steer single wheels + Rear tandem dual-tire ("dualie") assemblies!
    for (const wz of [-len * 0.36, len * 0.2, len * 0.37]) {
      for (const side of [-1, 1]) {
        const isRear = wz > 0;
        const { hubCarrier, spinGroup } = createDetailedWheel(side < 0, false, false);
        hubCarrier.position.set(side * (w * 0.45), 0.43, wz);
        hubCarrier.scale.setScalar(1.26);
        root.add(hubCarrier);
        wheels.push(spinGroup);

        if (isRear) {
          // Inner dual tire for authentic Japanese 10-ton axle silhouette
          const { hubCarrier: innerCarrier, spinGroup: innerSpin } = createDetailedWheel(side < 0, false, false);
          innerCarrier.position.set(side * (w * 0.31), 0.43, wz);
          innerCarrier.scale.setScalar(1.26);
          root.add(innerCarrier);
          wheels.push(innerSpin);
        }
      }
    }
  } else if (archetype === TrafficArchetype.KeiWagon) {
    // Japanese Sculpted Kei Tall Wagon (smooth rounded hood, wrap-around bumper, side crease & rear wing)
    const keiShape = new THREE.Shape();
    keiShape.moveTo(-len * 0.5 + 0.06, 0.23);
    keiShape.quadraticCurveTo(-len * 0.5 - 0.03, 0.52, -len * 0.5 + 0.03, 0.74);
    keiShape.bezierCurveTo(-len * 0.44, 0.9, -len * 0.34, 0.94, -len * 0.24, 0.96);
    keiShape.lineTo(len * 0.46, 0.96);
    keiShape.quadraticCurveTo(len * 0.51, 0.92, len * 0.49, 0.25);
    keiShape.closePath();
    const keiLower = createSmoothExtrudedShape(keiShape, w * 0.98, 0.072, 6, 24);
    bodyPivot.add(new THREE.Mesh(keiLower, bodyMat));
    addInteriorCabin(bodyPivot, w, 0.72, 0.15, false);
    addSedanGreenhouse(bodyPivot, w, bodyMat, sharedDarkTrimMat, 1.63, 0.95, -0.78, 1.38);

    // Sculpted rear roof wing + third brake light
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-0.08, 0);
    wingShape.quadraticCurveTo(0, 0.032, 0.12, 0.012);
    wingShape.lineTo(0.11, -0.015);
    wingShape.lineTo(-0.08, -0.015);
    wingShape.closePath();
    const rearWing = new THREE.Mesh(createSmoothExtrudedShape(wingShape, w * 0.84, 0.014, 3, 12), bodyMat);
    rearWing.position.set(0, 1.61, 1.34);
    bodyPivot.add(rearWing);

    const chmsl = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.28, 4, 8), tailLightMat);
    chmsl.rotation.z = Math.PI / 2;
    chmsl.position.set(0, 1.59, 1.44);
    bodyPivot.add(chmsl);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 1.36, 4, 10), sharedDarkTrimMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side * (w * 0.34), 1.67, 0.3);
      bodyPivot.add(rail);

      const skirt = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, len * 0.42, 4, 10), bodyMat);
      skirt.rotation.x = Math.PI / 2;
      skirt.position.set(side * (w * 0.48), 0.23, 0.02);
      bodyPivot.add(skirt);
    }

    const keiBumper = new THREE.Mesh(createCurvedBumperGeo(w * 0.96, 0.23, 0.17, 0.09), bodyMat);
    keiBumper.position.set(0, 0.34, -len * 0.5 + 0.02);
    bodyPivot.add(keiBumper);

    const lowerDam = new THREE.Mesh(createCurvedBumperGeo(w * 0.72, 0.11, 0.08, 0.06), sharedDarkTrimMat);
    lowerDam.position.set(0, 0.29, -len * 0.5 - 0.015);
    bodyPivot.add(lowerDam);

    const grille = new THREE.Mesh(createCurvedBumperGeo(w * 0.64, 0.17, 0.06, 0.05), sharedChromeMat);
    grille.position.set(0, 0.56, -len * 0.5 - 0.02);
    bodyPivot.add(grille);

    const frontPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.15),
      new THREE.MeshStandardMaterial({ map: textures.plateYellow, roughness: 0.4 }),
    );
    frontPlate.rotation.y = Math.PI;
    frontPlate.position.set(0, 0.35, -len * 0.5 - 0.045);
    bodyPivot.add(frontPlate);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.16),
      new THREE.MeshStandardMaterial({ map: textures.plateYellow, roughness: 0.4 }),
    );
    plate.position.set(0, 0.44, len * 0.5 + 0.035);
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
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(lowerShape, w * 0.98, 0.068, 6, 24), sharedDarkTrimMat));

    const whiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xdcdfe3,
      roughness: 0.18,
      metalness: 0.24,
      clearcoat: 0.92,
      envMapIntensity: 0.72,
    });
    const upperBeltShape = new THREE.Shape();
    upperBeltShape.moveTo(-len * 0.48, 0.64);
    upperBeltShape.bezierCurveTo(-len * 0.38, 0.78, -len * 0.28, 0.84, -len * 0.18, 0.86);
    upperBeltShape.lineTo(len * 0.47, 0.85);
    upperBeltShape.quadraticCurveTo(len * 0.5, 0.76, len * 0.48, 0.64);
    upperBeltShape.closePath();
    bodyPivot.add(new THREE.Mesh(createSmoothExtrudedShape(upperBeltShape, w * 0.96, 0.065, 5, 22), whiteMat));

    const frontBumper = new THREE.Mesh(sharedBumperWrapGeo, sharedDarkTrimMat);
    frontBumper.scale.set(w / 1.84, 1, 1);
    frontBumper.position.set(0, 0.34, -len * 0.5 + 0.02);
    bodyPivot.add(frontBumper);

    const rearBumper = new THREE.Mesh(sharedBumperWrapGeo, sharedDarkTrimMat);
    rearBumper.scale.set(w / 1.84, 1, 1);
    rearBumper.rotation.y = Math.PI;
    rearBumper.position.set(0, 0.35, len * 0.5 - 0.02);
    bodyPivot.add(rearBumper);

    addInteriorCabin(bodyPivot, w, 0.6, 0.1, false);
    addSedanGreenhouse(bodyPivot, w, whiteMat, sharedDarkTrimMat, 1.38, 0.85, -0.95, 1.25);

    const crownGrille = new THREE.Mesh(createCurvedBumperGeo(w * 0.5, 0.22, 0.06, 0.045), sharedChromeMat);
    crownGrille.position.set(0, 0.49, -len * 0.5 - 0.025);
    bodyPivot.add(crownGrille);

    const goldCrest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.054, 0.032, 22),
      new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 }),
    );
    goldCrest.rotation.x = Math.PI / 2;
    goldCrest.position.set(0, 0.52, -len * 0.5 - 0.04);
    bodyPivot.add(goldCrest);

    const bugDeflector = new THREE.Mesh(createCurvedGlassGeo(w * 0.76, 0.11, 0.036, 0.012, 16, 6), sharedWindowGlassMat);
    bugDeflector.position.set(0, 0.79, -len * 0.43);
    bugDeflector.rotation.x = -0.62;
    bodyPivot.add(bugDeflector);

    // Sculpted Aero Boomerang Patrol Lightbar + Twin Whip Antennas
    const barRise = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, 0.74, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.4 }),
    );
    barRise.rotation.z = Math.PI / 2;
    barRise.position.set(0, 1.44, 0.08);
    bodyPivot.add(barRise);

    patrolLightLeftMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1111, emissiveIntensity: 2.2 });
    patrolLightRightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1111, emissiveIntensity: 0.4 });
    patrolFrontFlashMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1111, emissiveIntensity: 1.5 });

    const beaconL = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.36, 8, 16), patrolLightLeftMat);
    beaconL.rotation.z = Math.PI / 2;
    beaconL.rotation.y = 0.18;
    beaconL.position.set(-0.32, 1.56, 0.11);
    bodyPivot.add(beaconL);

    const beaconR = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.36, 8, 16), patrolLightRightMat);
    beaconR.rotation.z = Math.PI / 2;
    beaconR.rotation.y = -0.18;
    beaconR.position.set(0.32, 1.56, 0.11);
    bodyPivot.add(beaconR);

    for (const side of [-1, 1]) {
      const fFlash = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.085, 6, 10), patrolFrontFlashMat);
      fFlash.rotation.z = Math.PI / 2;
      fFlash.position.set(side * 0.28, 0.56, -len * 0.5 - 0.025);
      bodyPivot.add(fFlash);

      const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.008, 0.48, 8), sharedChromeMat);
      whip.position.set(side * (w * 0.34), 1.05, len * 0.43);
      whip.rotation.x = 0.16;
      bodyPivot.add(whip);
    }

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, 0.17),
      new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
    );
    plate.position.set(0, 0.48, len * 0.5 + 0.035);
    bodyPivot.add(plate);
  } else {
    // High-Poly Sculpted Sedan or Wide-Hip Sports Coupe (bezier body, hood dome, side creases, rear diffuser & wing)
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

    const beltGeo = createSmoothExtrudedShape(bodyShape, w * 0.98, 0.076, 6, 26);
    const lowerBodyMesh = new THREE.Mesh(beltGeo, bodyMat);
    lowerBodyMesh.castShadow = true;
    lowerBodyMesh.receiveShadow = true;
    bodyPivot.add(lowerBodyMesh);

    // Sculpted hood power dome & contoured wraparound bumpers
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(-len * 0.43, 0);
    hoodShape.quadraticCurveTo(-len * 0.31, 0.045, -len * 0.2, 0.036);
    hoodShape.lineTo(-len * 0.2, -0.01);
    hoodShape.lineTo(-len * 0.43, -0.01);
    hoodShape.closePath();
    const hoodDome = new THREE.Mesh(createSmoothExtrudedShape(hoodShape, w * 0.48, 0.024, 4, 16), bodyMat);
    hoodDome.position.set(0, isCoupe ? 0.67 : 0.71, 0);
    hoodDome.rotation.x = 0.09;
    bodyPivot.add(hoodDome);

    const frontBump = new THREE.Mesh(sharedBumperWrapGeo, bodyMat);
    frontBump.scale.set(w / 1.84, 1, 1);
    frontBump.position.set(0, 0.33, -len * 0.5 + 0.02);
    bodyPivot.add(frontBump);

    const frontLip = new THREE.Mesh(createCurvedBumperGeo(w * 0.96, 0.06, 0.2, 0.13), sharedDarkTrimMat);
    frontLip.position.set(0, 0.19, -len * 0.5 - 0.01);
    bodyPivot.add(frontLip);

    const rearBump = new THREE.Mesh(sharedBumperWrapGeo, bodyMat);
    rearBump.scale.set(w / 1.84, 1, 1);
    rearBump.rotation.y = Math.PI;
    rearBump.position.set(0, 0.35, len * 0.5 - 0.02);
    bodyPivot.add(rearBump);

    // Sculpted multi-fin rear diffuser + dark fascia
    const rearDiffuser = new THREE.Mesh(createCurvedBumperGeo(w * 0.78, 0.13, 0.12, 0.06), sharedDarkTrimMat);
    rearDiffuser.rotation.y = Math.PI;
    rearDiffuser.position.set(0, 0.24, len * 0.5);
    bodyPivot.add(rearDiffuser);
    for (const fx of [-w * 0.24, -w * 0.08, w * 0.08, w * 0.24]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.12, 0.22), sharedDarkTrimMat);
      fin.position.set(fx, 0.22, len * 0.48);
      bodyPivot.add(fin);
    }

    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, len * 0.46, 6, 12), sharedDarkTrimMat);
      skirt.rotation.x = Math.PI / 2;
      skirt.position.set(side * (w * 0.48), 0.21, 0);
      bodyPivot.add(skirt);

      // Lower bumper fog-intake grille pockets
      const fogPod = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.14, 4, 10), sharedInteriorMat);
      fogPod.rotation.z = Math.PI / 2;
      fogPod.rotation.y = side * -0.25;
      fogPod.position.set(side * (w * 0.34), 0.35, -len * 0.485);
      bodyPivot.add(fogPod);

      const fogLamp = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), headLightMat);
      fogLamp.position.set(side * (w * 0.36), 0.35, -len * 0.495);
      bodyPivot.add(fogLamp);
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

    const grille = new THREE.Mesh(createCurvedBumperGeo(w * 0.56, 0.19, 0.065, 0.055), sharedInteriorMat);
    grille.position.set(0, 0.45, -len * 0.5 - 0.025);
    bodyPivot.add(grille);

    const grilleChrome = new THREE.Mesh(createCurvedBumperGeo(w * 0.52, 0.024, 0.065, 0.055), sharedChromeMat);
    grilleChrome.position.set(0, 0.47, -len * 0.5 - 0.032);
    bodyPivot.add(grilleChrome);

    if (isCoupe) {
      const wingShape = new THREE.Shape();
      wingShape.moveTo(-0.11, 0);
      wingShape.quadraticCurveTo(0, 0.035, 0.125, 0.01);
      wingShape.lineTo(0.115, -0.01);
      wingShape.lineTo(-0.11, -0.012);
      wingShape.closePath();
      const lipWing = new THREE.Mesh(createSmoothExtrudedShape(wingShape, w * 0.88, 0.012, 4, 14), sharedDarkTrimMat);
      lipWing.position.set(0, 0.96, len * 0.43);
      bodyPivot.add(lipWing);

      const endplateShape = new THREE.Shape();
      endplateShape.moveTo(-0.13, -0.05);
      endplateShape.lineTo(-0.08, 0.06);
      endplateShape.lineTo(0.13, 0.055);
      endplateShape.lineTo(0.1, -0.06);
      endplateShape.closePath();
      const endplateGeo = createSmoothExtrudedShape(endplateShape, 0.024, 0.005, 3, 10);

      for (const side of [-1, 1]) {
        const pylon = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.11, 4, 8), sharedDarkTrimMat);
        pylon.position.set(side * (w * 0.24), 0.9, len * 0.42);
        bodyPivot.add(pylon);

        const ep = new THREE.Mesh(endplateGeo, bodyMat);
        ep.position.set(side * (w * 0.44), 0.96, len * 0.43);
        bodyPivot.add(ep);
      }
    }

    const frontPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.16),
      new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
    );
    frontPlate.rotation.y = Math.PI;
    frontPlate.position.set(0, 0.34, -len * 0.5 - 0.05);
    bodyPivot.add(frontPlate);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, 0.17),
      new THREE.MeshStandardMaterial({ map: textures.plateWhite, roughness: 0.4 }),
    );
    plate.position.set(0, 0.46, len * 0.5 + 0.04);
    bodyPivot.add(plate);
  }

  if (archetype !== TrafficArchetype.BoxTruck) {
    for (const side of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.13, 8), sharedDarkTrimMat);
      stalk.rotation.z = side * -1.2;
      stalk.position.set(side * (w * 0.46), 0.84, -0.54);
      bodyPivot.add(stalk);

      const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 12), bodyMat);
      mirror.scale.set(1.28, 0.62, 0.92);
      mirror.position.set(side * (w * 0.54), 0.87, -0.52);
      mirror.rotation.y = side * -0.18;
      bodyPivot.add(mirror);

      const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), sharedMirrorGlassMat);
      mirrorGlass.position.set(side * (w * 0.54), 0.87, -0.46);
      mirrorGlass.rotation.y = side * -0.18;
      bodyPivot.add(mirrorGlass);

      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.11, 4, 8), sharedChromeMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(side * (w * 0.502), 0.72, 0.14);
      bodyPivot.add(handle);
    }

    const exhaust = new THREE.Mesh(createExhaustTipLatheGeo(0.046, 0.032, 0.14, 22), sharedChromeMat);
    exhaust.position.set(w * 0.28, 0.24, len * 0.5 + 0.01);
    bodyPivot.add(exhaust);
    if (archetype === TrafficArchetype.SportsCoupe || archetype === TrafficArchetype.PatrolCar) {
      const exhaustL = new THREE.Mesh(createExhaustTipLatheGeo(0.046, 0.032, 0.14, 22), sharedChromeMat);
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
      const { hubCarrier, spinGroup } = createDetailedWheel(
        isLeft,
        false,
        archetype === TrafficArchetype.SportsCoupe,
      );
      hubCarrier.position.set(wx, 0.33, wz);
      root.add(hubCarrier);
      wheels.push(spinGroup);
    }
  }

  // Sculpted Multi-Element Projector Headlights & Wrap-Around LED Taillight Clusters
  const lightY = archetype === TrafficArchetype.BoxTruck ? 0.72 : 0.58;
  addMultiElementLightClusters(
    bodyPivot,
    w,
    len,
    lightY,
    headLightMat,
    tailLightMat,
    leftBlinkerMat,
    rightBlinkerMat,
    archetype === TrafficArchetype.SportsCoupe,
  );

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
