import { Activity, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Dictionary } from '../i18n/translations';
import { RAD2DEG } from '../sim/constants';
import type { LoopId, MissionDef, SimState, TelemetrySample } from '../sim/types';

type ScopeTab = 'tracking' | 'pid' | 'actuators' | 'block';

interface TelemetryPanelProps {
  dict: Dictionary;
  mission: MissionDef;
  simState: SimState;
  telemetryRef: React.MutableRefObject<TelemetrySample[]>;
  activeLoop: LoopId;
  onSelectLoop: (loop: LoopId) => void;
}

export function TelemetryPanel({
  dict,
  mission,
  simState,
  telemetryRef,
  activeLoop,
  onSelectLoop,
}: TelemetryPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<ScopeTab>('tracking');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // 60fps imperative high-DPI canvas oscilloscope renderer (zero React churn!)
  useEffect(() => {
    if (collapsed || tab === 'block') return;
    let rafId = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = 294;
        const h = 230;
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }
        const ctx = canvas.getContext('2d')!;
        ctx.save();
        ctx.scale(dpr, dpr);

        ctx.fillStyle = '#060a13';
        ctx.fillRect(0, 0, w, h);

        const samples = telemetryRef.current;
        const windowSec = 14;
        const tEnd = samples.length > 0 ? samples[samples.length - 1].t : 10;
        const tStart = Math.max(0, tEnd - windowSec);
        const visible = samples.filter((s) => s.t >= tStart);

        if (tab === 'tracking') {
          // 3 stacked strips: Altitude Z, Lateral X, Attitude Theta
          drawStrip(ctx, 0, 0, w, 74, 'Z (m)', visible, tStart, Math.max(tEnd, tStart + 4), [
            { get: (s) => s.zRef, color: '#38bdf8', dashed: true },
            { get: (s) => s.zPins, color: '#f8fafc', dashed: false },
          ]);
          drawStrip(ctx, 0, 78, w, 74, 'X (m)', visible, tStart, Math.max(tEnd, tStart + 4), [
            { get: (s) => s.xRef, color: '#38bdf8', dashed: true },
            { get: (s) => s.xPins, color: '#34d399', dashed: false },
          ]);
          drawStrip(ctx, 0, 156, w, 74, 'θ (°)', visible, tStart, Math.max(tEnd, tStart + 4), [
            { get: (s) => s.thetaRefDeg, color: '#38bdf8', dashed: true },
            { get: (s) => s.thetaDeg, color: '#fbbf24', dashed: false },
          ]);
        } else if (tab === 'pid') {
          const title = `P / I / D (${activeLoop.toUpperCase()})`;
          const series =
            activeLoop === 'vertical'
              ? [
                  { get: (s: TelemetrySample) => s.vP, color: '#38bdf8', dashed: false },
                  { get: (s: TelemetrySample) => s.vI, color: '#f59e0b', dashed: false },
                  { get: (s: TelemetrySample) => s.vD, color: '#e879f9', dashed: false },
                  { get: (s: TelemetrySample) => s.vFF, color: '#10b981', dashed: true },
                ]
              : activeLoop === 'attitude'
              ? [
                  { get: (s: TelemetrySample) => s.aP, color: '#38bdf8', dashed: false },
                  { get: (s: TelemetrySample) => s.aI, color: '#f59e0b', dashed: false },
                  { get: (s: TelemetrySample) => s.aD, color: '#e879f9', dashed: false },
                ]
              : [
                  { get: (s: TelemetrySample) => s.lP, color: '#38bdf8', dashed: false },
                  { get: (s: TelemetrySample) => s.lI, color: '#f59e0b', dashed: false },
                  { get: (s: TelemetrySample) => s.lD, color: '#e879f9', dashed: false },
                ];
          drawStrip(ctx, 0, 0, w, 230, title, visible, tStart, Math.max(tEnd, tStart + 4), series, true);
        } else if (tab === 'actuators') {
          drawStrip(
            ctx,
            0,
            0,
            w,
            112,
            'THROTTLE (%)',
            visible,
            tStart,
            Math.max(tEnd, tStart + 4),
            [{ get: (s) => s.throttle * 100, color: '#fb923c', dashed: false }],
            false,
            [0, 105]
          );
          drawStrip(
            ctx,
            0,
            118,
            w,
            112,
            'TVC GIMBAL (°)',
            visible,
            tStart,
            Math.max(tEnd, tStart + 4),
            [{ get: (s) => s.gimbalDeg, color: '#a78bfa', dashed: false }],
            true,
            [-17, 17],
            [-15, 15]
          );
        }

        ctx.restore();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [collapsed, tab, activeLoop, telemetryRef]);

  if (collapsed) {
    return (
      <div className="pointer-events-auto">
        <button
          onClick={() => setCollapsed(false)}
          className="glass-panel p-2.5 rounded-xl text-sky-300 hover:text-white flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <Activity className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const cr = simState.catchReadiness;

  return (
    <aside className="glass-panel pointer-events-auto w-[320px] max-h-[calc(100vh-88px)] rounded-xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700/50">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold tracking-wider uppercase text-slate-200">
            Télémétrie & Scope
          </span>
        </div>
        <button
          onClick={() => setCollapsed(true)}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/70 cursor-pointer"
          title="Collapse"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Catch Window Readiness LEDs */}
      <div className="p-2.5 border-b border-slate-800/80 bg-slate-950/40 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span>
            {mission.mode === 'attitude' ? dict.ui.attitudeTarget : dict.ui.catchWindow}
          </span>
          <span className="font-mono-num text-emerald-400">
            {simState.status === 'caught'
              ? 'LOCKED'
              : cr.holdProgress > 0
              ? `${Math.round(cr.holdProgress * 100)}%`
              : `${simState.t.toFixed(1)}s`}
          </span>
        </div>

        {mission.mode === 'attitude' ? (
          <div className="grid grid-cols-2 gap-1.5">
            <LedPill
              label="θ"
              val={`${(simState.theta * RAD2DEG).toFixed(1)}°`}
              ok={cr.thetaOk}
            />
            <LedPill
              label="ω"
              val={`${(simState.omega * RAD2DEG).toFixed(1)}°/s`}
              ok={cr.omegaOk}
            />
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-1">
            <LedPill label="ΔX" val={`${simState.xPins.toFixed(1)}`} ok={cr.dxOk} />
            <LedPill label="ΔZ" val={`${(simState.zPins - 95).toFixed(1)}`} ok={cr.dzOk} />
            <LedPill label="Vz" val={`${simState.vz.toFixed(1)}`} ok={cr.vzOk} />
            <LedPill label="Vx" val={`${simState.vx.toFixed(1)}`} ok={cr.vxOk} />
            <LedPill label="θ" val={`${(simState.theta * RAD2DEG).toFixed(1)}°`} ok={cr.thetaOk} />
          </div>
        )}

        {/* Catch Hold Progress Bar */}
        <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-75"
            style={{ width: `${simState.status === 'caught' ? 100 : cr.holdProgress * 100}%` }}
          />
        </div>
      </div>

      {/* Scope Mode Tabs */}
      <div className="flex items-center border-b border-slate-800 bg-slate-950/50 px-2 pt-1 gap-1">
        {(
          [
            ['tracking', dict.ui.scopeTracking],
            ['pid', dict.ui.scopePid],
            ['actuators', dict.ui.scopeActuators],
            ['block', dict.ui.scopeBlock],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 py-1.5 text-[10px] font-bold rounded-t-md border-b-2 transition-colors cursor-pointer ${
              tab === id
                ? 'border-emerald-400 text-emerald-300 bg-slate-900/70'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Scope Content */}
      <div className="p-3 space-y-2 overflow-y-auto gnc-scroll">
        {tab !== 'block' ? (
          <>
            <canvas
              ref={canvasRef}
              className="w-[294px] h-[230px] rounded-lg border border-slate-800 block mx-auto"
            />
            {tab === 'tracking' && (
              <div className="flex items-center justify-center gap-3 text-[10px] text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="w-3 h-0.5 border-t border-dashed border-sky-400" /> Consigne
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-0.5 bg-white" /> Z
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-0.5 bg-emerald-400" /> X
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-0.5 bg-amber-400" /> θ
                </span>
              </div>
            )}
            {tab === 'pid' && (
              <div className="flex items-center justify-center gap-3 text-[10px] text-slate-400">
                <span className="text-sky-400 font-bold">■ P</span>
                <span className="text-amber-400 font-bold">■ I</span>
                <span className="text-fuchsia-400 font-bold">■ D</span>
                {activeLoop === 'vertical' && (
                  <span className="text-emerald-400 font-bold">--- FF</span>
                )}
              </div>
            )}
          </>
        ) : (
          <InteractiveBlockDiagram
            simState={simState}
            activeLoop={activeLoop}
            onSelectLoop={onSelectLoop}
          />
        )}
      </div>
    </aside>
  );
}

function LedPill({ label, val, ok }: { label: string; val: string; ok: boolean }) {
  return (
    <div
      className={`rounded-md py-1 px-1 text-center border transition-colors ${
        ok
          ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
          : 'bg-slate-900/75 border-slate-800 text-slate-400'
      }`}
    >
      <div className="text-[9px] font-bold leading-none">{label}</div>
      <div className="font-mono-num text-[10px] font-semibold mt-0.5 leading-none">{val}</div>
    </div>
  );
}

function InteractiveBlockDiagram({
  simState,
  activeLoop,
  onSelectLoop,
}: {
  simState: SimState;
  activeLoop: LoopId;
  onSelectLoop: (loop: LoopId) => void;
}) {
  const blockCls = (loop: LoopId, sat: boolean) =>
    `w-full text-left p-2 rounded-lg border transition-all cursor-pointer ${
      activeLoop === loop
        ? 'bg-sky-500/15 border-sky-400/70 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
        : 'bg-slate-900/75 border-slate-700/70 hover:border-slate-500'
    } ${sat ? 'ring-1 ring-rose-500/70' : ''}`;

  return (
    <div className="space-y-2 text-[10px]">
      <div className="text-center py-1.5 px-2 rounded-md bg-cyan-500/10 border border-cyan-500/35 text-cyan-200 font-semibold">
        GUIDANCE — Xref: {simState.xRef.toFixed(1)}m | Zref: {simState.zRef.toFixed(1)}m
      </div>

      <div className="grid grid-cols-2 gap-2">
        {/* Lateral -> Attitude Cascade */}
        <div className="space-y-1.5">
          <button
            onClick={() => onSelectLoop('lateral')}
            className={blockCls('lateral', simState.loops.lateral.saturated)}
          >
            <div className="font-bold text-emerald-300">PID LATÉRAL (X)</div>
            <div className="font-mono-num text-slate-300 mt-0.5">
              e={simState.loops.lateral.error.toFixed(1)}m → θref=
              {(simState.thetaRef * RAD2DEG).toFixed(1)}°
            </div>
          </button>
          <div className="text-center text-slate-500 text-[9px]">↓ Cascade (θ_ref)</div>
          <button
            onClick={() => onSelectLoop('attitude')}
            className={blockCls('attitude', simState.loops.attitude.saturated)}
          >
            <div className="font-bold text-amber-300">PID ASSIETTE (θ)</div>
            <div className="font-mono-num text-slate-300 mt-0.5">
              e={(simState.loops.attitude.error * RAD2DEG).toFixed(1)}° → δ=
              {(simState.gimbalActual * RAD2DEG).toFixed(1)}°
            </div>
          </button>
        </div>

        {/* Vertical Loop */}
        <div className="flex flex-col justify-between">
          <button
            onClick={() => onSelectLoop('vertical')}
            className={`${blockCls('vertical', simState.loops.vertical.saturated)} h-full flex flex-col justify-between`}
          >
            <div>
              <div className="font-bold text-sky-300">PID ALTITUDE (Z)</div>
              <div className="font-mono-num text-slate-300 mt-1">
                e={simState.loops.vertical.error.toFixed(1)}m
              </div>
            </div>
            <div className="font-mono-num text-orange-300 mt-2">
              Throttle: {(simState.throttleActual * 100).toFixed(0)}%
              <br />
              ({(simState.thrustN / 1e6).toFixed(1)} MN)
            </div>
          </button>
        </div>
      </div>

      <div className="text-center py-1.5 px-2 rounded-md bg-slate-900/90 border border-slate-700 text-slate-200 font-semibold">
        SUPER HEAVY (m={(simState.mass / 1000).toFixed(0)}t • TVC + Grid Fins + Vent)
      </div>
    </div>
  );
}

interface SeriesSpec {
  get: (s: TelemetrySample) => number;
  color: string;
  dashed: boolean;
}

function drawStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  samples: TelemetrySample[],
  tStart: number,
  tEnd: number,
  series: SeriesSpec[],
  showZero = false,
  fixedRange?: [number, number],
  satLines?: [number, number]
) {
  ctx.fillStyle = '#080e1a';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  let minV = fixedRange ? fixedRange[0] : Infinity;
  let maxV = fixedRange ? fixedRange[1] : -Infinity;
  if (!fixedRange) {
    for (const s of samples) {
      for (const ser of series) {
        const v = ser.get(s);
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
    if (!Number.isFinite(minV)) {
      minV = -5;
      maxV = 5;
    }
    if (showZero) {
      minV = Math.min(minV, -0.5);
      maxV = Math.max(maxV, 0.5);
    }
    const pad = Math.max(1, (maxV - minV) * 0.15);
    minV -= pad;
    maxV += pad;
  }

  const toX = (t: number) => x + 4 + ((t - tStart) / Math.max(0.1, tEnd - tStart)) * (w - 8);
  const toY = (v: number) => y + h - 5 - ((v - minV) / Math.max(1e-4, maxV - minV)) * (h - 14);

  if (showZero && minV < 0 && maxV > 0) {
    const zy = toY(0);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x + 4, zy);
    ctx.lineTo(x + w - 4, zy);
    ctx.stroke();
  }

  if (satLines) {
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.setLineDash([4, 3]);
    for (const sv of satLines) {
      const sy = toY(sv);
      ctx.beginPath();
      ctx.moveTo(x + 4, sy);
      ctx.lineTo(x + w - 4, sy);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  for (const ser of series) {
    if (samples.length < 2) continue;
    ctx.strokeStyle = ser.color;
    ctx.lineWidth = ser.dashed ? 1.2 : 1.65;
    if (ser.dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    samples.forEach((s, i) => {
      const px = toX(s.t);
      const py = Math.max(y + 2, Math.min(y + h - 2, toY(ser.get(s))));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Labels
  ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
  ctx.font = 'bold 9px monospace';
  ctx.fillText(label, x + 6, y + 11);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.font = '8px monospace';
  ctx.fillText(maxV.toFixed(0), x + w - 26, y + 10);
  ctx.fillText(minV.toFixed(0), x + w - 26, y + h - 4);
}
