// Interface art: the wordmark, medals and category emblems.

import { PixelBuffer } from '../pixel.js';
import { MEDAL_COLOUR, UI, mix, rgb, shade } from '../palette.js';
import { FONT_MAIN, FONT_TINY, drawText, measureText } from '../font.js';
import { Rng } from '../util.js';

let wordmarkCache = null;

/**
 * The wordmark. Drawn rather than typed: the letters are built from the main
 * face, then given a chiselled bevel, a chequered underline and a sweep of
 * highlight, so the title has an identity of its own.
 */
export function wordmark() {
  if (wordmarkCache) return wordmarkCache;
  const text = 'ASPHALT';
  const text2 = 'INHERITANCE';
  const scale = 4;
  const w1 = measureText(FONT_MAIN, text, 2) * scale;
  const w2 = measureText(FONT_MAIN, text2, 1) * 2;
  const w = Math.max(w1, w2) + 16;
  const h = 9 * scale + 9 * 2 + 10;
  const buf = new PixelBuffer(w, h);

  const draw = (str, sc, spacing, y, top, bottom) => {
    const tw = measureText(FONT_MAIN, str, spacing) * sc;
    const x0 = Math.round((w - tw) / 2);
    // Render the glyphs by hand so each pixel can be graded top to bottom.
    let dx = x0;
    for (const ch of str) {
      const glyph = FONT_MAIN.table.get(ch);
      if (glyph) {
        for (const [px, py] of glyph.pix) {
          const t = py / 8;
          const col = mix(top, bottom, t);
          for (let a = 0; a < sc; a++) {
            for (let b = 0; b < sc; b++) buf.set(dx + px * sc + a, y + py * sc + b, col);
          }
        }
      }
      dx += ((glyph?.adv ?? 6) + spacing) * sc;
    }
  };

  draw(text, scale, 2, 2, rgb(0xffe8b0), rgb(0xd07a1a));
  draw(text2, 2, 1, 2 + 9 * scale + 1, rgb(0xe8eef7), rgb(0x7f8ea8));

  // Bevel: a dark edge below and to the right, light above and to the left.
  const copy = new PixelBuffer(w, h);
  copy.blit(buf, 0, 0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (copy.alphaAt(x, y) > 0) continue;
      if (copy.alphaAt(x - 1, y - 1) > 0) buf.set(x, y, rgb(0x7a4a10));
      else if (copy.alphaAt(x - 1, y) > 0 || copy.alphaAt(x, y - 1) > 0) buf.set(x, y, rgb(0x5c360a));
    }
  }
  buf.outline(rgb(0x14100a));
  wordmarkCache = buf.toCanvas();
  return wordmarkCache;
}

const medalCache = new Map();

/** A medal disc with a ribbon, at one of three sizes. */
export function medalSprite(tier, size = 16) {
  const key = `${tier}:${size}`;
  const hit = medalCache.get(key);
  if (hit) return hit;
  const buf = new PixelBuffer(size, size);
  const base = MEDAL_COLOUR[tier] ?? MEDAL_COLOUR.none;
  const cx = size / 2 - 0.5;
  const cy = size * 0.56;
  const r = size * 0.36;
  if (tier !== 'none') {
    // Ribbon behind the disc.
    buf.polygon([cx - r * 0.8, 0, cx - r * 0.2, 0, cx - r * 0.1, cy, cx - r * 0.9, cy * 0.8], shade(base, -0.5));
    buf.polygon([cx + r * 0.2, 0, cx + r * 0.8, 0, cx + r * 0.9, cy * 0.8, cx + r * 0.1, cy], shade(base, -0.62));
  }
  buf.circle(cx, cy, r, shade(base, -0.4));
  buf.circle(cx, cy, r - 1, base);
  buf.circle(cx - r * 0.25, cy - r * 0.25, r * 0.42, shade(base, 0.4));
  if (tier === 'none') {
    buf.line(cx - r * 0.4, cy - r * 0.4, cx + r * 0.4, cy + r * 0.4, shade(base, -0.5));
  }
  buf.outline(rgb(0x0a0d14));
  const out = buf.toCanvas();
  medalCache.set(key, out);
  return out;
}

const emblemCache = new Map();

/** The career category badge: a chevron stack that grows with the tier. */
export function categoryEmblem(tier, size = 20) {
  const key = `${tier}:${size}`;
  const hit = emblemCache.get(key);
  if (hit) return hit;
  const buf = new PixelBuffer(size, size);
  const colour = tier >= 4 ? UI.platinum : tier >= 3 ? UI.gold : tier >= 2 ? UI.silver : tier >= 1 ? UI.bronze : UI.textFaint;
  const n = Math.max(1, tier + 1);
  for (let i = 0; i < n; i++) {
    const y = size - 3 - i * Math.max(2, Math.floor(size / 6));
    const w = size - 4 - i * 2;
    buf.polygon([
      (size - w) / 2, y, size / 2, y - 4, (size + w) / 2, y,
      (size + w) / 2 - 2, y, size / 2, y - 2, (size - w) / 2 + 2, y,
    ], i === n - 1 ? colour : shade(colour, -0.3));
  }
  buf.outline(rgb(0x0a0d14));
  const out = buf.toCanvas();
  emblemCache.set(key, out);
  return out;
}

/** A simple position badge for the standings. */
const posCache = new Map();
export function positionBadge(pos, size = 16, highlight = false) {
  const key = `${pos}:${size}:${highlight}`;
  const hit = posCache.get(key);
  if (hit) return hit;
  const buf = new PixelBuffer(size, size);
  const col = pos === 1 ? UI.gold : pos === 2 ? UI.silver : pos === 3 ? UI.bronze : UI.panelHi;
  buf.polygon([2, 0, size - 2, 0, size - 1, 3, size - 1, size - 1, 1, size - 1, 1, 3], col);
  // A shield with nothing on it says nothing: the position goes on it.
  buf.innerShade(shade(col, -0.35), 1);
  buf.outline(rgb(0x0a0d14));
  if (highlight) buf.frame(0, 0, size, size, UI.amber);
  const out = buf.toCanvas();
  const ctx = out.getContext('2d');
  const label = String(pos);
  const font = size >= 18 ? FONT_MAIN : FONT_TINY;
  const tw = measureText(font, label, 0);
  const ink = pos <= 3 ? rgb(0x1a1206) : UI.text;
  drawText(ctx, font, ink, label,
    Math.round((size - tw) / 2), Math.round((size - font.height) / 2) + 1, 0);
  posCache.set(key, out);
  return out;
}

export { Rng };
