// Maths, randomness and small helpers shared by every other module.

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
export const smoothstep = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

/** Frame-rate independent exponential approach. */
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);

export function wrapAngle(a) {
  let x = a;
  while (x > Math.PI) x -= TAU;
  while (x < -Math.PI) x += TAU;
  return x;
}

export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const dist2 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };

/** Distance from a point to a segment, plus the projection parameter. */
export function pointSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? clamp01(((px - ax) * dx + (py - ay) * dy) / len2) : 0;
  const cx = ax + dx * t, cy = ay + dy * t;
  return { t, x: cx, y: cy, d: Math.hypot(px - cx, py - cy) };
}

export function deadzone(v, dz = 0.14) {
  const m = Math.abs(v);
  if (m < dz) return 0;
  return Math.sign(v) * ((m - dz) / (1 - dz));
}

/**
 * xoshiro128** — small, fast and good enough that the city looks hand-placed
 * rather than noisy. Seeded by string so every generated thing is repeatable.
 */
export class Rng {
  constructor(seed = 1) {
    let h = 2166136261 >>> 0;
    const s = String(seed);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    this.a = h || 1;
    this.b = (Math.imul(h, 2654435761) ^ 0x9e3779b9) >>> 0 || 2;
    this.c = (Math.imul(h, 40503) ^ 0x85ebca6b) >>> 0 || 3;
    this.d = (Math.imul(h, 2246822519) ^ 0xc2b2ae35) >>> 0 || 4;
    for (let i = 0; i < 12; i++) this.next();
  }
  next() {
    const r = (Math.imul(this.b * 5 >>> 0, 7) >>> 0);
    const result = ((r << 7) | (r >>> 25)) * 9 >>> 0;
    const t = (this.b << 9) >>> 0;
    this.c ^= this.a; this.d ^= this.b; this.b ^= this.c; this.a ^= this.d; this.c ^= t;
    this.d = ((this.d << 11) | (this.d >>> 21)) >>> 0;
    return result / 4294967296;
  }
  range(lo, hi) { return lo + this.next() * (hi - lo); }
  int(lo, hi) { return Math.floor(this.range(lo, hi + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)] ; }
  spread(amount) { return (this.next() * 2 - 1) * amount; }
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
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
}

/** Deterministic value noise, used for terrain variation and wind. */
export function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = smoothstep(xf), v = smoothstep(yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

export function fbm2(x, y, octaves = 4, seed = 0) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(x * freq, y * freq, seed + i) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

// ---------------------------------------------------------------- formatting

/** 1 metre is 10 world pixels throughout the game. */
export const PX_PER_M = 10;

export function lapTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function shortTime(seconds) {
  if (!Number.isFinite(seconds)) return '--';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function gapTime(seconds) {
  if (!Number.isFinite(seconds)) return '--';
  return `${seconds >= 0 ? '+' : ''}${seconds.toFixed(3)}`;
}

export function money(v) {
  const n = Math.round(v);
  const sign = n < 0 ? '-' : '';
  const s = String(Math.abs(n));
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ' ';
    out += s[i];
  }
  return `${sign}${out} cr`;
}

export function clockTime(hour) {
  const h = Math.floor(((hour % 24) + 24) % 24);
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
