import React from 'react';
import { GraduationCap, Lightbulb, Sparkles } from 'lucide-react';
import { CoachAdvice, EXTRA_COACH_TIPS } from '../game/coach';

interface CoachPanelProps {
  advice: CoachAdvice;
  showHint: boolean;
  onToggleHint: () => void;
  tipIndex: number;
  onNextTip: () => void;
  isAiThinking: boolean;
}

export const CoachPanel: React.FC<CoachPanelProps> = ({
  advice,
  showHint,
  onToggleHint,
  tipIndex,
  onNextTip,
  isAiThinking,
}) => {
  const extraTip =
    tipIndex > 0
      ? EXTRA_COACH_TIPS[(tipIndex - 1) % EXTRA_COACH_TIPS.length]
      : advice.extraTip;

  return (
    <section
      data-testid="coach-panel"
      aria-label="Analyse de l'entraîneur"
      className="bg-[#1B1F27] border border-violet-500/35 rounded-xl p-3 sm:p-3.5 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-violet-600/25 border border-violet-400/40 flex items-center justify-center text-violet-300 shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              Entraîneur
              <span className="text-violet-300 font-normal"> · {advice.situationLabel}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onNextTip}
          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#14171C] hover:bg-white/5 border border-white/10 text-[11px] font-medium text-[#D1D5DB] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3 h-3 text-violet-400" />
          <span>Astuce</span>
        </button>
      </div>

      <p className="text-xs text-[#E5E7EB] leading-relaxed">
        {isAiThinking ? "J'analyse votre coup et prépare ma réponse…" : advice.commentary}
      </p>

      {!isAiThinking && showHint && advice.recommendationText && (
        <div
          data-testid="coach-hint-box"
          className="bg-violet-950/45 border border-violet-500/40 rounded-lg px-2.5 py-2 text-xs text-violet-100 space-y-1.5"
        >
          <div className="flex items-start gap-1.5">
            <span className="w-2 h-2 rounded-full bg-violet-400 mt-1 shrink-0" />
            <div>
              <span className="font-semibold text-violet-300">{advice.recommendationText}</span>{' '}
              <span className="text-[11px] text-violet-200/90">{extraTip}</span>
            </div>
          </div>

          {advice.visuals.alternativeText && (
            <div className="flex items-start gap-1.5 text-[11px] text-cyan-200">
              <span className="w-2 h-2 rounded-full bg-cyan-400 mt-1 shrink-0" />
              <span>{advice.visuals.alternativeText}</span>
            </div>
          )}

          {advice.visuals.threatText && (
            <div className="flex items-start gap-1.5 text-[11px] text-rose-200">
              <span className="w-2 h-2 rounded-full bg-rose-400 mt-1 shrink-0" />
              <span>{advice.visuals.threatText}</span>
            </div>
          )}

          {advice.visuals.problemWallText && (
            <div className="flex items-start gap-1.5 text-[11px] text-orange-200">
              <span className="w-2 h-2 rounded-full bg-orange-400 mt-1 shrink-0" />
              <span>{advice.visuals.problemWallText}</span>
            </div>
          )}

          <div className="pt-1 border-t border-white/10 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[#C7CBD4]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-violet-400" />
              <span>Solution</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              <span>Idée</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              <span>Menace</span>
            </span>
            {advice.visuals.problemWallText && (
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-orange-400" />
                <span>Faille</span>
              </span>
            )}
          </div>
        </div>
      )}

      {!isAiThinking && !showHint && tipIndex > 0 && (
        <div className="bg-[#14171C] border border-white/8 rounded-lg px-2.5 py-1.5 text-[11px] text-[#C7CBD4]">
          {extraTip}
        </div>
      )}

      {advice.suggestedMove && (
        <button
          type="button"
          data-testid="toggle-coach-hint"
          disabled={isAiThinking}
          onClick={onToggleHint}
          className={`min-h-[38px] w-full px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
            showHint
              ? 'bg-violet-600 border-violet-400 text-white'
              : 'bg-violet-600/15 hover:bg-violet-600/25 border-violet-500/40 text-violet-200'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>{showHint ? 'Masquer les conseils visuels' : 'Voir les conseils visuels'}</span>
        </button>
      )}
    </section>
  );
};
