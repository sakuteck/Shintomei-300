import * as THREE from 'three';
import { configureTexture } from './types';

export function createRoadAlbedo(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const shade = 26 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const mapX = (worldX: number) => ((worldX + 8.375) / 15.5) * w;

  // Tire wear tracks
  for (const lx of [-3.75, 0, 3.75]) {
    for (const wheelOff of [-0.85, 0.85]) {
      const px = mapX(lx + wheelOff);
      const grad = ctx.createLinearGradient(px - 24, 0, px + 24, 0);
      grad.addColorStop(0, 'rgba(12,14,18,0)');
      grad.addColorStop(0.5, 'rgba(11,13,17,0.46)');
      grad.addColorStop(1, 'rgba(12,14,18,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(px - 24, 0, 48, h);
    }
  }

  // Natural highway off-white markings (never over-bright neon white)
  ctx.fillStyle = '#cfd6de';
  const leftLineX = mapX(-5.625);
  const rightLineX = mapX(5.625);
  const lineWidthPx = (0.2 / 15.5) * w;
  ctx.fillRect(leftLineX - lineWidthPx / 2, 0, lineWidthPx, h);
  ctx.fillRect(rightLineX - lineWidthPx / 2, 0, lineWidthPx, h);

  const dashH = h * 0.4;
  for (const divX of [-1.875, 1.875]) {
    const px = mapX(divX);
    ctx.fillRect(px - lineWidthPx / 2, h * 0.1, lineWidthPx, dashH);
  }

  ctx.fillStyle = 'rgba(217, 164, 26, 0.55)';
  ctx.fillRect(mapX(-8.05), 0, 5, h);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createLocalRoadAlbedo(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Standard 15.5m wide local national highway (国道2車線 + 両側歩道):
  // [-8.375..-6.0]: left sidewalk | [-6.0..0.0]: outbound left lane | [0.0..+5.0]: oncoming right lane | [+5.0..+7.125]: right sidewalk
  ctx.fillStyle = '#2d323a';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const shade = 34 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const mapX = (worldX: number) => ((worldX + 8.375) / 15.5) * w;

  // Raised brick/concrete sidewalks along both outer edges
  const leftSwEnd = mapX(-5.85);
  const rightSwStart = mapX(4.85);
  ctx.fillStyle = '#5c6470';
  ctx.fillRect(0, 0, leftSwEnd, h);
  ctx.fillRect(rightSwStart, 0, w - rightSwStart, h);

  // Subtle sidewalk paver joints
  ctx.fillStyle = 'rgba(30, 36, 46, 0.28)';
  for (let y = 0; y < h; y += 64) {
    ctx.fillRect(0, y, leftSwEnd, 3);
    ctx.fillRect(rightSwStart, y, w - rightSwStart, 3);
  }
  // Concrete curb strips
  ctx.fillStyle = '#9aa3af';
  ctx.fillRect(leftSwEnd - 8, 0, 10, h);
  ctx.fillRect(rightSwStart - 2, 0, 10, h);

  // Outer white road edge lines
  const lineW = (0.18 / 15.5) * w;
  ctx.fillStyle = '#d6dce3';
  ctx.fillRect(mapX(-5.35) - lineW * 0.5, 0, lineW, h);
  ctx.fillRect(mapX(4.35) - lineW * 0.5, 0, lineW, h);

  // Center yellow-orange Japanese no-overtaking line (at x = -0.5, dividing outbound & oncoming)
  ctx.fillStyle = '#e59a1a';
  ctx.fillRect(mapX(-0.5) - lineW * 0.65, 0, lineW * 1.3, h);

  // Subtle green roadside school-zone / shoulder strip accent
  ctx.fillStyle = 'rgba(22, 130, 76, 0.35)';
  ctx.fillRect(mapX(-5.82), 0, mapX(-5.38) - mapX(-5.82), h);
  ctx.fillRect(mapX(4.38), 0, mapX(4.82) - mapX(4.38), h);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createRoadRoughness(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgb(220,220,220)';
  ctx.fillRect(0, 0, w, h);

  const mapX = (worldX: number) => ((worldX + 8.375) / 15.5) * w;
  for (const lx of [-3.75, 0, 3.75]) {
    for (const wheelOff of [-0.85, 0.85]) {
      const px = mapX(lx + wheelOff);
      const grad = ctx.createLinearGradient(px - 20, 0, px + 20, 0);
      grad.addColorStop(0, 'rgba(130,130,130,0)');
      grad.addColorStop(0.5, 'rgba(105,105,105,0.85)');
      grad.addColorStop(1, 'rgba(130,130,130,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(px - 20, 0, 40, h);
    }
  }

  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = 150 + Math.floor(Math.random() * 100);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, false, true);
}

export function createRoadNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic pseudo-random porous asphalt aggregate heightfield -> tangent-space normal
  const hMap = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const frac = n - Math.floor(n);
      // Slight tire-rut longitudinal groove smoothness
      const groove = Math.sin((x / size) * Math.PI * 12) * 0.14;
      hMap[y * size + x] = frac * 0.85 + groove;
    }
  }

  const strength = 2.1;
  for (let y = 0; y < size; y++) {
    const yPrev = (y - 1 + size) & (size - 1);
    const yNext = (y + 1) & (size - 1);
    for (let x = 0; x < size; x++) {
      const xPrev = (x - 1 + size) & (size - 1);
      const xNext = (x + 1) & (size - 1);
      const dx = (hMap[y * size + xNext] - hMap[y * size + xPrev]) * strength;
      const dy = (hMap[yNext * size + x] - hMap[yPrev * size + x]) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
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

export function createRampAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#262a31';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 28 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle single-lane wheel track wear
  for (const cx of [size * 0.38, size * 0.62]) {
    const grad = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    grad.addColorStop(0, 'rgba(12,14,18,0)');
    grad.addColorStop(0.5, 'rgba(12,14,18,0.36)');
    grad.addColorStop(1, 'rgba(12,14,18,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 28, 0, 56, size);
  }

  // Crisp left shoulder white edge line
  ctx.fillStyle = '#d4dbe3';
  ctx.fillRect(14, 0, 10, size);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createRampGuideTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Authentic Japanese NEXCO thick closely-spaced dashed lane divider between Lane 0 and decel/accel lane
  ctx.fillStyle = '#e2e8f0';
  for (let y = 12; y < h; y += 64) {
    ctx.fillRect(w - 22, y, 16, 36);
  }

  // Sleek elongated highway directional arrow inside the auxiliary lane
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.beginPath();
  ctx.moveTo(w * 0.44, 76);
  ctx.lineTo(w * 0.61, 168);
  ctx.lineTo(w * 0.51, 168);
  ctx.lineTo(w * 0.51, 412);
  ctx.lineTo(w * 0.37, 412);
  ctx.lineTo(w * 0.37, 168);
  ctx.lineTo(w * 0.27, 168);
  ctx.closePath();
  ctx.fill();

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createGoreChevronTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1f232b';
  ctx.fillRect(0, 0, w, h);

  // Crisp angled NEXCO zebra stripes (導流帯)
  ctx.strokeStyle = '#e5ebf1';
  ctx.lineWidth = 19;
  for (let y = -w; y < h + w; y += 64) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(w - 10, y + w * 0.72);
    ctx.stroke();
  }

  // Crisp outer white chevron boundary lines
  ctx.fillStyle = '#e5ebf1';
  ctx.fillRect(0, 0, 12, h);
  ctx.fillRect(w - 12, 0, 12, h);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createIslandGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2e522d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = 55 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.56)}, ${g}, ${Math.floor(g * 0.48)})`;
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 14, size);
  ctx.fillRect(size - 14, 0, 14, size);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createSaParkingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2c3139';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 35 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  for (let y = 32; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(46, y);
    ctx.lineTo(158, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 4;
  for (let y = 20; y < size; y += 128) {
    ctx.beginPath();
    ctx.moveTo(size - 150, y);
    ctx.lineTo(size - 24, y + 48);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(22, 101, 52, 0.72)';
  ctx.fillRect(0, 0, 38, size);

  ctx.fillStyle = '#e2e8f0';
  for (let y = 16; y < size; y += 64) {
    ctx.fillRect(size * 0.45, y, 5, 30);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createMedianTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#9aa2ab');
  grad.addColorStop(0.55, '#8a929b');
  grad.addColorStop(1, '#6f7780');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle precast concrete micro-grain
  for (let i = 0; i < 1800; i++) {
    const shade = 110 + ((i * 37) % 45);
    ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 4},0.14)`;
    ctx.fillRect((i * 73) % 512, (i * 41) % 256, 2, 2);
  }

  // Vertical concrete form expansion joints
  ctx.strokeStyle = 'rgba(38,44,52,0.48)';
  ctx.lineWidth = 4;
  for (let x = 0; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Lower bevel shadow line & highway amber safety stripe
  ctx.fillStyle = 'rgba(20,24,30,0.22)';
  ctx.fillRect(0, 175, 512, 10);

  ctx.fillStyle = '#c89214';
  ctx.fillRect(0, 214, 512, 16);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createTunnelWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4a5159';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#c7cfd5';
  ctx.fillRect(0, 300, 512, 212);

  ctx.strokeStyle = 'rgba(80,90,100,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 300);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 300; y < 512; y += 35) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(24,28,34,0.3)';
  ctx.fillRect(0, 0, 14, 300);
  ctx.fillRect(256, 0, 14, 300);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, true);
}

export function createContactShadow(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.88)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.48)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}
