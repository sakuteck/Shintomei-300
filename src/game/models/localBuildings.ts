import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STORE_INTERIOR_SPECS } from '../world/localStoreLayout';

function makeMappedBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const du = u1 - u0;
  const dv = v1 - v0;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * du, v0 + uv.getY(i) * dv);
  }
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

/**
 * Gable roof with ridge along Z. All triangles strictly CCW outward-facing!
 */
function makeGableRoofPrism(
  spanX: number,
  peakH: number,
  depthZ: number,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  wallU0: number,
  wallU1: number,
  wallV0: number,
  wallV1: number,
): THREE.BufferGeometry {
  const hx = spanX * 0.5;
  const hz = depthZ * 0.5;
  const verts: number[] = [];
  const uvs: number[] = [];
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ta: [number, number],
    tb: [number, number],
    tc: [number, number],
  ) => {
    verts.push(...a, ...b, ...c);
    uvs.push(...ta, ...tb, ...tc);
  };

  // +X slope (CCW outward: +X, +Y)
  pushTri([0, peakH, -hz], [0, peakH, hz], [hx, 0, hz], [u0, v1], [u1, v1], [u1, v0]);
  pushTri([0, peakH, -hz], [hx, 0, hz], [hx, 0, -hz], [u0, v1], [u1, v0], [u0, v0]);

  // -X slope (CCW outward: -X, +Y)
  pushTri([0, peakH, hz], [0, peakH, -hz], [-hx, 0, -hz], [u0, v1], [u1, v1], [u1, v0]);
  pushTri([0, peakH, hz], [-hx, 0, -hz], [-hx, 0, hz], [u0, v1], [u1, v0], [u0, v0]);

  // +Z & -Z gable triangles (outward)
  const wuMid = (wallU0 + wallU1) * 0.5;
  pushTri([0, peakH, hz], [-hx, 0, hz], [hx, 0, hz], [wuMid, wallV1], [wallU0, wallV0], [wallU1, wallV0]);
  pushTri([0, peakH, -hz], [hx, 0, -hz], [-hx, 0, -hz], [wuMid, wallV1], [wallU1, wallV0], [wallU0, wallV0]);

  // Soffit bottom (-Y outward)
  pushTri([-hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz], [wallU0, wallV0], [wallU1, wallV1], [wallU0, wallV1]);
  pushTri([-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [wallU0, wallV0], [wallU1, wallV0], [wallU1, wallV1]);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * Mono-pitch wedge roof (low at -X, high at +X). All triangles strictly CCW outward-facing!
 */
function makeMonoRoofWedge(
  spanX: number,
  riseH: number,
  depthZ: number,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  trimU0: number,
  trimU1: number,
  trimV0: number,
  trimV1: number,
): THREE.BufferGeometry {
  const hx = spanX * 0.5;
  const hz = depthZ * 0.5;
  const verts: number[] = [];
  const uvs: number[] = [];
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ta: [number, number],
    tb: [number, number],
    tc: [number, number],
  ) => {
    verts.push(...a, ...b, ...c);
    uvs.push(...ta, ...tb, ...tc);
  };

  // Top sloped roof (-X, +Y outward)
  pushTri([-hx, 0, -hz], [-hx, 0, hz], [hx, riseH, hz], [u0, v0], [u1, v0], [u1, v1]);
  pushTri([-hx, 0, -hz], [hx, riseH, hz], [hx, riseH, -hz], [u0, v0], [u1, v1], [u0, v1]);

  // High vertical fascia wall at +hx (+X outward!)
  pushTri([hx, 0, hz], [hx, 0, -hz], [hx, riseH, -hz], [trimU0, trimV0], [trimU1, trimV0], [trimU1, trimV1]);
  pushTri([hx, 0, hz], [hx, riseH, -hz], [hx, riseH, hz], [trimU0, trimV0], [trimU1, trimV1], [trimU0, trimV1]);

  // +Z and -Z end walls
  pushTri([hx, riseH, hz], [-hx, 0, hz], [hx, 0, hz], [trimU1, trimV1], [trimU0, trimV0], [trimU1, trimV0]);
  pushTri([hx, riseH, -hz], [hx, 0, -hz], [-hx, 0, -hz], [trimU1, trimV1], [trimU1, trimV0], [trimU0, trimV0]);

  // Bottom soffit (-Y outward)
  pushTri([-hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz], [trimU0, trimV0], [trimU1, trimV1], [trimU0, trimV1]);
  pushTri([-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [trimU0, trimV0], [trimU1, trimV0], [trimU1, trimV1]);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * 4-way Japanese Hipped Roof (寄棟屋根) with ridge along Z. All faces CCW outward-facing!
 */
function makeHippedRoofPrism(
  spanX: number,
  peakH: number,
  depthZ: number,
  ridgeZ: number,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  soffitU0: number,
  soffitU1: number,
  soffitV0: number,
  soffitV1: number,
): THREE.BufferGeometry {
  const hx = spanX * 0.5;
  const hz = depthZ * 0.5;
  const hr = Math.min(hz * 0.72, ridgeZ * 0.5);
  const verts: number[] = [];
  const uvs: number[] = [];
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ta: [number, number],
    tb: [number, number],
    tc: [number, number],
  ) => {
    verts.push(...a, ...b, ...c);
    uvs.push(...ta, ...tb, ...tc);
  };

  // +X trapezoid (+X, +Y outward)
  pushTri([0, peakH, -hr], [0, peakH, hr], [hx, 0, hz], [u0, v1], [u1, v1], [u1, v0]);
  pushTri([0, peakH, -hr], [hx, 0, hz], [hx, 0, -hz], [u0, v1], [u1, v0], [u0, v0]);

  // -X trapezoid (-X, +Y outward)
  pushTri([0, peakH, hr], [0, peakH, -hr], [-hx, 0, -hz], [u0, v1], [u1, v1], [u1, v0]);
  pushTri([0, peakH, hr], [-hx, 0, -hz], [-hx, 0, hz], [u0, v1], [u1, v0], [u0, v0]);

  // +Z hip triangle (+Z, +Y outward)
  const uMid = (u0 + u1) * 0.5;
  pushTri([0, peakH, hr], [-hx, 0, hz], [hx, 0, hz], [uMid, v1], [u0, v0], [u1, v0]);
  // -Z hip triangle (-Z, +Y outward)
  pushTri([0, peakH, -hr], [hx, 0, -hz], [-hx, 0, -hz], [uMid, v1], [u1, v0], [u0, v0]);

  // Soffit bottom (-Y outward)
  pushTri([-hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz], [soffitU0, soffitV0], [soffitU1, soffitV1], [soffitU0, soffitV1]);
  pushTri([-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [soffitU0, soffitV0], [soffitU1, soffitV0], [soffitU1, soffitV1]);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * Ground-flush parking lot quad/slab with +X pointing toward street and -X toward store entrance.
 */
function makeStoreParkingSlab(
  xStoreEdge: number,
  xStreetEdge: number,
  widthZ: number,
  yTop = 0.03,
  thickness = 0.16,
): THREE.BufferGeometry {
  const hz = widthZ * 0.5;
  const cx = (xStoreEdge + xStreetEdge) * 0.5;
  const spanX = xStreetEdge - xStoreEdge;
  const g = new THREE.BoxGeometry(spanX, thickness, widthZ).toNonIndexed();
  g.translate(cx, yTop - thickness * 0.5, 0);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const norm = g.attributes.normal as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    if (ny > 0.5) {
      const tAlongWidth = (pz + hz) / widthZ;
      const tDepth = (px - xStoreEdge) / spanX;
      uv.setXY(i, 0.015 + tAlongWidth * 0.465, 0.485 - tDepth * 0.47);
    } else {
      uv.setXY(i, 0.02, 0.02);
    }
  }
  return g;
}

/**
 * Nobori (のぼり旗) roadside advertising banner pole + vertical fabric flag.
 */
function makeNoboriParts(x: number, z: number, colorVariant: 0 | 1): THREE.BufferGeometry[] {
  const u0 = colorVariant === 0 ? 0.53 : 0.78;
  const u1 = colorVariant === 0 ? 0.72 : 0.97;
  return [
    makeMappedBox(0.06, 2.75, 0.06, x, 1.375, z, 0.54, 0.58, 0.02, 0.08),
    makeMappedBox(0.05, 0.05, 0.65, x, 2.72, z + 0.3, 0.54, 0.58, 0.02, 0.08),
    makeMappedBox(0.04, 1.85, 0.62, x, 1.78, z + 0.3, u0, u1, 0.02, 0.11),
  ];
}

function finalizeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false) ?? parts[0];
  parts.forEach((p) => {
    if (p !== merged) p.dispose();
  });
  return merged;
}

export interface LocalHousePrototypes {
  modern: THREE.BufferGeometry;
  trad: THREE.BufferGeometry;
  shop: THREE.BufferGeometry;
  hipped: THREE.BufferGeometry;
  cube: THREE.BufferGeometry;
  apart: THREE.BufferGeometry;
}

export function createLocalHousePrototypes(): LocalHousePrototypes {
  // Archetype 0: Modern 2F Japanese Residence + Fixed Mono-Pitch Solar Roof + Full 3-Sided Balcony + Aligned Porch
  const modern = finalizeParts([
    makeMappedBox(8.6, 0.88, 10.0, 0, 0.08, 0, 0.02, 0.48, 0.02, 0.095), // ground-embedded concrete plinth
    makeMappedBox(8.2, 2.85, 9.5, 0, 1.9, 0, 0.52, 0.98, 0.13, 0.7), // 1F
    makeMappedBox(7.7, 2.75, 8.8, -0.25, 4.7, 0, 0.02, 0.48, 0.13, 0.7), // 2F
    // 2F Balcony slab + Front & Both Side Balustrade Return Walls
    makeMappedBox(1.55, 0.24, 5.4, 3.85, 3.3, -0.4, 0.02, 0.48, 0.02, 0.095),
    makeMappedBox(0.14, 0.96, 5.4, 4.55, 3.88, -0.4, 0.04, 0.26, 0.14, 0.34), // Front rail
    makeMappedBox(1.05, 0.96, 0.14, 4.08, 3.88, -3.03, 0.04, 0.26, 0.14, 0.34), // -Z side rail
    makeMappedBox(1.05, 0.96, 0.14, 4.08, 3.88, 2.23, 0.04, 0.26, 0.14, 0.34), // +Z side rail
    // 1F Entry Canopy + Properly Aligned Corner Pillar
    makeMappedBox(1.45, 0.18, 2.9, 4.45, 2.72, 2.1, 0.02, 0.96, 0.74, 0.98),
    makeMappedBox(0.24, 2.72, 0.32, 4.98, 1.36, 3.35, 0.78, 0.98, 0.015, 0.095),
    // Fixed Mono-Pitch Roof (outward fascia at +X!) + Soffit Rim
    (() => {
      const r = makeMonoRoofWedge(9.1, 1.45, 10.6, 0.02, 0.98, 0.73, 0.99, 0.02, 0.48, 0.02, 0.095);
      r.translate(-0.1, 6.06, 0);
      return r;
    })(),
    // CB Front Garden Block Walls + Post
    makeMappedBox(0.28, 1.15, 3.4, 5.35, 0.42, -2.85, 0.02, 0.48, 0.015, 0.098),
    makeMappedBox(0.28, 1.15, 2.6, 5.35, 0.42, 3.35, 0.02, 0.48, 0.015, 0.098),
    makeMappedBox(0.42, 1.48, 0.48, 5.35, 0.62, 1.75, 0.78, 0.98, 0.015, 0.095),
    // AC Outdoor Units
    makeMappedBox(0.42, 0.68, 0.92, 4.25, 0.75, -2.9, 0.52, 0.74, 0.015, 0.095),
    makeMappedBox(0.42, 0.68, 0.92, -3.95, 0.75, 2.4, 0.52, 0.74, 0.015, 0.095),
  ]);

  // Archetype 1: Traditional Japanese Kawara Gable 2F Residence (Fixed outward roof slopes & seamless 1F hisashi)
  const trad = finalizeParts([
    makeMappedBox(9.0, 0.88, 10.7, 0, 0.08, 0, 0.02, 0.48, 0.02, 0.095), // foundation
    makeMappedBox(8.6, 2.8, 10.2, 0, 1.88, 0, 0.52, 0.98, 0.13, 0.7), // 1F
    makeMappedBox(6.8, 2.6, 8.4, -0.3, 4.55, 0, 0.02, 0.48, 0.13, 0.7), // 2F
    // Engawa Wood Deck + Granite Step
    makeMappedBox(1.15, 0.42, 6.2, 4.65, 0.36, -0.6, 0.78, 0.98, 0.015, 0.095),
    makeMappedBox(1.35, 0.24, 2.6, 4.75, 0.12, 3.1, 0.02, 0.48, 0.02, 0.095),
    // Seamless 1F Hisashi Eave Roof tucked tightly into 2F wall (x = 2.9 .. 5.4)
    (() => {
      const h1 = makeMonoRoofWedge(2.5, 0.68, 11.1, 0.02, 0.98, 0.73, 0.99, 0.78, 0.98, 0.015, 0.095);
      h1.rotateY(Math.PI);
      h1.translate(4.18, 2.98, 0);
      return h1;
    })(),
    // Two timber eave support posts under porch corners
    makeMappedBox(0.22, 2.75, 0.22, 5.15, 1.5, 4.4, 0.78, 0.98, 0.015, 0.095),
    makeMappedBox(0.22, 2.75, 0.22, 5.15, 1.5, -4.4, 0.78, 0.98, 0.015, 0.095),
    // Fixed 2F Kawara Gable Roof (outward normals + eave soffits) + Ridge Tiles
    (() => {
      const r2 = makeGableRoofPrism(8.6, 2.2, 10.1, 0.02, 0.98, 0.73, 0.99, 0.04, 0.44, 0.55, 0.7);
      r2.translate(-0.3, 5.84, 0);
      return r2;
    })(),
    makeMappedBox(0.48, 0.34, 10.25, -0.3, 8.08, 0, 0.02, 0.98, 0.74, 0.98),
    // Kawara-topped CB Block Garden Walls
    makeMappedBox(0.32, 1.25, 3.8, 5.58, 0.46, -2.9, 0.02, 0.48, 0.015, 0.098),
    makeMappedBox(0.56, 0.22, 3.9, 5.58, 1.15, -2.9, 0.02, 0.98, 0.74, 0.98),
    makeMappedBox(0.32, 1.25, 2.8, 5.58, 0.46, 3.4, 0.02, 0.48, 0.015, 0.098),
    makeMappedBox(0.56, 0.22, 2.9, 5.58, 1.15, 3.4, 0.02, 0.98, 0.74, 0.98),
    makeMappedBox(0.42, 0.68, 0.92, -4.35, 0.75, -2.8, 0.52, 0.74, 0.015, 0.095),
  ]);

  // Archetype 2: Neighborhood Corner Shop-House (1F Storefront + Awning Brackets + 3-Sided 2F Balcony + Penthouse)
  const shop = finalizeParts([
    makeMappedBox(9.1, 0.86, 10.6, 0, 0.05, 0, 0.02, 0.48, 0.02, 0.095),
    makeMappedBox(8.7, 3.35, 10.1, 0, 2.02, 0, 0.52, 0.98, 0.13, 0.7),
    makeMappedBox(8.2, 2.9, 9.7, -0.25, 5.12, 0, 0.02, 0.48, 0.13, 0.7),
    // Angled Canvas Awning + Steel Support Brackets
    makeMappedBox(1.55, 0.2, 8.8, 4.78, 3.18, -0.2, 0.52, 0.98, 0.73, 0.98, 0, 0, -0.28),
    makeMappedBox(0.9, 0.08, 0.1, 4.55, 2.95, -4.1, 0.04, 0.12, 0.04, 0.08),
    makeMappedBox(0.9, 0.08, 0.1, 4.55, 2.95, 3.7, 0.04, 0.12, 0.04, 0.08),
    // 2F Balcony Slab + Front & Both Side Rails
    makeMappedBox(1.3, 0.22, 7.6, 4.18, 3.72, 0, 0.02, 0.48, 0.02, 0.095),
    makeMappedBox(0.14, 0.92, 7.6, 4.76, 4.26, 0, 0.04, 0.44, 0.14, 0.28),
    makeMappedBox(0.9, 0.92, 0.14, 4.32, 4.26, -3.73, 0.04, 0.44, 0.14, 0.28),
    makeMappedBox(0.9, 0.92, 0.14, 4.32, 4.26, 3.73, 0.04, 0.44, 0.14, 0.28),
    // Parapet Roof + Penthouse + Vending Machine on Plinth
    makeMappedBox(8.4, 0.45, 9.9, -0.25, 6.76, 0, 0.02, 0.48, 0.73, 0.98),
    makeMappedBox(2.4, 1.35, 2.8, -1.2, 7.6, -1.4, 0.52, 0.74, 0.015, 0.095),
    makeMappedBox(0.78, 1.92, 1.25, 4.68, 0.96, 4.2, 0.54, 0.74, 0.14, 0.65),
    makeMappedBox(0.42, 0.68, 0.92, 4.2, 4.3, -4.1, 0.52, 0.74, 0.015, 0.095),
  ]);

  // Archetype 3: Hipped-Roof 2F Japanese Suburban Residence (寄棟住宅 + カーポート + 駐車車)
  const hipped = finalizeParts([
    makeMappedBox(9.2, 0.84, 11.4, 0, 0.06, 0, 0.02, 0.48, 0.02, 0.095), // foundation
    makeMappedBox(8.8, 2.85, 7.4, -0.2, 1.88, -1.7, 0.52, 0.98, 0.13, 0.7), // 1F main volume
    makeMappedBox(8.3, 2.75, 7.1, -0.35, 4.66, -1.7, 0.02, 0.48, 0.13, 0.7), // 2F volume
    // 4-way Hipped Roof over 2F
    (() => {
      const hr = makeHippedRoofPrism(9.4, 1.95, 8.2, 3.1, 0.02, 0.48, 0.73, 0.99, 0.02, 0.48, 0.02, 0.095);
      hr.translate(-0.35, 6.02, -1.7);
      return hr;
    })(),
    // 1F Portico Entry Canopy + Pillar
    makeMappedBox(1.5, 0.2, 2.4, 4.45, 2.95, -0.3, 0.02, 0.48, 0.73, 0.98),
    makeMappedBox(0.24, 2.95, 0.24, 4.95, 1.48, 0.7, 0.78, 0.98, 0.015, 0.095),
    // Side Carport Roof (polycarbonate UV) + Steel Posts (pooled real parked vehicle placed dynamically in carport)
    makeMappedBox(5.6, 0.12, 3.3, 1.6, 2.45, 3.9, 0.52, 0.98, 0.73, 0.98),
    makeMappedBox(0.18, 2.55, 0.18, -1.0, 1.22, 5.3, 0.54, 0.62, 0.02, 0.08),
    makeMappedBox(0.18, 2.55, 0.18, 4.1, 1.22, 5.3, 0.54, 0.62, 0.02, 0.08),
    // Low stone garden wall
    makeMappedBox(0.26, 0.95, 5.2, 5.25, 0.42, -2.6, 0.02, 0.48, 0.02, 0.095),
  ]);

  // Archetype 4: Modern Cube Designer Zero-Energy House (白いガルバ×木目モダンキューブ住宅)
  const cube = finalizeParts([
    makeMappedBox(8.4, 0.84, 9.4, 0, 0.06, 0, 0.02, 0.48, 0.02, 0.095),
    makeMappedBox(7.8, 2.9, 8.8, -0.3, 1.9, 0, 0.52, 0.98, 0.13, 0.7), // 1F charcoal box
    makeMappedBox(8.4, 2.85, 9.0, 0.2, 4.75, 0, 0.02, 0.48, 0.13, 0.7), // 2F cantilevered white box
    // Deep Dark Parapet Roof Cap + Rooftop Solar Racking
    makeMappedBox(8.7, 0.36, 9.3, 0.2, 6.32, 0, 0.02, 0.48, 0.73, 0.98),
    makeMappedBox(4.8, 0.28, 6.2, -0.4, 6.62, 0, 0.04, 0.42, 0.9, 0.98),
    // Wood soffit under cantilevered 2F front + Vertical Cedar Privacy Louvers
    makeMappedBox(1.1, 0.12, 8.8, 3.85, 3.3, 0, 0.52, 0.98, 0.73, 0.98),
    makeMappedBox(0.16, 2.85, 0.22, 4.25, 1.88, 1.2, 0.78, 0.98, 0.015, 0.095),
    makeMappedBox(0.16, 2.85, 0.22, 4.25, 1.88, 1.7, 0.78, 0.98, 0.015, 0.095),
    makeMappedBox(0.16, 2.85, 0.22, 4.25, 1.88, 2.2, 0.78, 0.98, 0.015, 0.095),
    // Modern Gate Pillar + EcoCute Heat-Pump Tank
    makeMappedBox(0.45, 1.55, 1.35, 5.15, 0.72, 2.8, 0.78, 0.98, 0.015, 0.095),
    makeMappedBox(0.65, 1.75, 0.85, -3.6, 1.15, -3.6, 0.54, 0.72, 0.02, 0.09),
  ]);

  // Archetype 5: Suburban 2F Apartment Building (コーポ・軽量鉄骨2階建ハイツ, 14.4m wide along road)
  const apart = finalizeParts([
    makeMappedBox(7.8, 0.82, 14.8, -0.4, 0.05, 0, 0.02, 0.48, 0.02, 0.095), // foundation
    makeMappedBox(7.4, 2.85, 14.2, -0.4, 1.86, 0, 0.52, 0.98, 0.13, 0.7), // 1F units
    makeMappedBox(7.4, 2.8, 14.2, -0.4, 4.68, 0, 0.02, 0.48, 0.13, 0.7), // 2F units
    // Continuous 2F Access Corridor Slab + Balustrade
    makeMappedBox(1.4, 0.22, 14.2, 3.9, 3.28, 0, 0.02, 0.48, 0.02, 0.095),
    makeMappedBox(0.14, 1.0, 14.2, 4.53, 3.88, 0, 0.04, 0.46, 0.14, 0.26),
    makeMappedBox(1.25, 1.0, 0.14, 3.9, 3.88, -7.03, 0.04, 0.46, 0.14, 0.26),
    // Exterior Covered Steel Staircase at +Z end
    makeMappedBox(1.5, 3.25, 2.6, 4.0, 1.65, 5.8, 0.52, 0.98, 0.73, 0.98),
    makeMappedBox(0.22, 2.8, 0.22, 4.55, 4.6, 6.95, 0.54, 0.65, 0.02, 0.08),
    // Hipped Roof over Apartment Block
    (() => {
      const ar = makeHippedRoofPrism(9.4, 1.85, 15.6, 9.2, 0.02, 0.98, 0.73, 0.99, 0.02, 0.48, 0.02, 0.095);
      ar.translate(0.1, 6.08, 0);
      return ar;
    })(),
    // Row of 3 AC outdoor units + Mailboxes
    makeMappedBox(0.4, 0.65, 0.85, 3.45, 0.75, -4.4, 0.52, 0.74, 0.02, 0.09),
    makeMappedBox(0.4, 0.65, 0.85, 3.45, 0.75, 0.0, 0.52, 0.74, 0.02, 0.09),
    makeMappedBox(0.4, 0.65, 0.85, 3.45, 0.75, 3.4, 0.52, 0.74, 0.02, 0.09),
  ]);

  return { modern, trad, shop, hipped, cube, apart };
}

export interface LocalStorePrototype {
  exterior: THREE.BufferGeometry;
  interior: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
}

export interface LocalStorePrototypes {
  supermarket: LocalStorePrototype;
  konbini: LocalStorePrototype;
  famires: LocalStorePrototype;
  gasStation: LocalStorePrototype;
  drugstore: LocalStorePrototype;
}

function buildOpenStorefrontFrame(
  facadeX: number,
  sideHalfZ: number,
  doorHalfZ: number,
  doorHeightY: number,
  roofTopY: number,
  kneeH: number,
  extParts: THREE.BufferGeometry[],
  glassParts: THREE.BufferGeometry[],
  bannerU0 = 0.02,
  bannerU1 = 0.48,
  bannerV0 = 0.81,
  bannerV1 = 0.98,
): void {
  const fullD = sideHalfZ * 2;
  const headerH = Math.max(0.45, roofTopY - doorHeightY);
  // Top illuminated fascia header above open sliding portal & windows
  extParts.push(
    makeMappedBox(0.55, headerH, fullD, facadeX, doorHeightY + headerH * 0.5, 0, bannerU0, bannerU1, bannerV0, bannerV1),
  );

  const wingD = Math.max(0.6, sideHalfZ - doorHalfZ);
  const wingCenterZ = doorHalfZ + wingD * 0.5;
  const glassH = Math.max(0.5, doorHeightY - kneeH);
  const glassCenterY = kneeH + glassH * 0.5;

  for (const sgn of [-1, 1] as const) {
    // Knee wall below storefront glass
    if (kneeH > 0.05) {
      extParts.push(
        makeMappedBox(0.42, kneeH, wingD, facadeX, kneeH * 0.5, sgn * wingCenterZ, 0.52, 0.98, 0.52, 0.7),
      );
    }
    // Structural portal jambs + corner pilasters
    extParts.push(
      makeMappedBox(0.38, doorHeightY, 0.28, facadeX, doorHeightY * 0.5, sgn * doorHalfZ, 0.54, 0.64, 0.54, 0.68),
      makeMappedBox(0.44, roofTopY, 0.42, facadeX, roofTopY * 0.5, sgn * (sideHalfZ - 0.16), 0.54, 0.72, 0.54, 0.72),
    );
    // Retracted open automatic sliding door frame flanking the wide open doorway
    extParts.push(
      makeMappedBox(0.08, doorHeightY - 0.15, 1.35, facadeX + 0.12, (doorHeightY - 0.15) * 0.5, sgn * (doorHalfZ + 0.72), 0.54, 0.62, 0.54, 0.62),
    );
    // Transparent plate-glass storefront pane + retracted door glass leaf
    glassParts.push(
      makeMappedBox(0.05, glassH, Math.max(0.3, wingD - 0.36), facadeX, glassCenterY, sgn * wingCenterZ, 0, 1, 0, 1),
      makeMappedBox(0.04, doorHeightY - 0.3, 1.2, facadeX + 0.12, (doorHeightY - 0.3) * 0.5, sgn * (doorHalfZ + 0.72), 0, 1, 0, 1),
    );
  }
}

export function createLocalStorePrototypes(): LocalStorePrototypes {
  // Store Interior Atlas UVs (matches createStoreInteriorTextures)
  const U_TILE: [number, number, number, number] = [0.015, 0.235, 0.52, 0.98];
  const U_OAK: [number, number, number, number] = [0.265, 0.485, 0.52, 0.98];
  const U_COOLER: [number, number, number, number] = [0.515, 0.985, 0.52, 0.98];
  const U_SHELF: [number, number, number, number] = [0.015, 0.235, 0.02, 0.48];
  const U_POS: [number, number, number, number] = [0.265, 0.485, 0.02, 0.48];
  const U_CEIL: [number, number, number, number] = [0.53, 0.97, 0.365, 0.485];
  const U_SOFA: [number, number, number, number] = [0.515, 0.615, 0.175, 0.335];
  const U_TABLE: [number, number, number, number] = [0.635, 0.735, 0.175, 0.335];
  const U_PHARM: [number, number, number, number] = [0.76, 0.99, 0.175, 0.335];
  const U_WALL: [number, number, number, number] = [0.52, 0.73, 0.02, 0.15];
  const U_WOOD: [number, number, number, number] = [0.77, 0.98, 0.02, 0.15];

  // 0. Large Roadside Supermarket / Home Center (富士フードガーデン)
  const spSpec = STORE_INTERIOR_SPECS[0];
  const spExt: THREE.BufferGeometry[] = [
    makeStoreParkingSlab(0.0, 15.0, 30.0),
    // Outer warehouse rear, side shells & roof (x = -14.2 .. +0.4)
    makeMappedBox(0.45, 6.8, 28.0, -13.95, 3.4, 0, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(14.6, 6.8, 0.45, -6.9, 3.4, -13.88, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(14.6, 6.8, 0.45, -6.9, 3.4, 13.88, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(14.8, 0.45, 28.2, -6.9, 6.82, 0, 0.52, 0.98, 0.52, 0.92),
    // Entrance canopy + open vestibule flanking pillars
    makeMappedBox(3.4, 0.38, 26.8, 2.0, 4.35, 0, 0.52, 0.98, 0.88, 0.98),
    makeMappedBox(0.32, 4.2, 0.32, 3.4, 2.1, -4.3, 0.54, 0.68, 0.54, 0.7),
    makeMappedBox(0.32, 4.2, 0.32, 3.4, 2.1, 4.3, 0.54, 0.68, 0.54, 0.7),
    // Rooftop HVAC units & exterior cart shelter
    makeMappedBox(3.2, 1.65, 6.2, -6.5, 7.6, -5.0, 0.52, 0.98, 0.52, 0.85),
    makeMappedBox(3.2, 1.65, 6.2, -6.5, 7.6, 5.0, 0.52, 0.98, 0.52, 0.85),
    makeMappedBox(2.0, 2.5, 5.0, 2.0, 1.25, -10.5, 0.52, 0.98, 0.75, 0.98),
    // Tall 10.5m illuminated roadside pylon pole sign near sidewalk
    makeMappedBox(0.55, 10.5, 0.55, 13.6, 5.25, -11.5, 0.52, 0.98, 0.02, 0.1),
    makeMappedBox(1.1, 4.2, 4.8, 13.6, 8.6, -11.5, 0.52, 0.98, 0.14, 0.48),
  ];
  const spGlass: THREE.BufferGeometry[] = [];
  buildOpenStorefrontFrame(
    spSpec.facadeX,
    spSpec.sideWallHalfZ,
    spSpec.doorHalfZ,
    spSpec.doorHeightY,
    6.8,
    0.85,
    spExt,
    spGlass,
  );
  const spInt: THREE.BufferGeometry[] = [
    // Bright tiled retail hall floor (extends cleanly out to threshold x = 0.6)
    makeMappedBox(14.3, 0.06, 27.2, -6.55, 0.03, 0, ...U_TILE),
    // Clean drywall inner sides & rear header
    makeMappedBox(13.8, 6.5, 0.24, -6.7, 3.25, -13.55, ...U_WALL),
    makeMappedBox(13.8, 6.5, 0.24, -6.7, 3.25, 13.55, ...U_WALL),
    makeMappedBox(0.24, 3.2, 27.0, -13.6, 4.9, 0, ...U_WALL),
    // High retail ceiling + 6 illuminated LED light banks
    makeMappedBox(13.8, 0.16, 27.0, -6.7, spSpec.ceilingY, 0, ...U_WALL),
    makeMappedBox(12.0, 0.12, 1.8, -6.2, spSpec.ceilingY - 0.12, 0, ...U_CEIL),
    makeMappedBox(12.0, 0.12, 1.8, -6.2, spSpec.ceilingY - 0.12, -8.2, ...U_CEIL),
    makeMappedBox(12.0, 0.12, 1.8, -6.2, spSpec.ceilingY - 0.12, 8.2, ...U_CEIL),
    // Rear illuminated refrigerated fresh-food & beverage cooler bays (x = -12.6, leaving x > -11.4 clear)
    makeMappedBox(1.8, 3.1, 8.4, -12.6, 1.58, -8.8, ...U_COOLER),
    makeMappedBox(1.8, 3.1, 8.4, -12.6, 1.58, 0, ...U_COOLER),
    makeMappedBox(1.8, 3.1, 8.4, -12.6, 1.58, 8.8, ...U_COOLER),
    // Left & right stocked supermarket gondola wings (kept strictly inside |z| >= 4.9, clear center hall!)
    makeMappedBox(5.6, 2.25, 1.15, -6.6, 1.16, -6.0, ...U_SHELF),
    makeMappedBox(5.6, 2.25, 1.15, -6.6, 1.16, -9.0, ...U_SHELF),
    makeMappedBox(5.6, 2.25, 1.15, -6.6, 1.16, -11.9, ...U_SHELF),
    makeMappedBox(5.6, 2.25, 1.15, -6.6, 1.16, 6.0, ...U_SHELF),
    makeMappedBox(5.6, 2.25, 1.15, -6.6, 1.16, 9.0, ...U_SHELF),
    makeMappedBox(5.6, 2.25, 1.15, -6.6, 1.16, 11.9, ...U_SHELF),
    // Front checkout POS counters flanking central hall
    makeMappedBox(1.5, 1.12, 2.8, -1.9, 0.59, -6.4, ...U_POS),
    makeMappedBox(1.5, 1.12, 2.8, -1.9, 0.59, -10.5, ...U_POS),
    makeMappedBox(1.5, 1.12, 2.8, -1.9, 0.59, 6.4, ...U_POS),
    makeMappedBox(1.5, 1.12, 2.8, -1.9, 0.59, 10.5, ...U_POS),
  ];

  // 1. 24H Japanese Convenience Store (24H 富士マート)
  const kbSpec = STORE_INTERIOR_SPECS[1];
  const kbExt: THREE.BufferGeometry[] = [
    makeStoreParkingSlab(5.2, 15.0, 18.4),
    makeMappedBox(0.4, 4.4, 16.4, -4.4, 2.2, 0, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(9.6, 4.4, 0.4, 0.4, 2.2, -8.1, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(9.6, 4.4, 0.4, 0.4, 2.2, 8.1, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(9.8, 0.35, 16.6, 0.4, 4.45, 0, 0.52, 0.98, 0.72, 0.98),
    makeMappedBox(1.8, 0.35, 15.6, 6.1, 3.65, 0, 0.52, 0.98, 0.85, 0.98),
    makeMappedBox(1.8, 1.1, 1.8, 0.2, 5.15, -2.5, 0.54, 0.85, 0.65, 0.85),
    makeMappedBox(0.42, 7.6, 0.42, 13.8, 3.8, 7.2, 0.52, 0.98, 0.12, 0.24),
    makeMappedBox(0.85, 2.6, 3.2, 13.8, 6.4, 7.2, 0.52, 0.98, 0.15, 0.48),
    ...makeNoboriParts(14.3, -6.2, 0),
    ...makeNoboriParts(14.3, -3.4, 1),
    ...makeNoboriParts(14.3, 3.4, 0),
  ];
  const kbGlass: THREE.BufferGeometry[] = [];
  buildOpenStorefrontFrame(
    kbSpec.facadeX,
    kbSpec.sideWallHalfZ,
    kbSpec.doorHalfZ,
    kbSpec.doorHeightY,
    4.5,
    0.72,
    kbExt,
    kbGlass,
  );
  const kbInt: THREE.BufferGeometry[] = [
    makeMappedBox(9.5, 0.06, 15.8, 0.5, 0.03, 0, ...U_TILE),
    makeMappedBox(9.2, 4.2, 0.2, 0.5, 2.1, -7.82, ...U_WALL),
    makeMappedBox(9.2, 4.2, 0.2, 0.5, 2.1, 7.82, ...U_WALL),
    makeMappedBox(0.2, 1.6, 15.6, -4.15, 3.5, 0, ...U_WALL),
    makeMappedBox(9.2, 0.14, 15.6, 0.5, kbSpec.ceilingY, 0, ...U_WALL),
    makeMappedBox(7.2, 0.1, 1.6, 0.8, kbSpec.ceilingY - 0.1, 0, ...U_CEIL),
    makeMappedBox(7.2, 0.1, 1.4, 0.8, kbSpec.ceilingY - 0.1, -5.2, ...U_CEIL),
    makeMappedBox(7.2, 0.1, 1.4, 0.8, kbSpec.ceilingY - 0.1, 5.2, ...U_CEIL),
    // Brightly lit wall-to-wall drink coolers at back wall (x = -3.65)
    makeMappedBox(1.1, 2.75, 7.4, -3.6, 1.42, -3.85, ...U_COOLER),
    makeMappedBox(1.1, 2.75, 7.4, -3.6, 1.42, 3.85, ...U_COOLER),
    // Left checkout counter + POS + hot-snack case (z = -5.5, |z| >= 3.8)
    makeMappedBox(4.8, 1.15, 1.6, 0.8, 0.61, -5.4, ...U_POS),
    makeMappedBox(2.2, 1.95, 1.1, -0.5, 1.0, -7.0, ...U_WOOD),
    // Right snack & bento gondolas (z = +4.4, +6.6)
    makeMappedBox(4.6, 1.75, 0.95, 1.0, 0.91, 4.4, ...U_SHELF),
    makeMappedBox(4.6, 1.95, 0.95, 1.0, 1.01, 6.4, ...U_SHELF),
  ];

  // 2. Roadside Family Restaurant (ファミレス 駿河亭)
  const fmSpec = STORE_INTERIOR_SPECS[2];
  const fmExt: THREE.BufferGeometry[] = [
    makeStoreParkingSlab(4.2, 15.0, 21.0),
    makeMappedBox(0.42, 3.8, 17.6, -6.4, 1.9, 0, 0.52, 0.98, 0.52, 0.72),
    makeMappedBox(10.8, 3.8, 0.42, -1.0, 1.9, -8.7, 0.52, 0.98, 0.52, 0.72),
    makeMappedBox(10.8, 3.8, 0.42, -1.0, 1.9, 8.7, 0.52, 0.98, 0.52, 0.72),
    (() => {
      const roof = makeHippedRoofPrism(12.2, 2.8, 19.2, 8.2, 0.52, 0.98, 0.73, 0.99, 0.52, 0.98, 0.52, 0.7);
      roof.translate(-1.1, 4.4, 0);
      return roof;
    })(),
    // Open entrance portico canopy + twin brick columns (clear drive-in opening in between!)
    makeMappedBox(2.4, 0.42, 6.8, 5.4, 3.62, 0, 0.52, 0.98, 0.85, 0.98),
    makeMappedBox(0.45, 3.6, 0.45, 6.2, 1.8, -3.15, 0.52, 0.98, 0.52, 0.72),
    makeMappedBox(0.45, 3.6, 0.45, 6.2, 1.8, 3.15, 0.52, 0.98, 0.52, 0.72),
    (() => {
      const pRoof = makeGableRoofPrism(2.9, 1.15, 7.2, 0.52, 0.98, 0.73, 0.99, 0.52, 0.98, 0.52, 0.7);
      pRoof.rotateY(Math.PI * 0.5);
      pRoof.translate(5.4, 3.8, 0);
      return pRoof;
    })(),
    makeMappedBox(0.5, 8.8, 0.5, 13.7, 4.4, -8.5, 0.52, 0.98, 0.02, 0.1),
    makeMappedBox(0.95, 3.2, 3.8, 13.7, 7.2, -8.5, 0.52, 0.98, 0.12, 0.48),
  ];
  const fmGlass: THREE.BufferGeometry[] = [];
  buildOpenStorefrontFrame(
    fmSpec.facadeX,
    fmSpec.sideWallHalfZ,
    fmSpec.doorHalfZ,
    fmSpec.doorHeightY,
    4.45,
    0.82,
    fmExt,
    fmGlass,
  );
  const fmInt: THREE.BufferGeometry[] = [
    // Warm oak plank dining floor
    makeMappedBox(10.6, 0.06, 17.0, -1.0, 0.03, 0, ...U_OAK),
    makeMappedBox(10.2, 4.3, 0.22, -1.0, 2.15, -8.4, ...U_WALL),
    makeMappedBox(10.2, 4.3, 0.22, -1.0, 2.15, 8.4, ...U_WALL),
    makeMappedBox(10.2, 0.9, 0.26, -1.0, 0.48, -8.35, ...U_WOOD),
    makeMappedBox(10.2, 0.9, 0.26, -1.0, 0.48, 8.35, ...U_WOOD),
    makeMappedBox(10.2, 0.14, 16.8, -1.0, fmSpec.ceilingY, 0, ...U_WALL),
    makeMappedBox(8.2, 0.1, 1.8, -1.0, fmSpec.ceilingY - 0.1, 0, ...U_CEIL),
    makeMappedBox(8.2, 0.1, 1.4, -1.0, fmSpec.ceilingY - 0.1, -5.6, ...U_CEIL),
    makeMappedBox(8.2, 0.1, 1.4, -1.0, fmSpec.ceilingY - 0.1, 5.6, ...U_CEIL),
    // Back drink bar + open kitchen pass counter (x = -5.4)
    makeMappedBox(1.5, 2.5, 8.0, -5.4, 1.28, -4.1, ...U_COOLER),
    makeMappedBox(1.5, 1.15, 8.0, -5.4, 0.6, 4.1, ...U_POS),
    // Classic red vinyl booth sofas & oak tables along both dining wings (|z| >= 3.85)
    ...[-1, 1].flatMap((sgn) => [
      makeMappedBox(1.6, 1.05, 3.6, -2.5, 0.56, sgn * 5.8, ...U_SOFA),
      makeMappedBox(1.1, 0.78, 3.2, -0.5, 0.42, sgn * 5.8, ...U_TABLE),
      makeMappedBox(1.6, 1.05, 3.6, 1.5, 0.56, sgn * 5.8, ...U_SOFA),
    ]),
  ];

  // 3. Roadside Self-Serve Gas Station (FUJI OIL セルフ24H)
  const gsSpec = STORE_INTERIOR_SPECS[3];
  const gsExt: THREE.BufferGeometry[] = [
    makeStoreParkingSlab(-1.5, 15.0, 22.0),
    // Rear service shop / office walls (open 6.4m portal at x = -1.6)
    makeMappedBox(0.4, 4.8, 18.0, -10.7, 2.4, 0, 0.52, 0.98, 0.7, 0.98),
    makeMappedBox(9.2, 4.8, 0.4, -6.2, 2.4, -8.9, 0.52, 0.98, 0.7, 0.98),
    makeMappedBox(9.2, 4.8, 0.4, -6.2, 2.4, 8.9, 0.52, 0.98, 0.7, 0.98),
    makeMappedBox(9.4, 0.36, 18.2, -6.2, 4.9, 0, 0.52, 0.98, 0.72, 0.98),
    // Tall cantilevered fuel canopy over forecourt (y = 5.4..6.5)
    makeMappedBox(9.6, 1.15, 16.8, 7.8, 5.95, 0, 0.01, 0.49, 0.8, 0.99),
    makeMappedBox(9.2, 0.2, 16.4, 7.8, 5.32, 0, 0.54, 0.96, 0.62, 0.92),
    // Twin canopy structural pillars aligned with outer fuel islands
    makeMappedBox(0.55, 5.4, 0.75, 7.8, 2.7, -4.85, 0.54, 0.72, 0.62, 0.78),
    makeMappedBox(0.55, 5.4, 0.75, 7.8, 2.7, 4.85, 0.54, 0.72, 0.62, 0.78),
    // 3 Fuel Pump Islands aligned cleanly with colliders (z = -4.85, 0.0, +4.85)
    makeMappedBox(1.2, 0.24, 2.0, 7.8, 0.14, -4.85, 0.52, 0.74, 0.52, 0.6),
    makeMappedBox(0.85, 1.85, 1.25, 7.8, 1.18, -4.85, 0.52, 0.74, 0.52, 0.62),
    makeMappedBox(1.2, 0.24, 2.0, 7.8, 0.14, 0.0, 0.52, 0.74, 0.52, 0.6),
    makeMappedBox(0.85, 1.85, 1.25, 7.8, 1.18, 0.0, 0.76, 0.98, 0.52, 0.62),
    makeMappedBox(1.2, 0.24, 2.0, 7.8, 0.14, 4.85, 0.52, 0.74, 0.52, 0.6),
    makeMappedBox(0.85, 1.85, 1.25, 7.8, 1.18, 4.85, 0.52, 0.74, 0.52, 0.62),
    // Tall Fuel Price LED Totem Signboard
    makeMappedBox(0.75, 8.2, 2.6, 13.7, 4.1, 9.2, 0.51, 0.99, 0.02, 0.49),
  ];
  const gsGlass: THREE.BufferGeometry[] = [];
  buildOpenStorefrontFrame(
    gsSpec.facadeX,
    gsSpec.sideWallHalfZ,
    gsSpec.doorHalfZ,
    gsSpec.doorHeightY,
    4.8,
    0.75,
    gsExt,
    gsGlass,
  );
  const gsInt: THREE.BufferGeometry[] = [
    makeMappedBox(9.2, 0.06, 17.2, -6.1, 0.03, 0, ...U_TILE),
    makeMappedBox(8.8, 4.5, 0.22, -6.1, 2.25, -8.55, ...U_WALL),
    makeMappedBox(8.8, 4.5, 0.22, -6.1, 2.25, 8.55, ...U_WALL),
    makeMappedBox(8.8, 0.14, 17.0, -6.1, gsSpec.ceilingY, 0, ...U_WALL),
    makeMappedBox(7.2, 0.1, 2.0, -6.0, gsSpec.ceilingY - 0.1, 0, ...U_CEIL),
    makeMappedBox(7.2, 0.1, 1.4, -6.0, gsSpec.ceilingY - 0.1, -5.6, ...U_CEIL),
    makeMappedBox(7.2, 0.1, 1.4, -6.0, gsSpec.ceilingY - 0.1, 5.6, ...U_CEIL),
    // Rear lit drink cooler & parts shelf wall inside service building
    makeMappedBox(1.1, 2.8, 7.8, -9.9, 1.44, -3.9, ...U_COOLER),
    makeMappedBox(1.1, 2.5, 7.8, -9.9, 1.29, 3.9, ...U_SHELF),
    // Left service tool workbench & tire display, Right customer self-pay lounge counter
    makeMappedBox(5.2, 1.3, 2.1, -5.6, 0.68, -6.0, ...U_SHELF),
    makeMappedBox(5.2, 1.15, 2.1, -5.6, 0.6, 5.8, ...U_POS),
  ];

  // 4. Roadside Drugstore / Retail Hall (クスリの富士ドラッグ)
  const drSpec = STORE_INTERIOR_SPECS[4];
  const drExt: THREE.BufferGeometry[] = [
    makeStoreParkingSlab(3.2, 15.0, 25.0),
    makeMappedBox(0.42, 5.6, 23.2, -9.05, 2.8, 0, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(12.2, 5.6, 0.42, -2.9, 2.8, -11.55, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(12.2, 5.6, 0.42, -2.9, 2.8, 11.55, 0.52, 0.98, 0.52, 0.98),
    makeMappedBox(12.4, 0.4, 23.4, -2.9, 5.65, 0, 0.52, 0.98, 0.72, 0.98),
    // Open canopy overhang + pillars
    makeMappedBox(2.4, 0.35, 21.8, 4.3, 4.05, 0, 0.52, 0.98, 0.88, 0.98),
    makeMappedBox(0.32, 3.9, 0.32, 5.2, 1.95, -3.7, 0.54, 0.68, 0.54, 0.7),
    makeMappedBox(0.32, 3.9, 0.32, 5.2, 1.95, 3.7, 0.54, 0.68, 0.54, 0.7),
    // Tall roadside Drugstore sign & Promotional Nobori banners
    makeMappedBox(0.48, 9.0, 0.48, 13.7, 4.5, -10.2, 0.52, 0.98, 0.15, 0.25),
    makeMappedBox(0.95, 3.4, 4.2, 13.7, 7.4, -10.2, 0.52, 0.98, 0.15, 0.48),
    ...makeNoboriParts(14.3, -4.8, 0),
    ...makeNoboriParts(14.3, -2.2, 1),
    ...makeNoboriParts(14.3, 4.5, 0),
    ...makeNoboriParts(14.3, 7.2, 1),
  ];
  const drGlass: THREE.BufferGeometry[] = [];
  buildOpenStorefrontFrame(
    drSpec.facadeX,
    drSpec.sideWallHalfZ,
    drSpec.doorHalfZ,
    drSpec.doorHeightY,
    5.65,
    0.8,
    drExt,
    drGlass,
  );
  const drInt: THREE.BufferGeometry[] = [
    makeMappedBox(12.1, 0.06, 22.4, -2.75, 0.03, 0, ...U_TILE),
    makeMappedBox(11.8, 5.4, 0.22, -2.8, 2.7, -11.2, ...U_WALL),
    makeMappedBox(11.8, 5.4, 0.22, -2.8, 2.7, 11.2, ...U_WALL),
    makeMappedBox(0.22, 2.6, 22.2, -8.85, 4.1, 0, ...U_WALL),
    makeMappedBox(11.8, 0.14, 22.2, -2.8, drSpec.ceilingY, 0, ...U_WALL),
    makeMappedBox(9.8, 0.1, 1.8, -2.8, drSpec.ceilingY - 0.1, 0, ...U_CEIL),
    makeMappedBox(9.8, 0.1, 1.5, -2.8, drSpec.ceilingY - 0.1, -7.2, ...U_CEIL),
    makeMappedBox(9.8, 0.1, 1.5, -2.8, drSpec.ceilingY - 0.1, 7.2, ...U_CEIL),
    // Illuminated Pharmacy "処方せん" back wall & beverage cooler wing
    makeMappedBox(1.5, 1.15, 9.6, -7.95, 0.6, -5.2, ...U_POS),
    makeMappedBox(0.8, 1.35, 9.6, -8.35, 2.4, -5.2, ...U_PHARM),
    makeMappedBox(1.5, 2.85, 9.6, -7.95, 1.46, 5.2, ...U_COOLER),
    // Left & right stocked medicine / cosmetics / daily goods gondolas + POS counter (|z| >= 4.4)
    makeMappedBox(4.8, 2.05, 1.1, -3.5, 1.06, -5.4, ...U_SHELF),
    makeMappedBox(4.8, 2.05, 1.1, -3.5, 1.06, -8.4, ...U_SHELF),
    makeMappedBox(4.8, 2.05, 1.1, -3.5, 1.06, 5.4, ...U_SHELF),
    makeMappedBox(4.8, 2.05, 1.1, -3.5, 1.06, 8.4, ...U_SHELF),
    makeMappedBox(1.5, 1.12, 3.2, 0.7, 0.59, -6.8, ...U_POS),
    makeMappedBox(1.5, 1.12, 3.2, 0.7, 0.59, 6.8, ...U_POS),
  ];

  return {
    supermarket: { exterior: finalizeParts(spExt), interior: finalizeParts(spInt), glass: finalizeParts(spGlass) },
    konbini: { exterior: finalizeParts(kbExt), interior: finalizeParts(kbInt), glass: finalizeParts(kbGlass) },
    famires: { exterior: finalizeParts(fmExt), interior: finalizeParts(fmInt), glass: finalizeParts(fmGlass) },
    gasStation: { exterior: finalizeParts(gsExt), interior: finalizeParts(gsInt), glass: finalizeParts(gsGlass) },
    drugstore: { exterior: finalizeParts(drExt), interior: finalizeParts(drInt), glass: finalizeParts(drGlass) },
  };
}
