/**
 * Cluster-Snapping Logic (PDF §2.C) — the mathematical heart of Cardscape,
 * and per the brief the FIRST thing to build, fully decoupled from rendering.
 *
 * Definition: two board cells form a "correct cluster edge" when
 *   1. they are orthogonally adjacent ON THE BOARD, and
 *   2. the tiles they hold are neighbours IN THE SOLUTION, in the SAME
 *      relative orientation as their board adjacency.
 *
 * Example (board cell A immediately left of board cell B):
 *   correct edge  ⟺  tileB sits exactly one column right of tileA in the
 *   solved image (same solved row, solCol_B === solCol_A + 1).
 *
 * Correct edges are unioned (union-find / disjoint-set) into clusters. A
 * cluster is a block of tiles that are mutually correctly arranged and — in
 * the UI — lock together and drag as one unit. The whole puzzle is solved when
 * the board is the identity permutation (equivalently: a single cluster spans
 * the full board).
 *
 * Everything here is pure integer/vector math → ports verbatim to C#
 * (DisjointSet → int[] parent array; this same union-find is idiomatic Unity).
 */

import type { Board, ClusterInfo, GridSpec, Vec2 } from "./types";
import { colOf, rowOf, toIndex } from "./grid";

/** Classic union-find with path compression + union by rank. */
export class DisjointSet {
  private parent: number[];
  private rank: number[];

  constructor(size: number) {
    this.parent = Array.from({ length: size }, (_, i) => i);
    this.rank = new Array(size).fill(0);
  }

  find(x: number): number {
    let root = x;
    while (this.parent[root] !== root) root = this.parent[root];
    // Path compression.
    while (this.parent[x] !== root) {
      const next = this.parent[x];
      this.parent[x] = root;
      x = next;
    }
    return root;
  }

  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return;
    if (this.rank[ra] < this.rank[rb]) {
      this.parent[ra] = rb;
    } else if (this.rank[ra] > this.rank[rb]) {
      this.parent[rb] = ra;
    } else {
      this.parent[rb] = ra;
      this.rank[ra]++;
    }
  }
}

/**
 * Is the edge from board cell `cellA` to its board-right or board-down
 * neighbour `cellB` a *correct* cluster edge?
 *
 * `tileA`/`tileB` are the tile ids occupying those cells. Because a tile's id
 * IS its solved index, we recover its solved (row, col) directly from the spec.
 *
 * @param axis "horizontal" if B is the right neighbour of A,
 *             "vertical" if B is the below neighbour of A.
 */
export const isCorrectEdge = (
  tileA: number,
  tileB: number,
  axis: "horizontal" | "vertical",
  spec: GridSpec
): boolean => {
  const ar = rowOf(tileA, spec);
  const ac = colOf(tileA, spec);
  const br = rowOf(tileB, spec);
  const bc = colOf(tileB, spec);
  if (axis === "horizontal") {
    return ar === br && bc === ac + 1;
  }
  return ac === bc && br === ar + 1;
};

/**
 * Analyse the board into clusters of correctly-arranged adjacent tiles.
 * Scans each cell's right and down board-neighbours (covers every orthogonal
 * pair exactly once) and unions those joined by a correct edge.
 */
export const computeClusters = (board: Board, spec: GridSpec): ClusterInfo => {
  const ds = new DisjointSet(board.length);

  for (let row = 0; row < spec.rows; row++) {
    for (let col = 0; col < spec.cols; col++) {
      const cell = toIndex(row, col, spec);
      const tile = board[cell];

      if (col + 1 < spec.cols) {
        const right = toIndex(row, col + 1, spec);
        if (isCorrectEdge(tile, board[right], "horizontal", spec)) {
          ds.union(cell, right);
        }
      }
      if (row + 1 < spec.rows) {
        const down = toIndex(row + 1, col, spec);
        if (isCorrectEdge(tile, board[down], "vertical", spec)) {
          ds.union(cell, down);
        }
      }
    }
  }

  const clusterId = new Array<number>(board.length);
  const members = new Map<number, number[]>();
  for (let cell = 0; cell < board.length; cell++) {
    const root = ds.find(cell);
    clusterId[cell] = root;
    const bucket = members.get(root);
    if (bucket) bucket.push(cell);
    else members.set(root, [cell]);
  }

  return { clusterId, count: members.size, members };
};

/** The board is solved when every tile sits in its solved cell. */
export const isSolved = (board: Board): boolean => {
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== i) return false;
  }
  return true;
};

/**
 * Proximity verification for FREE-DRAG snapping (render-layer convenience):
 * true when two points are within `threshold` pixels. The grid-slot model
 * above uses exact adjacency, but a free-floating jigsaw variant needs this
 * Euclidean check — kept here so all snapping math lives in one place.
 */
export const withinSnapThreshold = (a: Vec2, b: Vec2, threshold: number): boolean => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy <= threshold * threshold;
};
