/**
 * Deterministic, seedable RNG — so puzzles are reproducible and tests are
 * stable. Core logic NEVER calls Math.random(); shuffling goes through here.
 *
 * mulberry32: tiny, fast, good-enough distribution for shuffling. Ports to C#
 * as a uint state with the same arithmetic (wrapped via `>>> 0`).
 */

export type Rng = () => number;

export const mulberry32 = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Fisher–Yates shuffle. Returns a NEW array; input is not mutated. */
export const shuffle = <T>(arr: readonly T[], rng: Rng): T[] => {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
};
