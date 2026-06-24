/**
 * Grid index math — pure integer arithmetic on an R×C matrix.
 *
 * A "cell" is a position on the board; an "index" is its flattened form
 * `row * cols + col`. Tiles are identified by their *solved* index, so the
 * same helpers convert both board cells and tile identities.
 */

import type { GridSpec } from "./types";

export const cellCount = (spec: GridSpec): number => spec.rows * spec.cols;

export const toIndex = (row: number, col: number, spec: GridSpec): number =>
  row * spec.cols + col;

export const rowOf = (index: number, spec: GridSpec): number =>
  Math.floor(index / spec.cols);

export const colOf = (index: number, spec: GridSpec): number =>
  index % spec.cols;

export const inBounds = (row: number, col: number, spec: GridSpec): boolean =>
  row >= 0 && row < spec.rows && col >= 0 && col < spec.cols;

/** The four orthogonal directions, as (dRow, dCol). Order: up, right, down, left. */
export const DIRECTIONS: ReadonlyArray<Vec2Like> = [
  { dr: -1, dc: 0 },
  { dr: 0, dc: 1 },
  { dr: 1, dc: 0 },
  { dr: 0, dc: -1 },
];

interface Vec2Like {
  dr: number;
  dc: number;
}

/**
 * Orthogonal neighbour indices of a cell. Off-board directions are -1, so the
 * returned array always has length 4 in [up, right, down, left] order — handy
 * for direction-aware logic (cluster snapping needs the *direction*, not just
 * the neighbour).
 */
export const neighborIndices = (index: number, spec: GridSpec): number[] => {
  const r = rowOf(index, spec);
  const c = colOf(index, spec);
  return DIRECTIONS.map(({ dr, dc }) => {
    const nr = r + dr;
    const nc = c + dc;
    return inBounds(nr, nc, spec) ? toIndex(nr, nc, spec) : -1;
  });
};

/** True if two cell indices are orthogonally adjacent on the board. */
export const areAdjacent = (a: number, b: number, spec: GridSpec): boolean => {
  const ar = rowOf(a, spec);
  const ac = colOf(a, spec);
  const br = rowOf(b, spec);
  const bc = colOf(b, spec);
  return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
};
