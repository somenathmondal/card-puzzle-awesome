/**
 * Board layout — maps between board cells and on-screen pixels for a square
 * board centred in the canvas. Shared by the renderer (cell -> rect) and the
 * input layer (pixel -> cell) so they can never disagree.
 *
 * This is the only place the two presentation layers share state, and it's
 * still pure given a BoardLayout value.
 */

import type { GridSpec } from "../core/types";
import { toIndex } from "../core/grid";

export interface BoardLayout {
  spec: GridSpec;
  /** Top-left of the playable board area, in CSS pixels. */
  originX: number;
  originY: number;
  /** Size of a single cell, in CSS pixels. */
  cellW: number;
  cellH: number;
}

export interface CellRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Fit an R×C board into a (width × height) canvas with a margin, keeping cells
 * square. Returns the layout describing where the board sits.
 */
export const computeLayout = (
  width: number,
  height: number,
  spec: GridSpec,
  margin = 12
): BoardLayout => {
  const availW = Math.max(1, width - margin * 2);
  const availH = Math.max(1, height - margin * 2);
  // Largest square cell that fits both axes.
  const cell = Math.floor(Math.min(availW / spec.cols, availH / spec.rows));
  const boardW = cell * spec.cols;
  const boardH = cell * spec.rows;
  return {
    spec,
    originX: Math.round((width - boardW) / 2),
    originY: Math.round((height - boardH) / 2),
    cellW: cell,
    cellH: cell,
  };
};

/** Destination rectangle for a board cell index. */
export const cellRect = (layout: BoardLayout, cellIndex: number): CellRect => {
  const row = Math.floor(cellIndex / layout.spec.cols);
  const col = cellIndex % layout.spec.cols;
  return {
    x: layout.originX + col * layout.cellW,
    y: layout.originY + row * layout.cellH,
    w: layout.cellW,
    h: layout.cellH,
  };
};

/**
 * Which cell index contains a CSS-pixel point? Returns -1 if the point is
 * outside the board.
 */
export const cellAtPoint = (layout: BoardLayout, px: number, py: number): number => {
  const col = Math.floor((px - layout.originX) / layout.cellW);
  const row = Math.floor((py - layout.originY) / layout.cellH);
  if (row < 0 || row >= layout.spec.rows || col < 0 || col >= layout.spec.cols) {
    return -1;
  }
  return toIndex(row, col, layout.spec);
};
