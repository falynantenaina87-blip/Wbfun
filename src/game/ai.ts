import {
  BOARD_SIZE,
  Coord,
  GameState,
  MoveAction,
  PlayerId,
  WALL_GRID_SIZE,
  WallPlacement,
} from './types';
import {
  buildWallGrids,
  getGoalRow,
  getOpponent,
  getPositionKey,
  getRecentPositionCounts,
  getValidPawnMovesFromGrids,
  isWallBlockingEdge,
  shortestDistanceGrid,
  validateWallPlacementFromGrids,
} from './rules';

// Deterministic PRNG for Zobrist keys (53-bit keys stored as JS numbers for zero-GC speed)
function createZobristTables() {
  let seed = 0x9e3779b9;
  const nextRand53 = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const lo = (t ^ (t >>> 14)) >>> 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t2 = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t2 = (t2 + Math.imul(t2 ^ (t2 >>> 7), 61 | t2)) ^ t2;
    const hi = ((t2 ^ (t2 >>> 14)) >>> 0) & 0x1fffff; // 21 bits
    return hi * 4294967296 + lo;
  };

  const p1 = new Float64Array(81);
  const p2 = new Float64Array(81);
  const hWall = new Float64Array(64);
  const vWall = new Float64Array(64);
  const w1 = new Float64Array(11);
  const w2 = new Float64Array(11);

  for (let i = 0; i < 81; i++) {
    p1[i] = nextRand53();
    p2[i] = nextRand53();
  }
  for (let i = 0; i < 64; i++) {
    hWall[i] = nextRand53();
    vWall[i] = nextRand53();
  }
  for (let i = 0; i <= 10; i++) {
    w1[i] = nextRand53();
    w2[i] = nextRand53();
  }
  const turnKey = nextRand53();

  return { p1, p2, hWall, vWall, w1, w2, turnKey };
}

const ZOBRIST = createZobristTables();

function xor53(a: number, b: number): number {
  const aHi = Math.floor(a / 4294967296);
  const aLo = a >>> 0;
  const bHi = Math.floor(b / 4294967296);
  const bLo = b >>> 0;
  const hi = (aHi ^ bHi) >>> 0;
  const lo = (aLo ^ bLo) >>> 0;
  return hi * 4294967296 + lo;
}

const enum TTFlag {
  EXACT = 0,
  LOWER = 1,
  UPPER = 2,
}

interface TTEntry {
  depth: number;
  score: number;
  flag: TTFlag;
  bestMoveKey: string | null;
}

interface SimState {
  p1R: number;
  p1C: number;
  p2R: number;
  p2C: number;
  w1: number;
  w2: number;
  h: Uint8Array;
  v: Uint8Array;
  turn: PlayerId;
  hash: number;
}

function moveToKey(m: MoveAction): string {
  return m.type === 'pawn'
    ? `P:${m.to.r},${m.to.c}`
    : `W:${m.wall.orientation}${m.wall.r},${m.wall.c}`;
}

function countMobilityAndBranches(
  r: number,
  c: number,
  goalRow: number,
  h: Uint8Array,
  v: Uint8Array,
  baseDist: number
): number {
  let openExits = 0;
  let advancingExits = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let i = 0; i < 4; i++) {
    const nr = r + dirs[i][0];
    const nc = c + dirs[i][1];
    if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
    if (isWallBlockingEdge(r, c, nr, nc, h, v)) continue;
    openExits++;
    const d = shortestDistanceGrid(nr, nc, goalRow, h, v);
    if (d !== -1 && d <= baseDist) {
      advancingExits++;
    }
  }
  return openExits * 2 + advancingExits * 5;
}

function evaluateSimState(sim: SimState, aiPlayer: PlayerId): number {
  const goal1 = getGoalRow(1);
  const goal2 = getGoalRow(2);

  if (sim.p1R === goal1) return aiPlayer === 1 ? 100000 : -100000;
  if (sim.p2R === goal2) return aiPlayer === 2 ? 100000 : -100000;

  const d1 = shortestDistanceGrid(sim.p1R, sim.p1C, goal1, sim.h, sim.v);
  const d2 = shortestDistanceGrid(sim.p2R, sim.p2C, goal2, sim.h, sim.v);

  const myDist = aiPlayer === 1 ? d1 : d2;
  const oppDist = aiPlayer === 1 ? d2 : d1;
  const myWalls = aiPlayer === 1 ? sim.w1 : sim.w2;
  const oppWalls = aiPlayer === 1 ? sim.w2 : sim.w1;

  // 1. Primary criterion: shortest-path differential
  let score = (oppDist - myDist) * 110;

  // Immediate threat bonus/penalty
  if (myDist === 1 && sim.turn === aiPlayer) score += 400;
  if (oppDist === 1 && sim.turn !== aiPlayer) score -= 420;

  // 2. Wall advantage (walls are more valuable in late-game when paths are shorter)
  const urgency = Math.max(0, 9 - Math.min(myDist, oppDist));
  const wallValue = 16 + urgency * 3;
  score += (myWalls - oppWalls) * wallValue;

  // 3. Center control & alternative path mobility
  const myR = aiPlayer === 1 ? sim.p1R : sim.p2R;
  const myC = aiPlayer === 1 ? sim.p1C : sim.p2C;
  const oppR = aiPlayer === 1 ? sim.p2R : sim.p1R;
  const oppC = aiPlayer === 1 ? sim.p2C : sim.p1C;

  const myCenterBonus = (4 - Math.abs(myC - 4)) * 2.5;
  const oppCenterBonus = (4 - Math.abs(oppC - 4)) * 2.5;
  score += myCenterBonus - oppCenterBonus;

  const myMob = countMobilityAndBranches(myR, myC, getGoalRow(aiPlayer), sim.h, sim.v, myDist);
  const oppMob = countMobilityAndBranches(oppR, oppC, getGoalRow(getOpponent(aiPlayer)), sim.h, sim.v, oppDist);
  score += myMob - oppMob;

  return score;
}

interface ScoredCandidate {
  move: MoveAction;
  heuristic: number;
}

function generateOrderedMoves(
  sim: SimState,
  difficulty: number,
  aiPlayer: PlayerId,
  ttBestKey: string | null,
  isRoot: boolean
): MoveAction[] {
  const player = sim.turn;
  const opp = getOpponent(player);
  const myPos: Coord = player === 1 ? { r: sim.p1R, c: sim.p1C } : { r: sim.p2R, c: sim.p2C };
  const oppPos: Coord = opp === 1 ? { r: sim.p1R, c: sim.p1C } : { r: sim.p2R, c: sim.p2C };
  const myGoal = getGoalRow(player);
  const oppGoal = getGoalRow(opp);
  const myWallsLeft = player === 1 ? sim.w1 : sim.w2;

  const candidates: ScoredCandidate[] = [];

  // 1. All legal pawn moves
  const pawnMoves = getValidPawnMovesFromGrids(myPos, oppPos, sim.h, sim.v);
  for (let i = 0; i < pawnMoves.length; i++) {
    const to = pawnMoves[i];
    if (to.r === myGoal) {
      // Immediate winning move!
      return [{ type: 'pawn', player, to }];
    }
    const newDist = shortestDistanceGrid(to.r, to.c, myGoal, sim.h, sim.v);
    const move: MoveAction = { type: 'pawn', player, to };
    let hScore = 500 - newDist * 25;
    if (moveToKey(move) === ttBestKey) hScore += 10000;
    candidates.push({ move, heuristic: hScore });
  }

  // 2. Tactical wall candidates (skip if no walls left)
  if (myWallsLeft > 0) {
    const baseMyDist = shortestDistanceGrid(myPos.r, myPos.c, myGoal, sim.h, sim.v);
    const baseOppDist = shortestDistanceGrid(oppPos.r, oppPos.c, oppGoal, sim.h, sim.v);

    // Focus candidate search around opponent's corridor, own pawn, and nearby walls
    // plus full tactical sweep at root for strong play
    const wallCandidates: ScoredCandidate[] = [];
    const checkAll = isRoot || difficulty >= 7;

    for (let r = 0; r < WALL_GRID_SIZE; r++) {
      for (let c = 0; c < WALL_GRID_SIZE; c++) {
        if (!checkAll) {
          const nearOpp = Math.abs(r - oppPos.r) <= 2 && Math.abs(c - oppPos.c) <= 2;
          const nearMe = Math.abs(r - myPos.r) <= 1 && Math.abs(c - myPos.c) <= 1;
          const nearGoal =
            (oppGoal === 0 && r <= 2) || (oppGoal === 8 && r >= 5);
          if (!nearOpp && !nearMe && !nearGoal) continue;
        }

        for (let o = 0; o < 2; o++) {
          const orientation = o === 0 ? 'H' : 'V';
          const wall: WallPlacement = { r, c, orientation };
          const valid = validateWallPlacementFromGrids(
            wall,
            { r: sim.p1R, c: sim.p1C },
            { r: sim.p2R, c: sim.p2C },
            myWallsLeft,
            sim.h,
            sim.v
          );
          if (!valid.valid) continue;

          const idx = r * WALL_GRID_SIZE + c;
          if (orientation === 'H') sim.h[idx] = 1;
          else sim.v[idx] = 1;

          const newOppDist = shortestDistanceGrid(oppPos.r, oppPos.c, oppGoal, sim.h, sim.v);
          const newMyDist = shortestDistanceGrid(myPos.r, myPos.c, myGoal, sim.h, sim.v);

          if (orientation === 'H') sim.h[idx] = 0;
          else sim.v[idx] = 0;

          const oppGain = newOppDist - baseOppDist;
          const myLoss = newMyDist - baseMyDist;
          const netGain = oppGain - myLoss;

          // At high difficulty (8-10) for the AI's own walls, enforce strict discipline:
          // Only consider walls that extend opponent path by >= 2 without penalizing self more than gain,
          // or stop an immediate opponent win (baseOppDist <= 2 && oppGain >= 1)
          const isAiStrict = player === aiPlayer && difficulty >= 8;
          if (isAiStrict) {
            const emergencyBlock = baseOppDist <= 2 && oppGain >= 1 && myLoss <= 0;
            const strongWall = oppGain >= 2 && netGain >= 2;
            if (!emergencyBlock && !strongWall) continue;
          } else {
            // Even at medium difficulties, prune purely self-harming walls unless low level
            if (difficulty >= 4 && netGain <= 0 && !(baseOppDist <= 2 && oppGain >= 1)) {
              continue;
            }
          }

          const move: MoveAction = { type: 'wall', player, wall };
          let score = netGain * 35 + oppGain * 15;
          // Slight preference for saving walls early at high difficulty unless netGain >= 3
          if (difficulty >= 7 && player === aiPlayer && baseOppDist > 4 && netGain < 3) {
            score -= 22;
          }
          if (moveToKey(move) === ttBestKey) score += 10000;
          wallCandidates.push({ move, heuristic: score });
        }
      }
    }

    wallCandidates.sort((a, b) => b.heuristic - a.heuristic);
    const maxWalls = isRoot ? (difficulty >= 8 ? 22 : 16) : difficulty >= 8 ? 12 : 8;
    for (let i = 0; i < Math.min(wallCandidates.length, maxWalls); i++) {
      candidates.push(wallCandidates[i]);
    }

    // Low difficulty (1-2): occasionally inject a premature/random valid wall candidate at root
    if (isRoot && difficulty <= 2 && wallCandidates.length === 0) {
      for (let tries = 0; tries < 12; tries++) {
        const r = Math.floor(Math.random() * WALL_GRID_SIZE);
        const c = Math.floor(Math.random() * WALL_GRID_SIZE);
        const orientation = Math.random() < 0.5 ? 'H' : 'V';
        const wall: WallPlacement = { r, c, orientation };
        const check = validateWallPlacementFromGrids(
          wall,
          { r: sim.p1R, c: sim.p1C },
          { r: sim.p2R, c: sim.p2C },
          myWallsLeft,
          sim.h,
          sim.v
        );
        if (check.valid) {
          candidates.push({ move: { type: 'wall', player, wall }, heuristic: 390 });
          break;
        }
      }
    }
  }

  candidates.sort((a, b) => b.heuristic - a.heuristic);
  return candidates.map((c) => c.move);
}

function makeMoveSim(sim: SimState, move: MoveAction) {
  const prevP1R = sim.p1R;
  const prevP1C = sim.p1C;
  const prevP2R = sim.p2R;
  const prevP2C = sim.p2C;
  const prevW1 = sim.w1;
  const prevW2 = sim.w2;
  const prevTurn = sim.turn;
  const prevHash = sim.hash;

  if (move.type === 'pawn') {
    if (move.player === 1) {
      sim.hash = xor53(sim.hash, ZOBRIST.p1[sim.p1R * 9 + sim.p1C]);
      sim.p1R = move.to.r;
      sim.p1C = move.to.c;
      sim.hash = xor53(sim.hash, ZOBRIST.p1[sim.p1R * 9 + sim.p1C]);
    } else {
      sim.hash = xor53(sim.hash, ZOBRIST.p2[sim.p2R * 9 + sim.p2C]);
      sim.p2R = move.to.r;
      sim.p2C = move.to.c;
      sim.hash = xor53(sim.hash, ZOBRIST.p2[sim.p2R * 9 + sim.p2C]);
    }
  } else {
    const idx = move.wall.r * WALL_GRID_SIZE + move.wall.c;
    if (move.wall.orientation === 'H') {
      sim.h[idx] = 1;
      sim.hash = xor53(sim.hash, ZOBRIST.hWall[idx]);
    } else {
      sim.v[idx] = 1;
      sim.hash = xor53(sim.hash, ZOBRIST.vWall[idx]);
    }
    if (move.player === 1) {
      sim.hash = xor53(sim.hash, ZOBRIST.w1[sim.w1]);
      sim.w1--;
      sim.hash = xor53(sim.hash, ZOBRIST.w1[sim.w1]);
    } else {
      sim.hash = xor53(sim.hash, ZOBRIST.w2[sim.w2]);
      sim.w2--;
      sim.hash = xor53(sim.hash, ZOBRIST.w2[sim.w2]);
    }
  }

  sim.turn = getOpponent(sim.turn);
  sim.hash = xor53(sim.hash, ZOBRIST.turnKey);

  return () => {
    if (move.type === 'wall') {
      const idx = move.wall.r * WALL_GRID_SIZE + move.wall.c;
      if (move.wall.orientation === 'H') sim.h[idx] = 0;
      else sim.v[idx] = 0;
    }
    sim.p1R = prevP1R;
    sim.p1C = prevP1C;
    sim.p2R = prevP2R;
    sim.p2C = prevP2C;
    sim.w1 = prevW1;
    sim.w2 = prevW2;
    sim.turn = prevTurn;
    sim.hash = prevHash;
  };
}

function createSimState(state: GameState): SimState {
  const { h, v } = buildWallGrids(state.walls);
  let hash = 0;
  hash = xor53(hash, ZOBRIST.p1[state.pawns[1].r * 9 + state.pawns[1].c]);
  hash = xor53(hash, ZOBRIST.p2[state.pawns[2].r * 9 + state.pawns[2].c]);
  hash = xor53(hash, ZOBRIST.w1[state.wallsLeft[1]]);
  hash = xor53(hash, ZOBRIST.w2[state.wallsLeft[2]]);
  if (state.currentTurn === 2) {
    hash = xor53(hash, ZOBRIST.turnKey);
  }
  for (let i = 0; i < 64; i++) {
    if (h[i]) hash = xor53(hash, ZOBRIST.hWall[i]);
    if (v[i]) hash = xor53(hash, ZOBRIST.vWall[i]);
  }
  return {
    p1R: state.pawns[1].r,
    p1C: state.pawns[1].c,
    p2R: state.pawns[2].r,
    p2C: state.pawns[2].c,
    w1: state.wallsLeft[1],
    w2: state.wallsLeft[2],
    h,
    v,
    turn: state.currentTurn,
    hash,
  };
}

export function computeAIMove(
  state: GameState,
  difficultyOverride?: number,
  timeBudgetMs = 450
): MoveAction {
  const difficulty = Math.max(1, Math.min(10, difficultyOverride ?? state.aiDifficulty));
  const aiPlayer = state.currentTurn;
  const sim = createSimState(state);
  const tt = new Map<number, TTEntry>();
  const recentPosCounts = getRecentPositionCounts(state);
  const startW1 = sim.w1;
  const startW2 = sim.w2;
  const pathHashes: number[] = [sim.hash];

  const targetDepth =
    difficulty <= 2 ? 1 : difficulty <= 4 ? 2 : difficulty <= 6 ? 3 : difficulty <= 9 ? 4 : 5;

  const deadline = Date.now() + timeBudgetMs;
  let aborted = false;

  function isRepeatedNode(): boolean {
    for (let i = 0; i < pathHashes.length - 1; i++) {
      if (pathHashes[i] === sim.hash) return true;
    }
    if (sim.w1 === startW1 && sim.w2 === startW2) {
      const key = getPositionKey(
        { r: sim.p1R, c: sim.p1C },
        { r: sim.p2R, c: sim.p2C },
        sim.turn
      );
      if ((recentPosCounts.get(key) ?? 0) >= 2) return true;
    }
    return false;
  }

  function alphabeta(
    depth: number,
    ply: number,
    alpha: number,
    beta: number,
    maximizing: boolean
  ): number {
    if (Date.now() > deadline) {
      aborted = true;
      return evaluateSimState(sim, aiPlayer);
    }

    // Terminal check
    if (sim.p1R === getGoalRow(1)) {
      return aiPlayer === 1 ? 100000 - ply : -100000 + ply;
    }
    if (sim.p2R === getGoalRow(2)) {
      return aiPlayer === 2 ? 100000 - ply : -100000 + ply;
    }
    if (ply > 0 && isRepeatedNode()) {
      // Threefold repetition draw score (slightly negative to discourage pointless loops)
      return -25;
    }
    if (depth <= 0) {
      return evaluateSimState(sim, aiPlayer);
    }

    const ttEntry = tt.get(sim.hash);
    if (ttEntry && ttEntry.depth >= depth) {
      if (ttEntry.flag === TTFlag.EXACT) return ttEntry.score;
      if (ttEntry.flag === TTFlag.LOWER && ttEntry.score > alpha) alpha = ttEntry.score;
      else if (ttEntry.flag === TTFlag.UPPER && ttEntry.score < beta) beta = ttEntry.score;
      if (alpha >= beta) return ttEntry.score;
    }

    const moves = generateOrderedMoves(
      sim,
      difficulty,
      aiPlayer,
      ttEntry?.bestMoveKey ?? null,
      false
    );

    const origAlpha = alpha;
    let bestScore = maximizing ? -Infinity : Infinity;
    let bestKey: string | null = null;

    for (let i = 0; i < moves.length; i++) {
      const undo = makeMoveSim(sim, moves[i]);
      pathHashes.push(sim.hash);
      const val = alphabeta(depth - 1, ply + 1, alpha, beta, !maximizing);
      pathHashes.pop();
      undo();

      if (aborted) return bestScore === Infinity || bestScore === -Infinity ? val : bestScore;

      if (maximizing) {
        if (val > bestScore) {
          bestScore = val;
          bestKey = moveToKey(moves[i]);
        }
        if (bestScore > alpha) alpha = bestScore;
      } else {
        if (val < bestScore) {
          bestScore = val;
          bestKey = moveToKey(moves[i]);
        }
        if (bestScore < beta) beta = bestScore;
      }

      if (alpha >= beta) break;
    }

    let flag = TTFlag.EXACT;
    if (bestScore <= origAlpha) flag = TTFlag.UPPER;
    else if (bestScore >= beta) flag = TTFlag.LOWER;

    if (tt.size > 40000) tt.clear();
    tt.set(sim.hash, { depth, score: bestScore, flag, bestMoveKey: bestKey });

    return bestScore;
  }

  const rootMoves = generateOrderedMoves(sim, difficulty, aiPlayer, null, true);
  if (rootMoves.length === 1) {
    return rootMoves[0];
  }

  let bestRanked: { move: MoveAction; score: number }[] = rootMoves.map((m) => ({
    move: m,
    score: 0,
  }));

  // Iterative deepening up to targetDepth within timeBudgetMs
  for (let d = 1; d <= targetDepth; d++) {
    aborted = false;
    const currentRanked: { move: MoveAction; score: number }[] = [];
    let alpha = -Infinity;
    const beta = Infinity;

    for (let i = 0; i < bestRanked.length; i++) {
      const m = bestRanked[i].move;
      const undo = makeMoveSim(sim, m);
      pathHashes.push(sim.hash);
      const score = alphabeta(d - 1, 1, alpha, beta, false);
      pathHashes.pop();
      undo();

      if (aborted) break;
      currentRanked.push({ move: m, score });
      if (score > alpha) alpha = score;
    }

    if (!aborted && currentRanked.length === bestRanked.length) {
      currentRanked.sort((a, b) => b.score - a.score);
      bestRanked = currentRanked;
      // Instant win found
      if (bestRanked[0].score >= 90000) break;
    } else {
      break;
    }
  }

  // Apply root anti-repetition adjustments so the AI avoids back-and-forth loops
  // unless an immediate win exists or it's strictly forced to defend/draw from behind.
  const oppTurn = getOpponent(aiPlayer);
  const adjustedRanked = bestRanked
    .map((item) => {
      if (item.score >= 90000 || item.move.type === 'wall') {
        return item;
      }
      const nextP1 = aiPlayer === 1 ? item.move.to : state.pawns[1];
      const nextP2 = aiPlayer === 2 ? item.move.to : state.pawns[2];
      const seenCount = recentPosCounts.get(getPositionKey(nextP1, nextP2, oppTurn)) ?? 0;
      if (seenCount >= 2) {
        // Would immediately cause a threefold repetition draw
        const drawAccept = difficulty >= 7 && bestRanked[0].score < -240;
        return { move: item.move, score: drawAccept ? item.score : item.score - 5000 };
      }
      if (seenCount === 1) {
        return { move: item.move, score: item.score - 95 };
      }
      return item;
    })
    .sort((a, b) => b.score - a.score);

  // Controlled error rate (Temperature) scaled by difficulty
  if (difficulty >= 10 || adjustedRanked.length === 1 || adjustedRanked[0].score >= 90000) {
    return adjustedRanked[0].move;
  }

  const errorProbability = Math.max(0, (10 - difficulty) * 0.065); // 0% at lvl 10, ~58% at lvl 1
  if (Math.random() < errorProbability) {
    const poolSize = difficulty <= 3 ? Math.min(3, adjustedRanked.length) : Math.min(2, adjustedRanked.length);
    const candidates = adjustedRanked.slice(0, poolSize).filter((x) => x.score > -50000);
    if (candidates.length > 1) {
      const idx = 1 + Math.floor(Math.random() * (candidates.length - 1));
      return candidates[idx].move;
    }
  }

  return adjustedRanked[0].move;
}
