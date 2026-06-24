/**
 * Input & gesture wrapper (PDF §2.B) — unifies mouse, touch and pen via the
 * Pointer Events API, so the SAME code path drives desktop and mobile. This is
 * the layer that maps to Unity's Input System / Pointer events on port.
 *
 * It is mobile-first: pointer capture keeps a drag alive even if the finger
 * slides off the canvas, and `touch-action: none` (set in CSS) stops the page
 * from scrolling/zooming mid-drag.
 *
 * It emits high-level gestures and stays ignorant of game rules:
 *   - onStart(cell)              finger/mouse went down on a board cell
 *   - onMove(dx, dy)             pointer moved while dragging (offset from start)
 *   - onEnd(fromCell, toCell, wasTap)
 */

import type { BoardLayout } from "../render/layout";
import { cellAtPoint } from "../render/layout";

export interface InputHandlers {
  onStart: (cell: number) => void;
  onMove: (dx: number, dy: number) => void;
  onEnd: (fromCell: number, toCell: number, wasTap: boolean) => void;
}

/** Pixels of movement before a press is treated as a drag rather than a tap. */
const TAP_SLOP = 8;

export class PointerInput {
  private startX = 0;
  private startY = 0;
  private startCell = -1;
  private dragging = false;
  private moved = false;
  private activePointer: number | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private getLayout: () => BoardLayout,
    private handlers: InputHandlers
  ) {
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerCancel);
  }

  destroy(): void {
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerCancel);
  }

  private toCanvasXY(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.activePointer !== null) return; // ignore multi-touch extras
    const { x, y } = this.toCanvasXY(e);
    const cell = cellAtPoint(this.getLayout(), x, y);
    if (cell < 0) return;

    this.activePointer = e.pointerId;
    this.startX = x;
    this.startY = y;
    this.startCell = cell;
    this.dragging = true;
    this.moved = false;
    this.canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
    this.handlers.onStart(cell);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging || e.pointerId !== this.activePointer) return;
    const { x, y } = this.toCanvasXY(e);
    const dx = x - this.startX;
    const dy = y - this.startY;
    if (!this.moved && Math.hypot(dx, dy) > TAP_SLOP) this.moved = true;
    e.preventDefault();
    this.handlers.onMove(dx, dy);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.activePointer) return;
    const { x, y } = this.toCanvasXY(e);
    const toCell = cellAtPoint(this.getLayout(), x, y);
    const wasTap = !this.moved;
    const from = this.startCell;
    this.reset(e);
    // A tap reports toCell === from so the game applies select-then-swap logic.
    this.handlers.onEnd(from, wasTap ? from : toCell, wasTap);
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (e.pointerId !== this.activePointer) return;
    const from = this.startCell;
    this.reset(e);
    this.handlers.onEnd(from, from, true); // treat as a harmless tap/no-op
  };

  private reset(e: PointerEvent): void {
    if (this.canvas.hasPointerCapture(e.pointerId)) {
      this.canvas.releasePointerCapture(e.pointerId);
    }
    this.dragging = false;
    this.activePointer = null;
  }
}
