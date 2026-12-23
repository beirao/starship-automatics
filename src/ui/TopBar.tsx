import {
  BookOpen,
  Camera,
  Compass,
  Flame,
  Languages,
  Moon,
  Rocket,
  Star,
  Sun,
  Sunrise,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { Dictionary } from '../i18n/translations';
import { RAD2DEG } from '../sim/constants';
import { MISSIONS } from '../sim/missions';
import type { CameraMode, Language, LightingPreset, MissionDef, SimState } from '../sim/types';

interface TopBarProps {
  dict: Dictionary;
  lang: Language;
  onToggleLang: () => void;
  mission: MissionDef;
  completedStars: Record<string, number>;
  onSelectMission: (id: string) => void;
  simState: SimState;
  cameraMode: CameraMode;
  onChangeCamera: (mode: CameraMode) => void;
  lighting: LightingPreset;
  onChangeLighting: (preset: LightingPreset) => void;
  showVectors: boolean;
  onToggleVectors: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenGuide: () => void;
}

export function TopBar({
  dict,
  lang,
  onToggleLang,
  mission,
  completedStars,
  onSelectMission,
  simState,
  cameraMode,
  onChangeCamera,
  lighting,
  onChangeLighting,
  showVectors,
  onToggleVectors,
  muted,
  onToggleMute,
  onOpenGuide,
}: TopBarProps) {
  const fuelPct =
    simState.initialPropellant > 0
      ? Math.max(0, (simState.propellant / simState.initialPropellant) * 100)
      : 100;
  const thrustMN = simState.thrustN / 1e6;
  const tiltDeg = simState.theta * RAD2DEG;

  return (
    <header className="glass-panel pointer-events-auto flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-700/50">
      {/* Brand + Mission Selector */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2 pr-2 border-r border-slate-700/60">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500/30 to-indigo-600/30 border border-sky-400/40 flex items-center justify-center shadow-[0_0_16px_rgba(56,189,248,0.25)]">
            <Rocket className="w-4 h-4 text-sky-300" />
          </div>
          <div className="leading-tight hidden xl:block">
            <div className="text-xs font-bold tracking-wider text-slate-100">{dict.appTitle}</div>
            <div className="text-[10px] text-sky-400/80 font-medium">{dict.appSubtitle}</div>
          </div>
        </div>

        <div className="relative flex items-center gap-1.5">
          <select
            value={mission.id}
            onChange={(e) => onSelectMission(e.target.value)}
            aria-label="Mission Selector"
            className="bg-slate-900/90 hover:bg-slate-800/90 text-slate-100 text-xs font-semibold rounded-lg px-2.5 py-1.5 border border-slate-600/60 focus:outline-none focus:border-sky-400 cursor-pointer max-w-[240px]"
          >
            {MISSIONS.map((m) => {
              const stars = completedStars[m.id] ?? 0;
              const starStr = stars > 0 ? ` ${'★'.repeat(stars)}` : '';
              const mText = dict.missions[m.id];
              return (
                <option key={m.id} value={m.id}>
                  {m.code} — {mText?.title ?? m.id}
                  {starStr}
                </option>
              );
            })}
          </select>
          {(completedStars[mission.id] ?? 0) > 0 && (
            <div className="hidden sm:flex items-center gap-0.5 px-1.5 py-1 rounded-md bg-amber-500/15 border border-amber-400/30">
              {[1, 2, 3].map((i) => (
                <Star
                  key={i}
                  className={`w-3 h-3 ${
                    i <= (completedStars[mission.id] ?? 0)
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live SpaceX-Style Digital Flight Telemetry Readouts */}
      <div className="hidden lg:flex items-center gap-3 px-3 py-1 rounded-lg bg-slate-950/65 border border-slate-800/80">
        <TelemetryCell
          label={dict.ui.altitude}
          value={`${simState.zPins.toFixed(1)}`}
          unit="m"
          accent={Math.abs(simState.zPins - 95) < 2.5 ? 'text-emerald-400' : 'text-slate-100'}
        />
        <TelemetryCell
          label={dict.ui.velZ}
          value={`${simState.vz >= 0 ? '+' : ''}${simState.vz.toFixed(1)}`}
          unit="m/s"
          accent={simState.vz < -40 ? 'text-amber-400' : 'text-sky-300'}
        />
        <TelemetryCell
          label={dict.ui.posX}
          value={`${simState.xPins >= 0 ? '+' : ''}${simState.xPins.toFixed(1)}`}
          unit="m"
          accent={Math.abs(simState.xPins) < 2.2 ? 'text-emerald-400' : 'text-slate-100'}
        />
        <TelemetryCell
          label={dict.ui.tilt}
          value={`${tiltDeg >= 0 ? '+' : ''}${tiltDeg.toFixed(1)}°`}
          accent={Math.abs(tiltDeg) > 15 ? 'text-amber-400' : 'text-slate-100'}
        />
        <TelemetryCell
          label={dict.ui.thrust}
          value={`${thrustMN.toFixed(1)}`}
          unit="MN"
          accent="text-orange-300"
        />
        <TelemetryCell
          label={dict.ui.fuel}
          value={`${fuelPct.toFixed(0)}%`}
          accent={fuelPct < 15 ? 'text-rose-400' : 'text-emerald-300'}
        />
        <div className="flex items-center gap-1 pl-1 border-l border-slate-800">
          <Flame
            className={`w-3.5 h-3.5 ${
              simState.engineOutActive
                ? 'text-rose-400 animate-pulse'
                : simState.activeEngines === 13
                ? 'text-violet-400'
                : simState.activeEngines > 0
                ? 'text-sky-400'
                : 'text-slate-600'
            }`}
          />
          <span className="font-mono-num text-xs font-bold text-slate-200">
            {simState.activeEngines}
            {simState.engineOutActive && <span className="text-rose-400 ml-0.5">!</span>}
          </span>
        </div>
        {Math.abs(simState.windX) > 0.5 && (
          <div className="flex items-center gap-1 pl-1 border-l border-slate-800">
            <Wind className="w-3.5 h-3.5 text-cyan-300" />
            <span className="font-mono-num text-[11px] text-cyan-200">
              {simState.windX.toFixed(0)} m/s
            </span>
          </div>
        )}
      </div>

      {/* Camera, Lighting, Vectors, Audio, Lang & Guide Controls */}
      <div className="flex items-center gap-1.5">
        {/* Camera Pills */}
        <div className="hidden md:flex items-center bg-slate-900/80 rounded-lg p-0.5 border border-slate-700/60">
          <Camera className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
          {(['tracking', 'tower', 'fincam', 'ortho2d'] as CameraMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => onChangeCamera(mode)}
              className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                cameraMode === mode
                  ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {dict.cameras[mode]}
            </button>
          ))}
        </div>

        {/* Lighting Preset Cycle */}
        <div className="flex items-center bg-slate-900/80 rounded-lg p-0.5 border border-slate-700/60">
          {(
            [
              ['sunset', Sunrise],
              ['day', Sun],
              ['night', Moon],
            ] as const
          ).map(([preset, Icon]) => (
            <button
              key={preset}
              onClick={() => onChangeLighting(preset)}
              title={dict.lighting[preset]}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                lighting === preset
                  ? 'bg-amber-500/25 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        {/* 3D Vectors Overlay Toggle */}
        <button
          onClick={onToggleVectors}
          title={dict.vectors}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
            showVectors
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
              : 'bg-slate-900/80 text-slate-400 border-slate-700/60 hover:text-slate-200'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{dict.vectors}</span>
        </button>

        {/* Audio Mute */}
        <button
          onClick={onToggleMute}
          title={muted ? 'Unmute Audio' : 'Mute Audio'}
          className="p-1.5 rounded-lg bg-slate-900/80 border border-slate-700/60 text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-500" /> : <Volume2 className="w-3.5 h-3.5 text-sky-300" />}
        </button>

        {/* FR / EN Toggle */}
        <button
          onClick={onToggleLang}
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700/60 text-[11px] font-bold text-slate-200 hover:border-sky-400/60 transition-colors cursor-pointer"
        >
          <Languages className="w-3.5 h-3.5 text-sky-400" />
          {lang.toUpperCase()}
        </button>

        {/* Control Theory Guide Button */}
        <button
          onClick={onOpenGuide}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-[11px] font-semibold text-sky-200 transition-colors cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{dict.guide}</span>
        </button>
      </div>
    </header>
  );
}

function TelemetryCell({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  accent: string;
}) {
  return (
    <div className="flex flex-col leading-none">
      <span className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">
        {label}
      </span>
      <span className={`font-mono-num text-xs font-bold ${accent}`}>
        {value}
        {unit && <span className="text-[10px] font-normal text-slate-400 ml-0.5">{unit}</span>}
      </span>
    </div>
  );
}
