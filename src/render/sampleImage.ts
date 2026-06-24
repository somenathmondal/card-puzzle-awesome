/**
 * Generates a vivid sample image on an offscreen canvas, so the prototype runs
 * with ZERO binary asset dependencies (PDF: "zero-configuration, direct").
 * drawImage() accepts a canvas as a source, so this stands in for a real photo;
 * swap in an <img> later without touching the slicing/render math.
 *
 * The art is a diagonal hue gradient with a faint coordinate grid + per-cell
 * numbers, which makes slicing and correct placement easy to eyeball.
 */

import type { GridSpec } from "../core/types";

export const createSampleImage = (
  size: number,
  spec: GridSpec
): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Diagonal hue gradient background.
  for (let y = 0; y < size; y++) {
    const hue = Math.round((y / size) * 300);
    ctx.fillStyle = `hsl(${hue}, 70%, 55%)`;
    ctx.fillRect(0, y, size, 1);
  }

  // Radial sheen for a bit of depth.
  const grad = ctx.createRadialGradient(
    size * 0.35,
    size * 0.3,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.8
  );
  grad.addColorStop(0, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Per-cell guide numbers + grid lines so placement is legible.
  const cw = size / spec.cols;
  const ch = size / spec.rows;
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 2;
  ctx.font = `${Math.floor(Math.min(cw, ch) * 0.32)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let r = 0; r < spec.rows; r++) {
    for (let c = 0; c < spec.cols; c++) {
      const x = c * cw;
      const y = r * ch;
      ctx.strokeRect(x, y, cw, ch);
      const label = String(r * spec.cols + c + 1);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillText(label, x + cw / 2 + 1, y + ch / 2 + 1);
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.fillText(label, x + cw / 2, y + ch / 2);
    }
  }

  return canvas;
};
