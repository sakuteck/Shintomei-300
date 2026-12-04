import React from 'react';
import { LiveWeatherInfo, TelemetrySnapshot, WeatherMode } from '../../types/game';
import { WEATHER_CONFIG } from '../../game/constants';

export interface MilestoneNavCardProps {
  telemetry: TelemetrySnapshot;
  isRunning: boolean;
  weatherMode: WeatherMode;
  liveWeather: LiveWeatherInfo | null;
  onExitJctBranch?: () => void;
}

export const MilestoneNavCard: React.FC<MilestoneNavCardProps> = ({
  telemetry,
  isRunning,
  weatherMode,
  liveWeather,
  onExitJctBranch,
}) => {
  const weatherCfg = WEATHER_CONFIG[telemetry.activeWeather];

  return (
    <div className="flex flex-col gap-1.5 sm:gap-2 min-w-0 flex-1 sm:flex-initial">
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-3 bg-[#090f1a]/90 border border-slate-700/80 rounded-xl px-2 py-1 sm:px-3.5 sm:py-2.5 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-1 shadow-lg w-fit max-w-full">
        <div className="w-8 h-8 sm:w-11 sm:h-11 [@media(max-height:540px)]:w-8 [@media(max-height:540px)]:h-8 rounded-full bg-white border-[2.5px] sm:border-[3.5px] border-[#d91c2b] flex flex-col items-center justify-center shrink-0">
          <span className="font-display-telemetry font-bold text-[11px] sm:text-sm [@media(max-height:540px)]:text-[11px] leading-none text-slate-900">
            300
          </span>
          <span className="text-[7px] font-bold text-slate-600 leading-none hidden sm:block [@media(max-height:540px)]:hidden">
            km/h
          </span>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1 sm:gap-2 text-[10px] sm:text-xs text-emerald-300 font-semibold">
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-[#006b3f] text-white font-display-telemetry text-[9px] sm:text-[11px] border border-emerald-300/40 shrink-0">
              E1A
            </span>
            <span className="truncate max-w-[118px] sm:max-w-[230px] md:max-w-none">
              {telemetry.currentRegionName}
            </span>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 text-[9px] sm:text-xs text-slate-300 mt-0.5 sm:mt-1 tabular-nums truncate">
            <span className="truncate">
              {weatherMode === WeatherMode.Live && liveWeather
                ? `現実:${liveWeather.weatherLabelJa} ${Math.round(liveWeather.temperatureC)}℃`
                : weatherCfg.shortJa}
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>KP {telemetry.kilometerPost.toFixed(1)}</span>
            {telemetry.inTunnel && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-amber-300 font-medium">トンネル</span>
              </>
            )}
            {telemetry.weatherEventKind !== 'none' && telemetry.weatherEventLabelJa && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold text-[10px]">
                  {telemetry.weatherEventLabelJa}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {isRunning &&
        (telemetry.inSaApron ||
          telemetry.inFreePlaza ||
          telemetry.inMergeLane ||
          telemetry.inIcRamp ||
          telemetry.inIcLocal ||
          telemetry.inJctRamp ||
          telemetry.inJctBranch ||
          telemetry.isParked ||
          telemetry.inParkingBay ||
          telemetry.nextMilestoneDistM < 650) && (
          <div
            className={`pointer-events-auto rounded-xl px-3 py-2 [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:py-1 border-2 shadow-xl max-w-xs [@media(max-height:540px)]:max-w-[260px] tabular-nums ${
              telemetry.isParked || telemetry.inParkingBay
                ? 'bg-[#05291c]/95 border-emerald-400 text-white'
                : telemetry.inIcLocal
                  ? 'bg-[#07291c]/95 border-emerald-400 text-white'
                  : telemetry.inMergeLane
                    ? 'bg-[#211805]/95 border-amber-400 text-white'
                    : telemetry.inJctBranch || telemetry.inJctRamp || telemetry.nextMilestoneType === 'jct'
                      ? 'bg-[#072636]/95 border-cyan-400 text-white'
                      : telemetry.inIcRamp || telemetry.nextMilestoneType === 'ic'
                        ? 'bg-[#062e1e]/95 border-amber-400 text-white'
                        : telemetry.activeFacilityKind === 'pa' || telemetry.nextMilestoneType === 'pa'
                          ? 'bg-[#06292e]/95 border-teal-400 text-white'
                          : 'bg-[#08243d]/95 border-sky-400 text-white'
            }`}
          >
            <div className="text-[10px] sm:text-[11px] font-bold tracking-wide text-amber-300">
              {telemetry.isParked
                ? '駐車完了 [P]（アクセルで前進 · 減速長押しでバックR）'
                : telemetry.inParkingBay
                  ? '空き駐車枠 [P] 内！（減速して停車すると駐車完了 +800pts）'
                  : telemetry.inStoreInterior && telemetry.activeStoreNameJa
                    ? `店内進入中：${telemetry.activeStoreNameJa}（構内・店内を自由に走行可能）`
                    : telemetry.inIcLocal
                      ? `一般道 1.0km 走行中（終点まで あと ${(telemetry.icLocalRemainingM / 1000).toFixed(2)}km）`
                      : telemetry.inJctBranch
                        ? `JCT連絡道 5.0km 走行中（終点まで あと ${(telemetry.jctBranchRemainingM / 1000).toFixed(2)}km）`
                        : telemetry.inMergeLane
                          ? '加速車線走行中（十分に加速して右の本線へ合流 ↗）'
                          : telemetry.inFreePlaza
                            ? `${telemetry.activeFacilityKind === 'pa' ? 'PA' : 'SA'} 構内自由走行（前後左右＆Rで駐車 / 出口↑へ）`
                            : telemetry.inSaApron
                              ? `${telemetry.activeFacilityKind === 'pa' ? 'PA' : 'SA'} 構内（緑枠[P]で駐車 / 前方出口ゲートへ）`
                              : telemetry.inJctRamp
                                ? 'JCT高架分岐ランプ走行中（直進で5.0km連絡道へ！）'
                                : telemetry.inIcRamp
                                  ? 'IC 出口ランプ進入中（料金所通過で一般道1kmへ！）'
                                  : telemetry.nextMilestoneType === 'jct'
                                    ? `↙ あと ${Math.max(10, Math.round(telemetry.nextMilestoneDistM / 10) * 10)}m で JCT分岐（5km走行可）`
                                    : telemetry.nextMilestoneType === 'ic'
                                      ? `↙ あと ${Math.max(10, Math.round(telemetry.nextMilestoneDistM / 10) * 10)}m で IC出口（一般道1km走行可）`
                                      : telemetry.nextMilestoneType === 'pa'
                                        ? `↙ あと ${Math.max(10, Math.round(telemetry.nextMilestoneDistM / 10) * 10)}m で PA入口`
                                        : `↙ あと ${Math.max(10, Math.round(telemetry.nextMilestoneDistM / 10) * 10)}m で SA入口`}
            </div>
            <div className="text-xs sm:text-sm font-bold mt-0.5 flex items-center justify-between gap-2">
              <span>{telemetry.nextMilestoneName}</span>
              {telemetry.isParked ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px] font-extrabold shrink-0">
                  駐車中 P
                </span>
              ) : (telemetry.inJctBranch || telemetry.inIcLocal) && onExitJctBranch ? (
                <button
                  type="button"
                  onClick={onExitJctBranch}
                  className={`px-2 py-0.5 rounded text-slate-950 text-[10px] font-extrabold shrink-0 whitespace-nowrap ${
                    telemetry.inIcLocal
                      ? 'bg-emerald-400 hover:bg-emerald-300'
                      : 'bg-cyan-400 hover:bg-cyan-300'
                  }`}
                >
                  本線に戻る
                </button>
              ) : telemetry.inMergeLane ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold shrink-0">
                  合流注意 ↗
                </span>
              ) : telemetry.inJctRamp ? (
                <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-slate-950 text-[10px] font-extrabold shrink-0">
                  高架分岐
                </span>
              ) : !telemetry.inSaApron && !telemetry.inFreePlaza && !telemetry.inIcRamp ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold shrink-0">
                  左車線へ
                </span>
              ) : null}
            </div>
            {telemetry.inIcLocal && (
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-150"
                  style={{
                    width: `${Math.min(100, Math.max(0, ((1000 - telemetry.icLocalRemainingM) / 1000) * 100))}%`,
                  }}
                />
              </div>
            )}
            {telemetry.inJctBranch && (
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all duration-150"
                  style={{
                    width: `${Math.min(100, Math.max(0, ((5000 - telemetry.jctBranchRemainingM) / 5000) * 100))}%`,
                  }}
                />
              </div>
            )}
            {telemetry.nextMilestoneFeature && (
              <div className="text-[11px] text-slate-200/90 mt-1 leading-snug [@media(max-height:540px)]:hidden">
                {telemetry.nextMilestoneFeature}
              </div>
            )}
          </div>
        )}
    </div>
  );
};
