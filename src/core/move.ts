/**
 * Cluster-aware block moves — the "solved island" mechanic. Once tiles lock
 * into a cluster they behave as one rigid piece: dragging any member
 * translates the whole island. Islands are never torn apart by a move; they
 * only grow. A single tile is just an island of one, so this generalises the
 * plain two-cell swap.
 *
 * Displacement rules (what happens to tiles the island lands on):
 *   - Non-overlapping move: displaced tiles translate rigidly by the INVERSE
 *     delta into the vacated cells. A displaced multi-tile island therefore
 *     stays intact — but only if it lies fully inside the landing zone;
 *     otherwise the move is illegal (it would shear that island).
 *   - Overlapping move (a short nudge): the island slides over its own old
 *     cells; only singleton tiles may be displaced, and they backfill the
 *     vacated cells in row-major order (a rotation, like sliding a book along
 *     a shelf).
 *
 * Pure: no DOM, no randomness. Ports to C# as-is (Unity: the island is tiles
 * re-parented under one transform; this function is the drop-commit rule).
 */

import type { Board, GridSpec } from "./types";
import { rowOf, colOf, toIndex, inBounds } from "./grid";
import { computeClusters } from "./cluster";

/**
 * Translate the island containing `anchor` by (dRow, dCol). Returns a NEW
 * board, or the ORIGINAL board reference when the move is illegal (out of
 * bounds, or it would tear another island) — callers detect no-ops by
 * identity, matching the swapAdjacent convention.
 */
export const moveClusterContaining = (
  board: Board,
  spec: GridSpec,
  anchor: number,
  dRow: number,
  dCol: number
): Board => {
  if (anchor < 0 || anchor >= board.length) return board;
  if (dRow === 0 && dCol === 0) return board;

  const info = computeClusters(board, spec);
  const members = info.members.get(info.clusterId[anchor]) ?? [anchor];

  const dest: number[] = [];
  for (const m of members) {
    const r = rowOf(m, spec) + dRow;
    const c = colOf(m, spec) + dCol;
    if (!inBounds(r, c, spec)) return board;
    dest.push(toIndex(r, c, spec));
  }

  const memberSet = new Set(members);
  const destSet = new Set(dest);
  const displaced = dest.filter((d) => !memberSet.has(d));
  const overlaps = members.some((m) => destSet.has(m));

  // Never tear another island: a displaced multi-tile cluster must fit
  // entirely inside the landing zone (rigid inverse translation keeps it
  // whole); during an overlapping nudge only singletons may be displaced.
  for (const d of displaced) {
    const other = info.members.get(info.clusterId[d])!;
    if (other.length > 1) {
      if (overlaps) return board;
      if (!other.every((cell) => destSet.has(cell))) return board;
    }
  }

  const next = board.slice();
  members.forEach((m, i) => {
    next[dest[i]] = board[m];
  });
  if (!overlaps) {
    for (const d of displaced) {
      next[toIndex(rowOf(d, spec) - dRow, colOf(d, spec) - dCol, spec)] = board[d];
    }
  } else {
    const vacated = members.filter((m) => !destSet.has(m)).sort((a, b) => a - b);
    const shoved = [...displaced].sort((a, b) => a - b);
    shoved.forEach((d, i) => {
      next[vacated[i]] = board[d];
    });
  }
  return next;
};
