// Car art.
//
// A car is painted once, from above, into a pixel buffer: body, glass, lamps,
// parts and wear. That painting is rotated into 64 headings and baked into a
// strip, so drawing a car on track is one blit. Two further strips carry only
// the lamps and only the brake lights, which the renderer adds on top at
// night and under braking.
//
// Silhouettes are described as a half-width profile along the body, which is
// what makes a hatch read as a hatch and a supercar as a supercar without
// drawing each one by hand.

import { PixelBuffer } from '../pixel.js';
import { mix, paintRamp, rgb, shade } from '../palette.js';
import { Rng, TAU, clamp01, lerp } from '../util.js';

export const CAR_ANGLES = 64;

const SIL = {
  hatch: { len: 38, wide: 18, cabin: [0.30, 0.72], axles: [0.22, 0.78], roof: 0.78,
    profile: [0.48, 0.80, 0.94, 1.00, 1.00, 1.00, 0.99, 0.96, 0.88, 0.62], tall: 0.92, shape: 'wedge', lamp: 'round', tail: 'tall', nose: 0.5 },
  coupe: { len: 44, wide: 18, cabin: [0.34, 0.70], axles: [0.20, 0.80], roof: 0.74,
    profile: [0.36, 0.72, 0.90, 0.99, 1.00, 1.00, 0.98, 0.92, 0.80, 0.52], tall: 0.80, shape: 'wedge', lamp: 'rect', tail: 'wide', nose: 0.38 },
  sedan: { len: 50, wide: 19, cabin: [0.32, 0.68], axles: [0.20, 0.80], roof: 0.76,
    profile: [0.44, 0.78, 0.92, 0.99, 1.00, 1.00, 0.99, 0.94, 0.84, 0.56], tall: 0.82, shape: 'wedge', lamp: 'rect', tail: 'wide', nose: 0.46 },
  sports: { len: 46, wide: 20, cabin: [0.38, 0.72], axles: [0.21, 0.80], roof: 0.70,
    profile: [0.30, 0.66, 0.88, 0.98, 1.00, 1.00, 0.99, 0.95, 0.86, 0.50], tall: 0.72, shape: 'wedge', lamp: 'slim', tail: 'strip', nose: 0.3 },
  muscle: { len: 50, wide: 21, cabin: [0.36, 0.68], axles: [0.19, 0.81], roof: 0.74,
    profile: [0.46, 0.84, 0.96, 1.00, 1.00, 1.00, 1.00, 0.97, 0.90, 0.60], tall: 0.78, shape: 'wedge', lamp: 'quad', tail: 'quad', nose: 0.48 },
  targa: { len: 44, wide: 19, cabin: [0.40, 0.76], axles: [0.22, 0.80], roof: 0.72,
    profile: [0.34, 0.68, 0.86, 0.96, 1.00, 1.00, 1.00, 0.98, 0.92, 0.58], tall: 0.74, shape: 'wedge', lamp: 'round', tail: 'strip', nose: 0.34 },
  supercar: { len: 48, wide: 22, cabin: [0.40, 0.70], axles: [0.20, 0.82], roof: 0.64,
    profile: [0.26, 0.60, 0.84, 0.96, 1.00, 1.00, 1.00, 0.96, 0.84, 0.44], tall: 0.62, shape: 'wedge', lamp: 'slim', tail: 'strip', nose: 0.24 },
  hyper: { len: 50, wide: 23, cabin: [0.42, 0.70], axles: [0.20, 0.83], roof: 0.60,
    profile: [0.22, 0.56, 0.82, 0.96, 1.00, 1.00, 1.00, 0.95, 0.80, 0.40], tall: 0.58, shape: 'wedge', lamp: 'slim', tail: 'strip', nose: 0.2 },
  proto: { len: 52, wide: 24, cabin: [0.44, 0.68], axles: [0.19, 0.84], roof: 0.56,
    profile: [0.20, 0.52, 0.78, 0.94, 1.00, 1.00, 1.00, 0.94, 0.76, 0.36], tall: 0.54, shape: 'wedge', lamp: 'slim', tail: 'strip', nose: 0.18 },
  offroad: { len: 44, wide: 20, cabin: [0.30, 0.70], axles: [0.21, 0.79], roof: 0.86,
    profile: [0.56, 0.86, 0.96, 1.00, 1.00, 1.00, 1.00, 0.98, 0.92, 0.66], tall: 1.04, shape: 'box', lamp: 'round', tail: 'tall', nose: 0.58 },
  van: { len: 50, wide: 20, cabin: [0.16, 0.44], axles: [0.20, 0.80], roof: 0.92,
    profile: [0.60, 0.92, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 0.98, 0.78], tall: 1.26, shape: 'box', lamp: 'rect', tail: 'tall', nose: 0.62 },
  cityCar: { len: 34, wide: 17, cabin: [0.28, 0.74], axles: [0.22, 0.78], roof: 0.80,
    profile: [0.52, 0.84, 0.96, 1.00, 1.00, 1.00, 0.99, 0.95, 0.88, 0.62], tall: 0.96, shape: 'wedge', lamp: 'round', tail: 'tall', nose: 0.54 },
  taxi: { len: 48, wide: 19, cabin: [0.30, 0.68], axles: [0.20, 0.80], roof: 0.78,
    profile: [0.46, 0.80, 0.94, 1.00, 1.00, 1.00, 0.99, 0.94, 0.86, 0.58], tall: 0.86, shape: 'wedge', lamp: 'rect', tail: 'wide', nose: 0.48, sign: true },
  truck: { len: 68, wide: 24, cabin: [0.06, 0.30], axles: [0.16, 0.86], roof: 0.96,
    profile: [0.66, 0.96, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 0.88], tall: 1.34, shape: 'box', lamp: 'rect', tail: 'tall', nose: 0.7 },
  bus: { len: 78, wide: 25, cabin: [0.04, 0.22], axles: [0.14, 0.88], roof: 1.0,
    profile: [0.78, 0.98, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 0.92], tall: 1.44, shape: 'box', lamp: 'rect', tail: 'tall', nose: 0.8 },
};

export const SILHOUETTES = Object.keys(SIL);
export const silhouette = (id) => SIL[id] ?? SIL.coupe;

export function defaultAppearance() {
  return { paint: 'primer', paintSecondary: 'graphite', wheel: 'steel', spoiler: 'none',
    bumper: 'stock', exhaust: 'stock', decal: 'none', lights: 'stock', tint: 0.35 };
}

export function cleanBlemish() {
  return { dirt: 0, rust: 0, dentFront: 0, dentRear: 0, dentLeft: 0, dentRight: 0, glass: 0 };
}

/** Wear is bucketed so near-identical states share one baked sheet. */
function blemishKey(b) {
  const q = (v) => Math.round(clamp01(v ?? 0) * 4);
  return `${q(b.dirt)}${q(b.rust)}${q(b.dentFront)}${q(b.dentRear)}${q(b.dentLeft)}${q(b.dentRight)}${q(b.glass)}`;
}

export function appearanceKey(a) {
  return [a.paint, a.paintSecondary, a.wheel, a.spoiler, a.bumper, a.exhaust, a.decal, a.lights, (a.tint ?? 0).toFixed(2)].join('_');
}

function halfAt(sil, t) {
  const p = sil.profile;
  const f = clamp01(t) * (p.length - 1);
  const i = Math.floor(f);
  const k = f - i;
  return lerp(p[i], p[Math.min(p.length - 1, i + 1)], k) * (sil.wide / 2);
}

const WHEEL_COLOUR = {
  steel: [rgb(0x3a3f48), rgb(0x6a7280)], hubcap: [rgb(0x3a3f48), rgb(0xb8c0cc)],
  fivespoke: [rgb(0x2e333a), rgb(0xa8b2c0)], mesh: [rgb(0x2a2e34), rgb(0x8d96a4)],
  spoke10: [rgb(0x2e333a), rgb(0xc2cad6)], deepdish: [rgb(0x2a2e34), rgb(0xd4b45a)],
  split: [rgb(0x2a2e34), rgb(0xdce4ee)], turbofan: [rgb(0x30353c), rgb(0x9aa4b2)],
  blade: [rgb(0x24282e), rgb(0xe0e6ee)], race: [rgb(0x22262c), rgb(0xffb347)],
};

const LAMP_WARM = rgb(0xfff0c0);
const LAMP_COOL = rgb(0xdcecff);
const TAIL_RED = rgb(0xff5050);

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

  // ---- wheels, drawn first so the body overlaps them ---------------------
  const [tyreCol, rimCol] = WHEEL_COLOUR[app.wheel] ?? WHEEL_COLOUR.steel;
  const wheelR = Math.max(3, Math.round(W * 0.17));
  const wheelW = Math.max(5, Math.round(L * 0.11));
  for (const ax of sil.axles) {
    const px = cx0 + ax * L;
    for (const side of [-1, 1]) {
      // Sit the tyre just inside the body so it cannot poke out of a corner
      // once the sprite is rotated.
      const bodyHalf = halfAt(sil, ax);
      const py = cy + side * Math.max(wheelR * 0.6, Math.min(W / 2 - wheelR * 0.5, bodyHalf - wheelR * 0.35));
      day.roundRect(Math.round(px - wheelW / 2), Math.round(py - wheelR), wheelW, wheelR * 2, 1, tyreCol);
      day.rect(Math.round(px - wheelW / 2) + 1, Math.round(py - 1), Math.max(1, wheelW - 2), 2, shade(rimCol, -0.45));
    }
  }

  // ---- body ---------------------------------------------------------------
  // Across the car: dark at the sills, base in the middle, a highlight band
  // along the shoulder. That is the whole lighting model, and it is enough.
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

  // ---- bumpers ------------------------------------------------------------
  if (app.bumper === 'splitter' || app.bumper === 'aggressive') {
    const half = halfAt(sil, 0.02);
    day.rect(cx0 - 2, Math.round(cy - half), 3, Math.round(half * 2), shade(body[1], -0.2));
  }
  if (app.bumper === 'rally') {
    const half = halfAt(sil, 0.06);
    day.rect(cx0 - 1, Math.round(cy - half * 0.8), 2, Math.round(half * 1.6), rgb(0x8d96a4));
  }

  // ---- glass --------------------------------------------------------------
  // Windscreen, roof and rear screen. Getting these the wrong way round makes
  // every car read as one solid slab, which is the easiest mistake here.
  const tint = clamp01(app.tint ?? 0.35);
  const glassBase = mix(rgb(0x7fa8cc), rgb(0x11161f), tint);
  const [c0, c1] = sil.cabin;
  for (let i = 0; i < L; i++) {
    const t = i / (L - 1);
    if (t < c0 || t > c1) continue;
    const half = halfAt(sil, t) * sil.roof;
    const u = (t - c0) / Math.max(0.001, c1 - c0);
    const x = cx0 + i;
    const isRoof = u > 0.26 && u < 0.74;
    for (let j = -Math.round(half); j <= Math.round(half); j++) {
      const edge = Math.abs(j) / Math.max(1, half);
      if (isRoof) {
        day.set(x, Math.round(cy + j), app.decal === 'works' ? second[2] : body[edge > 0.7 ? 1 : edge > 0.35 ? 2 : 3]);
      } else {
        day.set(x, Math.round(cy + j), edge > 0.82 ? shade(glassBase, -0.35) : edge > 0.5 ? glassBase : shade(glassBase, 0.18));
      }
    }
    if (Math.abs(u - 0.26) < 0.025 || Math.abs(u - 0.74) < 0.025) {
      for (let j = -Math.round(half); j <= Math.round(half); j++) day.set(x, Math.round(cy + j), body[1]);
    }
  }

  paintDecal(day, app.decal, sil, cx0, cy, L, W, second);

  // ---- spoiler ------------------------------------------------------------
  if (app.spoiler && app.spoiler !== 'none') {
    const t = app.spoiler === 'lip' ? 0.95 : 0.92;
    const half = halfAt(sil, t);
    const sx = Math.round(cx0 + t * L);
    const height = app.spoiler === 'lip' ? 1 : app.spoiler === 'ducktail' ? 2 : 3;
    const big = app.spoiler === 'gt' || app.spoiler === 'active';
    const span = big ? half * 1.18 : half;
    day.rect(sx, Math.round(cy - span), height, Math.round(span * 2), shade(body[1], -0.1));
    if (big) {
      day.rect(sx - 1, Math.round(cy - span), height + 2, 2, body[0]);
      day.rect(sx - 1, Math.round(cy + span - 1), height + 2, 2, body[0]);
    }
  }

  // ---- exhaust ------------------------------------------------------------
  if (app.exhaust && app.exhaust !== 'stock') {
    const pipes = app.exhaust === 'quad' ? 4 : app.exhaust === 'dual' ? 2 : 1;
    for (let k = 0; k < pipes; k++) {
      const off = (k - (pipes - 1) / 2) * 3;
      day.rect(cx0 + L - 1, Math.round(cy + off) - 1, 2, 2, rgb(0x9aa4b2));
    }
  }

  paintLamps(day, lamps, brake, sil, cx0, cy, L, app.lights === 'xenon' ? LAMP_COOL : LAMP_WARM);
  if (app.lights === 'underglow') {
    const half = halfAt(sil, 0.5);
    for (let i = 4; i < L - 4; i += 2) {
      lamps.set(cx0 + i, Math.round(cy - half - 1), rgb(0xa46bf5), 150);
      lamps.set(cx0 + i, Math.round(cy + half + 1), rgb(0xa46bf5), 150);
    }
  }
  if (sil.sign) {
    day.rect(Math.round(cx0 + L * 0.44), Math.round(cy - 3), 5, 6, rgb(0xe8c349));
    lamps.rect(Math.round(cx0 + L * 0.44), Math.round(cy - 3), 5, 6, rgb(0xe8c349), 180);
  }

  paintWear(day, blem, sil, cx0, cy, L, W, rng);
  day.innerShade(rgb(0x05070c), 0.3);
  day.outline(rgb(0x0a0d14));
  return { day, lamps, brake };
}

function paintDecal(buf, decal, sil, cx0, cy, L, W, second) {
  if (!decal || decal === 'none') return;
  const col = second[3];
  if (decal === 'stripes') {
    for (const off of [-2, 2]) for (let i = 2; i < L - 2; i++) buf.set(cx0 + i, Math.round(cy + off), col);
  } else if (decal === 'racing') {
    for (const side of [-1, 1]) {
      const y = Math.round(cy + side * (W * 0.3));
      const x = Math.round(cx0 + L * 0.5);
      buf.circle(x, y, 3, rgb(0xf0f4fa));
      buf.rect(x - 1, y - 1, 2, 2, rgb(0x14181f));
    }
  } else if (decal === 'flames') {
    for (let i = 2; i < L * 0.5; i++) {
      const t = i / (L * 0.5);
      const spread = Math.round((1 - t) * W * 0.3);
      for (let j = -spread; j <= spread; j += 2) buf.set(cx0 + i, Math.round(cy + j), mix(rgb(0xff8a2a), rgb(0xffe066), t));
    }
  } else if (decal === 'checker') {
    for (let i = Math.round(L * 0.42); i < L * 0.58; i++) {
      for (let j = -Math.round(W * 0.42); j <= W * 0.42; j++) {
        if (((i >> 1) + (j >> 1)) % 2 === 0) buf.set(cx0 + i, Math.round(cy + j), rgb(0xe8eef7));
      }
    }
  } else if (decal === 'works') {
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
  const place = (x, y, w, h) => { day.rect(x, y, w, h, headCol); lamps.rect(x, y, w, h, headCol, 220); };
  if (sil.lamp === 'round') {
    for (const side of [-1, 1]) place(cx0 + 1, Math.round(cy + side * noseHalf * 0.55) - 1, 2, 3);
  } else if (sil.lamp === 'slim') {
    for (const side of [-1, 1]) place(cx0 + 1, Math.round(cy + side * noseHalf * 0.6) - 1, 3, 2);
  } else if (sil.lamp === 'quad') {
    for (const side of [-1, 1]) for (const k of [0.38, 0.72]) place(cx0 + 1, Math.round(cy + side * noseHalf * k) - 1, 2, 2);
  } else {
    for (const side of [-1, 1]) place(cx0 + 1, Math.round(cy + side * noseHalf * 0.58) - 1, 3, 3);
  }

  // Tail lamps glow dimly at night and brightly under braking, which is why
  // the two live on separate strips.
  const tailDim = shade(TAIL_RED, -0.45);
  if (sil.tail === 'strip') {
    const y0 = Math.round(cy - tailHalf * 0.72);
    const y1 = Math.round(cy + tailHalf * 0.72);
    const hh = Math.max(1, y1 - y0);
    day.rect(cx0 + L - 3, y0, 2, hh, tailDim);
    lamps.rect(cx0 + L - 3, y0, 2, hh, TAIL_RED, 150);
    brake.rect(cx0 + L - 3, y0, 2, hh, TAIL_RED, 255);
  } else {
    const count = sil.tail === 'quad' ? 2 : 1;
    for (const side of [-1, 1]) {
      for (let k = 0; k < count; k++) {
        const f = count === 1 ? 0.6 : 0.42 + k * 0.38;
        const y = Math.round(cy + side * tailHalf * f) - 1;
        const hh = sil.tail === 'tall' ? 4 : 2;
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
      // Grime collects low on the flanks and behind the wheels.
      if (Math.abs(y - cy) < half * 0.45 && rng.chance(0.7)) continue;
      buf.blend(Math.round(cx0 + t * L), y, rgb(0x4a4136), 0.18 + rng.next() * 0.3);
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
        buf.blend(x + dx, y + dy, rgb(0x8a5330), 0.35 + rng.next() * 0.45);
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
      buf.blend(x, y, rgb(0x2a2f38), 0.3 + rng.next() * 0.5);
      if (rng.chance(amount * 0.5)) buf.set(x, y + (rng.chance(0.5) ? 1 : -1), rgb(0x1a1e26));
    }
  };
  dent(0.0, 0.22, 0, b.dentFront);
  dent(0.78, 1.0, 0, b.dentRear);
  dent(0.2, 0.8, -1, b.dentLeft);
  dent(0.2, 0.8, 1, b.dentRight);
  if (b.glass > 0.1) {
    const [c0, c1] = sil.cabin;
    for (let i = 0; i < Math.round(b.glass * 5); i++) {
      const t = rng.range(c0, c1);
      const x = Math.round(cx0 + t * L);
      const y = Math.round(cy + rng.spread(W * 0.3));
      buf.line(x, y, x + Math.round(rng.spread(5)), y + Math.round(rng.spread(4)), rgb(0xd8e2ee), 0.75);
    }
  }
}

// ------------------------------------------------------------------ baking

// Big enough to hold a full field, the traffic's liveries and the menus at
// once. A sheet is 64 small cells, so a few hundred is a few megabytes.
const SHEET_CACHE_MAX = 240;
const sheetCache = new Map();
const sideCache = new Map();
export function clearCarCache() { sheetCache.clear(); sideCache.clear(); }

/** Both forms are used: a silhouette id, or the vehicle that names one. */
const silIdOf = (x) => (typeof x === 'string' ? x : x?.silhouette ?? x?.sil ?? 'coupe');

export function getCarSheet(sil_, app, blem, variant = 0) {
  const silId = silIdOf(sil_);
  const key = `${silId}|${appearanceKey(app)}|${blemishKey(blem ?? cleanBlemish())}|${variant}`;
  const hit = sheetCache.get(key);
  if (hit) {
    // Least-recently-used, not first-in-first-out: with a city full of
    // traffic the working set is larger than any sensible cap, and a FIFO
    // cache evicts precisely the sheet about to be asked for again.
    sheetCache.delete(key);
    sheetCache.set(key, hit);
    return hit;
  }

  const { day, lamps, brake } = paintCar(silId, app, blem ?? cleanBlemish(), variant);
  const cell = Math.ceil(Math.hypot(day.w, day.h)) + 2;
  const strip = new PixelBuffer(cell * CAR_ANGLES, cell);
  const lampStrip = new PixelBuffer(cell * CAR_ANGLES, cell);
  const brakeStrip = new PixelBuffer(cell * CAR_ANGLES, cell);
  for (let a = 0; a < CAR_ANGLES; a++) {
    const angle = (a / CAR_ANGLES) * TAU;
    strip.blit(day.rotated(angle, cell, cell), a * cell, 0);
    lampStrip.blit(lamps.rotated(angle, cell, cell), a * cell, 0);
    brakeStrip.blit(brake.rotated(angle, cell, cell), a * cell, 0);
  }
  const sil = silhouette(silId);
  const built = {
    sheet: strip.toCanvas(), lights: lampStrip.toCanvas(), brake: brakeStrip.toCanvas(),
    cell, lengthPx: sil.len, widthPx: sil.wide,
  };
  sheetCache.set(key, built);
  while (sheetCache.size > SHEET_CACHE_MAX) sheetCache.delete(sheetCache.keys().next().value);
  return built;
}

export function angleCell(heading) {
  const t = ((heading % TAU) + TAU) % TAU;
  return Math.round((t / TAU) * CAR_ANGLES) % CAR_ANGLES;
}

// ----------------------------------------------------------- side elevation

/**
 * A side view for the garage, the dealer and the menus: a car seen from above
 * tells you nothing about its shape.
 */
export function getCarSide(sil_, app, blem, scale = 2) {
  const silId = silIdOf(sil_);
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
  const beltY = baseY - Math.round(H * (sil.shape === 'box' ? 0.62 : 0.52));
  const roofY = sil.shape === 'box' ? roofTop + 1 : roofTop + Math.round(H * (1 - sil.roof) * 0.5);

  // Nose, bonnet, screen, roof, rear screen, tail — one continuous roof line.
  // A box-shaped body (van, truck, bus) carries its roof almost the whole
  // length instead of tapering, which is the difference between a panel van
  // and a long low coupe.
  const boxy = sil.shape === 'box';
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
  const glassBase = mix(rgb(0x7fa8cc), rgb(0x11161f), tint);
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
      for (let y = baseY - 2 - dy; y < baseY - 1; y++) buf.set(wx + dx, y, rgb(0x14171d));
    }
    const wy = baseY - 2 - Math.round(wr * 0.1);
    buf.circle(wx, wy, wr, tyreCol);
    buf.circle(wx, wy, Math.max(1, wr - 2), rimCol);
    buf.circle(wx, wy, Math.max(1, wr - 4), shade(rimCol, -0.35));
  }

  buf.rect(x0, beltY - 1, 2, 3, app.lights === 'xenon' ? LAMP_COOL : LAMP_WARM);
  buf.rect(x0 + L - 2, beltY - 1, 2, 3, TAIL_RED);
  if (app.spoiler && app.spoiler !== 'none') {
    const lift = app.spoiler === 'lip' ? 1 : app.spoiler === 'ducktail' ? 2 : 4;
    const sx = x0 + L - 3;
    buf.rect(sx - 3, Math.round(topAt(0.97)) - lift, 6, 2, shade(body[1], -0.1));
    if (lift > 2) buf.rect(sx, Math.round(topAt(0.97)) - lift, 1, lift, body[1]);
  }
  if (app.decal === 'stripes') for (let i = 2; i < L - 2; i++) buf.set(x0 + i, beltY + 2, second[3]);
  if (app.decal === 'racing') buf.circle(Math.round(x0 + L * 0.5), beltY + Math.round(H * 0.18), 3, rgb(0xf0f4fa));

  // Wear shows here too, because this is the view the player studies.
  if (b.rust > 0.05) {
    for (let i = 0; i < Math.round(b.rust * 30); i++) {
      buf.blend(x0 + Math.round(rng.range(2, L - 2)), Math.round(rng.range(beltY + 1, baseY - 3)), rgb(0x8a5330), 0.4 + rng.next() * 0.4);
    }
  }
  if (b.dirt > 0.05) {
    for (let i = 0; i < Math.round(b.dirt * 50); i++) {
      buf.blend(x0 + Math.round(rng.range(1, L - 1)), Math.round(rng.range(baseY - H * 0.4, baseY - 2)), rgb(0x4a4136), 0.2 + rng.next() * 0.3);
    }
  }
  const dents = (b.dentFront + b.dentRear + b.dentLeft + b.dentRight) / 4;
  if (dents > 0.05) {
    for (let i = 0; i < Math.round(dents * 24); i++) {
      buf.blend(x0 + Math.round(rng.range(1, L - 1)), Math.round(rng.range(beltY, baseY - 3)), rgb(0x2a2f38), 0.35 + rng.next() * 0.45);
    }
  }

  buf.outline(rgb(0x0a0d14));
  const out = buf.scaled(scale).toCanvas();
  sideCache.set(key, out);
  if (sideCache.size > 90) sideCache.delete(sideCache.keys().next().value);
  return out;
}

/** The side view fitted into a box, for lists and cards. */
/**
 * A thumbnail that fits a box. Called as carThumb(car, app, size) or
 * carThumb(car, app, w, h, blem); a single size means a 16:9-ish box, which
 * is what every list in the interface wants.
 */
export function carThumb(sil_, app, w, h, blem) {
  const silId = silIdOf(sil_);
  if (h === undefined || typeof h !== 'number') {
    blem = h;
    h = Math.max(6, Math.round(w * 0.46));
  }
  const src = getCarSide(silId, app, blem ?? cleanBlemish(), 1);
  const out = new PixelBuffer(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))).toCanvas();
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const scale = Math.max(1, Math.floor(Math.min(w / src.width, h / src.height)));
  ctx.drawImage(src, Math.round((w - src.width * scale) / 2), Math.round((h - src.height * scale) / 2),
    src.width * scale, src.height * scale);
  return out;
}
