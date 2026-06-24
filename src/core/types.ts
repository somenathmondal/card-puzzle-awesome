/**
 * Core domain types — pure data, ZERO rendering/DOM dependencies.
 *
 * These map cleanly to Unity C#:
 *   Vec2       -> UnityEngine.Vector2
 *   GridSpec   -> a plain struct { int rows; int cols; }
 *   SliceRect  -> the rect passed to Sprite.Create(texture, new Rect(sx, sy, sw, sh), ...)
 *   Board      -> int[] permutation (cell index -> tile id)
 *
 * Keeping these decoupled from the UI is the project's prime directive
 * (see docs/ARCHITECTURE.md): the math suite ports to C# untouched.
 */

export interface Vec2 {
  x: number;
  y: number;
}

/** An R×C partition of the source image. */
export interface GridSpec {
  rows: number;
  cols: number;
}

/**
 * Sub-rectangle of the source image for a single tile, in source pixels.
 * Mirrors the (sx, sy, sw, sh) arguments of CanvasRenderingContext2D.drawImage
 * and the Rect bounds of Unity's Sprite.Create.
 */
export interface SliceRect {
  /** Tile identity = its solved index (row * cols + col). */
  tileId: number;
  /** Solved row of this tile. */
  solRow: number;
  /** Solved column of this tile. */
  solCol: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * The board is a permutation: board[cellIndex] = tileId currently occupying
 * that cell. A solved board is the identity permutation (board[i] === i).
 */
export type Board = number[];

/** Result of cluster analysis over a board. */
export interface ClusterInfo {
  /** clusterId[cellIndex] = representative cell index of the cluster it belongs to. */
  clusterId: number[];
  /** Number of distinct clusters (1 == fully merged). */
  count: number;
  /** Map of representative cell -> member cell indices. */
  members: Map<number, number[]>;
}
