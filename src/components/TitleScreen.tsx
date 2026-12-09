import React, { useEffect, useState } from 'react';
import { BookOpen, BarChart3, Play, RotateCcw, Download, Cpu, Users, GraduationCap } from 'lucide-react';
import { GameMode, GameState } from '../game/types';
import { getDifficultyTier } from '../game/rules';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface TitleScreenProps {
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  difficulty: number;
  onDifficultyChange: (level: number) => void;
  player1Name: string;
  player2Name: string;
  onPlayer1NameChange: (name: string) => void;
  onPlayer2NameChange: (name: string) => void;
  savedGame: GameState | null;
  onStartNew: () => void;
  onResumeSaved: () => void;
  onOpenRules: () => void;
  onOpenStats: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  mode,
  onModeChange,
  difficulty,
  onDifficultyChange,
  player1Name,
  player2Name,
  onPlayer1NameChange,
  onPlayer2NameChange,
  savedGame,
  onStartNew,
  onResumeSaved,
  onOpenRules,
  onOpenStats,
}) => {
  const tier = getDifficultyTier(difficulty);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Title-to-start Enter / Space shortcut (when not typing in a text input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartNew();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartNew]);

  return (
    <main className="min-h-dvh w-full bg-[#14171C] text-[#F4F2ED] flex items-center justify-center p-4 sm:p-8 lg:p-12 overflow-y-auto">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left column: Bespoke emblem lockup + Game Setup + Primary CTA */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Brand Emblem Lockup */}
          <div className="flex items-center gap-4">
            <svg
              viewBox="0 0 64 64"
              className="w-14 h-14 shrink-0"
              aria-hidden="true"
            >
              <rect width="64" height="64" rx="14" fill="#1F242D" stroke="#343C4A" strokeWidth="2" />
              <rect x="10" y="10" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="26" y="10" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="42" y="10" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="10" y="26" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="26" y="26" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="42" y="26" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="10" y="42" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="26" y="42" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="42" y="42" width="12" height="12" rx="3" fill="#E8E2D5" />
              <rect x="10" y="22.5" width="28" height="3.2" rx="1.6" fill="#D97706" />
              <rect x="38.5" y="26" width="3.2" height="28" rx="1.6" fill="#3B82F6" />
              <circle cx="16" cy="48" r="4.2" fill="#D97706" />
              <circle cx="48" cy="16" r="4.2" fill="#3B82F6" />
            </svg>
            <div>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#F4F2ED] text-balance">
                Wall Block
              </h1>
              <p className="text-sm text-[#A5AAB5] mt-0.5">
                Stratégie tactile 9×9 · Hors ligne
              </p>
            </div>
          </div>

          <p className="text-base text-[#C7CBD4] max-w-xl leading-relaxed">
            Atteignez la ligne opposée avant votre adversaire. Déplacez votre pion case par case ou posez vos 10 murs pour rallonger son parcours sans jamais l’enfermer.
          </p>

          {/* Configuration Surface */}
          <section className="bg-[#1B1F27] border border-white/10 rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
            {/* Mode Segmented Control (3 modes) */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[#9CA3AF]">Mode de jeu</span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#12151A] rounded-xl border border-white/5">
                <button
                  type="button"
                  onClick={() => onModeChange('ai')}
                  className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'ai'
                      ? 'bg-[#D97706] text-white'
                      : 'text-[#A5AAB5] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Cpu className="w-4 h-4 shrink-0" />
                  <span>Contre l'IA</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('local')}
                  className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'local'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#A5AAB5] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>2 Joueurs</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('coach')}
                  className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'coach'
                      ? 'bg-violet-600 text-white'
                      : 'text-[#A5AAB5] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span>Entraîneur</span>
                </button>
              </div>
            </div>

            {/* AI / Coach Difficulty or Local Player Names */}
            {mode === 'ai' || mode === 'coach' ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-4">
                  <label htmlFor="ai-difficulty-slider" className="text-xs font-medium text-[#9CA3AF]">
                    {mode === 'coach' ? "Niveau de l'entraîneur" : "Niveau de l'IA"}
                  </label>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-sm font-semibold ${mode === 'coach' ? 'text-violet-400' : 'text-amber-400'}`}>
                      {tier.label}
                    </span>
                    <span className="font-mono-num text-xs text-[#9CA3AF]">
                      {difficulty}/10 ({difficulty * 10} %)
                    </span>
                  </div>
                </div>

                <input
                  id="ai-difficulty-slider"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={difficulty}
                  onChange={(e) => onDifficultyChange(Number(e.target.value))}
                  className={`w-full h-2 bg-[#12151A] rounded-lg appearance-none cursor-pointer ${
                    mode === 'coach' ? 'accent-violet-500' : 'accent-amber-500'
                  }`}
                />

                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {[
                    { label: 'Débutant', lvl: 1 },
                    { label: 'Intermédiaire', lvl: 4 },
                    { label: 'Expert', lvl: 7 },
                    { label: 'Maître', lvl: 10 },
                  ].map((preset) => {
                    const active =
                      (preset.lvl === 1 && difficulty <= 2) ||
                      (preset.lvl === 4 && difficulty >= 3 && difficulty <= 5) ||
                      (preset.lvl === 7 && difficulty >= 6 && difficulty <= 8) ||
                      (preset.lvl === 10 && difficulty >= 9);
                    return (
                      <button
                        key={preset.lvl}
                        type="button"
                        onClick={() => onDifficultyChange(preset.lvl)}
                        className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer border ${
                          active
                            ? mode === 'coach'
                              ? 'bg-violet-500/15 border-violet-500/50 text-violet-300'
                              : 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                            : 'bg-[#14171C] border-white/5 text-[#9CA3AF] hover:text-white hover:border-white/15'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#9CA3AF]">
                  {mode === 'coach'
                    ? 'Dialogue pédagogique à chaque tour, analyse de vos murs et coup conseillé sur le plateau.'
                    : tier.description}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="p1-name-input" className="text-xs font-medium text-amber-400">
                    Joueur 1 (Ambre)
                  </label>
                  <input
                    id="p1-name-input"
                    type="text"
                    maxLength={18}
                    value={player1Name}
                    onChange={(e) => onPlayer1NameChange(e.target.value)}
                    placeholder="Joueur 1"
                    className="min-h-[44px] px-3 py-2 rounded-lg bg-[#12151A] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="p2-name-input" className="text-xs font-medium text-blue-400">
                    Joueur 2 (Cobalt)
                  </label>
                  <input
                    id="p2-name-input"
                    type="text"
                    maxLength={18}
                    value={player2Name}
                    onChange={(e) => onPlayer2NameChange(e.target.value)}
                    placeholder="Joueur 2"
                    className="min-h-[44px] px-3 py-2 rounded-lg bg-[#12151A] border border-white/10 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {/* Primary CTA */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                data-start="true"
                onClick={onStartNew}
                className="flex-1 min-h-[48px] px-6 py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{savedGame && !savedGame.winner && !savedGame.drawReason ? 'Nouvelle partie' : 'Jouer'}</span>
              </button>

              {savedGame && !savedGame.winner && !savedGame.drawReason && (
                <button
                  type="button"
                  onClick={onResumeSaved}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-[#262B36] hover:bg-[#313846] border border-white/10 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reprendre ({savedGame.moveCount} coups)</span>
                </button>
              )}
            </div>
          </section>

          {/* Secondary Utility Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenRules}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B1F27] hover:bg-[#232833] border border-white/10 text-sm font-medium text-[#D1D5DB] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-amber-400" />
              <span>Règles</span>
            </button>

            <button
              type="button"
              onClick={onOpenStats}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B1F27] hover:bg-[#232833] border border-white/10 text-sm font-medium text-[#D1D5DB] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-blue-400" />
              <span>Statistiques</span>
            </button>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B1F27] hover:bg-[#232833] border border-emerald-500/30 text-sm font-medium text-emerald-300 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Installer hors ligne</span>
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B1F27] hover:bg-[#232833] border border-white/10 text-sm font-medium text-[#D1D5DB] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Installer sur iOS</span>
              </button>
            )}
          </div>

          <p className="text-xs text-[#6B7280] hidden sm:block">
            Appuyez sur Entrée pour lancer · Fonctionne 100 % hors ligne
          </p>
        </div>

        {/* Right column: Interactive Architectural Board Preview Showcase */}
        <div className="lg:col-span-5 hidden lg:flex items-center justify-center">
          <div className="w-full max-w-[380px] aspect-square bg-[#1B1F27] border border-white/10 rounded-3xl p-5 flex flex-col justify-between shadow-2xl">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>Aperçu du plateau 9×9</span>
              <span className="font-mono-num">10 murs / joueur</span>
            </div>

            <div className="relative w-full aspect-square bg-[#BEB4A2] rounded-xl p-2">
              <div className="relative w-full h-full">
                {Array.from({ length: 81 }).map((_, idx) => {
                  const vr = Math.floor(idx / 9);
                  const vc = idx % 9;
                  const r = 8 - vr;
                  const c = vc;
                  const isP1 = r === 2 && c === 4;
                  const isP2 = r === 6 && c === 4;
                  const isGoal1 = r === 8;
                  const isGoal2 = r === 0;
                  const leftPct = ((vc * 12) / 106) * 100;
                  const topPct = ((vr * 12) / 106) * 100;
                  const sizePct = (10 / 106) * 100;

                  return (
                    <div
                      key={idx}
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`,
                        width: `${sizePct}%`,
                        height: `${sizePct}%`,
                      }}
                      className={`absolute rounded-[3px] flex items-center justify-center ${
                        isGoal1
                          ? 'bg-[#F3EBDC] border-t-2 border-t-amber-500/50'
                          : isGoal2
                          ? 'bg-[#E9EEF7] border-b-2 border-b-blue-500/50'
                          : 'bg-[#F5F1E8]'
                      }`}
                    >
                      {isP1 && (
                        <div className="w-3/4 h-3/4 rounded-full bg-[#D97706] border-2 border-[#FEF3C7] shadow-sm" />
                      )}
                      {isP2 && (
                        <div className="w-3/4 h-3/4 rounded-full bg-[#2563EB] border-2 border-[#DBEAFE] shadow-sm" />
                      )}
                    </div>
                  );
                })}
                {/* Decorative tactical walls aligned strictly inside grooves */}
                <div
                  className="absolute bg-[#B45309] rounded-full shadow-sm"
                  style={{
                    left: `${((3 * 12) / 106) * 100}%`,
                    top: `${((5 * 12 + 10) / 106) * 100}%`,
                    width: `${(22 / 106) * 100}%`,
                    height: `${(2 / 106) * 100}%`,
                  }}
                />
                <div
                  className="absolute bg-[#1D4ED8] rounded-full shadow-sm"
                  style={{
                    left: `${((4 * 12 + 10) / 106) * 100}%`,
                    top: `${((2 * 12) / 106) * 100}%`,
                    width: `${(2 / 106) * 100}%`,
                    height: `${(22 / 106) * 100}%`,
                  }}
                />
                <div
                  className="absolute bg-[#1D4ED8] rounded-full shadow-sm"
                  style={{
                    left: `${((2 * 12) / 106) * 100}%`,
                    top: `${((2 * 12 + 10) / 106) * 100}%`,
                    width: `${(22 / 106) * 100}%`,
                    height: `${(2 / 106) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span className="text-amber-400 font-medium">Ligne 1 → Ligne 9</span>
              <span className="text-blue-400 font-medium">Ligne 9 → Ligne 1</span>
            </div>
          </div>
        </div>
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1B1F27] border border-white/10 rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-white">Installer sur iPhone / iPad</h2>
            <p className="mt-2 text-sm text-[#C7CBD4] leading-relaxed">
              1. Touchez le bouton <strong>Partager</strong> dans Safari.
              <br />
              2. Sélectionnez <strong>Sur l’écran d’accueil</strong> pour jouer hors ligne.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#D97706] text-white text-sm font-semibold cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
