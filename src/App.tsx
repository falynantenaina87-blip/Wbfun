import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Footprints,
  Pause,
  RefreshCw,
  Route,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ActionTool,
  AppScreenState,
  Coord,
  GameMode,
  GameState,
  PlayerStats,
  UserPreferences,
  WallInvalidReason,
  WallPlacement,
} from './game/types';
import {
  applyMove,
  createInitialGameState,
  formatCoordLabel,
  getDifficultyTier,
  getGoalRow,
  getShortestPath,
  isGameFinished,
  undoMove,
} from './game/rules';
import { computeAIMove } from './game/ai';
import { buildCoachAdvice } from './game/coach';
import {
  DEFAULT_STATS,
  loadPreferences,
  loadSavedGame,
  loadStats,
  recordCompletedGame,
  saveActiveGame,
  savePreferences,
  saveStats,
} from './game/storage';
import {
  playInvalidSound,
  playPawnMoveSound,
  playVictorySound,
  playWallPlaceSound,
} from './game/sound';
import { TitleScreen } from './components/TitleScreen';
import { GameBoard } from './components/GameBoard';
import { PlayerHudCard } from './components/PlayerHudCard';
import { CoachPanel } from './components/CoachPanel';
import {
  GameOverModal,
  PauseModal,
  RulesModal,
  StatsModal,
} from './components/GameModals';

export default function App() {
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPreferences());
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [savedGame, setSavedGame] = useState<GameState | null>(() => loadSavedGame());

  const [selectedMode, setSelectedMode] = useState<GameMode>(
    () => savedGame?.mode ?? 'ai'
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<number>(
    () => savedGame?.aiDifficulty ?? 5
  );

  const [screen, setScreen] = useState<AppScreenState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const [game, setGame] = useState<GameState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return createInitialGameState({
          mode: 'ai',
          aiDifficulty: 5,
          player1Name: loadPreferences().player1Name,
          player2Name: loadPreferences().player2Name,
        });
      }
    }
    return (
      savedGame ??
      createInitialGameState({
        mode: 'ai',
        aiDifficulty: 5,
      })
    );
  });

  const [actionTool, setActionTool] = useState<ActionTool>('move');
  const [stagedWall, setStagedWall] = useState<WallPlacement | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    () => savedGame?.elapsedSeconds ?? 0
  );

  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showCoachHint, setShowCoachHint] = useState(false);
  const [coachTipIdx, setCoachTipIdx] = useState(0);

  const feedbackTimerRef = useRef<number | null>(null);
  const recordedWinGameRef = useRef<boolean>(false);

  // Sync game state to body dataset
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Persist preferences
  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  const showTempFeedback = useCallback((msg: string) => {
    setFeedbackMsg(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackMsg(null);
      feedbackTimerRef.current = null;
    }, 3200);
  }, []);

  // Elapsed time counter while actively playing
  useEffect(() => {
    if (screen !== 'playing' || isGameFinished(game)) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, game]);

  // Persist active game whenever game changes during play
  useEffect(() => {
    if (screen === 'playing' || screen === 'paused') {
      if (!isGameFinished(game)) {
        const snapshot = { ...game, elapsedSeconds };
        saveActiveGame(snapshot);
        setSavedGame(snapshot);
      } else {
        saveActiveGame(null);
        setSavedGame(null);
      }
    }
  }, [game, screen, elapsedSeconds]);

  // Handle victory / draw transition & stats recording
  useEffect(() => {
    if (isGameFinished(game) && !recordedWinGameRef.current) {
      recordedWinGameRef.current = true;
      if (game.winner !== null) {
        playVictorySound(prefs.soundEnabled);
      } else {
        playInvalidSound(prefs.soundEnabled);
      }
      setStats((prev) => recordCompletedGame(prev, game));
      setScreen('gameover');
    }
  }, [game, prefs.soundEnabled]);

  // Start new game
  const startNewGame = useCallback(() => {
    const fresh = createInitialGameState({
      mode: selectedMode,
      aiDifficulty: selectedDifficulty,
      player1Name: prefs.player1Name,
      player2Name: prefs.player2Name,
    });
    recordedWinGameRef.current = false;
    setGame(fresh);
    setElapsedSeconds(0);
    setActionTool('move');
    setStagedWall(null);
    setFeedbackMsg(null);
    setIsAiThinking(false);
    setShowCoachHint(false);
    setCoachTipIdx(0);
    setScreen('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [selectedMode, selectedDifficulty, prefs.player1Name, prefs.player2Name]);

  const resumeSavedGame = useCallback(() => {
    if (!savedGame || isGameFinished(savedGame)) return;
    recordedWinGameRef.current = false;
    setGame(savedGame);
    setElapsedSeconds(savedGame.elapsedSeconds ?? 0);
    setActionTool('move');
    setStagedWall(null);
    setFeedbackMsg(null);
    setIsAiThinking(false);
    setShowCoachHint(false);
    setCoachTipIdx(0);
    setScreen('playing');
  }, [savedGame]);

  const isHumanTurn =
    screen === 'playing' &&
    !isGameFinished(game) &&
    !isAiThinking &&
    (game.mode === 'local' || game.currentTurn === 1);

  // Execute AI / Coach Turn when it's Player 2's turn in AI or Coach mode
  useEffect(() => {
    if (
      screen !== 'playing' ||
      (game.mode !== 'ai' && game.mode !== 'coach') ||
      game.currentTurn !== 2 ||
      isGameFinished(game)
    ) {
      return;
    }

    setIsAiThinking(true);
    const timer = window.setTimeout(() => {
      try {
        const aiAction = computeAIMove(game, game.aiDifficulty, 420);
        setGame((prev) => {
          if (prev.currentTurn !== 2 || isGameFinished(prev)) return prev;
          const next = applyMove(prev, aiAction);
          if (aiAction.type === 'pawn') {
            playPawnMoveSound(prefs.soundEnabled);
          } else {
            playWallPlaceSound(prefs.soundEnabled);
          }
          return next;
        });
      } finally {
        setIsAiThinking(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
    };
  }, [screen, game, prefs.soundEnabled]);

  // Keyboard shortcuts during gameplay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showRulesModal || showStatsModal) {
        if (e.key === 'Escape') {
          setShowRulesModal(false);
          setShowStatsModal(false);
        }
        return;
      }

      if (screen === 'playing') {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          setScreen('paused');
        } else if (e.key === '1') {
          setActionTool('move');
          setStagedWall(null);
        } else if (e.key === '2' && game.wallsLeft[game.currentTurn] > 0) {
          setActionTool('wallH');
          setStagedWall(null);
        } else if (e.key === '3' && game.wallsLeft[game.currentTurn] > 0) {
          setActionTool('wallV');
          setStagedWall(null);
        }
      } else if (screen === 'paused' && e.key === 'Escape') {
        e.preventDefault();
        setScreen('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, showRulesModal, showStatsModal, game.wallsLeft, game.currentTurn]);

  const handlePawnMove = useCallback(
    (coord: Coord) => {
      if (!isHumanTurn) return;
      try {
        const next = applyMove(game, {
          type: 'pawn',
          player: game.currentTurn,
          to: coord,
        });
        playPawnMoveSound(prefs.soundEnabled);
        setGame(next);
        setStagedWall(null);
        setFeedbackMsg(null);
        setShowCoachHint(false);
        setCoachTipIdx(0);
        // Reset tool to 'move' for next turn cleanly
        setActionTool('move');
      } catch {
        playInvalidSound(prefs.soundEnabled);
      }
    },
    [isHumanTurn, game, prefs.soundEnabled]
  );

  const handleConfirmStagedWall = useCallback(() => {
    if (!isHumanTurn || !stagedWall) return;
    try {
      const next = applyMove(game, {
        type: 'wall',
        player: game.currentTurn,
        wall: stagedWall,
      });
      playWallPlaceSound(prefs.soundEnabled);
      setGame(next);
      setStagedWall(null);
      setFeedbackMsg(null);
      setShowCoachHint(false);
      setCoachTipIdx(0);
      setActionTool('move');
    } catch {
      playInvalidSound(prefs.soundEnabled);
      showTempFeedback('Placement de mur invalide.');
      setStagedWall(null);
    }
  }, [isHumanTurn, stagedWall, game, prefs.soundEnabled, showTempFeedback]);

  const handleInvalidWallFeedback = useCallback(
    (reason: WallInvalidReason) => {
      playInvalidSound(prefs.soundEnabled);
      if (reason === 'overlap') {
        showTempFeedback('Chevauchement interdit : ce mur croise ou touche un mur existant.');
      } else if (reason === 'enclosing') {
        showTempFeedback('Enfermement interdit : chaque joueur doit garder un chemin libre.');
      } else if (reason === 'no_walls') {
        showTempFeedback('Vous n’avez plus de murs en réserve.');
      }
    },
    [prefs.soundEnabled, showTempFeedback]
  );

  const handleUndo = useCallback(() => {
    if (isAiThinking || game.history.length === 0) return;
    const steps =
      (game.mode === 'ai' || game.mode === 'coach') &&
      game.currentTurn === 1 &&
      game.history.length >= 2
        ? 2
        : 1;
    setGame((prev) => undoMove(prev, steps));
    setStagedWall(null);
    setShowCoachHint(false);
    setCoachTipIdx(0);
    setActionTool('move');
    setFeedbackMsg(null);
  }, [isAiThinking, game.history.length, game.mode, game.currentTurn]);

  const coachAdvice = useMemo(() => {
    if (game.mode !== 'coach' || screen === 'title') return null;
    return buildCoachAdvice(game, game.currentTurn === 1 && !isGameFinished(game));
  }, [game, screen]);

  const activeCoachVisuals =
    game.mode === 'coach' && showCoachHint && isHumanTurn && coachAdvice
      ? coachAdvice.visuals
      : null;

  const isFlipped =
    game.mode === 'local' && prefs.autoRotateLocal && game.currentTurn === 2;

  const { p1Dist, p2Dist } = useMemo(() => {
    if (!prefs.showShortestPath) return { p1Dist: null, p2Dist: null };
    const p1 = getShortestPath(game.pawns[1], getGoalRow(1), game.walls);
    const p2 = getShortestPath(game.pawns[2], getGoalRow(2), game.walls);
    return {
      p1Dist: p1 ? p1.length - 1 : null,
      p2Dist: p2 ? p2.length - 1 : null,
    };
  }, [prefs.showShortestPath, game.pawns, game.walls]);

  const currentWallsLeft = game.wallsLeft[game.currentTurn];
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const formattedClock = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="min-h-dvh w-full bg-[#14171C] text-[#F4F2ED]">
      {screen === 'title' && (
        <TitleScreen
          mode={selectedMode}
          onModeChange={setSelectedMode}
          difficulty={selectedDifficulty}
          onDifficultyChange={setSelectedDifficulty}
          player1Name={prefs.player1Name}
          player2Name={prefs.player2Name}
          onPlayer1NameChange={(name) => updatePrefs({ player1Name: name })}
          onPlayer2NameChange={(name) => updatePrefs({ player2Name: name })}
          savedGame={savedGame}
          onStartNew={startNewGame}
          onResumeSaved={resumeSavedGame}
          onOpenRules={() => setShowRulesModal(true)}
          onOpenStats={() => setShowStatsModal(true)}
        />
      )}

      {screen !== 'title' && (
        <div className="min-h-dvh w-full flex flex-col lg:flex-row items-center justify-center p-2.5 sm:p-5 lg:p-8 gap-3 sm:gap-5 lg:gap-8 max-w-6xl mx-auto">
          {/* Mobile Top Opponent Bar (hidden on lg where side dock takes over) */}
          <div className="w-full max-w-[540px] flex items-center justify-between gap-2 lg:hidden">
            <div className="flex-1 min-w-0">
              <PlayerHudCard
                player={isFlipped ? 1 : 2}
                name={isFlipped ? game.playerNames[1] : game.playerNames[2]}
                wallsLeft={isFlipped ? game.wallsLeft[1] : game.wallsLeft[2]}
                isActive={game.currentTurn === (isFlipped ? 1 : 2) && !isGameFinished(game)}
                isAiThinking={!isFlipped && isAiThinking}
                shortestPathLen={isFlipped ? p1Dist : p2Dist}
                compact
              />
            </div>
            <button
              type="button"
              aria-label="Mettre en pause"
              onClick={() => setScreen('paused')}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1B1F27] border border-white/10 flex items-center justify-center text-[#D1D5DB] hover:text-white cursor-pointer shrink-0"
            >
              <Pause className="w-5 h-5" />
            </button>
          </div>

          {/* Centerpiece: 9x9 Game Board */}
          <div className="w-full lg:flex-1 flex flex-col items-center justify-center">
            <GameBoard
              state={game}
              actionTool={actionTool}
              isHumanTurn={isHumanTurn}
              isFlipped={isFlipped}
              showShortestPath={prefs.showShortestPath || game.mode === 'coach'}
              stagedWall={stagedWall}
              coachVisuals={activeCoachVisuals}
              onSelectPawnMove={handlePawnMove}
              onStageWall={(w) => {
                setStagedWall(w);
                setFeedbackMsg(null);
              }}
              onConfirmStagedWall={handleConfirmStagedWall}
              onInvalidWallFeedback={handleInvalidWallFeedback}
            />
          </div>

          {/* Right / Bottom Unified Tactical Dock */}
          <aside className="w-full max-w-[540px] lg:max-w-[360px] flex flex-col gap-2.5 sm:gap-3 shrink-0">
            {/* Desktop Top Bar inside Dock */}
            <div className="hidden lg:flex items-center justify-between pb-1">
              <div>
                <h1 className="font-display text-xl font-bold text-white leading-tight">
                  Wall Block
                </h1>
                <div className="text-xs text-[#9CA3AF] font-mono-num">
                  {game.mode === 'ai'
                    ? `Contre l'IA · ${getDifficultyTier(game.aiDifficulty).label}`
                    : game.mode === 'coach'
                    ? `Entraîneur · ${getDifficultyTier(game.aiDifficulty).label}`
                    : '2 Joueurs Local'}{' '}
                  · {formattedClock}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={prefs.soundEnabled ? 'Couper le son' : 'Activer le son'}
                  onClick={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1B1F27] hover:bg-[#252A34] border border-white/10 flex items-center justify-center text-[#D1D5DB] cursor-pointer"
                >
                  {prefs.soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#6B7280]" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Mettre en pause"
                  onClick={() => setScreen('paused')}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1B1F27] hover:bg-[#252A34] border border-white/10 flex items-center justify-center text-[#D1D5DB] cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Desktop Player 2 Card */}
            <div className="hidden lg:block">
              <PlayerHudCard
                player={2}
                name={game.playerNames[2]}
                wallsLeft={game.wallsLeft[2]}
                isActive={game.currentTurn === 2 && !isGameFinished(game)}
                isAiThinking={isAiThinking}
                shortestPathLen={p2Dist}
              />
            </div>

            {/* Coach Dialogue & Recommendation Panel (Mode 3) */}
            {game.mode === 'coach' && coachAdvice && (
              <CoachPanel
                advice={coachAdvice}
                showHint={showCoachHint}
                onToggleHint={() => setShowCoachHint((v) => !v)}
                tipIndex={coachTipIdx}
                onNextTip={() => setCoachTipIdx((i) => i + 1)}
                isAiThinking={isAiThinking}
              />
            )}

            {/* Staged Wall Confirmation Banner (Touch-safe visual confirmation) */}
            {stagedWall && isHumanTurn && (
              <div
                data-testid="wall-confirm-bar"
                className="bg-emerald-950/70 border border-emerald-500/50 rounded-xl p-3 flex items-center justify-between gap-2"
              >
                <div className="text-xs text-emerald-100">
                  <span className="font-semibold">
                    Mur {stagedWall.orientation === 'H' ? 'horizontal' : 'vertical'}
                  </span>{' '}
                  en{' '}
                  <span className="font-mono-num font-bold">
                    {formatCoordLabel({ r: stagedWall.r, c: stagedWall.c })}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStagedWall(null)}
                    aria-label="Annuler le mur"
                    className="min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Annuler</span>
                  </button>
                  <button
                    type="button"
                    data-testid="confirm-wall-btn"
                    onClick={handleConfirmStagedWall}
                    className="min-h-[38px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirmer</span>
                  </button>
                </div>
              </div>
            )}

            {/* Illegal Wall Feedback Toast */}
            {feedbackMsg && (
              <div
                role="alert"
                className="bg-rose-950/70 border border-rose-500/40 rounded-xl px-3 py-2 text-xs text-rose-200"
              >
                {feedbackMsg}
              </div>
            )}

            {/* 2/3 Repetition Warning */}
            {game.repetitionCount === 2 && !isGameFinished(game) && (
              <div
                data-testid="repetition-warning"
                role="status"
                className="bg-amber-950/65 border border-amber-500/45 rounded-xl px-3 py-2 text-xs text-amber-200"
              >
                Position répétée 2 fois : une 3e répétition entraînera un match nul.
              </div>
            )}

            {/* Action Tool Selector (Pawn vs Horizontal Wall vs Vertical Wall) */}
            <div className="bg-[#1B1F27] border border-white/10 rounded-xl p-2 flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={!isHumanTurn}
                  onClick={() => {
                    setActionTool('move');
                    setStagedWall(null);
                  }}
                  className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    actionTool === 'move'
                      ? 'bg-[#D97706] text-white'
                      : 'bg-[#14171C] text-[#D1D5DB] hover:bg-white/5'
                  }`}
                >
                  <Footprints className="w-4 h-4 shrink-0" />
                  <span>Pion</span>
                </button>

                <button
                  type="button"
                  disabled={!isHumanTurn || currentWallsLeft === 0}
                  onClick={() => {
                    setActionTool((prev) => (prev === 'wallH' ? 'move' : 'wallH'));
                    setStagedWall(null);
                  }}
                  className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    actionTool === 'wallH'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#14171C] text-[#D1D5DB] hover:bg-white/5'
                  }`}
                >
                  <span className="w-4 h-1.5 rounded-full bg-current shrink-0" />
                  <span>Mur H</span>
                </button>

                <button
                  type="button"
                  disabled={!isHumanTurn || currentWallsLeft === 0}
                  onClick={() => {
                    setActionTool((prev) => (prev === 'wallV' ? 'move' : 'wallV'));
                    setStagedWall(null);
                  }}
                  className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    actionTool === 'wallV'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#14171C] text-[#D1D5DB] hover:bg-white/5'
                  }`}
                >
                  <span className="w-1.5 h-4 rounded-full bg-current shrink-0" />
                  <span>Mur V</span>
                </button>
              </div>

              {/* Utility Row: Undo + Shortest Path Aid + Auto-Rotate (2P) */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isAiThinking || game.history.length === 0}
                  onClick={handleUndo}
                  className="flex-1 min-h-[42px] px-3 py-1.5 rounded-lg bg-[#14171C] hover:bg-[#252A34] border border-white/8 text-xs font-medium text-[#D1D5DB] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <Undo2 className="w-4 h-4" />
                  <span>Annuler</span>
                </button>

                <button
                  type="button"
                  aria-pressed={prefs.showShortestPath}
                  onClick={() =>
                    updatePrefs({ showShortestPath: !prefs.showShortestPath })
                  }
                  className={`flex-1 min-h-[42px] px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    prefs.showShortestPath
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                      : 'bg-[#14171C] border-white/8 text-[#D1D5DB] hover:bg-[#252A34]'
                  }`}
                >
                  <Route className="w-4 h-4" />
                  <span>Chemin</span>
                </button>

                {game.mode === 'local' && (
                  <button
                    type="button"
                    aria-label="Rotation automatique du plateau"
                    aria-pressed={prefs.autoRotateLocal}
                    onClick={() =>
                      updatePrefs({ autoRotateLocal: !prefs.autoRotateLocal })
                    }
                    className={`min-h-[42px] px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      prefs.autoRotateLocal
                        ? 'bg-blue-500/15 border-blue-500/50 text-blue-300'
                        : 'bg-[#14171C] border-white/8 text-[#D1D5DB] hover:bg-[#252A34]'
                    }`}
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span className="hidden sm:inline">Rotation</span>
                  </button>
                )}
              </div>

              {(actionTool === 'wallH' || actionTool === 'wallV') && (
                <div className="flex items-center justify-between px-1.5 pt-0.5 text-[11px] text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Valide</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    <span>Interdit (chevauchement / enfermement)</span>
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Player Card (Active bottom player on mobile; J1 on desktop) */}
            <PlayerHudCard
              player={isFlipped ? 2 : 1}
              name={isFlipped ? game.playerNames[2] : game.playerNames[1]}
              wallsLeft={isFlipped ? game.wallsLeft[2] : game.wallsLeft[1]}
              isActive={game.currentTurn === (isFlipped ? 2 : 1) && !isGameFinished(game)}
              shortestPathLen={isFlipped ? p2Dist : p1Dist}
              compact
            />
          </aside>
        </div>
      )}

      {/* Modals */}
      {screen === 'paused' && (
        <PauseModal
          prefs={prefs}
          isLocalMode={game.mode === 'local'}
          onUpdatePrefs={updatePrefs}
          onResume={() => setScreen('playing')}
          onRestart={startNewGame}
          onBackToTitle={() => setScreen('title')}
          onOpenRules={() => setShowRulesModal(true)}
        />
      )}

      {screen === 'gameover' && (
        <GameOverModal
          game={game}
          elapsedSeconds={elapsedSeconds}
          onPlayAgain={startNewGame}
          onBackToTitle={() => setScreen('title')}
        />
      )}

      {showRulesModal && <RulesModal onClose={() => setShowRulesModal(false)} />}

      {showStatsModal && (
        <StatsModal
          stats={stats}
          onResetStats={() => {
            saveStats(DEFAULT_STATS);
            setStats(DEFAULT_STATS);
          }}
          onClose={() => setShowStatsModal(false)}
        />
      )}
    </div>
  );
}
