import { describe, it, expect } from "vitest";
import { axisBoundaries, computeSlices } from "../../src/core/slicing";
import type { GridSpec } from "../../src/core/types";

describe("slicing", () => {
  it("axisBoundaries spans 0..total with n+1 points", () => {
    const b = axisBoundaries(100, 4);
    expect(b).toEqual([0, 25, 50, 75, 100]);
  });

  it("evenly tiles a perfectly divisible image", () => {
    const spec: GridSpec = { rows: 2, cols: 2 };
    const slices = computeSlices(100, 100, spec);
    expect(slices).toHaveLength(4);
    expect(slices[0]).toMatchObject({ tileId: 0, solRow: 0, solCol: 0, sx: 0, sy: 0, sw: 50, sh: 50 });
    expect(slices[3]).toMatchObject({ tileId: 3, solRow: 1, solCol: 1, sx: 50, sy: 50, sw: 50, sh: 50 });
  });

  it("tiles with NO gaps and NO overlap even with remainder pixels", () => {
    // 101 is not divisible by 3 — the remainder must be absorbed, not dropped.
    const spec: GridSpec = { rows: 3, cols: 3 };
    const slices = computeSlices(101, 101, spec);

    // Reconstruct row coverage: every column boundary must be contiguous.
    for (let row = 0; row < spec.rows; row++) {
      let expectedX = 0;
      for (let col = 0; col < spec.cols; col++) {
        const s = slices[row * spec.cols + col];
        expect(s.sx).toBe(expectedX);
        expect(s.sw).toBeGreaterThan(0);
        expectedX += s.sw;
      }
      expect(expectedX).toBe(101); // columns exactly cover the width
    }

    // Total area must equal the image area (no double counting).
    const area = slices.reduce((sum, s) => sum + s.sw * s.sh, 0);
    expect(area).toBe(101 * 101);
  });

  it("rejects non-positive dimensions and grids", () => {
    expect(() => computeSlices(0, 100, { rows: 2, cols: 2 })).toThrow();
    expect(() => computeSlices(100, 100, { rows: 0, cols: 2 })).toThrow();
  });
});
