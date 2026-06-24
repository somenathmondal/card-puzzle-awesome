/**
 * Dynamic image slicing — partitions a source image of arbitrary dimensions
 * into an R×C grid of sub-rectangles, preserving accurate sub-coordinate
 * resolution (PDF §2.A).
 *
 * The math here is pure: it takes image dimensions + a grid spec and returns
 * source rects. It never touches a canvas. The render layer feeds these rects
 * straight into drawImage(); a Unity port feeds the identical numbers into
 * Sprite.Create(texture, new Rect(sx, sy, sw, sh), pivot).
 *
 * Remainder handling: when imageW/imageH don't divide evenly by cols/rows, the
 * leftover pixels are distributed so that (a) no row/column is dropped and
 * (b) the tiles tile the image with NO gaps and NO overlap. We do this by
 * computing integer boundary offsets and taking adjacent differences, rather
 * than rounding each tile's size independently (which leaks sub-pixel gaps).
 */

import type { GridSpec, SliceRect } from "./types";
import { toIndex } from "./grid";

/** Integer pixel boundaries along an axis: length `n+1`, from 0 to total. */
export const axisBoundaries = (total: number, n: number): number[] => {
  const bounds: number[] = [];
  for (let i = 0; i <= n; i++) {
    // Round the ideal fractional boundary; adjacent diffs absorb the remainder.
    bounds.push(Math.round((total * i) / n));
  }
  return bounds;
};

/**
 * Compute one SliceRect per tile, indexed by solved position
 * (tileId === row * cols + col). The rects exactly tile the image.
 */
export const computeSlices = (
  imageW: number,
  imageH: number,
  spec: GridSpec
): SliceRect[] => {
  if (imageW <= 0 || imageH <= 0) {
    throw new Error(`computeSlices: image dimensions must be positive (${imageW}x${imageH})`);
  }
  if (spec.rows <= 0 || spec.cols <= 0) {
    throw new Error(`computeSlices: grid must be positive (${spec.rows}x${spec.cols})`);
  }

  const xs = axisBoundaries(imageW, spec.cols);
  const ys = axisBoundaries(imageH, spec.rows);

  const slices: SliceRect[] = new Array(spec.rows * spec.cols);
  for (let row = 0; row < spec.rows; row++) {
    for (let col = 0; col < spec.cols; col++) {
      const sx = xs[col];
      const sy = ys[row];
      const sw = xs[col + 1] - sx;
      const sh = ys[row + 1] - sy;
      const tileId = toIndex(row, col, spec);
      slices[tileId] = { tileId, solRow: row, solCol: col, sx, sy, sw, sh };
    }
  }
  return slices;
};
