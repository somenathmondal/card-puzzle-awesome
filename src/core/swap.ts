/**
 * Grid-Based Swapping (PDF §2.B) — adjacent element index manipulation.
 *
 * Pure permutation transforms on a Board. Every function returns a NEW board;
 * inputs are never mutated, so state history / undo is trivial and the logic
 * stays side-effect free for the Unity port.
 */

import type { Board, GridSpec } from "./types";
import { areAdjacent } from "./grid";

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
