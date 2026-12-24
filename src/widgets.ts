/**
 * The shared furniture of the interface: the palette, and the handful of
 * shapes every screen is built from. Menus, the race HUD and the result tables
 * all draw the same plates, chequers and bars, so they live here rather than
 * being copied into each one.
 */
import { drawText, textWidth } from './font';
import { ellipsize, type Ui } from './layout';

export const INK = '#0d1014';
export const BONE = '#f2f0e8';
export const DIM = '#98a0ad';
export const PLATE = '#232936';
export const PLATE_LIT = '#33405a';
export const EDGE = '#4a566e';
export const KERB = '#c8332b';
export const GO = '#5fd06a';

/** Filled rect on whole pixels: every panel and bar is built from these. */
export function rect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** A plate with a hard outline, a lit top edge and a shadowed bottom edge. */
export function plate(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { fill?: string; edge?: string; lit?: boolean } = {},
): void {
  const fill = opts.fill ?? PLATE;
  rect(g, x, y, w, h, INK);
  rect(g, x + 1, y + 1, w - 2, h - 2, opts.edge ?? EDGE);
  rect(g, x + 2, y + 2, w - 4, h - 4, fill);
  rect(g, x + 2, y + 2, w - 4, 1, opts.lit ? '#6d7f9e' : '#39445a');
  rect(g, x + 2, y + h - 3, w - 4, 1, '#161b26');
}

/** The start/finish chequer, used as the menu's header and footer rules. */
export function chequer(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  phase = 0,
): void {
  const size = Math.max(2, Math.round(h / 2));
  for (let cx = 0; cx * size < w; cx++) {
    for (let cy = 0; cy * size < h; cy++) {
      const light = (cx + cy + phase) % 2 === 0;
      rect(
        g,
        x + cx * size,
        y + cy * size,
        Math.min(size, w - cx * size),
        Math.min(size, h - cy * size),
        light ? BONE : INK,
      );
    }
  }
}

/**
 * Segmented pixel bar: the shape used for car stats, sliders and the race
 * gauges. `hatch` darkens every other segment, which gives a bar a texture a
 * player can read when the colour alone does not reach them.
 */
export function segmentBar(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  color: string,
  segments = 10,
  hatch = false,
): void {
  rect(g, x, y, w, h, INK);
  rect(g, x + 1, y + 1, w - 2, h - 2, '#1c222e');
  const inner = w - 4;
  const segW = inner / segments;
  const filled = Math.round(Math.max(0, Math.min(1, ratio)) * segments);
  for (let i = 0; i < filled; i++) {
    rect(g, x + 2 + i * segW, y + 2, Math.max(1, segW - 1), h - 4, color);
    rect(g, x + 2 + i * segW, y + 2, Math.max(1, segW - 1), 1, '#ffffff33');
    // Every other segment gets a notch cut out of it, so a worn bar looks
    // worn in black and white too.
    if (hatch && i % 2 === 1) {
      rect(g, x + 2 + i * segW, y + 2, Math.max(1, segW - 1), Math.max(1, Math.round((h - 4) / 3)), '#00000055');
    }
  }
}

/** A key on the controls page: a letter sitting on a little keycap. */
export function keycap(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  maxW = 999,
  scale = 1,
): number {
  const text = ellipsize(label, Math.max(10, maxW - 10), scale);
  const w = textWidth(text, { scale }) + 10;
  const h = scale * 7 + 6;
  rect(g, x, y, w, h, INK);
  rect(g, x + 1, y + 1, w - 2, h - 2, '#39445a');
  rect(g, x + 1, y + 1, w - 2, 1, '#6d7f9e');
  drawText(g, text, x + w / 2, y + 3, { scale, color: BONE, align: 'center' });
  return w;
}

/**
 * A tint bright enough to read as type on the dark scrim. The night and storm
 * swatches are nearly black, which is fine for a weather chip and hopeless for
 * the numbers beside it; this lifts a colour towards the light while keeping
 * its hue, and leaves anything already bright alone.
 */
export function readable(color: string, floor = 140): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return color;
  const n = parseInt(match[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum >= floor) return color;
  const headroom = 255 / Math.max(1, Math.max(r, g, b));
  const k = Math.min(headroom, floor / Math.max(1, lum));
  const lift = (v: number): string =>
    Math.min(255, Math.round(v * k))
      .toString(16)
      .padStart(2, '0');
  return `#${lift(r)}${lift(g)}${lift(b)}`;
}

/** Inset of a panel's contents from its own edge. */
export function inset(ui: Ui): number {
  return Math.max(4, Math.round(ui.pad * 0.6));
}
