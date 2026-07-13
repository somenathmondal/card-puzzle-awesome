/**
 * Pack manifest parsing + validation. Manifests arrive as untyped JSON
 * (bundled import today, CDN fetch in Phase 3), so everything is validated
 * before the game trusts it — a bad remote pack must fail loudly at load,
 * not as NaN geometry mid-game.
 *
 * Pure module: no DOM, no I/O. Fetching/caching lives with the app layer.
 */

import type { LevelSpec, PackManifest } from "./schema";

const MAX_GRID_DIM = 12;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isPosInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v > 0;

/**
 * Validate raw JSON into a PackManifest. Throws a single Error listing every
 * problem found, so a broken manifest is diagnosable in one pass.
 */
export const parsePackManifest = (data: unknown): PackManifest => {
  const errors: string[] = [];

  if (!isRecord(data)) {
    throw new Error("invalid pack manifest: not an object");
  }
  if (typeof data.id !== "string" || data.id.length === 0) errors.push("id must be a non-empty string");
  if (typeof data.title !== "string" || data.title.length === 0) errors.push("title must be a non-empty string");
  if (!isPosInt(data.version)) errors.push("version must be a positive integer");
  if (!Array.isArray(data.levels) || data.levels.length === 0) {
    errors.push("levels must be a non-empty array");
  } else {
    const ids = new Set<string>();
    const ordinals = new Set<number>();
    data.levels.forEach((raw, i) => {
      const where = `levels[${i}]`;
      if (!isRecord(raw)) {
        errors.push(`${where}: not an object`);
        return;
      }
      const level = raw as Partial<LevelSpec> & Record<string, unknown>;
      if (typeof level.id !== "string" || level.id.length === 0) {
        errors.push(`${where}: id must be a non-empty string`);
      } else if (ids.has(level.id)) {
        errors.push(`${where}: duplicate id "${level.id}"`);
      } else {
        ids.add(level.id);
      }
      if (!isPosInt(level.ordinal)) {
        errors.push(`${where}: ordinal must be a positive integer`);
      } else if (ordinals.has(level.ordinal)) {
        errors.push(`${where}: duplicate ordinal ${level.ordinal}`);
      } else {
        ordinals.add(level.ordinal);
      }
      if (typeof level.image !== "string" || level.image.length === 0) {
        errors.push(`${where}: image must be a non-empty string`);
      }
      if (
        !isRecord(level.grid) ||
        !isPosInt(level.grid.rows) ||
        !isPosInt(level.grid.cols) ||
        (level.grid.rows as number) > MAX_GRID_DIM ||
        (level.grid.cols as number) > MAX_GRID_DIM
      ) {
        errors.push(`${where}: grid must have integer rows/cols in 1..${MAX_GRID_DIM}`);
      }
      if (
        !isRecord(level.scramble) ||
        typeof level.scramble.seed !== "number" ||
        !Number.isInteger(level.scramble.seed)
      ) {
        errors.push(`${where}: scramble.seed must be an integer`);
      } else if (level.scramble.swaps !== undefined && !isPosInt(level.scramble.swaps)) {
        errors.push(`${where}: scramble.swaps must be a positive integer when present`);
      }
    });
  }

  if (errors.length > 0) {
    throw new Error(`invalid pack manifest: ${errors.join("; ")}`);
  }
  return data as unknown as PackManifest;
};

/**
 * Derive a level from an existing spec with a different seed — used by
 * free-play ("Shuffle") to replay a level's grid + difficulty on a fresh
 * scramble without inventing a new LevelSpec by hand.
 */
export const withSeed = (level: LevelSpec, seed: number): LevelSpec => ({
  ...level,
  scramble: { ...level.scramble, seed },
});
