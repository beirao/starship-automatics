import { GraduationCap, Play, Target, X } from 'lucide-react';
import type { Dictionary } from '../i18n/translations';
import type { MissionDef } from '../sim/types';

interface MissionBriefingProps {
  dict: Dictionary;
  mission: MissionDef;
  onStart: () => void;
  onDismiss: () => void;
}

export function MissionBriefing({ dict, mission, onStart, onDismiss }: MissionBriefingProps) {
  const mText = dict.missions[mission.id];
  if (!mText) return null;

  return (
    <div className="pointer-events-auto max-w-md w-full glass-panel rounded-2xl p-5 border border-sky-400/35 shadow-[0_20px_60px_rgba(0,0,0,0.65)] space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-[10px] font-bold tracking-wider uppercase text-sky-300 mb-1.5">
            {mission.code} • {mText.subtitle}
          </div>
          <h2 className="text-base font-bold text-white leading-snug">{mText.title}</h2>
        </div>
        <button
          onClick={onDismiss}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-slate-300 leading-relaxed">{mText.briefing}</p>

      <div className="space-y-2">
        <div className="rounded-lg bg-sky-500/10 border border-sky-400/25 p-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-0.5">
            <GraduationCap className="w-3.5 h-3.5" />
            {dict.ui.briefingConcept}
          </div>
          <div className="text-xs font-medium text-slate-100">{mText.concept}</div>
        </div>

        <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/25 p-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 mb-0.5">
            <Target className="w-3.5 h-3.5" />
            {dict.ui.briefingObjective}
          </div>
          <div className="text-xs text-slate-200 leading-snug">{mText.objective}</div>
        </div>
      </div>

      <button
        onClick={onStart}
        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(56,189,248,0.4)] transition-all cursor-pointer"
      >
        <Play className="w-4 h-4 fill-white" />
        {dict.ui.startFlight}
      </button>
    </div>
  );
}
