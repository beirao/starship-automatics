import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Info,
  RotateCcw,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { Dictionary } from '../i18n/translations';
import type { FlightDiagnostics, Language, MissionDef, SimState } from '../sim/types';

interface DebriefModalProps {
  dict: Dictionary;
  lang: Language;
  mission: MissionDef;
  hasNextMission: boolean;
  simState: SimState;
  diagnostics: FlightDiagnostics;
  onRetry: () => void;
  onLoadReferenceAndRetry: () => void;
  onNextMission: () => void;
  onClose: () => void;
}

export function DebriefModal({
  dict,
  lang,
  mission,
  hasNextMission,
  simState,
  diagnostics,
  onRetry,
  onLoadReferenceAndRetry,
  onNextMission,
  onClose,
}: DebriefModalProps) {
  const isCaught = simState.status === 'caught';
  const m = diagnostics.metrics;

  const gradeBadge =
    diagnostics.grade === 'S'
      ? 'from-emerald-400 to-cyan-400 text-slate-950'
      : diagnostics.grade === 'A'
      ? 'from-emerald-500 to-teal-400 text-slate-950'
      : diagnostics.grade === 'B'
      ? 'from-sky-400 to-blue-500 text-slate-950'
      : diagnostics.grade === 'C'
      ? 'from-amber-400 to-orange-500 text-slate-950'
      : 'from-rose-500 to-red-600 text-white';

  return (
    <div className="pointer-events-auto max-w-lg w-full glass-panel rounded-2xl p-5 border border-slate-600/60 shadow-[0_24px_80px_rgba(0,0,0,0.75)] space-y-4">
      {/* Header Banner */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-xl bg-gradient-to-br ${gradeBadge} flex flex-col items-center justify-center font-black shadow-lg shrink-0`}
          >
            <span className="text-lg leading-none">{diagnostics.grade}</span>
            {isCaught && <span className="text-[9px] font-bold">{diagnostics.score}</span>}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              {isCaught ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <Flame className="w-4 h-4 text-rose-400" />
              )}
              <h2
                className={`text-sm font-extrabold tracking-wide uppercase ${
                  isCaught ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {isCaught
                  ? mission.mode === 'attitude'
                    ? dict.ui.attitudeStabilized
                    : dict.ui.catchConfirmed
                  : dict.ui.rudDetected}
              </h2>
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              {isCaught ? (
                <div className="flex items-center gap-1 mt-0.5">
                  {[1, 2, 3].map((i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i <= diagnostics.stars
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                  <span className="text-[11px] text-slate-400 ml-1.5 font-mono-num">
                    {m.duration.toFixed(1)}s
                  </span>
                </div>
              ) : (
                <span className="text-rose-200 font-medium">
                  {dict.failures[simState.failureReason]}
                </span>
              )}
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Control Metrics Scorecard */}
      <div className="grid grid-cols-3 gap-2">
        <MetricBox label={dict.ui.catchErrX} value={`${m.catchErrorX.toFixed(2)} m`} />
        <MetricBox label={dict.ui.catchErrZ} value={`${m.catchErrorZ.toFixed(2)} m`} />
        <MetricBox label={dict.ui.touchdownVz} value={`${m.catchSpeedVz.toFixed(2)} m/s`} />
        <MetricBox label={dict.ui.finalTilt} value={`${m.catchTiltDeg.toFixed(1)}°`} />
        <MetricBox label={dict.ui.overshoot} value={`${m.maxOvershootM.toFixed(1)} m`} />
        <MetricBox label={dict.ui.fuelLeft} value={`${m.fuelRemainingPct.toFixed(0)}%`} />
      </div>

      {/* Automated GNC Root-Cause Diagnosis */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {dict.ui.gncDiagnosis}
        </div>
        <div className="space-y-1.5 max-h-44 overflow-y-auto gnc-scroll pr-1">
          {diagnostics.items.map((item) => (
            <div
              key={item.code}
              className={`rounded-lg p-2.5 border text-xs leading-snug ${
                item.severity === 'critical'
                  ? 'bg-rose-500/12 border-rose-500/35 text-rose-100'
                  : item.severity === 'warning'
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-100'
                  : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-100'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold mb-0.5">
                {item.severity === 'info' ? (
                  <Info className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 ${
                      item.severity === 'critical' ? 'text-rose-400' : 'text-amber-400'
                    }`}
                  />
                )}
                <span>{lang === 'fr' ? item.titleFr : item.titleEn}</span>
              </div>
              <p className="text-[11px] opacity-90">
                {lang === 'fr' ? item.detailFr : item.detailEn}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="text-[10px] text-fuchsia-300/80 text-center">{dict.ui.ghostActive}</div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          onClick={onRetry}
          className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600/70 text-xs font-bold text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {dict.ui.retryKeepGains}
        </button>

        {!isCaught && (
          <button
            onClick={onLoadReferenceAndRetry}
            className="py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {dict.ui.loadReference}
          </button>
        )}

        {isCaught && hasNextMission && (
          <button
            onClick={onNextMission}
            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(16,185,129,0.4)] cursor-pointer"
          >
            {dict.ui.nextMission}
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-950/65 border border-slate-800 px-2.5 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">{label}</div>
      <div className="font-mono-num text-xs font-bold text-slate-100 mt-0.5">{value}</div>
    </div>
  );
}
