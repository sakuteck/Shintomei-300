import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ProceduralTexturePack } from '../textures';

function buildChamferedCanopyGeo(width: number, height: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  const bevelX = 0.72;
  shape.moveTo(-hw + bevelX, 0);
  shape.lineTo(hw - bevelX, 0);
  shape.lineTo(hw, height * 0.48);
  shape.lineTo(hw - bevelX * 0.65, height);
  shape.lineTo(-hw + bevelX * 0.65, height);
  shape.lineTo(-hw, height * 0.48);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  geo.translate(0, -height * 0.5, -depth * 0.5);
  return geo;
}

function buildBullnoseIslandGeo(width: number, height: number, length: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hl = length * 0.5;
  const noseLen = 1.4;
  const shape = new THREE.Shape();
  shape.moveTo(0, hl + noseLen);
  shape.quadraticCurveTo(hw, hl + noseLen * 0.45, hw, hl);
  shape.lineTo(hw, -hl);
  shape.lineTo(-hw, -hl);
  shape.lineTo(-hw, hl);
  shape.quadraticCurveTo(-hw, hl + noseLen * 0.45, 0, hl + noseLen);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createJctBranchEndGate(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const centerX = -0.625;
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.45 });
  const fasciaTrimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.35 });
  const boothMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.15 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
  const soffitLightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.5,
  });
  const greenBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 2.2,
  });

  const roof = new THREE.Mesh(buildChamferedCanopyGeo(18.2, 1.5, 7.8), canopyMat);
  roof.position.set(centerX, 6.4, 0);
  group.add(roof);

  const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.22, 6.8), steelMat);
  roofCrown.position.set(centerX, 7.22, 0);
  group.add(roofCrown);

  const fasciaBar = new THREE.Mesh(new THREE.BoxGeometry(17.9, 0.14, 0.16), fasciaTrimMat);
  fasciaBar.position.set(centerX, 5.76, 3.92);
  group.add(fasciaBar);

  // Under-canopy LED soffit panels
  for (const lx of [-4.9, 0, 4.9]) {
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 4.6), soffitLightMat);
    soffit.position.set(centerX + lx, 5.62, 0);
    group.add(soffit);
  }

  const tollSignMat = new THREE.MeshStandardMaterial({
    map: textures.icTollSignTexture,
    emissive: 0xffffff,
    emissiveMap: textures.icTollSignTexture,
    emissiveIntensity: 0.75,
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
  board.position.set(centerX, 6.52, 4.02);
  group.add(board);

  // Crash-protected island plinths, tapered steel columns & clear beacons
  const plinthGeo = buildBullnoseIslandGeo(0.95, 0.56, 6.8);
  const colGeo = new THREE.CylinderGeometry(0.28, 0.34, 5.4, 12);
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  for (const bx of [-7.9, -1.875, 1.875, 6.65]) {
    const plinth = new THREE.Mesh(plinthGeo, curbMat);
    plinth.position.set(bx, 0, 0);
    group.add(plinth);

    const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.72, 10), bumperMat);
    bumper.position.set(bx, 0.36, 4.25);
    group.add(bumper);

    const col = new THREE.Mesh(colGeo, boothMat);
    col.position.set(bx, 3.0, 0);
    group.add(col);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.42), greenBeaconMat);
    beacon.position.set(bx, 5.28, 3.72);
    group.add(beacon);
  }

  return group;
}

export function createIcExitComplex(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();

  // 4-Lane Toll Gate Canopy positioned over the flared IC Toll Plaza at ds = +45 (local Z = -45), X = -35.5 (width 22m: -46.5 to -24.5)
  const tollZ = -45;
  const centerX = -35.5;

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.84 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.42 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.36 });
  const canopyRoof = new THREE.Mesh(buildChamferedCanopyGeo(24.2, 1.6, 11.2), canopyMat);
  canopyRoof.position.set(centerX, 6.25, tollZ);
  group.add(canopyRoof);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.24, 9.8), steelMat);
  roofTrim.position.set(centerX, 7.12, tollZ);
  group.add(roofTrim);

  // Illuminated 4-Lane ETC / 一般 Overhead Sign on Front (+Z) Face + Lane Fascia Color Bars
  const tollSignMat = new THREE.MeshStandardMaterial({
    map: textures.icTollSignTexture,
    emissive: 0xffffff,
    emissiveMap: textures.icTollSignTexture,
    emissiveIntensity: 0.75,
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
  tollSignBoard.position.set(centerX, 6.32, tollZ + 5.74);
  group.add(tollSignBoard);

  const greenFasciaMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.25 });
  const purpleFasciaMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 1.35 });
  const soffitLightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.45,
  });

  // 2 一般 left lanes & 2 ETC right lanes fascia accent strips + soffit lights
  const leftFascia = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.16, 0.16), greenFasciaMat);
  leftFascia.position.set(-40.75, 5.52, tollZ + 5.62);
  group.add(leftFascia);
  const rightFascia = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.16, 0.16), purpleFasciaMat);
  rightFascia.position.set(-30.25, 5.52, tollZ + 5.62);
  group.add(rightFascia);

  for (const laneCx of [-43.375, -38.125, -32.875, -27.625]) {
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 6.4), soffitLightMat);
    soffit.position.set(laneCx, 5.42, tollZ);
    group.add(soffit);
  }

  // 5 Toll Booth Islands defining 4 realistic NEXCO lanes (width 5.25m per lane)
  const boothMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.14 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.52,
  });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
  const coneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.35, roughness: 0.4 });
  const coneStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.35 });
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

  const islandGeo = buildBullnoseIslandGeo(1.15, 0.66, 12.2);
  const coneGeo = new THREE.ConeGeometry(0.22, 0.72, 10);
  const coneBaseGeo = new THREE.BoxGeometry(0.48, 0.06, 0.48);
  const coneBandGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.18, 10);

  const islandXs = [-46.0, -40.75, -35.5, -30.25, -25.0];
  islandXs.forEach((bx, idx) => {
    const island = new THREE.Mesh(islandGeo, curbMat);
    island.position.set(bx, 0, tollZ);
    group.add(island);

    // High-vis yellow crash attenuator cushion on approaching (+Z) nose
    const noseBumper = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.78, 12), bumperMat);
    noseBumper.position.set(bx, 0.39, tollZ + 6.9);
    group.add(noseBumper);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 5.2, 12), boothMat);
    pillar.position.set(bx, 2.9, tollZ);
    group.add(pillar);

    // Detailed toll booth cabin with wrap-around tinted observation windows & glowing ceiling on manned/monitor islands
    if (idx <= 2) {
      const cabin = new THREE.Group();
      cabin.position.set(bx, 0.66, tollZ - 0.6);

      const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.05, 3.3), boothMat);
      lowerBody.position.y = 0.525;
      cabin.add(lowerBody);

      const windowBand = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.92, 3.05), glassMat);
      windowBand.position.y = 1.48;
      cabin.add(windowBand);

      const cornerPostGeo = new THREE.BoxGeometry(0.1, 0.96, 0.1);
      for (const cx of [-0.46, 0.46]) {
        for (const cz of [-1.52, 1.52]) {
          const cp = new THREE.Mesh(cornerPostGeo, steelMat);
          cp.position.set(cx, 1.48, cz);
          cabin.add(cp);
        }
      }

      const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 3.5), canopyMat);
      cabinRoof.position.y = 2.06;
      cabin.add(cabinRoof);

      const warmInterior = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.08, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.6 }),
      );
      warmInterior.position.y = 1.92;
      cabin.add(warmInterior);

      group.add(cabin);
    }

    // Channelizing orange cones guiding approach ahead of the inner divider bullnoses
    if (idx >= 1 && idx <= 3) {
      for (const coneDz of [9.0, 12.2, 15.4]) {
        const coneGrp = new THREE.Group();
        coneGrp.position.set(bx, 0, tollZ + coneDz);
        const cBase = new THREE.Mesh(coneBaseGeo, wallMat);
        cBase.position.y = 0.03;
        coneGrp.add(cBase);
        const cBody = new THREE.Mesh(coneGeo, coneOrangeMat);
        cBody.position.y = 0.39;
        coneGrp.add(cBody);
        const cBand = new THREE.Mesh(coneBandGeo, coneStripeMat);
        cBand.position.y = 0.42;
        coneGrp.add(cBand);
        group.add(coneGrp);
      }
    }

    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.32, 0.44),
      idx >= 2 ? purpleBeaconMat : greenBeaconMat,
    );
    beacon.position.set(bx, 4.98, tollZ + 5.38);
    group.add(beacon);
  });

  // Raised ETC Gate Bars on the two ETC 専用 lanes
  const barMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.38 });
  for (const laneX of [-32.875, -27.625]) {
    const gatePost = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.15, 0.26), boothMat);
    gatePost.position.set(laneX + 2.05, 1.15, tollZ - 3.6);
    group.add(gatePost);

    const gateBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.9, 10), barMat);
    gateBar.position.set(laneX + 1.0, 2.45, tollZ - 3.6);
    gateBar.rotation.z = 0.72; // Raised open for non-stop pass
    group.add(gateBar);
  }

  // Post-Toll Local Road Exit Overpass Portal (X = -65, Z = -206): Open Underpass onto 1.0km Local General Road
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.84 });
  const concreteCapMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
  const bermGrassMat = new THREE.MeshStandardMaterial({ color: 0x355830, roughness: 0.95 });
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.52, metalness: 0.48 });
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

  // Architectural concrete shoulder haunches inside upper bore corners
  const haunchGeo = new THREE.BoxGeometry(1.5, 1.5, 18);
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(haunchGeo, concreteCapMat);
    haunch.position.set(side * 8.15, 5.55, -1);
    haunch.rotation.z = side * 0.785;
    portalGroup.add(haunch);
  }

  // Flared retaining wing walls with coping cap keeping embankments cleanly outside the 15.5m road width
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.2, 11.5), portalMat);
    wing.position.set(side * 12.6, 2.2, 11.5);
    wing.rotation.y = side * -0.34;
    wing.rotation.x = -0.14;
    portalGroup.add(wing);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.35, 11.6), concreteCapMat);
    coping.position.set(side * 12.6, 4.88, 11.5);
    coping.rotation.y = side * -0.34;
    coping.rotation.x = -0.14;
    portalGroup.add(coping);
  }

  const crossDeck = new THREE.Mesh(new THREE.BoxGeometry(28.4, 1.6, 18), girderMat);
  crossDeck.position.set(0, 6.6, -1);
  portalGroup.add(crossDeck);

  // Steel plate-girder vertical stiffener ribs along front overpass face
  const ribGeo = new THREE.BoxGeometry(0.16, 1.52, 0.24);
  for (let rx = -12.0; rx <= 12.0; rx += 2.4) {
    const rib = new THREE.Mesh(ribGeo, steelMat);
    rib.position.set(rx, 6.6, 8.08);
    portalGroup.add(rib);
  }

  const parapetBeam = new THREE.Mesh(new THREE.BoxGeometry(28.8, 0.9, 0.5), concreteCapMat);
  parapetBeam.position.set(0, 7.8, 7.95);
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
    emissiveIntensity: 0.58,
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
  greenExitBoard.position.set(0, 8.85, 8.15);
  portalGroup.add(greenExitBoard);

  // Side embankment berms strictly outside wing walls
  const bermL = new THREE.Mesh(new THREE.ConeGeometry(11, 8.2, 16), bermGrassMat);
  bermL.scale.set(1.0, 1, 1.7);
  bermL.position.set(-26.5, 3.6, -3);
  portalGroup.add(bermL);

  const bermR = new THREE.Mesh(new THREE.ConeGeometry(10.5, 7.6, 16), bermGrassMat);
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
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });

  const leftX = -9.1;
  const rightX = 7.85;
  const spanWidth = rightX - leftX;
  const centerX = (leftX + rightX) / 2;
  const beamY = 7.25;

  const pillarGeo = new THREE.CylinderGeometry(0.24, 0.29, beamY + 0.7, 14);
  const plinthGeo = new THREE.CylinderGeometry(0.38, 0.45, 0.65, 14);
  const flangeGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.12, 14);
  const beamGeo = new THREE.BoxGeometry(spanWidth + 0.8, 0.34, 0.36);
  const webGeo = new THREE.BoxGeometry(0.11, 1.02, 0.14);

  const steelParts: THREE.BufferGeometry[] = [];
  const plinthParts: THREE.BufferGeometry[] = [];
  const pushGeo = (
    dst: THREE.BufferGeometry[],
    src: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rz = 0,
  ) => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    dst.push(g);
  };

  pushGeo(steelParts, pillarGeo, leftX, (beamY + 0.7) / 2, 0);
  pushGeo(plinthParts, plinthGeo, leftX, 0.325, 0);
  pushGeo(steelParts, flangeGeo, leftX, 0.68, 0);

  pushGeo(steelParts, pillarGeo, rightX, (beamY + 0.7) / 2, 0);
  pushGeo(plinthParts, plinthGeo, rightX, 0.325, 0);
  pushGeo(steelParts, flangeGeo, rightX, 0.68, 0);

  pushGeo(steelParts, beamGeo, centerX, beamY + 0.55, 0);
  pushGeo(steelParts, beamGeo, centerX, beamY - 0.35, 0);

  for (let wx = leftX + 0.9; wx <= rightX - 0.9; wx += 1.6) {
    pushGeo(steelParts, webGeo, wx, beamY + 0.1, 0, Math.round(wx) % 2 === 0 ? 0.48 : -0.48);
  }

  pillarGeo.dispose();
  plinthGeo.dispose();
  flangeGeo.dispose();
  beamGeo.dispose();
  webGeo.dispose();

  const mergedSteelGeo = mergeGeometries(steelParts, false);
  steelParts.forEach((g) => g.dispose());
  if (mergedSteelGeo) {
    const steelMesh = new THREE.Mesh(mergedSteelGeo, steelMat);
    steelMesh.castShadow = true;
    group.add(steelMesh);
  }

  const mergedPlinthGeo = mergeGeometries(plinthParts, false);
  plinthParts.forEach((g) => g.dispose());
  if (mergedPlinthGeo) {
    group.add(new THREE.Mesh(mergedPlinthGeo, plinthMat));
  }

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

  const speedDiscGeo = new THREE.CylinderGeometry(1.35, 1.35, 0.08, 36);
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

export function createStreetLampGeos(): {
  poleGeo: THREE.BufferGeometry;
  poleMat: THREE.MeshStandardMaterial;
  bulbGeo: THREE.BufferGeometry;
  bulbMat: THREE.MeshStandardMaterial;
} {
  const poleParts: THREE.BufferGeometry[] = [];
  const pushTintedPart = (raw: THREE.BufferGeometry, hex: number) => {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (g !== raw) raw.dispose();
    if (g.attributes.uv) g.deleteAttribute('uv');
    const c = new THREE.Color(hex);
    const count = g.attributes.position.count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    poleParts.push(g);
  };

  const baseFlange = new THREE.CylinderGeometry(0.18, 0.22, 0.42, 10);
  baseFlange.translate(0, 0.21, 0);
  pushTintedPart(baseFlange, 0x334155);

  const pole = new THREE.CylinderGeometry(0.078, 0.135, 8.2, 10);
  pole.translate(0, 4.1, 0);
  pushTintedPart(pole, 0x828c99);

  const collar = new THREE.CylinderGeometry(0.105, 0.115, 0.22, 10);
  collar.translate(0, 7.9, 0);
  pushTintedPart(collar, 0x334155);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 7.95, 0),
    new THREE.Vector3(0.32, 8.55, 0),
    new THREE.Vector3(1.15, 8.88, 0),
    new THREE.Vector3(2.2, 8.92, 0),
  ]);
  const arm = new THREE.TubeGeometry(armCurve, 10, 0.062, 8, false);
  pushTintedPart(arm, 0x828c99);

  const headShape = new THREE.Shape();
  headShape.moveTo(-0.4, -0.05);
  headShape.lineTo(0.42, -0.05);
  headShape.quadraticCurveTo(0.48, 0.06, 0.32, 0.1);
  headShape.lineTo(-0.34, 0.08);
  headShape.closePath();
  const head = new THREE.ExtrudeGeometry(headShape, {
    depth: 0.34,
    curveSegments: 6,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  head.translate(2.38, 8.9, -0.17);
  pushTintedPart(head, 0x828c99);

  const poleGeo = mergeGeometries(poleParts, false) ?? new THREE.CylinderGeometry(0.08, 0.14, 8.2, 10);
  poleParts.forEach((g) => g.dispose());

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    metalness: 0.74,
    roughness: 0.36,
    envMapIntensity: 0.5,
  });

  const bulbGeo = new THREE.PlaneGeometry(0.68, 0.26);
  bulbGeo.rotateX(Math.PI / 2);
  bulbGeo.translate(2.38, 8.83, 0);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d6,
    emissive: 0xffd28a,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  return { poleGeo, poleMat, bulbGeo, bulbMat };
}

export function createStreetLamp(): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const { poleGeo, poleMat, bulbGeo, bulbMat } = createStreetLampGeos();
  const group = new THREE.Group();
  group.add(new THREE.Mesh(poleGeo, poleMat));
  group.add(new THREE.Mesh(bulbGeo, bulbMat));
  return { group, bulbMat };
}
