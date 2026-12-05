import React, { useEffect, useRef } from 'react';
import { ActiveWeather, MinimapData, MinimapPoint } from '../../types/game';

interface MinimapProps {
  visible: boolean;
  isMobile: boolean;
  dockCollapsed: boolean;
  getMinimapData: (out: MinimapData) => boolean;
}

const STORE_COLORS: Record<0 | 1 | 2 | 3 | 4, { fill: string; stroke: string; short: string }> = {
  0: { fill: 'rgba(16, 185, 129, 0.42)', stroke: '#34d399', short: 'SM' },
  1: { fill: 'rgba(56, 189, 248, 0.42)', stroke: '#38bdf8', short: '24H' },
  2: { fill: 'rgba(251, 146, 60, 0.42)', stroke: '#fb923c', short: '食' },
  3: { fill: 'rgba(250, 204, 21, 0.42)', stroke: '#facc15', short: 'GS' },
  4: { fill: 'rgba(192, 132, 252, 0.42)', stroke: '#c084fc', short: '薬' },
};

const HOUSE_ROOF_COLORS = ['#c26444', '#64748b', '#cbd5e1', '#8b7355'] as const;
const CITY_TOWER_COLORS = ['#60a5fa', '#93c5fd', '#cbd5e1', '#788799'] as const;

function segHash(segId: number, salt: number): number {
  const x = Math.sin(segId * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function createMinimapBuffer(): MinimapData {
  return {
    activeMode: 'highway',
    activeWeather: ActiveWeather.Clear,
    viewRangeM: 1650,
    speedKmh: 0,
    kilometerPost: 0,
    roadPointCount: 0,
    roadPoints: Array.from({ length: 72 }, () => ({
      dx: 0,
      dz: 0,
      rx: 1,
      rz: 0,
      s: 0,
      urban: 0,
      inTunnel: false,
      suruga: 0,
      leftHill: 0,
      rightHill: 0,
      outerX: -8.4,
    })),
    altRoadPointCount: 0,
    altRoadPoints: Array.from({ length: 48 }, () => ({ dx: 0, dz: 0 })),
    trafficCount: 0,
    trafficBlips: Array.from({ length: 72 }, () => ({ dx: 0, dz: 0, kind: 'same' as const })),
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
    milestoneMarkersCount: 0,
    milestoneMarkers: Array.from({ length: 6 }, () => ({
      dx: 0,
      dz: 0,
      type: 'sa' as const,
      shortName: '',
      distM: 0,
    })),
    fujiActive: false,
    fujiDx: 0,
    fujiDz: 0,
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
      const cssW = canvas.clientWidth || 196;
      const cssH = canvas.clientHeight || 196;
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const cx = cssW * 0.5;
      const cy = cssH * 0.72;
      const viewRangeM = d.viewRangeM || (d.activeMode === 'ic_local' ? 450 : 1650);
      const mToPx = (cssH * 0.65) / viewRangeM;
      const isIcLocal = d.activeMode === 'ic_local';
      const isNight = d.activeWeather === ActiveWeather.Night;
      const isRain = d.activeWeather === ActiveWeather.Rain;
      const isSunset = d.activeWeather === ActiveWeather.Sunset;

      const toScreenX = (dx: number) => cx + dx * mToPx;
      const toScreenY = (dz: number) => cy - dz * mToPx;

      // 1. Base cartographic scenery canvas (tinted by weather while preserving bright landscape readability)
      ctx.fillStyle = isNight ? '#11261b' : isRain ? '#152e23' : isSunset ? '#1e3821' : '#183a23';
      ctx.fillRect(0, 0, cssW, cssH);

      // Helper for seamless terrain strip quads along road corridor
      const fillCorridorQuad = (
        p0: MinimapPoint,
        p1: MinimapPoint,
        latStart: number,
        latEnd: number,
        color: string,
      ) => {
        const fdx = (p1.dx - p0.dx) * 0.06;
        const fdz = (p1.dz - p0.dz) * 0.06;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(toScreenX(p0.dx + p0.rx * latStart), toScreenY(p0.dz + p0.rz * latStart));
        ctx.lineTo(toScreenX(p0.dx + p0.rx * latEnd), toScreenY(p0.dz + p0.rz * latEnd));
        ctx.lineTo(
          toScreenX(p1.dx + fdx + p1.rx * latEnd),
          toScreenY(p1.dz + fdz + p1.rz * latEnd),
        );
        ctx.lineTo(
          toScreenX(p1.dx + fdx + p1.rx * latStart),
          toScreenY(p1.dz + fdz + p1.rz * latStart),
        );
        ctx.closePath();
        ctx.fill();
      };

      // 2. Scenery Bands: Mountains, Tea Fields, Suruga Bay Ocean, Urban Districts & Tunnels
      if (d.roadPointCount > 1) {
        const outerExtent = isIcLocal ? 520 : 1650;
        const urbanSpan = isIcLocal ? 65 : 275;
        const stepUnit = isIcLocal ? 20 : 45;

        // Layer 2a: Regional elevation, ocean & urban ground zones
        for (let i = 0; i < d.roadPointCount - 1; i++) {
          const p0 = d.roadPoints[i];
          const p1 = d.roadPoints[i + 1];

          // Left side terrain
          if (p0.suruga > 0.06 || p1.suruga > 0.06) {
            fillCorridorQuad(p0, p1, -18, -78, '#1d6b34'); // Lush coastal terrace edge
            fillCorridorQuad(p0, p1, -78, -260, '#0284c7'); // Suruga Bay shallow turquoise
            fillCorridorQuad(p0, p1, -260, -outerExtent, '#075985'); // Deep Suruga Bay ocean
          } else if (p0.urban > 0.25) {
            fillCorridorQuad(p0, p1, -14, -urbanSpan, isNight ? '#242e3d' : '#2d3748');
            fillCorridorQuad(p0, p1, -urbanSpan, -outerExtent, isNight ? '#15291f' : '#1b3e28');
          } else if (p0.inTunnel) {
            fillCorridorQuad(p0, p1, -10, -480, isNight ? '#2f2d2a' : '#3d3934');
            fillCorridorQuad(p0, p1, -480, -outerExtent, '#1d3627');
          } else {
            const leftCol =
              p0.leftHill > 12
                ? isNight
                  ? '#1a3827'
                  : '#224a30'
                : p0.leftHill > 5.5
                  ? isNight
                    ? '#1b4428'
                    : '#266134'
                  : isNight
                    ? '#173b24'
                    : '#1f532c';
            fillCorridorQuad(p0, p1, -14, -outerExtent, leftCol);
          }

          // Right side terrain
          if (p0.urban > 0.25) {
            fillCorridorQuad(p0, p1, 20, urbanSpan, isNight ? '#242e3d' : '#2d3748');
            fillCorridorQuad(p0, p1, urbanSpan, outerExtent, isNight ? '#15291f' : '#1b3e28');
          } else if (p0.inTunnel) {
            fillCorridorQuad(p0, p1, 18, 480, isNight ? '#2f2d2a' : '#3d3934');
            fillCorridorQuad(p0, p1, 480, outerExtent, '#1d3627');
          } else {
            const rightCol =
              p0.rightHill > 12
                ? isNight
                  ? '#1a3827'
                  : '#224a30'
                : p0.rightHill > 5.5
                  ? isNight
                    ? '#1b4428'
                    : '#266134'
                  : isNight
                    ? '#173b24'
                    : '#1f532c';
            fillCorridorQuad(p0, p1, 20, outerExtent, rightCol);
          }

          // Tunnel mountain saddle bridging right across the highway
          if (p0.inTunnel) {
            fillCorridorQuad(p0, p1, -45, 65, isNight ? '#373430' : '#4a453f');
          }

          // SA / PA / IC widened apron & park garden strip
          if (!isIcLocal && p0.outerX < -13.5) {
            fillCorridorQuad(p0, p1, p0.outerX, -8.5, '#526075');
            fillCorridorQuad(p0, p1, p0.outerX - 28, p0.outerX, '#22c55e');
          }
        }

        // Layer 2b: World-locked scenery details (trees, tea rows, city buildings, suburban houses)
        for (let i = 0; i < d.roadPointCount - 1; i++) {
          const p0 = d.roadPoints[i];
          const p1 = d.roadPoints[i + 1];
          const segId = Math.round(p0.s / stepUnit);
          const fdx = p1.dx - p0.dx;
          const fdz = p1.dz - p0.dz;

          if (isIcLocal) {
            // Green woodland groves outside the residential avenue
            for (const side of [-1, 1] as const) {
              const h1 = segHash(segId, side < 0 ? 1 : 2);
              const treeLat = side * (62 + h1 * 95);
              const tx = toScreenX(p0.dx + fdx * 0.5 + p0.rx * treeLat);
              const ty = toScreenY(p0.dz + fdz * 0.5 + p0.rz * treeLat);
              if (tx >= -8 && tx <= cssW + 8 && ty >= -8 && ty <= cssH + 8) {
                ctx.fillStyle = h1 > 0.5 ? '#15803d' : '#166534';
                ctx.beginPath();
                ctx.arc(tx, ty, 3.2 + h1 * 2.4, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // World-locked suburban houses flanking the IC local road (skipping signals & store bays)
            const u = p0.s;
            const nearSig =
              Math.abs(u - 330) < 34 || Math.abs(u - 670) < 34 || Math.abs(u - 1000) < 34;
            if (!nearSig && u > 18 && u < 980) {
              for (const side of [-1, 1] as const) {
                const h = segHash(segId, side < 0 ? 7 : 13);
                const hLat = side * (22 + h * 14);
                const hx = toScreenX(p0.dx + fdx * 0.45 + p0.rx * hLat);
                const hy = toScreenY(p0.dz + fdz * 0.45 + p0.rz * hLat);
                if (hx < -6 || hx > cssW + 6 || hy < -6 || hy > cssH + 6) continue;
                ctx.fillStyle = HOUSE_ROOF_COLORS[Math.abs(segId + (side < 0 ? 1 : 2)) % 4];
                ctx.fillRect(hx - 2.1, hy - 2.1, 4.2, 4.2);
              }
            }
          } else if (p0.urban > 0.28 && !p0.inTunnel) {
            // World-locked urban skyscraper & apartment footprints
            for (const side of [-1, 1] as const) {
              if (side < 0 && p0.suruga > 0.1) continue;
              for (let b = 0; b < 2; b++) {
                const h = segHash(segId, (side < 0 ? 10 : 20) + b);
                if (h < 0.25) continue;
                const bLat = side * (55 + b * 75 + h * 48);
                const bx = toScreenX(p0.dx + fdx * (0.25 + b * 0.45) + p0.rx * bLat);
                const by = toScreenY(p0.dz + fdz * (0.25 + b * 0.45) + p0.rz * bLat);
                if (bx < -8 || bx > cssW + 8 || by < -8 || by > cssH + 8) continue;
                const bw = 2.6 + (h * 3.1);
                ctx.fillStyle = CITY_TOWER_COLORS[Math.abs(segId + b + (side < 0 ? 0 : 2)) % 4];
                ctx.fillRect(bx - bw * 0.5, by - bw * 0.5, bw, bw);
              }
            }
          } else if (!p0.inTunnel) {
            // Tea-field sunlit green stripes & forest clusters along rural mountain highway
            for (const side of [-1, 1] as const) {
              if (side < 0 && p0.suruga > 0.08) continue;
              const h1 = segHash(segId, side < 0 ? 31 : 47);
              const h2 = segHash(segId, side < 0 ? 59 : 71);

              // Lush Shizuoka tea terrace strip
              if (h1 > 0.32) {
                const tLat = side * (48 + h1 * 120);
                const tx = toScreenX(p0.dx + fdx * 0.5 + p0.rx * tLat);
                const ty = toScreenY(p0.dz + fdz * 0.5 + p0.rz * tLat);
                if (tx >= -12 && tx <= cssW + 12 && ty >= -12 && ty <= cssH + 12) {
                  ctx.fillStyle = '#2e7d3b';
                  ctx.beginPath();
                  ctx.arc(tx, ty, 3.6 + h1 * 4.5, 0, Math.PI * 2);
                  ctx.fill();
                }
              }

              // Deep pine / broadleaf forest canopy cluster
              const fLat = side * (165 + h2 * 290);
              const fx = toScreenX(p0.dx + fdx * 0.4 + p0.rx * fLat);
              const fy = toScreenY(p0.dz + fdz * 0.4 + p0.rz * fLat);
              if (fx >= -12 && fx <= cssW + 12 && fy >= -12 && fy <= cssH + 12) {
                ctx.fillStyle = h2 > 0.5 ? '#14532d' : '#166534';
                ctx.beginPath();
                ctx.arc(fx, fy, 4.2 + h2 * 5.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }
      }

      // Subtle radar distance rings
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.lineWidth = 0.85;
      for (const ringM of isIcLocal ? [150, 300, 450] : [500, 1000, 1500]) {
        ctx.beginPath();
        ctx.arc(cx, cy, ringM * mToPx, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cross-streets in IC Local mode
      if (isIcLocal && d.signalCount > 0) {
        for (let i = 0; i < d.signalCount; i++) {
          const sig = d.signals[i];
          const sx = toScreenX(sig.dx);
          const sy = toScreenY(sig.dz);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(-sig.yawRel);
          ctx.fillStyle = '#475569';
          const armPx = 420 * mToPx;
          const roadW = Math.max(5.5, 13.5 * mToPx);
          ctx.fillRect(-armPx, -roadW * 0.5, armPx * 2, roadW);
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-armPx, 0);
          ctx.lineTo(armPx, 0);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Enterable roadside stores in IC Local mode
      if (isIcLocal && d.storeCount > 0) {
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
          ctx.font = 'bold 7.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(stTheme.short, 0, 0);
          ctx.restore();
        }
      }

      // Underlying mainline highway when driving on JCT Viaduct
      if (d.activeMode === 'jct_viaduct' && d.altRoadPointCount > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        for (let i = 0; i < d.altRoadPointCount; i++) {
          const px = toScreenX(d.altRoadPoints[i].dx);
          const py = toScreenY(d.altRoadPoints[i].dz);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }

      // Main Expressway / Local Avenue Polyline
      if (d.roadPointCount > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Oncoming 3-lane carriageway (offset right by +16.3m)
        if (!isIcLocal && d.activeMode !== 'jct_viaduct') {
          ctx.strokeStyle = '#3b4a61';
          ctx.lineWidth = Math.max(3.4, 14 * mToPx);
          ctx.beginPath();
          for (let i = 0; i < d.roadPointCount; i++) {
            const p = d.roadPoints[i];
            const px = toScreenX(p.dx + p.rx * 16.3);
            const py = toScreenY(p.dz + p.rz * 16.3);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // Downbound carriageway
        const roadWidthPx = isIcLocal
          ? Math.max(6.2, 15 * mToPx)
          : d.activeMode === 'jct_viaduct'
            ? Math.max(4.6, 10 * mToPx)
            : Math.max(4.8, 16 * mToPx);

        ctx.strokeStyle = isIcLocal
          ? '#475569'
          : d.activeMode === 'jct_branch' || d.activeMode === 'jct_viaduct'
            ? '#0e7490'
            : '#475569';
        ctx.lineWidth = roadWidthPx;
        ctx.beginPath();
        for (let i = 0; i < d.roadPointCount; i++) {
          const px = toScreenX(d.roadPoints[i].dx);
          const py = toScreenY(d.roadPoints[i].dz);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Centerline / Route Accent
        ctx.strokeStyle = isIcLocal
          ? '#f59e0b'
          : d.activeMode === 'jct_branch' || d.activeMode === 'jct_viaduct'
            ? '#22d3ee'
            : '#cbd5e1';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let i = 0; i < d.roadPointCount; i++) {
          const px = toScreenX(d.roadPoints[i].dx);
          const py = toScreenY(d.roadPoints[i].dz);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Tunnel pass highlights (amber lit road tube inside mountains)
        if (!isIcLocal) {
          ctx.save();
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([4, 3]);
          let inSeg = false;
          ctx.beginPath();
          for (let i = 0; i < d.roadPointCount; i++) {
            const p = d.roadPoints[i];
            const px = toScreenX(p.dx);
            const py = toScreenY(p.dz);
            if (p.inTunnel) {
              if (!inSeg) {
                ctx.moveTo(px, py);
                inSeg = true;
              } else {
                ctx.lineTo(px, py);
              }
            } else {
              inSeg = false;
            }
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      // Signal intersection dots
      if (isIcLocal && d.signalCount > 0) {
        for (let i = 0; i < d.signalCount; i++) {
          const sx = toScreenX(d.signals[i].dx);
          const sy = toScreenY(d.signals[i].dz);
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(sx, sy, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Surrounding traffic blips
      for (let i = 0; i < d.trafficCount; i++) {
        const tb = d.trafficBlips[i];
        const tx = toScreenX(tb.dx);
        const ty = toScreenY(tb.dz);
        if (tx < -6 || tx > cssW + 6 || ty < 18 || ty > cssH - 18) continue;
        if (tb.kind === 'patrol') {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(tx - 2.1, ty - 2.1, 4.2, 4.2);
        } else if (tb.kind === 'oncoming') {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.88)';
          ctx.beginPath();
          ctx.arc(tx, ty, 1.7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.arc(tx, ty, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Multiple upcoming SA / PA / IC / JCT facility badges across wide range
      for (let i = 0; i < d.milestoneMarkersCount; i++) {
        const mk = d.milestoneMarkers[i];
        const mx = Math.max(14, Math.min(cssW - 14, toScreenX(mk.dx)));
        const my = Math.max(26, Math.min(cssH - 26, toScreenY(mk.dz)));
        const col =
          mk.type === 'jct'
            ? '#22d3ee'
            : mk.type === 'ic'
              ? '#fbbf24'
              : mk.type === 'sa'
                ? '#34d399'
                : '#2dd4bf';
        ctx.fillStyle = col;
        ctx.strokeStyle = '#070e1b';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(mx, my - 4.8);
        ctx.lineTo(mx + 4.8, my);
        ctx.lineTo(mx, my + 4.8);
        ctx.lineTo(mx - 4.8, my);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!isMobile && mk.shortName) {
          const lbl = mk.shortName.length > 7 ? `${mk.shortName.slice(0, 7)}` : mk.shortName;
          ctx.font = 'bold 8.5px sans-serif';
          const alignLeft = mx < cssW * 0.56;
          ctx.textAlign = alignLeft ? 'left' : 'right';
          ctx.textBaseline = 'middle';
          const lx = alignLeft ? mx + 7 : mx - 7;
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = 'rgba(7, 14, 27, 0.9)';
          ctx.strokeText(lbl, lx, my);
          ctx.fillStyle = col;
          ctx.fillText(lbl, lx, my);
        }
      }

      // Mt. Fuji Landmark Icon when visible in sky/horizon
      if (d.fujiActive) {
        const fx = Math.max(20, Math.min(cssW - 20, toScreenX(d.fujiDx)));
        const fy = Math.max(30, Math.min(cssH - 34, toScreenY(d.fujiDz)));
        // Volcano slope (royal indigo-blue)
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.moveTo(fx - 9, fy + 4);
        ctx.lineTo(fx - 3.2, fy - 4.5);
        ctx.lineTo(fx + 3.2, fy - 4.5);
        ctx.lineTo(fx + 9, fy + 4);
        ctx.closePath();
        ctx.fill();
        // Snow cap
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(fx - 4.8, fy - 1.5);
        ctx.lineTo(fx - 3.2, fy - 4.5);
        ctx.lineTo(fx + 3.2, fy - 4.5);
        ctx.lineTo(fx + 4.8, fy - 1.5);
        ctx.lineTo(fx + 2.0, fy - 0.5);
        ctx.lineTo(fx, fy - 1.8);
        ctx.lineTo(fx - 2.0, fy - 0.5);
        ctx.closePath();
        ctx.fill();

        if (!isMobile) {
          ctx.font = 'bold 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = 'rgba(7, 14, 27, 0.9)';
          ctx.strokeText('富士山', fx, fy + 5);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillText('富士山', fx, fy + 5);
        }
      }

      // Player heading arrow at (cx, cy)
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 7.5);
      ctx.lineTo(cx + 5.2, cy + 5.5);
      ctx.lineTo(cx, cy + 2.6);
      ctx.lineTo(cx - 5.2, cy + 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top badge: route mode & KP
      ctx.fillStyle = 'rgba(7, 14, 27, 0.86)';
      ctx.fillRect(0, 0, cssW, 20);
      ctx.fillStyle = isIcLocal
        ? '#34d399'
        : d.activeMode === 'jct_branch' || d.activeMode === 'jct_viaduct'
          ? '#22d3ee'
          : '#38bdf8';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const modeTag = isIcLocal
        ? '一般道'
        : d.activeMode === 'jct_viaduct' || d.activeMode === 'jct_branch'
          ? 'JCT'
          : 'E1A';
      ctx.fillText(modeTag, 7, 10);

      // Compact scale indicator in top-center
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'center';
      ctx.font = '600 9px monospace';
      ctx.fillText(isIcLocal ? '450m' : '1.6km', cssW * 0.5, 10);

      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'right';
      ctx.font = '600 10px monospace';
      ctx.fillText(`KP ${d.kilometerPost.toFixed(1)}`, cssW - 7, 10);

      // Scenery color legend micro-pills at bottom-left above footer (desktop)
      if (!isMobile) {
        const ly = cssH - 25;
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const items: readonly [string, string][] = isIcLocal
          ? [
              ['#15803d', '森'],
              ['#c26444', '家'],
              ['#34d399', '店'],
            ]
          : [
              ['#266134', '山緑'],
              ['#0284c7', '海'],
              ['#60a5fa', '街'],
              ['#f59e0b', '洞'],
            ];
        let lx = 6;
        for (const [dotCol, txt] of items) {
          ctx.fillStyle = 'rgba(7, 14, 27, 0.72)';
          ctx.fillRect(lx - 2, ly - 5.5, 24, 11);
          ctx.fillStyle = dotCol;
          ctx.fillRect(lx, ly - 2.5, 5, 5);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillText(txt, lx + 6.5, ly);
          lx += 26;
        }
      }

      // Bottom footer: next facility distance
      if (d.milestoneLabel) {
        ctx.fillStyle = 'rgba(7, 14, 27, 0.88)';
        ctx.fillRect(0, cssH - 20, cssW, 20);
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 10px sans-serif';
        const maxChars = isMobile ? 6 : 9;
        const shortName =
          d.milestoneLabel.length > maxChars
            ? `${d.milestoneLabel.slice(0, maxChars)}…`
            : d.milestoneLabel;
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
  }, [visible, isMobile, getMinimapData]);

  if (!visible) return null;

  return (
    <div
      className={`fixed z-10 pointer-events-none rounded-xl overflow-hidden border border-slate-700/85 bg-[#070e1b]/95 shadow-xl ${
        isMobile
          ? 'right-2 top-[56px] w-[130px] h-[130px] [@media(max-height:540px)]:w-[108px] [@media(max-height:540px)]:h-[108px]'
          : dockCollapsed
            ? 'left-5 bottom-[72px] w-[196px] h-[196px]'
            : 'left-5 bottom-[154px] w-[196px] h-[196px]'
      }`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};
