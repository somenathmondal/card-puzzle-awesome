import { describe, it, expect } from "vitest";
import { mulberry32, shuffle } from "../../src/core/rng";

describe("rng", () => {
  it("is deterministic for a given seed", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
  });

  it("produces different streams for different seeds", () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    expect(a()).not.toBe(b());
  });

  it("emits values in [0,1)", () => {
    const r = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("shuffle is a permutation and does not mutate input", () => {
    const input = [0, 1, 2, 3, 4, 5, 6, 7];
    const frozen = input.slice();
    const out = shuffle(input, mulberry32(99));
    expect(input).toEqual(frozen); // unchanged
    expect(out).toHaveLength(input.length);
    expect([...out].sort((x, y) => x - y)).toEqual(frozen); // same multiset
  });

  it("shuffle is reproducible per seed", () => {
    const input = [0, 1, 2, 3, 4];
    expect(shuffle(input, mulberry32(5))).toEqual(shuffle(input, mulberry32(5)));
  });
});
