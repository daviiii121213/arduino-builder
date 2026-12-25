// Pixel buffers, the bitmap font and the virtual-resolution renderer.
//
// Everything the game draws is authored at 512x288 and scaled up by whole
// numbers, so a pixel stays a pixel. Art is painted into PixelBuffers, baked
// once into canvases and then blitted; nothing is drawn pixel-by-pixel per
// frame.

import { clamp, clamp01 } from './util.js';

export const VIEW_W = 512;
export const VIEW_H = 288;

export function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, w | 0);
  canvas.height = Math.max(1, h | 0);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export class PixelBuffer {
  constructor(w, h) {
    // A zero-sized buffer cannot become ImageData, and a rounding error
    // upstream should not take the whole frame down with it.
    this.w = Math.max(1, w | 0);
    this.h = Math.max(1, h | 0);
    this.data = new Uint8ClampedArray(this.w * this.h * 4);
  }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, c, a = 255) {
    x |= 0; y |= 0;
    if (!this.inside(x, y)) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2]; this.data[i + 3] = a;
  }
  blend(x, y, c, a) {
    x |= 0; y |= 0;
    if (!this.inside(x, y) || a <= 0) return;
    const i = (y * this.w + x) * 4;
    const sa = clamp01(a);
    const da = this.data[i + 3] / 255;
    const out = sa + da * (1 - sa);
    if (out <= 0) return;
    this.data[i] = (c[0] * sa + this.data[i] * da * (1 - sa)) / out;
    this.data[i + 1] = (c[1] * sa + this.data[i + 1] * da * (1 - sa)) / out;
    this.data[i + 2] = (c[2] * sa + this.data[i + 2] * da * (1 - sa)) / out;
    this.data[i + 3] = out * 255;
  }
  alphaAt(x, y) {
    if (!this.inside(x, y)) return 0;
    return this.data[((y | 0) * this.w + (x | 0)) * 4 + 3];
  }
  colourAt(x, y) {
    const i = ((y | 0) * this.w + (x | 0)) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }
  clear() { this.data.fill(0); }
  fill(c, a = 255) {
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2]; this.data[i + 3] = a;
    }
  }
  rect(x, y, w, h, c, a = 1) {
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.w, (x | 0) + (w | 0)), y1 = Math.min(this.h, (y | 0) + (h | 0));
    for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
      if (a >= 1) this.set(px, py, c); else this.blend(px, py, c, a);
    }
  }
  frame(x, y, w, h, c, a = 1) {
    this.hline(x, x + w - 1, y, c, a);
    this.hline(x, x + w - 1, y + h - 1, c, a);
    this.vline(x, y, y + h - 1, c, a);
    this.vline(x + w - 1, y, y + h - 1, c, a);
  }
  hline(x0, x1, y, c, a = 1) {
    const lo = Math.min(x0, x1) | 0, hi = Math.max(x0, x1) | 0;
    for (let x = lo; x <= hi; x++) { if (a >= 1) this.set(x, y, c); else this.blend(x, y, c, a); }
  }
  vline(x, y0, y1, c, a = 1) {
    const lo = Math.min(y0, y1) | 0, hi = Math.max(y0, y1) | 0;
    for (let y = lo; y <= hi; y++) { if (a >= 1) this.set(x, y, c); else this.blend(x, y, c, a); }
  }
  line(x0, y0, x1, y1, c, a = 1) {
    let x = x0 | 0, y = y0 | 0;
    const ex = x1 | 0, ey = y1 | 0;
    const dx = Math.abs(ex - x), dy = -Math.abs(ey - y);
    const sx = x < ex ? 1 : -1, sy = y < ey ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 4096; guard++) {
      if (a >= 1) this.set(x, y, c); else this.blend(x, y, c, a);
      if (x === ex && y === ey) break;
      const e2 = err * 2;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
  }
  ellipse(cx, cy, rx, ry, c, a = 1) {
    if (rx <= 0 || ry <= 0) return;
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - (y * y) / (ry * ry);
      if (t < 0) continue;
      const w = Math.round(rx * Math.sqrt(t));
      this.hline(cx - w, cx + w, cy + y, c, a);
    }
  }
  ellipseOutline(cx, cy, rx, ry, c, a = 1) {
    const steps = Math.max(12, Math.round((rx + ry) * 2));
    let px = cx + rx, py = cy;
    for (let i = 1; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const nx = cx + Math.cos(ang) * rx;
      const ny = cy + Math.sin(ang) * ry;
      this.line(px, py, nx, ny, c, a);
      px = nx; py = ny;
    }
  }
  circle(cx, cy, r, c, a = 1) { this.ellipse(cx, cy, r, r, c, a); }
  polygon(pts, c, a = 1) {
    let minY = Infinity, maxY = -Infinity;
    for (let i = 1; i < pts.length; i += 2) { minY = Math.min(minY, pts[i]); maxY = Math.max(maxY, pts[i]); }
    minY = Math.max(0, Math.floor(minY)); maxY = Math.min(this.h - 1, Math.ceil(maxY));
    const xs = [];
    for (let y = minY; y <= maxY; y++) {
      xs.length = 0;
      for (let i = 0; i < pts.length; i += 2) {
        const ax = pts[i], ay = pts[i + 1];
        const j = (i + 2) % pts.length;
        const bx = pts[j], by = pts[j + 1];
        if ((ay <= y && by > y) || (by <= y && ay > y)) {
          xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) this.hline(Math.round(xs[i]), Math.round(xs[i + 1]), y, c, a);
    }
  }
  roundRect(x, y, w, h, r, c, a = 1) {
    const rr = Math.min(r, Math.floor(w / 2), Math.floor(h / 2));
    this.rect(x + rr, y, w - rr * 2, h, c, a);
    this.rect(x, y + rr, rr, h - rr * 2, c, a);
    this.rect(x + w - rr, y + rr, rr, h - rr * 2, c, a);
    for (let i = 0; i < rr; i++) {
      const dy = rr - i - 0.5;
      const dx = Math.round(rr - Math.sqrt(Math.max(0, rr * rr - dy * dy)));
      this.hline(x + dx, x + w - 1 - dx, y + i, c, a);
      this.hline(x + dx, x + w - 1 - dx, y + h - 1 - i, c, a);
    }
  }
  /** Ordered dither, which is how the art gets gradients without blurring. */
  dither(x, y, w, h, c, t) {
    const M = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) {
      const m = M[(py & 3) * 4 + (px & 3)] / 16;
      if (t > m) this.set(px, py, c);
    }
  }
  /** Darkens the inner edge of every opaque shape — cheap, effective shading. */
  innerShade(c, strength = 0.5) {
    const copy = new Uint8ClampedArray(this.data);
    const at = (x, y) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : copy[(y * this.w + x) * 4 + 3]);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (at(x, y) < 128) continue;
      if (at(x - 1, y) < 128 || at(x, y - 1) < 128) this.blend(x, y, c, strength);
    }
  }
  outline(c, diagonal = false) {
    const copy = new Uint8ClampedArray(this.data);
    const at = (x, y) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : copy[(y * this.w + x) * 4 + 3]);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (at(x, y) >= 128) continue;
      let near = at(x - 1, y) >= 128 || at(x + 1, y) >= 128 || at(x, y - 1) >= 128 || at(x, y + 1) >= 128;
      if (!near && diagonal) {
        near = at(x - 1, y - 1) >= 128 || at(x + 1, y - 1) >= 128 || at(x - 1, y + 1) >= 128 || at(x + 1, y + 1) >= 128;
      }
      if (near) this.set(x, y, c);
    }
  }
  blit(src, dx, dy, alpha = 1) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      const a = src.data[i + 3] / 255;
      if (a <= 0) continue;
      this.blend(dx + x, dy + y, [src.data[i], src.data[i + 1], src.data[i + 2]], a * alpha);
    }
  }
  mirrorX() {
    const out = new PixelBuffer(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4;
      const j = (y * this.w + (this.w - 1 - x)) * 4;
      out.data[j] = this.data[i]; out.data[j + 1] = this.data[i + 1];
      out.data[j + 2] = this.data[i + 2]; out.data[j + 3] = this.data[i + 3];
    }
    return out;
  }
  /** Nearest-neighbour upscale: keeps the pixels crisp at any whole factor. */
  scaled(k) {
    const f = Math.max(1, Math.round(k));
    if (f === 1) return this;
    const out = new PixelBuffer(this.w * f, this.h * f);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4;
      if (!this.data[i + 3]) continue;
      const c = [this.data[i], this.data[i + 1], this.data[i + 2]];
      const a = this.data[i + 3];
      for (let j = 0; j < f; j++) for (let k2 = 0; k2 < f; k2++) out.set(x * f + k2, y * f + j, c, a);
    }
    return out;
  }
  rotated(angle, outW, outH) {
    const w = outW || this.w, h = outH || this.h;
    const out = new PixelBuffer(w, h);
    const cos = Math.cos(-angle), sin = Math.sin(-angle);
    const scx = this.w / 2, scy = this.h / 2;
    const dcx = w / 2, dcy = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const rx = x - dcx + 0.5, ry = y - dcy + 0.5;
      const sx = Math.floor(rx * cos - ry * sin + scx);
      const sy = Math.floor(rx * sin + ry * cos + scy);
      if (!this.inside(sx, sy)) continue;
      const i = (sy * this.w + sx) * 4;
      if (!this.data[i + 3]) continue;
      out.set(x, y, [this.data[i], this.data[i + 1], this.data[i + 2]], this.data[i + 3]);
    }
    return out;
  }
  bounds() {
    let minX = this.w, minY = this.h, maxX = -1, maxY = -1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.data[(y * this.w + x) * 4 + 3] === 0) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    if (maxX < 0) return null;
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }
  crop(x, y, w, h) {
    const out = new PixelBuffer(w, h);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      if (!this.inside(x + px, y + py)) continue;
      const i = ((y + py) * this.w + (x + px)) * 4;
      out.data[py * w * 4 + px * 4] = this.data[i];
      out.data[py * w * 4 + px * 4 + 1] = this.data[i + 1];
      out.data[py * w * 4 + px * 4 + 2] = this.data[i + 2];
      out.data[py * w * 4 + px * 4 + 3] = this.data[i + 3];
    }
    return out;
  }
  toCanvas() {
    const { canvas, ctx } = makeCanvas(this.w, this.h);
    ctx.putImageData(new ImageData(this.data, this.w, this.h), 0, 0);
    return canvas;
  }
}
