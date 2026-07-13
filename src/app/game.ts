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
  createSolved,
  createShuffled,
  applyClusterMove,
  analyze,
  solved,
  type PuzzleState,
} from "../core/puzzle";
import { PROCEDURAL_PREFIX, type LevelSpec } from "../content/schema";
import { CanvasRenderer, type RenderView } from "../render/canvasRenderer";
import { computeLayout, type BoardLayout } from "../render/layout";
import { createSampleImage } from "../render/sampleImage";
import { PointerInput } from "../input/pointerInput";

export interface HudCallbacks {
  onStats: (moves: number, clusters: number) => void;
  onSolved: (solved: boolean) => void;
}

const SOURCE_IMAGE_SIZE = 1024;

type LevelImage = HTMLImageElement | HTMLCanvasElement;

/** Decoded-image cache so replaying a level never refetches its photo. */
const imageCache = new Map<string, Promise<HTMLImageElement>>();

const loadImage = (url: string): Promise<HTMLImageElement> => {
  const cached = imageCache.get(url);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(url); // don't cache failures
      reject(new Error(`failed to load image "${url}"`));
    };
    img.src = url;
  });
  imageCache.set(url, pending);
  return pending;
};

/** Resolve a LevelSpec's image reference to a drawable source. */
const imageForLevel = (level: LevelSpec): Promise<LevelImage> => {
  if (level.image.startsWith(PROCEDURAL_PREFIX)) {
    return Promise.resolve(createSampleImage(SOURCE_IMAGE_SIZE, level.grid));
  }
  return loadImage(level.image);
};

const imageSize = (image: LevelImage): { w: number; h: number } =>
  image instanceof HTMLImageElement
    ? { w: image.naturalWidth, h: image.naturalHeight }
    : { w: image.width, h: image.height };

export class Game {
  private state: PuzzleState;
  private renderer: CanvasRenderer;
  private input: PointerInput;
  private layout: BoardLayout;
  private clusterId: number[] = [];
  private selected = -1;
  private drag: { cell: number; dx: number; dy: number } | null = null;
  private loadSeq = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private level: LevelSpec,
    private hud: HudCallbacks
  ) {
    // Images decode asynchronously; start on an empty solved board and let
    // loadLevel swap in the real state once the level's image is ready.
    this.state = createSolved(level.grid, 1, 1);
    this.renderer = new CanvasRenderer(canvas, document.createElement("canvas"));
    this.layout = computeLayout(1, 1, level.grid);
    this.input = new PointerInput(canvas, () => this.layout, {
      onStart: (cell) => this.onStart(cell),
      onMove: (dx, dy) => this.onMove(dx, dy),
      onEnd: (from, to, wasTap) => this.onEnd(from, to, wasTap),
    });
    void this.loadLevel(level);
  }

  /** Re-fit the board to the current canvas CSS box and repaint. */
  resize(cssW: number, cssH: number): void {
    this.renderer.resize(cssW, cssH);
    this.layout = computeLayout(cssW, cssH, this.level.grid);
    this.render();
  }

  /**
   * Load a level — everything about a round comes from its LevelSpec.
   * Async because pack images decode off the network/disk; a sequence token
   * drops stale loads if the player switches levels mid-flight.
   */
  async loadLevel(level: LevelSpec): Promise<void> {
    const seq = ++this.loadSeq;
    let image: LevelImage;
    try {
      image = await imageForLevel(level);
    } catch (err) {
      console.error(err); // no error UI yet; the previous round stays playable
      return;
    }
    if (seq !== this.loadSeq) return; // superseded by a newer loadLevel call
    this.level = level;
    this.renderer.setImage(image);
    const { w, h } = imageSize(image);
    this.state = createShuffled(level.grid, w, h, level.scramble.seed, level.scramble.swaps);
    this.layout = computeLayout(this.renderer.cssW, this.renderer.cssH, level.grid);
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
        this.move(this.selected, from);
        this.selected = -1;
      }
    } else if (to >= 0 && to !== from) {
      this.move(from, to);
      this.selected = -1;
    } else {
      this.selected = -1;
    }
    this.render();
  }

  // --- core transitions -----------------------------------------------------

  /** Island move: anchor's whole cluster travels; illegal moves snap back. */
  private move(anchor: number, target: number): void {
    const next = applyClusterMove(this.state, anchor, target);
    if (next === this.state) return; // illegal — render() after us snaps back
    this.state = next;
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
