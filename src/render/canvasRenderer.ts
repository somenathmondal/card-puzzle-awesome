/**
 * Canvas rendering layer — the ONLY module that touches a 2D context.
 *
 * It consumes the pure core (PuzzleState + slices + cluster info) and paints
 * it. Slicing uses ctx.drawImage(src, sx,sy,sw,sh, dx,dy,dw,dh) — the source
 * rects come straight from core/slicing, the dest rects from render/layout.
 * The same sx/sy/sw/sh map to Unity's Sprite.Create on port.
 *
 * Handles devicePixelRatio so tiles stay crisp on high-DPI phones.
 */

import type { PuzzleState } from "../core/puzzle";
import type { BoardLayout } from "./layout";
import { cellRect } from "./layout";

type ImageSource = HTMLImageElement | HTMLCanvasElement;

export interface RenderView {
  layout: BoardLayout;
  /** clusterId[cell] -> representative; used to outline locked cluster blocks. */
  clusterId: number[];
  /** Currently selected cell (tap-to-swap), or -1. */
  selected: number;
  /** Active drag, or null. */
  drag: { cell: number; dx: number; dy: number } | null;
}

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  cssW = 0;
  cssH = 0;

  constructor(private canvas: HTMLCanvasElement, private image: ImageSource) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("CanvasRenderer: 2D context unavailable");
    this.ctx = ctx;
  }

  setImage(image: ImageSource): void {
    this.image = image;
  }

  /** Resize backing store to the CSS box × devicePixelRatio. */
  resize(cssW: number, cssH: number): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.cssW = cssW;
    this.cssH = cssH;
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  render(state: PuzzleState, view: RenderView): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cssW, this.cssH);

    // Tiles move as islands: the dragged cell's whole cluster lifts together.
    const dragId = view.drag ? view.clusterId[view.drag.cell] : -1;

    // 1) All tiles except the dragged island (drawn last, on top).
    for (let cell = 0; cell < state.board.length; cell++) {
      if (view.drag && view.clusterId[cell] === dragId) continue;
      this.drawTile(state, view.layout, cell, 0, 0);
    }

    // 2) Outline locked clusters (size > 1) so the player sees blocks forming.
    this.drawClusterOutlines(state, view, dragId);

    // 3) Selection highlight — the whole island that would move.
    if (view.selected >= 0) {
      const selId = view.clusterId[view.selected];
      ctx.save();
      ctx.strokeStyle = "#ffd24a";
      ctx.lineWidth = 3;
      for (let cell = 0; cell < state.board.length; cell++) {
        if (view.clusterId[cell] !== selId) continue;
        const r = cellRect(view.layout, cell);
        ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
      }
      ctx.restore();
    }

    // 4) Dragged island, lifted with a shadow.
    if (view.drag) {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      for (let cell = 0; cell < state.board.length; cell++) {
        if (view.clusterId[cell] !== dragId) continue;
        this.drawTile(state, view.layout, cell, view.drag.dx, view.drag.dy);
      }
      ctx.restore();
    }
  }

  private drawTile(
    state: PuzzleState,
    layout: BoardLayout,
    cell: number,
    offsetX: number,
    offsetY: number
  ): void {
    const tileId = state.board[cell];
    const s = state.slices[tileId];
    const d = cellRect(layout, cell);
    this.ctx.drawImage(
      this.image,
      s.sx,
      s.sy,
      s.sw,
      s.sh,
      d.x + offsetX,
      d.y + offsetY,
      d.w,
      d.h
    );
    // Subtle seam so individual tiles read as cards.
    this.ctx.save();
    this.ctx.strokeStyle = "rgba(15,18,38,0.55)";
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(d.x + offsetX + 0.5, d.y + offsetY + 0.5, d.w - 1, d.h - 1);
    this.ctx.restore();
  }

  private drawClusterOutlines(state: PuzzleState, view: RenderView, skipId: number): void {
    const ctx = this.ctx;
    // Tally cluster sizes to skip singletons.
    const sizes = new Map<number, number>();
    for (const id of view.clusterId) sizes.set(id, (sizes.get(id) ?? 0) + 1);

    ctx.save();
    ctx.strokeStyle = "#5ef0c0";
    ctx.lineWidth = 3;
    for (let cell = 0; cell < state.board.length; cell++) {
      const id = view.clusterId[cell];
      if (id === skipId) continue; // dragged island is lifted, not outlined here
      if ((sizes.get(id) ?? 0) < 2) continue;
      const r = cellRect(view.layout, cell);
      const col = cell % view.layout.spec.cols;
      const row = Math.floor(cell / view.layout.spec.cols);
      // Draw only the cluster's outer boundary: an edge is drawn when the
      // orthogonal neighbour is NOT in the same cluster.
      const sameCluster = (rr: number, cc: number): boolean => {
        if (rr < 0 || rr >= view.layout.spec.rows || cc < 0 || cc >= view.layout.spec.cols)
          return false;
        return view.clusterId[rr * view.layout.spec.cols + cc] === id;
      };
      ctx.beginPath();
      if (!sameCluster(row - 1, col)) {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x + r.w, r.y);
      }
      if (!sameCluster(row + 1, col)) {
        ctx.moveTo(r.x, r.y + r.h);
        ctx.lineTo(r.x + r.w, r.y + r.h);
      }
      if (!sameCluster(row, col - 1)) {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x, r.y + r.h);
      }
      if (!sameCluster(row, col + 1)) {
        ctx.moveTo(r.x + r.w, r.y);
        ctx.lineTo(r.x + r.w, r.y + r.h);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}
