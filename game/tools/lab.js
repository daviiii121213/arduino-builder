// game/src/util.js
var TAU = Math.PI * 2;
var clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
var clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
var lerp = (a, b, t) => a + (b - a) * t;
var dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
function pointSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? clamp01(((px - ax) * dx + (py - ay) * dy) / len2) : 0;
  const cx = ax + dx * t, cy = ay + dy * t;
  return { t, x: cx, y: cy, d: Math.hypot(px - cx, py - cy) };
}
var Rng = class {
  constructor(seed = 1) {
    let h = 2166136261 >>> 0;
    const s = String(seed);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    this.a = h || 1;
    this.b = (Math.imul(h, 2654435761) ^ 2654435769) >>> 0 || 2;
    this.c = (Math.imul(h, 40503) ^ 2246822507) >>> 0 || 3;
    this.d = (Math.imul(h, 2246822519) ^ 3266489909) >>> 0 || 4;
    for (let i = 0; i < 12; i++) this.next();
  }
  next() {
    const r = Math.imul(this.b * 5 >>> 0, 7) >>> 0;
    const result = (r << 7 | r >>> 25) * 9 >>> 0;
    const t = this.b << 9 >>> 0;
    this.c ^= this.a;
    this.d ^= this.b;
    this.b ^= this.c;
    this.a ^= this.d;
    this.c ^= t;
    this.d = (this.d << 11 | this.d >>> 21) >>> 0;
    return result / 4294967296;
  }
  range(lo, hi) {
    return lo + this.next() * (hi - lo);
  }
  int(lo, hi) {
    return Math.floor(this.range(lo, hi + 1));
  }
  chance(p) {
    return this.next() < p;
  }
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
  spread(amount) {
    return (this.next() * 2 - 1) * amount;
  }
  /** Approximately normal, via the sum of three uniforms. */
  gaussian(mean = 0, sd = 1) {
    return mean + ((this.next() + this.next() + this.next()) / 1.5 - 1) * sd;
  }
  pickWeighted(items, weights) {
    let total = 0;
    for (const w of weights) total += w;
    let r = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }
};

// game/src/palette.js
var rgb = (hex) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];
var css = (c, a = 1) => a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
var mix = (a, b, t) => {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ];
};
var shade = (c, k) => k >= 0 ? mix(c, [255, 255, 255], k) : [Math.round(c[0] * (1 + k)), Math.round(c[1] * (1 + k)), Math.round(c[2] * (1 + k))];
function ramp5(base) {
  return [
    mix(shade(base, -0.62), [18, 24, 44], 0.3),
    shade(base, -0.34),
    base,
    mix(shade(base, 0.26), [255, 238, 210], 0.18),
    mix(shade(base, 0.52), [255, 246, 226], 0.3)
  ];
}
var UI = {
  ink: rgb(329484),
  panel: rgb(856608),
  panelAlt: rgb(1251883),
  panelHi: rgb(1778744),
  line: rgb(2832981),
  lineHi: rgb(4150136),
  text: rgb(15265527),
  textDim: rgb(9412797),
  textFaint: rgb(5991303),
  amber: rgb(16757575),
  amberDim: rgb(12089897),
  amberDark: rgb(7160851),
  cyan: rgb(6279392),
  green: rgb(7330943),
  greenDim: rgb(4033100),
  red: rgb(16739179),
  redDim: rgb(10368309),
  orange: rgb(16752704),
  yellow: rgb(16769126),
  violet: rgb(11898096),
  bronze: rgb(13140042),
  silver: rgb(13227234),
  gold: rgb(16764736),
  platinum: rgb(10481919)
};
var WORLD = {
  asphalt: rgb(3817552),
  asphaltDark: rgb(2896190),
  asphaltWorn: rgb(4672862),
  concrete: rgb(7765902),
  concreteDark: rgb(5528681),
  cobble: rgb(6971476),
  kerb: rgb(12173773),
  kerbRed: rgb(12603455),
  lineWhite: rgb(14673648),
  lineYellow: rgb(14726986),
  dirt: rgb(9071172),
  dirtDark: rgb(7033139),
  gravel: rgb(10130308),
  grass: rgb(4880962),
  grassDark: rgb(3562545),
  grassDry: rgb(8227397),
  foliage: rgb(3103798),
  foliageDark: rgb(2048038),
  foliageLight: rgb(4622920),
  water: rgb(2772078),
  waterLight: rgb(4157334),
  rock: rgb(7038041),
  rockDark: rgb(4998974),
  sand: rgb(13218179),
  brick: rgb(9194300),
  brickDark: rgb(6961196),
  glassDay: rgb(7312312),
  glassNight: rgb(1713984),
  windowLit: rgb(16767114),
  windowLitCool: rgb(11064575),
  steel: rgb(7238784),
  steelDark: rgb(4935768),
  rust: rgb(9065264),
  neonPink: rgb(16736162),
  neonCyan: rgb(5564144),
  neonLime: rgb(11071578),
  neonViolet: rgb(10775541),
  hazard: rgb(15246141),
  barrier: rgb(14211280),
  barrierRed: rgb(12864058)
};
var MEDAL_COLOUR = {
  none: rgb(4871528),
  bronze: UI.bronze,
  silver: UI.silver,
  gold: UI.gold,
  platinum: UI.platinum
};
var PAINTS = [
  { id: "primer", name: "Primer Grey", base: rgb(7237752), finish: "matte", price: 0 },
  { id: "harbor_white", name: "Harbor White", base: rgb(14212580), finish: "solid", price: 240 },
  { id: "ash", name: "Ash", base: rgb(10133674), finish: "metallic", price: 320 },
  { id: "graphite", name: "Graphite", base: rgb(4014668), finish: "metallic", price: 380 },
  { id: "midnight", name: "Midnight", base: rgb(1976128), finish: "metallic", price: 420 },
  { id: "signal_red", name: "Signal Red", base: rgb(12727340), finish: "solid", price: 460 },
  { id: "ember", name: "Ember", base: rgb(10235682), finish: "metallic", price: 520 },
  { id: "sunset", name: "Sunset Orange", base: rgb(14711338), finish: "solid", price: 540 },
  { id: "mustard", name: "Mustard", base: rgb(13673011), finish: "solid", price: 500 },
  { id: "moss", name: "Moss", base: rgb(5139260), finish: "solid", price: 460 },
  { id: "teal", name: "Harbor Teal", base: rgb(2849407), finish: "metallic", price: 580 },
  { id: "cobalt", name: "Cobalt", base: rgb(2837654), finish: "metallic", price: 600 },
  { id: "lilac", name: "Lilac", base: rgb(9272256), finish: "pearl", price: 760 },
  { id: "rose", name: "Dust Rose", base: rgb(12618388), finish: "pearl", price: 760 },
  { id: "cream", name: "Cream", base: rgb(14997428), finish: "solid", price: 420 },
  { id: "bronze_paint", name: "Bronze", base: rgb(9069876), finish: "metallic", price: 700 },
  { id: "jade", name: "Jade", base: rgb(3115612), finish: "pearl", price: 820, unlock: { kind: "category", value: 3 } },
  { id: "oxblood", name: "Oxblood", base: rgb(6168354), finish: "metallic", price: 880, unlock: { kind: "category", value: 3 } },
  { id: "neon_lime", name: "Neon Lime", base: rgb(11065402), finish: "solid", price: 980, unlock: { kind: "region", value: "nightDistrict" } },
  { id: "neon_pink", name: "Neon Pink", base: rgb(15222170), finish: "solid", price: 980, unlock: { kind: "region", value: "nightDistrict" } },
  { id: "chrome", name: "Polished Chrome", base: rgb(12897494), finish: "chrome", price: 2400, unlock: { kind: "category", value: 5 } },
  { id: "void", name: "Void Black", base: rgb(1316380), finish: "pearl", price: 2200, unlock: { kind: "category", value: 5 } }
];
var PAINT_BY_ID = new Map(PAINTS.map((p) => [p.id, p]));
var paintById = (id) => PAINT_BY_ID.get(id) ?? PAINTS[0];
function paintRamp(id) {
  const p = paintById(id);
  const r = ramp5(p.base);
  switch (p.finish) {
    case "matte":
      return [r[0], r[1], r[2], mix(r[2], r[3], 0.45), mix(r[2], r[3], 0.7)];
    case "metallic":
      return [r[0], r[1], r[2], shade(r[3], 0.1), shade(r[4], 0.22)];
    case "pearl":
      return [
        mix(r[0], rgb(2764650), 0.3),
        mix(r[1], rgb(3818624), 0.18),
        r[2],
        mix(r[3], rgb(16767400), 0.24),
        mix(r[4], rgb(16773328), 0.4)
      ];
    case "chrome":
      return [rgb(2106412), rgb(4870750), rgb(10134706), rgb(14213354), rgb(16777215)];
    default:
      return r;
  }
}

// game/src/pixel.js
function makeCanvas(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, w | 0);
  canvas.height = Math.max(1, h | 0);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}
var PixelBuffer = class _PixelBuffer {
  constructor(w, h) {
    this.w = w | 0;
    this.h = h | 0;
    this.data = new Uint8ClampedArray(this.w * this.h * 4);
  }
  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  set(x, y, c, a = 255) {
    x |= 0;
    y |= 0;
    if (!this.inside(x, y)) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = a;
  }
  blend(x, y, c, a) {
    x |= 0;
    y |= 0;
    if (!this.inside(x, y) || a <= 0) return;
    const i = (y * this.w + x) * 4;
    const sa = clamp01(a);
    const da = this.data[i + 3] / 255;
    const out2 = sa + da * (1 - sa);
    if (out2 <= 0) return;
    this.data[i] = (c[0] * sa + this.data[i] * da * (1 - sa)) / out2;
    this.data[i + 1] = (c[1] * sa + this.data[i + 1] * da * (1 - sa)) / out2;
    this.data[i + 2] = (c[2] * sa + this.data[i + 2] * da * (1 - sa)) / out2;
    this.data[i + 3] = out2 * 255;
  }
  alphaAt(x, y) {
    if (!this.inside(x, y)) return 0;
    return this.data[((y | 0) * this.w + (x | 0)) * 4 + 3];
  }
  colourAt(x, y) {
    const i = ((y | 0) * this.w + (x | 0)) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }
  clear() {
    this.data.fill(0);
  }
  fill(c, a = 255) {
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = c[0];
      this.data[i + 1] = c[1];
      this.data[i + 2] = c[2];
      this.data[i + 3] = a;
    }
  }
  rect(x, y, w, h, c, a = 1) {
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.w, (x | 0) + (w | 0)), y1 = Math.min(this.h, (y | 0) + (h | 0));
    for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
      if (a >= 1) this.set(px, py, c);
      else this.blend(px, py, c, a);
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
    for (let x = lo; x <= hi; x++) {
      if (a >= 1) this.set(x, y, c);
      else this.blend(x, y, c, a);
    }
  }
  vline(x, y0, y1, c, a = 1) {
    const lo = Math.min(y0, y1) | 0, hi = Math.max(y0, y1) | 0;
    for (let y = lo; y <= hi; y++) {
      if (a >= 1) this.set(x, y, c);
      else this.blend(x, y, c, a);
    }
  }
  line(x0, y0, x1, y1, c, a = 1) {
    let x = x0 | 0, y = y0 | 0;
    const ex = x1 | 0, ey = y1 | 0;
    const dx = Math.abs(ex - x), dy = -Math.abs(ey - y);
    const sx = x < ex ? 1 : -1, sy = y < ey ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 4096; guard++) {
      if (a >= 1) this.set(x, y, c);
      else this.blend(x, y, c, a);
      if (x === ex && y === ey) break;
      const e2 = err * 2;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }
  ellipse(cx, cy, rx, ry, c, a = 1) {
    if (rx <= 0 || ry <= 0) return;
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - y * y / (ry * ry);
      if (t < 0) continue;
      const w = Math.round(rx * Math.sqrt(t));
      this.hline(cx - w, cx + w, cy + y, c, a);
    }
  }
  ellipseOutline(cx, cy, rx, ry, c, a = 1) {
    const steps = Math.max(12, Math.round((rx + ry) * 2));
    let px = cx + rx, py = cy;
    for (let i = 1; i <= steps; i++) {
      const ang = i / steps * Math.PI * 2;
      const nx = cx + Math.cos(ang) * rx;
      const ny = cy + Math.sin(ang) * ry;
      this.line(px, py, nx, ny, c, a);
      px = nx;
      py = ny;
    }
  }
  circle(cx, cy, r, c, a = 1) {
    this.ellipse(cx, cy, r, r, c, a);
  }
  polygon(pts, c, a = 1) {
    let minY = Infinity, maxY = -Infinity;
    for (let i = 1; i < pts.length; i += 2) {
      minY = Math.min(minY, pts[i]);
      maxY = Math.max(maxY, pts[i]);
    }
    minY = Math.max(0, Math.floor(minY));
    maxY = Math.min(this.h - 1, Math.ceil(maxY));
    const xs = [];
    for (let y = minY; y <= maxY; y++) {
      xs.length = 0;
      for (let i = 0; i < pts.length; i += 2) {
        const ax = pts[i], ay = pts[i + 1];
        const j = (i + 2) % pts.length;
        const bx = pts[j], by = pts[j + 1];
        if (ay <= y && by > y || by <= y && ay > y) {
          xs.push(ax + (y - ay) / (by - ay) * (bx - ax));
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
    const at = (x, y) => x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : copy[(y * this.w + x) * 4 + 3];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (at(x, y) < 128) continue;
      if (at(x - 1, y) < 128 || at(x, y - 1) < 128) this.blend(x, y, c, strength);
    }
  }
  outline(c, diagonal = false) {
    const copy = new Uint8ClampedArray(this.data);
    const at = (x, y) => x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : copy[(y * this.w + x) * 4 + 3];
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
    const out2 = new _PixelBuffer(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4;
      const j = (y * this.w + (this.w - 1 - x)) * 4;
      out2.data[j] = this.data[i];
      out2.data[j + 1] = this.data[i + 1];
      out2.data[j + 2] = this.data[i + 2];
      out2.data[j + 3] = this.data[i + 3];
    }
    return out2;
  }
  /** Nearest-neighbour upscale: keeps the pixels crisp at any whole factor. */
  scaled(k) {
    const f = Math.max(1, Math.round(k));
    if (f === 1) return this;
    const out2 = new _PixelBuffer(this.w * f, this.h * f);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4;
      if (!this.data[i + 3]) continue;
      const c = [this.data[i], this.data[i + 1], this.data[i + 2]];
      const a = this.data[i + 3];
      for (let j = 0; j < f; j++) for (let k2 = 0; k2 < f; k2++) out2.set(x * f + k2, y * f + j, c, a);
    }
    return out2;
  }
  rotated(angle, outW, outH) {
    const w = outW || this.w, h = outH || this.h;
    const out2 = new _PixelBuffer(w, h);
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
      out2.set(x, y, [this.data[i], this.data[i + 1], this.data[i + 2]], this.data[i + 3]);
    }
    return out2;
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
    const out2 = new _PixelBuffer(w, h);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      if (!this.inside(x + px, y + py)) continue;
      const i = ((y + py) * this.w + (x + px)) * 4;
      out2.data[py * w * 4 + px * 4] = this.data[i];
      out2.data[py * w * 4 + px * 4 + 1] = this.data[i + 1];
      out2.data[py * w * 4 + px * 4 + 2] = this.data[i + 2];
      out2.data[py * w * 4 + px * 4 + 3] = this.data[i + 3];
    }
    return out2;
  }
  toCanvas() {
    const { canvas, ctx } = makeCanvas(this.w, this.h);
    ctx.putImageData(new ImageData(this.data, this.w, this.h), 0, 0);
    return canvas;
  }
};

// game/src/art/cars.js
var CAR_ANGLES = 64;
var SIL = {
  hatch: {
    len: 38,
    wide: 18,
    cabin: [0.3, 0.72],
    axles: [0.22, 0.78],
    roof: 0.78,
    profile: [0.48, 0.8, 0.94, 1, 1, 1, 0.99, 0.96, 0.88, 0.62],
    tall: 0.92,
    shape: "wedge",
    lamp: "round",
    tail: "tall",
    nose: 0.5
  },
  coupe: {
    len: 44,
    wide: 18,
    cabin: [0.34, 0.7],
    axles: [0.2, 0.8],
    roof: 0.74,
    profile: [0.36, 0.72, 0.9, 0.99, 1, 1, 0.98, 0.92, 0.8, 0.52],
    tall: 0.8,
    shape: "wedge",
    lamp: "rect",
    tail: "wide",
    nose: 0.38
  },
  sedan: {
    len: 50,
    wide: 19,
    cabin: [0.32, 0.68],
    axles: [0.2, 0.8],
    roof: 0.76,
    profile: [0.44, 0.78, 0.92, 0.99, 1, 1, 0.99, 0.94, 0.84, 0.56],
    tall: 0.82,
    shape: "wedge",
    lamp: "rect",
    tail: "wide",
    nose: 0.46
  },
  sports: {
    len: 46,
    wide: 20,
    cabin: [0.38, 0.72],
    axles: [0.21, 0.8],
    roof: 0.7,
    profile: [0.3, 0.66, 0.88, 0.98, 1, 1, 0.99, 0.95, 0.86, 0.5],
    tall: 0.72,
    shape: "wedge",
    lamp: "slim",
    tail: "strip",
    nose: 0.3
  },
  muscle: {
    len: 50,
    wide: 21,
    cabin: [0.36, 0.68],
    axles: [0.19, 0.81],
    roof: 0.74,
    profile: [0.46, 0.84, 0.96, 1, 1, 1, 1, 0.97, 0.9, 0.6],
    tall: 0.78,
    shape: "wedge",
    lamp: "quad",
    tail: "quad",
    nose: 0.48
  },
  targa: {
    len: 44,
    wide: 19,
    cabin: [0.4, 0.76],
    axles: [0.22, 0.8],
    roof: 0.72,
    profile: [0.34, 0.68, 0.86, 0.96, 1, 1, 1, 0.98, 0.92, 0.58],
    tall: 0.74,
    shape: "wedge",
    lamp: "round",
    tail: "strip",
    nose: 0.34
  },
  supercar: {
    len: 48,
    wide: 22,
    cabin: [0.4, 0.7],
    axles: [0.2, 0.82],
    roof: 0.64,
    profile: [0.26, 0.6, 0.84, 0.96, 1, 1, 1, 0.96, 0.84, 0.44],
    tall: 0.62,
    shape: "wedge",
    lamp: "slim",
    tail: "strip",
    nose: 0.24
  },
  hyper: {
    len: 50,
    wide: 23,
    cabin: [0.42, 0.7],
    axles: [0.2, 0.83],
    roof: 0.6,
    profile: [0.22, 0.56, 0.82, 0.96, 1, 1, 1, 0.95, 0.8, 0.4],
    tall: 0.58,
    shape: "wedge",
    lamp: "slim",
    tail: "strip",
    nose: 0.2
  },
  proto: {
    len: 52,
    wide: 24,
    cabin: [0.44, 0.68],
    axles: [0.19, 0.84],
    roof: 0.56,
    profile: [0.2, 0.52, 0.78, 0.94, 1, 1, 1, 0.94, 0.76, 0.36],
    tall: 0.54,
    shape: "wedge",
    lamp: "slim",
    tail: "strip",
    nose: 0.18
  },
  offroad: {
    len: 44,
    wide: 20,
    cabin: [0.3, 0.7],
    axles: [0.21, 0.79],
    roof: 0.86,
    profile: [0.56, 0.86, 0.96, 1, 1, 1, 1, 0.98, 0.92, 0.66],
    tall: 1.04,
    shape: "box",
    lamp: "round",
    tail: "tall",
    nose: 0.58
  },
  van: {
    len: 50,
    wide: 20,
    cabin: [0.16, 0.44],
    axles: [0.2, 0.8],
    roof: 0.92,
    profile: [0.6, 0.92, 1, 1, 1, 1, 1, 1, 0.98, 0.78],
    tall: 1.26,
    shape: "box",
    lamp: "rect",
    tail: "tall",
    nose: 0.62
  },
  cityCar: {
    len: 34,
    wide: 17,
    cabin: [0.28, 0.74],
    axles: [0.22, 0.78],
    roof: 0.8,
    profile: [0.52, 0.84, 0.96, 1, 1, 1, 0.99, 0.95, 0.88, 0.62],
    tall: 0.96,
    shape: "wedge",
    lamp: "round",
    tail: "tall",
    nose: 0.54
  },
  taxi: {
    len: 48,
    wide: 19,
    cabin: [0.3, 0.68],
    axles: [0.2, 0.8],
    roof: 0.78,
    profile: [0.46, 0.8, 0.94, 1, 1, 1, 0.99, 0.94, 0.86, 0.58],
    tall: 0.86,
    shape: "wedge",
    lamp: "rect",
    tail: "wide",
    nose: 0.48,
    sign: true
  },
  truck: {
    len: 68,
    wide: 24,
    cabin: [0.06, 0.3],
    axles: [0.16, 0.86],
    roof: 0.96,
    profile: [0.66, 0.96, 1, 1, 1, 1, 1, 1, 1, 0.88],
    tall: 1.34,
    shape: "box",
    lamp: "rect",
    tail: "tall",
    nose: 0.7
  },
  bus: {
    len: 78,
    wide: 25,
    cabin: [0.04, 0.22],
    axles: [0.14, 0.88],
    roof: 1,
    profile: [0.78, 0.98, 1, 1, 1, 1, 1, 1, 1, 0.92],
    tall: 1.44,
    shape: "box",
    lamp: "rect",
    tail: "tall",
    nose: 0.8
  }
};
var SILHOUETTES = Object.keys(SIL);
var silhouette = (id) => SIL[id] ?? SIL.coupe;
function defaultAppearance() {
  return {
    paint: "primer",
    paintSecondary: "graphite",
    wheel: "steel",
    spoiler: "none",
    bumper: "stock",
    exhaust: "stock",
    decal: "none",
    lights: "stock",
    tint: 0.35
  };
}
function cleanBlemish() {
  return { dirt: 0, rust: 0, dentFront: 0, dentRear: 0, dentLeft: 0, dentRight: 0, glass: 0 };
}
function blemishKey(b) {
  const q = (v) => Math.round(clamp01(v ?? 0) * 4);
  return `${q(b.dirt)}${q(b.rust)}${q(b.dentFront)}${q(b.dentRear)}${q(b.dentLeft)}${q(b.dentRight)}${q(b.glass)}`;
}
function appearanceKey(a) {
  return [a.paint, a.paintSecondary, a.wheel, a.spoiler, a.bumper, a.exhaust, a.decal, a.lights, (a.tint ?? 0).toFixed(2)].join("_");
}
function halfAt(sil, t) {
  const p = sil.profile;
  const f = clamp01(t) * (p.length - 1);
  const i = Math.floor(f);
  const k = f - i;
  return lerp(p[i], p[Math.min(p.length - 1, i + 1)], k) * (sil.wide / 2);
}
var WHEEL_COLOUR = {
  steel: [rgb(3817288), rgb(6976128)],
  hubcap: [rgb(3817288), rgb(12107980)],
  fivespoke: [rgb(3027770), rgb(11055808)],
  mesh: [rgb(2764340), rgb(9279140)],
  spoke10: [rgb(3027770), rgb(12765910)],
  deepdish: [rgb(2764340), rgb(13939802)],
  split: [rgb(2764340), rgb(14476526)],
  turbofan: [rgb(3159356), rgb(10134706)],
  blade: [rgb(2369582), rgb(14739182)],
  race: [rgb(2237996), rgb(16757575)]
};
var LAMP_WARM = rgb(16773312);
var LAMP_COOL = rgb(14478591);
var TAIL_RED = rgb(16732240);
function paintCar(silId, app, blem, variant) {
  const sil = silhouette(silId);
  const L = sil.len;
  const W = sil.wide;
  const pad = 10;
  const day = new PixelBuffer(L + pad * 2, W + pad * 2);
  const lamps = new PixelBuffer(day.w, day.h);
  const brake = new PixelBuffer(day.w, day.h);
  const rng = new Rng(`${silId}:${appearanceKey(app)}:${variant}`);
  const body = paintRamp(app.paint);
  const second = paintRamp(app.paintSecondary ?? app.paint);
  const cx0 = pad;
  const cy = pad + W / 2;
  const [tyreCol, rimCol] = WHEEL_COLOUR[app.wheel] ?? WHEEL_COLOUR.steel;
  const wheelR = Math.max(3, Math.round(W * 0.17));
  const wheelW = Math.max(5, Math.round(L * 0.11));
  for (const ax of sil.axles) {
    const px = cx0 + ax * L;
    for (const side of [-1, 1]) {
      const bodyHalf = halfAt(sil, ax);
      const py = cy + side * Math.max(wheelR * 0.6, Math.min(W / 2 - wheelR * 0.5, bodyHalf - wheelR * 0.35));
      day.roundRect(Math.round(px - wheelW / 2), Math.round(py - wheelR), wheelW, wheelR * 2, 1, tyreCol);
      day.rect(Math.round(px - wheelW / 2) + 1, Math.round(py - 1), Math.max(1, wheelW - 2), 2, shade(rimCol, -0.45));
    }
  }
  for (let i = 0; i < L; i++) {
    const t = i / (L - 1);
    const half = halfAt(sil, t);
    const x = cx0 + i;
    for (let j = -Math.round(half); j <= Math.round(half); j++) {
      const edge = Math.abs(j) / Math.max(1, half);
      let col = edge > 0.93 ? body[0] : edge > 0.78 ? body[1] : edge > 0.52 ? body[2] : edge > 0.3 ? body[3] : body[2];
      if (t < 0.08 || t > 0.94) col = mix(col, body[1], 0.5);
      day.set(x, Math.round(cy + j), col);
    }
  }
  for (let i = 2; i < L - 2; i++) {
    const half = halfAt(sil, i / (L - 1));
    if (half < 3) continue;
    day.set(cx0 + i, Math.round(cy - half * 0.46), body[4]);
  }
  if (app.bumper === "splitter" || app.bumper === "aggressive") {
    const half = halfAt(sil, 0.02);
    day.rect(cx0 - 2, Math.round(cy - half), 3, Math.round(half * 2), shade(body[1], -0.2));
  }
  if (app.bumper === "rally") {
    const half = halfAt(sil, 0.06);
    day.rect(cx0 - 1, Math.round(cy - half * 0.8), 2, Math.round(half * 1.6), rgb(9279140));
  }
  const tint = clamp01(app.tint ?? 0.35);
  const glassBase = mix(rgb(8366284), rgb(1119775), tint);
  const [c0, c1] = sil.cabin;
  for (let i = 0; i < L; i++) {
    const t = i / (L - 1);
    if (t < c0 || t > c1) continue;
    const half = halfAt(sil, t) * sil.roof;
    const u = (t - c0) / Math.max(1e-3, c1 - c0);
    const x = cx0 + i;
    const isRoof = u > 0.26 && u < 0.74;
    for (let j = -Math.round(half); j <= Math.round(half); j++) {
      const edge = Math.abs(j) / Math.max(1, half);
      if (isRoof) {
        day.set(x, Math.round(cy + j), app.decal === "works" ? second[2] : body[edge > 0.7 ? 1 : edge > 0.35 ? 2 : 3]);
      } else {
        day.set(x, Math.round(cy + j), edge > 0.82 ? shade(glassBase, -0.35) : edge > 0.5 ? glassBase : shade(glassBase, 0.18));
      }
    }
    if (Math.abs(u - 0.26) < 0.025 || Math.abs(u - 0.74) < 0.025) {
      for (let j = -Math.round(half); j <= Math.round(half); j++) day.set(x, Math.round(cy + j), body[1]);
    }
  }
  paintDecal(day, app.decal, sil, cx0, cy, L, W, second);
  if (app.spoiler && app.spoiler !== "none") {
    const t = app.spoiler === "lip" ? 0.95 : 0.92;
    const half = halfAt(sil, t);
    const sx = Math.round(cx0 + t * L);
    const height = app.spoiler === "lip" ? 1 : app.spoiler === "ducktail" ? 2 : 3;
    const big = app.spoiler === "gt" || app.spoiler === "active";
    const span = big ? half * 1.18 : half;
    day.rect(sx, Math.round(cy - span), height, Math.round(span * 2), shade(body[1], -0.1));
    if (big) {
      day.rect(sx - 1, Math.round(cy - span), height + 2, 2, body[0]);
      day.rect(sx - 1, Math.round(cy + span - 1), height + 2, 2, body[0]);
    }
  }
  if (app.exhaust && app.exhaust !== "stock") {
    const pipes = app.exhaust === "quad" ? 4 : app.exhaust === "dual" ? 2 : 1;
    for (let k = 0; k < pipes; k++) {
      const off = (k - (pipes - 1) / 2) * 3;
      day.rect(cx0 + L - 1, Math.round(cy + off) - 1, 2, 2, rgb(10134706));
    }
  }
  paintLamps(day, lamps, brake, sil, cx0, cy, L, app.lights === "xenon" ? LAMP_COOL : LAMP_WARM);
  if (app.lights === "underglow") {
    const half = halfAt(sil, 0.5);
    for (let i = 4; i < L - 4; i += 2) {
      lamps.set(cx0 + i, Math.round(cy - half - 1), rgb(10775541), 150);
      lamps.set(cx0 + i, Math.round(cy + half + 1), rgb(10775541), 150);
    }
  }
  if (sil.sign) {
    day.rect(Math.round(cx0 + L * 0.44), Math.round(cy - 3), 5, 6, rgb(15254345));
    lamps.rect(Math.round(cx0 + L * 0.44), Math.round(cy - 3), 5, 6, rgb(15254345), 180);
  }
  paintWear(day, blem, sil, cx0, cy, L, W, rng);
  day.innerShade(rgb(329484), 0.3);
  day.outline(rgb(658708));
  return { day, lamps, brake };
}
function paintDecal(buf, decal, sil, cx0, cy, L, W, second) {
  if (!decal || decal === "none") return;
  const col = second[3];
  if (decal === "stripes") {
    for (const off of [-2, 2]) for (let i = 2; i < L - 2; i++) buf.set(cx0 + i, Math.round(cy + off), col);
  } else if (decal === "racing") {
    for (const side of [-1, 1]) {
      const y = Math.round(cy + side * (W * 0.3));
      const x = Math.round(cx0 + L * 0.5);
      buf.circle(x, y, 3, rgb(15791354));
      buf.rect(x - 1, y - 1, 2, 2, rgb(1316895));
    }
  } else if (decal === "flames") {
    for (let i = 2; i < L * 0.5; i++) {
      const t = i / (L * 0.5);
      const spread = Math.round((1 - t) * W * 0.3);
      for (let j = -spread; j <= spread; j += 2) buf.set(cx0 + i, Math.round(cy + j), mix(rgb(16747050), rgb(16769126), t));
    }
  } else if (decal === "checker") {
    for (let i = Math.round(L * 0.42); i < L * 0.58; i++) {
      for (let j = -Math.round(W * 0.42); j <= W * 0.42; j++) {
        if (((i >> 1) + (j >> 1)) % 2 === 0) buf.set(cx0 + i, Math.round(cy + j), rgb(15265527));
      }
    }
  } else if (decal === "works") {
    for (let i = 3; i < L - 3; i++) {
      const t = i / L;
      if (t < 0.2 || t > 0.8) continue;
      buf.set(cx0 + i, Math.round(cy - W * 0.34), col);
      buf.set(cx0 + i, Math.round(cy + W * 0.34), col);
    }
  }
}
function paintLamps(day, lamps, brake, sil, cx0, cy, L, headCol) {
  const noseHalf = halfAt(sil, 0.03);
  const tailHalf = halfAt(sil, 0.97);
  const place = (x, y, w, h) => {
    day.rect(x, y, w, h, headCol);
    lamps.rect(x, y, w, h, headCol, 220);
  };
  if (sil.lamp === "round") {
    for (const side of [-1, 1]) place(cx0 + 1, Math.round(cy + side * noseHalf * 0.55) - 1, 2, 3);
  } else if (sil.lamp === "slim") {
    for (const side of [-1, 1]) place(cx0 + 1, Math.round(cy + side * noseHalf * 0.6) - 1, 3, 2);
  } else if (sil.lamp === "quad") {
    for (const side of [-1, 1]) for (const k of [0.38, 0.72]) place(cx0 + 1, Math.round(cy + side * noseHalf * k) - 1, 2, 2);
  } else {
    for (const side of [-1, 1]) place(cx0 + 1, Math.round(cy + side * noseHalf * 0.58) - 1, 3, 3);
  }
  const tailDim = shade(TAIL_RED, -0.45);
  if (sil.tail === "strip") {
    const y0 = Math.round(cy - tailHalf * 0.72);
    const y1 = Math.round(cy + tailHalf * 0.72);
    const hh = Math.max(1, y1 - y0);
    day.rect(cx0 + L - 3, y0, 2, hh, tailDim);
    lamps.rect(cx0 + L - 3, y0, 2, hh, TAIL_RED, 150);
    brake.rect(cx0 + L - 3, y0, 2, hh, TAIL_RED, 255);
  } else {
    const count = sil.tail === "quad" ? 2 : 1;
    for (const side of [-1, 1]) {
      for (let k = 0; k < count; k++) {
        const f = count === 1 ? 0.6 : 0.42 + k * 0.38;
        const y = Math.round(cy + side * tailHalf * f) - 1;
        const hh = sil.tail === "tall" ? 4 : 2;
        day.rect(cx0 + L - 3, y, 2, hh, tailDim);
        lamps.rect(cx0 + L - 3, y, 2, hh, TAIL_RED, 150);
        brake.rect(cx0 + L - 3, y, 2, hh, TAIL_RED, 255);
      }
    }
  }
}
function paintWear(buf, blem, sil, cx0, cy, L, W, rng) {
  const b = blem ?? cleanBlemish();
  if (b.dirt > 0.02) {
    const count = Math.round(b.dirt * L * W * 0.16);
    for (let i = 0; i < count; i++) {
      const t = rng.next();
      const half = halfAt(sil, t);
      const y = Math.round(cy + rng.spread(half));
      if (Math.abs(y - cy) < half * 0.45 && rng.chance(0.7)) continue;
      buf.blend(Math.round(cx0 + t * L), y, rgb(4866358), 0.18 + rng.next() * 0.3);
    }
  }
  if (b.rust > 0.02) {
    for (let k = 0; k < Math.round(b.rust * 8); k++) {
      const t = rng.range(0.05, 0.95);
      const half = halfAt(sil, t);
      const x = Math.round(cx0 + t * L);
      const y = Math.round(cy + (rng.chance(0.5) ? -1 : 1) * half * rng.range(0.7, 0.98));
      const r = 1 + Math.round(rng.next() * 2);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        buf.blend(x + dx, y + dy, rgb(9065264), 0.35 + rng.next() * 0.45);
      }
    }
  }
  const dent = (t0, t1, side, amount) => {
    if (amount < 0.05) return;
    for (let i = 0; i < Math.round(amount * 26); i++) {
      const t = rng.range(t0, t1);
      const half = halfAt(sil, t);
      const x = Math.round(cx0 + t * L);
      const y = Math.round(cy + (side === 0 ? rng.spread(half) : side * half * rng.range(0.4, 1)));
      buf.blend(x, y, rgb(2764600), 0.3 + rng.next() * 0.5);
      if (rng.chance(amount * 0.5)) buf.set(x, y + (rng.chance(0.5) ? 1 : -1), rgb(1711654));
    }
  };
  dent(0, 0.22, 0, b.dentFront);
  dent(0.78, 1, 0, b.dentRear);
  dent(0.2, 0.8, -1, b.dentLeft);
  dent(0.2, 0.8, 1, b.dentRight);
  if (b.glass > 0.1) {
    const [c0, c1] = sil.cabin;
    for (let i = 0; i < Math.round(b.glass * 5); i++) {
      const t = rng.range(c0, c1);
      const x = Math.round(cx0 + t * L);
      const y = Math.round(cy + rng.spread(W * 0.3));
      buf.line(x, y, x + Math.round(rng.spread(5)), y + Math.round(rng.spread(4)), rgb(14213870), 0.75);
    }
  }
}
var sheetCache = /* @__PURE__ */ new Map();
var sideCache = /* @__PURE__ */ new Map();
function getCarSheet(silId, app, blem, variant = 0) {
  const key = `${silId}|${appearanceKey(app)}|${blemishKey(blem ?? cleanBlemish())}|${variant}`;
  const hit = sheetCache.get(key);
  if (hit) return hit;
  const { day, lamps, brake } = paintCar(silId, app, blem ?? cleanBlemish(), variant);
  const cell2 = Math.ceil(Math.hypot(day.w, day.h)) + 2;
  const strip = new PixelBuffer(cell2 * CAR_ANGLES, cell2);
  const lampStrip = new PixelBuffer(cell2 * CAR_ANGLES, cell2);
  const brakeStrip = new PixelBuffer(cell2 * CAR_ANGLES, cell2);
  for (let a = 0; a < CAR_ANGLES; a++) {
    const angle = a / CAR_ANGLES * TAU;
    strip.blit(day.rotated(angle, cell2, cell2), a * cell2, 0);
    lampStrip.blit(lamps.rotated(angle, cell2, cell2), a * cell2, 0);
    brakeStrip.blit(brake.rotated(angle, cell2, cell2), a * cell2, 0);
  }
  const sil = silhouette(silId);
  const built = {
    sheet: strip.toCanvas(),
    lights: lampStrip.toCanvas(),
    brake: brakeStrip.toCanvas(),
    cell: cell2,
    lengthPx: sil.len,
    widthPx: sil.wide
  };
  sheetCache.set(key, built);
  if (sheetCache.size > 70) sheetCache.delete(sheetCache.keys().next().value);
  return built;
}
function getCarSide(silId, app, blem, scale = 2) {
  const b = blem ?? cleanBlemish();
  const key = `${silId}|${appearanceKey(app)}|${blemishKey(b)}|${scale}`;
  const hit = sideCache.get(key);
  if (hit) return hit;
  const sil = silhouette(silId);
  const L = sil.len;
  const H = Math.round(sil.wide * (sil.tall ?? 0.86));
  const buf = new PixelBuffer(L + 4, H + 8);
  const body = paintRamp(app.paint);
  const second = paintRamp(app.paintSecondary ?? app.paint);
  const rng = new Rng(`${silId}side${appearanceKey(app)}`);
  const baseY = H + 3;
  const x0 = 2;
  const [c0, c1] = sil.cabin;
  const roofTop = baseY - H;
  const beltY = baseY - Math.round(H * (sil.shape === "box" ? 0.62 : 0.52));
  const roofY = sil.shape === "box" ? roofTop + 1 : roofTop + Math.round(H * (1 - sil.roof) * 0.5);
  const boxy = sil.shape === "box";
  const topAt = (t) => {
    if (boxy) {
      if (t < 0.04) return roofY + H * 0.22;
      if (t < 0.12) return lerp(roofY + H * 0.22, roofY, clamp01((t - 0.04) / 0.08));
      if (t < 0.96) return roofY;
      return lerp(roofY, roofY + H * 0.06, clamp01((t - 0.96) / 0.04));
    }
    if (t < sil.nose * 0.4) return beltY + H * 0.1;
    if (t < c0) return lerp(beltY + H * 0.06, roofY, clamp01((t - sil.nose * 0.4) / Math.max(0.01, c0 - sil.nose * 0.4)));
    if (t <= c1) return roofY;
    return lerp(roofY, beltY + H * 0.04, clamp01((t - c1) / Math.max(0.01, 1 - c1)));
  };
  for (let i = 0; i < L; i++) {
    const t = i / (L - 1);
    const top = Math.round(topAt(t));
    for (let y = top; y < baseY - 1; y++) {
      const v = (y - top) / Math.max(1, baseY - 1 - top);
      buf.set(x0 + i, y, v < 0.12 ? body[3] : v < 0.82 ? body[2] : body[1]);
    }
    buf.set(x0 + i, baseY - 2, body[0]);
  }
  const tint = clamp01(app.tint ?? 0.35);
  const glassBase = mix(rgb(8366284), rgb(1119775), tint);
  for (let i = 0; i < L; i++) {
    const t = i / (L - 1);
    if (t < c0 - 0.02 || t > c1 + 0.02) continue;
    const top = Math.round(topAt(t)) + 1;
    for (let y = top; y < beltY - 1; y++) buf.set(x0 + i, y, y < top + 2 ? shade(glassBase, 0.2) : glassBase);
  }
  for (let i = 2; i < L - 2; i++) buf.set(x0 + i, beltY, body[4]);
  const doorX = Math.round(x0 + L * (c0 + c1) / 2);
  for (let y = Math.round(topAt((c0 + c1) / 2)) + 2; y < baseY - 3; y++) buf.set(doorX, y, body[1]);
  const [tyreCol, rimCol] = WHEEL_COLOUR[app.wheel] ?? WHEEL_COLOUR.steel;
  const wr = Math.max(3, Math.min(Math.round(H * 0.3), Math.round(sil.wide * 0.26)));
  for (const ax of sil.axles) {
    const wx = Math.round(x0 + ax * L);
    for (let dx = -wr - 1; dx <= wr + 1; dx++) {
      const dy = Math.round(Math.sqrt(Math.max(0, (wr + 1) * (wr + 1) - dx * dx)));
      for (let y = baseY - 2 - dy; y < baseY - 1; y++) buf.set(wx + dx, y, rgb(1316637));
    }
    const wy = baseY - 2 - Math.round(wr * 0.1);
    buf.circle(wx, wy, wr, tyreCol);
    buf.circle(wx, wy, Math.max(1, wr - 2), rimCol);
    buf.circle(wx, wy, Math.max(1, wr - 4), shade(rimCol, -0.35));
  }
  buf.rect(x0, beltY - 1, 2, 3, app.lights === "xenon" ? LAMP_COOL : LAMP_WARM);
  buf.rect(x0 + L - 2, beltY - 1, 2, 3, TAIL_RED);
  if (app.spoiler && app.spoiler !== "none") {
    const lift = app.spoiler === "lip" ? 1 : app.spoiler === "ducktail" ? 2 : 4;
    const sx = x0 + L - 3;
    buf.rect(sx - 3, Math.round(topAt(0.97)) - lift, 6, 2, shade(body[1], -0.1));
    if (lift > 2) buf.rect(sx, Math.round(topAt(0.97)) - lift, 1, lift, body[1]);
  }
  if (app.decal === "stripes") for (let i = 2; i < L - 2; i++) buf.set(x0 + i, beltY + 2, second[3]);
  if (app.decal === "racing") buf.circle(Math.round(x0 + L * 0.5), beltY + Math.round(H * 0.18), 3, rgb(15791354));
  if (b.rust > 0.05) {
    for (let i = 0; i < Math.round(b.rust * 30); i++) {
      buf.blend(x0 + Math.round(rng.range(2, L - 2)), Math.round(rng.range(beltY + 1, baseY - 3)), rgb(9065264), 0.4 + rng.next() * 0.4);
    }
  }
  if (b.dirt > 0.05) {
    for (let i = 0; i < Math.round(b.dirt * 50); i++) {
      buf.blend(x0 + Math.round(rng.range(1, L - 1)), Math.round(rng.range(baseY - H * 0.4, baseY - 2)), rgb(4866358), 0.2 + rng.next() * 0.3);
    }
  }
  const dents = (b.dentFront + b.dentRear + b.dentLeft + b.dentRight) / 4;
  if (dents > 0.05) {
    for (let i = 0; i < Math.round(dents * 24); i++) {
      buf.blend(x0 + Math.round(rng.range(1, L - 1)), Math.round(rng.range(beltY, baseY - 3)), rgb(2764600), 0.35 + rng.next() * 0.45);
    }
  }
  buf.outline(rgb(658708));
  const out2 = buf.scaled(scale).toCanvas();
  sideCache.set(key, out2);
  if (sideCache.size > 90) sideCache.delete(sideCache.keys().next().value);
  return out2;
}

// game/src/data/vehicles.js
function physics(o) {
  const p = {
    mass: o.mass,
    powerKw: o.kw,
    torqueNm: o.nm,
    drivetrain: o.dt,
    gripFront: o.gf,
    gripRear: o.gr,
    dragArea: o.drag,
    downforce: o.df ?? 0,
    rearBias: o.bias ?? 0.5,
    wheelbase: o.wb ?? 2.6,
    trackWidth: o.tw ?? 1.6,
    cgHeight: o.cg ?? 0.52,
    springRate: o.spring ?? 32e3,
    damping: o.damp ?? 0.42,
    maxSteer: o.steer ?? 0.52,
    steerSpeed: o.steerSpeed ?? 4.2,
    brakeForce: o.brake,
    brakeBias: o.brakeBias ?? 0.62,
    idleRpm: o.idle ?? 850,
    redlineRpm: o.redline,
    torquePeakRpm: o.tq ?? o.redline * 0.55,
    powerPeakRpm: o.pk ?? o.redline * 0.86,
    turbo: o.turbo ?? 0,
    turboLag: o.lag ?? 0.6,
    finalDrive: o.final ?? 3.9,
    gearRatios: o.gears,
    shiftTime: o.shiftTime ?? 0.22,
    wheelRadius: o.wheelR ?? 0.32,
    fuelCapacity: o.fuel,
    fuelBurn: o.burn,
    brakeWearRate: o.brakeWear,
    tyreWearScale: o.tyreWear ?? 1,
    nitroCapacity: o.nitro ?? 0,
    nitroBoost: o.nitroBoost ?? 0
  };
  p.shiftUpSpeeds = deriveShiftSpeeds(p);
  return p;
}
function deriveShiftSpeeds(p) {
  const shiftRpm = p.redlineRpm * 0.95;
  const out2 = [];
  for (let i = 0; i < p.gearRatios.length; i++) {
    const ratio = p.gearRatios[i] * p.finalDrive;
    const wheelRadS = shiftRpm * Math.PI * 2 / 60 / ratio;
    out2.push(wheelRadS * p.wheelRadius * 3.6);
  }
  return out2;
}
var V = [];
var add = (o) => {
  V.push(o);
  return o;
};
add({
  id: "sable_rs",
  make: "Vendel",
  model: "Sable RS",
  year: 1989,
  silhouette: "coupe",
  class: "starter",
  rarity: "common",
  price: 0,
  resale: 0.42,
  sound: "oldFour",
  heirloom: true,
  stock: { paint: "ember", wheel: "fivespoke", tint: 0.25 },
  availability: { kind: "story" },
  tags: ["classic", "light"],
  blurb: {
    en: "A late-eighties coupe your uncle kept running long past the point of sense. Thin steel, no assistance, and a willing little engine.",
    pt: "Um cup\xEA do fim dos anos oitenta que seu tio manteve vivo muito al\xE9m do razo\xE1vel. Chapa fina, nenhuma assist\xEAncia e um motorzinho voluntarioso."
  },
  note: { en: "Light and honest. It will tell you everything you do wrong.", pt: "Leve e honesto. Vai te contar cada erro que voc\xEA cometer." },
  physics: physics({
    mass: 980,
    kw: 61,
    nm: 118,
    dt: "rwd",
    gf: 1.02,
    gr: 1,
    drag: 0.74,
    bias: 0.49,
    brake: 9.4,
    redline: 6400,
    final: 4.66,
    gears: [3.3, 2, 1.38, 1, 0.82],
    fuel: 52,
    burn: 42e-4,
    brakeWear: 0.52,
    wheelR: 0.3,
    steer: 0.56
  })
});
add({
  id: "pelt_90",
  make: "Corran",
  model: "Pelt 90",
  year: 1994,
  silhouette: "hatch",
  class: "starter",
  rarity: "common",
  price: 7600,
  resale: 0.5,
  sound: "oldFour",
  stock: { paint: "harbor_white", wheel: "hubcap", tint: 0.2 },
  availability: { kind: "dealer", fromCategory: 0 },
  tags: ["hatch", "light", "fwd"],
  blurb: {
    en: "The cheapest way into Vale Harbor racing. Front-drive, under a tonne, and absolutely everywhere in this city.",
    pt: "O jeito mais barato de entrar nas corridas de Vale Harbor. Tra\xE7\xE3o dianteira, menos de uma tonelada, e espalhado por toda a cidade."
  },
  note: { en: "Understeers if you ask too much. Rewards a tidy line.", pt: "Sai de frente se voc\xEA exagerar. Premia a linha limpa." },
  physics: physics({
    mass: 910,
    kw: 52,
    nm: 102,
    dt: "fwd",
    gf: 1.04,
    gr: 0.96,
    drag: 0.7,
    bias: 0.4,
    brake: 9,
    redline: 6600,
    final: 5.07,
    gears: [3.45, 1.95, 1.3, 0.97, 0.78],
    fuel: 45,
    burn: 38e-4,
    brakeWear: 0.48,
    wheelR: 0.29,
    steer: 0.58
  })
});
add({
  id: "kerrow_van",
  make: "Harkin",
  model: "Kerrow Panel",
  year: 1991,
  silhouette: "van",
  class: "starter",
  rarity: "common",
  price: 9200,
  resale: 0.46,
  sound: "diesel",
  stock: { paint: "ash", wheel: "steel", tint: 0.3 },
  availability: { kind: "dealer", fromCategory: 0 },
  tags: ["heavy", "fwd", "oddball"],
  blurb: {
    en: "A works van someone lowered and lightened for a bet. It should not be quick and it is not, but it will not stop either.",
    pt: "Uma van de servi\xE7o que algu\xE9m rebaixou e aliviou numa aposta. N\xE3o deveria ser r\xE1pida e n\xE3o \xE9, mas tamb\xE9m n\xE3o para."
  },
  note: { en: "Heavy, tall and strangely stable. Brakes early.", pt: "Pesada, alta e estranhamente est\xE1vel. Freia cedo." },
  physics: physics({
    mass: 1340,
    kw: 54,
    nm: 168,
    dt: "fwd",
    gf: 0.98,
    gr: 0.9,
    drag: 0.96,
    bias: 0.42,
    brake: 8.6,
    redline: 4800,
    final: 4.41,
    gears: [3.9, 2.2, 1.4, 1, 0.8],
    fuel: 60,
    burn: 45e-4,
    brakeWear: 0.74,
    wheelR: 0.32,
    cg: 0.66,
    steer: 0.5
  })
});
add({
  id: "kaze",
  make: "Ishino",
  model: "Kaze GT",
  year: 1998,
  silhouette: "coupe",
  class: "street",
  rarity: "common",
  price: 21e3,
  resale: 0.55,
  sound: "four",
  stock: { paint: "cobalt", wheel: "mesh", spoiler: "lip", tint: 0.35 },
  availability: { kind: "dealer", fromCategory: 1 },
  tags: ["balanced", "rwd", "tuner"],
  blurb: {
    en: "The tuner default: rear drive, a strong block and a chassis that takes twice the power it left the factory with.",
    pt: "O padr\xE3o dos preparadores: tra\xE7\xE3o traseira, bloco forte e chassi que aguenta o dobro da pot\xEAncia de f\xE1brica."
  },
  note: { en: "Neutral and tunable. Learns whatever you teach it.", pt: "Neutro e ajust\xE1vel. Aprende o que voc\xEA ensinar." },
  physics: physics({
    mass: 1120,
    kw: 106,
    nm: 182,
    dt: "rwd",
    gf: 1.1,
    gr: 1.12,
    drag: 0.7,
    bias: 0.52,
    brake: 11.2,
    redline: 7600,
    final: 5.3,
    gears: [3.2, 2.08, 1.48, 1.14, 0.9, 0.74],
    fuel: 60,
    burn: 62e-4,
    brakeWear: 0.46,
    turbo: 0.22,
    lag: 0.5,
    nitro: 4,
    nitroBoost: 0.3
  })
});
add({
  id: "brack_gt",
  make: "Vendel",
  model: "Brack GT",
  year: 2001,
  silhouette: "sedan",
  class: "street",
  rarity: "common",
  price: 26500,
  resale: 0.54,
  sound: "six",
  stock: { paint: "graphite", wheel: "fivespoke", tint: 0.4 },
  availability: { kind: "dealer", fromCategory: 1 },
  tags: ["balanced", "rwd", "comfort"],
  blurb: {
    en: "A big saloon with a smooth six. Heavier than it looks and far faster than it looks, which is the point.",
    pt: "Um sed\xE3 grande com um seis cilindros macio. Mais pesado do que parece e bem mais r\xE1pido do que parece \u2014 essa \xE9 a gra\xE7a."
  },
  note: { en: "Long wheelbase, lazy rotation, superb on the ring.", pt: "Entre-eixos longo, giro pregui\xE7oso, \xF3timo no anel." },
  physics: physics({
    mass: 1380,
    kw: 124,
    nm: 238,
    dt: "rwd",
    gf: 1.08,
    gr: 1.1,
    drag: 0.74,
    bias: 0.53,
    wb: 2.85,
    brake: 11,
    redline: 6800,
    final: 4.86,
    gears: [3.4, 2.1, 1.44, 1.08, 0.86, 0.7],
    fuel: 70,
    burn: 74e-4,
    brakeWear: 0.58,
    nitro: 4,
    nitroBoost: 0.28
  })
});
add({
  id: "spool_r",
  make: "Corran",
  model: "Spool R",
  year: 2003,
  silhouette: "hatch",
  class: "street",
  rarity: "uncommon",
  price: 31e3,
  resale: 0.57,
  sound: "fourTurbo",
  stock: { paint: "signal_red", wheel: "spoke10", spoiler: "ducktail", decal: "stripes", tint: 0.3 },
  availability: { kind: "dealer", fromCategory: 1 },
  tags: ["hatch", "turbo", "fwd"],
  blurb: {
    en: "A hot hatch with far more boost than traction. Wonderful once it is hooked up and comic until then.",
    pt: "Um hatch esportivo com muito mais turbo do que tra\xE7\xE3o. \xD3timo quando agarra, e c\xF4mico at\xE9 l\xE1."
  },
  note: { en: "Torque steer is a feature. Be smooth on the exit.", pt: "O torque no volante faz parte. Seja suave na sa\xEDda." },
  physics: physics({
    mass: 1180,
    kw: 122,
    nm: 236,
    dt: "fwd",
    gf: 1.14,
    gr: 0.98,
    drag: 0.72,
    bias: 0.38,
    brake: 11.6,
    redline: 6800,
    final: 4.68,
    gears: [3.5, 2.1, 1.46, 1.1, 0.88, 0.72],
    fuel: 58,
    burn: 78e-4,
    brakeWear: 0.56,
    turbo: 0.55,
    lag: 0.72,
    nitro: 5,
    nitroBoost: 0.32
  })
});
add({
  id: "marrow_4",
  make: "Thackery",
  model: "Marrow 4x",
  year: 2004,
  silhouette: "offroad",
  class: "street",
  rarity: "uncommon",
  price: 34e3,
  resale: 0.56,
  sound: "fourTurbo",
  stock: { paint: "moss", wheel: "steel", bumper: "rally", lights: "amberfog", tint: 0.3 },
  availability: { kind: "dealer", fromCategory: 1 },
  tags: ["awd", "rally", "loose"],
  blurb: {
    en: "A rally homologation that spent its life on gravel. All-wheel drive, long travel, and utterly unbothered by a broken surface.",
    pt: "Uma homologa\xE7\xE3o de rali que viveu no cascalho. Tra\xE7\xE3o integral, curso longo, e totalmente indiferente a piso ruim."
  },
  note: { en: "Slower on asphalt, untouchable on dirt.", pt: "Mais lento no asfalto, imbat\xEDvel na terra." },
  physics: physics({
    mass: 1320,
    kw: 119,
    nm: 248,
    dt: "awd",
    gf: 1.06,
    gr: 1.06,
    drag: 0.88,
    bias: 0.5,
    cg: 0.6,
    brake: 10.8,
    redline: 6600,
    final: 4.91,
    gears: [3.6, 2.2, 1.5, 1.12, 0.88, 0.72],
    fuel: 64,
    burn: 79e-4,
    brakeWear: 0.62,
    turbo: 0.5,
    lag: 0.68,
    spring: 24e3,
    damp: 0.5,
    nitro: 5,
    nitroBoost: 0.3
  })
});
add({
  id: "tsurugi",
  make: "Ishino",
  model: "Tsurugi",
  year: 2008,
  silhouette: "sports",
  class: "sport",
  rarity: "uncommon",
  price: 68e3,
  resale: 0.6,
  sound: "sixTurbo",
  stock: { paint: "harbor_white", wheel: "split", spoiler: "wing", tint: 0.4 },
  availability: { kind: "dealer", fromCategory: 2 },
  tags: ["balanced", "awd", "turbo"],
  blurb: {
    en: "Twin-turbo, all-wheel drive, and a differential that thinks faster than most drivers. The benchmark of its decade.",
    pt: "Biturbo, tra\xE7\xE3o integral, e um diferencial que pensa mais r\xE1pido que a maioria dos pilotos. A refer\xEAncia da sua d\xE9cada."
  },
  note: { en: "Point it and it goes. Hard to unsettle.", pt: "Aponte e ele vai. Dif\xEDcil de desestabilizar." },
  physics: physics({
    mass: 1480,
    kw: 166,
    nm: 310,
    dt: "awd",
    gf: 1.22,
    gr: 1.24,
    drag: 0.72,
    df: 12e-5,
    bias: 0.52,
    brake: 13.4,
    redline: 7200,
    final: 4.13,
    gears: [3.3, 2.1, 1.52, 1.18, 0.95, 0.78],
    fuel: 68,
    burn: 0.0108,
    brakeWear: 0.48,
    turbo: 0.62,
    lag: 0.55,
    nitro: 6,
    nitroBoost: 0.34
  })
});
add({
  id: "quay_rs",
  make: "Vendel",
  model: "Quay RS",
  year: 2011,
  silhouette: "muscle",
  class: "sport",
  rarity: "uncommon",
  price: 74e3,
  resale: 0.58,
  sound: "v8",
  stock: { paint: "sunset", wheel: "deepdish", exhaust: "dual", decal: "racing", tint: 0.35 },
  availability: { kind: "dealer", fromCategory: 2 },
  tags: ["muscle", "rwd", "power"],
  blurb: {
    en: "A big naturally aspirated eight in a short body. No cleverness, no turbo lag, and a noise that empties pavements.",
    pt: "Um oito aspirado grande num corpo curto. Nada de esperteza, nada de atraso de turbo, e um barulho que esvazia cal\xE7adas."
  },
  note: { en: "All the power, none of the patience. Mind the exits.", pt: "Toda a pot\xEAncia, nenhuma paci\xEAncia. Cuidado nas sa\xEDdas." },
  physics: physics({
    mass: 1560,
    kw: 188,
    nm: 372,
    dt: "rwd",
    gf: 1.14,
    gr: 1.2,
    drag: 0.78,
    bias: 0.56,
    brake: 12.6,
    redline: 6600,
    final: 4.04,
    gears: [3.1, 1.95, 1.4, 1.08, 0.88, 0.72],
    fuel: 76,
    burn: 0.0132,
    brakeWear: 0.66,
    nitro: 6,
    nitroBoost: 0.36
  })
});
add({
  id: "halide",
  make: "Nerez",
  model: "Halide Turbo",
  year: 2013,
  silhouette: "targa",
  class: "sport",
  rarity: "rare",
  price: 92e3,
  resale: 0.62,
  sound: "flatSix",
  stock: { paint: "cream", wheel: "turbofan", spoiler: "ducktail", tint: 0.3 },
  availability: { kind: "dealer", fromCategory: 2 },
  tags: ["balanced", "rwd", "rearEngine"],
  blurb: {
    en: "Engine behind the axle, which should be a terrible idea and instead gives it traction nothing else in the class has.",
    pt: "Motor atr\xE1s do eixo, o que deveria ser p\xE9ssima ideia e em vez disso d\xE1 uma tra\xE7\xE3o que nada na categoria tem."
  },
  note: { en: "Enormous rear grip. Lift mid-corner at your peril.", pt: "Ader\xEAncia traseira enorme. Tirar o p\xE9 no meio da curva \xE9 por sua conta." },
  physics: physics({
    mass: 1420,
    kw: 175,
    nm: 318,
    dt: "rwd",
    gf: 1.06,
    gr: 1.36,
    drag: 0.7,
    df: 14e-5,
    bias: 0.62,
    brake: 13.8,
    redline: 7400,
    final: 4.13,
    gears: [3.4, 2.15, 1.55, 1.2, 0.96, 0.78],
    fuel: 66,
    burn: 0.0118,
    brakeWear: 0.44,
    turbo: 0.5,
    lag: 0.5,
    nitro: 6,
    nitroBoost: 0.34
  })
});
add({
  id: "furia",
  make: "Marretti",
  model: "Furia",
  year: 2016,
  silhouette: "supercar",
  class: "super",
  rarity: "rare",
  price: 198e3,
  resale: 0.64,
  sound: "v10",
  stock: { paint: "signal_red", wheel: "blade", spoiler: "gt", tint: 0.45 },
  availability: { kind: "dealer", fromCategory: 3 },
  tags: ["supercar", "rwd", "aero"],
  blurb: {
    en: "Mid-engined, naturally aspirated, and geared so the top of third arrives faster than most cars see all day.",
    pt: "Motor central, aspirado, e rela\xE7\xF5es tais que o fim da terceira chega mais r\xE1pido do que a maioria dos carros v\xEA o dia todo."
  },
  note: { en: "Savage above six thousand. Needs commitment to work.", pt: "Brutal acima de seis mil. Exige coragem para funcionar." },
  physics: physics({
    mass: 1430,
    kw: 236,
    nm: 336,
    dt: "rwd",
    gf: 1.3,
    gr: 1.4,
    drag: 0.86,
    df: 32e-5,
    bias: 0.58,
    brake: 15.6,
    redline: 8600,
    final: 4.5,
    gears: [3.1, 2.05, 1.5, 1.18, 0.96, 0.8],
    fuel: 82,
    burn: 0.0165,
    brakeWear: 0.4,
    nitro: 7,
    nitroBoost: 0.38,
    cg: 0.44
  })
});
add({
  id: "mole_gt",
  make: "Nerez",
  model: "Mole GT3",
  year: 2018,
  silhouette: "sports",
  class: "super",
  rarity: "rare",
  price: 214e3,
  resale: 0.66,
  sound: "flatSix",
  stock: { paint: "midnight", wheel: "race", spoiler: "gt", decal: "racing", tint: 0.5 },
  availability: { kind: "dealer", fromCategory: 3 },
  tags: ["supercar", "awd", "aero", "track"],
  blurb: {
    en: "A homologated racer with number lights still in the doors. Brutally effective and almost impossible to upset.",
    pt: "Um carro de corrida homologado com as luzes de n\xFAmero ainda nas portas. Brutalmente eficaz e quase imposs\xEDvel de desestabilizar."
  },
  note: { en: "Braking is its superpower. Trust it far later than feels sane.", pt: "O freio \xE9 o superpoder dele. Confie bem mais tarde do que parece sensato." },
  physics: physics({
    mass: 1390,
    kw: 240,
    nm: 342,
    dt: "awd",
    gf: 1.36,
    gr: 1.4,
    drag: 0.92,
    df: 42e-5,
    bias: 0.55,
    brake: 16.8,
    redline: 8200,
    final: 4.25,
    gears: [3.2, 2.1, 1.56, 1.22, 0.98, 0.82],
    fuel: 84,
    burn: 0.0158,
    brakeWear: 0.36,
    nitro: 7,
    nitroBoost: 0.36,
    cg: 0.42
  })
});
add({
  id: "crown_v",
  make: "Marretti",
  model: "Crown V",
  year: 2022,
  silhouette: "hyper",
  class: "elite",
  rarity: "exotic",
  price: 52e4,
  resale: 0.7,
  sound: "v12",
  stock: { paint: "void", wheel: "race", spoiler: "active", tint: 0.55 },
  availability: { kind: "dealer", fromCategory: 4 },
  tags: ["hypercar", "awd", "aero"],
  blurb: {
    en: "Hybrid-assisted twelve, active aero and four driven wheels. The fastest thing that will ever be legal on Vale Harbor streets.",
    pt: "Doze cilindros com apoio h\xEDbrido, aerodin\xE2mica ativa e quatro rodas motrizes. A coisa mais r\xE1pida que ser\xE1 legal nas ruas de Vale Harbor."
  },
  note: { en: "Effortless. The limit is your nerve, not the car.", pt: "Sem esfor\xE7o. O limite \xE9 sua coragem, n\xE3o o carro." },
  physics: physics({
    mass: 1510,
    kw: 278,
    nm: 410,
    dt: "awd",
    gf: 1.42,
    gr: 1.46,
    drag: 0.96,
    df: 52e-5,
    bias: 0.52,
    brake: 17.4,
    redline: 9e3,
    final: 4.4,
    gears: [3, 2, 1.5, 1.2, 1, 0.84],
    fuel: 90,
    burn: 0.0205,
    brakeWear: 0.34,
    nitro: 8,
    nitroBoost: 0.4,
    cg: 0.4
  })
});
add({
  id: "proto_h",
  make: "Harkin",
  model: "Proto H",
  year: 2024,
  silhouette: "proto",
  class: "elite",
  rarity: "legendary",
  price: 0,
  resale: 0.6,
  sound: "turbine",
  stock: { paint: "chrome", wheel: "race", spoiler: "active", decal: "racing", tint: 0.6 },
  availability: { kind: "reward", eventId: "ev_crown_final" },
  tags: ["prototype", "awd", "aero", "track"],
  blurb: {
    en: "The Harbor Works prototype your uncle never finished. Somebody did. Nothing in the city will stay with it.",
    pt: "O prot\xF3tipo da Harbor Works que seu tio nunca terminou. Algu\xE9m terminou. Nada na cidade vai acompanh\xE1-lo."
  },
  note: { en: "A racing car with number plates. Treat it accordingly.", pt: "Um carro de corrida emplacado. Trate-o como tal." },
  physics: physics({
    mass: 1120,
    kw: 293,
    nm: 398,
    dt: "awd",
    gf: 1.5,
    gr: 1.54,
    drag: 1.02,
    df: 68e-5,
    bias: 0.5,
    brake: 19.2,
    redline: 9600,
    final: 4.56,
    gears: [3, 2.05, 1.55, 1.24, 1.02, 0.86],
    fuel: 86,
    burn: 0.0212,
    brakeWear: 0.3,
    nitro: 9,
    nitroBoost: 0.44,
    cg: 0.36
  })
});
var VEHICLES = V;
var BY_ID = new Map(V.map((v) => [v.id, v]));

// game/src/font.js
var CAPS = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#"],
  B: ["####.", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#..##", "#...#", "#...#", ".####"],
  H: ["#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", ".#.#.", "..#..", "..#..", ".#.#.", "#...#"],
  Y: ["#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#####"]
};
var DIGITS = {
  0: [".###.", "#...#", "#..##", "##..#", "#...#", ".###."],
  1: ["..#..", ".##..", "..#..", "..#..", "..#..", ".###."],
  2: [".###.", "#...#", "...#.", "..#..", ".#...", "#####"],
  3: ["####.", "....#", ".###.", "....#", "....#", "####."],
  4: ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#."],
  5: ["#####", "#....", "####.", "....#", "#...#", ".###."],
  6: ["..##.", ".#...", "####.", "#...#", "#...#", ".###."],
  7: ["#####", "....#", "...#.", "..#..", "..#..", "..#.."],
  8: [".###.", "#...#", ".###.", "#...#", "#...#", ".###."],
  9: [".###.", "#...#", "#...#", ".####", "....#", ".##.."]
};
var LOWER = {
  a: { top: 4, rows: [".###.", "....#", ".####", "#...#", ".####"] },
  b: { top: 2, rows: ["#....", "#....", "####.", "#...#", "#...#", "####."] },
  c: { top: 4, rows: [".####", "#....", "#....", "#....", ".####"] },
  d: { top: 2, rows: ["....#", "....#", ".####", "#...#", "#...#", ".####"] },
  e: { top: 4, rows: [".###.", "#...#", "#####", "#....", ".####"] },
  f: { top: 2, rows: ["..##.", ".#...", "####.", ".#...", ".#...", ".#..."] },
  g: { top: 4, rows: [".####", "#...#", ".####", "....#", "####."], desc: true },
  h: { top: 2, rows: ["#....", "#....", "####.", "#...#", "#...#", "#...#"] },
  i: { top: 2, rows: ["..#..", ".....", ".##..", "..#..", "..#..", ".###."] },
  j: { top: 2, rows: ["...#.", ".....", "..##.", "...#.", "...#.", "##.."], desc: true },
  k: { top: 2, rows: ["#....", "#....", "#..#.", "###..", "#.#..", "#..#."] },
  l: { top: 2, rows: [".##..", "..#..", "..#..", "..#..", "..#..", ".###."] },
  m: { top: 4, rows: ["##.#.", "#.#.#", "#.#.#", "#...#", "#...#"] },
  n: { top: 4, rows: ["####.", "#...#", "#...#", "#...#", "#...#"] },
  o: { top: 4, rows: [".###.", "#...#", "#...#", "#...#", ".###."] },
  p: { top: 4, rows: ["####.", "#...#", "####.", "#....", "#...."], desc: true },
  q: { top: 4, rows: [".####", "#...#", ".####", "....#", "....#"], desc: true },
  r: { top: 4, rows: ["#.##.", "##...", "#....", "#....", "#...."] },
  s: { top: 4, rows: [".####", "#....", ".###.", "....#", "####."] },
  t: { top: 2, rows: [".#...", ".#...", "####.", ".#...", ".#...", "..##."] },
  u: { top: 4, rows: ["#...#", "#...#", "#...#", "#...#", ".####"] },
  v: { top: 4, rows: ["#...#", "#...#", "#...#", ".#.#.", "..#.."] },
  w: { top: 4, rows: ["#...#", "#...#", "#.#.#", "#.#.#", ".#.#."] },
  x: { top: 4, rows: ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"] },
  y: { top: 4, rows: ["#...#", "#...#", ".####", "....#", "####."], desc: true },
  z: { top: 4, rows: ["#####", "...#.", "..#..", ".#...", "#####"] }
};
var PUNCT = {
  " ": { top: 2, rows: ["....."], w: 3 },
  ".": { top: 7, rows: ["..#.."] },
  ",": { top: 7, rows: ["..#..", ".#..."], desc: true },
  ":": { top: 3, rows: ["..#..", ".....", ".....", "..#.."] },
  ";": { top: 3, rows: ["..#..", ".....", ".....", "..#..", ".#..."], desc: true },
  "!": { top: 2, rows: ["..#..", "..#..", "..#..", "..#..", ".....", "..#.."] },
  "?": { top: 2, rows: [".###.", "#...#", "...#.", "..#..", ".....", "..#.."] },
  "'": { top: 2, rows: ["..#..", "..#.."] },
  '"': { top: 2, rows: [".#.#.", ".#.#."] },
  "-": { top: 4, rows: [".....", "####."] },
  "+": { top: 3, rows: ["..#..", "..#..", "#####", "..#..", "..#.."] },
  "=": { top: 4, rows: ["#####", ".....", "#####"] },
  "/": { top: 2, rows: ["....#", "...#.", "..#..", "..#..", ".#...", "#...."] },
  "\\": { top: 2, rows: ["#....", ".#...", "..#..", "..#..", "...#.", "....#"] },
  "(": { top: 2, rows: ["..##.", ".#...", ".#...", ".#...", ".#...", "..##."] },
  ")": { top: 2, rows: [".##..", "...#.", "...#.", "...#.", "...#.", ".##.."] },
  "[": { top: 2, rows: [".###.", ".#...", ".#...", ".#...", ".#...", ".###."] },
  "]": { top: 2, rows: [".###.", "...#.", "...#.", "...#.", "...#.", ".###."] },
  "<": { top: 2, rows: ["...#.", "..#..", ".#...", "..#..", "...#."] },
  ">": { top: 2, rows: [".#...", "..#..", "...#.", "..#..", ".#..."] },
  "%": { top: 2, rows: ["##..#", "##.#.", "..#..", ".#.##", "#..##"] },
  "*": { top: 2, rows: ["#.#.#", ".###.", "#####", ".###.", "#.#.#"] },
  "#": { top: 2, rows: [".#.#.", "#####", ".#.#.", "#####", ".#.#."] },
  "\xB7": { top: 4, rows: [".....", "..#.."] },
  "\xB0": { top: 2, rows: [".##..", ".##.."] },
  "_": { top: 7, rows: ["#####"] },
  "|": { top: 2, rows: ["..#..", "..#..", "..#..", "..#..", "..#..", "..#.."] }
};
var ACCENTS = {
  acute: ["...#.", "..#.."],
  grave: [".#...", "..#.."],
  circ: ["..#..", ".#.#."],
  tilde: [".##.#", "#..#."],
  diaer: [".#.#.", "....."]
};
var ACCENTED = {
  "\xC1": ["A", "acute"],
  "\xC0": ["A", "grave"],
  "\xC2": ["A", "circ"],
  "\xC3": ["A", "tilde"],
  "\xC4": ["A", "diaer"],
  "\xC9": ["E", "acute"],
  "\xCA": ["E", "circ"],
  "\xC8": ["E", "grave"],
  "\xCD": ["I", "acute"],
  "\xCE": ["I", "circ"],
  "\xD3": ["O", "acute"],
  "\xD4": ["O", "circ"],
  "\xD5": ["O", "tilde"],
  "\xD6": ["O", "diaer"],
  "\xDA": ["U", "acute"],
  "\xDB": ["U", "circ"],
  "\xDC": ["U", "diaer"],
  "\xE1": ["a", "acute"],
  "\xE0": ["a", "grave"],
  "\xE2": ["a", "circ"],
  "\xE3": ["a", "tilde"],
  "\xE9": ["e", "acute"],
  "\xEA": ["e", "circ"],
  "\xE8": ["e", "grave"],
  "\xED": ["i", "acute"],
  "\xEE": ["i", "circ"],
  "\xF3": ["o", "acute"],
  "\xF4": ["o", "circ"],
  "\xF5": ["o", "tilde"],
  "\xFA": ["u", "acute"],
  "\xFB": ["u", "circ"],
  "\xFC": ["u", "diaer"]
};
var TINY = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  B: ["##.", "#.#", "##.", "#.#", "##."],
  C: [".##", "#..", "#..", "#..", ".##"],
  D: ["##.", "#.#", "#.#", "#.#", "##."],
  E: ["###", "#..", "##.", "#..", "###"],
  F: ["###", "#..", "##.", "#..", "#.."],
  G: [".##", "#..", "#.#", "#.#", ".##"],
  H: ["#.#", "#.#", "###", "#.#", "#.#"],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  J: ["..#", "..#", "..#", "#.#", ".#."],
  K: ["#.#", "#.#", "##.", "#.#", "#.#"],
  L: ["#..", "#..", "#..", "#..", "###"],
  M: ["#.#", "###", "###", "#.#", "#.#"],
  N: ["#.#", "###", "###", "###", "#.#"],
  O: [".#.", "#.#", "#.#", "#.#", ".#."],
  P: ["##.", "#.#", "##.", "#..", "#.."],
  Q: [".#.", "#.#", "#.#", "##.", ".##"],
  R: ["##.", "#.#", "##.", "#.#", "#.#"],
  S: [".##", "#..", ".#.", "..#", "##."],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  U: ["#.#", "#.#", "#.#", "#.#", ".#."],
  V: ["#.#", "#.#", "#.#", "#.#", ".#."],
  W: ["#.#", "#.#", "###", "###", "#.#"],
  X: ["#.#", "#.#", ".#.", "#.#", "#.#"],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."],
  Z: ["###", "..#", ".#.", "#..", "###"],
  0: [".#.", "#.#", "#.#", "#.#", ".#."],
  1: [".#.", "##.", ".#.", ".#.", "###"],
  2: ["##.", "..#", ".#.", "#..", "###"],
  3: ["##.", "..#", ".#.", "..#", "##."],
  4: ["#.#", "#.#", "###", "..#", "..#"],
  5: ["###", "#..", "##.", "..#", "##."],
  6: [".##", "#..", "###", "#.#", ".#."],
  7: ["###", "..#", ".#.", ".#.", ".#."],
  8: [".#.", "#.#", ".#.", "#.#", ".#."],
  9: [".#.", "#.#", "###", "..#", "##."],
  " ": ["..", "..", "..", "..", ".."],
  ".": ["...", "...", "...", "...", ".#."],
  ",": ["...", "...", "...", ".#.", "#.."],
  ":": ["...", ".#.", "...", ".#.", "..."],
  ";": ["...", ".#.", "...", ".#.", "#.."],
  "!": [".#.", ".#.", ".#.", "...", ".#."],
  "?": ["##.", "..#", ".#.", "...", ".#."],
  "-": ["...", "...", "###", "...", "..."],
  "+": ["...", ".#.", "###", ".#.", "..."],
  "/": ["..#", "..#", ".#.", "#..", "#.."],
  "%": ["#.#", "..#", ".#.", "#..", "#.#"],
  "(": ["..#", ".#.", ".#.", ".#.", "..#"],
  ")": ["#..", ".#.", ".#.", ".#.", "#.."],
  "[": [".##", ".#.", ".#.", ".#.", ".##"],
  "]": ["##.", ".#.", ".#.", ".#.", "##."],
  "<": ["..#", ".#.", "#..", ".#.", "..#"],
  ">": ["#..", ".#.", "..#", ".#.", "#.."],
  "=": ["...", "###", "...", "###", "..."],
  "\xB7": ["...", "...", ".#.", "...", "..."],
  "\xB0": ["##.", "##.", "...", "...", "..."],
  "_": ["...", "...", "...", "...", "###"],
  "'": [".#.", ".#.", "...", "...", "..."],
  '"': ["#.#", "#.#", "...", "...", "..."],
  "*": ["#.#", ".#.", "###", ".#.", "#.#"],
  "#": ["#.#", "###", "#.#", "###", "#.#"],
  "|": [".#.", ".#.", ".#.", ".#.", ".#."],
  "\\": ["#..", "#..", ".#.", "..#", "..#"]
};
var TINY_MARK = { acute: "..#", grave: "#..", circ: ".#.", tilde: "###", diaer: "#.#" };
var CELL_W = 5;
var CELL_H = 9;
function buildGlyph(rows, top, forcedWidth) {
  const pix = [];
  let maxX = -1;
  for (let r = 0; r < rows.length; r++) {
    const row2 = rows[r];
    for (let c = 0; c < row2.length; c++) {
      if (row2[c] !== "#") continue;
      pix.push([c, top + r]);
      if (c > maxX) maxX = c;
    }
  }
  const w = forcedWidth ?? Math.max(1, maxX + 1);
  return { pix, w, adv: w + 1 };
}
function applyAccent(base, markRows) {
  const pix = base.pix.slice();
  let maxX = base.w - 1;
  for (let r = 0; r < markRows.length; r++) {
    for (let c = 0; c < markRows[r].length; c++) {
      if (markRows[r][c] !== "#") continue;
      pix.push([c, r]);
      if (c > maxX) maxX = c;
    }
  }
  return { pix, w: Math.max(base.w, maxX + 1), adv: Math.max(base.w, maxX + 1) + 1 };
}
function buildTable() {
  const g = /* @__PURE__ */ new Map();
  for (const [ch, rows] of Object.entries(CAPS)) g.set(ch, buildGlyph(rows, 2));
  for (const [ch, rows] of Object.entries(DIGITS)) g.set(ch, buildGlyph(rows, 2));
  for (const [ch, def] of Object.entries(LOWER)) g.set(ch, buildGlyph(def.rows, def.top));
  for (const [ch, def] of Object.entries(PUNCT)) g.set(ch, buildGlyph(def.rows, def.top, def.w));
  const cTail = (base) => ({ pix: [...base.pix, [2, 8], [1, 8]], w: base.w, adv: base.adv });
  g.set("\xC7", cTail(g.get("C")));
  g.set("\xE7", cTail(g.get("c")));
  for (const [ch, [base, mark]] of Object.entries(ACCENTED)) {
    const b = g.get(base);
    if (b) g.set(ch, applyAccent(b, ACCENTS[mark]));
  }
  return g;
}
function buildTinyTable() {
  const g = /* @__PURE__ */ new Map();
  for (const [ch, rows] of Object.entries(TINY)) g.set(ch, buildGlyph(rows, 1, ch === " " ? 2 : void 0));
  for (const ch of "abcdefghijklmnopqrstuvwxyz") {
    const up = g.get(ch.toUpperCase());
    if (up) g.set(ch, up);
  }
  const mark = (base, rows) => {
    const pix = base.pix.slice();
    for (let c = 0; c < rows.length; c++) if (rows[c] === "#") pix.push([c, 0]);
    return { pix, w: base.w, adv: base.adv };
  };
  const cTail = (base) => ({ pix: [...base.pix, [1, 6]], w: base.w, adv: base.adv });
  g.set("\xC7", cTail(g.get("C")));
  g.set("\xE7", cTail(g.get("C")));
  for (const [ch, [baseCh, markId]] of Object.entries(ACCENTED)) {
    const b = g.get(baseCh.toUpperCase()) ?? g.get(baseCh);
    if (b) g.set(ch, mark(b, TINY_MARK[markId]));
  }
  return g;
}
var GLYPHS = buildTable();
var TINY_GLYPHS = buildTinyTable();
var FONT_MAIN = { id: "main", cellW: CELL_W, height: CELL_H, table: GLYPHS };
var FONT_TINY = { id: "tiny", cellW: 3, height: 7, table: TINY_GLYPHS };
var atlasCache = /* @__PURE__ */ new Map();
function atlasKey(font, colour) {
  return `${font.id}:${colour[0]},${colour[1]},${colour[2]}`;
}
function getAtlas(font, colour) {
  const key = atlasKey(font, colour);
  const hit = atlasCache.get(key);
  if (hit) return hit;
  const chars = [...font.table.keys()];
  const cellW = font.cellW + 2;
  const cellH = font.height;
  const buf = new PixelBuffer(cellW * chars.length, cellH);
  const index = /* @__PURE__ */ new Map();
  chars.forEach((ch, i) => {
    index.set(ch, i);
    for (const [px, py] of font.table.get(ch).pix) buf.set(i * cellW + px, py, colour);
  });
  const built = { canvas: buf.toCanvas(), cellW, cellH, index };
  atlasCache.set(key, built);
  if (atlasCache.size > 80) atlasCache.delete(atlasCache.keys().next().value);
  return built;
}
function glyphAdvance(font, ch) {
  const g = font.table.get(ch);
  return g ? g.adv : font.cellW + 1;
}
function measureText(font, text, spacing = 0) {
  let w = 0;
  for (const ch of text) w += glyphAdvance(font, ch) + spacing;
  return Math.max(0, w - spacing);
}
function drawText(ctx, font, colour, text, x, y, spacing = 0, alpha = 1) {
  const atlas = getAtlas(font, colour);
  let dx = Math.round(x);
  const dy = Math.round(y);
  const prev = ctx.globalAlpha;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  for (const ch of text) {
    const i = atlas.index.get(ch);
    if (i !== void 0) {
      ctx.drawImage(atlas.canvas, i * atlas.cellW, 0, atlas.cellW, atlas.cellH, dx, dy, atlas.cellW, atlas.cellH);
    }
    dx += glyphAdvance(font, ch) + spacing;
  }
  if (alpha !== 1) ctx.globalAlpha = prev;
  return dx - Math.round(x);
}
function textCanvas(font, colour, text, spacing = 0) {
  const w = Math.max(1, measureText(font, text, spacing));
  const { canvas, ctx } = makeCanvas(w, font.height);
  drawText(ctx, font, colour, text, 0, 0, spacing);
  return canvas;
}
var ALL_GLYPHS = [...GLYPHS.keys()];

// game/src/world.js
var CITY_W = 12800;
var CITY_H = 9600;
var REGIONS = [
  {
    id: "downtown",
    name: { en: "Kerrow Downtown", pt: "Centro de Kerrow" },
    blurb: {
      en: "Tight blocks, traffic lights and glass. Where everyone starts.",
      pt: "Quarteir\xF5es apertados, sem\xE1foros e vidro. Onde todo mundo come\xE7a."
    },
    bounds: { x: 3400, y: 2600, w: 3600, h: 2800 },
    terrain: "concrete",
    accent: [95, 208, 224],
    unlock: 0,
    ambience: "city"
  },
  {
    id: "nightDistrict",
    name: { en: "Halide Row", pt: "Halide Row" },
    blurb: {
      en: "Neon, wet asphalt and nobody asking questions after midnight.",
      pt: "Neon, asfalto molhado e ningu\xE9m perguntando nada depois da meia-noite."
    },
    bounds: { x: 7200, y: 2400, w: 2800, h: 2400 },
    terrain: "asphalt",
    accent: [255, 95, 162],
    unlock: 1,
    ambience: "night"
  },
  {
    id: "industrial",
    name: { en: "Fisher Quay", pt: "Cais Fisher" },
    blurb: {
      en: "Broken asphalt, container stacks and a lot of room to get it wrong.",
      pt: "Asfalto quebrado, pilhas de cont\xEAineres e muito espa\xE7o para errar."
    },
    bounds: { x: 3e3, y: 5800, w: 3400, h: 2600 },
    terrain: "asphaltWorn",
    accent: [232, 163, 61],
    unlock: 1,
    ambience: "industrial"
  },
  {
    id: "harbor",
    name: { en: "North Mole", pt: "Molhe Norte" },
    blurb: {
      en: "A breakwater loop with the sea on both sides and nowhere to go wide.",
      pt: "Uma volta no quebra-mar com mar dos dois lados e nenhum lugar para abrir."
    },
    bounds: { x: 7e3, y: 5600, w: 3e3, h: 2400 },
    terrain: "concrete",
    accent: [63, 111, 150],
    unlock: 2,
    ambience: "harbor"
  },
  {
    id: "rural",
    name: { en: "Marrow Fields", pt: "Campos de Marrow" },
    blurb: {
      en: "Hedges, loose gravel and corners you only see once.",
      pt: "Cercas vivas, cascalho solto e curvas que voc\xEA s\xF3 v\xEA uma vez."
    },
    bounds: { x: 600, y: 2200, w: 2400, h: 4200 },
    terrain: "grass",
    accent: [111, 220, 127],
    unlock: 2,
    ambience: "rural"
  },
  {
    id: "mountain",
    name: { en: "Corran Pass", pt: "Passo de Corran" },
    blurb: {
      en: "A switchback climb with a drop on one side and rock on the other.",
      pt: "Uma subida em ziguezague com um abismo de um lado e rocha do outro."
    },
    bounds: { x: 600, y: 300, w: 4200, h: 1800 },
    terrain: "rock",
    accent: [181, 140, 240],
    unlock: 3,
    ambience: "mountain"
  }
];
var REGION_BY_ID = new Map(REGIONS.map((r) => [r.id, r]));
var Grid = class {
  constructor(w, h, cell2) {
    this.cell = cell2;
    this.cols = Math.ceil(w / cell2);
    this.rows = Math.ceil(h / cell2);
    this.cells = new Array(this.cols * this.rows);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] = [];
  }
  index(x, y) {
    const cx = clamp(Math.floor(x / this.cell), 0, this.cols - 1);
    const cy = clamp(Math.floor(y / this.cell), 0, this.rows - 1);
    return cy * this.cols + cx;
  }
  insertRect(id, x, y, w, h) {
    const x0 = clamp(Math.floor(x / this.cell), 0, this.cols - 1);
    const y0 = clamp(Math.floor(y / this.cell), 0, this.rows - 1);
    const x1 = clamp(Math.floor((x + w) / this.cell), 0, this.cols - 1);
    const y1 = clamp(Math.floor((y + h) / this.cell), 0, this.rows - 1);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) this.cells[cy * this.cols + cx].push(id);
  }
  query(x, y, w, h, out2, seen) {
    out2.length = 0;
    seen.clear();
    const x0 = clamp(Math.floor(x / this.cell), 0, this.cols - 1);
    const y0 = clamp(Math.floor(y / this.cell), 0, this.rows - 1);
    const x1 = clamp(Math.floor((x + w) / this.cell), 0, this.cols - 1);
    const y1 = clamp(Math.floor((y + h) / this.cell), 0, this.rows - 1);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const id of this.cells[cy * this.cols + cx]) {
          if (seen.has(id)) continue;
          seen.add(id);
          out2.push(id);
        }
      }
    }
    return out2;
  }
};
var CityMap = class {
  constructor() {
    this.width = CITY_W;
    this.height = CITY_H;
    this.regions = REGIONS;
    this.junctions = /* @__PURE__ */ new Map();
    this.roads = [];
    this.roadIndex = /* @__PURE__ */ new Map();
    this.buildings = [];
    this.props = [];
    this.landmarks = [];
    this.buildingGrid = new Grid(CITY_W, CITY_H, 640);
    this.propGrid = new Grid(CITY_W, CITY_H, 320);
    this.segmentGrid = new Grid(CITY_W, CITY_H, 320);
    this.segments = [];
    this._out = [];
    this._seen = /* @__PURE__ */ new Set();
  }
  addJunction(j) {
    this.junctions.set(j.id, j);
  }
  addRoad(r) {
    r.arc = [0];
    let total = 0;
    for (let i = 1; i < r.points.length; i++) {
      total += dist(r.points[i - 1].x, r.points[i - 1].y, r.points[i].x, r.points[i].y);
      r.arc.push(total);
    }
    r.length = total;
    this.roadIndex.set(r.id, this.roads.length);
    this.roads.push(r);
    const a = this.junctions.get(r.a);
    const b = this.junctions.get(r.b);
    if (a) a.roads.push(r.id);
    if (b) b.roads.push(r.id);
  }
  road(id) {
    const i = this.roadIndex.get(id);
    return i === void 0 ? void 0 : this.roads[i];
  }
  /** Builds the flat segment table and every spatial index. */
  finalize() {
    this.segments.length = 0;
    for (const road2 of this.roads) {
      for (let i = 0; i + 1 < road2.points.length; i++) {
        const a = road2.points[i];
        const b = road2.points[i + 1];
        const id = this.segments.length;
        this.segments.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, half: road2.half, road: road2 });
        const minX = Math.min(a.x, b.x) - road2.half;
        const minY = Math.min(a.y, b.y) - road2.half;
        this.segmentGrid.insertRect(id, minX, minY, Math.abs(b.x - a.x) + road2.half * 2, Math.abs(b.y - a.y) + road2.half * 2);
      }
    }
    this.buildings.forEach((b, i) => this.buildingGrid.insertRect(i, b.x, b.y, b.w, b.d));
    this.props.forEach((p, i) => this.propGrid.insertRect(i, p.x - 40, p.y - 40, 80, 80));
  }
  regionAt(x, y) {
    for (const r of this.regions) {
      const b = r.bounds;
      if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) return r;
    }
    return this.regions[0];
  }
  /**
   * What is under a point: which road if any, how far off its centreline, the
   * surface and the edge treatment. Everything about driving reads this.
   */
  sampleSurface(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      const r0 = this.regions[0];
      return { surface: r0.terrain, onRoad: false, offset: 0, half: 0, heading: 0, edge: "open", road: null, bumpiness: 0.3 };
    }
    const ids = this.segmentGrid.query(x - 60, y - 60, 120, 120, this._out, this._seen);
    let best = null;
    let bestD = Infinity;
    for (const id of ids) {
      const s2 = this.segments[id];
      const hit2 = pointSegment(x, y, s2.ax, s2.ay, s2.bx, s2.by);
      if (hit2.d < bestD) {
        bestD = hit2.d;
        best = { s: s2, hit: hit2 };
      }
    }
    const region = this.regionAt(x, y);
    if (!best || bestD > best.s.half + 180) {
      return { surface: region.terrain, onRoad: false, offset: 0, half: 0, heading: 0, edge: "open", road: null, bumpiness: 0.3 };
    }
    const { s, hit } = best;
    const heading = Math.atan2(s.by - s.ay, s.bx - s.ax);
    const offset = (x - hit.x) * Math.sin(heading) - (y - hit.y) * Math.cos(heading);
    const onRoad = bestD <= s.half;
    return {
      surface: onRoad ? s.road.surface : region.terrain,
      onRoad,
      offset: -offset,
      half: s.half,
      heading,
      edge: s.road.edge,
      road: s.road,
      bumpiness: onRoad ? s.road.bumpiness : 0.45
    };
  }
  buildingsNear(x, y, radius, out2) {
    out2.length = 0;
    const ids = this.buildingGrid.query(x - radius, y - radius, radius * 2, radius * 2, this._out, this._seen);
    for (const id of ids) out2.push(this.buildings[id]);
    return out2;
  }
  propsNear(x, y, radius, out2) {
    out2.length = 0;
    const ids = this.propGrid.query(x - radius, y - radius, radius * 2, radius * 2, this._out, this._seen);
    for (const id of ids) out2.push(this.props[id]);
    return out2;
  }
  solidPropsNear(x, y, radius, out2) {
    out2.length = 0;
    const ids = this.propGrid.query(x - radius, y - radius, radius * 2, radius * 2, this._out, this._seen);
    for (const id of ids) {
      const p = this.props[id];
      if (!PROP_SOLID[p.kind]) continue;
      out2.push(p);
    }
    return out2;
  }
  landmark(id) {
    return this.landmarks.find((l) => l.id === id);
  }
  landmarksNear(x, y, radius) {
    return this.landmarks.filter((l) => dist(x, y, l.x, l.y) <= radius);
  }
  nearestJunction(x, y) {
    let best = null, bestD = Infinity;
    for (const j of this.junctions.values()) {
      const d = dist(x, y, j.x, j.y);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    }
    return best;
  }
  /** Nearest point on any road, used to drop the player back on tarmac. */
  nearestRoadPoint(x, y) {
    let best = null, bestD = Infinity;
    const ids = this.segmentGrid.query(x - 900, y - 900, 1800, 1800, this._out, this._seen);
    const pool = ids.length ? ids : this.segments.map((_, i) => i);
    for (const id of pool) {
      const s = this.segments[id];
      const hit = pointSegment(x, y, s.ax, s.ay, s.bx, s.by);
      if (hit.d < bestD) {
        bestD = hit.d;
        best = { x: hit.x, y: hit.y, heading: Math.atan2(s.by - s.ay, s.bx - s.ax), road: s.road };
      }
    }
    return best;
  }
};
var PROP_SOLID = {
  lamp: true,
  tree: true,
  pine: true,
  hydrant: false,
  bin: false,
  cone: false,
  barrier: true,
  bollard: true,
  sign: false,
  box: true,
  container: true,
  pallet: false,
  crane: true,
  tank: true,
  hut: true,
  fence: true,
  rock: true,
  bush: false,
  bench: false,
  planter: true,
  neon: false,
  pump: true,
  tyreStack: true,
  light: true
};
var PROP_RADIUS = {
  lamp: 6,
  tree: 26,
  pine: 22,
  hydrant: 5,
  bin: 8,
  cone: 5,
  barrier: 20,
  bollard: 5,
  sign: 5,
  box: 16,
  container: 60,
  pallet: 12,
  crane: 40,
  tank: 70,
  hut: 44,
  fence: 10,
  rock: 28,
  bush: 16,
  bench: 14,
  planter: 18,
  neon: 6,
  pump: 14,
  tyreStack: 18,
  light: 8
};
var nextRoadId = 0;
function junction(city, id, x, y, opts = {}) {
  city.addJunction({
    id,
    x,
    y,
    roads: [],
    lights: opts.lights ?? false,
    elevation: opts.elevation ?? 0,
    region: city.regionAt(x, y).id
  });
}
function road(city, aId, bId, opts = {}) {
  const a = city.junctions.get(aId);
  const b = city.junctions.get(bId);
  if (!a || !b) return null;
  const id = opts.id ?? `r${nextRoadId++}`;
  let points;
  if (opts.bend) {
    const mx = (a.x + b.x) / 2 + opts.bend.x;
    const my = (a.y + b.y) / 2 + opts.bend.y;
    points = [];
    const steps = opts.steps ?? 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      points.push({
        x: mt * mt * a.x + 2 * mt * t * mx + t * t * b.x,
        y: mt * mt * a.y + 2 * mt * t * my + t * t * b.y
      });
    }
  } else {
    points = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
  }
  const r = {
    id,
    a: aId,
    b: bId,
    points,
    half: opts.half ?? 110,
    lanes: opts.lanes ?? 2,
    surface: opts.surface ?? "asphalt",
    edge: opts.edge ?? "kerb",
    bumpiness: opts.bump ?? 0.08,
    speedLimit: opts.limit ?? 16,
    region: a.region,
    name: opts.name ?? id
  };
  city.addRoad(r);
  return r;
}
function grid(city, prefix, x, y, cols, rows, gapX, gapY, opts = {}) {
  const ids = [];
  for (let r = 0; r < rows; r++) {
    const row2 = [];
    for (let c = 0; c < cols; c++) {
      const id = `${prefix}_${c}_${r}`;
      junction(city, id, x + c * gapX, y + r * gapY, { lights: opts.lights && (c + r) % 2 === 0 });
      row2.push(id);
    }
    ids.push(row2);
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) road(city, ids[r][c], ids[r][c + 1], opts);
      if (r + 1 < rows) road(city, ids[r][c], ids[r + 1][c], opts);
    }
  }
  return ids;
}
function chain(city, prefix, pts, opts = {}) {
  const ids = pts.map((p, i) => {
    const id = `${prefix}_${i}`;
    junction(city, id, p.x, p.y, { elevation: p.e ?? 0 });
    return id;
  });
  for (let i = 0; i + 1 < ids.length; i++) {
    road(city, ids[i], ids[i + 1], { ...opts, bend: pts[i + 1].bend, steps: 10 });
  }
  if (opts.closed && ids.length > 2) {
    road(city, ids[ids.length - 1], ids[0], { ...opts, bend: pts[0].bend, steps: 10 });
  }
  return ids;
}
var STREET = { half: 108, lanes: 2, surface: "asphalt", edge: "kerb", limit: 15, lights: true };
var AVENUE = { half: 150, lanes: 4, surface: "asphalt", edge: "kerb", limit: 20 };
var HIGHWAY = { half: 170, lanes: 4, surface: "asphalt", edge: "barrier", limit: 34 };
var QUAY = { half: 138, lanes: 2, surface: "asphaltWorn", edge: "fence", limit: 17, bump: 0.26 };
var MOLE = { half: 124, lanes: 2, surface: "concrete", edge: "wall", limit: 20, bump: 0.12 };
var LANE = { half: 86, lanes: 2, surface: "asphaltWorn", edge: "open", limit: 16, bump: 0.34 };
var TRACKWAY = { half: 92, lanes: 2, surface: "gravel", edge: "open", limit: 13, bump: 0.5 };
var PASS = { half: 96, lanes: 2, surface: "asphalt", edge: "guardrail", limit: 15, bump: 0.2 };
function buildValeHarbor() {
  nextRoadId = 0;
  const city = new CityMap();
  const rng = new Rng("vale-harbor-1");
  const dt = grid(city, "dt", 3600, 2800, 5, 4, 820, 760, STREET);
  road(city, dt[0][0], dt[0][4], { ...AVENUE, id: "av_north" });
  road(city, dt[3][0], dt[3][4], { ...AVENUE, id: "av_south" });
  const nd = grid(city, "nd", 7400, 2600, 4, 3, 760, 820, { ...STREET, surface: "asphalt", bump: 0.1 });
  road(city, nd[0][0], nd[2][3], { ...AVENUE, id: "nd_diagonal", bend: { x: 120, y: -90 }, steps: 8 });
  const inz = grid(city, "in", 3200, 6e3, 4, 3, 900, 820, QUAY);
  road(city, inz[0][0], inz[0][3], { ...QUAY, half: 160, id: "quay_front" });
  const hb = chain(city, "hb", [
    { x: 7300, y: 6e3 },
    { x: 8500, y: 5800, bend: { x: 0, y: -140 } },
    { x: 9600, y: 6200, bend: { x: 120, y: -80 } },
    { x: 9800, y: 7300, bend: { x: 160, y: 0 } },
    { x: 8900, y: 7800, bend: { x: 0, y: 160 } },
    { x: 7600, y: 7500, bend: { x: -60, y: 140 } }
  ], { ...MOLE, closed: true });
  const ru = chain(city, "ru", [
    { x: 1400, y: 2600 },
    { x: 2200, y: 3100, bend: { x: 60, y: -180 } },
    { x: 2500, y: 4100, bend: { x: 220, y: 0 } },
    { x: 2e3, y: 5e3, bend: { x: 180, y: 140 } },
    { x: 1200, y: 5400, bend: { x: 0, y: 220 } },
    { x: 800, y: 4400, bend: { x: -220, y: 60 } },
    { x: 1e3, y: 3300, bend: { x: -200, y: -60 } }
  ], { ...LANE, closed: true });
  junction(city, "ru_farm", 2950, 4550);
  road(city, "ru_2", "ru_farm", { ...TRACKWAY, bend: { x: 60, y: -120 }, steps: 8 });
  road(city, "ru_farm", "ru_3", { ...TRACKWAY, bend: { x: 120, y: 180 }, steps: 8 });
  const mt = chain(city, "mt", [
    { x: 1200, y: 1900, e: 0 },
    { x: 2100, y: 1500, e: 40, bend: { x: -40, y: -200 } },
    { x: 1500, y: 1100, e: 80, bend: { x: -40, y: 220 } },
    { x: 2600, y: 900, e: 120, bend: { x: 60, y: -200 } },
    { x: 1900, y: 560, e: 160, bend: { x: -80, y: 180 } },
    { x: 3200, y: 480, e: 200, bend: { x: 40, y: -190 } },
    { x: 4100, y: 900, e: 180, bend: { x: 200, y: -60 } }
  ], PASS);
  const hw = chain(city, "hw", [
    { x: 5600, y: 1600 },
    { x: 8800, y: 1500, bend: { x: 0, y: -170 } },
    { x: 11200, y: 2600, bend: { x: 320, y: -160 } },
    { x: 11500, y: 5600, bend: { x: 400, y: 0 } },
    { x: 10400, y: 8300, bend: { x: 300, y: 300 } },
    { x: 7200, y: 8900, bend: { x: 0, y: 320 } },
    { x: 4200, y: 8600, bend: { x: -40, y: 340 } },
    { x: 2600, y: 7e3, bend: { x: -340, y: 200 } },
    { x: 2900, y: 5e3, bend: { x: -300, y: 0 } }
  ], { ...HIGHWAY, closed: false });
  const link = (a, b, opts) => road(city, a, b, { ...AVENUE, ...opts, id: `cn_${a}__${b}` });
  link(dt[0][2], "hw_0", { bend: { x: 80, y: -40 }, steps: 6 });
  link(dt[0][4], "nd_0_0", { bend: { x: 40, y: -60 }, steps: 6 });
  link("nd_2_3", "hw_2", { bend: { x: 200, y: 0 }, steps: 6 });
  link("nd_2_0", "dt_3_4", { bend: { x: 80, y: 60 }, steps: 6 });
  link(dt[3][1], "in_0_1", { bend: { x: -60, y: 60 }, steps: 6 });
  link("in_2_3", "hb_0", { ...QUAY, bend: { x: 80, y: 120 }, steps: 6 });
  link("hb_3", "hw_4", { bend: { x: 160, y: 80 }, steps: 6 });
  link("in_2_0", "hw_6", { ...QUAY, bend: { x: -120, y: 120 }, steps: 6 });
  link("hw_8", "ru_4", { ...LANE, bend: { x: -80, y: 60 }, steps: 6 });
  link("ru_0", "mt_0", { ...PASS, bend: { x: -60, y: -60 }, steps: 6 });
  link("mt_6", "hw_0", { ...PASS, bend: { x: 120, y: -120 }, steps: 8 });
  link("ru_1", "dt_1_0", { ...LANE, bend: { x: 40, y: -140 }, steps: 6 });
  link("hb_1", "hw_3", { bend: { x: 200, y: -60 }, steps: 6 });
  city.finalize();
  decorate(city, rng);
  city.finalize();
  return city;
}
function clearOfRoads(city, x, y, pad) {
  const s = city.sampleSurface(x, y);
  if (!s.road) return true;
  const hit = city.nearestRoadPoint(x, y);
  if (!hit) return true;
  return dist(x, y, hit.x, hit.y) > (s.half || 120) + pad;
}
var BUILDING_SETS = {
  downtown: ["tower", "office", "block", "shop", "apartment"],
  nightDistrict: ["neonBar", "arcade", "apartment", "shop", "block"],
  industrial: ["warehouse", "factory", "silo", "shed"],
  harbor: ["warehouse", "shed", "office"],
  rural: ["farmhouse", "barn", "shed"],
  mountain: ["cabin", "shed"]
};
var PROP_SETS = {
  downtown: ["lamp", "bin", "hydrant", "tree", "sign", "bench", "planter", "bollard"],
  nightDistrict: ["lamp", "neon", "bin", "bollard", "sign", "light"],
  industrial: ["container", "pallet", "box", "crane", "tank", "cone", "tyreStack", "barrier"],
  harbor: ["bollard", "container", "lamp", "barrier", "crane", "tyreStack"],
  rural: ["tree", "bush", "fence", "hut", "rock"],
  mountain: ["pine", "rock", "barrier", "sign", "bush"]
};
function decorate(city, rng) {
  for (const region of REGIONS) {
    const b = region.bounds;
    const kinds = BUILDING_SETS[region.id] ?? ["block"];
    const props = PROP_SETS[region.id] ?? ["lamp"];
    const area = b.w * b.h / 1e6;
    const dense = region.id !== "rural" && region.id !== "mountain";
    const target = Math.round(area * (dense ? 14 : 4));
    const stepX = dense ? 140 : 380;
    const stepY = dense ? 132 : 360;
    let placed = 0;
    const candidates = [];
    for (let gy = b.y + 60; gy < b.y + b.h - 160; gy += stepY) {
      for (let gx = b.x + 60; gx < b.x + b.w - 160; gx += stepX) candidates.push([gx, gy]);
    }
    rng.shuffle(candidates);
    for (const [gx0, gy0] of candidates) {
      if (placed >= target) break;
      const w = rng.int(dense ? 112 : 190, dense ? 248 : 400);
      const d = rng.int(dense ? 104 : 170, dense ? 228 : 340);
      const x = gx0 + rng.range(-14, 14);
      const y = gy0 + rng.range(-14, 14);
      if (x + w > b.x + b.w - 30 || y + d > b.y + b.h - 30) continue;
      let onRoad = false;
      for (const [cx, cy] of [[x, y], [x + w, y], [x, y + d], [x + w, y + d], [x + w / 2, y + d / 2]]) {
        if (!clearOfRoads(city, cx, cy, 34)) {
          onRoad = true;
          break;
        }
      }
      if (onRoad) continue;
      let overlaps = false;
      for (const other of city.buildings) {
        if (x < other.x + other.w + 16 && x + w + 16 > other.x && y < other.y + other.d + 16 && y + d + 16 > other.y) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;
      const kind = rng.pick(kinds);
      city.buildings.push({
        kind,
        x: Math.round(x),
        y: Math.round(y),
        w,
        d,
        height: Math.round(heightFor(kind, rng)),
        seed: rng.int(0, 999),
        region: region.id
      });
      placed++;
    }
    const propCount = Math.round(area * (region.id === "rural" || region.id === "mountain" ? 14 : 26));
    for (let i = 0; i < propCount * 4; i++) {
      if (city.props.filter((x2) => x2.region === region.id).length >= propCount) break;
      const x = rng.range(b.x + 20, b.x + b.w - 20);
      const y = rng.range(b.y + 20, b.y + b.h - 20);
      const kind = rng.pick(props);
      const radius = PROP_RADIUS[kind] ?? 10;
      const nearRoad = city.nearestRoadPoint(x, y);
      if (!nearRoad) continue;
      const d = dist(x, y, nearRoad.x, nearRoad.y);
      const s = city.sampleSurface(x, y);
      const want = ROADSIDE[kind] ? [s.half + 30, s.half + 150] : [s.half + 190, 1e9];
      if (d < want[0] || d > want[1]) continue;
      if (!clearOfRoads(city, x, y, radius + 16)) continue;
      let clash = false;
      for (const p of city.props) {
        if (dist(x, y, p.x, p.y) < radius + (PROP_RADIUS[p.kind] ?? 10) + 14) {
          clash = true;
          break;
        }
      }
      if (clash) continue;
      city.props.push({ kind, x: Math.round(x), y: Math.round(y), seed: rng.int(0, 999), region: region.id });
    }
  }
  placeLandmarks(city);
}
var ROADSIDE = { lamp: 1, bin: 1, hydrant: 1, sign: 1, bench: 1, planter: 1, bollard: 1, neon: 1, cone: 1, barrier: 1, light: 1 };
function heightFor(kind, rng) {
  switch (kind) {
    case "tower":
      return rng.range(420, 760);
    case "office":
      return rng.range(240, 420);
    case "apartment":
      return rng.range(200, 340);
    case "block":
      return rng.range(150, 260);
    case "neonBar":
      return rng.range(120, 200);
    case "arcade":
      return rng.range(130, 210);
    case "shop":
      return rng.range(100, 160);
    case "warehouse":
      return rng.range(130, 200);
    case "factory":
      return rng.range(170, 280);
    case "silo":
      return rng.range(260, 400);
    case "barn":
      return rng.range(120, 180);
    case "farmhouse":
      return rng.range(110, 160);
    case "cabin":
      return rng.range(90, 130);
    default:
      return rng.range(90, 150);
  }
}
function placeLandmarks(city) {
  const L = (id, kind, x, y, name, ref) => {
    city.landmarks.push({ id, kind, x, y, name, ref, radius: 260, region: city.regionAt(x, y).id });
  };
  L("lm_hub_downtown", "eventHub", 4420, 3560, { en: "Kerrow Street Meet", pt: "Encontro da Rua Kerrow" });
  L("lm_hub_night", "eventHub", 8160, 3420, { en: "Halide Row", pt: "Halide Row" });
  L("lm_hub_quay", "eventHub", 4100, 6820, { en: "Fisher Quay", pt: "Cais Fisher" });
  L("lm_hub_mole", "eventHub", 8500, 5800, { en: "North Mole", pt: "Molhe Norte" });
  L("lm_hub_fields", "eventHub", 2200, 3100, { en: "Marrow Fields", pt: "Campos de Marrow" });
  L("lm_hub_pass", "eventHub", 2100, 1500, { en: "Corran Pass", pt: "Passo de Corran" });
  L("lm_hub_ring", "eventHub", 11200, 2600, { en: "The Ring", pt: "O Anel" });
  L("lm_garage", "garage", 3600, 2800, { en: "Your Lock-Up", pt: "Seu Galp\xE3o" }, "g_lockup");
  L("lm_dealer", "dealer", 5240, 2800, { en: "Vale Motors", pt: "Vale Motors" });
  L("lm_view_pass", "viewpoint", 3200, 480, { en: "Corran Viewpoint", pt: "Mirante de Corran" });
  L("lm_view_mole", "viewpoint", 9800, 7300, { en: "Breakwater End", pt: "Ponta do Quebra-mar" });
  L("lm_secret_yard", "secret", 2950, 4550, { en: "The Old Yard", pt: "O P\xE1tio Velho" });
}

// game/src/art/env.js
var TILE = 64;
function sprite(day, emissive, ox, oy) {
  return {
    canvas: day.toCanvas(),
    emissive: emissive && emissive.bounds() ? emissive.toCanvas() : null,
    ox,
    oy,
    w: day.w,
    h: day.h
  };
}
var terrainCache = /* @__PURE__ */ new Map();
function terrainTile(kind, variant = 0) {
  const key = `${kind}:${variant}`;
  const hit = terrainCache.get(key);
  if (hit) return hit;
  const buf = new PixelBuffer(TILE, TILE);
  const rng = new Rng(`terrain:${key}`);
  const paint = TERRAIN[kind] ?? TERRAIN.concrete;
  paint(buf, rng);
  const out2 = buf.toCanvas();
  terrainCache.set(key, out2);
  return out2;
}
function speckle(buf, rng, colour, amount, alpha = 1) {
  const n = Math.round(TILE * TILE * amount);
  for (let i = 0; i < n; i++) {
    buf.blend(rng.int(0, TILE - 1), rng.int(0, TILE - 1), colour, alpha * rng.range(0.4, 1));
  }
}
var TERRAIN = {
  asphalt: (buf, rng) => {
    buf.fill(WORLD.asphalt);
    speckle(buf, rng, shade(WORLD.asphalt, -0.22), 0.16, 0.7);
    speckle(buf, rng, shade(WORLD.asphalt, 0.16), 0.08, 0.5);
  },
  asphaltWorn: (buf, rng) => {
    buf.fill(WORLD.asphaltWorn);
    speckle(buf, rng, shade(WORLD.asphaltWorn, -0.3), 0.2, 0.8);
    speckle(buf, rng, WORLD.dirt, 0.04, 0.4);
    for (let c = 0; c < 5; c++) {
      let x = rng.int(0, TILE - 1), y = rng.int(0, TILE - 1);
      for (let i = 0; i < rng.int(8, 22); i++) {
        buf.blend(x, y, shade(WORLD.asphaltWorn, -0.5), 0.7);
        x = (x + rng.int(-1, 1) + TILE) % TILE;
        y = (y + rng.int(0, 1)) % TILE;
      }
    }
  },
  concrete: (buf, rng) => {
    buf.fill(WORLD.concrete);
    speckle(buf, rng, shade(WORLD.concrete, -0.18), 0.14, 0.6);
    buf.hline(0, TILE - 1, 0, shade(WORLD.concrete, -0.35));
    buf.vline(0, 0, TILE - 1, shade(WORLD.concrete, -0.35));
    buf.hline(0, TILE - 1, 32, shade(WORLD.concrete, -0.28), 0.7);
    buf.vline(32, 0, TILE - 1, shade(WORLD.concrete, -0.28), 0.7);
  },
  cobble: (buf, rng) => {
    buf.fill(shade(WORLD.cobble, -0.3));
    for (let y = 0; y < TILE; y += 5) {
      const stagger = y / 5 % 2 === 0 ? 0 : 3;
      for (let x = -3; x < TILE; x += 6) {
        const c = mix(WORLD.cobble, shade(WORLD.cobble, rng.range(-0.3, 0.25)), 1);
        buf.roundRect(x + stagger, y, 5, 4, 1, c);
      }
    }
  },
  dirt: (buf, rng) => {
    buf.fill(WORLD.dirt);
    speckle(buf, rng, WORLD.dirtDark, 0.22, 0.8);
    speckle(buf, rng, shade(WORLD.dirt, 0.2), 0.08, 0.5);
    for (const y of [18, 44]) {
      for (let x = 0; x < TILE; x++) {
        buf.blend(x, y + rng.int(-1, 1), WORLD.dirtDark, 0.5);
      }
    }
  },
  gravel: (buf, rng) => {
    buf.fill(shade(WORLD.gravel, -0.25));
    for (let i = 0; i < 520; i++) {
      const x = rng.int(0, TILE - 1), y = rng.int(0, TILE - 1);
      const c = shade(WORLD.gravel, rng.range(-0.2, 0.3));
      buf.set(x, y, c);
      if (rng.chance(0.4)) buf.set((x + 1) % TILE, y, shade(c, -0.2));
    }
  },
  grass: (buf, rng) => {
    buf.fill(WORLD.grass);
    speckle(buf, rng, WORLD.grassDark, 0.26, 0.8);
    speckle(buf, rng, WORLD.grassDry, 0.06, 0.5);
    for (let i = 0; i < 90; i++) {
      const x = rng.int(0, TILE - 1), y = rng.int(0, TILE - 2);
      buf.set(x, y, shade(WORLD.grass, 0.25));
      buf.set(x, y + 1, WORLD.grassDark);
    }
  },
  sand: (buf, rng) => {
    buf.fill(WORLD.sand);
    speckle(buf, rng, shade(WORLD.sand, -0.18), 0.18, 0.6);
    for (let y = 0; y < TILE; y += 7) {
      for (let x = 0; x < TILE; x++) {
        buf.blend(x, (y + Math.round(Math.sin(x * 0.2) * 2) + TILE) % TILE, shade(WORLD.sand, -0.12), 0.5);
      }
    }
  },
  rock: (buf, rng) => {
    buf.fill(WORLD.rock);
    for (let i = 0; i < 26; i++) {
      const x = rng.int(0, TILE - 1), y = rng.int(0, TILE - 1);
      const r = rng.int(3, 8);
      buf.ellipse(x, y, r, Math.round(r * 0.7), shade(WORLD.rock, rng.range(-0.25, 0.2)));
    }
    speckle(buf, rng, WORLD.rockDark, 0.12, 0.6);
  },
  water: (buf, rng) => {
    buf.fill(WORLD.water);
    for (let y = 0; y < TILE; y++) {
      const t = 0.5 + 0.5 * Math.sin(y * 0.4);
      buf.hline(0, TILE - 1, y, mix(WORLD.water, WORLD.waterLight, t * 0.25));
    }
    for (let i = 0; i < 40; i++) {
      const x = rng.int(0, TILE - 4), y = rng.int(0, TILE - 1);
      buf.hline(x, x + rng.int(1, 3), y, WORLD.waterLight, 0.5);
    }
  },
  metal: (buf, rng) => {
    buf.fill(WORLD.steel);
    for (let x = 0; x < TILE; x += 8) {
      buf.vline(x, 0, TILE - 1, WORLD.steelDark);
      buf.vline(x + 1, 0, TILE - 1, shade(WORLD.steel, 0.14));
    }
    speckle(buf, rng, WORLD.rust, 0.03, 0.4);
  }
};
var TERRAIN_KINDS = Object.keys(TERRAIN);
var buildingCache = /* @__PURE__ */ new Map();
function buildingSprite(p) {
  const key = `${p.kind}:${p.w}:${p.d}:${p.height}:${p.seed}`;
  const hit = buildingCache.get(key);
  if (hit) return hit;
  const lift = clamp(Math.round(p.height * 0.34), 8, 150);
  const w = p.w;
  const d = p.d;
  const buf = new PixelBuffer(w + 4, d + lift + 6);
  const emis = new PixelBuffer(buf.w, buf.h);
  const rng = new Rng(`b:${key}`);
  const ox = -2;
  const oy = -lift - 2;
  const pal = BUILDING_PALETTE[p.kind] ?? BUILDING_PALETTE.block;
  const wall = pal.wall(rng);
  const roofCol = pal.roof(rng);
  const roofTop = 2;
  const wallTop = 2 + d;
  for (let y = 0; y < lift; y++) {
    const t = y / Math.max(1, lift - 1);
    const col = t > 0.9 ? shade(wall, -0.5) : mix(shade(wall, 0.08), shade(wall, -0.34), t);
    buf.hline(2, w + 1, wallTop + y, col);
  }
  for (let y = 0; y < d; y++) {
    const t = y / Math.max(1, d - 1);
    buf.hline(2, w + 1, roofTop + y, mix(shade(roofCol, 0.1), shade(roofCol, -0.18), t));
  }
  for (let i = 0; i < w * d * 0.05; i++) {
    buf.blend(2 + rng.int(0, w - 1), roofTop + rng.int(0, d - 1), shade(roofCol, -0.3), 0.3 + rng.next() * 0.4);
  }
  for (let i = 0; i < Math.max(1, Math.round(w * d / 2600)); i++) {
    const px = 2 + rng.int(2, Math.max(3, w - 12));
    const py = roofTop + rng.int(2, Math.max(3, d - 10));
    buf.rect(px, py, rng.int(6, 14), rng.int(4, 9), shade(roofCol, rng.range(-0.18, 0.14)), 0.7);
  }
  buf.hline(2, w + 1, roofTop, shade(roofCol, 0.28));
  buf.hline(2, w + 1, roofTop + 1, shade(roofCol, 0.12));
  buf.vline(2, roofTop, wallTop - 1, shade(roofCol, 0.16));
  buf.vline(w + 1, roofTop, wallTop - 1, shade(roofCol, -0.28));
  buf.hline(2, w + 1, wallTop - 1, shade(roofCol, -0.5));
  buf.hline(2, w + 1, wallTop - 2, shade(roofCol, -0.3));
  pal.roofDetail?.(buf, 2, roofTop, w, d, rng, roofCol);
  if (pal.windows && lift >= 10) {
    const rows = Math.max(1, Math.floor((lift - 4) / 7));
    const cols = Math.max(1, Math.floor((w - 4) / 9));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = 4 + c * 9;
        const y = wallTop + 3 + r * 7;
        if (y + 4 > wallTop + lift - 1) continue;
        const lit = rng.chance(pal.litChance ?? 0.4);
        const col = lit ? rng.chance(0.75) ? WORLD.windowLit : WORLD.windowLitCool : WORLD.glassNight;
        buf.rect(x, y, 5, 4, lit ? col : shade(WORLD.glassNight, 0.1));
        if (lit) emis.rect(x, y, 5, 4, col, 190);
      }
    }
  }
  pal.extra?.(buf, emis, w, d, lift, rng, wallTop);
  buf.outline(rgb(658708));
  const out2 = sprite(buf, emis, ox, oy);
  buildingCache.set(key, out2);
  if (buildingCache.size > 300) buildingCache.delete(buildingCache.keys().next().value);
  return out2;
}
var BUILDING_PALETTE = {
  tower: {
    wall: (r) => mix(rgb(3752783), rgb(4870752), r.next()),
    roof: (r) => shade(rgb(3028288), r.range(-0.1, 0.1)),
    windows: true,
    litChance: 0.46,
    roofDetail: (b, x, y, w, h, r) => {
      b.rect(x + Math.round(w * 0.3), y + Math.round(h * 0.3), Math.round(w * 0.4), Math.max(3, Math.round(h * 0.4)), rgb(2370099));
      b.rect(x + 3, y + 3, 4, 3, rgb(5923698));
      if (r.chance(0.5)) b.rect(x + w - 8, y + 4, 5, 3, rgb(5923698));
      b.hline(x, x + w - 1, y + Math.round(h * 0.5), rgb(3818062), 0.4);
    },
    extra: (b, e, w, d, lift, r) => {
      if (lift < 40) return;
      b.rect(Math.round(w / 2), 3, 2, 2, rgb(16728128));
      e.rect(Math.round(w / 2) - 1, 2, 4, 4, rgb(16728128), 220);
      void r;
    }
  },
  office: {
    wall: (r) => mix(rgb(4477022), rgb(5661295), r.next()),
    roof: () => rgb(3357509),
    windows: true,
    litChance: 0.42,
    roofDetail: (b, x, y, w, h, r) => {
      for (let i = 0; i < 3; i++) {
        if (!r.chance(0.6)) continue;
        b.rect(x + 4 + i * Math.round(w / 3), y + 3, 7, Math.max(3, Math.round(h * 0.4)), rgb(4147027));
      }
    }
  },
  block: {
    wall: (r) => mix(WORLD.brick, rgb(7297612), r.next() * 0.5),
    roof: () => rgb(4866104),
    windows: true,
    litChance: 0.34
  },
  apartment: {
    wall: (r) => mix(rgb(8022620), rgb(9206374), r.next()),
    roof: () => rgb(5260860),
    windows: true,
    litChance: 0.5,
    extra: (b, e, w, d, lift, r, wallTop) => {
      for (let y = 7; y < lift; y += 7) b.hline(3, w, wallTop + y + 4, rgb(3025446), 0.6);
      void e;
      void r;
    }
  },
  shop: {
    wall: (r) => mix(rgb(9075302), rgb(10521714), r.next()),
    roof: () => rgb(5918530),
    windows: false,
    extra: (b, e, w, d, lift, r, wallTop) => {
      const y = wallTop + Math.max(1, lift - 7);
      const col = r.chance(0.5) ? WORLD.windowLit : rgb(12574975);
      b.rect(3, y, w - 2, 6, col);
      e.rect(3, y, w - 2, 6, col, 170);
      for (let x = 3; x < w + 1; x += 6) b.rect(x, y - 2, 3, 2, WORLD.barrierRed);
    }
  },
  neonBar: {
    wall: (r) => mix(rgb(2761780), rgb(3812934), r.next()),
    roof: () => rgb(2235436),
    windows: true,
    litChance: 0.3,
    extra: (b, e, w, d, lift, r, wallTop) => {
      const cols = [WORLD.neonPink, WORLD.neonCyan, WORLD.neonLime, WORLD.neonViolet];
      const c = cols[r.int(0, cols.length - 1)];
      const y = wallTop + Math.max(1, lift - 9);
      b.rect(4, y, w - 4, 2, c);
      e.rect(3, y - 1, w - 2, 4, c, 230);
      if (r.chance(0.6)) {
        const sx = r.chance(0.5) ? 2 : w;
        b.rect(sx, wallTop + 2, 2, Math.max(4, lift - 5), c);
        e.rect(sx - 1, wallTop + 1, 4, Math.max(6, lift - 3), c, 200);
      }
    }
  },
  arcade: {
    wall: (r) => mix(rgb(3025468), rgb(4077136), r.next()),
    roof: () => rgb(2433078),
    windows: true,
    litChance: 0.55,
    extra: (b, e, w, d, lift, r, wallTop) => {
      const y = wallTop + Math.max(1, lift - 8);
      for (let x = 4; x < w; x += 5) {
        const c = r.chance(0.5) ? WORLD.neonCyan : WORLD.neonPink;
        b.rect(x, y, 3, 5, c);
        e.rect(x, y, 3, 5, c, 200);
      }
    }
  },
  warehouse: {
    wall: (r) => mix(rgb(6053992), rgb(7238524), r.next()),
    roof: () => rgb(4672597),
    windows: false,
    roofDetail: (b, x, y, w, h) => {
      for (let i = 0; i < w; i += 4) b.vline(x + i, y, y + h - 1, rgb(4080459));
      b.hline(x, x + w - 1, y + Math.round(h / 2), rgb(5659750), 0.5);
    },
    extra: (b, e, w, d, lift, r, wallTop) => {
      const y = wallTop + Math.max(1, lift - 10);
      for (let x = 5; x < w - 6; x += 18) {
        b.rect(x, y, 12, 9, rgb(3817544));
        for (let i = 0; i < 9; i += 2) b.hline(x, x + 11, y + i, rgb(3028028));
      }
      void e;
      void r;
    }
  },
  factory: {
    wall: (r) => mix(rgb(5591130), rgb(6643560), r.next()),
    roof: () => rgb(4275270),
    windows: true,
    litChance: 0.25,
    roofDetail: (b, x, y, w, h, r) => {
      for (let i = 0; i < 2; i++) {
        if (!r.chance(0.7)) continue;
        const cx = x + 6 + i * Math.round(w * 0.5);
        b.rect(cx, y - 5, 6, 10, rgb(5591130));
        b.rect(cx, y - 6, 6, 2, rgb(7038320));
      }
      for (let i = 4; i < w - 4; i += 7) b.rect(x + i, y + Math.round(h * 0.45), 4, 3, rgb(7312312), 0.7);
    }
  },
  silo: {
    wall: (r) => mix(rgb(9080470), rgb(10133672), r.next()),
    roof: () => rgb(7370109),
    windows: false,
    roofDetail: (b, x, y, w, h) => {
      for (let i = 0; i < w; i += 10) {
        b.ellipse(x + i + 5, y + Math.round(h / 2), 5, Math.min(5, Math.round(h / 2)), rgb(8817556));
        b.ellipse(x + i + 5, y + Math.round(h / 2), 3, Math.min(3, Math.round(h / 3)), rgb(10133672));
      }
    },
    extra: (b, e, w, d, lift, r, wallTop) => {
      for (let i = 0; i < w; i += 10) {
        for (let y = 2; y < lift; y += 4) b.hline(i + 2, i + 9, wallTop + y, rgb(7764868), 0.5);
      }
      void e;
      void r;
    }
  },
  shed: {
    wall: (r) => mix(rgb(6971218), rgb(8155234), r.next()),
    roof: () => rgb(5129788),
    windows: false
  },
  barn: {
    wall: () => WORLD.brickDark,
    roof: () => rgb(6045490),
    windows: false,
    extra: (b, e, w, d, lift, r, wallTop) => {
      const y = wallTop + Math.max(1, lift - 11);
      b.rect(Math.round(w / 2) - 5, y, 10, 10, rgb(3811874));
      b.vline(Math.round(w / 2), y, y + 9, rgb(5126702));
      void e;
      void r;
    }
  },
  farmhouse: {
    wall: (r) => mix(rgb(12101260), rgb(13482910), r.next()),
    roof: () => rgb(7031354),
    windows: true,
    litChance: 0.5
  },
  cabin: {
    wall: (r) => mix(rgb(7033664), rgb(8217420), r.next()),
    roof: () => rgb(4864556),
    windows: true,
    litChance: 0.6,
    extra: (b, e, w, d, lift, r, wallTop) => {
      for (let y = 2; y < lift; y += 3) b.hline(2, w + 1, wallTop + y, rgb(5849391), 0.45);
      void e;
      void r;
    }
  }
};
var BUILDING_KINDS = Object.keys(BUILDING_PALETTE);
var propCache = /* @__PURE__ */ new Map();
var PROP_SIZE = {
  lamp: 10,
  tree: 54,
  pine: 46,
  hydrant: 9,
  bin: 14,
  cone: 9,
  barrier: 44,
  bollard: 8,
  sign: 12,
  box: 30,
  container: 120,
  pallet: 22,
  crane: 86,
  tank: 140,
  hut: 86,
  fence: 40,
  rock: 54,
  bush: 30,
  bench: 26,
  planter: 30,
  neon: 16,
  pump: 26,
  tyreStack: 32,
  light: 14
};
function propSprite(kind, seed = 0) {
  const key = `${kind}:${seed}`;
  const hit = propCache.get(key);
  if (hit) return hit;
  const size = PROP_SIZE[kind] ?? 16;
  const buf = new PixelBuffer(size + 8, size + 20);
  const emis = new PixelBuffer(buf.w, buf.h);
  const rng = new Rng(`p:${key}`);
  const painter = PROPS[kind] ?? PROPS.bollard;
  painter(buf, emis, size, rng);
  buf.outline(rgb(658708));
  const out2 = sprite(buf, emis, -Math.round(buf.w / 2), -Math.round(buf.h * 0.72));
  propCache.set(key, out2);
  if (propCache.size > 260) propCache.delete(propCache.keys().next().value);
  return out2;
}
var PROPS = {
  lamp: (b, e, s) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    b.ellipse(cx, base, 3, 2, rgb(2764602));
    b.rect(cx - 1, base - s * 1.5, 2, s * 1.5, rgb(3817544));
    b.rect(cx - 1, base - s * 1.5, 7, 2, rgb(3817544));
    b.rect(cx + 4, base - s * 1.5, 3, 2, rgb(16766086));
    e.rect(cx + 3, base - s * 1.5 - 1, 5, 4, rgb(16766086), 230);
  },
  light: (b, e, s) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    b.rect(cx - 1, base - s, 2, s, rgb(3817544));
    b.ellipse(cx, base - s, 4, 3, rgb(14478070));
    e.ellipse(cx, base - s, 6, 5, rgb(14478070), 0.8);
  },
  neon: (b, e, s, r) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    const cols = [WORLD.neonPink, WORLD.neonCyan, WORLD.neonLime, WORLD.neonViolet];
    const c = cols[r.int(0, cols.length - 1)];
    b.rect(cx - 1, base - s, 2, s, rgb(2761780));
    b.rect(cx - Math.round(s / 3), base - s - 4, Math.round(s * 0.7), 5, c);
    e.rect(cx - Math.round(s / 3) - 1, base - s - 5, Math.round(s * 0.7) + 2, 7, c, 220);
  },
  tree: (b, e, s, r) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    b.rect(cx - 2, base - Math.round(s * 0.3), 4, Math.round(s * 0.3), rgb(5915442));
    const cr = Math.round(s * 0.42);
    const cy = base - Math.round(s * 0.52);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + r.next();
      b.circle(
        cx + Math.round(Math.cos(a) * cr * 0.4),
        cy + Math.round(Math.sin(a) * cr * 0.3),
        Math.round(cr * 0.62),
        WORLD.foliageDark
      );
    }
    b.circle(cx, cy, Math.round(cr * 0.8), WORLD.foliage);
    b.circle(cx - Math.round(cr * 0.25), cy - Math.round(cr * 0.25), Math.round(cr * 0.5), WORLD.foliageLight);
    void e;
  },
  pine: (b, e, s) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    b.rect(cx - 1, base - Math.round(s * 0.2), 3, Math.round(s * 0.2), rgb(4864040));
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const half = Math.round(lerp(s * 0.42, s * 0.12, t));
      const y = base - Math.round(s * (0.2 + t * 0.7));
      b.polygon([cx - half, y + 4, cx, y - 5, cx + half, y + 4], i === 0 ? WORLD.foliageDark : WORLD.foliage);
      b.polygon([cx - Math.round(half * 0.5), y + 2, cx, y - 3, cx, y + 2], WORLD.foliageLight);
    }
    void e;
  },
  bush: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    for (let i = 0; i < 4; i++) {
      b.circle(cx + r.int(-4, 4), base - 4 + r.int(-3, 1), Math.round(s * 0.3), WORLD.foliageDark);
    }
    b.circle(cx, base - 6, Math.round(s * 0.26), WORLD.foliage);
    void e;
  },
  rock: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.ellipse(cx, base - Math.round(s * 0.16), Math.round(s * 0.46), Math.round(s * 0.3), WORLD.rock);
    b.ellipse(cx - 2, base - Math.round(s * 0.24), Math.round(s * 0.3), Math.round(s * 0.2), shade(WORLD.rock, 0.18));
    for (let i = 0; i < 6; i++) {
      b.set(cx + r.int(-6, 6), base - r.int(2, 10), WORLD.rockDark);
    }
    void e;
  },
  hydrant: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - 2, base - s, 4, s, WORLD.barrierRed);
    b.rect(cx - 3, base - s - 1, 6, 2, shade(WORLD.barrierRed, 0.2));
    b.rect(cx - 4, base - Math.round(s * 0.6), 8, 2, shade(WORLD.barrierRed, -0.2));
    void e;
  },
  bin: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.roundRect(cx - 4, base - s, 8, s, 1, rgb(4147778));
    b.rect(cx - 5, base - s - 1, 10, 2, rgb(5595482));
    void e;
  },
  cone: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.polygon([cx - 4, base, cx, base - s, cx + 4, base], rgb(15234602));
    b.hline(cx - 3, cx + 3, base - Math.round(s * 0.45), rgb(15791354));
    b.rect(cx - 5, base - 1, 10, 2, rgb(13131552));
    void e;
  },
  bollard: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - 1, base - s, 3, s, rgb(5595246));
    b.rect(cx - 1, base - s, 3, 2, rgb(16757575));
    void e;
  },
  sign: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - 1, base - s, 2, s, rgb(6976128));
    const w = Math.round(s * 0.9);
    b.rect(cx - Math.round(w / 2), base - s - 7, w, 7, r.chance(0.5) ? rgb(3107738) : rgb(4160074));
    b.hline(cx - Math.round(w / 2) + 1, cx + Math.round(w / 2) - 2, base - s - 4, rgb(14673648), 0.8);
    void e;
  },
  bench: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - Math.round(s / 2), base - 5, s, 3, rgb(8019522));
    b.rect(cx - Math.round(s / 2), base - 9, s, 2, rgb(9071694));
    b.rect(cx - Math.round(s / 2) + 1, base - 3, 2, 3, rgb(4870232));
    b.rect(cx + Math.round(s / 2) - 3, base - 3, 2, 3, rgb(4870232));
    void e;
  },
  planter: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - Math.round(s / 2), base - 6, s, 6, rgb(9075302));
    b.circle(cx - 3, base - 9, 4, WORLD.foliageDark);
    b.circle(cx + 3, base - 10, 5, WORLD.foliage);
    void e;
  },
  barrier: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - Math.round(s / 2), base - 8, s, 6, WORLD.barrier);
    for (let x = 0; x < s; x += 8) b.rect(cx - Math.round(s / 2) + x, base - 8, 4, 6, WORLD.barrierRed);
    b.rect(cx - Math.round(s / 2), base - 2, s, 2, rgb(5595246));
    void e;
  },
  fence: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    for (let x = -Math.round(s / 2); x < s / 2; x += 6) b.rect(cx + x, base - 10, 2, 10, rgb(6969924));
    b.hline(cx - Math.round(s / 2), cx + Math.round(s / 2), base - 8, rgb(8154194));
    b.hline(cx - Math.round(s / 2), cx + Math.round(s / 2), base - 4, rgb(8154194));
    void e;
  },
  box: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const c = r.chance(0.5) ? rgb(9071694) : rgb(6976128);
    b.rect(cx - Math.round(s / 2), base - s, s, s, c);
    b.rect(cx - Math.round(s / 2), base - s, s, 3, shade(c, 0.2));
    b.hline(cx - Math.round(s / 2), cx + Math.round(s / 2) - 1, base - Math.round(s / 2), shade(c, -0.3));
    void e;
  },
  pallet: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    for (let y = 0; y < 3; y++) b.rect(cx - Math.round(s / 2), base - 4 - y * 3, s, 2, rgb(10124370));
    void e;
  },
  container: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const cols = [rgb(12864058), rgb(3107738), rgb(4160074), rgb(14197306), rgb(9065264)];
    const c = cols[r.int(0, cols.length - 1)];
    const h = Math.round(s * 0.42);
    b.rect(cx - Math.round(s / 2), base - h, s, h, c);
    b.rect(cx - Math.round(s / 2), base - h, s, 4, shade(c, 0.22));
    for (let x = 0; x < s; x += 5) b.vline(cx - Math.round(s / 2) + x, base - h + 4, base - 1, shade(c, -0.18));
    b.rect(cx - Math.round(s / 2), base - h, 3, h, shade(c, -0.3));
    b.rect(cx + Math.round(s / 2) - 3, base - h, 3, h, shade(c, -0.3));
  },
  tyreStack: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    for (let i = 0; i < 3; i++) {
      b.ellipse(cx, base - 3 - i * 4, Math.round(s * 0.4), 3, rgb(2369582));
      b.ellipse(cx, base - 3 - i * 4, Math.round(s * 0.2), 2, rgb(3817544));
    }
    void e;
  },
  crane: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const h = Math.round(s * 0.7);
    b.rect(cx - 3, base - h, 6, h, rgb(14197306));
    for (let y = 0; y < h; y += 5) b.hline(cx - 3, cx + 2, base - h + y, rgb(11041826));
    b.rect(cx - Math.round(s * 0.45), base - h - 4, Math.round(s * 0.9), 4, rgb(14197306));
    b.rect(cx + Math.round(s * 0.3), base - h, 2, Math.round(h * 0.4), rgb(5595246));
    if (r.chance(0.6)) {
      b.rect(cx - 2, base - h - 6, 3, 2, rgb(16728128));
      e.rect(cx - 3, base - h - 7, 5, 4, rgb(16728128), 200);
    }
  },
  tank: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const h = Math.round(s * 0.34);
    b.ellipse(cx, base - h, Math.round(s * 0.46), Math.round(s * 0.2), rgb(10133672));
    b.rect(cx - Math.round(s * 0.46), base - h, Math.round(s * 0.92), h, rgb(9080984));
    for (let x = 0; x < s * 0.9; x += 9) b.vline(cx - Math.round(s * 0.46) + x, base - h, base - 1, rgb(8028296), 0.5);
    b.ellipse(cx, base - h, Math.round(s * 0.34), Math.round(s * 0.14), rgb(11186360));
    void e;
  },
  hut: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const h = Math.round(s * 0.42);
    b.rect(cx - Math.round(s / 2), base - h, s, h, rgb(8022616));
    b.rect(cx - Math.round(s / 2) - 2, base - h - 4, s + 4, 5, rgb(6048828));
    const lit = r.chance(0.5);
    b.rect(cx - 3, base - Math.round(h * 0.6), 6, 5, lit ? WORLD.windowLit : WORLD.glassNight);
    if (lit) e.rect(cx - 3, base - Math.round(h * 0.6), 6, 5, WORLD.windowLit, 180);
  },
  pump: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - 4, base - s, 8, s, rgb(12864058));
    b.rect(cx - 3, base - s + 2, 6, 5, rgb(1778744));
    e.rect(cx - 3, base - s + 2, 6, 5, rgb(6279392), 120);
    b.rect(cx + 3, base - Math.round(s * 0.6), 3, 2, rgb(3817544));
  }
};
var PROP_KINDS = Object.keys(PROPS);
function chequerStrip(width, height = 4) {
  const buf = new PixelBuffer(Math.max(1, width), height);
  const cell2 = Math.max(2, Math.floor(height / 2));
  for (let y = 0; y < height; y += cell2) {
    for (let x = 0; x < width; x += cell2) {
      const on = ((x / cell2 | 0) + (y / cell2 | 0)) % 2 === 0;
      buf.rect(x, y, cell2, cell2, on ? rgb(15265527) : rgb(1185311));
    }
  }
  return buf.toCanvas();
}

// game/tools/lab.src.js
var out = document.getElementById("out");
var head = (t) => {
  const h = document.createElement("h2");
  h.textContent = t;
  out.appendChild(h);
};
var row = () => {
  const d = document.createElement("div");
  d.className = "row";
  out.appendChild(d);
  return d;
};
var cell = (parent, canvas, label, scale = 2) => {
  const c = document.createElement("div");
  c.className = "cell";
  const holder = document.createElement("canvas");
  holder.width = canvas.width * scale;
  holder.height = canvas.height * scale;
  const ctx = holder.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0, holder.width, holder.height);
  c.appendChild(holder);
  const s = document.createElement("span");
  s.textContent = label;
  c.appendChild(s);
  parent.appendChild(c);
};
var line = (t, col = "#dfe6f0") => {
  const p = document.createElement("pre");
  p.style.color = col;
  p.textContent = t;
  out.appendChild(p);
};
head("TYPEFACE");
{
  const r = row();
  cell(r, textCanvas(FONT_MAIN, UI.text, "ABCDEFGHIJKLMNOPQRSTUVWXYZ"), "caps", 2);
  cell(r, textCanvas(FONT_MAIN, UI.text, "abcdefghijklmnopqrstuvwxyz"), "lower", 2);
  const r2 = row();
  cell(r2, textCanvas(FONT_MAIN, UI.amber, "0123456789 .,:;!?-+/()[]<>%"), "digits + punctuation", 2);
  cell(r2, textCanvas(FONT_MAIN, UI.green, "\xC1\xC0\xC2\xC3\xC9\xCA\xCD\xD3\xD4\xD5\xDA\xC7 \xE1\xE0\xE2\xE3\xE9\xEA\xED\xF3\xF4\xF5\xFA\xE7"), "accents", 2);
  const r3 = row();
  cell(r3, textCanvas(FONT_TINY, UI.textDim, "TINY FACE: condicao dos freios 100%"), "tiny", 2);
  cell(r3, textCanvas(FONT_MAIN, UI.text, "Heran\xE7a de Asfalto \xB7 Vale Harbor"), "mixed", 2);
}
head("SILHOUETTES (side elevation)");
{
  const r = row();
  for (const sil of SILHOUETTES) {
    const app = { ...defaultAppearance(), paint: "cobalt", wheel: "fivespoke" };
    cell(r, getCarSide(sil, app, cleanBlemish(), 2), sil, 1);
  }
}
head("THE FLEET");
{
  const r = row();
  for (const v of VEHICLES) {
    const app = { ...defaultAppearance(), ...v.stock };
    cell(r, getCarSide(v.silhouette, app, cleanBlemish(), 2), `${v.make} ${v.model}`, 1);
  }
}
head("PAINT FINISHES");
{
  const r = row();
  for (const p of PAINTS) {
    const app = { ...defaultAppearance(), paint: p.id, wheel: "split", spoiler: "ducktail" };
    cell(r, getCarSide("sports", app, cleanBlemish(), 2), p.id, 1);
  }
}
head("WEAR AND DAMAGE");
{
  const r = row();
  const app = { ...defaultAppearance(), paint: "ember", wheel: "fivespoke" };
  const states = [
    ["fresh", cleanBlemish()],
    ["dirty", { ...cleanBlemish(), dirt: 0.8 }],
    ["rusty", { ...cleanBlemish(), rust: 0.7, dirt: 0.4 }],
    ["dented", { ...cleanBlemish(), dentFront: 0.8, dentLeft: 0.6, glass: 0.5 }],
    ["wrecked", { dirt: 0.9, rust: 0.8, dentFront: 0.9, dentRear: 0.8, dentLeft: 0.9, dentRight: 0.7, glass: 0.9 }]
  ];
  for (const [label, b] of states) cell(r, getCarSide("coupe", app, b, 3), label, 1);
}
head("ROTATION SHEET (16 of 64 headings)");
{
  const r = row();
  const app = { ...defaultAppearance(), paint: "signal_red", wheel: "split", spoiler: "gt", decal: "racing" };
  const sheet = getCarSheet("supercar", app, cleanBlemish());
  for (let a = 0; a < 64; a += 4) {
    const c = document.createElement("canvas");
    c.width = sheet.cell * 2;
    c.height = sheet.cell * 2;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet.sheet, a * sheet.cell, 0, sheet.cell, sheet.cell, 0, 0, c.width, c.height);
    const d = document.createElement("div");
    d.className = "cell";
    d.appendChild(c);
    const s = document.createElement("span");
    s.textContent = `${Math.round(a / 64 * 360)}\xB0`;
    d.appendChild(s);
    r.appendChild(d);
  }
}
head("TOP-DOWN FLEET");
{
  const r = row();
  for (const v of VEHICLES) {
    const app = { ...defaultAppearance(), ...v.stock };
    const sheet = getCarSheet(v.silhouette, app, cleanBlemish());
    const c = document.createElement("canvas");
    c.width = sheet.cell * 2;
    c.height = sheet.cell * 2;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet.sheet, 0, 0, sheet.cell, sheet.cell, 0, 0, c.width, c.height);
    const d = document.createElement("div");
    d.className = "cell";
    d.appendChild(c);
    const s = document.createElement("span");
    s.textContent = v.model;
    d.appendChild(s);
    r.appendChild(d);
  }
}
head("GROUND");
{
  const r = row();
  for (const k of TERRAIN_KINDS) cell(r, terrainTile(k, 0), k, 2);
}
head("BUILDINGS");
{
  const r = row();
  for (const k of BUILDING_KINDS) {
    const sp = buildingSprite({ kind: k, w: 150, d: 130, height: 260, seed: 3 });
    const c = document.createElement("canvas");
    c.width = sp.w * 2;
    c.height = sp.h * 2;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#2b3240";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(sp.canvas, 0, 0, c.width, c.height);
    if (sp.emissive) {
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(sp.emissive, 0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "source-over";
    }
    const d = document.createElement("div");
    d.className = "cell";
    d.appendChild(c);
    const sEl = document.createElement("span");
    sEl.textContent = k;
    d.appendChild(sEl);
    r.appendChild(d);
  }
}
head("STREET FURNITURE");
{
  const r = row();
  for (const k of PROP_KINDS) {
    const sp = propSprite(k, 1);
    const c = document.createElement("canvas");
    c.width = sp.w * 2;
    c.height = sp.h * 2;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#3a4050";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(sp.canvas, 0, 0, c.width, c.height);
    if (sp.emissive) {
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(sp.emissive, 0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "source-over";
    }
    const d = document.createElement("div");
    d.className = "cell";
    d.appendChild(c);
    const sEl = document.createElement("span");
    sEl.textContent = k;
    d.appendChild(sEl);
    r.appendChild(d);
  }
  const r2 = row();
  cell(r2, chequerStrip(160, 6), "chequer", 2);
}
head("VALE HARBOR");
{
  const t0 = performance.now();
  const city = buildValeHarbor();
  const ms = (performance.now() - t0).toFixed(0);
  const W = 760, H = Math.round(760 * city.height / city.width);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  const sx = W / city.width;
  ctx.fillStyle = "#0d1220";
  ctx.fillRect(0, 0, W, H);
  for (const reg of city.regions) {
    const b = reg.bounds;
    ctx.fillStyle = css(reg.accent, 0.1);
    ctx.fillRect(b.x * sx, b.y * sx, b.w * sx, b.h * sx);
    ctx.strokeStyle = css(reg.accent, 0.4);
    ctx.strokeRect(b.x * sx, b.y * sx, b.w * sx, b.h * sx);
  }
  ctx.fillStyle = "#2b3240";
  for (const b of city.buildings) ctx.fillRect(b.x * sx, b.y * sx, b.w * sx, b.d * sx);
  for (const road2 of city.roads) {
    ctx.strokeStyle = road2.surface === "gravel" ? "#9a9384" : road2.surface === "asphaltWorn" ? "#474d5e" : "#5a6376";
    ctx.lineWidth = Math.max(1, road2.half * 2 * sx);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    road2.points.forEach((p, i) => i ? ctx.lineTo(p.x * sx, p.y * sx) : ctx.moveTo(p.x * sx, p.y * sx));
    ctx.stroke();
  }
  ctx.fillStyle = "#8fa0bd";
  for (const p of city.props) ctx.fillRect(p.x * sx - 1, p.y * sx - 1, 2, 2);
  ctx.fillStyle = "#ffb347";
  for (const l of city.landmarks) {
    ctx.beginPath();
    ctx.arc(l.x * sx, l.y * sx, 4, 0, 7);
    ctx.fill();
  }
  out.appendChild(c);
  line(`built in ${ms} ms \xB7 ${city.junctions.size} junctions \xB7 ${city.roads.length} roads \xB7 ${city.buildings.length} buildings \xB7 ${city.props.length} props`);
}
document.title = "Lab READY";
