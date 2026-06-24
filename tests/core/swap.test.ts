import { describe, it, expect } from "vitest";
import { swapCells, swapAdjacent, correctlyPlaced } from "../../src/core/swap";
import type { GridSpec } from "../../src/core/types";

const spec: GridSpec = { rows: 2, cols: 2 };

describe("swap", () => {
  it("swapCells exchanges two cells without mutating input", () => {
    const board = [0, 1, 2, 3];
    const out = swapCells(board, 0, 3);
    expect(out).toEqual([3, 1, 2, 0]);
    expect(board).toEqual([0, 1, 2, 3]); // immutable
  });

  it("swapCells throws on out-of-range index", () => {
    expect(() => swapCells([0, 1], 0, 5)).toThrow();
    expect(() => swapCells([0, 1], -1, 0)).toThrow();
  });

  it("swapAdjacent performs legal adjacent swaps", () => {
    const board = [0, 1, 2, 3];
    expect(swapAdjacent(board, 0, 1, spec)).toEqual([1, 0, 2, 3]); // horizontal
    expect(swapAdjacent(board, 0, 2, spec)).toEqual([2, 1, 0, 3]); // vertical
  });

  it("swapAdjacent returns the SAME reference on an illegal (diagonal) move", () => {
    const board = [0, 1, 2, 3];
    const out = swapAdjacent(board, 0, 3, spec); // diagonal => no-op
    expect(out).toBe(board);
  });

  it("correctlyPlaced counts tiles in their solved cell", () => {
    expect(correctlyPlaced([0, 1, 2, 3])).toBe(4);
    expect(correctlyPlaced([1, 0, 2, 3])).toBe(2);
    expect(correctlyPlaced([3, 2, 1, 0])).toBe(0);
  });
});
