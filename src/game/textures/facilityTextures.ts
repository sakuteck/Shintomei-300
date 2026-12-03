import * as THREE from 'three';
import { configureTexture } from './types';

export function createNeopasaFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#292524';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 90, 0, h - 20);
  grad.addColorStop(0, '#fef3c7');
  grad.addColorStop(0.5, '#f59e0b');
  grad.addColorStop(1, '#78350f');
  ctx.fillStyle = grad;
  ctx.fillRect(32, 95, w - 64, h - 125);

  ctx.fillStyle = '#1c1917';
  for (let x = 32; x <= w - 32; x += 64) {
    ctx.fillRect(x, 90, 8, h - 115);
  }
  ctx.fillRect(32, 210, w - 64, 10);

  ctx.fillStyle = '#7c4a2d';
  ctx.fillRect(0, 0, w, 92);
  ctx.fillStyle = '#9a5b37';
  for (let x = 0; x < w; x += 48) {
    ctx.fillRect(x, 0, 3, 92);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createNeopasaSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 72px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEOPASA', w / 2, 92);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 40px "Noto Sans JP", sans-serif';
  ctx.fillText('新東名 サービスエリア · フードコート / 給油', w / 2, 182);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createFacilitySignTexture(
  maxAnisotropy: number,
  bgHex: string,
  accentHex: string,
  title: string,
  subtitle: string,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 66px "Chakra Petch", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, 92, w - 64);

  ctx.fillStyle = accentHex;
  ctx.font = '700 38px "Noto Sans JP", sans-serif';
  ctx.fillText(subtitle, w / 2, 182, w - 64);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createSurugaFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ece3d3';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#b4532a';
  ctx.fillRect(0, 0, w, 64);

  for (let x = 36; x < w - 60; x += 118) {
    const grad = ctx.createLinearGradient(0, 110, 0, h - 20);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.55, '#f59e0b');
    grad.addColorStop(1, '#78350f');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x + 44, 155, 44, Math.PI, 0, false);
    ctx.lineTo(x + 88, h - 18);
    ctx.lineTo(x, h - 18);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createShimizuFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < h; y += 24) {
    ctx.fillRect(0, y, w, 3);
  }

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, w, 84);

  for (let x = 40; x < w - 120; x += 240) {
    const grad = ctx.createLinearGradient(0, 110, 0, h - 18);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.5, '#fbbf24');
    grad.addColorStop(1, '#451a03');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 112, 196, h - 130);
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 8;
    ctx.strokeRect(x, 112, 196, h - 130);
  }

  for (let x = 0; x < w; x += 24) {
    ctx.fillStyle = (x / 24) % 2 === 0 ? '#f8fafc' : '#0f172a';
    ctx.fillRect(x, 76, 24, 14);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createShizuokaFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#23201d';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 80, 0, h - 20);
  grad.addColorStop(0, '#ecfccb');
  grad.addColorStop(0.45, '#fbbf24');
  grad.addColorStop(1, '#422006');
  ctx.fillStyle = grad;
  ctx.fillRect(36, 92, w - 72, h - 116);

  for (let x = 24; x < w - 24; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? '#854d27' : '#a16236';
    ctx.fillRect(x, 56, 14, h - 76);
  }

  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, w, 58);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createKakegawaFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d6d3c9';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#292524';
  ctx.fillRect(0, 0, w, 72);

  const grad = ctx.createLinearGradient(0, 120, 0, h - 24);
  grad.addColorStop(0, '#f0fdf4');
  grad.addColorStop(0.6, '#fde68a');
  grad.addColorStop(1, '#78350f');
  ctx.fillStyle = grad;
  ctx.fillRect(80, 118, 440, h - 140);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 10;
  ctx.strokeRect(80, 118, 440, h - 140);

  ctx.fillStyle = '#e2e8f0';
  for (let x = 580; x < 920; x += 72) {
    ctx.fillRect(x, 140, 56, h - 165);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 8, 154, 40, 90);
    ctx.fillStyle = '#e2e8f0';
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createHamamatsuFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 90, 0, h - 20);
  grad.addColorStop(0, '#e0f2fe');
  grad.addColorStop(0.55, '#fde68a');
  grad.addColorStop(1, '#475569');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 90, w, h - 110);

  const keyW = 48;
  for (let i = 0; i < Math.floor(w / keyW); i++) {
    const x = i * keyW;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, 0, keyW - 4, 150);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + keyW - 4, 0, 4, 150);

    const note = i % 7;
    if (note !== 2 && note !== 6) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + keyW * 0.65, 0, keyW * 0.62, 235);
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}
