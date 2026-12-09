import React from 'react';
import { Loader2 } from 'lucide-react';
import { INITIAL_WALLS, PlayerId } from '../game/types';

interface PlayerHudCardProps {
  player: PlayerId;
  name: string;
  wallsLeft: number;
  isActive: boolean;
  isAiThinking?: boolean;
  shortestPathLen?: number | null;
  compact?: boolean;
}

export const PlayerHudCard: React.FC<PlayerHudCardProps> = ({
  player,
  name,
  wallsLeft,
  isActive,
  isAiThinking = false,
  shortestPathLen = null,
  compact = false,
}) => {
  const isP1 = player === 1;
  const accentBorder = isActive
    ? isP1
      ? 'border-amber-500/70 bg-[#1F242E]'
      : 'border-blue-500/70 bg-[#1F242E]'
    : 'border-white/8 bg-[#191D24]';

  return (
    <div
      data-testid={`player-card-${player}`}
      className={`rounded-xl border transition-colors ${accentBorder} ${
        compact ? 'px-3 py-2' : 'p-3.5 sm:p-4'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full shrink-0 flex items-center justify-center border-2 text-xs font-bold text-white ${
              isP1
                ? 'bg-[#D97706] border-[#FEF3C7]'
                : 'bg-[#2563EB] border-[#DBEAFE]'
            }`}
          >
            {isP1 ? 'J1' : name.startsWith('IA') ? 'IA' : name.startsWith('Entr') ? 'EN' : 'J2'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white truncate max-w-[140px]">
                {name}
              </span>
              {isActive && !isAiThinking && (
                <span
                  className={`text-[11px] font-medium whitespace-nowrap ${
                    isP1 ? 'text-amber-400' : 'text-blue-400'
                  }`}
                >
                  À jouer
                </span>
              )}
              {isAiThinking && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 whitespace-nowrap">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Réflexion…</span>
                </span>
              )}
            </div>
            {shortestPathLen !== null && (
              <div className="text-[11px] text-[#9CA3AF] font-mono-num">
                Chemin : {shortestPathLen} {shortestPathLen > 1 ? 'cases' : 'case'}
              </div>
            )}
          </div>
        </div>

        {/* Wall count */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-[#9CA3AF] hidden sm:inline">Murs</span>
          <span
            data-testid={`walls-left-${player}`}
            className={`font-mono-num text-sm sm:text-base font-bold ${
              wallsLeft === 0
                ? 'text-[#6B7280]'
                : isP1
                ? 'text-amber-400'
                : 'text-blue-400'
            }`}
          >
            {wallsLeft}/{INITIAL_WALLS}
          </span>
        </div>
      </div>

      {/* 10 visual wall pips */}
      <div className="mt-2 grid grid-cols-10 gap-1" aria-hidden="true">
        {Array.from({ length: INITIAL_WALLS }).map((_, idx) => {
          const filled = idx < wallsLeft;
          return (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                filled
                  ? isP1
                    ? 'bg-amber-500'
                    : 'bg-blue-500'
                  : 'bg-white/10'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};
