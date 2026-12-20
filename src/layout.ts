/**
 * The responsive layout system for the interface.
 *
 * Every menu, panel and gauge in this game is drawn by hand into a pixel
 * buffer, so there is no CSS box model to lean on: the equivalent of a grid,
 * a flex row or clamp() lives here. Screens ask for a content box and a set of
 * metrics derived from the buffer they are drawing into, then place everything
 * as a fraction of that box — never at a fixed offset.
 *
 * Two things vary and both are handled here:
 *
 *  - the buffer's shape, from a 320-wide phone held upright to an ultrawide
 *    desktop strip, and
 *  - the zoom, which is how many screen pixels one buffer pixel takes. A
 *    control 20 buffer pixels tall is a comfortable target at zoom 3 and a
 *    sliver at zoom 1, so anything a finger or a cursor has to hit is measured
 *    in screen pixels and converted back.
 */

import { clamp } from './math';
import { textWidth } from './font';

/** How much room a screen has to work with, and how coarse it has to be. */
export type Tier = 'compact' | 'medium' | 'wide';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Ui {
  /** Buffer size this layout was built for. */
  w: number;
  h: number;
  /** Screen pixels per buffer pixel. */
  zoom: number;
  tier: Tier;
  /** True when the buffer is taller than it is wide. */
  portrait: boolean;
  /** Outer margin, and the gap between neighbouring elements. */
  pad: number;
  gap: number;
  /** Chequered rule at the top and bottom of a menu. */
  ruleH: number;
  /** Heading scale and the band it occupies. */
  titleScale: number;
  headerH: number;
  /** Hint line along the bottom. */
  footerH: number;
  /** Body text scale and the line pitch that goes with it. */
  bodyScale: number;
  line: number;
  /** Smallest comfortable height for anything that can be clicked or tapped. */
  target: number;
  /** Everything between the header and the footer. */
  content: Box;
}

/** A control this many screen pixels tall is comfortable to hit. */
const TARGET_PX = 44;
/** Body text wants to end up around this many screen pixels tall. */
const TEXT_PX = 16;

const GLYPH_H = 7;

export function uiFor(w: number, h: number, zoom = 1): Ui {
  const short = Math.min(w, h);
  const portrait = h > w;
  const tier: Tier = w < 420 || h < 300 ? 'compact' : w < 720 ? 'medium' : 'wide';

  const pad = Math.round(clamp(short * 0.035, 5, 16));
  const gap = Math.round(clamp(short * 0.022, 4, 12));
  const ruleH = tier === 'compact' ? 4 : 6;

  // Text is sized in screen pixels, so it stays readable whether the buffer is
  // being tripled on a desktop or shown 1:1 on a phone.
  const bodyScale = clamp(Math.round(TEXT_PX / (GLYPH_H * zoom)), 1, 3);
  const line = bodyScale * GLYPH_H + Math.max(2, bodyScale);
  const titleScale = clamp(bodyScale + (tier === 'compact' ? 0 : 1), 1, 4);
  const target = Math.round(clamp(TARGET_PX / zoom, 16, Math.max(16, h * 0.14)));

  const headerH = ruleH + pad + titleScale * GLYPH_H + Math.round(gap * 0.6);
  const footerH = ruleH + Math.round(gap * 0.8) + bodyScale * GLYPH_H + 4;

  return {
    w,
    h,
    zoom,
    tier,
    portrait,
    pad,
    gap,
    ruleH,
    titleScale,
    headerH,
    footerH,
    bodyScale,
    line,
    target,
    content: {
      x: pad,
      y: headerH,
      w: w - pad * 2,
      h: Math.max(20, h - headerH - footerH),
    },
  };
}

/** The largest scale at which the text fits the width, down to 1. */
export function fitScale(text: string, maxWidth: number, maxScale = 3, tracking = 1): number {
  for (let scale = Math.max(1, Math.round(maxScale)); scale > 1; scale--) {
    if (textWidth(text, { scale, tracking }) <= maxWidth) return scale;
  }
  return 1;
}

/** Wraps on measured pixel width rather than a guessed character count. */
export function wrapToWidth(text: string, maxWidth: number, scale = 1, tracking = 1): string[] {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, { scale, tracking }) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Wraps a paragraph to the width and, if the result is taller than the space,
 * tries a smaller scale before giving up and clipping the tail. Returns the
 * lines that fit and the scale they are drawn at.
 */
export function fitParagraph(
  text: string,
  maxWidth: number,
  maxHeight: number,
  scale = 1,
): { lines: string[]; scale: number; line: number } {
  for (let s = Math.max(1, scale); s >= 1; s--) {
    const lineH = s * GLYPH_H + Math.max(2, s);
    const lines = wrapToWidth(text, maxWidth, s);
    if (lines.length * lineH <= maxHeight || s === 1) {
      const room = Math.max(1, Math.floor(maxHeight / lineH));
      return { lines: lines.slice(0, room), scale: s, line: lineH };
    }
  }
  return { lines: [], scale: 1, line: GLYPH_H + 2 };
}

/** Cuts text to fit, keeping as much of the front as will show. */
export function ellipsize(text: string, maxWidth: number, scale = 1): string {
  if (textWidth(text, { scale }) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && textWidth(`${cut}.`, { scale }) > maxWidth) cut = cut.slice(0, -1);
  return `${cut}.`;
}

/**
 * Splits a run of rows into a stack that fits: the pitch shrinks before the
 * rows do, and neither goes below what is still usable.
 */
export function stack(
  count: number,
  available: number,
  opts: {
    rowH: number;
    gap: number;
    minRow?: number;
    minGap?: number;
    maxRow?: number;
    maxGap?: number;
  } = {
    rowH: 24,
    gap: 6,
  },
): { rowH: number; gap: number; height: number } {
  const minRow = opts.minRow ?? 12;
  const minGap = opts.minGap ?? 2;
  const maxRow = Math.max(opts.rowH, opts.maxRow ?? opts.rowH);
  const maxGap = Math.max(opts.gap, opts.maxGap ?? opts.gap);
  let rowH = opts.rowH;
  let gap = opts.gap;
  const total = (): number => count * rowH + (count - 1) * gap;
  while (total() > available && gap > minGap) gap--;
  while (total() > available && rowH > minRow) rowH--;
  // On a tall screen a short list would otherwise float in a sea of nothing,
  // so the rows take up the slack before the whitespace does.
  while (rowH < maxRow && total() + count <= available) rowH++;
  while (gap < maxGap && total() + (count - 1) <= available) gap++;
  return { rowH, gap, height: total() };
}

/** Lays a box out inside another, centred, keeping it within bounds. */
export function centreBox(outer: Box, w: number, h: number): Box {
  const width = Math.min(w, outer.w);
  const height = Math.min(h, outer.h);
  return {
    x: Math.round(outer.x + (outer.w - width) / 2),
    y: Math.round(outer.y + (outer.h - height) / 2),
    w: Math.round(width),
    h: Math.round(height),
  };
}

/** A width that grows with the box but never past a comfortable reading size. */
export function clampWidth(outer: Box, fraction: number, min: number, max: number): number {
  return Math.round(clamp(outer.w * fraction, Math.min(min, outer.w), Math.min(max, outer.w)));
}

/** Splits a content box into a list column and a detail panel. */
export function split(
  outer: Box,
  gap: number,
  fraction: number,
  min: number,
  max: number,
): { left: Box; right: Box } {
  const leftW = clampWidth(outer, fraction, min, Math.min(max, outer.w - min));
  return {
    left: { x: outer.x, y: outer.y, w: leftW, h: outer.h },
    right: {
      x: outer.x + leftW + gap,
      y: outer.y,
      w: Math.max(20, outer.w - leftW - gap),
      h: outer.h,
    },
  };
}

/** Rows stacked down a box, each the same height. */
export function rows(outer: Box, count: number, rowH: number, gap: number): Box[] {
  const out: Box[] = [];
  for (let i = 0; i < count; i++) {
    out.push({ x: outer.x, y: outer.y + i * (rowH + gap), w: outer.w, h: rowH });
  }
  return out;
}
