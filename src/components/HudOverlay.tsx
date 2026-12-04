import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Compass,
  EyeOff,
  Flame,
  Info,
  Map,
  Maximize2,
  Minimize2,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GRAPHICS_FEATURE_ITEMS } from '../game/constants';
import {
  CameraMode,
  CarPaintId,
  DeviceMode,
  GpuTier,
  GraphicsFeatureKey,
  GraphicsSettings,
  InputState,
  LiveWeatherInfo,
  MinimapData,
  QualityMode,
  SafetyBannerMessage,
  TelemetrySnapshot,
  TrafficDensity,
  WeatherMode,
} from '../types/game';
import { DesktopControlDock } from './hud/DesktopControlDock';
import { MilestoneNavCard } from './hud/MilestoneNavCard';
import { Minimap } from './hud/Minimap';
import { MobileBlazingHud } from './hud/MobileBlazingHud';
import { MobileControlsBar } from './hud/MobileControlsBar';

interface HudOverlayProps {
  telemetry: TelemetrySnapshot;
  isRunning: boolean;
  deviceMode: DeviceMode;
  gyroEnabled: boolean;
  banner: SafetyBannerMessage | null;
  weatherMode: WeatherMode;
  liveWeather: LiveWeatherInfo | null;
  liveWeatherLoading: boolean;
  suddenWeatherEnabled: boolean;
  cameraMode: CameraMode;
  trafficDensity: TrafficDensity;
  qualityMode: QualityMode;
  gpuTier: GpuTier;
  graphicsSettings: GraphicsSettings;
  paint: CarPaintId;
  muted: boolean;
  isFullscreen: boolean;
  cinemaHudHidden: boolean;
  showFps: boolean;
  showMinimap: boolean;
  dockCollapsed: boolean;
  getMinimapData: (out: MinimapData) => boolean;
  onToggleDock: () => void;
  onToggleFullscreen: () => void;
  onToggleCinemaHud: () => void;
  onToggleFps: () => void;
  onToggleMinimap: () => void;
  onToggleGyro: () => void;
  onSelectWeather: (mode: WeatherMode) => void;
  onSyncGeoWeather: () => void;
  onToggleSuddenWeather: () => void;
  onSelectCamera: (mode: CameraMode) => void;
  onSelectTraffic: (density: TrafficDensity) => void;
  onSelectQuality: (mode: QualityMode) => void;
  onSelectGraphicsPreset: (preset: 'ultra' | 'igpu' | 'standard') => void;
  onToggleGraphicsFeature: (key: GraphicsFeatureKey) => void;
  onSelectPaint: (paint: CarPaintId) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onExitJctBranch?: () => void;
  onTouchInput: (partial: Partial<InputState>) => void;
  onShowLegalGuide: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  telemetry,
  isRunning,
  deviceMode,
  gyroEnabled,
  banner,
  weatherMode,
  liveWeather,
  liveWeatherLoading,
  suddenWeatherEnabled,
  cameraMode,
  trafficDensity,
  qualityMode,
  gpuTier,
  graphicsSettings,
  paint,
  muted,
  isFullscreen,
  cinemaHudHidden,
  showFps,
  showMinimap,
  dockCollapsed,
  getMinimapData,
  onToggleDock,
  onToggleFullscreen,
  onToggleCinemaHud,
  onToggleFps,
  onToggleMinimap,
  onToggleGyro,
  onSelectWeather,
  onSyncGeoWeather,
  onToggleSuddenWeather,
  onSelectCamera,
  onSelectTraffic,
  onSelectQuality,
  onSelectGraphicsPreset,
  onToggleGraphicsFeature,
  onSelectPaint,
  onToggleMute,
  onPause,
  onRestart,
  onExitJctBranch,
  onTouchInput,
  onShowLegalGuide,
}) => {
  const [showMobileControls, setShowMobileControls] = useState(false);
  const [showFxPanel, setShowFxPanel] = useState(false);
  const activeFxCount = GRAPHICS_FEATURE_ITEMS.filter((item) => graphicsSettings[item.key]).length;
  const gpuTierBadge =
    gpuTier === 'discrete'
      ? '専用GPU フル対応'
      : gpuTier === 'integrated'
        ? '内蔵GPU (iGPU) 最適化'
        : 'ソフトウェア描画';

  const speedRounded = Math.abs(Math.round(telemetry.speedKmh));
  const isEv = telemetry.vehicleType === 'ev';
  const isBike = telemetry.vehicleType === 'bike';
  const gearDisplay = telemetry.isParked
    ? 'P'
    : telemetry.gear === -1
      ? 'R'
      : telemetry.gear === 0
        ? 'P'
        : isEv
          ? 'D'
          : String(telemetry.gear);
  const gearBadgeLabel =
    gearDisplay === 'P' || gearDisplay === 'R' || gearDisplay === 'D' ? gearDisplay : `G${gearDisplay}`;
  const isReverse = telemetry.gear === -1;
  const maxRedline = isBike ? 13500 : isEv ? 16000 : 8400;
  const rpmPct = Math.min(100, Math.max(0, ((telemetry.rpm - (isEv ? 0 : 1000)) / maxRedline) * 100));
  const speedPct = Math.min(100, (Math.abs(telemetry.speedKmh) / 300) * 100);
  const gripPct = Math.round(telemetry.gripLevel * 100);

  const isMobile = deviceMode === 'mobile';
  const nextCameraMode = () => {
    const order = [CameraMode.Chase, CameraMode.Hood, CameraMode.Bumper];
    return order[(order.indexOf(cameraMode) + 1) % order.length];
  };

  if (cinemaHudHidden && isRunning) {
    return (
      <MobileBlazingHud
        telemetry={telemetry}
        isMobile={isMobile}
        gyroEnabled={gyroEnabled}
        showFps={showFps}
        speedRounded={speedRounded}
        gearBadgeLabel={gearBadgeLabel}
        isReverse={isReverse}
        nextCameraMode={nextCameraMode}
        onToggleCinemaHud={onToggleCinemaHud}
        onSelectCamera={onSelectCamera}
        onPause={onPause}
        onTouchInput={onTouchInput}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 sm:p-5 [@media(max-height:540px)]:p-1.5 pt-safe pb-safe px-safe">
      {/* TOP STACK */}
      <div className="flex flex-col gap-1.5 sm:gap-2">
        <div className="flex items-start justify-between gap-1.5 sm:gap-4">
          <MilestoneNavCard
            telemetry={telemetry}
            isRunning={isRunning}
            weatherMode={weatherMode}
            liveWeather={liveWeather}
            onExitJctBranch={onExitJctBranch}
          />

          {/* Top-Right: Telemetry Score + Actions */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-3 bg-[#090f1a]/90 border border-slate-700/80 rounded-xl px-1.5 py-1 sm:px-3.5 sm:py-2.5 [@media(max-height:540px)]:py-1 shadow-lg shrink-0">
            <div className="text-right tabular-nums hidden lg:block">
              <div className="text-xs text-slate-400">
                走行 {telemetry.distanceKm.toFixed(2)} km
                <span className="mx-1.5 text-slate-600">·</span>
                追越 {telemetry.overtakeCount}台
              </div>
              <div className="font-display-telemetry font-bold text-base text-white">
                {telemetry.score.toLocaleString()} <span className="text-xs font-normal text-slate-400">pts</span>
                {telemetry.nearMissStreak > 1 && (
                  <span className="ml-2 text-xs text-amber-400">×{telemetry.nearMissStreak} ニアミス</span>
                )}
              </div>
            </div>

            <div className="hidden lg:block h-7 w-px bg-slate-700/80" />

            <div className="flex items-center gap-1 sm:gap-1.5">
              {showFps && (
                <div
                  title="現在のフレームレート (FPS)"
                  className={`px-2 py-1 rounded-lg bg-[#05080f] border border-slate-700/80 text-[11px] font-display-telemetry font-bold tabular-nums whitespace-nowrap ${
                    telemetry.fps >= 50
                      ? 'text-emerald-400'
                      : telemetry.fps >= 30
                        ? 'text-amber-300'
                        : 'text-rose-400'
                  }`}
                >
                  {telemetry.fps} FPS
                </div>
              )}
              <button
                type="button"
                onClick={onToggleFps}
                title={showFps ? 'FPS表示をオフ' : 'FPS表示をオン'}
                aria-label="FPS表示切替"
                className={`min-w-[34px] min-h-[34px] sm:min-w-[38px] sm:min-h-[38px] px-2 py-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  showFps
                    ? 'bg-emerald-700/80 hover:bg-emerald-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">FPS</span>
              </button>
              <button
                type="button"
                onClick={onToggleMinimap}
                title={showMinimap ? 'ミニマップをオフ (M)' : 'ミニマップをオン (M)'}
                aria-label="ミニマップ表示切替"
                className={`min-w-[34px] min-h-[34px] sm:min-w-[38px] sm:min-h-[38px] px-2 py-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  showMinimap
                    ? 'bg-sky-700/85 hover:bg-sky-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <Map className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">MAP</span>
              </button>
              {!isMobile && (
                <button
                  type="button"
                  onClick={onShowLegalGuide}
                  title="現実の法定速度ガイド"
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  法定速度案内
                </button>
              )}
              {isMobile && (
                <>
                  <button
                    type="button"
                    onClick={onToggleCinemaHud}
                    title="全画面・爆走モード"
                    aria-label="全画面・爆走モード"
                    className="min-w-[34px] min-h-[34px] sm:min-w-[38px] sm:min-h-[38px] px-1.5 sm:px-2 py-1 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 active:brightness-110 text-white text-[11px] sm:text-xs font-extrabold flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Flame className="w-3.5 h-3.5 shrink-0" />
                    <span>爆走</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCamera(nextCameraMode())}
                    title="視点切替"
                    aria-label="視点切替"
                    className="min-w-[34px] min-h-[34px] sm:min-w-[38px] sm:min-h-[38px] p-1 sm:p-1.5 rounded-lg bg-slate-800 active:bg-sky-600 text-slate-100 flex items-center justify-center transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleGyro}
                    title="傾きハンドル (ジャイロ)"
                    aria-label="傾きハンドル切替"
                    className={`min-w-[34px] min-h-[34px] sm:min-w-[38px] sm:min-h-[38px] px-1.5 sm:px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
                      gyroEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Compass className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">傾き</span>
                  </button>
                </>
              )}
              {!isMobile && (
                <>
                  <button
                    type="button"
                    onClick={onToggleCinemaHud}
                    title="HUDを消して鑑賞モード (U)"
                    aria-label="HUDを消して鑑賞モード"
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                  >
                    <EyeOff className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    title={isFullscreen ? '全画面解除 (F)' : '全画面表示 (F)'}
                    aria-label={isFullscreen ? '全画面解除' : '全画面表示'}
                    className="p-2 rounded-lg bg-sky-700/80 hover:bg-sky-600 text-white transition-colors"
                  >
                    {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? '音声オン' : 'ミュート'}
                aria-label={muted ? '音声オン' : 'ミュート'}
                className="min-w-[34px] min-h-[34px] sm:min-w-[40px] sm:min-h-[40px] p-1.5 sm:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              {!isMobile && (
                <button
                  type="button"
                  onClick={onRestart}
                  title="リスタート"
                  aria-label="リスタート"
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onPause}
                title="メニュー / 設定"
                aria-label="メニュー / 設定"
                className="min-w-[34px] min-h-[34px] sm:min-w-[40px] sm:min-h-[40px] p-1.5 sm:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* In-Flow Top-Center Road Guidance & Legal-Speed Notice */}
        {isRunning && banner && (
          <div
            className={`mx-auto w-[min(94vw,430px)] [@media(max-height:540px)]:w-[min(82vw,420px)] flex items-start gap-2 rounded-xl px-3 py-1.5 [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:py-1 border shadow-xl pointer-events-none ${
              banner.tone === 'warning'
                ? 'bg-[#2a0f12]/92 border-red-400/90 text-red-50'
                : banner.tone === 'humor'
                  ? 'bg-[#241a08]/92 border-amber-400/90 text-amber-50'
                  : 'bg-[#072133]/92 border-emerald-400/90 text-slate-50'
            }`}
          >
            {banner.tone === 'humor' || banner.tone === 'warning' ? (
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300 shrink-0 mt-0.5" />
            )}
            <div className="leading-snug min-w-0">
              <div className="font-bold text-[11px] sm:text-xs tracking-tight truncate">{banner.title}</div>
              <div className="text-[10px] sm:text-[11px] text-slate-200 mt-0.5 line-clamp-2 [@media(max-height:540px)]:line-clamp-1">
                {banner.body}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM AREA */}
      {isMobile ? (
        <MobileControlsBar
          telemetry={telemetry}
          isRunning={isRunning}
          gyroEnabled={gyroEnabled}
          speedRounded={speedRounded}
          gearDisplay={gearDisplay}
          gearBadgeLabel={gearBadgeLabel}
          isReverse={isReverse}
          onTouchInput={onTouchInput}
        />
      ) : (
        <DesktopControlDock
          telemetry={telemetry}
          isRunning={isRunning}
          isBike={isBike}
          isEv={isEv}
          isReverse={isReverse}
          speedRounded={speedRounded}
          speedPct={speedPct}
          rpmPct={rpmPct}
          gearDisplay={gearDisplay}
          gripPct={gripPct}
          showMobileControls={showMobileControls}
          onToggleMobileControls={() => setShowMobileControls((v) => !v)}
          showFxPanel={showFxPanel}
          onToggleFxPanel={() => setShowFxPanel((v) => !v)}
          onCloseFxPanel={() => setShowFxPanel(false)}
          dockCollapsed={dockCollapsed}
          onToggleDock={onToggleDock}
          qualityMode={qualityMode}
          gpuTier={gpuTier}
          gpuTierBadge={gpuTierBadge}
          graphicsSettings={graphicsSettings}
          activeFxCount={activeFxCount}
          weatherMode={weatherMode}
          liveWeatherLoading={liveWeatherLoading}
          suddenWeatherEnabled={suddenWeatherEnabled}
          cameraMode={cameraMode}
          trafficDensity={trafficDensity}
          paint={paint}
          onSelectQuality={onSelectQuality}
          onSelectGraphicsPreset={onSelectGraphicsPreset}
          onToggleGraphicsFeature={onToggleGraphicsFeature}
          onSelectWeather={onSelectWeather}
          onSyncGeoWeather={onSyncGeoWeather}
          onToggleSuddenWeather={onToggleSuddenWeather}
          onSelectCamera={onSelectCamera}
          onSelectTraffic={onSelectTraffic}
          onSelectPaint={onSelectPaint}
          onTouchInput={onTouchInput}
        />
      )}

      <Minimap
        visible={showMinimap && !cinemaHudHidden}
        isMobile={isMobile}
        dockCollapsed={dockCollapsed}
        getMinimapData={getMinimapData}
      />
    </div>
  );
};
