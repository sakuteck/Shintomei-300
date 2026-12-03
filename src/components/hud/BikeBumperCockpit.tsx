import React from 'react';
import { ActiveWeather, TelemetrySnapshot } from '../../types/game';

export interface BikeBumperCockpitProps {
  telemetry: TelemetrySnapshot;
  speedRounded: number;
  gearDisplay: string;
  isReverse: boolean;
  gripPct: number;
  compact?: boolean;
}

export const BikeBumperCockpit: React.FC<BikeBumperCockpitProps> = ({
  telemetry,
  speedRounded,
  gearDisplay,
  isReverse,
  gripPct,
  compact = false,
}) => {
  const maxTachRpm = 14500;
  const redlineRpm = 12500;
  const rpmClamped = Math.min(maxTachRpm, Math.max(0, telemetry.rpm));
  const rpmArcPct = (rpmClamped / maxTachRpm) * 100;
  const rpmK = (rpmClamped / 1000).toFixed(1);
  const isRedline = rpmClamped >= redlineRpm;
  const isShiftFlash = rpmClamped >= 13200;

  const speedDialPct = Math.min(100, Math.max(0, (speedRounded / 300) * 100));

  const throttlePct = Math.round(Math.min(1, Math.max(0, telemetry.throttle)) * 100);
  const throttleDeg = Math.round(Math.min(1, Math.max(0, telemetry.throttle)) * 65);
  const isWot = telemetry.throttle >= 0.92;

  const brakeNorm = Math.min(1, Math.max(0, telemetry.brake));
  const brakePct = Math.round(brakeNorm * 100);
  const brakeBarPressure = Math.round(brakeNorm * 125);
  const brakeHeatNorm = Math.min(1, Math.max(0, telemetry.brakeHeat));
  const brakeTempC = Math.round(45 + brakeHeatNorm * 635);

  const leanClamped = Math.max(-52, Math.min(52, telemetry.leanDeg));
  const absLean = Math.round(Math.abs(leanClamped));
  const leanDir = leanClamped > 1 ? '▶' : leanClamped < -1 ? '◀' : '●';

  const gearLabel =
    telemetry.isParked ? 'P' : telemetry.gear === 0 ? 'N' : isReverse ? 'R' : gearDisplay;

  const cx = 116;
  const cy = 96;
  const radius = 78;
  const needleAngleDeg = -210 + (rpmArcPct / 100) * 240;
  const needleRad = (needleAngleDeg * Math.PI) / 180;
  const needleTipX = cx + (radius - 6) * Math.cos(needleRad);
  const needleTipY = cy + (radius - 6) * Math.sin(needleRad);
  const needleTailX = cx - 15 * Math.cos(needleRad);
  const needleTailY = cy - 15 * Math.sin(needleRad);

  const speedAngleDeg = -210 + (speedDialPct / 100) * 240;
  const speedRad = (speedAngleDeg * Math.PI) / 180;
  const speedDotX = cx + 57 * Math.cos(speedRad);
  const speedDotY = cy + 57 * Math.sin(speedRad);

  const ticks = [0, 2, 4, 6, 8, 10, 12, 14];

  return (
    <div
      className={`pointer-events-none select-none flex items-end justify-center ${
        compact ? 'gap-1.5 scale-[0.86] max-[440px]:scale-[0.74] origin-bottom' : 'gap-3'
      }`}
    >
      {/* LEFT MODULE: Brembo Radial Front Brake Lever, Line Pressure & Rotor Heat */}
      <div
        className={`${
          compact ? 'w-[124px] p-2' : 'w-[156px] p-2.5'
        } rounded-2xl bg-[#060a13]/95 border ${
          telemetry.absActive
            ? 'border-red-400 shadow-[0_0_22px_rgba(248,113,113,0.48)]'
            : brakeNorm > 0.08
              ? 'border-rose-500/85 shadow-[0_12px_28px_rgba(0,0,0,0.65)]'
              : 'border-slate-600/75 shadow-[0_12px_28px_rgba(0,0,0,0.65)]'
        } text-slate-100 tabular-nums`}
      >
        <div className="flex items-center justify-between text-[9px] font-bold tracking-wider uppercase text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
            FRONT BRAKE
          </span>
          <span
            className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
              telemetry.absActive
                ? 'bg-red-500 text-white ring-1 ring-red-200'
                : 'bg-slate-800/90 text-slate-500'
            }`}
          >
            ABS
          </span>
        </div>

        <div className="mt-1 flex items-center gap-1.5">
          <svg
            viewBox="0 0 116 64"
            className={`${compact ? 'w-[84px] h-[44px]' : 'w-[106px] h-[54px]'} shrink-0`}
            aria-hidden="true"
          >
            <rect x="83" y="4" width="16" height="12" rx="3" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
            <rect x="85" y="7" width="12" height="6" rx="1.5" fill="#f59e0b" opacity="0.65" />
            <rect x="82" y="18" width="24" height="14" rx="4" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="8" y="42" width="76" height="13" rx="5" fill="#0f172a" stroke="#475569" strokeWidth="1.4" />
            {[16, 24, 32, 40, 48, 56, 64, 72].map((gx) => (
              <line key={gx} x1={gx} y1="43" x2={gx} y2="54" stroke="#334155" strokeWidth="1.5" />
            ))}
            <rect x="2" y="43" width="7" height="11" rx="2" fill="#64748b" />
            <path
              d="M 18 16 Q 13 28 21 38"
              fill="none"
              stroke={brakeNorm > 0.05 ? '#fb7185' : '#334155'}
              strokeWidth="1.5"
              strokeDasharray="2 2"
            />
            <g transform={`rotate(${-brakeNorm * 19} 90 25)`}>
              <path
                d="M 90 21 L 20 14 Q 11 13 11 19 Q 11 23 18 23 L 88 28 Z"
                fill={brakeNorm > 0.15 ? '#e2e8f0' : '#94a3b8'}
                stroke="#f8fafc"
                strokeWidth="1"
              />
              <circle cx="14" cy="18.5" r="4" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
              <circle cx="90" cy="24.5" r="3" fill="#f97316" />
            </g>
          </svg>

          <div className="h-[48px] w-2.5 rounded-full bg-slate-900 border border-slate-700 overflow-hidden flex flex-col justify-end p-[1px]">
            <div
              className={`w-full rounded-full transition-all duration-75 ${
                brakePct > 75 ? 'bg-rose-500' : brakePct > 35 ? 'bg-amber-400' : 'bg-sky-400'
              }`}
              style={{ height: `${brakePct}%` }}
            />
          </div>
        </div>

        <div className="mt-1 flex items-baseline justify-between">
          <span className="font-display-telemetry font-bold text-sm text-rose-300">
            {brakeBarPressure} <span className="text-[9px] text-slate-400 font-normal">bar</span>
          </span>
          <span className="text-[10px] font-bold text-slate-300">{brakePct}%</span>
        </div>

        <div className="mt-1 pt-1 border-t border-slate-800/90">
          <div className="flex items-center justify-between text-[9px] text-slate-400">
            <span>DISC TEMP</span>
            <span
              className={`font-bold ${
                brakeHeatNorm > 0.65
                  ? 'text-orange-400'
                  : brakeHeatNorm > 0.35
                    ? 'text-amber-300'
                    : 'text-slate-300'
              }`}
            >
              {brakeTempC}°C
            </span>
          </div>
          <div className="mt-0.5 h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                brakeHeatNorm > 0.65
                  ? 'bg-gradient-to-r from-amber-500 to-red-500'
                  : brakeHeatNorm > 0.35
                    ? 'bg-amber-400'
                    : 'bg-sky-400/70'
              }`}
              style={{ width: `${Math.max(4, Math.round(brakeHeatNorm * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* CENTER MODULE: MotoGP Carbon-Titanium Dual-Arc Tachometer, Speedometer, Gear & Lean Horizon */}
      <div
        className={`relative overflow-hidden ${
          compact ? 'w-[224px] px-2.5 pt-1.5 pb-2' : 'w-[288px] px-3.5 pt-2 pb-2.5'
        } rounded-2xl bg-[#050811]/95 border border-cyan-500/40 shadow-[0_16px_42px_rgba(0,0,0,0.82),0_0_24px_rgba(14,165,233,0.16)] text-slate-100 tabular-nums`}
      >
        <div className="flex items-center justify-between text-[8px] font-extrabold tracking-[0.2em] uppercase text-cyan-300/80 mb-1">
          <span>E1A HYPER-R</span>
          <span className="text-slate-400">{isRedline ? 'SHIFT!' : speedRounded >= 280 ? 'MAX AERO' : 'RACE TELEMETRY'}</span>
        </div>

        <div className="flex items-center justify-center gap-1 mb-0.5 bg-slate-950/90 border border-slate-800/90 rounded-full px-1.5 py-1">
          {Array.from({ length: 12 }, (_, idx) => {
            const threshold = 38 + idx * 5.1;
            const lit = rpmArcPct >= threshold;
            const colorClass =
              idx >= 9
                ? isShiftFlash
                  ? 'bg-cyan-300 shadow-[0_0_9px_#67e8f9]'
                  : lit
                    ? 'bg-red-500 shadow-[0_0_7px_#ef4444]'
                    : 'bg-slate-800/80'
                : idx >= 5
                  ? lit
                    ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'
                    : 'bg-slate-800/80'
                  : lit
                    ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                    : 'bg-slate-800/80';
            return <span key={idx} className={`h-1.5 flex-1 rounded-full transition-colors ${colorClass}`} />;
          })}
        </div>

        <div className="relative flex flex-col items-center">
          <svg
            viewBox="0 0 232 144"
            className={compact ? 'w-[202px] h-[122px]' : 'w-[258px] h-[148px]'}
            aria-hidden="true"
          >
            <defs>
              <pattern id="bikeCarbonWeave" width="6" height="6" patternUnits="userSpaceOnUse">
                <rect width="6" height="6" fill="#060a14" />
                <path d="M0 0L3 0L3 3L0 3Z M3 3L6 3L6 6L3 6Z" fill="#0d1526" />
              </pattern>
              <linearGradient id="rpmArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="68%" stopColor="#22d3ee" />
                <stop offset="86%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
              <linearGradient id="speedArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="65%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
              <radialGradient id="dialGlow" cx="50%" cy="62%" r="55%">
                <stop
                  offset="0%"
                  stopColor={
                    isRedline ? '#ef4444' : speedRounded >= 240 ? '#0ea5e9' : '#1e293b'
                  }
                  stopOpacity="0.28"
                />
                <stop offset="100%" stopColor="#050811" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx={cx} cy={cy} r="88" fill="url(#bikeCarbonWeave)" stroke="#1e293b" strokeWidth="1.5" />
            <circle cx={cx} cy={cy} r="86" fill="url(#dialGlow)" />
            <circle cx={cx} cy={cy} r="84" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />

            <path
              d="M 48.4 135.0 A 78 78 0 1 1 183.6 135.0"
              fill="none"
              stroke="#141e33"
              strokeWidth="12"
              strokeLinecap="round"
              pathLength="100"
            />
            <path
              d="M 48.4 135.0 A 78 78 0 1 1 183.6 135.0"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="4"
              strokeDasharray="10.4 100"
              strokeDashoffset="-75.8"
              pathLength="100"
              opacity="0.72"
            />
            <path
              d="M 48.4 135.0 A 78 78 0 1 1 183.6 135.0"
              fill="none"
              stroke="#ef4444"
              strokeWidth="5"
              strokeDasharray="14 100"
              strokeDashoffset="-86.2"
              pathLength="100"
              opacity="0.92"
            />
            <path
              d="M 48.4 135.0 A 78 78 0 1 1 183.6 135.0"
              fill="none"
              stroke={isRedline ? '#ef4444' : 'url(#rpmArcGrad)'}
              strokeWidth="9.5"
              strokeLinecap="round"
              strokeDasharray="100"
              strokeDashoffset={100 - rpmArcPct}
              pathLength="100"
            />

            <path
              d="M 66.6 124.5 A 57 57 0 1 1 165.4 124.5"
              fill="none"
              stroke="#0f172a"
              strokeWidth="5"
              strokeLinecap="round"
              pathLength="100"
            />
            <path
              d="M 66.6 124.5 A 57 57 0 1 1 165.4 124.5"
              fill="none"
              stroke={isReverse ? '#fb7185' : 'url(#speedArcGrad)'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="100"
              strokeDashoffset={100 - speedDialPct}
              pathLength="100"
            />
            <circle cx={speedDotX} cy={speedDotY} r="3.4" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.2" />

            {ticks.map((t) => {
              const frac = (t * 1000) / maxTachRpm;
              const ang = ((-210 + frac * 240) * Math.PI) / 180;
              const x1 = cx + 66 * Math.cos(ang);
              const y1 = cy + 66 * Math.sin(ang);
              const x2 = cx + 74 * Math.cos(ang);
              const y2 = cy + 74 * Math.sin(ang);
              const lx = cx + 87 * Math.cos(ang);
              const ly = cy + 87 * Math.sin(ang) + 3;
              return (
                <g key={t}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={t >= 12 ? '#f87171' : '#cbd5e1'}
                    strokeWidth="2"
                  />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    fill={t >= 12 ? '#fca5a5' : '#94a3b8'}
                    fontSize="8.5"
                    fontWeight="800"
                  >
                    {t}
                  </text>
                </g>
              );
            })}

            <line
              x1={needleTailX}
              y1={needleTailY}
              x2={needleTipX}
              y2={needleTipY}
              stroke={isRedline ? '#ff3b30' : '#fb923c'}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <circle cx={cx} cy={cy} r="5.5" fill="#0b1220" stroke="#fb923c" strokeWidth="2" />
            <circle cx={cx} cy={cy} r="2" fill="#f8fafc" />
          </svg>

          <div className={`absolute inset-x-0 ${compact ? 'top-[32px]' : 'top-[40px]'} flex flex-col items-center pointer-events-none`}>
            <div className="text-[9px] font-bold tracking-widest text-cyan-300/85">
              {rpmK}k RPM
            </div>
            <div
              className={`font-display-telemetry font-extrabold ${
                compact ? 'text-[34px]' : 'text-[46px]'
              } leading-none tracking-tight mt-0.5 ${
                isReverse
                  ? 'text-rose-400'
                  : telemetry.isSpeedLimited
                    ? 'text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                    : speedRounded >= 240
                      ? 'text-cyan-200 drop-shadow-[0_0_12px_rgba(34,211,238,0.55)]'
                      : 'text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.22)]'
              }`}
            >
              {speedRounded}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] font-bold tracking-wider text-slate-300">km/h</span>
              <span
                className={`px-2 py-0.2 rounded border font-display-telemetry font-extrabold text-xs ${
                  telemetry.isParked
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                    : isReverse
                      ? 'bg-rose-500/25 border-rose-400 text-rose-300'
                      : 'bg-amber-500/25 border-amber-400 text-amber-300'
                }`}
              >
                {gearLabel}
              </span>
            </div>
          </div>

          <div className="w-full mt-0.5 pt-1 border-t border-slate-800/90 flex items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-1.5">
              <div className="relative w-12 h-5 rounded bg-slate-950 border border-slate-700 overflow-hidden flex items-center justify-center">
                <div
                  className="w-10 h-[2px] bg-cyan-400 transition-transform duration-75"
                  style={{ transform: `rotate(${-leanClamped}deg)` }}
                />
                <span className="absolute w-1.5 h-1.5 rounded-full bg-amber-400" />
              </div>
              <span className="font-bold text-cyan-300">
                {leanDir} {absLean}°
              </span>
            </div>
            <span className="text-[9px] text-slate-400">
              MAX <strong className="text-slate-100">{Math.round(telemetry.maxSpeedKmh)}</strong> km/h
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT MODULE: Ride-by-Wire Throttle Grip Twist, TPS % & WOT */}
      <div
        className={`${
          compact ? 'w-[122px] p-2' : 'w-[152px] p-2.5'
        } rounded-2xl bg-[#070b14]/92 border ${
          isWot
            ? 'border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
            : telemetry.throttle > 0.08
              ? 'border-emerald-400/80 shadow-xl'
              : 'border-slate-700/85 shadow-xl'
        } text-slate-100 tabular-nums`}
      >
        <div className="flex items-center justify-between text-[9px] font-bold tracking-wider uppercase text-slate-400">
          <span>THROTTLE</span>
          <span
            className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
              isWot
                ? 'bg-amber-400 text-slate-950'
                : telemetry.slipstreamActive
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800/90 text-slate-500'
            }`}
          >
            {isWot ? 'WOT' : telemetry.slipstreamActive ? 'SLIP' : 'RBW'}
          </span>
        </div>

        <div className="mt-1 flex items-center gap-1.5">
          <div className="h-[48px] w-2.5 rounded-full bg-slate-900 border border-slate-700 overflow-hidden flex flex-col justify-end p-[1px]">
            <div
              className={`w-full rounded-full transition-all duration-75 ${
                isWot
                  ? 'bg-amber-400'
                  : throttlePct > 55
                    ? 'bg-cyan-400'
                    : 'bg-emerald-400'
              }`}
              style={{ height: `${throttlePct}%` }}
            />
          </div>

          <svg
            viewBox="0 0 116 64"
            className={`${compact ? 'w-[82px] h-[44px]' : 'w-[104px] h-[54px]'} shrink-0`}
            aria-hidden="true"
          >
            <rect x="4" y="20" width="16" height="24" rx="4" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
            <circle cx="12" cy="27" r="2.5" fill="#ef4444" />
            <rect x="9" y="34" width="6" height="6" rx="1.5" fill="#475569" />

            <rect x="20" y="24" width="44" height="16" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="1.3" />
            {[0, 1, 2, 3, 4].map((idx) => {
              const yPos = 26 + ((idx * 3.2 + telemetry.throttle * 6.5) % 12);
              return (
                <line
                  key={idx}
                  x1="24"
                  y1={yPos}
                  x2="60"
                  y2={yPos}
                  stroke={telemetry.throttle > 0.1 ? '#34d399' : '#334155'}
                  strokeWidth="1.3"
                  opacity="0.75"
                />
              );
            })}
            <rect x="64" y="25" width="6" height="14" rx="2" fill="#94a3b8" />

            <circle cx="92" cy="32" r="21" fill="#0b1220" stroke="#334155" strokeWidth="3" />
            <path
              d="M 92 11 A 21 21 0 0 0 71 32"
              fill="none"
              stroke={isWot ? '#fbbf24' : '#34d399'}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="100"
              strokeDashoffset={100 - throttlePct}
              pathLength="100"
            />
            <g transform={`rotate(${-throttleDeg} 92 32)`}>
              <line
                x1="92"
                y1="32"
                x2="92"
                y2="13"
                stroke={isWot ? '#fbbf24' : '#38bdf8'}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="92" cy="32" r="4.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
            </g>
          </svg>
        </div>

        <div className="mt-1 flex items-baseline justify-between">
          <span
            className={`font-display-telemetry font-bold text-sm ${
              isWot ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {throttlePct}% <span className="text-[9px] text-slate-400 font-normal">TPS</span>
          </span>
          <span className="text-[10px] font-bold text-slate-300">{throttleDeg}°</span>
        </div>

        <div className="mt-1 pt-1 border-t border-slate-800/90 flex items-center justify-between text-[9px]">
          <span className={gripPct < 80 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
            GRIP {gripPct}%
          </span>
          <span
            className={`font-bold ${
              telemetry.isSpeedLimited
                ? 'text-amber-400'
                : telemetry.activeWeather === ActiveWeather.Rain
                  ? 'text-sky-300'
                  : 'text-emerald-300'
            }`}
          >
            {telemetry.isSpeedLimited
              ? '300 LIMIT'
              : telemetry.activeWeather === ActiveWeather.Rain
                ? 'WET MAP'
                : 'RACE MAP'}
          </span>
        </div>
      </div>
    </div>
  );
};
