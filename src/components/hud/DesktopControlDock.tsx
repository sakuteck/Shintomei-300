import React from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  CloudSun,
  MapPin,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { CAR_PAINTS, GRAPHICS_FEATURE_ITEMS } from '../../game/constants';
import {
  ActiveWeather,
  CameraMode,
  CarPaintId,
  GpuTier,
  GraphicsFeatureKey,
  GraphicsSettings,
  InputState,
  QualityMode,
  TelemetrySnapshot,
  TrafficDensity,
  WeatherMode,
} from '../../types/game';

export interface DesktopControlDockProps {
  telemetry: TelemetrySnapshot;
  isRunning: boolean;
  isBike: boolean;
  isEv: boolean;
  isReverse: boolean;
  speedRounded: number;
  speedPct: number;
  rpmPct: number;
  gearDisplay: string;
  gripPct: number;
  showMobileControls: boolean;
  onToggleMobileControls: () => void;
  showFxPanel: boolean;
  onToggleFxPanel: () => void;
  onCloseFxPanel: () => void;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  qualityMode: QualityMode;
  gpuTier: GpuTier;
  gpuTierBadge: string;
  graphicsSettings: GraphicsSettings;
  activeFxCount: number;
  weatherMode: WeatherMode;
  liveWeatherLoading: boolean;
  suddenWeatherEnabled: boolean;
  cameraMode: CameraMode;
  trafficDensity: TrafficDensity;
  paint: CarPaintId;
  onSelectQuality: (mode: QualityMode) => void;
  onSelectGraphicsPreset: (preset: 'ultra' | 'igpu' | 'standard') => void;
  onToggleGraphicsFeature: (key: GraphicsFeatureKey) => void;
  onSelectWeather: (mode: WeatherMode) => void;
  onSyncGeoWeather: () => void;
  onToggleSuddenWeather: () => void;
  onSelectCamera: (mode: CameraMode) => void;
  onSelectTraffic: (density: TrafficDensity) => void;
  onSelectPaint: (paint: CarPaintId) => void;
  onTouchInput: (partial: Partial<InputState>) => void;
}

export const DesktopControlDock: React.FC<DesktopControlDockProps> = ({
  telemetry,
  isRunning,
  isBike,
  isEv,
  isReverse,
  speedRounded,
  speedPct,
  rpmPct,
  gearDisplay,
  gripPct,
  showMobileControls,
  onToggleMobileControls,
  showFxPanel,
  onToggleFxPanel,
  onCloseFxPanel,
  dockCollapsed,
  onToggleDock,
  qualityMode,
  gpuTier,
  gpuTierBadge,
  graphicsSettings,
  activeFxCount,
  weatherMode,
  liveWeatherLoading,
  suddenWeatherEnabled,
  cameraMode,
  trafficDensity,
  paint,
  onSelectQuality,
  onSelectGraphicsPreset,
  onToggleGraphicsFeature,
  onSelectWeather,
  onSyncGeoWeather,
  onToggleSuddenWeather,
  onSelectCamera,
  onSelectTraffic,
  onSelectPaint,
  onTouchInput,
}) => {
  return (
    <div className="relative flex items-end justify-between gap-4">
      {/* Bottom-Left: Touch Controls Toggle & Legal Reminder Micro-Line */}
      <div className="pointer-events-auto flex flex-col gap-2">
        {showMobileControls && isRunning && (
          <div className="flex items-center gap-2 bg-[#090f1a]/90 border border-slate-700/80 rounded-xl p-2 touch-none">
            <button
              type="button"
              onPointerDown={() => onTouchInput({ left: true })}
              onPointerUp={() => onTouchInput({ left: false })}
              onPointerLeave={() => onTouchInput({ left: false })}
              className="w-12 h-12 rounded-lg bg-slate-800 active:bg-amber-500 active:text-slate-950 font-bold text-lg"
            >
              ←
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchInput({ right: true })}
              onPointerUp={() => onTouchInput({ right: false })}
              onPointerLeave={() => onTouchInput({ right: false })}
              className="w-12 h-12 rounded-lg bg-slate-800 active:bg-amber-500 active:text-slate-950 font-bold text-lg"
            >
              →
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchInput({ brake: true })}
              onPointerUp={() => onTouchInput({ brake: false })}
              onPointerLeave={() => onTouchInput({ brake: false })}
              className="px-3 h-12 rounded-lg bg-red-900/70 active:bg-red-500 text-xs font-bold"
            >
              減速
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchInput({ throttle: true })}
              onPointerUp={() => onTouchInput({ throttle: false })}
              onPointerLeave={() => onTouchInput({ throttle: false })}
              className="px-4 h-12 rounded-lg bg-emerald-700/80 active:bg-emerald-500 text-xs font-bold"
            >
              加速
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 text-[11px] text-slate-300 bg-[#090f1a]/82 border border-slate-800 rounded-lg px-2.5 py-1.5">
          <span>現実では法定速度（原則100km/h・指定区間120km/h）遵守</span>
          <span className="text-slate-600">·</span>
          <button
            type="button"
            onClick={onToggleMobileControls}
            className="text-sky-300 hover:text-sky-200 underline"
          >
            {showMobileControls ? '画面ボタン隠す' : '画面操作ボタン'}
          </button>
        </div>
      </div>

      {/* Bottom-Center: Collapsible Unified Control Dock */}
      <div className="pointer-events-auto fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
        {showFxPanel && !dockCollapsed && (
          <div className="mb-2 w-[min(92vw,640px)] max-h-[54vh] overflow-y-auto rounded-xl bg-[#090f1a]/96 border border-slate-700/90 p-3 shadow-2xl space-y-2.5 text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-sky-400" />
                <span className="text-xs font-bold text-white">グラフィック個別オン/オフ</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
                  {gpuTierBadge}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  ({activeFxCount}/{GRAPHICS_FEATURE_ITEMS.length})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectGraphicsPreset('ultra')}
                  className="px-2 py-1 rounded bg-sky-600/90 hover:bg-sky-500 text-white text-[11px] font-semibold transition-colors"
                >
                  全ON
                </button>
                <button
                  type="button"
                  onClick={() => onSelectGraphicsPreset('igpu')}
                  className="px-2 py-1 rounded bg-emerald-700/90 hover:bg-emerald-600 text-white text-[11px] font-semibold transition-colors"
                >
                  内蔵GPU最適化
                </button>
                <button
                  type="button"
                  onClick={() => onSelectGraphicsPreset('standard')}
                  className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 text-[11px] font-semibold transition-colors"
                >
                  全OFF
                </button>
                <button
                  type="button"
                  onClick={onCloseFxPanel}
                  aria-label="閉じる"
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {gpuTier === 'software' && (
              <div className="text-[11px] text-amber-300 bg-amber-950/50 border border-amber-500/40 rounded-lg px-2.5 py-1.5">
                現在はソフトウェア描画のため、一部GPU専用シェーダー効果は無効化されています。
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {GRAPHICS_FEATURE_ITEMS.map((item) => {
                const enabled = graphicsSettings[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onToggleGraphicsFeature(item.key)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                      enabled
                        ? 'bg-sky-950/60 border-sky-500/60 text-white'
                        : 'bg-[#05080f] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold flex items-center gap-1.5 truncate">
                        <span className="truncate">{item.label}</span>
                        {!item.igpuFriendly && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-amber-900/70 text-amber-300 border border-amber-500/40 shrink-0">
                            重負荷
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{item.desc}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        enabled ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleDock}
          className="px-3 py-1 rounded-t-lg bg-[#0c1322]/92 border border-b-0 border-slate-700/80 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'コントロールを開く (H)' : 'コントロールを隠す (H)'}</span>
        </button>

        {!dockCollapsed && (
          <div className="bg-[#090f1a]/92 border border-slate-700/80 rounded-xl px-3.5 py-2.5 shadow-2xl flex flex-wrap items-center justify-center gap-2.5">
            <div className="flex items-center gap-1 bg-[#05080f] p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => onSelectQuality(QualityMode.Ultra)}
                className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                  qualityMode === QualityMode.Ultra
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>{gpuTier === 'integrated' ? '高画質(iGPU)' : '超高画質'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectQuality(QualityMode.Standard)}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  qualityMode === QualityMode.Standard
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                標準
              </button>
              <button
                type="button"
                onClick={onToggleFxPanel}
                title="各グラフィック機能を個別にオン/オフ"
                className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                  showFxPanel
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>詳細({activeFxCount})</span>
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[#05080f] p-1 rounded-lg border border-slate-800">
              {[
                { mode: WeatherMode.Auto, label: '自動' },
                { mode: WeatherMode.Live, label: '現実' },
                { mode: WeatherMode.Clear, label: '晴' },
                { mode: WeatherMode.Sunset, label: '夕' },
                { mode: WeatherMode.Night, label: '夜' },
                { mode: WeatherMode.Rain, label: '雨' },
                { mode: WeatherMode.Fog, label: '霧' },
              ].map((item) => (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => onSelectWeather(item.mode)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1 ${
                    weatherMode === item.mode
                      ? item.mode === WeatherMode.Live
                        ? 'bg-sky-600 text-white'
                        : 'bg-emerald-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.mode === WeatherMode.Live && <CloudSun className="w-3 h-3 shrink-0" />}
                  <span>{item.label}</span>
                </button>
              ))}
              {weatherMode === WeatherMode.Live && (
                <button
                  type="button"
                  onClick={onSyncGeoWeather}
                  disabled={liveWeatherLoading}
                  title="現在地の天気に合わせる"
                  className="px-1.5 py-1 rounded bg-sky-800/90 hover:bg-sky-700 disabled:opacity-50 text-sky-100 text-[11px] font-medium flex items-center gap-0.5 transition-colors whitespace-nowrap"
                >
                  <MapPin className="w-3 h-3" />
                  <span>現在地</span>
                </button>
              )}
              <button
                type="button"
                onClick={onToggleSuddenWeather}
                title="突発気象（雷雨・ゲリラ豪雨・濃霧）オン/オフ"
                className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                  suddenWeatherEnabled
                    ? 'bg-amber-600/85 hover:bg-amber-500 text-white'
                    : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <CloudLightning className="w-3 h-3 shrink-0" />
                <span>雷雨:{suddenWeatherEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[#05080f] p-1 rounded-lg border border-slate-800">
              <Camera className="w-3.5 h-3.5 text-slate-400 mx-1" />
              {[
                { mode: CameraMode.Chase, label: '後方' },
                { mode: CameraMode.Hood, label: 'ボンネット' },
                { mode: CameraMode.Bumper, label: 'バンパー' },
              ].map((item) => (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => onSelectCamera(item.mode)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    cameraMode === item.mode
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-[#05080f] p-1 rounded-lg border border-slate-800">
              {[
                { d: TrafficDensity.Light, label: '少' },
                { d: TrafficDensity.Realistic, label: '現実' },
                { d: TrafficDensity.Heavy, label: '混' },
              ].map((item) => (
                <button
                  key={item.d}
                  type="button"
                  onClick={() => onSelectTraffic(item.d)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    trafficDensity === item.d
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  交通:{item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 pl-1">
              {(Object.keys(CAR_PAINTS) as CarPaintId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectPaint(id)}
                  title={CAR_PAINTS[id].nameJa}
                  aria-label={CAR_PAINTS[id].nameJa}
                  className={`w-5 h-5 rounded-full border transition-transform ${
                    paint === id ? 'border-white scale-115 ring-2 ring-amber-400/70' : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: CAR_PAINTS[id].swatch }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Right: GT Digital-Analog Speedometer Cluster */}
      <div className="pointer-events-auto bg-[#090f1a]/90 border border-slate-700/80 rounded-2xl px-4 py-3 shadow-2xl min-w-[205px]">
          <div className="flex items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-1.5">
              <span
                className={`font-display-telemetry font-bold text-4xl sm:text-5xl leading-none tabular-nums ${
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
              <span className="text-xs font-medium text-slate-400">km/h</span>
            </div>

            <div className="text-right">
              <div className="text-[10px] text-slate-400">GEAR</div>
              <div
                className={`font-display-telemetry font-bold text-2xl leading-none ${
                  telemetry.isParked ? 'text-emerald-400' : isReverse ? 'text-rose-400' : 'text-amber-400'
                }`}
              >
                {gearDisplay}
              </div>
            </div>
          </div>

          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                isReverse ? 'bg-rose-400' : telemetry.isSpeedLimited ? 'bg-amber-400' : 'bg-sky-400'
              }`}
              style={{ width: `${speedPct}%` }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
            <span>{isEv ? `MOTOR ${Math.round(telemetry.rpm)}` : `RPM ${Math.round(telemetry.rpm)}`}</span>
            <span>
              {isEv ? 'EV' : isBike ? 'BIKE' : 'GT'} · 最高 {Math.round(telemetry.maxSpeedKmh)} km/h
            </span>
          </div>
          <div className="mt-1 h-2 w-full rounded bg-slate-800 overflow-hidden flex">
            <div
              className={`h-full transition-all duration-75 ${
                isEv
                  ? 'bg-cyan-400'
                  : rpmPct > 86
                    ? 'bg-red-500'
                    : rpmPct > 65
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
              }`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
            <span className={gripPct < 80 ? 'text-amber-300 font-medium' : 'text-slate-300'}>
              路面グリップ {gripPct}%
            </span>
            <div className="flex items-center gap-2 font-bold">
              {telemetry.isParked && <span className="text-emerald-400">PARKED</span>}
              {isReverse && <span className="text-rose-400">REVERSE</span>}
              {telemetry.slipstreamActive && <span className="text-cyan-300">SLIPSTREAM</span>}
              {telemetry.absActive && <span className="text-red-400">ABS</span>}
              {telemetry.isSpeedLimited && <span className="text-amber-400">300 LIMIT</span>}
              {!telemetry.isParked &&
                !isReverse &&
                !telemetry.slipstreamActive &&
                !telemetry.absActive &&
                !telemetry.isSpeedLimited && (
                  <span className="text-slate-500 font-normal">
                    {telemetry.activeWeather === ActiveWeather.Rain ? 'ウェット注意' : 'ドライ安定'}
                  </span>
                )}
            </div>
          </div>
      </div>
    </div>
  );
};
