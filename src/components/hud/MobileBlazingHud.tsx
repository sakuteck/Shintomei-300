import React from 'react';
import { Camera, Eye, Pause, Zap } from 'lucide-react';
import { CameraMode, InputState, TelemetrySnapshot } from '../../types/game';

export interface MobileBlazingHudProps {
  telemetry: TelemetrySnapshot;
  isMobile: boolean;
  gyroEnabled: boolean;
  showFps: boolean;
  speedRounded: number;
  gearBadgeLabel: string;
  isReverse: boolean;
  nextCameraMode: () => CameraMode;
  onToggleCinemaHud: () => void;
  onSelectCamera: (mode: CameraMode) => void;
  onPause: () => void;
  onTouchInput: (partial: Partial<InputState>) => void;
}

export const MobileBlazingHud: React.FC<MobileBlazingHudProps> = ({
  telemetry,
  isMobile,
  gyroEnabled,
  showFps,
  speedRounded,
  gearBadgeLabel,
  isReverse,
  nextCameraMode,
  onToggleCinemaHud,
  onSelectCamera,
  onPause,
  onTouchInput,
}) => {
  if (!isMobile) {
    return (
      <div className="fixed top-3 right-3 z-20 pointer-events-auto flex items-center gap-1.5 opacity-40 hover:opacity-100 focus-within:opacity-100 transition-opacity">
        {showFps && (
          <div className="px-2 py-1 rounded-lg bg-[#090f1a]/85 border border-slate-700/80 text-emerald-400 text-[11px] font-display-telemetry font-bold tabular-nums">
            {telemetry.fps} FPS
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCinemaHud}
          title="HUDを再表示 (U)"
          className="px-2.5 py-1.5 rounded-lg bg-[#090f1a]/85 border border-slate-700/80 text-slate-200 text-xs font-medium flex items-center gap-1"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>HUD</span>
        </button>
        <button
          type="button"
          onClick={onPause}
          title="メニュー (Esc)"
          className="p-1.5 rounded-lg bg-[#090f1a]/85 border border-slate-700/80 text-slate-200"
        >
          <Pause className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const showBlazingExitHint =
    telemetry.inSaApron ||
    telemetry.inFreePlaza ||
    telemetry.inMergeLane ||
    telemetry.inIcRamp ||
    telemetry.inIcLocal ||
    telemetry.inJctRamp ||
    telemetry.inJctBranch ||
    telemetry.isParked ||
    telemetry.inParkingBay ||
    telemetry.nextMilestoneDistM < 420;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 pt-safe pb-safe px-safe">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          {telemetry.weatherEventKind !== 'none' && telemetry.weatherEventLabelJa && (
            <div className="rounded-lg bg-[#2a1205]/85 border border-amber-400/75 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 shadow-lg tabular-nums w-fit">
              {telemetry.weatherEventLabelJa}
            </div>
          )}
          {showBlazingExitHint && (
            <div className="rounded-full bg-[#090f1a]/88 border border-amber-400/70 px-3 py-1 text-[11px] font-bold text-amber-200 shadow-lg tabular-nums">
              {telemetry.isParked
                ? '駐車完了 [P] · 加速/減速長押し(R)で発進'
                : telemetry.inParkingBay
                  ? '緑枠内！停車で駐車 (+800pts)'
                  : telemetry.inIcLocal
                    ? `${telemetry.nextMilestoneName} 一般道 · 残り ${(telemetry.icLocalRemainingM / 1000).toFixed(2)}km`
                    : telemetry.inJctBranch
                      ? `${telemetry.nextMilestoneName} 連絡道 · 残り ${(telemetry.jctBranchRemainingM / 1000).toFixed(2)}km`
                      : telemetry.inJctRamp
                        ? `${telemetry.nextMilestoneName} 高架ランプ走行中`
                        : telemetry.inMergeLane
                          ? `${telemetry.nextMilestoneName} 合流 ↗`
                          : telemetry.inFreePlaza || telemetry.inSaApron
                            ? `${telemetry.nextMilestoneName} 構内自由走行（緑枠[P] / 出口↑）`
                            : telemetry.inIcRamp
                              ? `${telemetry.nextMilestoneName} 出口へ`
                              : telemetry.nextMilestoneType === 'jct'
                                ? `↙ ${Math.max(10, Math.round(telemetry.nextMilestoneDistM / 10) * 10)}m ${telemetry.nextMilestoneName} 分岐`
                                : `↙ ${Math.max(10, Math.round(telemetry.nextMilestoneDistM / 10) * 10)}m ${telemetry.nextMilestoneName}`}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-[#070b12]/75 border border-white/15 px-2.5 py-1 shadow-lg">
          <span
            className={`font-display-telemetry font-bold text-sm leading-none tabular-nums ${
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
          <span className="text-[10px] text-slate-300">km/h</span>
          <span className="text-slate-500 text-xs">·</span>
          <span
            className={`font-display-telemetry font-bold text-xs ${
              telemetry.isParked ? 'text-emerald-400' : isReverse ? 'text-rose-400' : 'text-amber-400'
            }`}
          >
            {gearBadgeLabel}
          </span>
          {showFps && (
            <>
              <span className="text-slate-500 text-xs">·</span>
              <span
                className={`font-display-telemetry font-bold text-[11px] tabular-nums ${
                  telemetry.fps >= 50
                    ? 'text-emerald-400'
                    : telemetry.fps >= 30
                      ? 'text-amber-300'
                      : 'text-rose-400'
                }`}
              >
                {telemetry.fps}fps
              </span>
            </>
          )}

          <button
            type="button"
            onClick={() => onSelectCamera(nextCameraMode())}
            aria-label="視点切替"
            className="ml-1 w-8 h-8 rounded-full bg-white/10 active:bg-sky-500 text-white flex items-center justify-center"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleCinemaHud}
            aria-label="爆走モード終了"
            className="h-8 px-2.5 rounded-full bg-white/10 active:bg-slate-600 text-slate-100 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>通常</span>
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="メニュー"
            className="w-8 h-8 rounded-full bg-white/10 active:bg-slate-600 text-slate-100 flex items-center justify-center"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 pb-0.5">
        <div
          className={`pointer-events-auto flex items-center gap-2 touch-none select-none ${
            gyroEnabled ? 'opacity-45' : 'opacity-85'
          }`}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              onTouchInput({ left: true });
            }}
            onPointerUp={() => onTouchInput({ left: false })}
            onPointerCancel={() => onTouchInput({ left: false })}
            aria-label="左へステア"
            className="w-15 h-14 sm:w-16 sm:h-14 portrait:w-16 portrait:h-16 rounded-2xl bg-[#070b12]/70 border border-white/25 active:bg-amber-500 active:text-slate-950 active:border-amber-300 text-white font-bold text-xl shadow-lg touch-none select-none flex items-center justify-center"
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
            className="w-15 h-14 sm:w-16 sm:h-14 portrait:w-16 portrait:h-16 rounded-2xl bg-[#070b12]/70 border border-white/25 active:bg-amber-500 active:text-slate-950 active:border-amber-300 text-white font-bold text-xl shadow-lg touch-none select-none flex items-center justify-center"
          >
            →
          </button>
        </div>

        <div className="pointer-events-auto flex items-end gap-2 touch-none select-none opacity-85">
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              onTouchInput({ hornOrFlash: true });
            }}
            onPointerUp={() => onTouchInput({ hornOrFlash: false })}
            onPointerCancel={() => onTouchInput({ hornOrFlash: false })}
            aria-label="パッシング"
            className="w-10 h-12 rounded-xl bg-sky-950/70 border border-sky-300/35 active:bg-sky-400 active:text-slate-950 text-sky-100 flex items-center justify-center touch-none select-none shadow-lg"
          >
            <Zap className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              onTouchInput({ brake: true });
            }}
            onPointerUp={() => onTouchInput({ brake: false })}
            onPointerCancel={() => onTouchInput({ brake: false })}
            className="w-14 h-13 portrait:w-16 portrait:h-16 rounded-2xl bg-red-950/70 border border-red-400/45 active:bg-red-500 active:text-white text-red-100 text-[11px] font-extrabold touch-none select-none shadow-lg flex items-center justify-center"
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
            className="w-18 h-16 portrait:w-20 portrait:h-22 rounded-2xl bg-emerald-950/75 border border-emerald-400/55 active:bg-emerald-400 active:text-slate-950 text-emerald-50 text-sm font-extrabold touch-none select-none shadow-lg flex items-center justify-center"
          >
            加速
          </button>
        </div>
      </div>
    </div>
  );
};
