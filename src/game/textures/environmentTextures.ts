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

export interface UrbanTexturePair {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
}

export function createUrbanMansionTextures(maxAnisotropy: number): UrbanTexturePair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  // Clean Japanese pre-cast concrete / porcelain tile manshon base
  ctx.fillStyle = '#d4d3ce';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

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
      const unitGroup = Math.floor(b / 2) + f * 3;
      const isWarmRoom = (unitGroup % 7 === 1 || unitGroup % 11 === 4 || unitGroup % 9 === 5) && f > 0;
      const isSoftRoom = !isWarmRoom && unitGroup % 5 === 2 && f > 0;

      // Dark bronze/charcoal window frame
      ctx.fillStyle = '#334155';
      ctx.fillRect(x0 + 8, y0 + 8, colW - 16, rowH - 30);

      const g = ctx.createLinearGradient(x0 + 11, y0 + 11, x0 + colW - 11, y0 + rowH - 24);
      if (isWarmRoom) {
        g.addColorStop(0, '#ead8b4');
        g.addColorStop(1, '#8c7a5b');
      } else {
        g.addColorStop(0, '#475569');
        g.addColorStop(0.5, '#273447');
        g.addColorStop(1, '#141c29');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x0 + 11, y0 + 11, colW - 22, rowH - 35);

      if (isWarmRoom || isSoftRoom) {
        const eg = em.createLinearGradient(x0 + 11, y0 + 11, x0 + colW - 11, y0 + rowH - 24);
        if (isWarmRoom) {
          eg.addColorStop(0, '#ffe8b0');
          eg.addColorStop(1, '#d99b42');
        } else {
          eg.addColorStop(0, '#9fc4e8');
          eg.addColorStop(1, '#4f6d8c');
        }
        em.fillStyle = eg;
        em.fillRect(x0 + 11, y0 + 11, colW - 22, rowH - 35);
      }

      // Center aluminum sash mullion (dark on both albedo and emissive)
      ctx.fillStyle = '#475569';
      ctx.fillRect(x0 + colW * 0.5 - 1.5, y0 + 11, 3, rowH - 35);
      em.fillStyle = '#000000';
      em.fillRect(x0 + colW * 0.5 - 1.5, y0 + 11, 3, rowH - 35);

      // Frosted balcony glass balustrade & handrail
      ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.fillRect(x0 + 5, y0 + rowH - 20, colW - 10, 14);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x0 + 5, y0 + rowH - 21, colW - 10, 2);
      ctx.fillRect(x0 + colW - 4, y0 + 4, 4, rowH - 24);
    }
  }
  return {
    albedo: configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false),
    emissive: configureTexture(new THREE.CanvasTexture(emCanvas), maxAnisotropy, true, false),
  };
}

export function createUrbanTowerTextures(maxAnisotropy: number): UrbanTexturePair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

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
        (floorLitMode === 6 && b >= 1 && b <= 6) ||
        (floorLitMode === 7 && (b === 1 || b === 2 || b === 5 || b === 6));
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

      if (bayLit) {
        const isWarmTone = (f + b) % 5 === 0;
        const eGrad = em.createLinearGradient(x0, y0 + 11, x0, y0 + rowH - 2);
        if (isWarmTone) {
          eGrad.addColorStop(0, '#ffe8ba');
          eGrad.addColorStop(1, '#c98a3b');
        } else {
          eGrad.addColorStop(0, '#e0f0ff');
          eGrad.addColorStop(1, '#6893bd');
        }
        em.fillStyle = eGrad;
        em.fillRect(x0 + 4, y0 + 12, colW - 8, rowH - 15);
      }

      // Subtle low-E sky reflection highlight streak across curtain wall
      ctx.fillStyle = 'rgba(226, 232, 240, 0.08)';
      ctx.fillRect(x0 + 4, y0 + 11, (colW - 8) * 0.45, rowH - 13);
    }
  }
  return {
    albedo: configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false),
    emissive: configureTexture(new THREE.CanvasTexture(emCanvas), maxAnisotropy, true, false),
  };
}

export function createUrbanFactoryTextures(maxAnisotropy: number): UrbanTexturePair {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  // Matte galvalume corrugated warehouse cladding
  ctx.fillStyle = '#c8cfd8';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? 'rgba(30,41,59,0.08)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, 0, 5, h);
  }

  // Subdued slate-navy industrial fascia band
  ctx.fillStyle = '#293e59';
  ctx.fillRect(0, 22, w, 16);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 38, w, 3);

  // Cohesive translucent clerestory ribbon glazing (illuminates gently at night)
  ctx.fillStyle = '#334155';
  ctx.fillRect(20, 62, w - 40, 28);
  ctx.fillStyle = '#6b8aa6';
  for (let x = 24; x < w - 32; x += 48) {
    ctx.fillRect(x, 66, 40, 20);
    em.fillStyle = x % 96 === 24 ? '#b7d7ec' : '#96b9d1';
    em.fillRect(x, 66, 40, 20);
  }

  // Sectional logistics loading bay roller doors + warm dock security sconces
  for (let x = 28; x < w - 40; x += 96) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(x - 3, 124, 74, 130);
    ctx.fillStyle = '#8b97a6';
    ctx.fillRect(x, 128, 68, 126);
    ctx.fillStyle = '#526072';
    for (let y = 138; y < 248; y += 12) {
      ctx.fillRect(x + 2, y, 64, 3);
    }
    em.fillStyle = '#ffd591';
    em.fillRect(x + 22, 114, 24, 7);
  }

  return {
    albedo: configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false),
    emissive: configureTexture(new THREE.CanvasTexture(emCanvas), maxAnisotropy, true, false),
  };
}

export function createFarCityTextures(maxAnisotropy: number): UrbanTexturePair {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  const emCanvas = document.createElement('canvas');
  canvas.width = emCanvas.width = w;
  canvas.height = emCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const em = emCanvas.getContext('2d')!;

  const facadeGrad = ctx.createLinearGradient(0, 0, 0, h);
  facadeGrad.addColorStop(0, '#c2ccd8');
  facadeGrad.addColorStop(0.5, '#9eaab8');
  facadeGrad.addColorStop(1, '#707b8a');
  ctx.fillStyle = facadeGrad;
  ctx.fillRect(0, 0, w, h);

  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);

  const floors = 24;
  const bays = 8;
  const rowH = h / floors;
  const colW = w / bays;
  for (let f = 1; f < floors - 1; f++) {
    const y = f * rowH;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(0, y, w, 3);

    const floorSeed = (f * 7 + 3) % 11;
    for (let b = 0; b < bays; b++) {
      const x = b * colW;
      const lit =
        (floorSeed <= 2 && b >= 1 && b <= 6) ||
        (floorSeed === 5 && b < 5) ||
        (floorSeed === 8 && (b + f) % 2 === 0);
      ctx.fillStyle = lit ? '#8aa1b8' : '#324256';
      ctx.fillRect(x + 2, y + 3, colW - 4, rowH - 5);
      if (lit) {
        em.fillStyle = (f + b) % 3 === 0 ? '#ffd89b' : '#cfe5ff';
        em.fillRect(x + 2, y + 3, colW - 4, rowH - 5);
      }
    }
  }

  // Subtle red rooftop aviation warning beacons along skyline silhouettes
  em.fillStyle = '#ef4444';
  em.fillRect(10, 2, 5, 4);
  em.fillRect(w - 15, 2, 5, 4);

  return {
    albedo: configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false),
    emissive: configureTexture(new THREE.CanvasTexture(emCanvas), maxAnisotropy, true, false),
  };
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
