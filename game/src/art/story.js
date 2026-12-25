// Story illustrations.
//
// Each beat has a drawn scene rather than a panel of text. Built the way
// everything else is: a pixel buffer painted with primitives and baked once,
// at 256x144, which the story screen scales up. Every picture carries a day
// layer, an emissive layer for lamps and windows, and an optional foreground
// the dialogue box sits behind.

import { PixelBuffer } from '../pixel.js';
import { UI, WORLD, mix, rgb, shade } from '../palette.js';

/** Lighten towards white, the counterpart of shade(). */
const tint = (c, k) => mix(c, rgb(0xffffff), k);
import { Rng, clamp01, lerp } from '../util.js';

export const ART_W = 256;
export const ART_H = 144;

const cache = new Map();
export function clearStoryArt() { cache.clear(); }

export function storyArt(id) {
  const hit = cache.get(id);
  if (hit) return hit;
  const day = new PixelBuffer(ART_W, ART_H);
  const emis = new PixelBuffer(ART_W, ART_H);
  const fore = new PixelBuffer(ART_W, ART_H);
  const rng = new Rng(`story:${id}`);
  (PAINTERS[id] ?? PAINTERS.lockup)(day, emis, fore, rng);
  const built = {
    canvas: day.toCanvas(),
    emissive: emis.bounds() ? emis.toCanvas() : null,
    foreground: fore.bounds() ? fore.toCanvas() : null,
  };
  cache.set(id, built);
  return built;
}

export const STORY_ART_IDS = () => Object.keys(PAINTERS);

// ------------------------------------------------------------ scenery parts

/** Quantised vertical wash, so the sky reads as pixel art, not a gradient. */
function sky(buf, top, bottom, horizon) {
  for (let y = 0; y < horizon; y++) {
    const q = Math.floor((y / Math.max(1, horizon - 1)) * 8) / 7;
    buf.hline(0, buf.w - 1, y, mix(top, bottom, Math.min(1, q)));
  }
}

function skyline(buf, emis, rng, baseY, colour, lit, chance, minH, maxH) {
  let x = -4;
  while (x < buf.w + 4) {
    const w = 8 + Math.floor(rng.next() * 18);
    const h = minH + Math.floor(rng.next() * (maxH - minH));
    const top = baseY - h;
    buf.rect(x, top, w, h, colour);
    buf.hline(x, x + w - 1, top, tint(colour, 0.12));
    if (rng.chance(0.4)) buf.rect(x + Math.floor(w / 2) - 1, top - 4 - Math.floor(rng.next() * 5), 2 + Math.floor(rng.next() * 3), 6, colour);
    for (let wy = top + 3; wy < baseY - 3; wy += 4) {
      for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        if (!rng.chance(chance)) continue;
        buf.set(wx, wy, lit);
        emis.set(wx, wy, lit, 190);
      }
    }
    x += w + 1 + Math.floor(rng.next() * 3);
  }
}

function corrugated(buf, x, y, w, h, base, rng) {
  buf.rect(x, y, w, h, base);
  for (let i = 0; i < w; i += 4) {
    buf.vline(x + i, y, y + h - 1, shade(base, -0.18));
    buf.vline(x + i + 1, y, y + h - 1, tint(base, 0.08));
  }
  for (let i = 0; i < w; i++) {
    if (!rng.chance(0.22)) continue;
    for (let j = 0; j < 1 + Math.floor(rng.next() * 5); j++) {
      buf.blend(x + i, y + h - 1 - j, WORLD.rust, 0.35 + rng.next() * 0.4);
    }
  }
}

function floor(buf, y, base, rng, sheen = 0.2) {
  for (let i = 0; i < buf.h - y; i++) {
    buf.hline(0, buf.w - 1, y + i, mix(base, shade(base, -0.35), (i / Math.max(1, buf.h - y)) * 0.8));
  }
  for (let i = 0; i < Math.round(buf.w * sheen); i++) {
    buf.blend(Math.floor(rng.next() * buf.w), y + Math.floor(rng.next() * (buf.h - y)),
      tint(base, 0.4), 0.2 + rng.next() * 0.3);
  }
}

/** A car under a dust sheet: the shape reads, the detail does not. */
function sheetedCar(buf, cx, baseY, w, sheetCol) {
  const h = Math.round(w * 0.38);
  const x0 = cx - Math.round(w / 2);
  for (let i = 0; i < h; i++) {
    const t = i / (h - 1);
    const inset = Math.round(Math.pow(t, 1.7) * w * 0.16);
    const cabin = t > 0.42 ? Math.round((t - 0.42) * w * 0.34) : 0;
    buf.hline(x0 + inset + cabin, x0 + w - inset - cabin - 1, baseY - h + i,
      mix(sheetCol, shade(sheetCol, -0.4), t * 0.5));
  }
  for (let f = 0; f < 5; f++) {
    const fx = x0 + Math.round(w * (0.18 + f * 0.16));
    buf.vline(fx, baseY - h + 6, baseY - 2, shade(sheetCol, -0.24));
    buf.vline(fx + 1, baseY - h + 8, baseY - 2, tint(sheetCol, 0.14));
  }
  buf.rect(x0 + 4, baseY - 2, w - 8, 2, rgb(0x14161c));
  buf.ellipse(x0 + Math.round(w * 0.22), baseY - 1, 6, 3, rgb(0x1a1c22));
  buf.ellipse(x0 + Math.round(w * 0.78), baseY - 1, 6, 3, rgb(0x1a1c22));
}

/** A three-quarter car, where the machine has to be recognisable. */
function heroCar(buf, cx, baseY, w, body, glass, emis, lampsOn) {
  const h = Math.round(w * 0.34);
  const x0 = cx - Math.round(w / 2);
  const roofTop = baseY - h;
  buf.roundRect(x0, baseY - Math.round(h * 0.58), w, Math.round(h * 0.58), 3, body);
  const cw = Math.round(w * 0.52);
  const cx0 = x0 + Math.round(w * 0.24);
  buf.polygon([cx0, baseY - Math.round(h * 0.56), cx0 + Math.round(cw * 0.18), roofTop,
    cx0 + cw - Math.round(cw * 0.14), roofTop, cx0 + cw, baseY - Math.round(h * 0.56)], shade(body, -0.12));
  buf.polygon([cx0 + 3, baseY - Math.round(h * 0.58), cx0 + Math.round(cw * 0.2) + 2, roofTop + 2,
    cx0 + cw - Math.round(cw * 0.16) - 2, roofTop + 2, cx0 + cw - 3, baseY - Math.round(h * 0.58)], glass);
  buf.hline(x0 + 2, x0 + w - 3, baseY - Math.round(h * 0.58), tint(body, 0.3));
  buf.hline(x0 + 3, x0 + w - 4, baseY - 3, shade(body, -0.45));
  for (const t of [0.2, 0.8]) {
    const wx = x0 + Math.round(w * t);
    buf.ellipse(wx, baseY - 2, 7, 6, rgb(0x14161c));
    buf.ellipse(wx, baseY - 2, 4, 3, rgb(0x4c525e));
    buf.ellipse(wx, baseY - 2, 2, 1, rgb(0x8d95a4));
  }
  const lampY = baseY - Math.round(h * 0.4);
  buf.rect(x0 + w - 5, lampY, 4, 3, lampsOn ? rgb(0xfff0c0) : rgb(0xb9c1cd));
  buf.rect(x0 + 1, lampY, 3, 3, lampsOn ? rgb(0xff6b6b) : rgb(0x8a3a3a));
  if (emis && lampsOn) {
    emis.rect(x0 + w - 5, lampY, 4, 3, rgb(0xfff0c0), 220);
    emis.rect(x0 + 1, lampY, 3, 3, rgb(0xff6b6b), 200);
    for (let i = 0; i < 40; i++) {
      emis.set(x0 + w + i, lampY + 1 + Math.round(i * 0.08), rgb(0xffe9b0), Math.max(0, 60 - i));
    }
  }
  buf.ellipse(cx, baseY + 1, Math.round(w * 0.52), 3, rgb(0x05070c), 0.45);
}

/** People are never detailed, only present. */
function figure(buf, x, baseY, height, col, facing = 1) {
  const headR = Math.max(2, Math.round(height * 0.1));
  buf.circle(x, baseY - height + headR, headR, col);
  buf.rect(x - Math.round(height * 0.09), baseY - height + headR * 2, Math.round(height * 0.18), Math.round(height * 0.42), col);
  buf.rect(x - Math.round(height * 0.08), baseY - Math.round(height * 0.46), Math.max(1, Math.round(height * 0.07)), Math.round(height * 0.46), col);
  buf.rect(x + Math.round(height * 0.02), baseY - Math.round(height * 0.46), Math.max(1, Math.round(height * 0.07)), Math.round(height * 0.46), col);
  buf.line(x + Math.round(height * 0.08) * facing, baseY - height + headR * 2 + 2,
    x + Math.round(height * 0.2) * facing, baseY - Math.round(height * 0.42), col);
}

function lamp(buf, emis, x, baseY, h, glow) {
  buf.vline(x, baseY - h, baseY, rgb(0x2a2f3a));
  buf.hline(x, x + 6, baseY - h, rgb(0x2a2f3a));
  buf.rect(x + 5, baseY - h, 3, 2, glow);
  emis.rect(x + 4, baseY - h, 5, 3, glow, 230);
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    emis.hline(x + 6 - Math.round(2 + t * 12), x + 6 + Math.round(2 + t * 12), baseY - h + 2 + i, glow, (1 - t) * 0.1);
  }
}

function rain(buf, rng, density, lean = 2) {
  for (let i = 0; i < Math.round(buf.w * buf.h * density * 0.002); i++) {
    const x = Math.floor(rng.next() * buf.w);
    const y = Math.floor(rng.next() * buf.h);
    for (let j = 0; j < 3 + Math.floor(rng.next() * 5); j++) {
      buf.blend(x + Math.round(j * lean * 0.3), y + j, rgb(0xc8dcf0), 0.16 + rng.next() * 0.12);
    }
  }
}

function motes(emis, rng, x, y, w, h, count) {
  for (let i = 0; i < count; i++) {
    emis.set(x + Math.floor(rng.next() * w), y + Math.floor(rng.next() * h), rgb(0xffe9b0), 70 + Math.floor(rng.next() * 90));
  }
}

// ------------------------------------------------------------------ scenes

const PAINTERS = {
  /** A memory: a boy watching his uncle work. Warm, slightly unreal. */
  memory: (day, emis, fore, rng) => {
    day.fill(rgb(0x1a1410));
    corrugated(day, 0, 0, ART_W, 108, rgb(0x4a3a2c), rng);
    for (let s = 0; s < 3; s++) {
      const y = 24 + s * 22;
      day.rect(16, y, 76, 3, rgb(0x33281e));
      for (let i = 0; i < 8; i++) {
        if (!rng.chance(0.7)) continue;
        day.rect(18 + i * 9, y - 6 - Math.floor(rng.next() * 3), 5, 7, rng.chance(0.5) ? rgb(0x6b5a3e) : rgb(0x4f5a63));
      }
    }
    day.vline(150, 0, 26, rgb(0x2a2218));
    day.circle(150, 29, 4, rgb(0xffe9b0));
    emis.circle(150, 29, 5, rgb(0xffe9b0), 0.9);
    for (let i = 0; i < 44; i++) {
      const t = i / 44;
      emis.hline(150 - Math.round(6 + t * 40), 150 + Math.round(6 + t * 40), 32 + i, rgb(0xffd486), (1 - t) * 0.16);
    }
    motes(emis, rng, 110, 34, 80, 60, 70);
    floor(day, 108, rgb(0x33302c), rng, 0.1);
    heroCar(day, 168, 128, 96, rgb(0x7a4a2e), rgb(0x2a3440), emis, false);
    day.rect(128, 126, 4, 6, rgb(0x2a2f3a));
    day.rect(206, 126, 4, 6, rgb(0x2a2f3a));
    // The other machine, still under its sheet. The letter is about that one.
    sheetedCar(day, 46, 112, 62, rgb(0x6a6458));
    figure(day, 132, 128, 46, rgb(0x14100c), 1);
    figure(day, 74, 130, 26, rgb(0x14100c), 1);
    fore.rect(0, 0, 10, ART_H, rgb(0x0a0806));
    fore.rect(ART_W - 8, 0, 8, ART_H, rgb(0x0a0806));
  },

  /** The letter and the keys on a kitchen table. Close, quiet, daylight. */
  letter: (day, emis, fore, rng) => {
    day.fill(rgb(0x3b3a38));
    for (let i = 0; i < 62; i++) day.hline(150, 245, 8 + i, mix(rgb(0xc4d6e6), rgb(0x8ea6c0), i / 62));
    day.frame(150, 8, 96, 62, rgb(0x2c2a28));
    day.vline(198, 8, 69, rgb(0x2c2a28));
    day.hline(150, 245, 40, rgb(0x2c2a28));
    emis.rect(151, 9, 94, 60, rgb(0xdceaf6), 60);
    for (let y = 72; y < ART_H; y++) {
      day.hline(0, ART_W - 1, y, mix(rgb(0x6b4a2c), rgb(0x3c2917), (y - 72) / (ART_H - 72)));
    }
    for (let i = 0; i < 40; i++) {
      day.hline(0, ART_W - 1, 74 + Math.floor(rng.next() * (ART_H - 76)), shade(rgb(0x6b4a2c), -0.16), 0.4);
    }
    day.polygon([28, 78, 148, 84, 138, 138, 14, 128], rgb(0xe6e0d2));
    day.polygon([28, 78, 148, 84, 146, 90, 27, 84], rgb(0xf2ede0));
    for (let l = 0; l < 8; l++) {
      const y = 94 + l * 5;
      const x0 = 26 - Math.round(l * 0.6);
      day.hline(x0, x0 + 100 - Math.round(l * 1.2) - (l === 7 ? 40 : 0), y, rgb(0x4a5568), 0.75);
    }
    day.line(26, 132, 74, 128, rgb(0x2c3448), 0.9);
    day.ellipseOutline(182, 112, 9, 8, rgb(0xb9a05c));
    day.polygon([186, 112, 214, 106, 216, 110, 188, 116], rgb(0xc9c2b0));
    day.rect(210, 104, 3, 3, rgb(0xc9c2b0));
    day.rect(213, 108, 3, 2, rgb(0xc9c2b0));
    day.roundRect(168, 118, 18, 12, 2, rgb(0x5c3b22));
    day.frame(168, 118, 18, 12, rgb(0x3d2716));
    day.hline(171, 182, 124, rgb(0x7a5231));
    day.ellipse(182, 122, 12, 5, rgb(0x05070c), 0.22);
    fore.rect(0, ART_H - 6, ART_W, 6, rgb(0x1a1208));
  },

  /** Arriving at the lock-up in the rain. Grey, ordinary, a little grim. */
  lockup: (day, emis, fore, rng) => {
    sky(day, rgb(0x525c6b), rgb(0x7c8794), 52);
    skyline(day, emis, rng, 56, rgb(0x3a4250), WORLD.windowLit, 0.1, 10, 30);
    day.rect(0, 52, ART_W, 8, rgb(0x2e343e));
    for (let i = 0; i < 6; i++) {
      const x = -12 + i * 48;
      day.rect(x, 60, 44, 52, rgb(0x3c4450));
      corrugated(day, x + 3, 66, 38, 44, i === 3 ? rgb(0x5a4a34) : rgb(0x4a525e), rng);
      day.rect(x + 3, 62, 38, 4, rgb(0x2a303a));
      day.rect(x + 18, 63, 8, 2, rgb(0x8a94a4));
    }
    floor(day, 112, rgb(0x35393f), rng, 0.35);
    for (let i = 0; i < 5; i++) {
      day.ellipse(20 + Math.floor(rng.next() * 220), 122 + Math.floor(rng.next() * 16),
        12 + Math.floor(rng.next() * 30), 3, rgb(0x4a5568), 0.5);
    }
    lamp(day, emis, 210, 112, 56, rgb(0xffd486));
    figure(day, 140, 126, 44, rgb(0x1a1e26), -1);
    rain(day, rng, 1.5, 3);
    fore.rect(0, 0, ART_W, 5, rgb(0x14181e));
  },

  /** The sheet comes off. The reveal, so it gets the best light. */
  reveal: (day, emis, fore, rng) => {
    day.fill(rgb(0x201a14));
    corrugated(day, 0, 0, ART_W, 104, rgb(0x4a3a2c), rng);
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      emis.hline(40 - Math.round(t * 30), 210 + Math.round(t * 30), 84 + i, rgb(0xfff0d0), (1 - t) * 0.13);
    }
    motes(emis, rng, 50, 40, 160, 70, 110);
    floor(day, 104, rgb(0x3a3630), rng, 0.14);
    heroCar(day, 128, 130, 128, rgb(0x8a3c30), rgb(0x27303c), emis, false);
    day.polygon([196, 132, 250, 126, 254, 140, 190, 142], rgb(0xb8b2a4));
    day.polygon([200, 130, 244, 127, 246, 132, 202, 135], rgb(0xd0cabc));
    figure(day, 46, 132, 48, rgb(0x14100c), 1);
    fore.rect(0, 0, 6, ART_H, rgb(0x0a0806));
    fore.rect(ART_W - 6, 0, 6, ART_H, rgb(0x0a0806));
  },

  /** The city at night from above. The decision. */
  rooftop: (day, emis, fore, rng) => {
    sky(day, rgb(0x0a0e1a), rgb(0x1d2740), 64);
    for (let i = 0; i < 90; i++) {
      const y = Math.floor(rng.next() * 50);
      day.blend(Math.floor(rng.next() * ART_W), y, rgb(0xdce8f8), (0.2 + (1 - y / 50) * 0.7) * rng.next());
    }
    skyline(day, emis, rng, 74, rgb(0x141a28), WORLD.windowLit, 0.34, 16, 52);
    skyline(day, emis, rng, 96, rgb(0x0e131e), WORLD.windowLitCool, 0.4, 20, 44);
    const neons = [WORLD.neonPink, WORLD.neonCyan, WORLD.neonLime, WORLD.neonViolet];
    for (let i = 0; i < 8; i++) {
      const x = 10 + Math.floor(rng.next() * 230);
      const y = 60 + Math.floor(rng.next() * 30);
      const c = neons[Math.floor(rng.next() * neons.length)];
      const w = 3 + Math.floor(rng.next() * 14);
      day.rect(x, y, w, 2, c);
      emis.rect(x - 1, y - 1, w + 2, 4, c, 200);
    }
    day.polygon([0, 118, ART_W, 104, ART_W, 112, 0, 128], rgb(0x2a3040));
    for (let i = 0; i < 22; i++) {
      const t = rng.next();
      const x = Math.round(t * ART_W);
      const y = Math.round(120 - t * 12);
      const c = rng.chance(0.5) ? rgb(0xffe0a0) : rgb(0xff6b6b);
      day.set(x, y, c);
      emis.rect(x - 1, y - 1, 3, 3, c, 170);
    }
    day.rect(0, 128, ART_W, ART_H - 128, rgb(0x191d24));
    day.hline(0, ART_W - 1, 128, rgb(0x2b323c));
    heroCar(day, 190, 140, 72, rgb(0x8a3c30), rgb(0x1a2230), emis, true);
    figure(day, 96, 138, 38, rgb(0x0b0d12), 1);
    lamp(day, emis, 40, 130, 44, rgb(0xffd486));
    void fore;
  },

  /** The first night in the lock-up: it is his, and there is work to do. */
  firstnight: (day, emis, fore, rng) => {
    day.fill(rgb(0x12100e));
    corrugated(day, 0, 0, ART_W, 100, rgb(0x382c22), rng);
    day.rect(80, 8, 96, 5, rgb(0x2a2f3a));
    day.rect(82, 10, 92, 2, rgb(0xdceaf6));
    emis.rect(80, 8, 96, 6, rgb(0xdceaf6), 220);
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      emis.hline(128 - Math.round(50 + t * 40), 128 + Math.round(50 + t * 40), 14 + i, rgb(0xcfe0f0), (1 - t) * 0.09);
    }
    motes(emis, rng, 70, 20, 120, 70, 80);
    floor(day, 100, rgb(0x2e2b28), rng, 0.12);
    heroCar(day, 132, 132, 110, rgb(0x8a3c30), rgb(0x222a36), emis, false);
    day.rect(16, 112, 26, 20, rgb(0x4a4034));
    day.rect(18, 108, 22, 5, rgb(0x5c5140));
    day.rect(20, 100, 4, 9, rgb(0x6b5a3e));
    day.line(52, 132, 58, 112, rgb(0x3a4048));
    day.line(66, 132, 60, 112, rgb(0x3a4048));
    day.rect(52, 110, 14, 3, rgb(0x4a525e));
    figure(day, 60, 132, 42, rgb(0x0c0a08), 1);
    fore.rect(0, 0, 5, ART_H, rgb(0x080706));
    fore.rect(ART_W - 5, 0, 5, ART_H, rgb(0x080706));
  },
};

/** Colour grade for the hour a scene is set at. */
export function storyGrade(hour) {
  if (hour < 5 || hour >= 21) return { tint: rgb(0x2c3a6a), amount: 0.42 };
  if (hour < 7) return { tint: rgb(0x6a5a8a), amount: 0.24 };
  if (hour < 10) return { tint: rgb(0xffe0c0), amount: 0.12 };
  if (hour < 17) return { tint: UI.text, amount: 0.02 };
  if (hour < 19) return { tint: rgb(0xffb98a), amount: 0.2 };
  return { tint: rgb(0x8a6a9a), amount: 0.3 };
}

export { clamp01, lerp };
