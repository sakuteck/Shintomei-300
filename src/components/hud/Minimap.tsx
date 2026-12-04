import React, { useEffect, useRef } from 'react';
import { MinimapData } from '../../types/game';

interface MinimapProps {
  visible: boolean;
  isMobile: boolean;
  dockCollapsed: boolean;
  getMinimapData: (out: MinimapData) => boolean;
}

const STORE_COLORS: Record<0 | 1 | 2 | 3 | 4, { fill: string; stroke: string; short: string }> = {
  0: { fill: 'rgba(16, 185, 129, 0.36)', stroke: '#34d399', short: 'SM' },
  1: { fill: 'rgba(56, 189, 248, 0.36)', stroke: '#38bdf8', short: '24H' },
  2: { fill: 'rgba(251, 146, 60, 0.36)', stroke: '#fb923c', short: '食' },
  3: { fill: 'rgba(250, 204, 21, 0.36)', stroke: '#facc15', short: 'GS' },
  4: { fill: 'rgba(192, 132, 252, 0.36)', stroke: '#c084fc', short: '薬' },
};

function createMinimapBuffer(): MinimapData {
  return {
    activeMode: 'highway',
    speedKmh: 0,
    kilometerPost: 0,
    roadPointCount: 0,
    roadPoints: Array.from({ length: 32 }, () => ({ dx: 0, dz: 0 })),
    trafficCount: 0,
    trafficBlips: Array.from({ length: 56 }, () => ({ dx: 0, dz: 0, kind: 'same' as const })),
    signalCount: 0,
    signals: Array.from({ length: 4 }, () => ({ dx: 0, dz: 0, yawRel: 0 })),
    storeCount: 0,
    stores: Array.from({ length: 12 }, () => ({
      dx: 0,
      dz: 0,
      yawRel: 0,
      halfW: 12,
      halfL: 12,
      type: 0 as const,
    })),
    milestoneLabel: '',
    milestoneDistM: 0,
    milestoneType: null,
    milestoneDx: 0,
    milestoneDz: 0,
    milestoneActive: false,
  };
}

export const Minimap: React.FC<MinimapProps> = ({
  visible,
  isMobile,
  dockCollapsed,
  getMinimapData,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dataRef = useRef<MinimapData>(createMinimapBuffer());

  useEffect(() => {
    if (!visible) return;
    let rafId = 0;
    let lastDrawMs = 0;

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (now - lastDrawMs < 33) return;
      lastDrawMs = now;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const d = dataRef.current;
      if (!getMinimapData(d)) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 152;
      const cssH = canvas.clientHeight || 152;
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const cx = cssW * 0.5;
      const cy = cssH * 0.68;
      const viewRangeM = d.activeMode === 'ic_local' ? 140 : 280;
      const mToPx = (cssH * 0.62) / viewRangeM;

      const toScreenX = (dx: number) => cx + dx * mToPx;
      const toScreenY = (dz: number) => cy - dz * mToPx;

      // Radar background + subtle range rings
      ctx.fillStyle = '#070e1b';
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (const ringM of d.activeMode === 'ic_local' ? [50, 100, 150] : [100, 200, 300]) {
        ctx.beginPath();
        ctx.arc(cx, cy, ringM * mToPx, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cross-streets in IC Local mode
      if (d.activeMode === 'ic_local' && d.signalCount > 0) {
        for (let i = 0; i < d.signalCount; i++) {
          const sig = d.signals[i];
          const sx = toScreenX(sig.dx);
          const sy = toScreenY(sig.dz);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(-sig.yawRel);
          ctx.fillStyle = '#334155';
          const armPx = 190 * mToPx;
          const roadW = Math.max(5, 13.5 * mToPx);
          ctx.fillRect(-armPx, -roadW * 0.5, armPx * 2, roadW);
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-armPx, 0);
          ctx.lineTo(armPx, 0);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Enterable roadside stores in IC Local mode
      if (d.activeMode === 'ic_local' && d.storeCount > 0) {
        for (let i = 0; i < d.storeCount; i++) {
          const st = d.stores[i];
          const sx = toScreenX(st.dx);
          const sy = toScreenY(st.dz);
          const stTheme = STORE_COLORS[st.type];
          const wPx = Math.max(8, st.halfW * 2 * mToPx);
          const lPx = Math.max(7, st.halfL * 2 * mToPx);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(-st.yawRel);
          ctx.fillStyle = stTheme.fill;
          ctx.strokeStyle = stTheme.stroke;
          ctx.lineWidth = 1;
          ctx.fillRect(-wPx * 0.5, -lPx * 0.5, wPx, lPx);
          ctx.strokeRect(-wPx * 0.5, -lPx * 0.5, wPx, lPx);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(stTheme.short, 0, 0);
          ctx.restore();
        }
      }

      // Road polyline
      if (d.roadPointCount > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const roadWidthPx =
          d.activeMode === 'ic_local'
            ? Math.max(7, 15 * mToPx)
            : d.activeMode === 'jct_viaduct'
              ? Math.max(6, 9 * mToPx)
              : Math.max(10, 32 * mToPx);

        ctx.strokeStyle =
          d.activeMode === 'ic_local'
            ? '#3b4a61'
            : d.activeMode === 'jct_branch' || d.activeMode === 'jct_viaduct'
              ? '#164e63'
              : '#334155';
        ctx.lineWidth = roadWidthPx;
        ctx.beginPath();
        for (let i = 0; i < d.roadPointCount; i++) {
          const px = toScreenX(d.roadPoints[i].dx);
          const py = toScreenY(d.roadPoints[i].dz);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Center divider line
        ctx.strokeStyle =
          d.activeMode === 'ic_local'
            ? '#f59e0b'
            : d.activeMode === 'jct_branch' || d.activeMode === 'jct_viaduct'
              ? '#22d3ee'
              : '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < d.roadPointCount; i++) {
          const px = toScreenX(d.roadPoints[i].dx);
          const py = toScreenY(d.roadPoints[i].dz);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Signal intersection markers
      if (d.activeMode === 'ic_local' && d.signalCount > 0) {
        for (let i = 0; i < d.signalCount; i++) {
          const sx = toScreenX(d.signals[i].dx);
          const sy = toScreenY(d.signals[i].dz);
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Surrounding traffic blips
      for (let i = 0; i < d.trafficCount; i++) {
        const tb = d.trafficBlips[i];
        const tx = toScreenX(tb.dx);
        const ty = toScreenY(tb.dz);
        if (tx < -8 || tx > cssW + 8 || ty < -8 || ty > cssH + 8) continue;
        if (tb.kind === 'patrol') {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(tx - 2.3, ty - 2.3, 4.6, 4.6);
        } else if (tb.kind === 'oncoming') {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.beginPath();
          ctx.arc(tx, ty, 2.0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.arc(tx, ty, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Next Milestone marker if in range
      if (d.milestoneActive && d.milestoneType) {
        const mx = Math.max(12, Math.min(cssW - 12, toScreenX(d.milestoneDx)));
        const my = Math.max(22, Math.min(cssH - 22, toScreenY(d.milestoneDz)));
        ctx.fillStyle =
          d.milestoneType === 'jct'
            ? '#22d3ee'
            : d.milestoneType === 'ic'
              ? '#fbbf24'
              : '#34d399';
        ctx.beginPath();
        ctx.moveTo(mx, my - 5);
        ctx.lineTo(mx + 5, my);
        ctx.lineTo(mx, my + 5);
        ctx.lineTo(mx - 5, my);
        ctx.closePath();
        ctx.fill();
      }

      // Player heading arrow at (cx, cy)
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 7);
      ctx.lineTo(cx + 5, cy + 5.5);
      ctx.lineTo(cx, cy + 2.8);
      ctx.lineTo(cx - 5, cy + 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top badge: route mode & KP
      ctx.fillStyle = 'rgba(7, 14, 27, 0.86)';
      ctx.fillRect(0, 0, cssW, 20);
      ctx.fillStyle =
        d.activeMode === 'ic_local'
          ? '#34d399'
          : d.activeMode === 'jct_branch' || d.activeMode === 'jct_viaduct'
            ? '#22d3ee'
            : '#38bdf8';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const modeTag =
        d.activeMode === 'ic_local'
          ? '一般道'
          : d.activeMode === 'jct_viaduct' || d.activeMode === 'jct_branch'
            ? 'JCT'
            : 'E1A';
      ctx.fillText(modeTag, 7, 10);

      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'right';
      ctx.font = '600 10px monospace';
      ctx.fillText(`KP ${d.kilometerPost.toFixed(1)}`, cssW - 7, 10);

      // Bottom footer: next facility distance
      if (d.milestoneLabel) {
        ctx.fillStyle = 'rgba(7, 14, 27, 0.88)';
        ctx.fillRect(0, cssH - 20, cssW, 20);
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'left';
        ctx.font = 'bold 10px sans-serif';
        const shortName =
          d.milestoneLabel.length > 7 ? `${d.milestoneLabel.slice(0, 7)}…` : d.milestoneLabel;
        ctx.fillText(shortName, 7, cssH - 9.5);

        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'right';
        ctx.font = 'bold 10px monospace';
        const distLabel =
          d.milestoneDistM >= 1000
            ? `${(d.milestoneDistM / 1000).toFixed(1)}km`
            : `${d.milestoneDistM}m`;
        ctx.fillText(distLabel, cssW - 7, cssH - 9.5);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [visible, getMinimapData]);

  if (!visible) return null;

  return (
    <div
      className={`fixed z-10 pointer-events-none rounded-xl overflow-hidden border border-slate-700/85 bg-[#070e1b]/95 shadow-xl ${
        isMobile
          ? 'right-2 top-[56px] w-[116px] h-[116px] [@media(max-height:540px)]:w-[100px] [@media(max-height:540px)]:h-[100px]'
          : dockCollapsed
            ? 'left-5 bottom-[72px] w-[152px] h-[152px]'
            : 'left-5 bottom-[154px] w-[152px] h-[152px]'
      }`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};
