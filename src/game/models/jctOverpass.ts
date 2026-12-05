import * as THREE from 'three';
import { ProceduralTexturePack } from '../textures';

export const JCT_RAMP_LOCAL_POINTS: THREE.Vector3[] = [
  new THREE.Vector3(-20.2, 0.015, 105),
  new THREE.Vector3(-20.2, 0.05, 65),
  new THREE.Vector3(-25.0, 0.85, 15),
  new THREE.Vector3(-34.0, 4.2, -38),
  new THREE.Vector3(-24.0, 9.5, -82),
  new THREE.Vector3(8.0, 12.8, -108),
  new THREE.Vector3(48.0, 12.6, -138),
  new THREE.Vector3(92.0, 9.6, -184),
  new THREE.Vector3(134.0, 5.4, -238),
  new THREE.Vector3(172.0, 1.8, -288),
  new THREE.Vector3(204.0, 0.25, -332),
  new THREE.Vector3(232.0, 0.0, -370.5),
  new THREE.Vector3(255.5, 0.0, -402.8),
  new THREE.Vector3(279.0, 0.0, -435.2),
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

const _pierClearCurve = createJctRampCurve();
const _pierClearSamples: THREE.Vector3[] = Array.from({ length: 28 }, (_, idx) =>
  _pierClearCurve.getPointAt(idx / 27),
);
const _pierEndPt = _pierClearCurve.getPointAt(1.0);
const _pierEndTan = _pierClearCurve.getTangentAt(1.0).normalize();
const _pierEndRight = new THREE.Vector3().crossVectors(_pierEndTan, new THREE.Vector3(0, 1, 0)).normalize();

function isPierClearOfRoadways(x: number, z: number): boolean {
  // Strictly clear of mainline E1A carriageway (-14.5..+29.5)
  if (x > -14.5 && x < 29.5) return false;
  // Clear of Tier 1 ramp viaduct
  for (let i = 0; i < _pierClearSamples.length; i++) {
    const sp = _pierClearSamples[i];
    if (Math.hypot(x - sp.x, z - sp.z) < 12.5) return false;
  }
  // Strictly clear of angled continuing JCT expressway corridor
  const dx = x - _pierEndPt.x;
  const dz = z - _pierEndPt.z;
  const along = dx * _pierEndTan.x + dz * _pierEndTan.z;
  const across = dx * _pierEndRight.x + dz * _pierEndRight.z;
  if (along > -25 && across > -14 && across < 30) return false;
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
    new THREE.CylinderGeometry(colWidth * 0.65, colWidth * 0.78, colHeight, 10),
    concreteMat,
  );
  col.position.y = baseDepthY + colHeight * 0.5;
  pierGroup.add(col);

  // Flared haunch neck collar under pier cap
  const neckCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(colWidth * 1.05, colWidth * 0.67, 1.1, 10),
    concreteMat,
  );
  neckCollar.position.y = colTopY - 0.35;
  pierGroup.add(neckCollar);

  // Ground-level concrete pier footing collar seated on valley basin
  const footing = new THREE.Mesh(
    new THREE.BoxGeometry(colWidth * 2.1, 2.8, 3.4),
    darkConcreteMat,
  );
  footing.position.y = -4.2;
  pierGroup.add(footing);

  // Beveled Hammerhead T-cap beam supporting steel box girders
  const capShape = new THREE.Shape();
  const hw = capWidth * 0.5;
  capShape.moveTo(-hw, 1.28);
  capShape.lineTo(hw, 1.28);
  capShape.lineTo(hw, 0.55);
  capShape.lineTo(hw * 0.58, 0);
  capShape.lineTo(-hw * 0.58, 0);
  capShape.lineTo(-hw, 0.55);
  capShape.closePath();
  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: 2.35,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  capGeo.translate(0, 0, -1.175);
  const capBeam = new THREE.Mesh(capGeo, concreteMat);
  capBeam.position.y = girderUndersideY - 1.28;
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

function createJctDeckAsphaltTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, size, size);

  // Deterministic porous asphalt aggregate grain matching main expressway roadAlbedo
  for (let i = 0; i < 12000; i++) {
    const hx = (Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
    const hy = (Math.sin(i * 78.233 + 4.56) * 28411.1731) % 1;
    const x = Math.abs(hx) * size;
    const y = Math.abs(hy) * size;
    const v = 26 + (i % 24);
    ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle dual-lane tire wear tracks
  for (const cx of [size * 0.22, size * 0.38, size * 0.62, size * 0.78]) {
    const grad = ctx.createLinearGradient(cx - 22, 0, cx + 22, 0);
    grad.addColorStop(0, 'rgba(11,13,17,0)');
    grad.addColorStop(0.5, 'rgba(11,13,17,0.42)');
    grad.addColorStop(1, 'rgba(11,13,17,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 22, 0, 44, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function addDashedLaneStripes(
  group: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  lateralOffsets: number[],
  tStart: number,
  tEnd: number,
  stripeMat: THREE.Material,
  yOffset = 0.036,
): void {
  const len = curve.getLength();
  const dashStepM = 16;
  const count = Math.max(4, Math.floor(((tEnd - tStart) * len) / dashStepM));
  const totalInstances = count * lateralOffsets.length;
  const dashGeo = new THREE.PlaneGeometry(0.16, 6.2);
  dashGeo.rotateX(-Math.PI / 2);
  const inst = new THREE.InstancedMesh(dashGeo, stripeMat, totalInstances);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  let idx = 0;

  for (let i = 0; i < count; i++) {
    const t = THREE.MathUtils.lerp(tStart, tEnd, (i + 0.5) / count);
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const yaw = Math.atan2(-tan.x, -tan.z);
    const pitch = Math.asin(THREE.MathUtils.clamp(tan.y, -0.9, 0.9));

    for (const lat of lateralOffsets) {
      dummy.position.set(
        pt.x + right.x * lat,
        pt.y + yOffset,
        pt.z + right.z * lat,
      );
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(pitch, yaw, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  inst.count = idx;
  inst.instanceMatrix.needsUpdate = true;
  group.add(inst);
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
    highwayAsphaltMat?: THREE.Material;
    steelMat: THREE.Material;
    lampGlowMat: THREE.Material;
    screenMat: THREE.Material;
    stripeMat: THREE.Material;
  },
  skipLampIndices?: number[],
  useHighwayAsphalt = false,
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

  const asphaltRepeatY = Math.max(10, Math.round(curve.getLength() / 20));
  const asphaltGeo = buildVariableWidthRibbonFromCurve(
    curve,
    steps,
    () => -halfWidth,
    () => halfWidth,
    0.02,
    0,
    asphaltRepeatY,
  );
  const deckAsphaltMat =
    useHighwayAsphalt && mats.highwayAsphaltMat ? mats.highwayAsphaltMat : mats.asphaltMat;
  group.add(new THREE.Mesh(asphaltGeo, deckAsphaltMat));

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
    addDashedLaneStripes(group, curve, [-halfWidth * 0.52, halfWidth * 0.52], 0.02, 0.98, mats.stripeMat, 0.036);
  } else if (!useHighwayAsphalt) {
    for (const sx of [-halfWidth + 0.3, halfWidth - 0.3]) {
      const stripeCurve = makeOffsetCurve(sx, 0, 1, 32);
      group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(stripeCurve, 44, 0.08, 0.035, 0), mats.stripeMat));
    }
    addDashedLaneStripes(group, curve, [0], 0.02, 0.98, mats.stripeMat, 0.036);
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
  const jctDeckAsphaltTex = createJctDeckAsphaltTexture();
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: jctDeckAsphaltTex,
    roughnessMap: textures?.roadRoughness ?? null,
    normalMap: textures?.roadNormalTexture ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.06,
    envMapIntensity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const highwayAsphaltMat = new THREE.MeshStandardMaterial({
    map: textures?.roadAlbedo ?? jctDeckAsphaltTex,
    roughnessMap: textures?.roadRoughness ?? null,
    normalMap: textures?.roadNormalTexture ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.06,
    envMapIntensity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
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
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xd6dce3,
    roughness: 0.62,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.6 });

  const sharedMats = {
    concreteMat,
    darkConcreteMat,
    girderMat,
    parapetMat,
    asphaltMat,
    highwayAsphaltMat,
    steelMat,
    lampGlowMat,
    screenMat,
    stripeMat,
  };

  // === TIER 1 (Drivable): Main JCT Ramp Viaduct (SHARED_JCT_CURVE) ===
  // Smoothly emerges flush from mainline decel lane at t=0 (-20.2 ± 4.0), widens to ±4.6, and flares at t=0.86..1.0 to [-8.375, +7.125]
  const curve = createJctRampCurve();
  const steps = 180;
  const tier1UvRepeat = Math.max(24, Math.round(curve.getLength() / 20));

  const tier1AsphLeft = (t: number) =>
    THREE.MathUtils.lerp(-4.0, -4.6, jctSmoothstep(0.04, 0.18, t)) -
    3.775 * jctSmoothstep(0.86, 1.0, t);
  const tier1AsphRight = (t: number) =>
    THREE.MathUtils.lerp(4.0, 4.6, jctSmoothstep(0.04, 0.18, t)) +
    2.525 * jctSmoothstep(0.86, 1.0, t);
  const tier1DeckLeft = (t: number) => tier1AsphLeft(t) - 0.38;
  const tier1DeckRight = (t: number) => tier1AsphRight(t) + 0.38;

  const deckThickFn = (t: number) => THREE.MathUtils.lerp(0.08, 0.95, jctSmoothstep(0.0, 0.06, t));
  const girderThickFn = (t: number) =>
    t < 0.05 ? 0.02 : 1.35 * jctSmoothstep(0.05, 0.12, t) * (1 - jctSmoothstep(0.88, 0.96, t));

  group.add(
    new THREE.Mesh(
      buildVariableWidthRibbonFromCurve(curve, steps, tier1DeckLeft, tier1DeckRight, -0.04, deckThickFn, 40),
      concreteMat,
    ),
  );
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(curve, steps, 2.85, -0.9, girderThickFn), girderMat));
  group.add(
    new THREE.Mesh(
      buildVariableWidthRibbonFromCurve(curve, steps, tier1AsphLeft, tier1AsphRight, 0.012, 0, tier1UvRepeat),
      asphaltMat,
    ),
  );
  addDashedLaneStripes(group, curve, [0], 0.03, 0.85, stripeMat, 0.026);
  addDashedLaneStripes(group, curve, [-1.875, 1.875], 0.88, 0.99, stripeMat, 0.026);

  // Crisp left/right edge white lines on Tier 1 + tapered parapet transition at entry seam
  const up = new THREE.Vector3(0, 1, 0);
  const leftStripePts: THREE.Vector3[] = [];
  const rightStripePts: THREE.Vector3[] = [];
  const leftWallPts: THREE.Vector3[] = [];
  const rightWallPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72;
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
  const wallHeightFn = (t: number) => THREE.MathUtils.lerp(0.28, 0.96, jctSmoothstep(0.0, 0.06, t));
  const wallThickFn = (t: number) => THREE.MathUtils.lerp(0.28, 1.0, jctSmoothstep(0.0, 0.06, t));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(leftStripePts), steps, 0.09, 0.032, 0), stripeMat));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(rightStripePts), steps, 0.09, 0.032, 0), stripeMat));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(leftWallPts), steps, 0.2, wallHeightFn, wallThickFn), parapetMat));
  group.add(new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(rightWallPts), steps, 0.2, wallHeightFn, wallThickFn), parapetMat));

  // Curved acoustic noise screen along the elevated span of the drivable ramp (t = 0.18..0.72)
  const drivableScreenPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 36; i++) {
    const t = THREE.MathUtils.lerp(0.18, 0.72, i / 36);
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    drivableScreenPts.push(pt.clone().addScaledVector(right, tier1AsphLeft(t) - 0.22));
  }
  group.add(
    new THREE.Mesh(buildExtrudedRibbonFromCurve(new THREE.CatmullRomCurve3(drivableScreenPts), 64, 0.05, 2.95, 2.05), screenMat),
  );

  // Concrete Bridge Abutment Headwall, Flared Wing Retaining Walls & Steel Finger Expansion Joint at Tier 1 entry (t = 0, Z = +105)
  const entryAbutment = new THREE.Group();
  entryAbutment.position.set(-20.2, 0.015, 105.0);
  const entryHeadwall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.2, 2.4), concreteMat);
  entryHeadwall.position.set(0, -1.65, -0.6);
  entryAbutment.add(entryHeadwall);

  const entryApron = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.24, 3.8), darkConcreteMat);
  entryApron.position.set(0, -0.14, 0.4);
  entryAbutment.add(entryApron);

  for (const side of [-1, 1]) {
    const wingWall = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 6.8), concreteMat);
    wingWall.position.set(side * 4.55, -0.45, 3.1);
    wingWall.rotation.y = side * -0.14;
    wingWall.rotation.x = 0.14;
    entryAbutment.add(wingWall);

    const wingCoping = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 6.9), parapetMat);
    wingCoping.position.set(side * 4.55, 0.68, 3.1);
    wingCoping.rotation.y = side * -0.14;
    wingCoping.rotation.x = 0.14;
    entryAbutment.add(wingCoping);
  }

  const entryJoint = new THREE.Mesh(new THREE.BoxGeometry(7.95, 0.024, 0.46), jointMat);
  entryJoint.position.set(0, 0.012, -0.5);
  entryAbutment.add(entryJoint);
  group.add(entryAbutment);

  // Steel bridge expansion joints across the drivable viaduct deck
  const jointGeo = new THREE.BoxGeometry(9.0, 0.025, 0.45);
  for (const jt of [0.12, 0.24, 0.36, 0.48, 0.60, 0.72, 0.84]) {
    const pt = curve.getPointAt(jt);
    const tan = curve.getTangentAt(jt).normalize();
    const joint = new THREE.Mesh(jointGeo, jointMat);
    joint.position.set(pt.x, pt.y + 0.022, pt.z);
    joint.rotation.y = Math.atan2(-tan.x, -tan.z);
    group.add(joint);
  }

  const tier1EndPt = curve.getPointAt(1.0);
  const tier1EndTan = curve.getTangentAt(1.0).normalize();
  const tier1EndRight = new THREE.Vector3().crossVectors(tier1EndTan, up).normalize();
  const tier1EndYaw = Math.atan2(-tier1EndTan.x, -tier1EndTan.z);

  // Touchdown Abutment Collar & Expansion Seam connecting Tier 1 & Tier 4B to preBranchExt
  const touchdownAbutment = new THREE.Group();
  touchdownAbutment.position.copy(tier1EndPt);
  touchdownAbutment.rotation.y = tier1EndYaw;
  const tdBeam = new THREE.Mesh(new THREE.BoxGeometry(34.6, 2.8, 3.2), darkConcreteMat);
  tdBeam.position.set(7.85, -1.5, 0);
  touchdownAbutment.add(tdBeam);
  const tdJointDown = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.024, 0.48), jointMat);
  tdJointDown.position.set(-0.625, 0.018, 0);
  touchdownAbutment.add(tdJointDown);
  const tdJointOnc = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.024, 0.48), jointMat);
  tdJointOnc.position.set(16.325, 0.018, 0);
  touchdownAbutment.add(tdJointOnc);
  group.add(touchdownAbutment);

  addViaductChevronSigns(group, curve, 0.20, 0.62, 7, -1, 4.75);

  // Viaduct lamps spaced cleanly along the outer parapet
  const lampPoleGeo = new THREE.CylinderGeometry(0.07, 0.1, 6.2, 8);
  const lampArmGeo = new THREE.BoxGeometry(1.7, 0.1, 0.1);
  const lampBulbGeo = new THREE.BoxGeometry(0.55, 0.08, 0.24);
  for (let i = 1; i <= 14; i++) {
    const t = i / 15.2;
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

  // Mainline straddle portal bent supporting Tier 1 at crossing (Z = -108) + flank piers
  addStraddlePortalBent(group, 8.0, -108, 12.8, 41.0, 0.52, concreteMat, darkConcreteMat, girderMat);
  for (const ptT of [0.16, 0.28, 0.40, 0.56, 0.68, 0.80]) {
    const pt = curve.getPointAt(ptT);
    const tan = curve.getTangentAt(ptT).normalize();
    addHammerheadPier(group, pt.x, pt.z, pt.y, 8.4, Math.atan2(-tan.x, -tan.z), concreteMat, darkConcreteMat);
  }

  // Green JCT overhead directional portals at t = 0.42 and t = 0.90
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

  for (const portalT of [0.42, 0.90]) {
    const portalPt = curve.getPointAt(portalT);
    const portalTan = curve.getTangentAt(portalT).normalize();
    const portalYaw = Math.atan2(-portalTan.x, -portalTan.z);
    const portalGroup = new THREE.Group();
    portalGroup.position.copy(portalPt);
    portalGroup.rotation.y = portalYaw;

    const halfSpan = portalT > 0.8 ? 5.8 : 4.95;
    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.24, 6.2, 10);
    const basePlinthGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.5, 10);
    const pL = new THREE.Mesh(pillarGeo, steelMat);
    pL.position.set(-halfSpan, 3.1, 0);
    portalGroup.add(pL);
    const plinthL = new THREE.Mesh(basePlinthGeo, darkConcreteMat);
    plinthL.position.set(-halfSpan, 0.25, 0);
    portalGroup.add(plinthL);

    const pR = new THREE.Mesh(pillarGeo, steelMat);
    pR.position.set(halfSpan, 3.1, 0);
    portalGroup.add(pR);
    const plinthR = new THREE.Mesh(basePlinthGeo, darkConcreteMat);
    plinthR.position.set(halfSpan, 0.25, 0);
    portalGroup.add(plinthR);

    const upperChord = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 0.6, 0.22, 0.34), steelMat);
    upperChord.position.set(0, 6.25, 0);
    portalGroup.add(upperChord);
    const lowerChord = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 0.6, 0.22, 0.34), steelMat);
    lowerChord.position.set(0, 5.55, 0);
    portalGroup.add(lowerChord);

    const strutGeo = new THREE.BoxGeometry(0.12, 0.82, 0.14);
    for (let sx = -halfSpan + 0.6; sx <= halfSpan - 0.6; sx += 1.4) {
      const strut = new THREE.Mesh(strutGeo, steelMat);
      strut.position.set(sx, 5.9, 0);
      strut.rotation.z = sx % 2.8 === 0 ? 0.52 : -0.52;
      portalGroup.add(strut);
    }

    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.1, 0.2), [
      backMat,
      backMat,
      backMat,
      backMat,
      signMat,
      backMat,
    ]);
    signBoard.position.set(0, 5.85, 0.22);
    portalGroup.add(signBoard);

    group.add(portalGroup);
  }

  // === TIER 2: Crossing 4-Lane Divided Trunk Expressway (Y ~ 19.6m over mainline & above Tier 1!) ===
  // Spans unmistakably Left (-X) and Right (+X/-Z diagonal) away from the mainline
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-420, 6.2, -16),
    new THREE.Vector3(-250, 12.8, -32),
    new THREE.Vector3(-115, 17.8, -44),
    new THREE.Vector3(-8, 19.6, -54),
    new THREE.Vector3(56, 19.2, -72),
    new THREE.Vector3(145, 15.2, -116),
    new THREE.Vector3(255, 9.2, -182),
    new THREE.Vector3(410, 4.8, -285),
  ]);
  buildAuxiliaryViaductDeck(
    group,
    trunkCurve,
    96,
    8.2,
    true,
    [
      { t: 0.1, capWidth: 14.5 },
      { t: 0.25, capWidth: 14.5 },
      { t: 0.65, capWidth: 14.5 },
      { t: 0.82, capWidth: 14.5 },
      { t: 0.94, capWidth: 14.5 },
    ],
    sharedMats,
  );
  // Straddle bent carrying Tier 2 cleanly over mainline E1A without piers touching traffic lanes!
  addStraddlePortalBent(group, 8.0, -58.5, 19.6, 41.0, 0.28, concreteMat, darkConcreteMat, girderMat);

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
    // === TIER 3 (4-Way Cross JCT Only): Sweeping Directional Flyover extending out as the 4th diagonal direction ===
    const upperFlyoverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(240, 9.8, -172),
      new THREE.Vector3(135, 19.6, -78),
      new THREE.Vector3(8, 24.4, -14),
      new THREE.Vector3(-108, 19.2, -52),
      new THREE.Vector3(-196, 10.6, -148),
      new THREE.Vector3(-258, 4.2, -234),
      new THREE.Vector3(-316, 1.2, -314),
      new THREE.Vector3(-374, 0.2, -394),
    ]);
    buildAuxiliaryViaductDeck(
      group,
      upperFlyoverCurve,
      96,
      4.2,
      false,
      [
        { t: 0.12, capWidth: 7.4 },
        { t: 0.48, capWidth: 7.4 },
        { t: 0.68, capWidth: 7.4 },
        { t: 0.84, capWidth: 7.4 },
        { t: 0.96, capWidth: 7.4 },
      ],
      sharedMats,
    );
    addStraddlePortalBent(group, 8.0, -14, 24.4, 39.0, 0.20, concreteMat, darkConcreteMat, girderMat);
    addViaductChevronSigns(group, upperFlyoverCurve, 0.28, 0.65, 6, -1, 4.3);
  }

  // === TIER 4B: Oncoming Branch Expressway Return Ramp (aligned flush with angled preBranchExt oncoming deck!) ===
  const oncEndPt = tier1EndPt.clone().addScaledVector(tier1EndRight, 16.325);
  const oncomingApproachCurve = new THREE.CatmullRomCurve3([
    oncEndPt.clone(),
    oncEndPt.clone().addScaledVector(tier1EndTan, -48),
    oncEndPt.clone().addScaledVector(tier1EndTan, -96),
    new THREE.Vector3(226.0, 2.2, -304),
    new THREE.Vector3(234.0, 6.8, -248),
    new THREE.Vector3(255.0, 9.2, -182),
  ]);
  buildAuxiliaryViaductDeck(
    group,
    oncomingApproachCurve,
    72,
    7.75,
    false,
    [
      { t: 0.38, capWidth: 11.2 },
      { t: 0.66, capWidth: 11.2 },
      { t: 0.88, capWidth: 11.2 },
    ],
    sharedMats,
    undefined,
    true,
  );

  // === PRE-BRANCH CONTINUING 6-LANE DIVIDED EXPRESSWAY EXTENSION (collinear along +36° branch heading!) ===
  // Built in local space at tier1EndPt rotated by tier1EndYaw so it diverges cleanly without running parallel to mainline.
  const preBranchExt = new THREE.Group();
  preBranchExt.position.copy(tier1EndPt);
  preBranchExt.rotation.y = tier1EndYaw;
  const extLen = 850;
  const extMidZ = -extLen * 0.5;

  // Downbound 3-lane carriageway ([-8.375 .. +7.125])
  const extRepeatV = extLen * 0.05; // 20m per tile matching highwayWorld vCoord
  const downGeo = new THREE.PlaneGeometry(15.5, extLen);
  const downUv = downGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < downUv.count; i++) {
    downUv.setY(i, downUv.getY(i) * extRepeatV);
  }
  const downSlab = new THREE.Mesh(downGeo, highwayAsphaltMat);
  downSlab.rotation.x = -Math.PI / 2;
  downSlab.position.set(-0.625, 0.005, extMidZ);
  preBranchExt.add(downSlab);

  // Oncoming 3-lane carriageway ([+8.575 .. +24.075])
  const oncGeo = new THREE.PlaneGeometry(15.5, extLen);
  const oncUv = oncGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < oncUv.count; i++) {
    oncUv.setXY(i, 1 - oncUv.getX(i), (1 - oncUv.getY(i)) * extRepeatV);
  }
  const oncSlab = new THREE.Mesh(oncGeo, highwayAsphaltMat);
  oncSlab.rotation.x = -Math.PI / 2;
  oncSlab.position.set(16.325, 0.005, extMidZ);
  preBranchExt.add(oncSlab);

  // Under-deck concrete viaduct box structure + embankment piers
  const extDeckUnder = new THREE.Mesh(new THREE.BoxGeometry(34.2, 1.35, extLen), concreteMat);
  extDeckUnder.position.set(7.85, -0.7, extMidZ);
  preBranchExt.add(extDeckUnder);

  // Concrete central median ([+7.125 .. +8.575])
  const extMedian = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, extLen), concreteMat);
  extMedian.position.set(7.85, 0.525, extMidZ);
  preBranchExt.add(extMedian);

  // Outer guardrails
  const extRailL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, extLen), parapetMat);
  extRailL.position.set(-8.55, 0.45, extMidZ);
  preBranchExt.add(extRailL);

  const extRailR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, extLen), parapetMat);
  extRailR.position.set(24.25, 0.45, extMidZ);
  preBranchExt.add(extRailR);

  // Median dual streetlamps & piers along continuing extension
  for (let z = -45; z >= -815; z -= 65) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 18, 3.4), darkConcreteMat);
    pier.position.set(7.85, -10.2, z);
    preBranchExt.add(pier);

    const lampHolder = new THREE.Group();
    lampHolder.position.set(7.85, 0.5, z);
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
  extGantry.position.set(0, 0, -240);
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
