/**
 * Grid-Based Swapping (PDF §2.B) — adjacent element index manipulation.
 *
 * Pure permutation transforms on a Board. Every function returns a NEW board;
 * inputs are never mutated, so state history / undo is trivial and the logic
 * stays side-effect free for the Unity port.
 */

import type { Board, GridSpec } from "./types";
import { areAdjacent } from "./grid";
import type { Rng } from "./rng";

/** Exchange the tiles occupying two cells. Returns a new board. */
export const swapCells = (board: Board, a: number, b: number): Board => {
  if (a < 0 || b < 0 || a >= board.length || b >= board.length) {
    throw new Error(`swapCells: index out of range (a=${a}, b=${b}, len=${board.length})`);
  }
  const next = board.slice();
  const tmp = next[a];
  next[a] = next[b];
  next[b] = tmp;
  return next;
};

/**
 * Swap only if the two cells are orthogonally adjacent (the strict
 * grid-swap rule). Returns the original board reference unchanged when the
 * move is illegal, so callers can detect a no-op by identity.
 */
export const swapAdjacent = (board: Board, a: number, b: number, spec: GridSpec): Board => {
  if (!areAdjacent(a, b, spec)) return board;
  return swapCells(board, a, b);
};

/** Count tiles sitting in their correct (solved) cell — a progress metric. */
export const correctlyPlaced = (board: Board): number => {
  let n = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === i) n++;
  }
  return n;
};

/**
 * Minimum number of swaps to solve the board — the level's "par".
 * A permutation sorts in exactly (n − number of cycles) transpositions,
 * so par is exact, not a heuristic. Star thresholds derive from this.
 */
export const minSwapsToSolve = (board: Board): number => {
  const seen: boolean[] = new Array(board.length).fill(false);
  let cycles = 0;
  for (let i = 0; i < board.length; i++) {
    if (seen[i]) continue;
    cycles++;
    for (let j = i; !seen[j]; j = board[j]) seen[j] = true;
  }
  return board.length - cycles;
};

/**
 * Bounded scramble: apply k random transpositions to the board. Since each
 * transposition changes par by at most 1, the result has par ≤ k — this is
 * how easy levels cap their difficulty regardless of grid size.
 * Returns a NEW board; the input is not mutated.
 */
export const scrambleTranspositions = (board: Board, k: number, rng: Rng): Board => {
  const next = board.slice();
  if (next.length < 2) return next;
  for (let i = 0; i < k; i++) {
    const a = Math.floor(rng() * next.length);
    let b = Math.floor(rng() * (next.length - 1));
    if (b >= a) b++; // b is drawn from all cells except a
    const tmp = next[a];
    next[a] = next[b];
    next[b] = tmp;
  }
  return next;
};
