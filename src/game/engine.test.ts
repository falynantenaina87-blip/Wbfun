import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove,
  createInitialGameState,
  getShortestPath,
  getValidPawnMoves,
  isGameFinished,
  undoMove,
  validateWallPlacement,
} from './rules';
import { computeAIMove } from './ai';
import { buildCoachAdvice, getCoachDialogueCount } from './coach';

test('initial state places pawns at center of row 0 and row 8 with 10 walls each', () => {
  const s = createInitialGameState({ mode: 'local' });
  assert.deepEqual(s.pawns[1], { r: 0, c: 4 });
  assert.deepEqual(s.pawns[2], { r: 8, c: 4 });
  assert.equal(s.wallsLeft[1], 10);
  assert.equal(s.wallsLeft[2], 10);
  assert.equal(s.currentTurn, 1);
  assert.equal(s.winner, null);
});

test('orthogonal moves respect board edges and walls', () => {
  let s = createInitialGameState({ mode: 'local' });
  const moves = getValidPawnMoves(s, 1);
  assert.equal(moves.length, 3); // (1,4), (0,3), (0,5)

  // Place horizontal wall in front of P1 at (0, 4)
  s = applyMove(s, {
    type: 'wall',
    player: 1,
    wall: { r: 0, c: 4, orientation: 'H' },
  });
  const movesAfterWall = getValidPawnMoves(s, 1);
  assert.equal(
    movesAfterWall.some((m) => m.r === 1 && m.c === 4),
    false
  );
  assert.equal(movesAfterWall.length, 2);
});

test('face-to-face straight jump and blocked diagonal jump work strictly', () => {
  const s = createInitialGameState({ mode: 'local' });
  // Position P1 at (4, 4) and P2 at (5, 4)
  s.pawns[1] = { r: 4, c: 4 };
  s.pawns[2] = { r: 5, c: 4 };

  // Straight jump open -> jumps to (6, 4), no diagonal jumps allowed
  const straightMoves = getValidPawnMoves(s, 1);
  assert.ok(straightMoves.some((m) => m.r === 6 && m.c === 4));
  assert.equal(
    straightMoves.some((m) => m.r === 5 && (m.c === 3 || m.c === 5)),
    false
  );

  // Place horizontal wall behind P2 at (5, 4) -> straight jump blocked -> diagonal jumps open!
  s.walls.push({ r: 5, c: 4, orientation: 'H', owner: 2 });
  const diagMoves = getValidPawnMoves(s, 1);
  assert.equal(
    diagMoves.some((m) => m.r === 6 && m.c === 4),
    false
  );
  assert.ok(diagMoves.some((m) => m.r === 5 && m.c === 3));
  assert.ok(diagMoves.some((m) => m.r === 5 && m.c === 5));
});

test('wall placement forbids overlaps, crossings, and full enclosure', () => {
  const s = createInitialGameState({ mode: 'local' });
  s.walls.push({ r: 3, c: 3, orientation: 'H', owner: 1 });

  // Exact overlap
  assert.deepEqual(validateWallPlacement(s, { r: 3, c: 3, orientation: 'H' }, 1), {
    valid: false,
    reason: 'overlap',
  });
  // Half overlap
  assert.deepEqual(validateWallPlacement(s, { r: 3, c: 4, orientation: 'H' }, 1), {
    valid: false,
    reason: 'overlap',
  });
  // Middle crossing
  assert.deepEqual(validateWallPlacement(s, { r: 3, c: 3, orientation: 'V' }, 1), {
    valid: false,
    reason: 'overlap',
  });

  // Enclosing P1 completely in bottom-left 2-cell corner without overlapping walls:
  // P1 at (0, 0), V(0, 1) blocks col 1->2 on rows 0..1, H(0, 0) blocks row 0->1 on cols 0..1
  const trap = createInitialGameState({ mode: 'local' });
  trap.pawns[1] = { r: 0, c: 0 };
  trap.walls.push({ r: 0, c: 1, orientation: 'V', owner: 2 });
  assert.deepEqual(validateWallPlacement(trap, { r: 0, c: 0, orientation: 'H' }, 1), {
    valid: false,
    reason: 'enclosing',
  });
});

test('shortest path and undo work accurately', () => {
  let s = createInitialGameState({ mode: 'local' });
  const path = getShortestPath(s.pawns[1], 8, s.walls);
  assert.ok(path !== null);
  assert.equal(path.length - 1, 8);

  s = applyMove(s, { type: 'pawn', player: 1, to: { r: 1, c: 4 } });
  s = applyMove(s, { type: 'wall', player: 2, wall: { r: 1, c: 4, orientation: 'H' } });
  assert.equal(s.moveCount, 2);
  assert.equal(s.wallsLeft[2], 9);

  const undone = undoMove(s, 2);
  assert.deepEqual(undone.pawns[1], { r: 0, c: 4 });
  assert.equal(undone.wallsLeft[2], 10);
  assert.equal(undone.walls.length, 0);
  assert.equal(undone.currentTurn, 1);
});

test('AI computes legal moves in under 1000ms and takes immediate winning moves', () => {
  // Immediate straight win test for AI (player 2)
  const winReady = createInitialGameState({ mode: 'ai', aiDifficulty: 10 });
  winReady.currentTurn = 2;
  winReady.pawns[1] = { r: 0, c: 0 };
  winReady.pawns[2] = { r: 1, c: 4 };
  const t0 = Date.now();
  const winMove = computeAIMove(winReady, 10, 450);
  const dt = Date.now() - t0;
  assert.ok(dt < 1000, `AI took ${dt}ms`);
  assert.deepEqual(winMove, { type: 'pawn', player: 2, to: { r: 0, c: 4 } });

  // Immediate diagonal jump win when P1 blocks (0, 4)
  const diagWinReady = createInitialGameState({ mode: 'ai', aiDifficulty: 10 });
  diagWinReady.currentTurn = 2;
  diagWinReady.pawns[1] = { r: 0, c: 4 };
  diagWinReady.pawns[2] = { r: 1, c: 4 };
  const diagMove = computeAIMove(diagWinReady, 10, 450);
  assert.equal(diagMove.type, 'pawn');
  if (diagMove.type === 'pawn') {
    assert.equal(diagMove.to.r, 0);
    assert.ok(diagMove.to.c === 3 || diagMove.to.c === 5);
  }

  // Normal opening move across levels 1, 5, 10
  for (const level of [1, 5, 10]) {
    const start = createInitialGameState({ mode: 'ai', aiDifficulty: level });
    const s1 = applyMove(start, { type: 'pawn', player: 1, to: { r: 1, c: 4 } });
    const startMs = Date.now();
    const move = computeAIMove(s1, level, 450);
    const elapsed = Date.now() - startMs;
    assert.ok(elapsed < 1000, `AI lvl ${level} took ${elapsed}ms`);
    const afterAi = applyMove(s1, move);
    assert.equal(afterAi.currentTurn, 1);
  }
});

test('Coach mode analyzes situations with 200+ French dialogues and multi-layer visual advice', () => {
  const totalDialogues = getCoachDialogueCount();
  assert.ok(totalDialogues >= 200, `Expected >= 200 dialogues, got ${totalDialogues}`);

  const opening = createInitialGameState({ mode: 'coach', aiDifficulty: 5 });
  const advOpen = buildCoachAdvice(opening, true);
  assert.equal(advOpen.situationTag, 'opening');
  assert.ok(advOpen.commentary.length > 20);
  assert.ok(advOpen.suggestedMove !== null);
  assert.ok(advOpen.visuals.solutionMove !== null);
  assert.ok(advOpen.visuals.alternativeIdea !== null);
  assert.ok(advOpen.visuals.alternativeText.length > 10);
  assert.ok(advOpen.visuals.threatCells.length > 0);
  if (advOpen.suggestedMove) {
    const afterSuggested = applyMove(opening, advOpen.suggestedMove);
    assert.equal(afterSuggested.currentTurn, 2);
  }

  // Urgent defense situation when coach pawn is 1 step from P1 baseline
  const urgent = createInitialGameState({ mode: 'coach', aiDifficulty: 5 });
  urgent.moveCount = 8;
  urgent.pawns[1] = { r: 3, c: 4 };
  urgent.pawns[2] = { r: 1, c: 4 };
  const advUrgent = buildCoachAdvice(urgent, true);
  assert.equal(advUrgent.situationTag, 'urgent_defense');
  assert.ok(advUrgent.recommendationText.includes('Solution optimale'));

  // Face-to-face straight jump detection
  const jumpState = createInitialGameState({ mode: 'coach', aiDifficulty: 5 });
  jumpState.moveCount = 6;
  jumpState.pawns[1] = { r: 4, c: 4 };
  jumpState.pawns[2] = { r: 5, c: 4 };
  const advJump = buildCoachAdvice(jumpState, true);
  assert.equal(advJump.situationTag, 'jump_opportunity');

  // Diagonal jump detection when straight jump is blocked by a wall behind P2
  const diagJumpState = createInitialGameState({ mode: 'coach', aiDifficulty: 5 });
  diagJumpState.moveCount = 6;
  diagJumpState.pawns[1] = { r: 4, c: 4 };
  diagJumpState.pawns[2] = { r: 5, c: 4 };
  diagJumpState.walls.push({ r: 5, c: 4, orientation: 'H', owner: 2 });
  const advDiag = buildCoachAdvice(diagJumpState, true);
  assert.equal(advDiag.situationTag, 'diagonal_jump');

  // Edge corridor warning + dangerous opponent wall trap detection
  const edgeTrapState = createInitialGameState({ mode: 'coach', aiDifficulty: 5 });
  edgeTrapState.moveCount = 6;
  edgeTrapState.pawns[1] = { r: 4, c: 0 };
  edgeTrapState.pawns[2] = { r: 5, c: 4 };
  edgeTrapState.walls.push({ r: 3, c: 0, orientation: 'V', owner: 2 });
  const advEdge = buildCoachAdvice(edgeTrapState, true);
  assert.equal(advEdge.situationTag, 'edge_corridor');
  assert.ok(advEdge.visuals.dangerWallHint !== null);
  assert.ok(advEdge.visuals.problemWallText.includes('Faille possible'));
});

test('threefold move repetition triggers draw, warns at 2x, resets on wall, and AI avoids loops', () => {
  let s = createInitialGameState({ mode: 'coach', aiDifficulty: 8 });

  // Cycle 1: P1 E1->E2, P2 E9->E8, P1 E2->E1, P2 E8->E9 => back to initial (2nd occurrence)
  s = applyMove(s, { type: 'pawn', player: 1, to: { r: 1, c: 4 } });
  s = applyMove(s, { type: 'pawn', player: 2, to: { r: 7, c: 4 } });
  s = applyMove(s, { type: 'pawn', player: 1, to: { r: 0, c: 4 } });
  s = applyMove(s, { type: 'pawn', player: 2, to: { r: 8, c: 4 } });
  assert.equal(s.repetitionCount, 2);
  assert.equal(s.drawReason, null);
  assert.equal(isGameFinished(s), false);

  // Coach should warn about repetition at 2/3
  const warnAdvice = buildCoachAdvice(s, true);
  assert.equal(warnAdvice.situationTag, 'repetition_warning');

  // Cycle 2 -> 3rd occurrence => threefold repetition draw
  s = applyMove(s, { type: 'pawn', player: 1, to: { r: 1, c: 4 } });
  s = applyMove(s, { type: 'pawn', player: 2, to: { r: 7, c: 4 } });
  s = applyMove(s, { type: 'pawn', player: 1, to: { r: 0, c: 4 } });
  // Before P2's final returning move, test AI does NOT willingly draw an even game
  const aiChoice = computeAIMove(s, 8, 400);
  assert.notDeepEqual(aiChoice, { type: 'pawn', player: 2, to: { r: 8, c: 4 } });

  // Force P2's returning move to confirm draw detection
  const drawn = applyMove(s, { type: 'pawn', player: 2, to: { r: 8, c: 4 } });
  assert.equal(drawn.repetitionCount, 3);
  assert.equal(drawn.drawReason, 'threefold_repetition');
  assert.equal(drawn.winner, null);
  assert.equal(isGameFinished(drawn), true);
  assert.throws(() => applyMove(drawn, { type: 'pawn', player: 1, to: { r: 1, c: 4 } }));

  const drawAdvice = buildCoachAdvice(drawn, false);
  assert.equal(drawAdvice.situationTag, 'draw_repetition');

  // Undo restores active play
  const undone = undoMove(drawn, 1);
  assert.equal(undone.drawReason, null);
  assert.equal(isGameFinished(undone), false);

  // Placing a wall resets repetition chain (same pawn coordinates later are not a repeat)
  const withWall = applyMove(undone, {
    type: 'wall',
    player: 2,
    wall: { r: 6, c: 3, orientation: 'H' },
  });
  assert.equal(withWall.repetitionCount, 1);
  assert.equal(withWall.drawReason, null);
});
