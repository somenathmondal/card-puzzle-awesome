import { describe, it, expect } from "vitest";
import {
  toIndex,
  rowOf,
  colOf,
  cellCount,
  inBounds,
  neighborIndices,
  areAdjacent,
} from "../../src/core/grid";
import type { GridSpec } from "../../src/core/types";

const spec: GridSpec = { rows: 3, cols: 4 };

describe("grid index math", () => {
  it("round-trips index <-> (row,col)", () => {
    for (let i = 0; i < cellCount(spec); i++) {
      expect(toIndex(rowOf(i, spec), colOf(i, spec), spec)).toBe(i);
    }
  });

  it("computes cell count", () => {
    expect(cellCount(spec)).toBe(12);
  });

  it("bounds check", () => {
    expect(inBounds(0, 0, spec)).toBe(true);
    expect(inBounds(2, 3, spec)).toBe(true);
    expect(inBounds(3, 0, spec)).toBe(false);
    expect(inBounds(0, 4, spec)).toBe(false);
    expect(inBounds(-1, 0, spec)).toBe(false);
  });

  it("returns neighbours in [up,right,down,left] with -1 off-board", () => {
    // top-left corner (0,0): up=-1, right=(0,1)=1, down=(1,0)=4, left=-1
    expect(neighborIndices(0, spec)).toEqual([-1, 1, 4, -1]);
    // center-ish cell (1,1)=5: up=1, right=6, down=9, left=4
    expect(neighborIndices(5, spec)).toEqual([1, 6, 9, 4]);
    // bottom-right (2,3)=11: up=7, right=-1, down=-1, left=10
    expect(neighborIndices(11, spec)).toEqual([7, -1, -1, 10]);
  });

  it("adjacency is orthogonal only", () => {
    expect(areAdjacent(0, 1, spec)).toBe(true); // horizontal
    expect(areAdjacent(0, 4, spec)).toBe(true); // vertical
    expect(areAdjacent(0, 5, spec)).toBe(false); // diagonal
    expect(areAdjacent(0, 0, spec)).toBe(false); // self
    expect(areAdjacent(0, 2, spec)).toBe(false); // two apart
  });
});
