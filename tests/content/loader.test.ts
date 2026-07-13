import { describe, it, expect } from "vitest";
import { parsePackManifest, withSeed } from "../../src/content/loader";
import starterPackJson from "../../src/content/packs/starter.json";

describe("parsePackManifest", () => {
  it("accepts the bundled starter pack", () => {
    const pack = parsePackManifest(starterPackJson);
    expect(pack.id).toBe("starter");
    expect(pack.levels).toHaveLength(10);
  });

  it("starter pack has a full-shuffle level for every grid-picker option", () => {
    const pack = parsePackManifest(starterPackJson);
    // Mirrors the <select> options in index.html as CxR values.
    for (const value of ["3x3", "4x4", "5x5", "4x6"]) {
      const [cols, rows] = value.split("x").map(Number);
      const match = pack.levels.find(
        (l) => l.grid.rows === rows && l.grid.cols === cols && l.scramble.swaps === undefined
      );
      expect(match, `no full-shuffle starter level for ${value}`).toBeDefined();
    }
  });

  it("starter pack difficulty ramps within each grid (bounded before full)", () => {
    const pack = parsePackManifest(starterPackJson);
    const key = (l: { grid: { rows: number; cols: number } }) => `${l.grid.rows}x${l.grid.cols}`;
    const byGrid = new Map<string, number[]>();
    for (const l of pack.levels) {
      const swaps = l.scramble.swaps ?? Number.POSITIVE_INFINITY; // full shuffle = hardest
      byGrid.set(key(l), [...(byGrid.get(key(l)) ?? []), swaps]);
    }
    for (const [grid, ramp] of byGrid) {
      const sorted = [...ramp].sort((a, b) => a - b);
      expect(ramp, `levels for ${grid} are not ordered easy -> hard`).toEqual(sorted);
    }
  });

  it("rejects a non-object manifest", () => {
    expect(() => parsePackManifest(null)).toThrow(/not an object/);
    expect(() => parsePackManifest([])).toThrow(/not an object/);
  });

  it("rejects missing/empty levels", () => {
    expect(() => parsePackManifest({ id: "x", title: "X", version: 1, levels: [] })).toThrow(
      /levels/
    );
  });

  it("rejects duplicate level ids and reports the position", () => {
    const level = {
      id: "dup",
      ordinal: 1,
      image: "procedural:gradient",
      grid: { rows: 3, cols: 3 },
      scramble: { seed: 1 },
    };
    expect(() =>
      parsePackManifest({
        id: "x",
        title: "X",
        version: 1,
        levels: [level, { ...level, ordinal: 2 }],
      })
    ).toThrow(/levels\[1\].*duplicate id "dup"/);
  });

  it("rejects out-of-range grids and bad scrambles, listing every problem", () => {
    const attempt = () =>
      parsePackManifest({
        id: "x",
        title: "X",
        version: 1,
        levels: [
          {
            id: "bad",
            ordinal: 1,
            image: "procedural:gradient",
            grid: { rows: 0, cols: 99 },
            scramble: { seed: 1.5 },
          },
        ],
      });
    expect(attempt).toThrow(/grid/);
    expect(attempt).toThrow(/scramble\.seed/);
  });

  it("rejects swaps=0 (would loop the shuffle guard and land solved)", () => {
    expect(() =>
      parsePackManifest({
        id: "x",
        title: "X",
        version: 1,
        levels: [
          {
            id: "zero",
            ordinal: 1,
            image: "procedural:gradient",
            grid: { rows: 3, cols: 3 },
            scramble: { seed: 1, swaps: 0 },
          },
        ],
      })
    ).toThrow(/swaps/);
  });
});

describe("withSeed", () => {
  it("returns a new level with only the seed changed", () => {
    const pack = parsePackManifest(starterPackJson);
    const level = pack.levels[0];
    const derived = withSeed(level, 777);
    expect(derived.scramble.seed).toBe(777);
    expect(derived.scramble.swaps).toBe(level.scramble.swaps);
    expect(derived.id).toBe(level.id);
    expect(level.scramble.seed).not.toBe(777); // original untouched
  });
});
