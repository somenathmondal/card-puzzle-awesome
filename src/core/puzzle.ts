/**
 * Puzzle aggregate — composes slicing + swapping + clustering into a single
 * immutable game state. This is the public surface the UI talks to; it remains
 * pure (no DOM, no canvas) so the entire suite ports to a Unity C# model class.
 *
 * State transitions return a NEW PuzzleState; nothing is mutated in place.
 */

import type { Board, ClusterInfo, GridSpec, SliceRect } from "./types";
import { cellCount } from "./grid";
import { computeSlices } from "./slicing";
import { mulberry32, shuffle } from "./rng";
import { swapCells, correctlyPlaced } from "./swap";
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
 */
export const createShuffled = (
  spec: GridSpec,
  imageW: number,
  imageH: number,
  seed: number
): PuzzleState => {
  const rng = mulberry32(seed);
  const identity = identityBoard(spec);
  let board = shuffle(identity, rng);
  // Degenerate guard: a 1-tile grid (or an unlucky shuffle) can land solved.
  let guard = 0;
  while (isSolved(board) && board.length > 1 && guard++ < 16) {
    board = shuffle(identity, rng);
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

/** Cluster analysis of the current board. */
export const analyze = (state: PuzzleState): ClusterInfo =>
  computeClusters(state.board, state.spec);

export const solved = (state: PuzzleState): boolean => isSolved(state.board);

export const placedCount = (state: PuzzleState): number => correctlyPlaced(state.board);
