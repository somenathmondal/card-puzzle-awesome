import { describe, it, expect } from "vitest";
import {
  swapCells,
  swapAdjacent,
  correctlyPlaced,
  minSwapsToSolve,
  scrambleTranspositions,
} from "../../src/core/swap";
import { mulberry32 } from "../../src/core/rng";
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

describe("minSwapsToSolve (par)", () => {
  it("is 0 for a solved board", () => {
    expect(minSwapsToSolve([0, 1, 2, 3])).toBe(0);
    expect(minSwapsToSolve([0])).toBe(0);
    expect(minSwapsToSolve([])).toBe(0);
  });

  it("is 1 for a single transposition", () => {
    expect(minSwapsToSolve([1, 0, 2, 3])).toBe(1);
  });

  it("is (cycle length - 1) for a single cycle", () => {
    // 3-cycle: 0 -> 1 -> 2 -> 0
    expect(minSwapsToSolve([1, 2, 0])).toBe(2);
    // 4-cycle
    expect(minSwapsToSolve([1, 2, 3, 0])).toBe(3);
  });

  it("sums across independent cycles", () => {
    // Two 2-cycles: (0 3)(1 2)
    expect(minSwapsToSolve([3, 2, 1, 0])).toBe(2);
  });

  it("actually solves in exactly par swaps (cycle-following greedy)", () => {
    let board = [4, 2, 0, 5, 1, 3];
    const par = minSwapsToSolve(board);
    let moves = 0;
    for (let i = 0; i < board.length; i++) {
      while (board[i] !== i) {
        board = swapCells(board, i, board[i]);
        moves++;
      }
    }
    expect(moves).toBe(par);
  });
});

describe("scrambleTranspositions (bounded scramble)", () => {
  it("does not mutate the input and is deterministic per seed", () => {
    const identity = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const a = scrambleTranspositions(identity, 5, mulberry32(42));
    const b = scrambleTranspositions(identity, 5, mulberry32(42));
    expect(identity).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(a).toEqual(b);
  });

  it("caps par at k for any seed", () => {
    const identity = Array.from({ length: 24 }, (_, i) => i);
    for (let seed = 0; seed < 50; seed++) {
      const k = 1 + (seed % 8);
      const board = scrambleTranspositions(identity, k, mulberry32(seed));
      expect(minSwapsToSolve(board)).toBeLessThanOrEqual(k);
      expect([...board].sort((x, y) => x - y)).toEqual(identity); // still a permutation
    }
  });

  it("never swaps a cell with itself, so k=1 always changes the board", () => {
    const identity = [0, 1, 2, 3];
    for (let seed = 0; seed < 32; seed++) {
      const board = scrambleTranspositions(identity, 1, mulberry32(seed));
      expect(minSwapsToSolve(board)).toBe(1);
    }
  });
});
