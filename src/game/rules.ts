import {
  BOARD_SIZE,
  Coord,
  DifficultyTier,
  GameMode,
  GameState,
  MoveAction,
  PlacedWall,
  PlayerId,
  WALL_GRID_SIZE,
  WallPlacement,
  WallValidationResult,
  INITIAL_WALLS,
} from './types';

export const DIFFICULTY_TIERS: DifficultyTier[] = [
  { level: 1, label: 'Débutant', description: 'Exploration simple, quelques erreurs', depth: 1 },
  { level: 2, label: 'Apprenti', description: 'Pose des murs basiques', depth: 1 },
  { level: 3, label: 'Initié', description: 'Anticipe le coup suivant', depth: 2 },
  { level: 4, label: 'Intermédiaire', description: 'Évalue les raccourcis adverses', depth: 2 },
  { level: 5, label: 'Tacticien', description: 'Jeu équilibré attaque / défense', depth: 3 },
  { level: 6, label: 'Avancé', description: 'Bloque les couloirs clés', depth: 3 },
  { level: 7, label: 'Expert', description: 'Calcul profond des détours', depth: 4 },
  { level: 8, label: 'Stratège', description: 'Conservation optimale des murs', depth: 4 },
  { level: 9, label: 'Grand Maître', description: 'Recherche profonde sans pitié', depth: 4 },
  { level: 10, label: 'Maître Absolu', description: '0 % d’erreur · calcul optimal', depth: 5 },
];

export function getDifficultyTier(level: number): DifficultyTier {
  const clamped = Math.max(1, Math.min(10, Math.round(level)));
  return DIFFICULTY_TIERS[clamped - 1];
}

export function getGoalRow(player: PlayerId): number {
  return player === 1 ? BOARD_SIZE - 1 : 0;
}

export function getOpponent(player: PlayerId): PlayerId {
  return player === 1 ? 2 : 1;
}

export function createInitialGameState(options: {
  mode: GameMode;
  aiDifficulty?: number;
  player1Name?: string;
  player2Name?: string;
}): GameState {
  const mode = options.mode;
  const p1Name = options.player1Name?.trim() || 'Joueur 1';
  const p2Name =
    mode === 'ai'
      ? `IA · ${getDifficultyTier(options.aiDifficulty ?? 5).label}`
      : mode === 'coach'
      ? 'Entraîneur'
      : options.player2Name?.trim() || 'Joueur 2';

  return {
    mode,
    aiDifficulty: Math.max(1, Math.min(10, options.aiDifficulty ?? 5)),
    pawns: {
      1: { r: 0, c: 4 },
      2: { r: 8, c: 4 },
    },
    wallsLeft: {
      1: INITIAL_WALLS,
      2: INITIAL_WALLS,
    },
    walls: [],
    currentTurn: 1,
    winner: null,
    drawReason: null,
    repetitionCount: 1,
    history: [],
    moveCount: 0,
    startedAt: Date.now(),
    elapsedSeconds: 0,
    playerNames: {
      1: p1Name,
      2: p2Name,
    },
  };
}

export function isGameFinished(state: GameState): boolean {
  return state.winner !== null || state.drawReason !== null;
}

export function getPositionKey(p1: Coord, p2: Coord, turn: PlayerId): string {
  return `${p1.r},${p1.c}|${p2.r},${p2.c}|${turn}`;
}

export function getRecentPositionCounts(state: GameState): Map<string, number> {
  const counts = new Map<string, number>();
  const currentKey = getPositionKey(state.pawns[1], state.pawns[2], state.currentTurn);
  counts.set(currentKey, 1);

  for (let i = state.history.length - 1; i >= 0; i--) {
    const entry = state.history[i];
    if (entry.action.type === 'wall') {
      break;
    }
    const key = getPositionKey(entry.prevPawns[1], entry.prevPawns[2], entry.prevTurn);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function countPositionOccurrences(state: GameState): number {
  const targetKey = getPositionKey(state.pawns[1], state.pawns[2], state.currentTurn);
  let count = 1;
  for (let i = state.history.length - 1; i >= 0; i--) {
    const entry = state.history[i];
    if (entry.action.type === 'wall') {
      break;
    }
    if (getPositionKey(entry.prevPawns[1], entry.prevPawns[2], entry.prevTurn) === targetKey) {
      count++;
    }
  }
  return count;
}

export interface WallGrids {
  h: Uint8Array;
  v: Uint8Array;
}

export function buildWallGrids(walls: readonly WallPlacement[]): WallGrids {
  const h = new Uint8Array(64);
  const v = new Uint8Array(64);
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const idx = w.r * WALL_GRID_SIZE + w.c;
    if (w.orientation === 'H') {
      h[idx] = 1;
    } else {
      v[idx] = 1;
    }
  }
  return { h, v };
}

export function isWallBlockingEdge(
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  h: Uint8Array,
  v: Uint8Array
): boolean {
  if (r2 === r1 + 1) {
    // Crossing upward between row r1 and r1+1 at column c1
    return (c1 < WALL_GRID_SIZE && h[r1 * WALL_GRID_SIZE + c1] === 1) ||
      (c1 > 0 && h[r1 * WALL_GRID_SIZE + (c1 - 1)] === 1);
  }
  if (r2 === r1 - 1) {
    // Crossing downward between row r2 and r1 at column c1
    return (c1 < WALL_GRID_SIZE && h[r2 * WALL_GRID_SIZE + c1] === 1) ||
      (c1 > 0 && h[r2 * WALL_GRID_SIZE + (c1 - 1)] === 1);
  }
  if (c2 === c1 + 1) {
    // Crossing rightward between col c1 and c1+1 at row r1
    return (r1 < WALL_GRID_SIZE && v[r1 * WALL_GRID_SIZE + c1] === 1) ||
      (r1 > 0 && v[(r1 - 1) * WALL_GRID_SIZE + c1] === 1);
  }
  if (c2 === c1 - 1) {
    // Crossing leftward between col c2 and c1 at row r1
    return (r1 < WALL_GRID_SIZE && v[r1 * WALL_GRID_SIZE + c2] === 1) ||
      (r1 > 0 && v[(r1 - 1) * WALL_GRID_SIZE + c2] === 1);
  }
  return true;
}

// Reusable typed buffers for ultra-fast zero-GC BFS
const bfsDist = new Int16Array(81);
const bfsQueue = new Uint8Array(81);
const bfsParent = new Int8Array(81);

export function shortestDistanceGrid(
  startR: number,
  startC: number,
  goalRow: number,
  h: Uint8Array,
  v: Uint8Array
): number {
  if (startR === goalRow) return 0;

  bfsDist.fill(-1);
  const startIdx = startR * BOARD_SIZE + startC;
  bfsDist[startIdx] = 0;

  let head = 0;
  let tail = 0;
  bfsQueue[tail++] = startIdx;

  // Bias exploration toward goalRow first
  const drOrder = goalRow > startR ? [1, 0, 0, -1] : [-1, 0, 0, 1];
  const dcOrder = [0, 1, -1, 0];

  while (head < tail) {
    const curr = bfsQueue[head++];
    const r = (curr / BOARD_SIZE) | 0;
    const c = curr % BOARD_SIZE;
    const nextD = bfsDist[curr] + 1;

    for (let d = 0; d < 4; d++) {
      const nr = r + drOrder[d];
      const nc = c + dcOrder[d];
      if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
      const nIdx = nr * BOARD_SIZE + nc;
      if (bfsDist[nIdx] !== -1) continue;
      if (isWallBlockingEdge(r, c, nr, nc, h, v)) continue;

      if (nr === goalRow) return nextD;
      bfsDist[nIdx] = nextD;
      bfsQueue[tail++] = nIdx;
    }
  }

  return -1;
}

export function getShortestPath(
  start: Coord,
  goalRow: number,
  walls: readonly WallPlacement[],
  extraWall?: WallPlacement
): Coord[] | null {
  const grids = buildWallGrids(walls);
  if (extraWall) {
    const idx = extraWall.r * WALL_GRID_SIZE + extraWall.c;
    if (extraWall.orientation === 'H') grids.h[idx] = 1;
    else grids.v[idx] = 1;
  }

  if (start.r === goalRow) return [start];

  bfsDist.fill(-1);
  bfsParent.fill(-1);
  const startIdx = start.r * BOARD_SIZE + start.c;
  bfsDist[startIdx] = 0;

  let head = 0;
  let tail = 0;
  bfsQueue[tail++] = startIdx;

  const drOrder = goalRow > start.r ? [1, 0, 0, -1] : [-1, 0, 0, 1];
  const dcOrder = [0, 1, -1, 0];

  let goalIdx = -1;
  while (head < tail) {
    const curr = bfsQueue[head++];
    const r = (curr / BOARD_SIZE) | 0;
    const c = curr % BOARD_SIZE;

    for (let d = 0; d < 4; d++) {
      const nr = r + drOrder[d];
      const nc = c + dcOrder[d];
      if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
      const nIdx = nr * BOARD_SIZE + nc;
      if (bfsDist[nIdx] !== -1) continue;
      if (isWallBlockingEdge(r, c, nr, nc, grids.h, grids.v)) continue;

      bfsDist[nIdx] = bfsDist[curr] + 1;
      bfsParent[nIdx] = curr;
      if (nr === goalRow) {
        goalIdx = nIdx;
        break;
      }
      bfsQueue[tail++] = nIdx;
    }
    if (goalIdx !== -1) break;
  }

  if (goalIdx === -1) return null;

  const path: Coord[] = [];
  let cur = goalIdx;
  while (cur !== -1) {
    path.push({ r: (cur / BOARD_SIZE) | 0, c: cur % BOARD_SIZE });
    cur = bfsParent[cur];
  }
  path.reverse();
  return path;
}

export function getValidPawnMovesFromGrids(
  myPos: Coord,
  oppPos: Coord,
  h: Uint8Array,
  v: Uint8Array
): Coord[] {
  const moves: Coord[] = [];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let i = 0; i < 4; i++) {
    const dr = dirs[i][0];
    const dc = dirs[i][1];
    const nr = myPos.r + dr;
    const nc = myPos.c + dc;

    if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
    if (isWallBlockingEdge(myPos.r, myPos.c, nr, nc, h, v)) continue;

    if (nr !== oppPos.r || nc !== oppPos.c) {
      moves.push({ r: nr, c: nc });
    } else {
      // Face-to-face with opponent!
      const jr = nr + dr;
      const jc = nc + dc;
      const canJumpStraight =
        jr >= 0 &&
        jr < BOARD_SIZE &&
        jc >= 0 &&
        jc < BOARD_SIZE &&
        !isWallBlockingEdge(nr, nc, jr, jc, h, v);

      if (canJumpStraight) {
        moves.push({ r: jr, c: jc });
      } else {
        // Straight jump blocked by wall or board edge -> check lateral (diagonal) jumps
        const laterals =
          dr !== 0
            ? [
                [0, -1],
                [0, 1],
              ]
            : [
                [-1, 0],
                [1, 0],
              ];
        for (let j = 0; j < 2; j++) {
          const lr = nr + laterals[j][0];
          const lc = nc + laterals[j][1];
          if (lr < 0 || lr >= BOARD_SIZE || lc < 0 || lc >= BOARD_SIZE) continue;
          if (!isWallBlockingEdge(nr, nc, lr, lc, h, v)) {
            moves.push({ r: lr, c: lc });
          }
        }
      }
    }
  }

  return moves;
}

export function getValidPawnMoves(state: GameState, player: PlayerId = state.currentTurn): Coord[] {
  const { h, v } = buildWallGrids(state.walls);
  const opp = getOpponent(player);
  return getValidPawnMovesFromGrids(state.pawns[player], state.pawns[opp], h, v);
}

export function isWallOverlapping(
  wall: WallPlacement,
  h: Uint8Array,
  v: Uint8Array
): boolean {
  const { r, c, orientation } = wall;
  const idx = r * WALL_GRID_SIZE + c;
  if (orientation === 'H') {
    if (h[idx] === 1 || v[idx] === 1) return true;
    if (c > 0 && h[idx - 1] === 1) return true;
    if (c < WALL_GRID_SIZE - 1 && h[idx + 1] === 1) return true;
    return false;
  } else {
    if (v[idx] === 1 || h[idx] === 1) return true;
    if (r > 0 && v[(r - 1) * WALL_GRID_SIZE + c] === 1) return true;
    if (r < WALL_GRID_SIZE - 1 && v[(r + 1) * WALL_GRID_SIZE + c] === 1) return true;
    return false;
  }
}

export function validateWallPlacementFromGrids(
  wall: WallPlacement,
  p1: Coord,
  p2: Coord,
  wallsLeftForPlayer: number,
  h: Uint8Array,
  v: Uint8Array
): WallValidationResult {
  if (wallsLeftForPlayer <= 0) {
    return { valid: false, reason: 'no_walls' };
  }
  if (wall.r < 0 || wall.r >= WALL_GRID_SIZE || wall.c < 0 || wall.c >= WALL_GRID_SIZE) {
    return { valid: false, reason: 'out_of_bounds' };
  }
  if (isWallOverlapping(wall, h, v)) {
    return { valid: false, reason: 'overlap' };
  }

  const idx = wall.r * WALL_GRID_SIZE + wall.c;
  if (wall.orientation === 'H') h[idx] = 1;
  else v[idx] = 1;

  const d1 = shortestDistanceGrid(p1.r, p1.c, getGoalRow(1), h, v);
  const d2 = d1 !== -1 ? shortestDistanceGrid(p2.r, p2.c, getGoalRow(2), h, v) : -1;

  if (wall.orientation === 'H') h[idx] = 0;
  else v[idx] = 0;

  if (d1 === -1 || d2 === -1) {
    return { valid: false, reason: 'enclosing' };
  }

  return { valid: true };
}

export function validateWallPlacement(
  state: GameState,
  wall: WallPlacement,
  player: PlayerId = state.currentTurn
): WallValidationResult {
  const { h, v } = buildWallGrids(state.walls);
  return validateWallPlacementFromGrids(
    wall,
    state.pawns[1],
    state.pawns[2],
    state.wallsLeft[player],
    h,
    v
  );
}

export function getAllWallValidations(
  state: GameState,
  orientation: 'H' | 'V',
  player: PlayerId = state.currentTurn
): WallValidationResult[][] {
  const { h, v } = buildWallGrids(state.walls);
  const matrix: WallValidationResult[][] = [];
  for (let r = 0; r < WALL_GRID_SIZE; r++) {
    const row: WallValidationResult[] = [];
    for (let c = 0; c < WALL_GRID_SIZE; c++) {
      row.push(
        validateWallPlacementFromGrids(
          { r, c, orientation },
          state.pawns[1],
          state.pawns[2],
          state.wallsLeft[player],
          h,
          v
        )
      );
    }
    matrix.push(row);
  }
  return matrix;
}

export function applyMove(state: GameState, action: MoveAction): GameState {
  if (isGameFinished(state)) {
    throw new Error('La partie est déjà terminée.');
  }
  if (action.player !== state.currentTurn) {
    throw new Error("Ce n'est pas le tour de ce joueur.");
  }

  const prevPawns = {
    1: { ...state.pawns[1] },
    2: { ...state.pawns[2] },
  };
  const prevWallsLeft = { ...state.wallsLeft };
  const historyEntry = {
    action,
    prevPawns,
    prevWallsLeft,
    prevTurn: state.currentTurn,
  };

  if (action.type === 'pawn') {
    const validMoves = getValidPawnMoves(state, action.player);
    const isLegal = validMoves.some((m) => m.r === action.to.r && m.c === action.to.c);
    if (!isLegal) {
      throw new Error('Déplacement de pion illégal.');
    }

    const nextPawns = {
      1: action.player === 1 ? { ...action.to } : { ...state.pawns[1] },
      2: action.player === 2 ? { ...action.to } : { ...state.pawns[2] },
    };
    const won = action.to.r === getGoalRow(action.player);
    const nextTurn = won ? state.currentTurn : getOpponent(state.currentTurn);
    const nextHistory = [...state.history, historyEntry];

    const draftNext: GameState = {
      ...state,
      pawns: nextPawns,
      currentTurn: nextTurn,
      winner: won ? action.player : null,
      drawReason: null,
      repetitionCount: 1,
      history: nextHistory,
      moveCount: state.moveCount + 1,
    };

    if (won) {
      return draftNext;
    }

    const repetitionCount = countPositionOccurrences(draftNext);
    return {
      ...draftNext,
      repetitionCount,
      drawReason: repetitionCount >= 3 ? 'threefold_repetition' : null,
    };
  } else {
    const check = validateWallPlacement(state, action.wall, action.player);
    if (!check.valid) {
      throw new Error(`Pose de mur illégale: ${check.reason}`);
    }

    const placed: PlacedWall = {
      ...action.wall,
      owner: action.player,
    };

    return {
      ...state,
      walls: [...state.walls, placed],
      wallsLeft: {
        1: action.player === 1 ? state.wallsLeft[1] - 1 : state.wallsLeft[1],
        2: action.player === 2 ? state.wallsLeft[2] - 1 : state.wallsLeft[2],
      },
      currentTurn: getOpponent(state.currentTurn),
      drawReason: null,
      repetitionCount: 1,
      history: [...state.history, historyEntry],
      moveCount: state.moveCount + 1,
    };
  }
}

export function undoMove(state: GameState, steps = 1): GameState {
  if (state.history.length === 0 || steps <= 0) return state;

  let next = state;
  const actualSteps = Math.min(steps, state.history.length);
  for (let i = 0; i < actualSteps; i++) {
    const last = next.history[next.history.length - 1];
    const nextWalls =
      last.action.type === 'wall' ? next.walls.slice(0, -1) : next.walls;

    next = {
      ...next,
      pawns: {
        1: { ...last.prevPawns[1] },
        2: { ...last.prevPawns[2] },
      },
      wallsLeft: { ...last.prevWallsLeft },
      walls: nextWalls,
      currentTurn: last.prevTurn,
      winner: null,
      drawReason: null,
      repetitionCount: 1,
      history: next.history.slice(0, -1),
      moveCount: Math.max(0, next.moveCount - 1),
    };
  }

  return {
    ...next,
    repetitionCount: countPositionOccurrences(next),
  };
}

export function formatCoordLabel(coord: Coord): string {
  const colChar = String.fromCharCode(65 + coord.c);
  return `${colChar}${coord.r + 1}`;
}
