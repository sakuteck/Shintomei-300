import * as THREE from 'three';
import { RouteMilestone } from '../constants';
import { configureTexture } from './types';

export function createSpeedLimit300Sign(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 246, 0, Math.PI * 2);
  ctx.fillStyle = '#e5e7eb';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 212, 0, Math.PI * 2);
  ctx.lineWidth = 46;
  ctx.strokeStyle = '#d91c2b';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 175px "Chakra Petch", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('300', size / 2, size / 2 + 4);

  ctx.font = '700 26px "Noto Sans JP", sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('ゲーム内特例', size / 2, size / 2 + 124);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createIcTollSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1280;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  const lanes = [
    { label: '一般', sub: 'PASS / GOAL', bg: '#047857', fg: '#d1fae5' },
    { label: 'ETC / 一般', sub: '兼用レーン', bg: '#0e7490', fg: '#cffafe' },
    { label: 'ETC 専用', sub: 'ノンストップ', bg: '#6d28d9', fg: '#fde047' },
    { label: 'ETC 専用', sub: 'ノンストップ', bg: '#6d28d9', fg: '#fde047' },
  ];

  const laneW = (w - 80) / 4;
  lanes.forEach((lane, idx) => {
    const x = 16 + idx * (laneW + 16);
    ctx.fillStyle = lane.bg;
    ctx.fillRect(x, 22, laneW, h - 44);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.strokeRect(x, 22, laneW, h - 44);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px "Chakra Petch", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lane.label, x + laneW / 2, 98, laneW - 20);

    ctx.fillStyle = lane.fg;
    ctx.font = '700 32px "Noto Sans JP", sans-serif';
    ctx.fillText(lane.sub, x + laneW / 2, 180, laneW - 20);
  });

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createMergeWarningSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 72px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('合流注意 ↗', w / 2, 96);

  ctx.font = '700 36px "Noto Sans JP", sans-serif';
  ctx.fillText('加速車線で十分加速して本線へ', w / 2, 188);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createGoreSplitSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#00683d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = '#fde047';
  ctx.font = '900 84px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('↙ 出口  |  本線 ↑', w / 2, 105);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 36px "Noto Sans JP", sans-serif';
  ctx.fillText('分岐ノーズ（ゼブラ帯進入禁止）', w / 2, 192);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createTunnelNameTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#00683d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 68px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('新東名 トンネル   延長 480m', w / 2, h / 2);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createSaExitSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#00683d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#0284c7';
  ctx.fillRect(36, 36, 172, 92);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(36, 36, 172, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 50px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('出口 ↑', 122, 82);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Noto Sans JP", sans-serif';
  ctx.fillText('本線合流（静岡・名古屋方面）', 236, 84, w - 270);

  ctx.fillStyle = '#fde047';
  ctx.font = '800 40px "Noto Sans JP", sans-serif';
  ctx.fillText('前方加速車線で十分加速して合流 ↗', 44, 190, w - 88);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function createJctRampSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#00683d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#fde047';
  ctx.font = '900 62px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JCT 連絡高架橋   ↑', w / 2, 88);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 42px "Noto Sans JP", sans-serif';
  ctx.fillText('この先 5.0km JCT連絡自動車道コースへ接続', w / 2, 184, w - 70);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, false);
}

export function updateGantrySignForJctBranch(
  canvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture,
  milestone: RouteMilestone,
  remainingM: number,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#005d36';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  ctx.fillStyle = '#004125';
  ctx.fillRect(54, 48, 200, 110);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(54, 48, 200, 110);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(milestone.routeCode, 154, 104);

  ctx.textAlign = 'left';
  ctx.font = '800 68px "Noto Sans JP", sans-serif';
  ctx.fillText(`${milestone.branchNameJa}（連絡道）`, 284, 104, w - 330);

  ctx.fillStyle = '#fde047';
  ctx.font = '800 58px "Noto Sans JP", sans-serif';
  const remKm = (Math.max(0, remainingM) / 1000).toFixed(1);
  ctx.fillText(
    remainingM <= 350
      ? `まもなく ${milestone.nameJa} 5km終点ゲート ↑`
      : `${milestone.nameJa} 連絡道 終点ゲートまで あと ${remKm} km`,
    54,
    255,
    w - 108,
  );

  ctx.fillStyle = '#d1fae5';
  ctx.font = '700 40px "Noto Sans JP", sans-serif';
  ctx.fillText('片側3車線 · 最高速度 300km/h（ゲーム内JCT延長特例）', 54, 345, w - 108);

  for (const ax of [w * 0.25, w * 0.5, w * 0.75]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ax - 16, 405);
    ctx.lineTo(ax + 16, 405);
    ctx.lineTo(ax + 16, 470);
    ctx.lineTo(ax + 42, 470);
    ctx.lineTo(ax, 530);
    ctx.lineTo(ax - 42, 470);
    ctx.lineTo(ax - 16, 470);
    ctx.closePath();
    ctx.fill();
  }

  texture.needsUpdate = true;
}

export function updateGantrySignForMilestone(
  canvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture,
  milestone: RouteMilestone,
  distanceToM: number,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#006e41';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(w * 0.47, 32, 6, h - 64);

  const badgeColor =
    milestone.type === 'sa'
      ? '#0284c7'
      : milestone.type === 'pa'
        ? '#0f766e'
        : milestone.type === 'ic'
          ? '#b45309'
          : '#00492a';
  ctx.fillStyle = badgeColor;
  ctx.fillRect(46, 46, 148, 86);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(46, 46, 148, 86);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(milestone.routeCode, 120, 90);

  ctx.textAlign = 'left';
  ctx.font = '800 58px "Noto Sans JP", sans-serif';
  ctx.fillText(milestone.nameJa, 214, 90, w * 0.46 - 228);

  ctx.fillStyle = '#fde047';
  ctx.font = '800 46px "Noto Sans JP", sans-serif';
  const distStr =
    distanceToM <= 240
      ? milestone.type === 'ic'
        ? '↙ 出口（左へ・ゴール）'
        : milestone.type === 'sa'
          ? '↙ SA入口（減速車線へ）'
          : milestone.type === 'pa'
            ? '↙ PA入口（減速車線へ）'
            : '↙ 分岐（左へ）'
      : `あと ${Math.max(100, Math.round(distanceToM / 50) * 50)}m ↙`;
  ctx.fillText(distStr, 48, 198, w * 0.45 - 60);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 38px "Noto Sans JP", sans-serif';
  const subLabel =
    milestone.type === 'sa' || milestone.type === 'pa' ? milestone.featureJa : milestone.branchNameJa;
  ctx.fillText(subLabel, 48, 290, w * 0.45 - 60);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(320, 378);
  ctx.lineTo(205, 485);
  ctx.lineTo(175, 455);
  ctx.lineTo(165, 525);
  ctx.lineTo(235, 515);
  ctx.lineTo(205, 485);
  ctx.lineTo(345, 405);
  ctx.closePath();
  ctx.fill();

  const rx = w * 0.5;
  ctx.fillStyle = '#00492a';
  ctx.fillRect(rx, 46, 150, 86);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(rx, 46, 150, 86);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('E1A', rx + 75, 90);

  ctx.textAlign = 'left';
  ctx.font = '800 56px "Noto Sans JP", sans-serif';
  ctx.fillText('新東名 本線', rx + 172, 90);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = '700 36px "Noto Sans JP", sans-serif';
  ctx.fillText('現実100-120 / 特例300km/h', rx, 200, w * 0.47);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 56px "Noto Sans JP", sans-serif';
  ctx.fillText(milestone.mainAheadJa, rx, 292, w * 0.47);

  for (const ax of [rx + 185, rx + 470]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ax - 14, 385);
    ctx.lineTo(ax + 14, 385);
    ctx.lineTo(ax + 14, 455);
    ctx.lineTo(ax + 38, 455);
    ctx.lineTo(ax, 518);
    ctx.lineTo(ax - 38, 455);
    ctx.lineTo(ax - 14, 455);
    ctx.closePath();
    ctx.fill();
  }

  texture.needsUpdate = true;
}

export function updateLedBoardCanvas(
  canvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture,
  text: string,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#070a0f';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let x = 0; x < w; x += 10) {
    ctx.fillRect(x, 0, 1, h);
  }
  for (let y = 0; y < h; y += 10) {
    ctx.fillRect(0, y, w, 1);
  }

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#4ade80';
  ctx.font = '800 30px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('道路情報', 32, 42);

  ctx.fillStyle = '#fb923c';
  ctx.font = '800 52px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, w / 2, h / 2 + 20, w - 64);

  texture.needsUpdate = true;
}

export function updateBikeDashCanvas(
  canvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture,
  params: {
    speedKmh: number;
    rpm: number;
    gear: number;
    leanDeg: number;
    throttle?: number;
    brake?: number;
    weatherWarning?: string;
  },
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const vw = 768;
  const vh = 384;
  ctx.save();
  ctx.scale(canvas.width / vw, canvas.height / vh);

  // OLED carbon-glass background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, vh);
  bgGrad.addColorStop(0, '#040914');
  bgGrad.addColorStop(0.55, '#070f21');
  bgGrad.addColorStop(1, '#03060d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, vw, vh);

  // Subtle horizontal scanlines / telemetry texture
  ctx.fillStyle = 'rgba(148, 163, 184, 0.035)';
  for (let y = 8; y < vh - 8; y += 6) {
    ctx.fillRect(8, y, vw - 16, 1);
  }

  // Outer glowing cyan/slate chamfered bezel frame
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, vw - 12, vh - 12);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, vw - 24, vh - 24);

  const rpmClamped = Math.max(0, Math.min(14500, params.rpm));
  const rpmNorm = rpmClamped / 14500;

  // 1. Top Sequential MotoGP Shift-Light LED Bar (10 LEDs)
  const ledCount = 10;
  const ledStartX = 164;
  const ledW = 36;
  const ledGap = 8;
  for (let i = 0; i < ledCount; i++) {
    const threshold = 0.52 + (i / (ledCount - 1)) * 0.42;
    const active = rpmNorm >= threshold;
    const lx = ledStartX + i * (ledW + ledGap);
    const ly = 22;
    const color = i < 4 ? '#22c55e' : i < 7 ? '#f59e0b' : '#ef4444';
    ctx.fillStyle = active ? color : '#111a2c';
    ctx.fillRect(lx, ly, ledW, 14);
    if (active) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(lx + 6, ly + 3, ledW - 12, 5);
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx, ly, ledW, 14);
    }
  }

  // 2. Sweeping MotoGP Curved Arc + Bar Tachometer (0 -> 14.5k RPM)
  const segCount = 30;
  const segStartX = 28;
  const segEndX = 566;
  const segPitch = (segEndX - segStartX) / segCount;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const active = t <= rpmNorm;
    const bend = t < 0.34 ? Math.pow((0.34 - t) / 0.34, 1.55) * 32 : 0;
    const sx = segStartX + i * segPitch;
    const sy = 48 + bend;
    const sh = 46 - bend * 0.22;
    const isRedline = t >= 0.83;
    const isWarn = t >= 0.68 && t < 0.83;

    if (active) {
      ctx.fillStyle = isRedline ? '#ff3b3b' : isWarn ? '#fbbf24' : '#38bdf8';
    } else {
      ctx.fillStyle = isRedline ? 'rgba(153, 27, 27, 0.5)' : '#18243c';
    }
    ctx.fillRect(sx, sy, segPitch - 3.5, sh);

    if (active && Math.abs(t - rpmNorm) < 1 / segCount) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1.5, sy - 5, segPitch - 1, sh + 10);
    }
  }

  // Tachometer x1000 scale labels + bold numeric RPM readout
  ctx.font = '800 20px "Chakra Petch", "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let k = 2; k <= 14; k += 2) {
    const tk = k / 14.5;
    const lx = segStartX + tk * (segEndX - segStartX);
    const bend = tk < 0.34 ? Math.pow((0.34 - tk) / 0.34, 1.55) * 32 : 0;
    ctx.fillStyle = k >= 12 ? '#fca5a5' : '#cbd5e1';
    ctx.fillText(String(k), lx, 98 + bend * 0.72);
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 15px "JetBrains Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('x1000 RPM', 28, 134);

  // 3. Hero Digital Speedometer Readout + High-Contrast Numeric RPM Badge
  const speedText = String(Math.round(Math.abs(params.speedKmh)));
  ctx.save();
  ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 148px "Chakra Petch", "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(speedText, 304, 224);
  ctx.restore();

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 30px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('km/h', 314, 242);

  // High-contrast numeric RPM pill readout
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(312, 254, 178, 34);
  ctx.strokeStyle = rpmNorm >= 0.83 ? '#ef4444' : 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(312, 254, 178, 34);
  ctx.fillStyle = rpmNorm >= 0.83 ? '#fca5a5' : '#f8fafc';
  ctx.font = '800 21px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.round(rpmClamped).toLocaleString()} RPM`, 320, 278);

  // 4. Live Artificial Horizon / Lean Bank Angle Gauge
  const bankCx = 412;
  const bankCy = 180;
  const bankR = 46;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bankCx, bankCy, bankR, Math.PI * 1.12, Math.PI * 1.88);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = 6;
  ctx.stroke();

  const leanClamped = Math.max(-45, Math.min(45, params.leanDeg));
  const leanRad = (leanClamped * Math.PI) / 180;
  if (Math.abs(leanClamped) > 1.2) {
    ctx.beginPath();
    const startA = -Math.PI * 0.5;
    const endA = startA + (leanClamped / 45) * (Math.PI * 0.38);
    ctx.arc(bankCx, bankCy, bankR, Math.min(startA, endA), Math.max(startA, endA));
    ctx.strokeStyle = Math.abs(leanClamped) >= 24 ? '#f59e0b' : '#22d3ee';
    ctx.lineWidth = 7;
    ctx.stroke();
  }

  // Horizon attitude bar inside protractor
  ctx.translate(bankCx, bankCy);
  ctx.rotate(-leanRad);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-9, 0);
  ctx.moveTo(9, 0);
  ctx.lineTo(26, 0);
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const absLean = Math.round(Math.abs(params.leanDeg));
  const leanArrow = params.leanDeg > 1 ? '▶' : params.leanDeg < -1 ? '◀' : '•';
  ctx.fillStyle = absLean >= 20 ? '#fbbf24' : '#e2e8f0';
  ctx.font = '800 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${leanArrow} ${absLean}°`, bankCx, 204);

  // 5. Twin Vertical Telemetry Bars (Throttle / Brake)
  const thrAmt = Math.max(0, Math.min(1, params.throttle ?? 0));
  const brkAmt = Math.max(0, Math.min(1, params.brake ?? 0));
  const meterH = 154;
  const meterY = 132;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(508, meterY, 24, meterH);
  ctx.fillRect(542, meterY, 24, meterH);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(508, meterY, 24, meterH);
  ctx.strokeRect(542, meterY, 24, meterH);

  if (thrAmt > 0.02) {
    const fh = meterH * thrAmt;
    const tGrad = ctx.createLinearGradient(0, meterY + meterH - fh, 0, meterY + meterH);
    tGrad.addColorStop(0, '#4ade80');
    tGrad.addColorStop(1, '#059669');
    ctx.fillStyle = tGrad;
    ctx.fillRect(510, meterY + meterH - fh, 20, fh);
  }
  if (brkAmt > 0.02) {
    const bh = meterH * brkAmt;
    const bGrad = ctx.createLinearGradient(0, meterY + meterH - bh, 0, meterY + meterH);
    bGrad.addColorStop(0, '#fb7185');
    bGrad.addColorStop(1, '#dc2626');
    ctx.fillStyle = bGrad;
    ctx.fillRect(544, meterY + meterH - bh, 20, bh);
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('THR', 520, meterY - 12);
  ctx.fillText('BRK', 554, meterY - 12);

  // 6. Right Gear Indicator Module
  const gx = 590;
  const gy = 48;
  const gw = 152;
  const gh = 240;
  ctx.fillStyle = '#0b1426';
  ctx.fillRect(gx, gy, gw, gh);
  const gearBorderColor = params.gear === -1 ? '#f59e0b' : params.gear === 0 ? '#10b981' : '#38bdf8';
  ctx.strokeStyle = gearBorderColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(gx, gy, gw, gh);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 20px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GEAR', gx + gw * 0.5, gy + 28);

  const gearChar = params.gear === -1 ? 'R' : params.gear === 0 ? 'N' : String(params.gear);
  ctx.save();
  ctx.shadowColor = gearBorderColor;
  ctx.shadowBlur = 16;
  ctx.fillStyle = params.gear === -1 ? '#fbbf24' : params.gear === 0 ? '#34d399' : '#7dd3fc';
  ctx.font = '900 142px "Chakra Petch", "JetBrains Mono", monospace';
  ctx.fillText(gearChar, gx + gw * 0.5, gy + 136);
  ctx.restore();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('QS+ ACTIVE', gx + gw * 0.5, gy + gh - 20);

  // 7. Bottom Telemetry Strip & Weather Alert Pill
  ctx.fillStyle = '#091122';
  ctx.fillRect(16, vh - 58, vw - 32, 42);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, vh - 58, vw - 32, 42);

  ctx.fillStyle = '#10b981';
  ctx.font = '800 22px "Chakra Petch", "JetBrains Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RACE   TC-2   ABS-PRO', 34, vh - 36);

  if (params.weatherWarning) {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.fillRect(420, vh - 52, 316, 30);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(420, vh - 52, 316, 30);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 18px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`⚠ ${params.weatherWarning}`, vw - 32, vh - 36, 300);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('E1A TELEMETRY LINK', vw - 34, vh - 36);
  }

  ctx.restore();
  texture.needsUpdate = true;
}
