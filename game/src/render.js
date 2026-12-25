// The renderer.
//
// Draws into a fixed 512x288 back buffer and blits it to the visible canvas at
// a whole-number scale. Every coordinate is rounded on the way out, so nothing
// ever lands on a half pixel.

import { FONT_MAIN, FONT_TINY, drawText, measureText, wrapText } from './font.js';
import { UI, css, mix } from './palette.js';
import { clamp, clamp01 } from './util.js';
import { VIEW_H, VIEW_W, makeCanvas } from './pixel.js';

export { VIEW_W, VIEW_H, FONT_MAIN, FONT_TINY };

export class Renderer {
  constructor() {
    const { canvas, ctx } = makeCanvas(VIEW_W, VIEW_H);
    this.canvas = canvas;
    this.ctx = ctx;
    this.w = VIEW_W;
    this.h = VIEW_H;
    this.displayScale = 1;
    this.displayOffsetX = 0;
    this.displayOffsetY = 0;
    this.clipDepth = 0;
  }

  beginFrame() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.imageSmoothingEnabled = false;
    while (this.clipDepth > 0) { this.ctx.restore(); this.clipDepth--; }
  }

  clear(c = UI.ink) {
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = css(c);
    this.ctx.fillRect(0, 0, this.w, this.h);
  }

  present(display, dctx) {
    const dw = display.width;
    const dh = display.height;
    let scale = Math.min(dw / this.w, dh / this.h);
    scale = scale >= 1 ? Math.floor(scale) : scale;
    if (scale <= 0) scale = Math.min(dw / this.w, dh / this.h);
    const outW = Math.round(this.w * scale);
    const outH = Math.round(this.h * scale);
    const ox = Math.floor((dw - outW) / 2);
    const oy = Math.floor((dh - outH) / 2);
    this.displayScale = scale;
    this.displayOffsetX = ox;
    this.displayOffsetY = oy;
    dctx.imageSmoothingEnabled = false;
    dctx.fillStyle = '#05070c';
    dctx.fillRect(0, 0, dw, dh);
    dctx.drawImage(this.canvas, 0, 0, this.w, this.h, ox, oy, outW, outH);
  }

  // -- primitives ---------------------------------------------------------

  rect(x, y, w, h, c, a = 1) {
    if (a <= 0.002) return;
    this.ctx.globalAlpha = a;
    this.ctx.fillStyle = css(c);
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    this.ctx.globalAlpha = 1;
  }

  frame(x, y, w, h, c, a = 1, thickness = 1) {
    const t = Math.max(1, Math.round(thickness));
    this.rect(x, y, w, t, c, a);
    this.rect(x, y + h - t, w, t, c, a);
    this.rect(x, y + t, t, h - t * 2, c, a);
    this.rect(x + w - t, y + t, t, h - t * 2, c, a);
  }

  line(x0, y0, x1, y1, c, a = 1, thickness = 1) {
    if (a <= 0.002) return;
    const ctx = this.ctx;
    ctx.globalAlpha = a;
    ctx.strokeStyle = css(c);
    ctx.lineWidth = thickness;
    ctx.beginPath();
    // Half-pixel offset keeps a one-pixel line from smearing across two rows.
    ctx.moveTo(Math.round(x0) + 0.5, Math.round(y0) + 0.5);
    ctx.lineTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  dashedLine(x0, y, x1, c, a = 1, on = 2, off = 2) {
    for (let x = x0; x < x1; x += on + off) this.rect(x, y, Math.min(on, x1 - x), 1, c, a);
  }

  circle(cx, cy, r, c, a = 1) {
    if (a <= 0.002 || r <= 0) return;
    const ctx = this.ctx;
    ctx.globalAlpha = a;
    ctx.fillStyle = css(c);
    ctx.beginPath();
    ctx.arc(Math.round(cx), Math.round(cy), r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  circleOutline(cx, cy, r, c, a = 1, thickness = 1) {
    if (a <= 0.002 || r <= 0) return;
    const ctx = this.ctx;
    ctx.globalAlpha = a;
    ctx.strokeStyle = css(c);
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.arc(Math.round(cx) + 0.5, Math.round(cy) + 0.5, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** Arc segment, used by the speedometer bezel and the skip ring. */
  arc(cx, cy, r, from, to, c, a = 1, thickness = 1) {
    if (a <= 0.002) return;
    const ctx = this.ctx;
    ctx.globalAlpha = a;
    ctx.strokeStyle = css(c);
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.arc(cx, cy, r, from, to);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  polygon(pts, c, a = 1) {
    if (a <= 0.002 || pts.length < 6) return;
    const ctx = this.ctx;
    ctx.globalAlpha = a;
    ctx.fillStyle = css(c);
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  polyline(pts, c, a = 1, thickness = 1, close = false) {
    if (a <= 0.002 || pts.length < 4) return;
    const ctx = this.ctx;
    ctx.globalAlpha = a;
    ctx.strokeStyle = css(c);
    ctx.lineWidth = thickness;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    if (close) ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineJoin = 'miter';
  }

  /** Vertical gradient, quantised into bands so it stays pixel art. */
  gradientV(x, y, w, h, c0, c1, a = 1, bands = 10) {
    const n = Math.max(2, bands);
    const bh = h / n;
    for (let i = 0; i < n; i++) {
      this.rect(x, y + i * bh, w, Math.ceil(bh) + 1, mix(c0, c1, i / (n - 1)), a);
    }
  }

  gradientH(x, y, w, h, c0, c1, a = 1, bands = 10) {
    const n = Math.max(2, bands);
    const bw = w / n;
    for (let i = 0; i < n; i++) {
      this.rect(x + i * bw, y, Math.ceil(bw) + 1, h, mix(c0, c1, i / (n - 1)), a);
    }
  }

  /** Soft radial light. Used sparingly — it is the one non-pixel effect. */
  glow(cx, cy, r, c, strength = 0.5) {
    if (strength <= 0.01 || r <= 0) return;
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, css(c, clamp01(strength)));
    g.addColorStop(0.55, css(c, clamp01(strength) * 0.32));
    g.addColorStop(1, css(c, 0));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Whole-screen colour grade. */
  grade(c, amount, mode = 'multiply') {
    if (amount <= 0.004) return;
    const ctx = this.ctx;
    ctx.globalCompositeOperation = mode === 'multiply' ? 'multiply' : mode === 'screen' ? 'screen' : 'overlay';
    ctx.globalAlpha = clamp01(amount);
    ctx.fillStyle = css(c);
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  vignette(strength = 0.5, c = [0, 0, 0]) {
    if (strength <= 0.01) return;
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(this.w / 2, this.h / 2, this.h * 0.32, this.w / 2, this.h / 2, this.h * 0.82);
    g.addColorStop(0, css(c, 0));
    g.addColorStop(1, css(c, clamp01(strength)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  scanlines(alpha = 0.06, step = 2) {
    if (alpha <= 0.004) return;
    for (let y = 0; y < this.h; y += step) this.rect(0, y, this.w, 1, [0, 0, 0], alpha);
  }

  // -- sprites ------------------------------------------------------------

  sprite(src, x, y, opts) {
    const a = opts?.alpha ?? 1;
    if (a <= 0.002 || !src) return;
    const ctx = this.ctx;
    const s = opts?.scale ?? 1;
    const rot = opts?.rotate ?? 0;
    const fx = opts?.flipX ? -1 : 1;
    ctx.globalAlpha = a;
    if (rot === 0 && s === 1 && fx === 1) {
      ctx.drawImage(src, Math.round(x), Math.round(y));
    } else {
      ctx.save();
      ctx.translate(Math.round(x + (src.width * s) / 2), Math.round(y + (src.height * s) / 2));
      if (rot !== 0) ctx.rotate(rot);
      ctx.scale(s * fx, s);
      ctx.drawImage(src, -src.width / 2, -src.height / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  spriteCentered(src, cx, cy, alpha = 1, scale = 1) {
    if (!src) return;
    this.sprite(src, cx - (src.width * scale) / 2, cy - (src.height * scale) / 2, { alpha, scale });
  }

  spriteRegion(src, sx, sy, sw, sh, dx, dy, dw = sw, dh = sh, alpha = 1) {
    if (alpha <= 0.002 || sw <= 0 || sh <= 0 || !src) return;
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(src, sx, sy, sw, sh, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
    this.ctx.globalAlpha = 1;
  }

  tile(src, x, y, w, h, ox = 0, oy = 0, alpha = 1) {
    if (!src || alpha <= 0.002) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    ctx.clip();
    ctx.globalAlpha = alpha;
    const sx = ((ox % src.width) + src.width) % src.width;
    const sy = ((oy % src.height) + src.height) % src.height;
    for (let py = -sy; py < h; py += src.height) {
      for (let px = -sx; px < w; px += src.width) {
        ctx.drawImage(src, Math.round(x + px), Math.round(y + py));
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  pushClip(x, y, w, h) {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    this.ctx.clip();
    this.clipDepth++;
  }

  popClip() {
    if (this.clipDepth <= 0) return;
    this.ctx.restore();
    this.clipDepth--;
  }

  // -- text ---------------------------------------------------------------

  measure(text, style) {
    const font = style?.font ?? FONT_MAIN;
    return measureText(font, String(text), style?.spacing ?? 0) * (style?.scale ?? 1);
  }

  lineHeight(style) {
    return (style?.font ?? FONT_MAIN).height * (style?.scale ?? 1);
  }

  /**
   * Draws text. Scale above one is done by drawing into a scratch canvas and
   * blitting it enlarged, so the letters stay blocky instead of blurring.
   */
  text(str, x, y, style) {
    const s = String(str);
    if (!s) return 0;
    const font = style?.font ?? FONT_MAIN;
    const colour = style?.color ?? UI.text;
    const scale = Math.max(1, Math.round(style?.scale ?? 1));
    const spacing = style?.spacing ?? 0;
    const alpha = style?.alpha ?? 1;
    if (alpha <= 0.002) return 0;

    const width = measureText(font, s, spacing) * scale;
    let dx = x;
    if (style?.align === 'center') dx = x - width / 2;
    else if (style?.align === 'right') dx = x - width;
    let dy = y;
    if (style?.valign === 'middle') dy = y - (font.height * scale) / 2;
    dx = Math.round(dx);
    dy = Math.round(dy);

    const put = (col, ox, oy, al) => {
      if (scale === 1) {
        drawText(this.ctx, font, col, s, dx + ox, dy + oy, spacing, al);
        return;
      }
      const key = `${font.id}|${s}|${col.join(',')}|${spacing}`;
      let scratch = this.scratchCache?.get(key);
      if (!scratch) {
        const w = Math.max(1, measureText(font, s, spacing));
        const made = makeCanvas(w, font.height);
        drawText(made.ctx, font, col, s, 0, 0, spacing);
        scratch = made.canvas;
        if (!this.scratchCache) this.scratchCache = new Map();
        this.scratchCache.set(key, scratch);
        if (this.scratchCache.size > 160) this.scratchCache.delete(this.scratchCache.keys().next().value);
      }
      this.ctx.globalAlpha = al;
      this.ctx.drawImage(scratch, 0, 0, scratch.width, scratch.height,
        dx + ox, dy + oy, scratch.width * scale, scratch.height * scale);
      this.ctx.globalAlpha = 1;
    };

    const outline = style?.outline;
    if (outline) {
      const o = scale;
      for (const [ox, oy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]]) {
        put(outline, ox, oy, alpha);
      }
    }
    const shadow = style?.shadow;
    if (shadow) put(shadow, 0, (style?.shadowOffset ?? 1) * scale, alpha);
    put(colour, 0, 0, alpha);
    return width;
  }

  wrap(text, maxWidth, style) {
    const font = style?.font ?? FONT_MAIN;
    return wrapText(font, String(text), maxWidth / (style?.scale ?? 1), style?.spacing ?? 0);
  }

  /** Multi-line paragraph; returns the y below the last line. */
  paragraph(text, x, y, maxWidth, style) {
    const lines = this.wrap(text, maxWidth, style);
    const gap = style?.lineGap ?? this.lineHeight(style) - 2;
    let ty = y;
    for (const line of lines) {
      this.text(line, x, ty, style);
      ty += gap;
    }
    return ty;
  }

  heading(str, cx, y, scale = 2, color = UI.text) {
    this.text(str, cx, y, {
      align: 'center', scale, color, spacing: 1,
      shadow: mix(UI.amberDark, UI.ink, 0.4), shadowOffset: 1,
    });
  }
}

export { clamp, clamp01 };
