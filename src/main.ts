/**
 * Entry point — DOM wiring only. Reads the controls, owns a Game instance,
 * and forwards resize + HUD updates. No game logic lives here.
 *
 * Every round is a LevelSpec from the bundled starter pack. The prototype UI
 * is "free play": the grid picker maps to that grid's full-shuffle level, and
 * Shuffle replays it with a fresh seed. The manifest's baked seeds become
 * meaningful when the level-select screen lands (Phase 2).
 */

import "./styles.css";
import { Game } from "./app/game";
import { parsePackManifest, withSeed } from "./content/loader";
import type { LevelSpec } from "./content/schema";
import starterPackJson from "./content/packs/starter.json";

const canvas = document.getElementById("board") as HTMLCanvasElement;
const stage = canvas.parentElement as HTMLElement;
const gridSelect = document.getElementById("grid-select") as HTMLSelectElement;
const shuffleBtn = document.getElementById("shuffle-btn") as HTMLButtonElement;
const movesEl = document.getElementById("moves") as HTMLElement;
const clustersEl = document.getElementById("clusters") as HTMLElement;
const winBanner = document.getElementById("win-banner") as HTMLElement;

const pack = parsePackManifest(starterPackJson);

/** The full-shuffle starter level for a "CxR" picker value (e.g. "4x6"). */
const levelForGrid = (value: string): LevelSpec => {
  const [cols, rows] = value.split("x").map(Number);
  const matches = pack.levels.filter((l) => l.grid.rows === rows && l.grid.cols === cols);
  const level = matches.find((l) => l.scramble.swaps === undefined) ?? matches[matches.length - 1];
  if (!level) throw new Error(`starter pack has no level for grid ${value}`);
  return level;
};

// App-layer randomness (seed) is fine here — only the pure core forbids it.
const newSeed = (): number => Math.floor(Math.random() * 0xffffffff);

const newRound = (): LevelSpec => withSeed(levelForGrid(gridSelect.value), newSeed());

const game = new Game(canvas, newRound(), {
  onStats: (moves, clusters) => {
    movesEl.textContent = `Moves: ${moves}`;
    clustersEl.textContent = `Clusters: ${clusters}`;
  },
  onSolved: (isSolved) => {
    winBanner.classList.toggle("hidden", !isSolved);
  },
});

const fit = (): void => {
  const rect = stage.getBoundingClientRect();
  game.resize(Math.max(1, rect.width), Math.max(1, rect.height));
};

// Re-fit on layout changes (orientation flips, window resize, etc.).
const ro = new ResizeObserver(fit);
ro.observe(stage);
fit();

shuffleBtn.addEventListener("click", () => {
  void game.loadLevel(newRound());
});

gridSelect.addEventListener("change", () => {
  void game.loadLevel(newRound());
});
