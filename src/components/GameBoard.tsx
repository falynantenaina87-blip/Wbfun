import React, { useMemo, useState } from 'react';
import {
  ActionTool,
  BOARD_SIZE,
  Coord,
  GameState,
  WALL_GRID_SIZE,
  WallInvalidReason,
  WallPlacement,
} from '../game/types';
import { CoachVisualAnnotations } from '../game/coach';
import {
  formatCoordLabel,
  getAllWallValidations,
  getGoalRow,
  getShortestPath,
  getValidPawnMoves,
  isGameFinished,
} from '../game/rules';

interface GameBoardProps {
  state: GameState;
  actionTool: ActionTool;
  isHumanTurn: boolean;
  isFlipped: boolean;
  showShortestPath: boolean;
  stagedWall: WallPlacement | null;
  coachVisuals?: CoachVisualAnnotations | null;
  onSelectPawnMove: (coord: Coord) => void;
  onStageWall: (wall: WallPlacement) => void;
  onConfirmStagedWall: () => void;
  onInvalidWallFeedback: (reason: WallInvalidReason) => void;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  actionTool,
  isHumanTurn,
  isFlipped,
  showShortestPath,
  stagedWall,
  coachVisuals = null,
  onSelectPawnMove,
  onStageWall,
  onConfirmStagedWall,
  onInvalidWallFeedback,
}) => {
  const [hoveredWall, setHoveredWall] = useState<WallPlacement | null>(null);

  const validMoves = useMemo(() => {
    if (!isHumanTurn || actionTool !== 'move' || isGameFinished(state)) return [];
    return getValidPawnMoves(state, state.currentTurn);
  }, [state, actionTool, isHumanTurn]);

  const wallOrientation = actionTool === 'wallH' ? 'H' : actionTool === 'wallV' ? 'V' : null;

  const wallValidations = useMemo(() => {
    if (!wallOrientation || !isHumanTurn || isGameFinished(state)) return null;
    return getAllWallValidations(state, wallOrientation, state.currentTurn);
  }, [state, wallOrientation, isHumanTurn]);

  const previewWall = stagedWall ?? hoveredWall;

  const { p1Path, p2Path } = useMemo(() => {
    if (!showShortestPath) return { p1Path: null, p2Path: null };
    const extra = previewWall ?? undefined;
    // Check if extra wall is valid before drawing simulated path
    let validExtra: WallPlacement | undefined = extra;
    if (extra && wallValidations) {
      const check = wallValidations[extra.r]?.[extra.c];
      if (!check?.valid) validExtra = undefined;
    }
    return {
      p1Path: getShortestPath(state.pawns[1], getGoalRow(1), state.walls, validExtra),
      p2Path: getShortestPath(state.pawns[2], getGoalRow(2), state.walls, validExtra),
    };
  }, [showShortestPath, state.pawns, state.walls, previewWall, wallValidations]);

  // Coordinate mapping between logical (r: 0..8 bottom->top, c: 0..8 left->right)
  // and visual grid positions (vr: 0..8 top->bottom, vc: 0..8 left->right)
  const toVisualCell = (r: number, c: number) => ({
    vr: isFlipped ? r : BOARD_SIZE - 1 - r,
    vc: isFlipped ? BOARD_SIZE - 1 - c : c,
  });

  // For a wall intersection (wr, wc) where wr in 0..7 separates row wr and wr+1,
  // and wc in 0..7 separates col wc and wc+1:
  // In unflipped view: row wr+1 is ABOVE row wr, col wc is LEFT of col wc+1.
  // So intersection (wr, wc) sits at visual groove index:
  //   grooveRow = 7 - wr (between visualRow 7-wr and 8-wr)
  //   grooveCol = wc     (between visualCol wc and wc+1)
  // In flipped view (180 deg):
  //   grooveRow = wr
  //   grooveCol = 7 - wc
  const toVisualWallPos = (wr: number, wc: number, orientation: 'H' | 'V') => {
    // Using percentage in 9x9 grid with 9 cells + 8 grooves.
    // Let's express positions cleanly in a 9*10 + 8*2 = 106 unit coordinate system!
    // Each cell is 10 units wide, each groove is 2 units wide. Total = 106 units.
    // Cell k starts at k * 12, spans 10 units (to k * 12 + 10).
    // Groove k (between cell k and cell k+1) starts at k * 12 + 10, spans 2 units.
    const vrTopCell = isFlipped ? wr : WALL_GRID_SIZE - 1 - wr;
    const vcLeftCell = isFlipped ? WALL_GRID_SIZE - 1 - wc : wc;

    if (orientation === 'H') {
      return {
        leftPct: ((vcLeftCell * 12) / 106) * 100,
        topPct: ((vrTopCell * 12 + 10) / 106) * 100,
        widthPct: (22 / 106) * 100,
        heightPct: (2 / 106) * 100,
      };
    } else {
      return {
        leftPct: ((vcLeftCell * 12 + 10) / 106) * 100,
        topPct: ((vrTopCell * 12) / 106) * 100,
        widthPct: (2 / 106) * 100,
        heightPct: (22 / 106) * 100,
      };
    }
  };

  const toCellCenterPct = (coord: Coord) => {
    const { vr, vc } = toVisualCell(coord.r, coord.c);
    return {
      x: ((vc * 12 + 5) / 106) * 100,
      y: ((vr * 12 + 5) / 106) * 100,
    };
  };

  const pathToPoints = (path: Coord[] | null) => {
    if (!path || path.length < 2) return '';
    return path
      .map((p) => {
        const pt = toCellCenterPct(p);
        return `${pt.x},${pt.y}`;
      })
      .join(' ');
  };

  const lastHistory = state.history[state.history.length - 1];

  return (
    <div className="relative flex flex-col items-center select-none w-full">
      {/* Main Architectural Board Frame */}
      <div
        data-testid="game-board"
        className="relative w-full max-w-[min(88vw,440px)] sm:max-w-[min(62vh,520px)] lg:max-w-[min(70vh,560px)] bg-[#252A34] rounded-2xl p-2.5 sm:p-4 border border-white/10 shadow-2xl flex flex-col gap-1.5 sm:gap-2"
      >
        {/* Top Goal Label */}
        <div className="flex items-center justify-between text-[11px] font-medium px-1 text-[#9CA3AF]">
          <span className={isFlipped ? 'text-blue-400' : 'text-amber-400'}>
            {isFlipped ? `Objectif ${state.playerNames[2]} (Ligne 1)` : `Objectif ${state.playerNames[1]} (Ligne 9)`}
          </span>
          <span className="font-mono-num text-[#6B7280]">9×9</span>
        </div>

        {/* Inner Grid + Coordinate Container */}
        <div className="relative w-full aspect-square bg-[#BEB4A2] rounded-xl p-1.5 sm:p-2 shadow-inner">
          {/* Actual 106-unit Board Coordinate Surface */}
          <div className="relative w-full h-full">
            {/* 1. 81 Cells */}
            {Array.from({ length: BOARD_SIZE * BOARD_SIZE }).map((_, idx) => {
              const vr = Math.floor(idx / BOARD_SIZE);
              const vc = idx % BOARD_SIZE;
              const r = isFlipped ? vr : BOARD_SIZE - 1 - vr;
              const c = isFlipped ? BOARD_SIZE - 1 - vc : vc;

              const isJ1Goal = r === 8;
              const isJ2Goal = r === 0;
              const isValidTarget = validMoves.some((m) => m.r === r && m.c === c);
              const isLastPawnDest =
                lastHistory?.action.type === 'pawn' &&
                lastHistory.action.to.r === r &&
                lastHistory.action.to.c === c;

              const leftPct = ((vc * 12) / 106) * 100;
              const topPct = ((vr * 12) / 106) * 100;
              const sizePct = (10 / 106) * 100;

              const cellClass = isJ1Goal
                ? 'bg-[#F3EBDC] border-t-2 border-t-amber-500/50'
                : isJ2Goal
                ? 'bg-[#E9EEF7] border-b-2 border-b-blue-500/50'
                : 'bg-[#F5F1E8]';

              const isThreatCell =
                isHumanTurn &&
                coachVisuals?.threatCells.some((t) => t.r === r && t.c === c);

              if (isValidTarget) {
                const isCoachTarget =
                  coachVisuals?.solutionMove?.type === 'pawn' &&
                  coachVisuals.solutionMove.to.r === r &&
                  coachVisuals.solutionMove.to.c === c;
                const isAltTarget =
                  coachVisuals?.alternativeIdea?.type === 'pawn' &&
                  coachVisuals.alternativeIdea.to.r === r &&
                  coachVisuals.alternativeIdea.to.c === c;
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    aria-label={`Déplacer vers ${formatCoordLabel({ r, c })}`}
                    onClick={() => onSelectPawnMove({ r, c })}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${sizePct}%`,
                      height: `${sizePct}%`,
                    }}
                    className={`absolute rounded-[4px] sm:rounded-[6px] flex items-center justify-center cursor-pointer transition-transform duration-150 hover:scale-[1.04] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-500 ${
                      isCoachTarget
                        ? 'bg-violet-300/90 ring-3 ring-violet-500'
                        : isAltTarget
                        ? 'bg-cyan-200/85 ring-2 ring-cyan-500'
                        : state.currentTurn === 1
                        ? 'bg-amber-200/90 ring-2 ring-amber-500'
                        : 'bg-blue-200/90 ring-2 ring-blue-500'
                    }`}
                  >
                    <span
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full ${
                        isCoachTarget
                          ? 'bg-violet-600'
                          : isAltTarget
                          ? 'bg-cyan-600'
                          : state.currentTurn === 1
                          ? 'bg-amber-600'
                          : 'bg-blue-600'
                      }`}
                    />
                    {isThreatCell && (
                      <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-rose-500 ring-1 ring-white" />
                    )}
                  </button>
                );
              }

              return (
                <div
                  key={`${r}-${c}`}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${sizePct}%`,
                    height: `${sizePct}%`,
                  }}
                  className={`absolute rounded-[4px] sm:rounded-[6px] ${cellClass} ${
                    isLastPawnDest ? 'ring-1 ring-slate-900/20' : ''
                  } ${
                    isThreatCell
                      ? 'ring-2 ring-inset ring-rose-500/80 bg-rose-200/55'
                      : ''
                  }`}
                >
                  {/* Subtle coordinate watermark on edge cells */}
                  {vc === 0 && (
                    <span className="absolute left-0.5 top-0.5 text-[8px] sm:text-[9px] font-mono-num text-[#8A8172] leading-none pointer-events-none">
                      {r + 1}
                    </span>
                  )}
                  {vr === 8 && (
                    <span className="absolute right-0.5 bottom-0.5 text-[8px] sm:text-[9px] font-mono-num text-[#8A8172] leading-none pointer-events-none">
                      {COL_LABELS[c]}
                    </span>
                  )}
                </div>
              );
            })}

            {/* 2. Optional Shortest Path Dashed Overlay */}
            {showShortestPath && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none z-10"
              >
                {p1Path && p1Path.length > 1 && (
                  <polyline
                    points={pathToPoints(p1Path)}
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="1.2"
                    strokeDasharray="2.4 2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.75"
                  />
                )}
                {p2Path && p2Path.length > 1 && (
                  <polyline
                    points={pathToPoints(p2Path)}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="1.2"
                    strokeDasharray="2.4 2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.75"
                  />
                )}
              </svg>
            )}

            {/* 3. Placed Walls */}
            {state.walls.map((wall, idx) => {
              const pos = toVisualWallPos(wall.r, wall.c, wall.orientation);
              const isLastWall =
                lastHistory?.action.type === 'wall' &&
                lastHistory.action.wall.r === wall.r &&
                lastHistory.action.wall.c === wall.c &&
                lastHistory.action.wall.orientation === wall.orientation;

              return (
                <div
                  key={`wall-${idx}-${wall.orientation}-${wall.r}-${wall.c}`}
                  style={{
                    left: `${pos.leftPct}%`,
                    top: `${pos.topPct}%`,
                    width: `${pos.widthPct}%`,
                    height: `${pos.heightPct}%`,
                  }}
                  className={`absolute rounded-full z-20 transition-opacity ${
                    wall.owner === 1
                      ? 'bg-[#B45309] shadow-[0_2px_4px_rgba(0,0,0,0.35)]'
                      : 'bg-[#1D4ED8] shadow-[0_2px_4px_rgba(0,0,0,0.35)]'
                  } ${isLastWall ? 'ring-2 ring-white/70' : ''}`}
                />
              );
            })}

            {/* 3b. Coach Dangerous Opponent Wall Trap Overlay (Orange) */}
            {isHumanTurn && coachVisuals?.dangerWallHint && (
              (() => {
                const w = coachVisuals.dangerWallHint;
                const pos = toVisualWallPos(w.r, w.c, w.orientation);
                return (
                  <div
                    data-testid="coach-problem-wall-hint"
                    style={{
                      left: `${pos.leftPct}%`,
                      top: `${pos.topPct}%`,
                      width: `${pos.widthPct}%`,
                      height: `${pos.heightPct}%`,
                    }}
                    className="absolute rounded-full z-23 pointer-events-none bg-orange-500/55 border-2 border-dashed border-orange-200"
                  />
                );
              })()
            )}

            {/* 3c. Coach Alternative Wall Idea Overlay (Cyan) */}
            {isHumanTurn && coachVisuals?.alternativeIdea?.type === 'wall' && (
              (() => {
                const w = coachVisuals.alternativeIdea.wall;
                const pos = toVisualWallPos(w.r, w.c, w.orientation);
                return (
                  <div
                    data-testid="coach-alt-wall-hint"
                    style={{
                      left: `${pos.leftPct}%`,
                      top: `${pos.topPct}%`,
                      width: `${pos.widthPct}%`,
                      height: `${pos.heightPct}%`,
                    }}
                    className="absolute rounded-full z-24 pointer-events-none bg-cyan-400/75 ring-2 ring-cyan-200"
                  />
                );
              })()
            )}

            {/* 3d. Coach Primary Solution Wall Hint Overlay (Violet) */}
            {isHumanTurn && coachVisuals?.solutionMove?.type === 'wall' && (
              (() => {
                const w = coachVisuals.solutionMove.wall;
                const pos = toVisualWallPos(w.r, w.c, w.orientation);
                return (
                  <div
                    data-testid="coach-wall-hint"
                    style={{
                      left: `${pos.leftPct}%`,
                      top: `${pos.topPct}%`,
                      width: `${pos.widthPct}%`,
                      height: `${pos.heightPct}%`,
                    }}
                    className="absolute rounded-full z-25 pointer-events-none bg-violet-500/85 ring-2 ring-violet-200 animate-pulse"
                  />
                );
              })()
            )}

            {/* 4. Wall Preview Ghost (Hover or Staged) */}
            {wallOrientation && previewWall && isHumanTurn && (
              (() => {
                const check = wallValidations?.[previewWall.r]?.[previewWall.c];
                const isValid = check?.valid ?? false;
                const pos = toVisualWallPos(previewWall.r, previewWall.c, previewWall.orientation);
                return (
                  <div
                    style={{
                      left: `${pos.leftPct}%`,
                      top: `${pos.topPct}%`,
                      width: `${pos.widthPct}%`,
                      height: `${pos.heightPct}%`,
                    }}
                    className={`absolute rounded-full z-25 pointer-events-none ${
                      isValid
                        ? 'bg-emerald-500/75 ring-2 ring-emerald-300'
                        : 'bg-rose-500/75 ring-2 ring-rose-300'
                    }`}
                  />
                );
              })()
            )}

            {/* 5. Interactive Wall Intersections (when Wall H / Wall V mode is active) */}
            {wallOrientation && wallValidations && isHumanTurn && !isGameFinished(state) && (
              <div className="absolute inset-0 z-30 pointer-events-none">
                {Array.from({ length: WALL_GRID_SIZE * WALL_GRID_SIZE }).map((_, idx) => {
                  const r = Math.floor(idx / WALL_GRID_SIZE);
                  const c = idx % WALL_GRID_SIZE;
                  const validation = wallValidations[r][c];
                  const vrTopCell = isFlipped ? r : WALL_GRID_SIZE - 1 - r;
                  const vcLeftCell = isFlipped ? WALL_GRID_SIZE - 1 - c : c;
                  const centerX = ((vcLeftCell * 12 + 11) / 106) * 100;
                  const centerY = ((vrTopCell * 12 + 11) / 106) * 100;
                  const isStaged =
                    stagedWall?.r === r &&
                    stagedWall?.c === c &&
                    stagedWall?.orientation === wallOrientation;

                  const wallObj: WallPlacement = { r, c, orientation: wallOrientation };

                  return (
                    <button
                      key={`int-${r}-${c}`}
                      type="button"
                      aria-label={
                        validation.valid
                          ? `Prévisualiser mur ${wallOrientation === 'H' ? 'horizontal' : 'vertical'} ${COL_LABELS[c]}${r + 1}`
                          : `Emplacement interdit ${COL_LABELS[c]}${r + 1}`
                      }
                      onMouseEnter={() => setHoveredWall(wallObj)}
                      onMouseLeave={() => setHoveredWall(null)}
                      onClick={() => {
                        if (!validation.valid) {
                          onInvalidWallFeedback(validation.reason);
                          return;
                        }
                        if (isStaged) {
                          onConfirmStagedWall();
                        } else {
                          onStageWall(wallObj);
                        }
                      }}
                      style={{
                        left: `${centerX}%`,
                        top: `${centerY}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-[9%] h-[9%] flex items-center justify-center pointer-events-auto cursor-pointer group focus-visible:outline-none"
                    >
                      <span
                        className={`rounded-full transition-transform ${
                          isStaged
                            ? 'w-3.5 h-3.5 bg-emerald-400 ring-2 ring-white scale-125'
                            : validation.valid
                            ? 'w-2.5 h-2.5 bg-emerald-500/90 ring-1 ring-emerald-950/30 group-hover:scale-125'
                            : 'w-2 h-2 bg-rose-500/80 ring-1 ring-rose-950/30 opacity-75'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* 6. Pawns (J1 Amber, J2 Cobalt) */}
            {([1, 2] as const).map((pid) => {
              const coord = state.pawns[pid];
              const { vr, vc } = toVisualCell(coord.r, coord.c);
              const leftPct = ((vc * 12 + 5) / 106) * 100;
              const topPct = ((vr * 12 + 5) / 106) * 100;
              const isTurn = state.currentTurn === pid && !isGameFinished(state);

              return (
                <div
                  key={`pawn-${pid}`}
                  data-testid={`pawn-${pid}`}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-[7.8%] h-[7.8%] z-25 pointer-events-none transition-all duration-200 ease-out"
                >
                  <div
                    className={`w-full h-full rounded-full flex items-center justify-center shadow-[0_4px_8px_rgba(0,0,0,0.4)] border-2 ${
                      pid === 1
                        ? 'bg-[#D97706] border-[#FEF3C7]'
                        : 'bg-[#2563EB] border-[#DBEAFE]'
                    } ${isTurn ? 'ring-3 ring-white/90 scale-105' : 'opacity-95'}`}
                  >
                    <span className="text-[9px] sm:text-[11px] font-bold text-white leading-none">
                      {pid === 1 ? 'J1' : state.mode === 'ai' ? 'IA' : state.mode === 'coach' ? 'EN' : 'J2'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Goal Label */}
        <div className="flex items-center justify-between text-[11px] font-medium px-1 text-[#9CA3AF]">
          <span className={isFlipped ? 'text-amber-400' : 'text-blue-400'}>
            {isFlipped
              ? `Objectif ${state.playerNames[1]} (Ligne 9)`
              : `Objectif ${state.playerNames[2]} (Ligne 1)`}
          </span>
          <span className="font-mono-num text-[#6B7280]">
            Coup {state.moveCount}
          </span>
        </div>
      </div>
    </div>
  );
};
