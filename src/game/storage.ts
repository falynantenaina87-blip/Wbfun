import { GameState, PlayerStats, UserPreferences } from './types';

const KEYS = {
  ACTIVE_GAME: 'wallblock_active_game_v1',
  PREFS: 'wallblock_prefs_v1',
  STATS: 'wallblock_stats_v1',
} as const;

export const DEFAULT_PREFS: UserPreferences = {
  soundEnabled: true,
  showShortestPath: false,
  autoRotateLocal: false,
  player1Name: 'Joueur 1',
  player2Name: 'Joueur 2',
};

export const DEFAULT_STATS: PlayerStats = {
  gamesPlayed: 0,
  winsVsAI: 0,
  lossesVsAI: 0,
  winsLocalP1: 0,
  winsLocalP2: 0,
  draws: 0,
  currentAIStreak: 0,
  bestAIStreak: 0,
  highestDifficultyBeaten: 0,
  totalWallsPlaced: 0,
  fastestWinMoves: null,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadPreferences(): UserPreferences {
  return safeRead(KEYS.PREFS, DEFAULT_PREFS);
}

export function savePreferences(prefs: UserPreferences): void {
  safeWrite(KEYS.PREFS, prefs);
}

export function loadStats(): PlayerStats {
  return safeRead(KEYS.STATS, DEFAULT_STATS);
}

export function saveStats(stats: PlayerStats): void {
  safeWrite(KEYS.STATS, stats);
}

export function recordCompletedGame(
  stats: PlayerStats,
  finishedGame: GameState
): PlayerStats {
  if (!finishedGame.winner && !finishedGame.drawReason) return stats;

  const next = { ...stats };
  next.gamesPlayed += 1;
  next.totalWallsPlaced += finishedGame.walls.length;

  if (finishedGame.drawReason !== null) {
    next.draws = (next.draws ?? 0) + 1;
    saveStats(next);
    return next;
  }

  if (finishedGame.mode === 'ai' || finishedGame.mode === 'coach') {
    if (finishedGame.winner === 1) {
      next.winsVsAI += 1;
      next.currentAIStreak += 1;
      next.bestAIStreak = Math.max(next.bestAIStreak, next.currentAIStreak);
      next.highestDifficultyBeaten = Math.max(
        next.highestDifficultyBeaten,
        finishedGame.aiDifficulty
      );
      const p1Moves = Math.ceil(finishedGame.moveCount / 2);
      if (next.fastestWinMoves === null || p1Moves < next.fastestWinMoves) {
        next.fastestWinMoves = p1Moves;
      }
    } else {
      next.lossesVsAI += 1;
      next.currentAIStreak = 0;
    }
  } else {
    if (finishedGame.winner === 1) next.winsLocalP1 += 1;
    else next.winsLocalP2 += 1;
  }

  saveStats(next);
  return next;
}

export function loadSavedGame(): GameState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(KEYS.ACTIVE_GAME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || !parsed.pawns || !parsed.wallsLeft) return null;
    return {
      ...(parsed as GameState),
      drawReason: parsed.drawReason ?? null,
      repetitionCount: parsed.repetitionCount ?? 1,
    };
  } catch {
    return null;
  }
}

export function saveActiveGame(game: GameState | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (game === null) {
      window.localStorage.removeItem(KEYS.ACTIVE_GAME);
    } else {
      window.localStorage.setItem(KEYS.ACTIVE_GAME, JSON.stringify(game));
    }
  } catch {
    // Ignore storage errors
  }
}
