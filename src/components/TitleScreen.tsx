import React, { useState } from 'react';
import {
  Bike,
  CarFront,
  CloudSun,
  Maximize2,
  Monitor,
  Play,
  SlidersHorizontal,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CAR_PAINTS } from '../game/constants';
import { CarPaintId, DeviceMode, LiveWeatherInfo, QualityMode, VehicleType, WeatherMode } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  recommendedDevice: DeviceMode;
  vehicleType: VehicleType;
  paint: CarPaintId;
  qualityMode: QualityMode;
  weatherMode: WeatherMode;
  liveWeather: LiveWeatherInfo | null;
  liveWeatherLoading: boolean;
  onSelectVehicleType: (type: VehicleType) => void;
  onSelectPaint: (paint: CarPaintId) => void;
  onSelectQuality: (mode: QualityMode) => void;
  onSelectWeather: (mode: WeatherMode) => void;
  onSyncGeoWeather: () => void;
  onStartDevice: (mode: DeviceMode, fullscreenUltra?: boolean) => void;
  onOpenGarage: (mode: DeviceMode) => void;
  onShowLegalGuide: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  recommendedDevice,
  vehicleType,
  paint,
  qualityMode,
  weatherMode,
  liveWeather,
  liveWeatherLoading,
  onSelectVehicleType,
  onSelectPaint,
  onSelectQuality,
  onSelectWeather,
  onShowLegalGuide,
  onStartDevice,
  onOpenGarage,
}) => {
  const [selectedDevice, setSelectedDevice] = useState<DeviceMode>(recommendedDevice);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#05080f]/60 via-transparent to-[#05080f]/85 px-4 py-3.5 sm:px-8 sm:py-6 [@media(max-height:540px)]:py-2.5 pt-safe pb-safe px-safe pointer-events-auto">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="px-2 py-0.5 rounded border border-white/80 bg-[#005934] font-display-telemetry font-bold text-xs sm:text-sm tracking-wider text-white shadow">
            E1A
          </span>
          <span className="text-xs sm:text-sm font-semibold text-white/90 drop-shadow">
            新東名高速道路
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectWeather(weatherMode === WeatherMode.Live ? WeatherMode.Auto : WeatherMode.Live)}
            title="現実の天気・時間帯と連動"
            className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 backdrop-blur-md transition-colors whitespace-nowrap shrink-0 ${
              weatherMode === WeatherMode.Live
                ? 'bg-emerald-700/85 border-emerald-400/70 text-white'
                : 'bg-black/40 hover:bg-black/60 border-white/12 text-slate-100'
            }`}
          >
            <CloudSun className="w-4 h-4 shrink-0 text-sky-300" />
            <span>
              {weatherMode === WeatherMode.Live
                ? liveWeatherLoading
                  ? '天気取得中…'
                  : liveWeather
                    ? `${liveWeather.weatherLabelJa} ${Math.round(liveWeather.temperatureC)}℃`
                    : '現実天気'
                : '現実天気'}
            </span>
          </button>

          <PWAInstallButton
            compact
            className="!bg-black/40 hover:!bg-black/60 !border-white/12 !text-slate-100 backdrop-blur-md"
          />

          <button
            type="button"
            onClick={onShowLegalGuide}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-black/40 hover:bg-black/60 border border-white/12 text-slate-200 text-xs font-medium flex items-center gap-1.5 backdrop-blur-md transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-amber-300" />
            <span className="hidden sm:inline">法定速度案内</span>
            <span className="sm:hidden">案内</span>
          </button>
        </div>
      </header>

      {/* Unboxed Floating Title — Open Center 3D Scene */}
      <div className="w-full max-w-6xl mx-auto pt-3 sm:pt-6 [@media(max-height:540px)]:pt-1 pb-2 pointer-events-none shrink-0">
        <div className="flex items-center gap-3.5 sm:gap-5">
          <div className="shrink-0 w-12 h-12 sm:w-16 sm:h-16 [@media(max-height:540px)]:w-10 [@media(max-height:540px)]:h-10 rounded-full bg-white border-[4px] sm:border-[5px] border-[#d91c2b] flex flex-col items-center justify-center shadow-xl">
            <span className="font-display-telemetry font-bold text-base sm:text-xl [@media(max-height:540px)]:text-sm leading-none text-slate-900">
              300
            </span>
            <span className="text-[7px] sm:text-[8px] font-bold text-slate-600 leading-none mt-0.5">
              km/h
            </span>
          </div>

          <div className="min-w-0">
            <h1 className="text-2xl sm:text-5xl [@media(max-height:540px)]:text-xl font-black tracking-tight text-white leading-tight drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
              新東名 300km/h
              <span className="block sm:inline sm:ml-3 text-lg sm:text-3xl [@media(max-height:540px)]:text-base font-bold text-sky-200">
                ハイウェイ・シミュレーター
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/90 mt-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] [@media(max-height:540px)]:hidden">
              海老名南JCT 〜 豊田東JCT · 全33施設 253.2km 実距離再現
            </p>
          </div>
        </div>
      </div>

      {/* Spacer keeping the center 3D highway unobstructed */}
      <div className="flex-1 min-h-[24px] [@media(max-height:540px)]:min-h-[8px]" />

      {/* Unified Floating Launch Dock */}
      <footer className="w-full max-w-5xl mx-auto shrink-0">
        <div className="rounded-2xl bg-[#070b12]/78 backdrop-blur-md border border-white/12 shadow-2xl divide-y divide-white/10">
          {/* Quick Setup Row: Vehicle, Paint, Quality, Device */}
          <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 [@media(max-height:540px)]:py-2 flex flex-wrap items-center justify-between gap-3">
            {/* Vehicle Type */}
            <div className="flex items-center gap-1 bg-black/45 p-1 rounded-xl border border-white/10">
              {[
                { id: 'car' as VehicleType, label: 'GT', icon: CarFront },
                { id: 'bike' as VehicleType, label: 'バイク', icon: Bike },
                { id: 'ev' as VehicleType, label: 'EV', icon: Zap },
              ].map((item) => {
                const Icon = item.icon;
                const active = vehicleType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectVehicleType(item.id)}
                    className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Paint Swatches */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 shrink-0">
                {(Object.keys(CAR_PAINTS) as CarPaintId[]).map((id) => {
                  const p = CAR_PAINTS[id];
                  const active = paint === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectPaint(id)}
                      title={p.nameJa}
                      aria-label={p.nameJa}
                      className={`w-6 h-6 rounded-full border transition-transform shrink-0 ${
                        active
                          ? 'border-white scale-110 ring-2 ring-amber-400'
                          : 'border-white/30 hover:scale-105'
                      }`}
                      style={{ backgroundColor: p.swatch }}
                    />
                  );
                })}
              </div>
              <span className="text-xs text-slate-300 hidden lg:inline-block lg:w-44 truncate shrink-0 whitespace-nowrap [@media(max-height:540px)]:hidden">
                {CAR_PAINTS[paint].nameJa}
              </span>
            </div>

            {/* Quality & Device Mode */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-black/45 p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => onSelectQuality(QualityMode.Ultra)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    qualityMode === QualityMode.Ultra
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>超高画質</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectQuality(QualityMode.Standard)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    qualityMode === QualityMode.Standard
                      ? 'bg-slate-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>標準</span>
                </button>
              </div>

              <div className="flex items-center gap-1 bg-black/45 p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setSelectedDevice('pc')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    selectedDevice === 'pc'
                      ? 'bg-slate-200 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5 shrink-0" />
                  <span>PC</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDevice('mobile')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    selectedDevice === 'mobile'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span>スマホ</span>
                </button>
              </div>
            </div>
          </div>

          {/* Primary Launch Row */}
          <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 [@media(max-height:540px)]:py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
            <div className="text-xs text-slate-300 hidden md:flex items-center gap-2 [@media(max-height:540px)]:hidden">
              <span>
                {selectedDevice === 'pc'
                  ? 'WASD / 矢印キー操作 · C 視点切替 · F 全画面'
                  : 'タッチペダル / ジャイロ操作対応'}
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
              <button
                type="button"
                onClick={() => onOpenGarage(selectedDevice)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-slate-200 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>詳細設定</span>
              </button>

              <button
                type="button"
                onClick={() => onStartDevice(selectedDevice, true)}
                title="全画面・超高画質 (HUD最小表示) で走る"
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-sky-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Maximize2 className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">全画面・超高画質</span>
                <span className="sm:hidden">全画面</span>
              </button>

              <button
                type="button"
                onClick={() => onStartDevice(selectedDevice, false)}
                className="flex-1 sm:flex-initial sm:min-w-[168px] min-h-[44px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors shadow-lg whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>走り出す</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
