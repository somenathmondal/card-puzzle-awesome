/**
 * Entry point — DOM wiring only. Reads the controls, owns a Game instance,
 * and forwards resize + HUD updates. No game logic lives here.
 */

import "./styles.css";
import { Game } from "./app/game";
import type { GridSpec } from "./core/types";

const canvas = document.getElementById("board") as HTMLCanvasElement;
const stage = canvas.parentElement as HTMLElement;
const gridSelect = document.getElementById("grid-select") as HTMLSelectElement;
const shuffleBtn = document.getElementById("shuffle-btn") as HTMLButtonElement;
const movesEl = document.getElementById("moves") as HTMLElement;
const clustersEl = document.getElementById("clusters") as HTMLElement;
const winBanner = document.getElementById("win-banner") as HTMLElement;

const parseSpec = (value: string): GridSpec => {
  const [cols, rows] = value.split("x").map(Number);
  return { rows, cols };
};

// App-layer randomness (seed) is fine here — only the pure core forbids it.
const newSeed = (): number => Math.floor(Math.random() * 0xffffffff);

const game = new Game(canvas, parseSpec(gridSelect.value), newSeed(), {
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
  game.newGame(parseSpec(gridSelect.value), newSeed());
});

gridSelect.addEventListener("change", () => {
  game.newGame(parseSpec(gridSelect.value), newSeed());
});
