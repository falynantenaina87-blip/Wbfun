import React from 'react';
import { X, Trophy, RotateCcw, Home, Play, Trash2, Scale } from 'lucide-react';
import { GameState, PlayerStats, UserPreferences } from '../game/types';
import { getDifficultyTier } from '../game/rules';

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-title"
        className="w-full max-w-lg bg-[#1B1F27] border border-white/10 rounded-2xl p-6 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 id="rules-title" className="font-display text-xl font-bold text-white">
            Règles du jeu
          </h2>
          <button
            type="button"
            aria-label="Fermer les règles"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm text-[#D1D5DB] leading-relaxed">
          <div>
            <h3 className="font-semibold text-amber-400">Objectif</h3>
            <p className="mt-1">
              Chaque pion démarre au centre de sa ligne de départ (Ligne 1 pour le Joueur 1, Ligne 9 pour le Joueur 2). Le premier joueur à atteindre n’importe quelle case de la ligne opposée remporte la partie.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-white">Déplacement du pion</h3>
            <ul className="mt-1 list-disc pl-5 space-y-1">
              <li>Déplacement orthogonal d’une case (haut, bas, gauche, droite) sans traverser de mur.</li>
              <li><strong>Saut direct</strong> : si les deux pions sont face à face sans mur entre eux, vous pouvez sauter par-dessus l’adversaire.</li>
              <li><strong>Saut en diagonale</strong> : si un mur ou le bord du plateau bloque la case derrière l’adversaire, vous pouvez sauter sur une case latérale adjacente libre.</li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-blue-400">Pose de murs (10 par joueur)</h3>
            <ul className="mt-1 list-disc pl-5 space-y-1">
              <li>Chaque mur mesure 2 cases de long et se place horizontalement ou verticalement dans les rainures.</li>
              <li>Deux murs ne peuvent ni se chevaucher ni se croiser en leur milieu.</li>
              <li><strong>Règle d’enfermement</strong> : il est strictement interdit d’enfermer complètement un joueur. Chaque joueur doit toujours conserver au moins un chemin libre vers sa ligne d’arrivée.</li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-violet-400">Répétition de coups (Match nul)</h3>
            <p className="mt-1">
              Si la même position exacte (mêmes cases des deux pions, mêmes murs et même joueur au trait) se reproduit <strong>3 fois</strong> au cours de la partie, celle-ci s’achève par un <strong>match nul</strong>. Un avertissement apparaît dès la 2e répétition.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full min-h-[44px] rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-sm cursor-pointer"
        >
          Fermer
        </button>
      </div>
    </div>
  );
};

interface StatsModalProps {
  stats: PlayerStats;
  onResetStats: () => void;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({ stats, onResetStats, onClose }) => {
  const aiTotal = stats.winsVsAI + stats.lossesVsAI;
  const aiWinRate = aiTotal > 0 ? Math.round((stats.winsVsAI / aiTotal) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-title"
        className="w-full max-w-lg bg-[#1B1F27] border border-white/10 rounded-2xl p-6 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 id="stats-title" className="font-display text-xl font-bold text-white">
            Statistiques locales
          </h2>
          <button
            type="button"
            aria-label="Fermer les statistiques"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-5">
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-4">
            <div className="text-xs text-[#9CA3AF]">Parties jouées</div>
            <div className="font-mono-num text-2xl font-bold text-white mt-1">
              {stats.gamesPlayed}{' '}
              <span className="text-xs font-normal text-[#9CA3AF]">
                ({stats.draws ?? 0} {(stats.draws ?? 0) > 1 ? 'nuls' : 'nul'})
              </span>
            </div>
          </div>
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-4">
            <div className="text-xs text-[#9CA3AF]">Victoires vs IA</div>
            <div className="font-mono-num text-2xl font-bold text-amber-400 mt-1">
              {stats.winsVsAI} <span className="text-sm text-[#9CA3AF]">({aiWinRate} %)</span>
            </div>
          </div>
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-4">
            <div className="text-xs text-[#9CA3AF]">Série actuelle / Record</div>
            <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
              {stats.currentAIStreak} <span className="text-sm text-[#9CA3AF]">/ {stats.bestAIStreak}</span>
            </div>
          </div>
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-4">
            <div className="text-xs text-[#9CA3AF]">Niveau IA max battu</div>
            <div className="font-mono-num text-2xl font-bold text-blue-400 mt-1">
              {stats.highestDifficultyBeaten > 0 ? `${stats.highestDifficultyBeaten}/10` : '—'}
            </div>
          </div>
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-4">
            <div className="text-xs text-[#9CA3AF]">Victoires 2 Joueurs</div>
            <div className="font-mono-num text-lg font-bold text-white mt-1">
              J1 : {stats.winsLocalP1} · J2 : {stats.winsLocalP2}
            </div>
          </div>
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-4">
            <div className="text-xs text-[#9CA3AF]">Victoire la plus rapide</div>
            <div className="font-mono-num text-lg font-bold text-white mt-1">
              {stats.fastestWinMoves ? `${stats.fastestWinMoves} coups` : '—'}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onResetStats}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#14171C] hover:bg-rose-950/50 border border-white/10 text-xs font-medium text-rose-300 flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Réinitialiser</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-sm cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  prefs: UserPreferences;
  isLocalMode: boolean;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
  onOpenRules: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  prefs,
  isLocalMode,
  onUpdatePrefs,
  onResume,
  onRestart,
  onBackToTitle,
  onOpenRules,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-md bg-[#1B1F27] border border-white/10 rounded-2xl p-6 flex flex-col gap-5"
      >
        <h2 id="pause-title" className="font-display text-2xl font-bold text-white text-center">
          Pause
        </h2>

        <div className="space-y-3 bg-[#14171C] border border-white/5 rounded-xl p-4">
          <label className="flex items-center justify-between min-h-[40px] cursor-pointer">
            <span className="text-sm text-[#D1D5DB]">Effets sonores</span>
            <input
              type="checkbox"
              checked={prefs.soundEnabled}
              onChange={(e) => onUpdatePrefs({ soundEnabled: e.target.checked })}
              className="w-5 h-5 accent-amber-500 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between min-h-[40px] cursor-pointer">
            <span className="text-sm text-[#D1D5DB]">Aide : chemin le plus court</span>
            <input
              type="checkbox"
              checked={prefs.showShortestPath}
              onChange={(e) => onUpdatePrefs({ showShortestPath: e.target.checked })}
              className="w-5 h-5 accent-amber-500 cursor-pointer"
            />
          </label>
          {isLocalMode && (
            <label className="flex items-center justify-between min-h-[40px] cursor-pointer">
              <span className="text-sm text-[#D1D5DB]">Rotation auto du plateau (2J)</span>
              <input
                type="checkbox"
                checked={prefs.autoRotateLocal}
                onChange={(e) => onUpdatePrefs({ autoRotateLocal: e.target.checked })}
                className="w-5 h-5 accent-blue-500 cursor-pointer"
              />
            </label>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="min-h-[48px] w-full rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Reprendre la partie</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="min-h-[44px] w-full rounded-xl bg-[#262B36] hover:bg-[#313846] text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Recommencer</span>
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="min-h-[44px] w-full rounded-xl bg-[#14171C] hover:bg-[#232833] border border-white/10 text-[#D1D5DB] font-medium text-sm cursor-pointer"
          >
            Règles du jeu
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="min-h-[44px] w-full rounded-xl bg-transparent hover:bg-white/5 text-[#9CA3AF] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Menu principal</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  game: GameState;
  elapsedSeconds: number;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  game,
  elapsedSeconds,
  onPlayAgain,
  onBackToTitle,
}) => {
  const isDraw = game.drawReason !== null;
  if (!game.winner && !isDraw) return null;

  const isPlayer1Win = game.winner === 1;
  const winnerName = game.winner ? game.playerNames[game.winner] : '';
  const isAiLoss = (game.mode === 'ai' || game.mode === 'coach') && game.winner === 2;
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const formattedTime = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="w-full max-w-md bg-[#1B1F27] border border-white/10 rounded-2xl p-6 flex flex-col items-center text-center gap-5"
      >
        <div
          className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
            isDraw
              ? 'bg-violet-500/20 text-violet-300'
              : isPlayer1Win
              ? 'bg-amber-500/20 text-amber-400'
              : 'bg-blue-500/20 text-blue-400'
          }`}
        >
          {isDraw ? <Scale className="w-7 h-7" /> : <Trophy className="w-7 h-7" />}
        </div>

        <div>
          <h2 id="gameover-title" className="font-display text-2xl font-bold text-white">
            {isDraw
              ? 'Match nul par répétition'
              : isAiLoss
              ? `${winnerName} remporte la partie`
              : `${winnerName} gagne !`}
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            {isDraw
              ? 'La même position s’est reproduite 3 fois sans pose de mur.'
              : game.mode === 'ai'
              ? `Mode Contre l'IA · ${getDifficultyTier(game.aiDifficulty).label}`
              : game.mode === 'coach'
              ? `Mode Entraîneur · ${getDifficultyTier(game.aiDifficulty).label}`
              : 'Mode 2 Joueurs Local'}
          </p>
        </div>

        <div className="w-full grid grid-cols-3 gap-2.5">
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-3">
            <div className="text-[11px] text-[#9CA3AF]">Coups</div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">
              {game.moveCount}
            </div>
          </div>
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-3">
            <div className="text-[11px] text-[#9CA3AF]">Murs posés</div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">
              {game.walls.length}
            </div>
          </div>
          <div className="bg-[#14171C] border border-white/5 rounded-xl p-3">
            <div className="text-[11px] text-[#9CA3AF]">Durée</div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">
              {formattedTime}
            </div>
          </div>
        </div>

        <div className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="min-h-[48px] w-full rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Rejouer</span>
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="min-h-[44px] w-full rounded-xl bg-[#262B36] hover:bg-[#313846] text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Menu principal</span>
          </button>
        </div>
      </div>
    </div>
  );
};
