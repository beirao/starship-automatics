import { useEffect, useMemo, useRef } from 'react';
import type { Dictionary } from '../i18n/translations';
import { analyzeLoop } from '../sim/analysis';
import type { PIDGains, StabilityClass } from '../sim/types';

interface ControlLabWidgetProps {
  dict: Dictionary;
  gains: PIDGains;
  loopLabel: string;
}

const STABILITY_COLORS: Record<StabilityClass, string> = {
  unstable: 'text-rose-400 bg-rose-500/15 border-rose-500/40',
  marginal: 'text-amber-300 bg-amber-500/15 border-amber-500/40',
  underdamped: 'text-amber-200 bg-amber-500/10 border-amber-400/35',
  optimal: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/40',
  overdamped: 'text-sky-300 bg-sky-500/15 border-sky-400/35',
};

export function ControlLabWidget({ dict, gains, loopLabel }: ControlLabWidgetProps) {
  const analysis = useMemo(() => analyzeLoop(gains), [gains]);
  const poleCanvasRef = useRef<HTMLCanvasElement>(null);
  const stepCanvasRef = useRef<HTMLCanvasElement>(null);

  // Draw S-Plane Pole-Zero Plot
  useEffect(() => {
    const canvas = poleCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 136;
    const h = 94;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#070c16';
    ctx.fillRect(0, 0, w, h);

    // Coordinate range: Re in [-4.5, +1.5], Im in [-3.2, +3.2]
    const reMin = -4.5;
    const reMax = 1.5;
    const imMax = 3.2;
    const toX = (re: number) => ((re - reMin) / (reMax - reMin)) * w;
    const toY = (im: number) => (0.5 - im / (2 * imMax)) * h;
    const zeroX = toX(0);
    const zeroY = toY(0);

    // Unstable Right-Half Plane shading (Re > 0)
    ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
    ctx.fillRect(zeroX, 0, w - zeroX, h);

    // Optimal damping cone (zeta >= 0.7 -> |Im| <= |Re|)
    ctx.beginPath();
    ctx.moveTo(zeroX, zeroY);
    ctx.lineTo(0, toY(4.5));
    ctx.lineTo(0, toY(-4.5));
    ctx.closePath();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.fill();

    // Axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(zeroX, 0);
    ctx.lineTo(zeroX, h);
    ctx.moveTo(0, zeroY);
    ctx.lineTo(w, zeroY);
    ctx.stroke();

    // Axis labels
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '8px monospace';
    ctx.fillText('jω', zeroX + 3, 9);
    ctx.fillText('σ', w - 10, zeroY - 3);

    // Draw closed-loop poles as crisp X markers
    for (const p of analysis.poles) {
      const px = Math.max(5, Math.min(w - 5, toX(p.re)));
      const py = Math.max(5, Math.min(h - 5, toY(p.im)));
      const unstable = p.re > 0.01;
      ctx.strokeStyle = unstable ? '#f87171' : analysis.stability === 'optimal' ? '#34d399' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 3.5, py - 3.5);
      ctx.lineTo(px + 3.5, py + 3.5);
      ctx.moveTo(px + 3.5, py - 3.5);
      ctx.lineTo(px - 3.5, py + 3.5);
      ctx.stroke();
    }
  }, [analysis]);

  // Draw Predicted Unit Step Response
  useEffect(() => {
    const canvas = stepCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 136;
    const h = 94;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#070c16';
    ctx.fillRect(0, 0, w, h);

    const pts = analysis.stepResponse;
    const tMax = pts[pts.length - 1]?.t || 8;
    const yMin = -0.15;
    const yMax = 1.65;
    const toX = (t: number) => 4 + (t / tMax) * (w - 8);
    const toY = (y: number) => h - 6 - ((y - yMin) / (yMax - yMin)) * (h - 12);

    // Reference y = 1.0 dashed line
    const refY = toY(1.0);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(4, refY);
    ctx.lineTo(w - 4, refY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2% settling band
    ctx.fillStyle = 'rgba(16, 185, 129, 0.09)';
    ctx.fillRect(4, toY(1.04), w - 8, toY(0.96) - toY(1.04));

    // Step curve
    ctx.strokeStyle =
      analysis.stability === 'unstable'
        ? '#f87171'
        : analysis.stability === 'optimal'
        ? '#34d399'
        : '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const px = toX(pt.t);
      const py = Math.max(2, Math.min(h - 2, toY(pt.y)));
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.font = '8px monospace';
    ctx.fillText('1.0', 5, refY - 3);
    ctx.fillText(`${tMax.toFixed(0)}s`, w - 18, h - 3);
  }, [analysis]);

  return (
    <div className="rounded-lg bg-slate-950/75 border border-slate-800/90 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {loopLabel} — Labo Linéaire
        </span>
        <span
          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
            STABILITY_COLORS[analysis.stability]
          }`}
        >
          {dict.stability[analysis.stability]}
        </span>
      </div>

      {/* Metrics row: wn, zeta, Mp%, ts */}
      <div className="grid grid-cols-4 gap-1 text-center bg-slate-900/70 rounded-md py-1 px-1">
        <div>
          <div className="text-[9px] text-slate-400">ωn</div>
          <div className="font-mono-num text-[11px] font-bold text-sky-300">
            {analysis.wn.toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-slate-400">ζ</div>
          <div
            className={`font-mono-num text-[11px] font-bold ${
              analysis.zeta >= 0.65 && analysis.zeta <= 1.2
                ? 'text-emerald-300'
                : analysis.zeta < 0.35
                ? 'text-rose-400'
                : 'text-amber-300'
            }`}
          >
            {analysis.zeta.toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-slate-400">Mp</div>
          <div className="font-mono-num text-[11px] font-bold text-slate-200">
            {analysis.predictedOvershootPct.toFixed(0)}%
          </div>
        </div>
        <div>
          <div className="text-[9px] text-slate-400">ts</div>
          <div className="font-mono-num text-[11px] font-bold text-slate-200">
            {Number.isFinite(analysis.predictedSettlingTime)
              ? `${analysis.predictedSettlingTime.toFixed(1)}s`
              : '∞'}
          </div>
        </div>
      </div>

      {/* Side-by-side S-Plane & Step Response Canvases */}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col items-center">
          <span className="text-[9px] text-slate-400 mb-1">{dict.ui.poleZeroTitle}</span>
          <canvas
            ref={poleCanvasRef}
            className="w-[136px] h-[94px] rounded border border-slate-800"
          />
        </div>
        <div className="flex flex-col items-center">
          <span className="text-[9px] text-slate-400 mb-1">{dict.ui.stepPreviewTitle}</span>
          <canvas
            ref={stepCanvasRef}
            className="w-[136px] h-[94px] rounded border border-slate-800"
          />
        </div>
      </div>
    </div>
  );
}
