import {
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import type { Dictionary } from '../i18n/translations';
import type {
  ControlConfig,
  LoopBreakdown,
  LoopId,
  MissionDef,
  PIDGains,
  SimState,
} from '../sim/types';
import { ControlLabWidget } from './ControlLabWidget';

export type TuningTab = LoopId | 'advanced' | 'sandbox';

interface TuningPanelProps {
  dict: Dictionary;
  mission: MissionDef;
  config: ControlConfig;
  onChangeConfig: (next: ControlConfig) => void;
  activeTab: TuningTab;
  onSelectTab: (tab: TuningTab) => void;
  simState: SimState;
  paused: boolean;
  timeScale: number;
  onLaunchOrRestart: () => void;
  onTogglePause: () => void;
  onChangeTimeScale: (scale: number) => void;
  onResetGains: () => void;
  onLoadReference: () => void;
  onUpdateSandboxMission?: (updated: MissionDef) => void;
}

const SLIDER_BOUNDS: Record<LoopId, { kpMax: number; kiMax: number; kdMax: number; kpStep: number; kiStep: number; kdStep: number }> = {
  vertical: { kpMax: 3.0, kiMax: 1.5, kdMax: 4.5, kpStep: 0.05, kiStep: 0.02, kdStep: 0.05 },
  attitude: { kpMax: 9.0, kiMax: 2.5, kdMax: 8.0, kpStep: 0.1, kiStep: 0.05, kdStep: 0.1 },
  lateral: { kpMax: 1.5, kiMax: 0.2, kdMax: 1.8, kpStep: 0.005, kiStep: 0.002, kdStep: 0.02 },
};

export function TuningPanel({
  dict,
  mission,
  config,
  onChangeConfig,
  activeTab,
  onSelectTab,
  simState,
  paused,
  timeScale,
  onLaunchOrRestart,
  onTogglePause,
  onChangeTimeScale,
  onResetGains,
  onLoadReference,
  onUpdateSandboxMission,
}: TuningPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [sandboxDraft, setSandboxDraft] = useState<MissionDef>(mission);

  // Sync draft when switching into sandbox
  if (mission.isSandbox && sandboxDraft.id !== mission.id) {
    setSandboxDraft(mission);
  }

  const updateLoop = (loop: LoopId, patch: Partial<PIDGains>) => {
    onChangeConfig({
      ...config,
      [loop]: { ...config[loop], ...patch },
    });
  };

  if (collapsed) {
    return (
      <div className="pointer-events-auto">
        <button
          onClick={() => setCollapsed(false)}
          className="glass-panel p-2.5 rounded-xl text-sky-300 hover:text-white flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
        >
          <Sliders className="w-4 h-4" />
          <span>PID</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const missionText = dict.missions[mission.id];
  const isLoopUnlocked = (loop: LoopId) => mission.unlockedLoops.includes(loop);
  const loopLockedReason = (loop: LoopId) => {
    if (loop === 'vertical' && mission.autoVertical) return dict.ui.autoControlled;
    return dict.ui.lockedLoop;
  };

  const tabs: { id: TuningTab; label: string; locked?: boolean }[] = [
    { id: 'vertical', label: 'Z', locked: !isLoopUnlocked('vertical') },
    { id: 'attitude', label: 'θ', locked: !isLoopUnlocked('attitude') },
    { id: 'lateral', label: 'X', locked: !isLoopUnlocked('lateral') },
    { id: 'advanced', label: dict.loops.advanced },
  ];
  if (mission.isSandbox) {
    tabs.push({ id: 'sandbox', label: dict.loops.sandbox });
  }

  const currentLoopId: LoopId | null =
    activeTab === 'vertical' || activeTab === 'attitude' || activeTab === 'lateral'
      ? activeTab
      : null;

  return (
    <aside className="glass-panel pointer-events-auto w-[336px] max-h-[calc(100vh-88px)] rounded-xl flex flex-col overflow-hidden">
      {/* Header + Collapse */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700/50">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-bold tracking-wider uppercase text-slate-200">
            GNC PID Console
          </span>
        </div>
        <button
          onClick={() => setCollapsed(true)}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/70 cursor-pointer"
          title="Collapse"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Flight Action Bar */}
      <div className="p-2.5 border-b border-slate-800/80 space-y-2 bg-slate-950/35">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onLaunchOrRestart}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-bold tracking-wide shadow-[0_0_20px_rgba(56,189,248,0.35)] transition-all cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            {simState.status === 'ready' ? dict.launch : dict.restart}
          </button>
          <button
            onClick={onTogglePause}
            disabled={simState.status === 'ready'}
            className="px-2.5 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700/90 disabled:opacity-40 text-slate-100 text-xs font-semibold border border-slate-600/50 cursor-pointer"
            title={paused ? dict.resume : dict.pause}
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Speed + Helper Buttons */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center bg-slate-900/80 rounded-md p-0.5 border border-slate-700/60">
            {[0.25, 0.5, 1, 2].map((sp) => (
              <button
                key={sp}
                onClick={() => onChangeTimeScale(sp)}
                className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold rounded transition-colors cursor-pointer ${
                  timeScale === sp
                    ? 'bg-sky-500/30 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onResetGains}
              title={dict.resetGains}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-[10px] font-medium text-slate-300 border border-slate-700/60 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {dict.resetGains}
            </button>
            <button
              onClick={onLoadReference}
              title="Auto-Tune"
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-[10px] font-semibold text-emerald-300 border border-emerald-500/35 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              {dict.autoTune}
            </button>
            <button
              onClick={() => setHintLevel((h) => (h >= 3 ? 0 : h + 1))}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold border cursor-pointer ${
                hintLevel > 0
                  ? 'bg-amber-500/25 text-amber-200 border-amber-400/50'
                  : 'bg-slate-800/80 text-amber-300/90 border-slate-700/60 hover:bg-slate-700'
              }`}
            >
              <Lightbulb className="w-3 h-3" />
              {hintLevel > 0 ? `${hintLevel}/3` : dict.hint}
            </button>
          </div>
        </div>

        {/* Progressive Hint Drawer */}
        {hintLevel > 0 && missionText && (
          <div className="rounded-lg bg-amber-500/10 border border-amber-400/30 px-2.5 py-2 text-[11px] text-amber-100/95 leading-snug">
            <div className="font-bold text-amber-300 text-[10px] uppercase mb-0.5">
              {dict.hint} {hintLevel}/3
            </div>
            {missionText.hints[hintLevel - 1]}
          </div>
        )}
      </div>

      {/* Loop Selector Tabs */}
      <div className="flex items-center border-b border-slate-800 bg-slate-950/50 px-2 pt-1.5 gap-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => onSelectTab(t.id)}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 text-[11px] font-bold rounded-t-lg border-b-2 transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'border-sky-400 text-sky-300 bg-slate-900/70'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.locked && <Lock className="w-2.5 h-2.5 text-slate-500" />}
            {t.label}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto gnc-scroll p-3 space-y-3">
        {currentLoopId && (
          <>
            {!isLoopUnlocked(currentLoopId) ? (
              <div className="rounded-lg bg-slate-900/75 border border-slate-700/60 p-3 text-center space-y-1.5">
                <Lock className="w-5 h-5 text-slate-500 mx-auto" />
                <div className="text-xs font-semibold text-slate-300">
                  {dict.loops[currentLoopId]}
                </div>
                <div className="text-[11px] text-slate-400">{loopLockedReason(currentLoopId)}</div>
              </div>
            ) : (
              <>
                {/* P, I, D Sliders */}
                <div className="space-y-2.5">
                  <GainSlider
                    label="Kp"
                    subLabel="Proportionnel"
                    tooltip={dict.ui.kpTip}
                    value={config[currentLoopId].kp}
                    min={0}
                    max={SLIDER_BOUNDS[currentLoopId].kpMax}
                    step={SLIDER_BOUNDS[currentLoopId].kpStep}
                    accentClass=""
                    badgeColor="text-sky-300"
                    onChange={(v) => updateLoop(currentLoopId, { kp: v })}
                  />
                  <GainSlider
                    label="Ki"
                    subLabel="Intégral"
                    tooltip={dict.ui.kiTip}
                    value={config[currentLoopId].ki}
                    min={0}
                    max={SLIDER_BOUNDS[currentLoopId].kiMax}
                    step={SLIDER_BOUNDS[currentLoopId].kiStep}
                    accentClass="slider-amber"
                    badgeColor="text-amber-300"
                    onChange={(v) => updateLoop(currentLoopId, { ki: v })}
                  />
                  <GainSlider
                    label="Kd"
                    subLabel="Dérivé"
                    tooltip={dict.ui.kdTip}
                    value={config[currentLoopId].kd}
                    min={0}
                    max={SLIDER_BOUNDS[currentLoopId].kdMax}
                    step={SLIDER_BOUNDS[currentLoopId].kdStep}
                    accentClass="slider-magenta"
                    badgeColor="text-fuchsia-300"
                    onChange={(v) => updateLoop(currentLoopId, { kd: v })}
                  />
                </div>

                {/* Live P / I / D / FF Term Contribution Meter Bars */}
                <LiveTermBars
                  breakdown={simState.loops[currentLoopId]}
                  showFF={currentLoopId === 'vertical'}
                />

                {/* Quick Loop-Specific Toggles */}
                <div className="space-y-2 pt-1">
                  {currentLoopId === 'vertical' && mission.unlockedToggles.gravityFeedforward && (
                    <ToggleRow
                      label={dict.ui.gravityFF}
                      desc={dict.ui.gravityFFDesc}
                      checked={config.gravityFeedforward}
                      onChange={(checked) =>
                        onChangeConfig({ ...config, gravityFeedforward: checked })
                      }
                    />
                  )}

                  {mission.unlockedToggles.antiWindup && (
                    <ToggleRow
                      label={dict.ui.antiWindup}
                      desc={dict.ui.antiWindupDesc}
                      checked={config[currentLoopId].antiWindup}
                      onChange={(checked) => updateLoop(currentLoopId, { antiWindup: checked })}
                    />
                  )}

                  {mission.unlockedToggles.derivativeFilter && (
                    <GainSlider
                      label="τf"
                      subLabel={dict.ui.derivFilter}
                      tooltip={dict.ui.derivFilterDesc}
                      value={config[currentLoopId].derivativeFilterTau}
                      min={0}
                      max={0.25}
                      step={0.005}
                      accentClass=""
                      badgeColor="text-cyan-300"
                      onChange={(v) => updateLoop(currentLoopId, { derivativeFilterTau: v })}
                    />
                  )}
                </div>

                {/* Embedded Live S-Plane Pole-Zero Map & Step Response */}
                <ControlLabWidget
                  dict={dict}
                  gains={config[currentLoopId]}
                  loopLabel={dict.loops[currentLoopId]}
                />
              </>
            )}
          </>
        )}

        {/* Advanced Engineering Tab */}
        {activeTab === 'advanced' && (
          <div className="space-y-3">
            <ToggleRow
              label={dict.ui.gravityFF}
              desc={dict.ui.gravityFFDesc}
              checked={config.gravityFeedforward}
              onChange={(checked) => onChangeConfig({ ...config, gravityFeedforward: checked })}
            />
            <ToggleRow
              label={dict.ui.gainScheduling}
              desc={dict.ui.gainSchedulingDesc}
              checked={config.gainScheduling}
              onChange={(checked) => onChangeConfig({ ...config, gainScheduling: checked })}
            />
            <GainSlider
              label="θ_max"
              subLabel={dict.ui.maxTilt}
              tooltip={dict.ui.maxTilt}
              value={config.maxTiltDeg}
              min={5}
              max={28}
              step={1}
              accentClass=""
              badgeColor="text-sky-300"
              onChange={(v) => onChangeConfig({ ...config, maxTiltDeg: v })}
            />
            <GainSlider
              label="τ_IMU"
              subLabel={dict.ui.sensorFilter}
              tooltip={dict.ui.sensorFilterDesc}
              value={config.sensorFilterTau}
              min={0}
              max={0.15}
              step={0.005}
              accentClass="slider-magenta"
              badgeColor="text-fuchsia-300"
              onChange={(v) => onChangeConfig({ ...config, sensorFilterTau: v })}
            />
            <div className="pt-1 border-t border-slate-800 space-y-2">
              {(['vertical', 'attitude', 'lateral'] as LoopId[]).map((lid) => (
                <GainSlider
                  key={lid}
                  label={`τf (${lid[0].toUpperCase()})`}
                  subLabel={dict.loops[lid]}
                  tooltip={dict.ui.derivFilterDesc}
                  value={config[lid].derivativeFilterTau}
                  min={0}
                  max={0.25}
                  step={0.005}
                  accentClass=""
                  badgeColor="text-cyan-300"
                  onChange={(v) => updateLoop(lid, { derivativeFilterTau: v })}
                />
              ))}
            </div>
          </div>
        )}

        {/* Sandbox Mission Configurator Tab */}
        {activeTab === 'sandbox' && mission.isSandbox && onUpdateSandboxMission && (
          <div className="space-y-2.5">
            <div className="text-[11px] text-slate-400 leading-snug">{dict.ui.sandboxHint}</div>
            <GainSlider
              label="Wind"
              subLabel={dict.ui.sandboxWindBase}
              value={sandboxDraft.env.windBase}
              min={-16}
              max={16}
              step={1}
              accentClass=""
              badgeColor="text-cyan-300"
              onChange={(v) =>
                setSandboxDraft({ ...sandboxDraft, env: { ...sandboxDraft.env, windBase: v } })
              }
            />
            <GainSlider
              label="Gust"
              subLabel={dict.ui.sandboxWindGust}
              value={sandboxDraft.env.windGustAmp}
              min={0}
              max={10}
              step={0.5}
              accentClass=""
              badgeColor="text-cyan-300"
              onChange={(v) =>
                setSandboxDraft({ ...sandboxDraft, env: { ...sandboxDraft.env, windGustAmp: v } })
              }
            />
            <GainSlider
              label="IMU"
              subLabel={dict.ui.sandboxNoise}
              value={sandboxDraft.env.noiseOmega}
              min={0}
              max={0.08}
              step={0.005}
              accentClass="slider-magenta"
              badgeColor="text-fuchsia-300"
              onChange={(v) =>
                setSandboxDraft({
                  ...sandboxDraft,
                  env: {
                    ...sandboxDraft.env,
                    noiseOmega: v,
                    noiseTheta: v * 0.2,
                    noisePos: v * 4,
                    noiseVel: v * 6,
                  },
                })
              }
            />
            <GainSlider
              label="Lag"
              subLabel={dict.ui.sandboxActLag}
              value={sandboxDraft.env.actuatorLagTau}
              min={0.01}
              max={0.12}
              step={0.005}
              accentClass="slider-amber"
              badgeColor="text-amber-300"
              onChange={(v) =>
                setSandboxDraft({
                  ...sandboxDraft,
                  env: { ...sandboxDraft.env, actuatorLagTau: v },
                })
              }
            />
            <GainSlider
              label="X₀"
              subLabel={dict.ui.sandboxInitX}
              value={sandboxDraft.initial.xPins}
              min={-40}
              max={140}
              step={5}
              accentClass=""
              badgeColor="text-slate-200"
              onChange={(v) =>
                setSandboxDraft({
                  ...sandboxDraft,
                  initial: { ...sandboxDraft.initial, xPins: v },
                })
              }
            />
            <GainSlider
              label="Z₀"
              subLabel={dict.ui.sandboxInitZ}
              value={sandboxDraft.initial.zPins}
              min={150}
              max={950}
              step={25}
              accentClass=""
              badgeColor="text-slate-200"
              onChange={(v) =>
                setSandboxDraft({
                  ...sandboxDraft,
                  initial: { ...sandboxDraft.initial, zPins: v },
                })
              }
            />
            <GainSlider
              label="Vz₀"
              subLabel={dict.ui.sandboxInitVz}
              value={sandboxDraft.initial.vz}
              min={-140}
              max={0}
              step={5}
              accentClass=""
              badgeColor="text-slate-200"
              onChange={(v) =>
                setSandboxDraft({
                  ...sandboxDraft,
                  initial: { ...sandboxDraft.initial, vz: v },
                })
              }
            />
            <GainSlider
              label="θ₀"
              subLabel={dict.ui.sandboxInitTheta}
              value={sandboxDraft.initial.thetaDeg}
              min={-25}
              max={25}
              step={1}
              accentClass=""
              badgeColor="text-slate-200"
              onChange={(v) =>
                setSandboxDraft({
                  ...sandboxDraft,
                  initial: { ...sandboxDraft.initial, thetaDeg: v },
                })
              }
            />
            <ToggleRow
              label={dict.ui.sandbox13Engines}
              desc=""
              checked={sandboxDraft.env.thirteenEngineBurn}
              onChange={(checked) =>
                setSandboxDraft({
                  ...sandboxDraft,
                  env: { ...sandboxDraft.env, thirteenEngineBurn: checked },
                })
              }
            />
            <ToggleRow
              label={dict.ui.sandboxEngineOut}
              desc=""
              checked={sandboxDraft.env.engineOutAltitude > 0}
              onChange={(checked) =>
                setSandboxDraft({
                  ...sandboxDraft,
                  env: { ...sandboxDraft.env, engineOutAltitude: checked ? 215 : -1 },
                })
              }
            />
            <button
              onClick={() => onUpdateSandboxMission(sandboxDraft)}
              className="w-full py-2 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/50 text-xs font-bold text-sky-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              {dict.ui.applySandbox}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

function GainSlider({
  label,
  subLabel,
  tooltip,
  value,
  min,
  max,
  step,
  accentClass,
  badgeColor,
  onChange,
}: {
  label: string;
  subLabel: string;
  tooltip?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accentClass: string;
  badgeColor: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1" title={tooltip}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className={`font-mono-num text-xs font-bold ${badgeColor}`}>{label}</span>
          <span className="text-[10px] text-slate-400 truncate max-w-[140px]">{subLabel}</span>
        </div>
        <input
          type="number"
          value={Number(value.toFixed(3))}
          step={step}
          min={min}
          max={max}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            if (!Number.isNaN(parsed)) {
              onChange(Math.max(min, Math.min(max * 1.5, parsed)));
            }
          }}
          className="w-16 bg-slate-900/90 border border-slate-700/70 rounded px-1.5 py-0.5 text-right font-mono-num text-[11px] font-semibold text-slate-100 focus:outline-none focus:border-sky-400"
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`w-full gnc-slider ${accentClass}`}
      />
    </div>
  );
}

function LiveTermBars({ breakdown, showFF }: { breakdown: LoopBreakdown; showFF: boolean }) {
  const scale = Math.max(
    1.5,
    Math.abs(breakdown.p) + Math.abs(breakdown.i) + Math.abs(breakdown.d) + Math.abs(breakdown.ff)
  );
  const rows = [
    { name: 'P', val: breakdown.p, color: 'bg-sky-400' },
    { name: 'I', val: breakdown.i, color: 'bg-amber-400' },
    { name: 'D', val: breakdown.d, color: 'bg-fuchsia-400' },
    ...(showFF ? [{ name: 'FF', val: breakdown.ff, color: 'bg-emerald-400' }] : []),
  ];

  return (
    <div className="rounded-lg bg-slate-950/65 border border-slate-800/80 p-2 space-y-1">
      <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
        <span>Contributions Temps Réel</span>
        {breakdown.saturated && (
          <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
            SATURÉ
          </span>
        )}
      </div>
      {rows.map((r) => {
        const pct = Math.min(50, (Math.abs(r.val) / scale) * 50);
        const left = r.val >= 0 ? 50 : 50 - pct;
        return (
          <div key={r.name} className="flex items-center gap-2 text-[10px]">
            <span className="w-5 font-mono-num font-bold text-slate-300">{r.name}</span>
            <div className="relative flex-1 h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-600/80" />
              <div
                className={`absolute top-0 bottom-0 rounded-full ${r.color} transition-all duration-75`}
                style={{ left: `${left}%`, width: `${Math.max(1, pct)}%` }}
              />
            </div>
            <span className="w-11 text-right font-mono-num text-[10px] text-slate-300">
              {r.val >= 0 ? '+' : ''}
              {r.val.toFixed(2)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ToggleRow({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-2.5 p-2 rounded-lg bg-slate-900/55 border border-slate-800/80 hover:border-slate-700 cursor-pointer">
      <div className="leading-snug">
        <div className="text-[11px] font-semibold text-slate-200">{label}</div>
        {desc && <div className="text-[10px] text-slate-400 mt-0.5">{desc}</div>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 accent-sky-400 w-4 h-4 shrink-0 cursor-pointer"
      />
    </label>
  );
}
