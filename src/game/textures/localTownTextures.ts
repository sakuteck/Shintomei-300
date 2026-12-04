import * as THREE from 'three';
import { configureTexture } from './types';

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

export interface HouseTexturePair {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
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
  emCtx?: CanvasRenderingContext2D,
  dimEvening = false,
): void {
  ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.fillRect(x - 2, y - 2, ww + 4, wh + 6);
  ctx.fillStyle = frameCol;
  ctx.fillRect(x, y, ww, wh);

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

  if (emCtx && (litWarm || dimEvening)) {
    const eGrad = emCtx.createLinearGradient(x, y, x + ww, y + wh);
    if (litWarm) {
      eGrad.addColorStop(0, '#fff2c2');
      eGrad.addColorStop(0.6, '#f6b94c');
      eGrad.addColorStop(1, '#a6631a');
    } else {
      eGrad.addColorStop(0, '#7898b8');
      eGrad.addColorStop(1, '#34495e');
    }
    emCtx.fillStyle = eGrad;
    emCtx.fillRect(x + 4, y + 4, ww - 8, wh - 8);
  }

  ctx.fillStyle = litWarm ? 'rgba(255,255,255,0.22)' : 'rgba(203,213,225,0.25)';
  ctx.fillRect(x + 4, y + 4, ww * 0.26, wh - 8);
  ctx.fillRect(x + ww - 4 - ww * 0.22, y + 4, ww * 0.22, wh - 8);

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
    if (emCtx) {
      emCtx.fillStyle = '#000000';
      emCtx.fillRect(x + ww * 0.5 - 2, y + 2, 4, wh - 4);
    }
  }
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x - 3, y + wh - 1, ww + 6, 4);
}

function finalizeHousePair(
  canvas: HTMLCanvasElement,
  emCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
): HouseTexturePair {
  return {
    albedo: configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false),
    emissive: configureTexture(new THREE.CanvasTexture(emCanvas), maxAnisotropy, true, false),
  };
}

// 1. Modern 2F Mono-Pitch Residence (Fixed roof UV + refined siding)
export function createLocalHouseModernTextures(maxAnisotropy: number): HouseTexturePair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  ctx.fillStyle = '#242b35';
  ctx.fillRect(0, 0, w, 144);
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x, 0, 3, 144);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 3, 0, 2, 144);
  }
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

  ctx.fillStyle = '#edeae4';
  ctx.fillRect(0, 144, 256, 312);
  ctx.fillStyle = '#2d343e';
  ctx.fillRect(148, 144, 108, 312);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  for (let y = 152; y < 456; y += 16) {
    ctx.fillRect(0, y, 256, 1);
  }
  drawDetailedWindow(ctx, 22, 186, 104, 116, '#1e293b', true, true, em);
  drawDetailedWindow(ctx, 168, 192, 68, 92, '#0f172a', false, true, em, true);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(18, 336, 112, 86);
  ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.fillRect(22, 344, 104, 70);

  ctx.fillStyle = '#e7e5df';
  ctx.fillRect(256, 144, 256, 312);
  ctx.fillStyle = '#8b5a3c';
  ctx.fillRect(390, 144, 122, 312);
  ctx.fillStyle = 'rgba(69, 26, 3, 0.25)';
  for (let x = 394; x < 512; x += 10) {
    ctx.fillRect(x, 144, 2, 312);
  }
  drawDetailedWindow(ctx, 276, 186, 94, 134, '#1e293b', true, true, em);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(422, 238, 62, 198);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(436, 254, 10, 152);
  em.fillStyle = '#ffe599';
  em.fillRect(436, 254, 10, 152);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(472, 326, 5, 26);

  drawFoundationAndMetalBand(ctx, w, h);
  return finalizeHousePair(canvas, emCanvas, maxAnisotropy);
}

// 2. Traditional Japanese Kawara Gable Residence
export function createLocalHouseTradTextures(maxAnisotropy: number): HouseTexturePair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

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
  for (let x = 6; x < w; x += 18) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(x + 4, 134, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#efe8d8';
  ctx.fillRect(0, 144, 256, 312);
  ctx.fillStyle = '#4a3222';
  for (const px of [0, 122, 244]) {
    ctx.fillRect(px, 144, 12, 312);
  }
  ctx.fillRect(0, 144, 256, 12);
  ctx.fillRect(0, 442, 256, 14);
  drawDetailedWindow(ctx, 26, 206, 82, 118, '#3f2e21', true, true, em);
  drawDetailedWindow(ctx, 148, 206, 82, 118, '#3f2e21', false, true, em, true);
  ctx.strokeStyle = 'rgba(63, 46, 33, 0.65)';
  ctx.lineWidth = 2;
  for (let gx = 44; gx <= 90; gx += 18) {
    ctx.beginPath();
    ctx.moveTo(gx, 210);
    ctx.lineTo(gx, 320);
    ctx.stroke();
  }

  ctx.fillStyle = '#ebe3d0';
  ctx.fillRect(256, 144, 256, 312);
  ctx.fillStyle = '#3b2b20';
  ctx.fillRect(256, 328, 256, 128);
  ctx.fillStyle = 'rgba(15, 10, 6, 0.35)';
  for (let x = 260; x < 512; x += 10) {
    ctx.fillRect(x, 328, 2, 128);
  }
  drawDetailedWindow(ctx, 278, 198, 96, 108, '#4a3222', true, true, em);
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(398, 224, 92, 228);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(408, 236, 72, 198);
  em.fillStyle = '#f5ca6e';
  em.fillRect(408, 236, 72, 198);
  ctx.fillStyle = '#4a3222';
  em.fillStyle = '#000000';
  for (let x = 408; x <= 480; x += 9) {
    ctx.fillRect(x, 232, 3, 214);
    em.fillRect(x, 232, 3, 214);
  }

  drawFoundationAndMetalBand(ctx, w, h);
  return finalizeHousePair(canvas, emCanvas, maxAnisotropy);
}

// 3. Corner Shop-House (1F Storefront + 2F Apartments)
export function createLocalHouseShopTextures(maxAnisotropy: number): HouseTexturePair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 256, 144);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 256; x += 32) {
    ctx.strokeRect(x, 0, 32, 144);
  }
  for (let x = 256; x < w; x += 24) {
    ctx.fillStyle = ((x - 256) / 24) % 2 === 0 ? '#0f766e' : '#f8fafc';
    ctx.fillRect(x, 0, 24, 144);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(256, 122, 256, 22);

  ctx.fillStyle = '#d6cfc2';
  ctx.fillRect(0, 144, 256, 312);
  ctx.fillStyle = 'rgba(100, 82, 62, 0.16)';
  for (let y = 144; y < 456; y += 14) {
    ctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 28) {
    ctx.fillRect(x, 144, 1, 312);
  }
  drawDetailedWindow(ctx, 24, 196, 94, 134, '#334155', true, true, em);
  drawDetailedWindow(ctx, 138, 196, 94, 134, '#334155', false, true, em, true);
  ctx.fillStyle = '#475569';
  ctx.fillRect(14, 344, 228, 72);
  ctx.fillStyle = '#94a3b8';
  for (let rx = 20; rx < 238; rx += 14) {
    ctx.fillRect(rx, 350, 4, 62);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(256, 144, 256, 312);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(256, 144, 256, 48);
  em.fillStyle = '#0d5e57';
  em.fillRect(256, 144, 256, 48);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(256, 186, 256, 8);
  em.fillStyle = '#d97706';
  em.fillRect(256, 186, 256, 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('富士マート・喫茶', 384, 175);
  em.fillStyle = '#ffffff';
  em.font = '800 24px "Noto Sans JP", sans-serif';
  em.textAlign = 'center';
  em.fillText('富士マート・喫茶', 384, 175);

  const shopGlow = ctx.createLinearGradient(256, 194, 256, 444);
  shopGlow.addColorStop(0, '#fef9c3');
  shopGlow.addColorStop(0.65, '#fde68a');
  shopGlow.addColorStop(1, '#d97706');
  ctx.fillStyle = shopGlow;
  ctx.fillRect(268, 204, 232, 238);

  const emShopGlow = em.createLinearGradient(256, 194, 256, 444);
  emShopGlow.addColorStop(0, '#fff7cc');
  emShopGlow.addColorStop(0.65, '#fcd34d');
  emShopGlow.addColorStop(1, '#b45309');
  em.fillStyle = emShopGlow;
  em.fillRect(268, 204, 232, 238);

  ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
  em.fillStyle = 'rgba(0, 0, 0, 0.35)';
  for (const sy of [274, 326, 378]) {
    ctx.fillRect(274, sy, 128, 8);
    em.fillRect(274, sy, 128, 8);
  }
  for (let row = 0; row < 3; row++) {
    const sy = 256 + row * 52;
    for (let px = 280; px < 394; px += 18) {
      ctx.fillStyle = px % 36 === 0 ? '#ef4444' : px % 54 === 0 ? '#3b82f6' : '#10b981';
      ctx.fillRect(px, sy, 12, 16);
    }
  }
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(410, 212, 82, 230);
  ctx.beginPath();
  ctx.moveTo(451, 212);
  ctx.lineTo(451, 442);
  ctx.stroke();

  em.strokeStyle = '#000000';
  em.lineWidth = 6;
  em.strokeRect(410, 212, 82, 230);
  em.beginPath();
  em.moveTo(451, 212);
  em.lineTo(451, 442);
  em.stroke();

  drawFoundationAndMetalBand(ctx, w, h);
  return finalizeHousePair(canvas, emCanvas, maxAnisotropy);
}

// 4. Hipped-Roof Suburban Japanese Residence (寄棟分譲住宅 + カーポート)
export function createLocalHouseHippedTextures(maxAnisotropy: number): HouseTexturePair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  ctx.fillStyle = '#3f3b38';
  ctx.fillRect(0, 0, 256, 144);
  for (let y = 0; y < 144; y += 12) {
    ctx.fillStyle = y % 24 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, y, 256, 3);
  }
  for (let x = 16; x < 256; x += 28) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 2, 144);
  }
  ctx.fillStyle = '#89b4cc';
  ctx.fillRect(256, 0, 256, 144);
  ctx.fillStyle = '#475569';
  for (let x = 256; x <= 512; x += 42) {
    ctx.fillRect(x, 0, 5, 144);
  }

  ctx.fillStyle = '#efe9dc';
  ctx.fillRect(0, 144, 256, 312);
  ctx.fillStyle = '#b9936c';
  ctx.fillRect(102, 144, 48, 312);
  ctx.fillStyle = 'rgba(120, 80, 40, 0.2)';
  for (let y = 144; y < 456; y += 14) {
    ctx.fillRect(0, y, 256, 2);
  }
  drawDetailedWindow(ctx, 18, 190, 74, 114, '#78716c', true, true, em);
  drawDetailedWindow(ctx, 164, 190, 74, 114, '#78716c', false, true, em, true);
  ctx.fillStyle = '#78716c';
  ctx.fillRect(18, 338, 220, 84);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.fillRect(24, 344, 208, 28);

  ctx.fillStyle = '#f2ede2';
  ctx.fillRect(256, 144, 256, 312);
  ctx.fillStyle = '#a89f91';
  ctx.fillRect(256, 356, 256, 100);
  for (let y = 360; y < 456; y += 16) {
    ctx.fillStyle = 'rgba(41, 37, 36, 0.25)';
    ctx.fillRect(256, y, 256, 2);
  }
  drawDetailedWindow(ctx, 272, 186, 108, 152, '#57534e', true, true, em);
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(408, 232, 74, 212);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(418, 248, 14, 170);
  em.fillStyle = '#fde68a';
  em.fillRect(418, 248, 14, 170);
  ctx.fillStyle = '#d6d3d1';
  ctx.fillRect(466, 324, 6, 28);

  drawFoundationAndMetalBand(ctx, w, h);
  return finalizeHousePair(canvas, emCanvas, maxAnisotropy);
}

// 5. Cube Zero-Energy Box House (白いガルバ×木目モダンキューブ住宅)
export function createLocalHouseCubeTextures(maxAnisotropy: number): HouseTexturePair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 256, 144);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 20);
  ctx.fillRect(0, 124, 256, 20);
  ctx.fillStyle = '#925e38';
  ctx.fillRect(256, 0, 256, 144);
  for (let x = 256; x < 512; x += 14) {
    ctx.fillStyle = 'rgba(28, 25, 23, 0.35)';
    ctx.fillRect(x, 0, 4, 144);
  }

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 144, 256, 312);
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
    ctx.fillRect(x, 144, 3, 312);
  }
  drawDetailedWindow(ctx, 28, 192, 46, 136, '#0f172a', false, false, em, true);
  drawDetailedWindow(ctx, 94, 192, 46, 136, '#0f172a', true, false, em);
  drawDetailedWindow(ctx, 168, 204, 62, 110, '#0f172a', true, true, em);

  ctx.fillStyle = '#1f2937';
  ctx.fillRect(256, 144, 256, 312);
  for (let x = 256; x < 512; x += 12) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(x, 144, 2, 312);
  }
  ctx.fillStyle = '#8b5a3c';
  ctx.fillRect(388, 170, 112, 286);
  drawDetailedWindow(ctx, 274, 196, 94, 148, '#0f172a', true, true, em);
  ctx.fillStyle = '#111827';
  ctx.fillRect(412, 236, 66, 208);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(440, 246, 8, 182);
  em.fillStyle = '#fde68a';
  em.fillRect(440, 246, 8, 182);

  drawFoundationAndMetalBand(ctx, w, h);
  return finalizeHousePair(canvas, emCanvas, maxAnisotropy);
}

// 6. Suburban 2F Apartment Building (コーポ・軽量鉄骨2階建ハイツ)
export function createLocalHouseApartTextures(maxAnisotropy: number): HouseTexturePair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, w, 144);
  for (let y = 0; y < 144; y += 14) {
    ctx.fillStyle = y % 28 === 0 ? '#1e293b' : '#475569';
    ctx.fillRect(0, y, w, 10);
  }
  ctx.fillStyle = '#64748b';
  ctx.fillRect(256, 0, 256, 144);

  ctx.fillStyle = '#e6e2da';
  ctx.fillRect(0, 144, 256, 312);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 144, 256, 22);
  for (let u = 0; u < 3; u++) {
    const ux = 12 + u * 82;
    drawDetailedWindow(ctx, ux, 196, 44, 96, '#334155', u !== 1, true, em);
    ctx.fillStyle = '#475569';
    ctx.fillRect(ux + 48, 206, 24, 112);
    em.fillStyle = '#ffdf9e';
    em.fillRect(ux + 54, 196, 12, 6);
  }
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 344, 256, 14);
  ctx.fillStyle = '#cbd5e1';
  for (let rx = 8; rx < 256; rx += 16) {
    ctx.fillRect(rx, 358, 4, 86);
  }

  ctx.fillStyle = '#dcd5c9';
  ctx.fillRect(256, 144, 256, 312);
  ctx.fillStyle = '#7c3f2c';
  ctx.fillRect(256, 324, 256, 132);
  for (let u = 0; u < 3; u++) {
    const ux = 268 + u * 82;
    drawDetailedWindow(ctx, ux, 196, 44, 108, '#334155', u === 1, true, em);
    ctx.fillStyle = '#334155';
    ctx.fillRect(ux + 48, 214, 24, 152);
    em.fillStyle = '#ffdf9e';
    em.fillRect(ux + 54, 204, 12, 6);
  }

  drawFoundationAndMetalBand(ctx, w, h);
  return finalizeHousePair(canvas, emCanvas, maxAnisotropy);
}

// =========================================================================
// JAPANESE NATIONAL ROUTE ROADSIDE BIG-BOX STORE TEXTURE ATLASES (1024x512)
// =========================================================================
// Standardized 1024x512 Atlas for Roadside Commercial Stores:
//  - Top-Left  (x=0..512,   y=0..256): Storefront Signage + Glass Facade
//  - Top-Right (x=512..1024,y=0..256): Side/Rear Cladding + Canopy/Roof/HVAC
//  - Bot-Left  (x=0..512,   y=256..512): Paved Asphalt Parking Lot w/ White Stalls & Pedestrian Zebra
//  - Bot-Right (x=512..1024,y=256..512): Tall Illuminated Pole Signboard & Banners
// Paired Emissive Map lights ONLY windows, signage, and pole sign!

export interface StoreTexturePair {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
}

function drawParkingLotAtlasQuarter(
  ctx: CanvasRenderingContext2D,
  emCtx: CanvasRenderingContext2D,
  isFuelForecourt = false,
): void {
  const x0 = 0;
  const y0 = 256;
  const qw = 512;
  const qh = 256;

  ctx.fillStyle = isFuelForecourt ? '#3a414c' : '#2c313a';
  ctx.fillRect(x0, y0, qw, qh);

  // Subtle asphalt speckle
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect(x0 + ((i * 73) % qw), y0 + ((i * 137) % qh), 2, 2);
  }

  if (isFuelForecourt) {
    // Concrete fueling pads & yellow safety striping
    ctx.fillStyle = '#525b68';
    ctx.fillRect(x0 + 60, y0 + 36, 392, 184);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0 + 64, y0 + 40, 384, 176);
    // Entry / exit white directional arrows
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x0 + 18, y0 + 118, 30, 20);
    ctx.fillRect(x0 + 464, y0 + 118, 30, 20);
    return;
  }

  // Green pedestrian walkway near storefront (left side of parking atlas = storefront edge)
  ctx.fillStyle = '#475569';
  ctx.fillRect(x0, y0, qw, 34);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x0, y0 + 32, qw, 4);

  // Crisp white parking stalls along road-side & store-side rows
  ctx.fillStyle = '#e2e8f0';
  for (let sx = x0 + 36; sx <= x0 + qw - 36; sx += 52) {
    // Upper stall row (near building)
    ctx.fillRect(sx, y0 + 44, 4, 62);
    // Lower stall row (near street)
    ctx.fillRect(sx, y0 + 178, 4, 66);
    // Concrete wheel stops (車止め)
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(sx + 14, y0 + 52, 26, 6);
    ctx.fillRect(sx + 14, y0 + 230, 26, 6);
    ctx.fillStyle = '#e2e8f0';
  }

  // Crosswalk stripes to entrance
  ctx.fillStyle = '#f8fafc';
  for (let cx = x0 + 210; cx < x0 + 302; cx += 16) {
    ctx.fillRect(cx, y0 + 8, 9, 22);
  }
  // Yellow "IN / OUT" curb markings
  ctx.fillStyle = '#eab308';
  ctx.fillRect(x0 + 16, y0 + 244, 70, 8);
  ctx.fillRect(x0 + qw - 86, y0 + 244, 70, 8);
  // Subtle emissive pole lamp reflection on lot
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(x0, y0, qw, qh);
}

function finalizeStorePair(
  canvas: HTMLCanvasElement,
  emCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
): StoreTexturePair {
  return {
    albedo: configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false),
    emissive: configureTexture(new THREE.CanvasTexture(emCanvas), maxAnisotropy, true, false),
  };
}

// Store 0: Large Japanese Supermarket / Home Center (大型ロードサイドスーパー)
export function createStoreSupermarketTextures(maxAnisotropy: number): StoreTexturePair {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  // Top-Left: Storefront Facade
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 256);
  // Iconic vivid crimson + navy supermarket fascia parapet
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 8, 512, 74);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 82, 512, 16);
  em.fillStyle = '#8a1414';
  em.fillRect(0, 8, 512, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('富士フードガーデン / HOME', 256, 56);
  em.fillStyle = '#ffffff';
  em.font = '800 34px "Noto Sans JP", sans-serif';
  em.textAlign = 'center';
  em.fillText('富士フードガーデン / HOME', 256, 56);

  // Wide glass atrium entrance & sunlit interior aisles
  const glassG = ctx.createLinearGradient(0, 122, 0, 252);
  glassG.addColorStop(0, '#fef9c3');
  glassG.addColorStop(0.5, '#fde047');
  glassG.addColorStop(1, '#ca8a04');
  ctx.fillStyle = glassG;
  ctx.fillRect(42, 126, 428, 126);
  em.fillStyle = '#d9a426';
  em.fillRect(42, 126, 428, 126);

  // Automatic sliding glass doors & mullions
  ctx.fillStyle = '#334155';
  for (let mx = 42; mx <= 470; mx += 53.5) {
    ctx.fillRect(mx, 126, 5, 126);
    em.fillStyle = '#000000';
    em.fillRect(mx, 126, 5, 126);
  }
  ctx.fillRect(42, 126, 428, 6);

  // Top-Right: Corrugated metallic warehouse side/roof & rooftop chiller texture
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(512, 0, 512, 256);
  for (let x = 512; x < 1024; x += 14) {
    ctx.fillStyle = x % 28 === 0 ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.2)';
    ctx.fillRect(x, 0, 6, 256);
  }
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(512, 0, 512, 24);

  drawParkingLotAtlasQuarter(ctx, em, false);

  // Bot-Right: Tall Roadside Pylon Pole Sign
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(512, 256, 512, 256);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(524, 268, 488, 92);
  em.fillStyle = '#b91c1c';
  em.fillRect(524, 268, 488, 92);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(524, 372, 488, 66);
  em.fillStyle = '#1e3a8a';
  em.fillRect(524, 372, 488, 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('富士スーパー 24H', 768, 326);
  em.fillStyle = '#ffffff';
  em.font = '800 44px "Noto Sans JP", sans-serif';
  em.textAlign = 'center';
  em.fillText('富士スーパー 24H', 768, 326);
  ctx.font = '700 30px "Noto Sans JP", sans-serif';
  ctx.fillText('生鮮食品・日用品・大駐車場', 768, 415);
  em.font = '700 30px "Noto Sans JP", sans-serif';
  em.fillText('生鮮食品・日用品・大駐車場', 768, 415);
  // Bottom steel pole color strip
  ctx.fillStyle = '#475569';
  ctx.fillRect(512, 456, 512, 56);

  return finalizeStorePair(canvas, emCanvas, maxAnisotropy);
}

// Store 1: 24H Convenience Store (コンビニ：セブン/ファミマ風トリコロール)
export function createStoreKonbiniTextures(maxAnisotropy: number): StoreTexturePair {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  // Top-Left: Glowing Konbini Fascia + Bright Glass Front
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 92);
  em.fillStyle = '#b8c4cf';
  em.fillRect(0, 0, 512, 92);
  // Iconic Japanese Konbini stripes (orange / green / red)
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 22, 512, 18);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 44, 512, 18);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 66, 512, 12);
  em.fillStyle = '#ea580c';
  em.fillRect(0, 22, 512, 18);
  em.fillStyle = '#16a34a';
  em.fillRect(0, 44, 512, 18);
  em.fillStyle = '#dc2626';
  em.fillRect(0, 66, 512, 12);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(140, 14, 232, 66);
  em.fillStyle = '#ffffff';
  em.fillRect(140, 14, 232, 66);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 32px "Chakra Petch", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('24H 富士マート', 256, 58);

  // Full-width bright interior shelves visible through plate glass
  ctx.fillStyle = '#fefce8';
  ctx.fillRect(18, 96, 476, 156);
  em.fillStyle = '#e5f0ff';
  em.fillRect(18, 96, 476, 156);
  for (let sx = 34; sx < 380; sx += 56) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(sx, 146, 44, 96);
    ctx.fillStyle = sx % 112 === 0 ? '#ef4444' : '#3b82f6';
    ctx.fillRect(sx + 4, 154, 36, 20);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(sx + 4, 184, 36, 20);
  }
  // Sliding glass entry doors
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.strokeRect(398, 114, 88, 138);
  ctx.beginPath();
  ctx.moveTo(442, 114);
  ctx.lineTo(442, 252);
  ctx.stroke();

  // Top-Right: Beige/ivory side walls + roof
  ctx.fillStyle = '#e2dfd7';
  ctx.fillRect(512, 0, 512, 256);
  ctx.fillStyle = '#475569';
  ctx.fillRect(512, 0, 512, 26);

  drawParkingLotAtlasQuarter(ctx, em, false);

  // Bot-Right: Glowing roadside Konbini pole sign + colorful nobori flag strips
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(512, 256, 512, 256);
  em.fillStyle = '#dbeafe';
  em.fillRect(524, 268, 488, 156);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(524, 268, 488, 52);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(524, 320, 488, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('24H 富士マート / ATM', 768, 306);
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 30px "Noto Sans JP", sans-serif';
  ctx.fillText('酒 · たばこ · 駐車場有', 768, 404);
  // Pole & Nobori colors at bottom
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(512, 444, 256, 68);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(768, 444, 256, 68);

  return finalizeStorePair(canvas, emCanvas, maxAnisotropy);
}

// Store 2: Family Restaurant (ロードサイド ファミレス)
export function createStoreFamiresTextures(maxAnisotropy: number): StoreTexturePair {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  ctx.fillStyle = '#f3eadb';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  // Top-Left: Warm terracotta sign header + brick lower wall + wide warm glowing dining windows
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, 0, 512, 58);
  em.fillStyle = '#78350f';
  em.fillRect(0, 0, 512, 58);
  ctx.fillStyle = '#fef3c7';
  ctx.font = '800 34px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SURUGA FAMILY KITCHEN', 256, 40);
  em.fillStyle = '#fef3c7';
  em.font = '800 34px "Noto Sans JP", sans-serif';
  em.textAlign = 'center';
  em.fillText('SURUGA FAMILY KITCHEN', 256, 40);

  // Brick base band
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, 198, 512, 58);
  // Warm dining room windows
  const dinG = ctx.createLinearGradient(0, 72, 0, 198);
  dinG.addColorStop(0, '#fef3c7');
  dinG.addColorStop(0.55, '#fbbf24');
  dinG.addColorStop(1, '#92400e');
  for (let wx = 20; wx < 490; wx += 96) {
    ctx.fillStyle = '#3f2e21';
    ctx.fillRect(wx - 3, 72, 82, 126);
    ctx.fillStyle = dinG;
    ctx.fillRect(wx, 75, 76, 120);
    em.fillStyle = '#f59e0b';
    em.fillRect(wx, 75, 76, 120);
  }

  // Top-Right: Terracotta pitched roof shingles + cream stucco side walls
  ctx.fillStyle = '#9a3412';
  ctx.fillRect(512, 0, 512, 140);
  for (let y = 0; y < 140; y += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(512, y, 512, 3);
  }
  ctx.fillStyle = '#f5efe4';
  ctx.fillRect(512, 140, 512, 116);

  drawParkingLotAtlasQuarter(ctx, em, false);

  // Bot-Right: Famires Roadside Sign
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(512, 256, 512, 256);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(528, 272, 480, 108);
  em.fillStyle = '#b91c1c';
  em.fillRect(528, 272, 480, 108);
  ctx.fillStyle = '#fef3c7';
  ctx.font = '800 44px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ファミレス 駿河亭', 768, 340);
  em.fillStyle = '#fef3c7';
  em.font = '800 44px "Noto Sans JP", sans-serif';
  em.textAlign = 'center';
  em.fillText('ファミレス 駿河亭', 768, 340);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(528, 388, 480, 62);
  em.fillStyle = '#15803d';
  em.fillRect(528, 388, 480, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px "Noto Sans JP", sans-serif';
  ctx.fillText('ハンバーグ・コーヒー・駐車場', 768, 429);
  ctx.fillStyle = '#475569';
  ctx.fillRect(512, 460, 512, 52);

  return finalizeStorePair(canvas, emCanvas, maxAnisotropy);
}

// Store 3: Roadside Gas Station (ガソリンスタンド・ENEOS/出光風)
export function createStoreGasStationTextures(maxAnisotropy: number): StoreTexturePair {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  // Top-Left: Glowing canopy fascia + service garage storefront
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 512, 74);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 74, 512, 24);
  em.fillStyle = '#ea580c';
  em.fillRect(0, 0, 512, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px "Chakra Petch", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FUJI OIL · セルフ給油', 256, 50);
  em.fillStyle = '#ffffff';
  em.font = '800 38px "Chakra Petch", "Noto Sans JP", sans-serif';
  em.textAlign = 'center';
  em.fillText('FUJI OIL · セルフ給油', 256, 50);

  // Garage service bays & glass office
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 98, 512, 158);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(24, 128, 148, 128);
  ctx.fillRect(192, 128, 148, 128);
  // Glass office
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(362, 134, 128, 118);
  em.fillStyle = '#f59e0b';
  em.fillRect(362, 134, 128, 118);

  // Top-Right: Bright white illuminated canopy underside & pump island colors
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(512, 0, 512, 256);
  em.fillStyle = '#94a3b8';
  em.fillRect(540, 28, 456, 160);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(512, 204, 256, 52);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(768, 204, 256, 52);

  drawParkingLotAtlasQuarter(ctx, em, true);

  // Bot-Right: LED Price Totem Signboard
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(512, 256, 512, 256);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(524, 266, 488, 54);
  em.fillStyle = '#ea580c';
  em.fillRect(524, 266, 488, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('セルフ24H · 洗車', 768, 305);

  const fuels = [
    { label: 'レギュラー', price: '172', col: '#ef4444', y: 334 },
    { label: 'ハイオク', price: '183', col: '#eab308', y: 392 },
    { label: '軽　油', price: '151', col: '#22c55e', y: 450 },
  ];
  for (const f of fuels) {
    ctx.fillStyle = f.col;
    ctx.fillRect(540, f.y, 178, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.label, 629, f.y + 32);

    ctx.fillStyle = '#020617';
    ctx.fillRect(732, f.y, 264, 44);
    em.fillStyle = '#ffedd5';
    ctx.fillStyle = '#fb923c';
    ctx.font = '800 36px "Chakra Petch", sans-serif';
    ctx.fillText(`${f.price} 円`, 864, f.y + 34);
    em.font = '800 36px "Chakra Petch", sans-serif';
    em.textAlign = 'center';
    em.fillText(`${f.price} 円`, 864, f.y + 34);
  }

  return finalizeStorePair(canvas, emCanvas, maxAnisotropy);
}

// Store 4: Roadside Drugstore / Retail Hall (ドラッグストア・量販店)
export function createStoreDrugstoreTextures(maxAnisotropy: number): StoreTexturePair {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  // Top-Left: Blue & bright yellow drugstore fascia + long glass front
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 6, 512, 76);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 82, 512, 16);
  em.fillStyle = '#0369a1';
  em.fillRect(0, 6, 512, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('クスリの富士ドラッグ · 処方箋', 256, 56);
  em.fillStyle = '#ffffff';
  em.font = '800 34px "Noto Sans JP", sans-serif';
  em.textAlign = 'center';
  em.fillText('クスリの富士ドラッグ · 処方箋', 256, 56);

  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(28, 122, 456, 128);
  em.fillStyle = '#bae6fd';
  em.fillRect(28, 122, 456, 128);
  ctx.fillStyle = '#334155';
  for (let mx = 28; mx <= 484; mx += 76) {
    ctx.fillRect(mx, 122, 5, 128);
    em.fillStyle = '#000000';
    em.fillRect(mx, 122, 5, 128);
  }

  // Top-Right: Clean white/light-blue metal siding
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(512, 0, 512, 256);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(512, 0, 512, 24);

  drawParkingLotAtlasQuarter(ctx, em, false);

  // Bot-Right: Drugstore Pole Sign + Promotional Nobori Banners
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(512, 256, 512, 256);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(526, 268, 484, 88);
  em.fillStyle = '#0284c7';
  em.fillRect(526, 268, 484, 88);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('処方せん受付・ドラッグ', 768, 326);
  em.fillStyle = '#ffffff';
  em.font = '800 40px "Noto Sans JP", sans-serif';
  em.textAlign = 'center';
  em.fillText('処方せん受付・ドラッグ', 768, 326);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(526, 366, 484, 68);
  em.fillStyle = '#ca8a04';
  em.fillRect(526, 366, 484, 68);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 32px "Noto Sans JP", sans-serif';
  ctx.fillText('日用品・食品・コスメ 大特売', 768, 412);

  ctx.fillStyle = '#ef4444';
  ctx.fillRect(512, 448, 256, 64);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(768, 448, 256, 64);

  return finalizeStorePair(canvas, emCanvas, maxAnisotropy);
}

/**
 * Shared 1024x512 Roadside Store Interior Atlas:
 *  - Q1 Top-Left  (u:0..0.5, v:0.5..1.0): Bright tiled retail floor + oak restaurant floor + aisle runner
 *  - Q2 Top-Right (u:0.5..1.0, v:0.5..1.0): Lit Beverage Refrigerated Coolers & Fresh Produce Display
 *  - Q3 Bot-Left  (u:0..0.5, v:0..0.5): Gondola Merchandise Shelves + Checkout POS Counters & Screens
 *  - Q4 Bot-Right (u:0.5..1.0, v:0..0.5): Warm Ceiling LED Panels, Red Vinyl Booths, Garage Tools & Pharmacy Header
 */
export function createStoreInteriorTextures(maxAnisotropy: number): StoreTexturePair {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  // --- Q1 Top-Left (x=0..512, y=0..256): Floors (Left half: glossy tile, Right half: warm restaurant oak) ---
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(100,116,139,0.28)';
  ctx.lineWidth = 2;
  for (let gx = 0; gx <= 256; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, 256);
    ctx.stroke();
  }
  for (let gy = 0; gy <= 256; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(256, gy);
    ctx.stroke();
  }
  // Subtle ceiling light reflection sheen on retail tiles
  em.fillStyle = '#1d2633';
  em.fillRect(0, 0, 256, 256);

  // Warm wood plank restaurant / lounge floor
  ctx.fillStyle = '#a46c43';
  ctx.fillRect(256, 0, 256, 256);
  for (let py = 0; py < 256; py += 16) {
    ctx.fillStyle = py % 32 === 0 ? '#8c5630' : '#b2774c';
    ctx.fillRect(256, py, 256, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(256, py + 14, 256, 2);
  }
  em.fillStyle = '#24180c';
  em.fillRect(256, 0, 256, 256);

  // --- Q2 Top-Right (x=512..1024, y=0..256): Illuminated Beverage Coolers & Chilled Produce Wall ---
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(512, 0, 512, 256);
  em.fillStyle = '#0f172a';
  em.fillRect(512, 0, 512, 256);
  // 8 glass cooler bays across x=520..1016
  for (let b = 0; b < 8; b++) {
    const bx = 520 + b * 62;
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(bx, 18, 54, 212);
    em.fillStyle = '#a5d8ff';
    em.fillRect(bx, 18, 54, 212);

    // 5 drink shelves per cooler
    for (let row = 0; row < 5; row++) {
      const ry = 36 + row * 38;
      ctx.fillStyle = '#334155';
      ctx.fillRect(bx, ry + 26, 54, 4);
      em.fillStyle = '#1e293b';
      em.fillRect(bx, ry + 26, 54, 4);
      for (let d = 0; d < 5; d++) {
        const dx = bx + 4 + d * 10;
        const bottleCol =
          (b + row + d) % 5 === 0
            ? '#ef4444'
            : (b + row + d) % 5 === 1
              ? '#22c55e'
              : (b + row + d) % 5 === 2
                ? '#0284c7'
                : (b + row + d) % 5 === 3
                  ? '#f59e0b'
                  : '#92400e';
        ctx.fillStyle = bottleCol;
        ctx.fillRect(dx, ry + 4, 7, 21);
        em.fillStyle = bottleCol;
        em.fillRect(dx + 1, ry + 6, 5, 16);
      }
    }
  }

  // --- Q3 Bot-Left (x=0..512, y=256..512): Retail Merchandise Shelves & Checkout Counter + POS ---
  // Left half (0..256): Stocked Grocery/Snack Gondolas
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 256, 256, 256);
  em.fillStyle = '#4a5568';
  em.fillRect(0, 256, 256, 256);
  for (let row = 0; row < 5; row++) {
    const ry = 270 + row * 48;
    ctx.fillStyle = '#475569';
    ctx.fillRect(8, ry + 34, 240, 6);
    em.fillStyle = '#1e293b';
    em.fillRect(8, ry + 34, 240, 6);
    for (let px = 14; px < 242; px += 18) {
      const boxCol =
        (px + row * 7) % 4 === 0
          ? '#e11d48'
          : (px + row * 7) % 4 === 1
            ? '#f59e0b'
            : (px + row * 7) % 4 === 2
              ? '#2563eb'
              : '#10b981';
      ctx.fillStyle = boxCol;
      ctx.fillRect(px, ry + 4, 14, 29);
      em.fillStyle = boxCol;
      em.fillRect(px + 2, ry + 7, 10, 22);
    }
  }

  // Right half (256..512): Checkout Counter + Illuminated POS Screen + Coffee/Hot Showcase
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(256, 256, 256, 256);
  ctx.fillStyle = '#334155';
  ctx.fillRect(256, 404, 256, 108); // counter front kickplate
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(256, 376, 256, 28); // countertop
  // POS register monitor
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(284, 304, 72, 54);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(290, 310, 60, 40);
  em.fillStyle = '#38bdf8';
  em.fillRect(290, 310, 60, 40);
  // Warm yellow hot-snack case (からあげクン/ファミチキ風)
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(388, 292, 98, 72);
  em.fillStyle = '#fbbf24';
  em.fillRect(388, 292, 98, 72);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(398, 326, 78, 12);

  // --- Q4 Bot-Right (x=512..1024, y=256..512): Ceiling LED Panels, Red Vinyl Booths, Pharmacy Sign ---
  // Top band (512..1024, 256..330): Bright White Ceiling + LED Strip
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(512, 256, 512, 74);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(536, 268, 464, 48);
  em.fillStyle = '#f8fafc';
  em.fillRect(536, 268, 464, 48);

  // Mid-Left (512..768, 330..430): Red Vinyl Dining Sofa Booth & Oak Table
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(512, 330, 128, 100);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(640, 330, 128, 100);
  em.fillStyle = '#3b1c0a';
  em.fillRect(512, 330, 256, 100);

  // Mid-Right (768..1024, 330..430): Pharmacy Green Cross "処方せん受付" Header
  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(768, 330, 256, 100);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(784, 356, 48, 48);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(802, 364, 12, 32);
  ctx.fillRect(792, 374, 32, 12);
  ctx.fillStyle = '#065f46';
  ctx.font = '800 30px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('処方せん', 844, 392);
  em.fillStyle = '#bbf7d0';
  em.fillRect(768, 330, 256, 100);

  // Bottom strip (512..1024, 430..512): Clean inner drywall & warm wood trim
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(512, 430, 256, 82);
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(768, 430, 256, 82);
  em.fillStyle = '#28303b';
  em.fillRect(512, 430, 256, 82);

  return finalizeStorePair(canvas, emCanvas, maxAnisotropy);
}

