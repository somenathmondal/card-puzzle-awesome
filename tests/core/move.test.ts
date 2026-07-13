import { describe, it, expect } from "vitest";
import { moveClusterContaining } from "../../src/core/move";
import { swapCells } from "../../src/core/swap";
import { computeClusters, isSolved } from "../../src/core/cluster";
import type { GridSpec } from "../../src/core/types";

const spec3: GridSpec = { rows: 3, cols: 3 };

// 3x3 with exactly one island: tiles 0,1 sit correctly joined at cells 3,4.
// All other tiles are singletons (no accidental correct edges).
const oneIsland = [4, 8, 6, 0, 1, 7, 5, 3, 2];

describe("moveClusterContaining", () => {
  it("sanity: the fixture has exactly one 2-tile island at cells 3,4", () => {
    const info = computeClusters(oneIsland, spec3);
    expect(info.members.get(info.clusterId[3])).toEqual([3, 4]);
    expect(info.count).toBe(8); // 1 island + 7 singletons
  });

  it("a lone tile still swaps with a lone tile (old behaviour preserved)", () => {
    // Anchor cell 0 -> target cell 8, both singletons.
    const out = moveClusterContaining(oneIsland, spec3, 0, 2, 2);
    expect(out).toEqual(swapCells(oneIsland, 0, 8));
    expect(oneIsland).toEqual([4, 8, 6, 0, 1, 7, 5, 3, 2]); // immutable
  });

  it("dragging any member moves the whole island (non-overlapping)", () => {
    // Island {3,4} down one row: displaced singletons at 6,7 translate back up.
    const out = moveClusterContaining(oneIsland, spec3, 4, 1, 0);
    expect(out[6]).toBe(0);
    expect(out[7]).toBe(1);
    expect(out[3]).toBe(5); // displaced tiles rigidly moved into vacated cells
    expect(out[4]).toBe(3);
    // Bottom row is now tiles 0,1,2 -> the island GREW to size 3.
    const info = computeClusters(out, spec3);
    expect(info.members.get(info.clusterId[6])).toEqual([6, 7, 8]);
  });

  it("an overlapping nudge rotates displaced singletons behind the island", () => {
    // Island {3,4} right one column: lands on {4,5}; singleton tile 7 at cell 5
    // backfills the vacated cell 3.
    const out = moveClusterContaining(oneIsland, spec3, 3, 0, 1);
    expect(out[4]).toBe(0);
    expect(out[5]).toBe(1);
    expect(out[3]).toBe(7);
  });

  it("rejects moves that would push the island off the board", () => {
    // Island {3,4} left: member cell 3 is already at column 0.
    expect(moveClusterContaining(oneIsland, spec3, 4, 0, -1)).toBe(oneIsland);
  });

  it("rejects dropping a tile onto part of an island (never tears islands)", () => {
    // Singleton at cell 0 -> cell 4 (a member of the island).
    expect(moveClusterContaining(oneIsland, spec3, 0, 1, 1)).toBe(oneIsland);
  });

  it("two islands may trade places when the landing zone contains one exactly", () => {
    // 2x2: top row holds tiles 2,3 (island), bottom row holds 0,1 (island).
    const spec2: GridSpec = { rows: 2, cols: 2 };
    const board = [2, 3, 0, 1];
    const out = moveClusterContaining(board, spec2, 0, 1, 0);
    expect(out).toEqual([0, 1, 2, 3]); // displaced island moved intact — solved
    expect(isSolved(out)).toBe(true);
  });

  it("rejects a move that would shear a partially-covered island", () => {
    // 3x3: island A = tiles 0,1 at cells 0,1. Island B = tiles 6,7 at cells 4,5.
    const board = [0, 1, 5, 8, 6, 7, 4, 2, 3];
    const info = computeClusters(board, spec3);
    expect(info.members.get(info.clusterId[0])).toEqual([0, 1]);
    expect(info.members.get(info.clusterId[4])).toEqual([4, 5]);
    // Move A down one row: lands on {3,4} — covers only half of island B.
    expect(moveClusterContaining(board, spec3, 0, 1, 0)).toBe(board);
  });

  it("zero delta and invalid anchors are no-ops by identity", () => {
    expect(moveClusterContaining(oneIsland, spec3, 3, 0, 0)).toBe(oneIsland);
    expect(moveClusterContaining(oneIsland, spec3, -1, 1, 0)).toBe(oneIsland);
    expect(moveClusterContaining(oneIsland, spec3, 99, 1, 0)).toBe(oneIsland);
  });
});
