/**
 * Game controller — wires the pure core to the render + input layers.
 *
 * This is the composition root: it owns the PuzzleState and translates input
 * gestures into core transitions (applySwap), then repaints. Two interaction
 * models, both routed through the same gestures:
 *   - Tap a tile, then tap another -> swap them.
 *   - Drag a tile onto another     -> swap them.
 * Any two cells may be swapped (free-swap puzzle => always solvable).
 */

import {
  createShuffled,
  applySwap,
  analyze,
  solved,
  type PuzzleState,
} from "../core/puzzle";
import type { GridSpec } from "../core/types";
import { CanvasRenderer, type RenderView } from "../render/canvasRenderer";
import { computeLayout, type BoardLayout } from "../render/layout";
import { createSampleImage } from "../render/sampleImage";
import { PointerInput } from "../input/pointerInput";

export interface HudCallbacks {
  onStats: (moves: number, clusters: number) => void;
  onSolved: (solved: boolean) => void;
}

const SOURCE_IMAGE_SIZE = 1024;

export class Game {
  private state: PuzzleState;
  private renderer: CanvasRenderer;
  private input: PointerInput;
  private layout: BoardLayout;
  private clusterId: number[] = [];
  private selected = -1;
  private drag: { cell: number; dx: number; dy: number } | null = null;
  private image: HTMLCanvasElement;

  constructor(
    canvas: HTMLCanvasElement,
    private spec: GridSpec,
    seed: number,
    private hud: HudCallbacks
  ) {
    this.image = createSampleImage(SOURCE_IMAGE_SIZE, spec);
    this.state = createShuffled(spec, SOURCE_IMAGE_SIZE, SOURCE_IMAGE_SIZE, seed);
    this.renderer = new CanvasRenderer(canvas, this.image);
    this.layout = computeLayout(1, 1, spec);
    this.input = new PointerInput(canvas, () => this.layout, {
      onStart: (cell) => this.onStart(cell),
      onMove: (dx, dy) => this.onMove(dx, dy),
      onEnd: (from, to, wasTap) => this.onEnd(from, to, wasTap),
    });
    this.refreshClusters();
  }

  /** Re-fit the board to the current canvas CSS box and repaint. */
  resize(cssW: number, cssH: number): void {
    this.renderer.resize(cssW, cssH);
    this.layout = computeLayout(cssW, cssH, this.spec);
    this.render();
  }

  /** Start a fresh shuffle (optionally with a new grid). */
  newGame(spec: GridSpec, seed: number): void {
    this.spec = spec;
    this.image = createSampleImage(SOURCE_IMAGE_SIZE, spec);
    this.renderer.setImage(this.image);
    this.state = createShuffled(spec, SOURCE_IMAGE_SIZE, SOURCE_IMAGE_SIZE, seed);
    this.layout = computeLayout(this.renderer.cssW, this.renderer.cssH, spec);
    this.selected = -1;
    this.drag = null;
    this.refreshClusters();
  }

  destroy(): void {
    this.input.destroy();
  }

  // --- gesture handlers -----------------------------------------------------

  private onStart(cell: number): void {
    this.drag = { cell, dx: 0, dy: 0 };
    this.render();
  }

  private onMove(dx: number, dy: number): void {
    if (!this.drag) return;
    this.drag.dx = dx;
    this.drag.dy = dy;
    this.render();
  }

  private onEnd(from: number, to: number, wasTap: boolean): void {
    this.drag = null;

    if (wasTap) {
      if (this.selected === -1) {
        this.selected = from;
      } else if (this.selected === from) {
        this.selected = -1; // tap same tile to deselect
      } else {
        this.swap(this.selected, from);
        this.selected = -1;
      }
    } else if (to >= 0 && to !== from) {
      this.swap(from, to);
      this.selected = -1;
    } else {
      this.selected = -1;
    }
    this.render();
  }

  // --- core transitions -----------------------------------------------------

  private swap(a: number, b: number): void {
    this.state = applySwap(this.state, a, b);
    this.refreshClusters();
  }

  private refreshClusters(): void {
    const info = analyze(this.state);
    this.clusterId = info.clusterId;
    this.hud.onStats(this.state.moves, info.count);
    this.hud.onSolved(solved(this.state));
    this.render();
  }

  private render(): void {
    const view: RenderView = {
      layout: this.layout,
      clusterId: this.clusterId,
      selected: this.selected,
      drag: this.drag,
    };
    this.renderer.render(this.state, view);
  }
}
