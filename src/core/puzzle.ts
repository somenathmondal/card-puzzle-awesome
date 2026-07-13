/**
 * Puzzle aggregate — composes slicing + swapping + clustering into a single
 * immutable game state. This is the public surface the UI talks to; it remains
 * pure (no DOM, no canvas) so the entire suite ports to a Unity C# model class.
 *
 * State transitions return a NEW PuzzleState; nothing is mutated in place.
 */

import type { Board, ClusterInfo, GridSpec, SliceRect } from "./types";
import { cellCount, rowOf, colOf } from "./grid";
import { computeSlices } from "./slicing";
import { mulberry32, shuffle } from "./rng";
import { swapCells, correctlyPlaced, scrambleTranspositions } from "./swap";
import { moveClusterContaining } from "./move";
import { computeClusters, isSolved } from "./cluster";

export interface PuzzleState {
  readonly spec: GridSpec;
  readonly imageW: number;
  readonly imageH: number;
  readonly slices: ReadonlyArray<SliceRect>;
  readonly board: Board;
  readonly moves: number;
  readonly seed: number;
}

const identityBoard = (spec: GridSpec): Board =>
  Array.from({ length: cellCount(spec) }, (_, i) => i);

/** A solved puzzle (identity board) for the given image + grid. */
export const createSolved = (
  spec: GridSpec,
  imageW: number,
  imageH: number
): PuzzleState => ({
  spec,
  imageW,
  imageH,
  slices: computeSlices(imageW, imageH, spec),
  board: identityBoard(spec),
  moves: 0,
  seed: 0,
});

/**
 * A shuffled puzzle. Free-swap puzzles are always solvable (every permutation
 * is reachable), so we only guard against handing back an already-solved board.
 *
 * With `swaps` set, the board is scrambled by that many transpositions instead
 * of a full shuffle, capping difficulty at par ≤ swaps (easy-tier levels).
 */
export const createShuffled = (
  spec: GridSpec,
  imageW: number,
  imageH: number,
  seed: number,
  swaps?: number
): PuzzleState => {
  const rng = mulberry32(seed);
  const identity = identityBoard(spec);
  const scramble = (): Board =>
    swaps === undefined ? shuffle(identity, rng) : scrambleTranspositions(identity, swaps, rng);
  let board = scramble();
  // Degenerate guard: a 1-tile grid (or an unlucky shuffle) can land solved.
  let guard = 0;
  while (isSolved(board) && board.length > 1 && guard++ < 16) {
    board = scramble();
  }
  return {
    spec,
    imageW,
    imageH,
    slices: computeSlices(imageW, imageH, spec),
    board,
    moves: 0,
    seed,
  };
};

/** Apply a swap of two cells, incrementing the move counter. */
export const applySwap = (state: PuzzleState, a: number, b: number): PuzzleState => {
  if (a === b) return state;
  return {
    ...state,
    board: swapCells(state.board, a, b),
    moves: state.moves + 1,
  };
};

/**
 * Move the island containing `anchor` so that anchor lands on `target`
 * (the "solved island" mechanic — see core/move.ts). Returns the SAME state
 * when the move is illegal, so callers can snap back by identity check.
 */
export const applyClusterMove = (
  state: PuzzleState,
  anchor: number,
  target: number
): PuzzleState => {
  if (anchor === target) return state;
  const dRow = rowOf(target, state.spec) - rowOf(anchor, state.spec);
  const dCol = colOf(target, state.spec) - colOf(anchor, state.spec);
  const board = moveClusterContaining(state.board, state.spec, anchor, dRow, dCol);
  if (board === state.board) return state;
  return { ...state, board, moves: state.moves + 1 };
};

/** Cluster analysis of the current board. */
export const analyze = (state: PuzzleState): ClusterInfo =>
  computeClusters(state.board, state.spec);

export const solved = (state: PuzzleState): boolean => isSolved(state.board);

export const placedCount = (state: PuzzleState): number => correctlyPlaced(state.board);
