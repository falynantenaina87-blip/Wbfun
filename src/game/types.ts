export const BOARD_SIZE = 9;
export const WALL_GRID_SIZE = 8;
export const INITIAL_WALLS = 10;

export type PlayerId = 1 | 2;
export type Orientation = 'H' | 'V';
export type GameMode = 'ai' | 'local' | 'coach';
export type AppScreenState = 'title' | 'playing' | 'paused' | 'gameover';
export type ActionTool = 'move' | 'wallH' | 'wallV';
export type DrawReason = 'threefold_repetition';

export interface Coord {
  r: number; // 0 = Ligne 1 (J1 départ), 8 = Ligne 9 (J2 départ)
  c: number; // 0 = Col A, 8 = Col I
}

export interface WallPlacement {
  r: number; // 0..7
  c: number; // 0..7
  orientation: Orientation;
}

export interface PlacedWall extends WallPlacement {
  owner: PlayerId;
}

export type MoveAction =
  | { type: 'pawn'; player: PlayerId; to: Coord }
  | { type: 'wall'; player: PlayerId; wall: WallPlacement };

export interface HistoryEntry {
  action: MoveAction;
  prevPawns: { 1: Coord; 2: Coord };
  prevWallsLeft: { 1: number; 2: number };
  prevTurn: PlayerId;
}

export interface GameState {
  mode: GameMode;
  aiDifficulty: number; // 1..10
  pawns: { 1: Coord; 2: Coord };
  wallsLeft: { 1: number; 2: number };
  walls: PlacedWall[];
  currentTurn: PlayerId;
  winner: PlayerId | null;
  drawReason: DrawReason | null;
  repetitionCount: number;
  history: HistoryEntry[];
  moveCount: number;
  startedAt: number;
  elapsedSeconds: number;
  playerNames: { 1: string; 2: string };
}

export type WallInvalidReason = 'no_walls' | 'out_of_bounds' | 'overlap' | 'enclosing';

export type WallValidationResult =
  | { valid: true }
  | { valid: false; reason: WallInvalidReason };

export interface UserPreferences {
  soundEnabled: boolean;
  showShortestPath: boolean;
  autoRotateLocal: boolean;
  player1Name: string;
  player2Name: string;
}

export interface PlayerStats {
  gamesPlayed: number;
  winsVsAI: number;
  lossesVsAI: number;
  winsLocalP1: number;
  winsLocalP2: number;
  draws: number;
  currentAIStreak: number;
  bestAIStreak: number;
  highestDifficultyBeaten: number;
  totalWallsPlaced: number;
  fastestWinMoves: number | null;
}

export interface DifficultyTier {
  level: number;
  label: string;
  description: string;
  depth: number;
}
