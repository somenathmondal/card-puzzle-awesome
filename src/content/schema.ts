/**
 * Content schema — levels and theme packs as DATA, not code.
 *
 * A LevelSpec is everything needed to reconstruct a puzzle deterministically:
 * image + grid + scramble seed. Packs are versioned so remote (CDN) packs can
 * update without an app release. This module is pure (no DOM, no I/O); it may
 * import from core/ but never from render/, input/, or app/.
 *
 * See docs/PRODUCTION-BRIEF.md for the full content model.
 */

import type { GridSpec } from "../core/types";

/** Visibility of the solved reference image during play. */
export type PreviewMode = "always" | "peek" | "none";

export type PuzzleMode = "swap" | "free-float";

export interface ScrambleSpec {
  /** RNG seed — same seed replays the identical scramble on every platform. */
  seed: number;
  /**
   * If set, scramble by this many transpositions instead of a full shuffle,
   * capping difficulty at par ≤ swaps (easy-tier levels). Must be ≥ 1.
   */
  swaps?: number;
}

export interface MechanicsSpec {
  preview?: PreviewMode;
  moveLimit?: number;
  timeLimit?: number;
  mode?: PuzzleMode;
}

/** Move-count thresholds; finishing at all earns the first star. */
export interface StarThresholds {
  three: number;
  two: number;
}

export interface LevelSpec {
  id: string;
  /** Position within its pack (1-based, unique). */
  ordinal: number;
  /**
   * Image reference: a path within the pack, or a "procedural:*" scheme
   * resolved by the app layer (the prototype's generated sample art).
   */
  image: string;
  grid: GridSpec;
  scramble: ScrambleSpec;
  mechanics?: MechanicsSpec;
  /** Baked by tooling from par (Phase 3); derived at load time until then. */
  stars?: StarThresholds;
}

export interface PackTheme {
  palette: string;
  bgm?: string;
}

export interface PackLicense {
  source: string;
  attribution?: string;
}

export interface PackManifest {
  id: string;
  title: string;
  /** Bumped on any content change; drives remote pack cache invalidation. */
  version: number;
  theme?: PackTheme;
  license?: PackLicense;
  levels: LevelSpec[];
}

/** Image scheme for generated (asset-free) art. */
export const PROCEDURAL_PREFIX = "procedural:";
