/** Drawing helpers. Everything on this page is drawn on chart paper. */
import { SIDE, UNITS, type Pattern } from "../engine/dream.js";

export const PENS = {
  awake: "#C9B955",
  light: "#3FA88A",
  deep: "#3E9BD4",
  rem: "#C96BD6",
} as const;

export const INK = "#E6EEF5";
export const DIM = "#8498A8";
export const PAPER = "#0B1520";
export const PANEL = "#122230";

/** Set a canvas up for the device's pixel density and return its context. */
export function fit(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number): CanvasRenderingContext2D {
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** The graph paper everything is drawn on. */
export function grid(ctx: CanvasRenderingContext2D, w: number, h: number, step = 12): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(128,170,200,0.07)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += step) {
    ctx.moveTo(Math.round(x) + 0.5, 0);
    ctx.lineTo(Math.round(x) + 0.5, h);
  }
  for (let y = 0; y <= h; y += step) {
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(w, Math.round(y) + 0.5);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(128,170,200,0.13)";
  ctx.beginPath();
  for (let x = 0; x <= w; x += step * 5) {
    ctx.moveTo(Math.round(x) + 0.5, 0);
    ctx.lineTo(Math.round(x) + 0.5, h);
  }
  for (let y = 0; y <= h; y += step * 5) {
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(w, Math.round(y) + 0.5);
  }
  ctx.stroke();
}

/**
 * Draw one of the network's pictures.
 *
 * `against` lets a guess be scored as it is drawn: cells the network got
 * right are inked, cells it invented are drawn faintly, so a bad guess looks
 * like static and a good one looks like the original.
 */
export function pattern(
  ctx: CanvasRenderingContext2D,
  p: Pattern,
  x: number,
  y: number,
  size: number,
  colour: string,
  against?: Pattern,
  hiddenFrom = -1,
): void {
  const cell = size / SIDE;
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < UNITS; i++) {
    const on = p[i]! > 0;
    const col = i % SIDE;
    const row = (i / SIDE) | 0;
    const inHidden = hiddenFrom >= 0 && col >= hiddenFrom;
    if (!on) {
      if (against && against[i]! > 0 && inHidden) {
        // Something the network should have drawn and missed.
        ctx.fillStyle = "rgba(201,107,214,0.16)";
        ctx.fillRect(col * cell, row * cell, cell + 0.4, cell + 0.4);
      }
      continue;
    }
    const wrong = against ? against[i]! < 0 : false;
    ctx.fillStyle = wrong ? "rgba(201,107,214,0.42)" : colour;
    ctx.fillRect(col * cell, row * cell, cell + 0.4, cell + 0.4);
  }
  ctx.restore();
}

/** Small instrument label. */
export function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, colour = DIM, size = 11): void {
  ctx.fillStyle = colour;
  ctx.font = `500 ${size}px ui-monospace, "SFMono-Regular", Menlo, monospace`;
  ctx.fillText(text, x, y);
}

/** A rounded bar, the one mark shape this page uses for quantities. */
export function bar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colour: string,
  radius = 3,
): void {
  const r = Math.min(radius, h / 2, w / 2);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
}
