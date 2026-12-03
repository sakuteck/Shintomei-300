import React from 'react';
import { Zap } from 'lucide-react';
import { InputState, TelemetrySnapshot } from '../../types/game';

export interface MobileControlsBarProps {
  telemetry: TelemetrySnapshot;
  isRunning: boolean;
  gyroEnabled: boolean;
  speedRounded: number;
  gearDisplay: string;
  gearBadgeLabel: string;
  isReverse: boolean;
  onTouchInput: (partial: Partial<InputState>) => void;
}

export const MobileControlsBar: React.FC<MobileControlsBarProps> = ({
  telemetry,
  isRunning,
  gyroEnabled,
  speedRounded,
  gearDisplay,
  gearBadgeLabel,
  isReverse,
  onTouchInput,
}) => {
  return (
    <div className="relative flex items-end justify-between gap-2 pb-0.5">
      {/* Mobile Bottom-Left: Ergonomic Steering Pads */}
      <div className="pointer-events-auto flex flex-col gap-1.5">
        {isRunning && (
          <div className="flex items-center gap-2 touch-none select-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onTouchInput({ left: true });
              }}
              onPointerUp={() => onTouchInput({ left: false })}
              onPointerCancel={() => onTouchInput({ left: false })}
              aria-label="左へステア"
              className="w-16 h-16 landscape:w-16 landscape:h-13 rounded-2xl bg-[#0b1322]/85 border-2 border-slate-600/80 active:border-amber-400 active:bg-amber-500 active:text-slate-950 text-white font-bold text-2xl shadow-xl touch-none select-none flex items-center justify-center"
            >
              ←
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onTouchInput({ right: true });
              }}
              onPointerUp={() => onTouchInput({ right: false })}
              onPointerCancel={() => onTouchInput({ right: false })}
              aria-label="右へステア"
              className="w-16 h-16 landscape:w-16 landscape:h-13 rounded-2xl bg-[#0b1322]/85 border-2 border-slate-600/80 active:border-amber-400 active:bg-amber-500 active:text-slate-950 text-white font-bold text-2xl shadow-xl touch-none select-none flex items-center justify-center"
            >
              →
            </button>
          </div>
        )}
        <div className="text-[10px] text-slate-300 bg-[#090f1a]/82 border border-slate-800 rounded-lg px-2 py-0.5 w-fit tabular-nums landscape:hidden">
          {gyroEnabled ? '傾きステア ON · 走行 ' : '走行 '}
          {telemetry.distanceKm.toFixed(1)} km · {telemetry.score.toLocaleString()} pts
        </div>
      </div>

      {/* Mobile Landscape Bottom-Center: Sleek Single-Line Speedometer Bar */}
      <div className="hidden landscape:flex items-baseline gap-3 bg-[#090f1a]/84 border border-slate-700/80 rounded-xl px-3.5 py-1.5 shadow-xl tabular-nums mb-0.5">
        <div className="flex items-baseline gap-1">
          <span
            className={`font-display-telemetry font-bold text-2xl leading-none ${
              isReverse
                ? 'text-rose-400'
                : telemetry.isSpeedLimited
                  ? 'text-amber-400'
                  : speedRounded >= 240
                    ? 'text-sky-300'
                    : 'text-white'
            }`}
          >
            {speedRounded}
          </span>
          <span className="text-[10px] text-slate-400">km/h</span>
        </div>
        <div
          className={`font-display-telemetry font-bold text-sm ${
            telemetry.isParked ? 'text-emerald-400' : isReverse ? 'text-rose-400' : 'text-amber-400'
          }`}
        >
          {gearBadgeLabel}
        </div>
        <div className="text-[10px] text-slate-300 border-l border-slate-700 pl-2.5">
          {telemetry.distanceKm.toFixed(1)}km · {telemetry.score.toLocaleString()}pts
        </div>
      </div>

      {/* Mobile Bottom-Right: Portrait Speedometer + Flash + Brake/Throttle Pedals */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="landscape:hidden bg-[#090f1a]/88 border border-slate-700/80 rounded-xl px-3 py-1.5 shadow-xl flex items-baseline gap-3">
          <div className="flex items-baseline gap-1">
            <span
              className={`font-display-telemetry font-bold text-3xl leading-none tabular-nums ${
                isReverse
                  ? 'text-rose-400'
                  : telemetry.isSpeedLimited
                    ? 'text-amber-400'
                    : speedRounded >= 240
                      ? 'text-sky-300'
                      : 'text-white'
              }`}
            >
              {speedRounded}
            </span>
            <span className="text-[10px] text-slate-400">km/h</span>
          </div>
          <div className="text-right leading-none">
            <span className="text-[9px] text-slate-400 mr-1">GEAR</span>
            <span
              className={`font-display-telemetry font-bold text-lg ${
                telemetry.isParked ? 'text-emerald-400' : isReverse ? 'text-rose-400' : 'text-amber-400'
              }`}
            >
              {gearDisplay}
            </span>
          </div>
        </div>

        {isRunning && (
          <div className="flex items-end gap-2 touch-none select-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onTouchInput({ hornOrFlash: true });
              }}
              onPointerUp={() => onTouchInput({ hornOrFlash: false })}
              onPointerCancel={() => onTouchInput({ hornOrFlash: false })}
              aria-label="パッシング"
              className="w-11 h-14 landscape:w-11 landscape:h-12 rounded-xl bg-sky-950/85 border border-sky-400/50 active:bg-sky-400 active:text-slate-950 text-sky-200 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold touch-none select-none shadow-lg"
            >
              <Zap className="w-4 h-4" />
              <span>合図</span>
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onTouchInput({ brake: true });
              }}
              onPointerUp={() => onTouchInput({ brake: false })}
              onPointerCancel={() => onTouchInput({ brake: false })}
              className="w-16 h-16 landscape:w-16 landscape:h-13 rounded-2xl bg-red-950/85 border-2 border-red-400/70 active:bg-red-500 active:text-white text-red-100 text-[11px] font-extrabold touch-none select-none shadow-xl flex items-center justify-center"
            >
              {isReverse || speedRounded <= 2 ? '減速/R' : '減速'}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onTouchInput({ throttle: true });
              }}
              onPointerUp={() => onTouchInput({ throttle: false })}
              onPointerCancel={() => onTouchInput({ throttle: false })}
              className="w-20 h-24 landscape:w-20 landscape:h-15 rounded-2xl bg-emerald-900/88 border-2 border-emerald-400/80 active:bg-emerald-400 active:text-slate-950 text-emerald-50 text-sm font-extrabold touch-none select-none shadow-xl flex items-center justify-center"
            >
              加速
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
