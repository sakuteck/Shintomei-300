import * as THREE from 'three';
import { configureTexture } from './types';

export function createTeaFieldTerrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#29442a';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? 'rgba(67, 118, 53, 0.55)' : 'rgba(31, 56, 33, 0.45)';
    ctx.fillRect(0, y, size, 12);
  }

  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = 55 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${Math.floor(g * 0.58)}, ${g}, ${Math.floor(g * 0.52)}, 0.45)`;
    ctx.fillRect(x, y, 4, 4);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createSoundBarrierTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b95a1';
  ctx.fillRect(0, 110, 256, 146);

  ctx.fillStyle = 'rgba(135, 178, 204, 0.48)';
  ctx.fillRect(0, 0, 256, 110);

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 12, 256);
  ctx.fillRect(128, 0, 12, 256);
  ctx.fillRect(0, 106, 256, 8);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createCarbonTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15181d';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = (x + y) % 16 === 0 ? '#272c35' : '#1b1f26';
      ctx.fillRect(x, y, 6, 4);
      ctx.fillStyle = '#20252d';
      ctx.fillRect(x + 2, y + 4, 4, 4);
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createCarbonNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tx = (x % 8) / 8;
      const ty = (y % 8) / 8;
      const checker = ((x >> 3) + (y >> 3)) & 1;
      const nx = checker ? Math.sin(tx * Math.PI * 2) * 0.35 : 0.08;
      const ny = checker ? 0.08 : Math.sin(ty * Math.PI * 2) * 0.35;
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, false, true);
}

export function createUrbanMansionTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Clean Japanese pre-cast concrete / porcelain tile manshon base
  ctx.fillStyle = '#d4d3ce';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal ceramic tile courses & floor expansion joints
  ctx.fillStyle = 'rgba(30, 41, 59, 0.08)';
  for (let y = 0; y < h; y += 16) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = 'rgba(30, 41, 59, 0.16)';
  for (let y = 0; y < h; y += 64) {
    ctx.fillRect(0, y, w, 3);
  }

  const floors = 8;
  const bays = 6;
  const rowH = h / floors;
  const colW = w / bays;
  for (let f = 0; f < floors; f++) {
    const y0 = f * rowH;
    // Continuous horizontal balcony slab soffit
    ctx.fillStyle = '#b6b8be';
    ctx.fillRect(0, y0 + rowH - 22, w, 20);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, y0 + rowH - 23, w, 2);

    for (let b = 0; b < bays; b++) {
      const x0 = b * colW;
      // Grouped apartment occupancy rather than random confetti
      const unitGroup = Math.floor(b / 2) + f * 3;
      const isWarmRoom = (unitGroup % 7 === 1 || unitGroup % 11 === 4) && f > 0;
      // Dark bronze/charcoal window frame
      ctx.fillStyle = '#334155';
      ctx.fillRect(x0 + 8, y0 + 8, colW - 16, rowH - 30);

      // Subtle reflective glass or soft interior warm glow
      const g = ctx.createLinearGradient(x0 + 11, y0 + 11, x0 + colW - 11, y0 + rowH - 24);
      if (isWarmRoom) {
        g.addColorStop(0, '#e2d8bd');
        g.addColorStop(1, '#8c7a5b');
      } else {
        g.addColorStop(0, '#475569');
        g.addColorStop(0.5, '#273447');
        g.addColorStop(1, '#141c29');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x0 + 11, y0 + 11, colW - 22, rowH - 35);

      // Center aluminum sash mullion
      ctx.fillStyle = '#475569';
      ctx.fillRect(x0 + colW * 0.5 - 1.5, y0 + 11, 3, rowH - 35);

      // Frosted balcony glass balustrade & handrail
      ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.fillRect(x0 + 5, y0 + rowH - 20, colW - 10, 14);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x0 + 5, y0 + rowH - 21, colW - 10, 2);
      ctx.fillRect(x0 + colW - 4, y0 + 4, 4, rowH - 24);
    }
  }
  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createUrbanTowerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, h);

  const floors = 12;
  const bays = 8;
  const rowH = h / floors;
  const colW = w / bays;
  for (let f = 0; f < floors; f++) {
    const y0 = f * rowH;
    // Anodized structural spandrel beam between floors
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, y0, w, 10);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, y0 + 1, w, 2);

    // Cohesive floor-by-floor office lighting rather than jarring color noise
    const floorLitMode = (f * 5 + 2) % 9;
    const isMechanicalFloor = f === 5 || f === 11;
    for (let b = 0; b < bays; b++) {
      const x0 = b * colW;
      if (isMechanicalFloor) {
        ctx.fillStyle = '#253142';
        ctx.fillRect(x0 + 3, y0 + 11, colW - 6, rowH - 13);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
        for (let ly = y0 + 15; ly < y0 + rowH - 4; ly += 5) {
          ctx.fillRect(x0 + 5, ly, colW - 10, 2);
        }
        continue;
      }

      const bayLit =
        (floorLitMode === 0 && b < 6) ||
        (floorLitMode === 3 && b >= 2) ||
        (floorLitMode === 6 && b >= 1 && b <= 6);
      const grad = ctx.createLinearGradient(x0, y0 + 10, x0, y0 + rowH);
      if (bayLit) {
        grad.addColorStop(0, '#c8d6e5');
        grad.addColorStop(0.55, '#8fa6bd');
        grad.addColorStop(1, '#3b526b');
      } else {
        grad.addColorStop(0, '#3e536b');
        grad.addColorStop(0.55, '#223246');
        grad.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x0 + 3, y0 + 11, colW - 6, rowH - 13);

      // Subtle low-E sky reflection highlight streak across curtain wall
      ctx.fillStyle = 'rgba(226, 232, 240, 0.08)';
      ctx.fillRect(x0 + 4, y0 + 11, (colW - 8) * 0.45, rowH - 13);
    }
  }
  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createUrbanFactoryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Matte galvalume corrugated warehouse cladding
  ctx.fillStyle = '#c8cfd8';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? 'rgba(30,41,59,0.08)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, 0, 5, h);
  }

  // Subdued slate-navy industrial fascia band
  ctx.fillStyle = '#293e59';
  ctx.fillRect(0, 22, w, 16);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 38, w, 3);

  // Cohesive translucent clerestory ribbon glazing
  ctx.fillStyle = '#334155';
  ctx.fillRect(20, 62, w - 40, 28);
  ctx.fillStyle = '#6b8aa6';
  for (let x = 24; x < w - 32; x += 48) {
    ctx.fillRect(x, 66, 40, 20);
  }

  // Sectional logistics loading bay roller doors
  for (let x = 28; x < w - 40; x += 96) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(x - 3, 124, 74, 130);
    ctx.fillStyle = '#8b97a6';
    ctx.fillRect(x, 128, 68, 126);
    ctx.fillStyle = '#526072';
    for (let y = 138; y < 248; y += 12) {
      ctx.fillRect(x + 2, y, 64, 3);
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

function drawFoundationAndMetalBand(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const y0 = 456;
  const bh = h - y0;
  // Left half: brushed concrete foundation + Japanese CB block garden wall
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, y0, w * 0.5, bh);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, y0, w * 0.5, 6);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.36)';
  ctx.lineWidth = 2;
  for (let y = y0 + 14; y < h; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w * 0.5, y);
    ctx.stroke();
  }
  for (let row = 0; row < 4; row++) {
    const ry = y0 + row * 14;
    const xOff = row % 2 === 0 ? 0 : 16;
    for (let x = xOff; x < w * 0.5; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, ry);
      ctx.lineTo(x, ry + 14);
      ctx.stroke();
    }
  }

  // Right half: AC outdoor unit / porch timber / aluminum trim
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(w * 0.5, y0, w * 0.5, bh);
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(w * 0.64, y0 + bh * 0.5, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let y = y0 + 8; y < h - 6; y += 6) {
    ctx.beginPath();
    ctx.moveTo(w * 0.56, y);
    ctx.lineTo(w * 0.72, y);
    ctx.stroke();
  }
  // Cedar porch beam & trim patch on far right
  ctx.fillStyle = '#7c4a2d';
  ctx.fillRect(w * 0.76, y0, w * 0.24, bh);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = w * 0.78; x < w; x += 8) {
    ctx.fillRect(x, y0, 2, bh);
  }
}

function drawDetailedWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ww: number,
  wh: number,
  frameCol: string,
  litWarm: boolean,
  hasMullion = true,
): void {
  // Subtle recessed drop shadow + exterior sill
  ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.fillRect(x - 2, y - 2, ww + 4, wh + 6);
  ctx.fillStyle = frameCol;
  ctx.fillRect(x, y, ww, wh);

  // Glass interior gradient (warm interior light or cool sky glass reflection)
  const gGrad = ctx.createLinearGradient(x, y, x + ww, y + wh);
  if (litWarm) {
    gGrad.addColorStop(0, '#fef3c7');
    gGrad.addColorStop(0.55, '#f59e0b');
    gGrad.addColorStop(1, '#78350f');
  } else {
    gGrad.addColorStop(0, '#64748b');
    gGrad.addColorStop(0.45, '#334155');
    gGrad.addColorStop(1, '#0f172a');
  }
  ctx.fillStyle = gGrad;
  ctx.fillRect(x + 4, y + 4, ww - 8, wh - 8);

  // Inner curtain / blind silhouette on upper half
  ctx.fillStyle = litWarm ? 'rgba(255,255,255,0.22)' : 'rgba(203,213,225,0.25)';
  ctx.fillRect(x + 4, y + 4, ww * 0.26, wh - 8);
  ctx.fillRect(x + ww - 4 - ww * 0.22, y + 4, ww * 0.22, wh - 8);

  // Diagonal sky reflection highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 6);
  ctx.lineTo(x + ww * 0.42, y + 6);
  ctx.lineTo(x + 6, y + wh * 0.6);
  ctx.closePath();
  ctx.fill();

  if (hasMullion) {
    ctx.fillStyle = frameCol;
    ctx.fillRect(x + ww * 0.5 - 2, y + 2, 4, wh - 4);
  }
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x - 3, y + wh - 1, ww + 6, 4);
}

export function createLocalHouseModernTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Roof Band (y = 0..144 => UV v = 0.72..1.0): Standing-seam galvalume & solar PV grid
  ctx.fillStyle = '#242b35';
  ctx.fillRect(0, 0, w, 144);
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x, 0, 3, 144);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 3, 0, 2, 144);
  }
  // Solar panel array on central roof zone
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(108, 16, 296, 108);
  ctx.fillStyle = '#0c1c3a';
  ctx.fillRect(114, 22, 284, 96);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 2;
  for (let x = 114; x <= 398; x += 47) {
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x, 118);
    ctx.stroke();
  }
  for (let y = 22; y <= 118; y += 32) {
    ctx.beginPath();
    ctx.moveTo(114, y);
    ctx.lineTo(398, y);
    ctx.stroke();
  }

  // 2. Facade Band (y = 144..456 => UV v = 0.11..0.72)
  // Left (2F): Warm ivory textured stucco + charcoal Kmew accent bay
  ctx.fillStyle = '#edeae4';
  ctx.fillRect(0, 144, 256, 312);
  ctx.fillStyle = '#2d343e';
  ctx.fillRect(148, 144, 108, 312);
  // Micro ceramic siding joint lines
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  for (let y = 152; y < 456; y += 16) {
    ctx.fillRect(0, y, 256, 1);
  }
  drawDetailedWindow(ctx, 22, 186, 104, 116, '#1e293b', true);
  drawDetailedWindow(ctx, 168, 192, 68, 92, '#0f172a', false);
  // Balcony louver & rain shutter trim
  ctx.fillStyle = '#64748b';
  ctx.fillRect(18, 336, 112, 86);
  ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.fillRect(22, 344, 104, 70);

  // Right (1F): Sleek charcoal/ivory + cedar wood porch + modern insulated entrance door
  ctx.fillStyle = '#e7e5df';
  ctx.fillRect(256, 144, 256, 312);
  ctx.fillStyle = '#8b5a3c';
  ctx.fillRect(390, 144, 122, 312);
  ctx.fillStyle = 'rgba(69, 26, 3, 0.25)';
  for (let x = 394; x < 512; x += 10) {
    ctx.fillRect(x, 144, 2, 312);
  }
  drawDetailedWindow(ctx, 276, 186, 94, 134, '#1e293b', true);
  // Modern front door with frosted glass slot & warm porch light
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(422, 238, 62, 198);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(436, 254, 10, 152);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(472, 326, 5, 26);

  drawFoundationAndMetalBand(ctx, w, h);
  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createLocalHouseTradTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Roof Band (y = 0..144): Deep Japanese Ibushi Kawara ceramic roof tiles
  ctx.fillStyle = '#252c37';
  ctx.fillRect(0, 0, w, 144);
  for (let y = 0; y < 144; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#1e242d' : '#2d3644';
    ctx.fillRect(0, y, w, 14);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
    ctx.fillRect(0, y + 13, w, 2);
  }
  for (let x = 0; x < w; x += 18) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.fillRect(x, 0, 3, 144);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.2)';
    ctx.fillRect(x + 3, 0, 2, 144);
  }
  // White mortar round tile eave caps (nokigawara) along bottom row
  for (let x = 6; x < w; x += 18) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(x + 4, 134, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Facade Band (y = 144..456)
  // Left (2F): Warm cream shikkui lime plaster + dark hinoki timber columns + shoji windows
  ctx.fillStyle = '#efe8d8';
  ctx.fillRect(0, 144, 256, 312);
  ctx.fillStyle = '#4a3222';
  for (const px of [0, 122, 244]) {
    ctx.fillRect(px, 144, 12, 312);
  }
  ctx.fillRect(0, 144, 256, 12);
  ctx.fillRect(0, 442, 256, 14);
  drawDetailedWindow(ctx, 26, 206, 82, 118, '#3f2e21', true);
  drawDetailedWindow(ctx, 148, 206, 82, 118, '#3f2e21', false);
  // Shoji lattice grid
  ctx.strokeStyle = 'rgba(63, 46, 33, 0.65)';
  ctx.lineWidth = 2;
  for (let gx = 44; gx <= 90; gx += 18) {
    ctx.beginPath();
    ctx.moveTo(gx, 210);
    ctx.lineTo(gx, 320);
    ctx.stroke();
  }

  // Right (1F): Cream shikkui upper + dark yakisugi cedar vertical wainscot + timber lattice koushi
  ctx.fillStyle = '#ebe3d0';
  ctx.fillRect(256, 144, 256, 312);
  ctx.fillStyle = '#3b2b20';
  ctx.fillRect(256, 328, 256, 128);
  ctx.fillStyle = 'rgba(15, 10, 6, 0.35)';
  for (let x = 260; x < 512; x += 10) {
    ctx.fillRect(x, 328, 2, 128);
  }
  drawDetailedWindow(ctx, 278, 198, 96, 108, '#4a3222', true);
  // Traditional sliding wood koushi door (hikido)
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(398, 224, 92, 228);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(408, 236, 72, 198);
  ctx.fillStyle = '#4a3222';
  for (let x = 408; x <= 480; x += 9) {
    ctx.fillRect(x, 232, 3, 214);
  }

  drawFoundationAndMetalBand(ctx, w, h);
  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createLocalHouseShopTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Roof & Striped Awning Band (y = 0..144)
  // Left half: concrete waterproof roof deck; Right half: striped shop canvas awning
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 256, 144);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 256; x += 32) {
    ctx.strokeRect(x, 0, 32, 144);
  }
  // Striped cafe/shop awning fabric (emerald & cream or terracotta & cream)
  for (let x = 256; x < w; x += 24) {
    ctx.fillStyle = ((x - 256) / 24) % 2 === 0 ? '#0f766e' : '#f8fafc';
    ctx.fillRect(x, 0, 24, 144);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(256, 122, 256, 22);

  // 2. Facade Band (y = 144..456)
  // Left (2F): Warm beige ceramic tile residential apartments
  ctx.fillStyle = '#d6cfc2';
  ctx.fillRect(0, 144, 256, 312);
  ctx.fillStyle = 'rgba(100, 82, 62, 0.16)';
  for (let y = 144; y < 456; y += 14) {
    ctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 28) {
    ctx.fillRect(x, 144, 1, 312);
  }
  drawDetailedWindow(ctx, 24, 196, 94, 134, '#334155', true);
  drawDetailedWindow(ctx, 138, 196, 94, 134, '#334155', false);
  // Balcony rail band
  ctx.fillStyle = '#475569';
  ctx.fillRect(14, 344, 228, 72);
  ctx.fillStyle = '#94a3b8';
  for (let rx = 20; rx < 238; rx += 14) {
    ctx.fillRect(rx, 350, 4, 62);
  }

  // Right (1F): Brightly lit neighborhood storefront + interior shelves + sliding glass door
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(256, 144, 256, 312);
  // Shop fascia signboard header
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(256, 144, 256, 48);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(256, 186, 256, 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('富士マート・喫茶', 384, 175);

  // Storefront glass bay with warm illuminated interior
  const shopGlow = ctx.createLinearGradient(256, 194, 256, 444);
  shopGlow.addColorStop(0, '#fef9c3');
  shopGlow.addColorStop(0.65, '#fde68a');
  shopGlow.addColorStop(1, '#d97706');
  ctx.fillStyle = shopGlow;
  ctx.fillRect(268, 204, 232, 238);

  // Stocked display shelves inside shop window
  ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
  for (const sy of [274, 326, 378]) {
    ctx.fillRect(274, sy, 128, 8);
  }
  // Merchandise blocks
  for (let row = 0; row < 3; row++) {
    const sy = 256 + row * 52;
    for (let px = 280; px < 394; px += 18) {
      ctx.fillStyle = px % 36 === 0 ? '#ef4444' : px % 54 === 0 ? '#3b82f6' : '#10b981';
      ctx.fillRect(px, sy, 12, 16);
    }
  }
  // Sliding glass entrance doors
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(410, 212, 82, 230);
  ctx.beginPath();
  ctx.moveTo(451, 212);
  ctx.lineTo(451, 442);
  ctx.stroke();

  drawFoundationAndMetalBand(ctx, w, h);
  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createLicensePlate(
  maxAnisotropy: number,
  bgColor: string,
  textColor: string,
  region: string,
  numberStr: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = textColor;
  ctx.font = '700 26px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(region, 128, 36);

  ctx.font = '700 54px "Chakra Petch", sans-serif';
  ctx.fillText(numberStr, 128, 96);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createFujiBackdrop(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.86);
  ctx.quadraticCurveTo(cx - 320, h * 0.74, cx - 185, h * 0.48);
  ctx.quadraticCurveTo(cx - 115, h * 0.28, cx - 72, h * 0.14);
  ctx.lineTo(cx + 72, h * 0.14);
  ctx.quadraticCurveTo(cx + 115, h * 0.28, cx + 185, h * 0.48);
  ctx.quadraticCurveTo(cx + 320, h * 0.74, w, h * 0.86);
  ctx.lineTo(w, h);
  ctx.closePath();

  const mountainGrad = ctx.createLinearGradient(0, h * 0.14, 0, h);
  mountainGrad.addColorStop(0, '#3a4f70');
  mountainGrad.addColorStop(0.45, '#304462');
  mountainGrad.addColorStop(0.78, '#283b55');
  mountainGrad.addColorStop(1, '#1e3046');
  ctx.fillStyle = mountainGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - 72, h * 0.14);
  ctx.lineTo(cx + 72, h * 0.14);
  ctx.lineTo(cx + 150, h * 0.37);
  ctx.lineTo(cx + 88, h * 0.32);
  ctx.lineTo(cx + 38, h * 0.4);
  ctx.lineTo(cx - 8, h * 0.33);
  ctx.lineTo(cx - 60, h * 0.41);
  ctx.lineTo(cx - 108, h * 0.32);
  ctx.lineTo(cx - 150, h * 0.37);
  ctx.closePath();

  const snowGrad = ctx.createLinearGradient(0, h * 0.14, 0, h * 0.42);
  snowGrad.addColorStop(0, '#f1f5f9');
  snowGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = snowGrad;
  ctx.fill();

  const mistGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
  mistGrad.addColorStop(0, 'rgba(148, 178, 206, 0)');
  mistGrad.addColorStop(1, 'rgba(148, 178, 206, 0.45)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}
