// Collisions, camera, particles, weather and civilian traffic.

import { PX_PER_M, Rng, TAU, clamp, clamp01, damp, dist, lerp, wrapAngle } from '../util.js';
import { surface as surfaceDef } from '../data/parts.js';
import { PROP_RADIUS, PROP_SOLID } from '../world.js';
import { defaultAppearance } from '../art/cars.js';

// =========================================================================
// Collisions
// =========================================================================

/** How each kind of road edge behaves when a car reaches it. */
function edgeResponse(edge) {
  switch (edge) {
    case 'wall': return { push: 1.0, damage: 1.0, slide: 0.72 };
    case 'barrier': return { push: 0.92, damage: 0.85, slide: 0.78 };
    case 'guardrail': return { push: 0.86, damage: 0.6, slide: 0.88 };
    case 'fence': return { push: 0.6, damage: 0.4, slide: 0.85 };
    case 'kerb': return { push: 0.2, damage: 0.12, slide: 0.95 };
    default: return { push: 0, damage: 0, slide: 1 };
  }
}

/** The three circles a car body is approximated by. */
function bodyCircles(car, out) {
  const len = car.def.physics.wheelbase * PX_PER_M * 1.3;
  const r = Math.max(7, len * 0.22);
  const cos = Math.cos(car.heading);
  const sin = Math.sin(car.heading);
  for (let i = 0; i < 3; i++) {
    const t = (i - 1) * len * 0.3;
    out.cx[i] = car.x + cos * t;
    out.cy[i] = car.y + sin * t;
  }
  out.r = r;
  return out;
}

const tmpA = { cx: [0, 0, 0], cy: [0, 0, 0], r: 8 };
const tmpB = { cx: [0, 0, 0], cy: [0, 0, 0], r: 8 };

export class Collisions {
  constructor(city) {
    this.city = city;
    this.events = [];
    this.scattered = [];
    this._props = [];
    this._buildings = [];
  }

  beginFrame() { this.events.length = 0; this.scattered.length = 0; }

  /** Resolves a car against road edges, buildings and street furniture. */
  resolveStatic(car, sample) {
    const circles = bodyCircles(car, tmpA);

    // ---- road edges -------------------------------------------------------
    const resp = edgeResponse(sample.edge);
    if (resp.push > 0 && sample.road) {
      const limit = sample.half - circles.r * 0.55;
      const over = Math.abs(sample.offset) - limit;
      if (over > 0) {
        const side = Math.sign(sample.offset) || 1;
        const outX = Math.sin(sample.heading) * side;
        const outY = -Math.cos(sample.heading) * side;
        car.x -= outX * over * resp.push;
        car.y -= outY * over * resp.push;

        const cos = Math.cos(car.heading);
        const sin = Math.sin(car.heading);
        const vwx = car.vLong * cos - car.vLat * sin;
        const vwy = car.vLong * sin + car.vLat * cos;
        const into = vwx * outX + vwy * outY;
        if (into > 0.12) {
          // Cancel the velocity into the barrier, then take a tangential cut
          // sized by how hard the contact was. Scaling the whole velocity by
          // a fixed factor instead would drain a car that is merely leaning
          // on a kerb — this runs on every physics frame, and the car ends up
          // welded to the barrier at a walking pace it cannot escape.
          const scrape = clamp01(into / 22) * (1 - resp.slide);
          const bounce = 1 + resp.push * 0.25;
          const nvx = (vwx - outX * into * bounce) * (1 - scrape);
          const nvy = (vwy - outY * into * bounce) * (1 - scrape);
          car.vLong = nvx * cos + nvy * sin;
          car.vLat = -nvx * sin + nvy * cos;
          car.yawRate *= 1 - clamp01(into / 22) * 0.45;
          const severity = clamp01((into / 26) * resp.damage);
          if (severity > 0.02) {
            car.applyImpact(outX, outY, into, resp.damage * 0.85,
              sample.edge === 'wall' ? 0.6 : 0.2);
            this.events.push({
              kind: sample.edge === 'kerb' ? 'edge' : 'wall',
              severity, speed: into, x: car.x, y: car.y, carId: car.id,
            });
          }
        }
      }
    }

    // ---- buildings --------------------------------------------------------
    const buildings = this.city.buildingsNear(car.x, car.y, circles.r + 140, this._buildings);
    for (const b of buildings) {
      for (let i = 0; i < 3; i++) {
        const px = clamp(circles.cx[i], b.x, b.x + b.w);
        const py = clamp(circles.cy[i], b.y, b.y + b.d);
        const dx = circles.cx[i] - px;
        const dy = circles.cy[i] - py;
        const d = Math.hypot(dx, dy);
        if (d >= circles.r) continue;
        const nx = d > 0.001 ? dx / d : 0;
        const ny = d > 0.001 ? dy / d : -1;
        this.pushOut(car, nx, ny, circles.r - d, 1.0, 1.0, 'building', 0.6);
        break;
      }
    }

    // ---- street furniture --------------------------------------------------
    const props = this.city.propsNear(car.x, car.y, circles.r + 90, this._props);
    for (const p of props) {
      const pr = PROP_RADIUS[p.kind] ?? 10;
      for (let i = 0; i < 3; i++) {
        const d = dist(circles.cx[i], circles.cy[i], p.x, p.y);
        if (d >= circles.r + pr) continue;
        const nx = d > 0.001 ? (circles.cx[i] - p.x) / d : 1;
        const ny = d > 0.001 ? (circles.cy[i] - p.y) / d : 0;
        if (!PROP_SOLID[p.kind]) {
          // Cones and bins are knocked away and barely slow the car.
          const speed = car.speed;
          this.scattered.push({ prop: p, vx: -nx * speed * 10, vy: -ny * speed * 10 });
          car.vLong *= 0.988;
          this.events.push({ kind: 'prop', severity: clamp01(speed / 44) * 0.22, speed, x: p.x, y: p.y, carId: car.id, scattered: true });
        } else {
          this.pushOut(car, nx, ny, circles.r + pr - d, 0.9, 0.75, 'prop', 0.3);
        }
        break;
      }
    }
  }

  pushOut(car, nx, ny, penetration, push, damage, kind, glassRisk) {
    car.x += nx * penetration * push;
    car.y += ny * penetration * push;
    const cos = Math.cos(car.heading);
    const sin = Math.sin(car.heading);
    const vwx = car.vLong * cos - car.vLat * sin;
    const vwy = car.vLong * sin + car.vLat * cos;
    const into = -(vwx * nx + vwy * ny);
    if (into <= 0.12) return;
    const restitution = 0.22;
    const newVx = vwx + nx * into * (1 + restitution);
    const newVy = vwy + ny * into * (1 + restitution);
    const scrape = clamp01(into / 20);
    car.vLong = (newVx * cos + newVy * sin) * (1 - scrape * 0.38);
    car.vLat = (-newVx * sin + newVy * cos) * (1 - scrape * 0.6);
    car.yawRate *= 1 - scrape * 0.6;
    car.applyImpact(-nx, -ny, into, damage, glassRisk);
    this.events.push({ kind, severity: clamp01(into / 24) * damage, speed: into, x: car.x, y: car.y, carId: car.id });
  }

  /** Two racers, with momentum exchanged by mass. */
  resolveCars(a, b) {
    const ca = bodyCircles(a, tmpA);
    const cb = bodyCircles(b, tmpB);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const d = dist(ca.cx[i], ca.cy[i], cb.cx[j], cb.cy[j]);
        const minD = ca.r + cb.r;
        if (d >= minD) continue;
        const nx = d > 0.001 ? (cb.cx[j] - ca.cx[i]) / d : 1;
        const ny = d > 0.001 ? (cb.cy[j] - ca.cy[i]) / d : 0;
        const pen = minD - d;
        const ma = a.physics.mass;
        const mb = b.physics.mass;
        const total = ma + mb;
        a.x -= nx * pen * (mb / total);
        a.y -= ny * pen * (mb / total);
        b.x += nx * pen * (ma / total);
        b.y += ny * pen * (ma / total);

        const vel = (car) => {
          const cos = Math.cos(car.heading), sin = Math.sin(car.heading);
          return [car.vLong * cos - car.vLat * sin, car.vLong * sin + car.vLat * cos];
        };
        const [avx, avy] = vel(a);
        const [bvx, bvy] = vel(b);
        const rel = (bvx - avx) * nx + (bvy - avy) * ny;
        if (rel >= 0) return;
        const impulse = (-(1.2) * rel) / (1 / ma + 1 / mb);
        const apply = (car, sign, m) => {
          const cos = Math.cos(car.heading), sin = Math.sin(car.heading);
          const vx = (car.vLong * cos - car.vLat * sin) + sign * (impulse / m) * nx;
          const vy = (car.vLong * sin + car.vLat * cos) + sign * (impulse / m) * ny;
          car.vLong = vx * cos + vy * sin;
          car.vLat = -vx * sin + vy * cos;
          car.yawRate += sign * (impulse / (m * 24)) * (ny * cos - nx * sin);
        };
        apply(a, -1, ma);
        apply(b, 1, mb);
        const speed = Math.abs(rel);
        a.applyImpact(nx, ny, speed, 0.55, 0.15);
        b.applyImpact(-nx, -ny, speed, 0.55, 0.15);
        this.events.push({ kind: 'car', severity: clamp01(speed / 26), speed, x: a.x, y: a.y, carId: a.id });
        this.events.push({ kind: 'car', severity: clamp01(speed / 26), speed, x: b.x, y: b.y, carId: b.id });
        return;
      }
    }
  }

  /** A racer against a civilian: the civilian gets shoved aside. */
  resolveTraffic(car, t) {
    const circles = bodyCircles(car, tmpA);
    const tr = 13;
    for (let i = 0; i < 3; i++) {
      const d = dist(circles.cx[i], circles.cy[i], t.x, t.y);
      if (d >= circles.r + tr) continue;
      const nx = d > 0.001 ? (t.x - circles.cx[i]) / d : 1;
      const ny = d > 0.001 ? (t.y - circles.cy[i]) / d : 0;
      const pen = circles.r + tr - d;
      const ratio = clamp(car.physics.mass / (car.physics.mass + t.mass), 0.2, 0.85);
      car.x -= nx * pen * (1 - ratio);
      car.y -= ny * pen * (1 - ratio);
      t.x += nx * pen * ratio;
      t.y += ny * pen * ratio;
      const speed = car.speed;
      t.disturbed = Math.max(t.disturbed, 1.2);
      t.vx += nx * speed * 0.5;
      t.vy += ny * speed * 0.5;
      car.vLong *= 0.86;
      car.applyImpact(-nx, -ny, speed * 0.5, 0.5, 0.2);
      this.events.push({ kind: 'traffic', severity: clamp01(speed / 30), speed, x: t.x, y: t.y, carId: car.id });
      return;
    }
  }
}

// =========================================================================
// Camera
// =========================================================================

export const CAMERA_MODES = ['chase', 'wide', 'close', 'cinematic'];

/**
 * How much of the city fits on screen. The virtual screen is 512x288 and a
 * car is about 45 world pixels long, so these numbers are chosen to leave
 * enough road ahead to read a corner before arriving at it; the view widens
 * with speed for the same reason.
 */
function zoomFor(mode, speed) {
  switch (mode) {
    case 'wide': return lerp(0.85, 0.6, clamp01(speed / 70));
    case 'close': return lerp(1.5, 1.05, clamp01(speed / 70));
    case 'cinematic': return lerp(1.2, 0.8, clamp01(speed / 70));
    default: return lerp(1.25, 0.8, clamp01(speed / 70));
  }
}

/**
 * The camera leads the car rather than following it: it looks where the car
 * is going, drops back under acceleration and swings wide in a drift, which
 * is what makes a top-down racer feel fast rather than flat.
 */
export class Camera {
  constructor() {
    this.x = 0; this.y = 0; this.zoom = 1;
    this.mode = 'chase';
    this.rotation = 0;
    this.shakeAmp = 0;
    this.shakeTime = 0;
    this.shakeScale = 0.7;
    this.lookX = 0; this.lookY = 0;
    this.lookBack = false;
    this.bounds = { x: 0, y: 0, w: 12800, h: 9600 };
    this.reduceMotion = false;
  }

  reset(x, y) {
    this.x = x; this.y = y;
    this.lookX = 0; this.lookY = 0;
    this.zoom = zoomFor(this.mode, 0);
    this.shakeAmp = 0;
  }

  shake(amp, duration = 0.35) {
    const scaled = amp * clamp01(this.shakeScale) * (this.reduceMotion ? 0.3 : 1);
    if (scaled <= this.shakeAmp * 0.6 && this.shakeTime > 0) return;
    this.shakeAmp = Math.min(16, scaled);
    this.shakeTime = duration;
  }

  cycleMode() {
    const i = CAMERA_MODES.indexOf(this.mode);
    this.mode = CAMERA_MODES[(i + 1) % CAMERA_MODES.length];
  }

  update(dt, t) {
    const target = zoomFor(this.mode, t.speed);
    // Snapping to 1/32 keeps sprite scaling stable while the zoom still breathes.
    this.zoom = Math.round(damp(this.zoom, target, 2.2, dt) * 32) / 32;

    const lead = this.lookBack ? -1 : 1;
    const dir = this.heading ?? t.heading;
    // Look ahead along the car's direction, further the faster it goes.
    const aheadM = lerp(6, 26, clamp01(t.speed / 60)) * lead;
    const wantX = Math.cos(t.heading) * aheadM * PX_PER_M;
    const wantY = Math.sin(t.heading) * aheadM * PX_PER_M;
    // In a drift the camera swings toward where the car is actually going.
    const slipLead = clamp(t.slip, -1, 1) * 40;
    const rate = this.reduceMotion ? 1.6 : 3.1;
    this.lookX = damp(this.lookX, wantX - Math.sin(t.heading) * slipLead, rate, dt);
    this.lookY = damp(this.lookY, wantY + Math.cos(t.heading) * slipLead, rate, dt);
    // Braking pulls the camera in, accelerating pushes it out.
    const gLead = clamp(-t.accelG, -1, 1) * 18;

    const tx = t.x + this.lookX + Math.cos(t.heading) * gLead;
    const ty = t.y + this.lookY + Math.sin(t.heading) * gLead;
    const follow = this.reduceMotion ? 5 : 7.5;
    this.x = damp(this.x, tx, follow, dt);
    this.y = damp(this.y, ty, follow, dt);

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const k = clamp01(this.shakeTime / 0.35);
      this.x += (Math.random() * 2 - 1) * this.shakeAmp * k;
      this.y += (Math.random() * 2 - 1) * this.shakeAmp * k;
      if (this.shakeTime <= 0) this.shakeAmp = 0;
    }
    if (this.mode === 'cinematic' && !this.reduceMotion) {
      this.rotation = damp(this.rotation, Math.sin(t.x * 0.0004) * 0.04, 1.2, dt);
    } else this.rotation = 0;

    void dir;
  }
}

// =========================================================================
// Particles
// =========================================================================

const PARTICLE_KINDS = {
  smoke: { r0: 2, r1: 9, a0: 0.42, a1: 0, c0: [168, 168, 168], c1: [110, 110, 110], add: false, streak: false, drag: 1.6 },
  tyreSmoke: { r0: 3, r1: 14, a0: 0.5, a1: 0, c0: [190, 190, 190], c1: [120, 120, 125], add: false, streak: false, drag: 1.3 },
  dust: { r0: 2, r1: 11, a0: 0.5, a1: 0, c0: [160, 134, 96], c1: [120, 100, 70], add: false, streak: false, drag: 1.8 },
  gravel: { r0: 1, r1: 1.4, a0: 0.9, a1: 0.2, c0: [150, 142, 124], c1: [110, 104, 90], add: false, streak: false, drag: 0.6 },
  spark: { r0: 1, r1: 0.6, a0: 1, a1: 0, c0: [255, 230, 150], c1: [255, 120, 40], add: true, streak: true, drag: 1.1 },
  spray: { r0: 1.5, r1: 6, a0: 0.4, a1: 0, c0: [200, 220, 240], c1: [150, 180, 210], add: false, streak: false, drag: 2.2 },
  exhaust: { r0: 1.5, r1: 5, a0: 0.22, a1: 0, c0: [120, 120, 125], c1: [80, 80, 85], add: false, streak: false, drag: 2 },
  flame: { r0: 3, r1: 1, a0: 0.9, a1: 0, c0: [255, 220, 140], c1: [255, 90, 40], add: true, streak: false, drag: 1 },
  debris: { r0: 1.5, r1: 1, a0: 1, a1: 0, c0: [190, 190, 190], c1: [110, 110, 110], add: false, streak: false, drag: 0.8 },
  flash: { r0: 10, r1: 24, a0: 0.8, a1: 0, c0: [255, 240, 200], c1: [255, 160, 80], add: true, streak: false, drag: 3 },
  rain: { r0: 1, r1: 1, a0: 0.5, a1: 0.2, c0: [190, 215, 240], c1: [170, 200, 230], add: false, streak: true, drag: 0 },
};
const KIND_LIST = Object.keys(PARTICLE_KINDS);
const MAX_PARTICLES = 900;

export class Particles {
  constructor() {
    this.x = new Float32Array(MAX_PARTICLES);
    this.y = new Float32Array(MAX_PARTICLES);
    this.vx = new Float32Array(MAX_PARTICLES);
    this.vy = new Float32Array(MAX_PARTICLES);
    this.life = new Float32Array(MAX_PARTICLES);
    this.maxLife = new Float32Array(MAX_PARTICLES);
    this.size = new Float32Array(MAX_PARTICLES);
    this.kind = new Uint8Array(MAX_PARTICLES);
    this.variant = new Float32Array(MAX_PARTICLES);
    this.alive = new Uint8Array(MAX_PARTICLES);
    this.cursor = 0;
    this.count = 0;
    this.quality = 2;
  }

  clear() { this.alive.fill(0); this.count = 0; this.cursor = 0; }

  spawn(kind, x, y, vx, vy, life, size = 1, variant = Math.random()) {
    if (this.quality === 0 && kind !== 'flash') return;
    if (this.quality === 1 && (kind === 'exhaust' || kind === 'debris')) return;
    let slot = -1;
    for (let i = 0; i < 20; i++) {
      const c = (this.cursor + i) % MAX_PARTICLES;
      if (!this.alive[c]) { slot = c; break; }
    }
    if (slot === -1) slot = this.cursor % MAX_PARTICLES;
    else this.count++;
    this.cursor = (slot + 1) % MAX_PARTICLES;
    this.alive[slot] = 1;
    this.x[slot] = x; this.y[slot] = y;
    this.vx[slot] = vx; this.vy[slot] = vy;
    this.life[slot] = life; this.maxLife[slot] = life;
    this.size[slot] = size;
    this.kind[slot] = KIND_LIST.indexOf(kind);
    this.variant[slot] = variant;
  }

  update(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.alive[i]) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.alive[i] = 0; this.count--; continue; }
      const spec = PARTICLE_KINDS[KIND_LIST[this.kind[i]]];
      const drag = Math.exp(-spec.drag * dt);
      this.vx[i] *= drag;
      this.vy[i] *= drag;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
    }
  }

  forEach(fn) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.alive[i]) continue;
      const spec = PARTICLE_KINDS[KIND_LIST[this.kind[i]]];
      const t = 1 - clamp01(this.life[i] / Math.max(0.0001, this.maxLife[i]));
      const r = (spec.r0 + (spec.r1 - spec.r0) * t) * this.size[i];
      const a = spec.a0 + (spec.a1 - spec.a0) * t;
      const v = this.variant[i];
      fn(this.x[i], this.y[i], Math.max(0.5, r), [
        Math.round(spec.c0[0] + (spec.c1[0] - spec.c0[0]) * v),
        Math.round(spec.c0[1] + (spec.c1[1] - spec.c0[1]) * v),
        Math.round(spec.c0[2] + (spec.c1[2] - spec.c0[2]) * v),
      ], a, spec.add, spec.streak, this.vx[i], this.vy[i]);
    }
  }
}

/** Skid marks live for the whole race, so they are kept apart. */
export class SkidMarks {
  constructor(capacity = 2000) {
    this.cap = capacity;
    this.x0 = new Float32Array(capacity);
    this.y0 = new Float32Array(capacity);
    this.x1 = new Float32Array(capacity);
    this.y1 = new Float32Array(capacity);
    this.a = new Float32Array(capacity);
    this.w = new Float32Array(capacity);
    this.used = 0;
    this.head = 0;
  }
  clear() { this.used = 0; this.head = 0; this.a.fill(0); }
  add(x0, y0, x1, y1, intensity, width) {
    const i = this.head;
    this.x0[i] = x0; this.y0[i] = y0; this.x1[i] = x1; this.y1[i] = y1;
    this.a[i] = clamp01(intensity); this.w[i] = width;
    this.head = (i + 1) % this.cap;
    if (this.used < this.cap) this.used++;
  }
  update(dt, washRate) {
    const decay = (0.012 + washRate * 0.1) * dt;
    for (let i = 0; i < this.used; i++) if (this.a[i] > 0) this.a[i] = Math.max(0, this.a[i] - decay);
  }
  forEach(fn) {
    for (let i = 0; i < this.used; i++) {
      if (this.a[i] <= 0.015) continue;
      fn(this.x0[i], this.y0[i], this.x1[i], this.y1[i], this.a[i], this.w[i]);
    }
  }
}

// =========================================================================
// Weather and the clock
// =========================================================================

export const WEATHER = {
  clear: { id: 'clear', name: { en: 'Clear', pt: 'Limpo' }, grip: 1, visibility: 1, rain: 0, wetRate: 0, dryRate: 0.05, wind: 0.1, tint: [255, 246, 226], tintAmount: 0.04, darken: 0, traffic: 1, icon: 'sun', weight: 30, next: ['cloud'] },
  cloud: { id: 'cloud', name: { en: 'Overcast', pt: 'Nublado' }, grip: 0.99, visibility: 0.96, rain: 0, wetRate: 0, dryRate: 0.025, wind: 0.22, tint: [190, 200, 215], tintAmount: 0.12, darken: 0.05, traffic: 1, icon: 'cloud', weight: 24, next: ['clear', 'drizzle', 'fog'] },
  drizzle: { id: 'drizzle', name: { en: 'Light Rain', pt: 'Garoa' }, grip: 0.93, visibility: 0.88, rain: 0.3, wetRate: 0.05, dryRate: 0, wind: 0.3, tint: [160, 178, 200], tintAmount: 0.2, darken: 0.1, traffic: 0.95, icon: 'rain', weight: 16, next: ['cloud', 'rain'] },
  rain: { id: 'rain', name: { en: 'Rain', pt: 'Chuva' }, grip: 0.84, visibility: 0.74, rain: 0.68, wetRate: 0.14, dryRate: 0, wind: 0.46, tint: [138, 158, 186], tintAmount: 0.28, darken: 0.18, traffic: 0.85, icon: 'rain', weight: 12, next: ['drizzle', 'storm'] },
  storm: { id: 'storm', name: { en: 'Storm', pt: 'Tempestade' }, grip: 0.74, visibility: 0.56, rain: 1, wetRate: 0.24, dryRate: 0, wind: 0.86, tint: [112, 130, 162], tintAmount: 0.36, darken: 0.3, traffic: 0.6, icon: 'storm', weight: 6, lightning: true, next: ['rain'] },
  fog: { id: 'fog', name: { en: 'Fog', pt: 'Neblina' }, grip: 0.95, visibility: 0.42, rain: 0.04, wetRate: 0.015, dryRate: 0, wind: 0.05, tint: [186, 196, 208], tintAmount: 0.3, darken: 0.08, traffic: 0.8, icon: 'fog', weight: 8, next: ['cloud'] },
};
export const WEATHER_IDS = Object.keys(WEATHER);

export const TIME_OF_DAY = {
  dawn: 6, morning: 9, day: 13, afternoon: 16, dusk: 19, night: 21.5, lateNight: 1.5,
};

const WET_COLS = 24;
const WET_ROWS = 18;

/**
 * Weather, the clock and the track's own wetness.
 *
 * Wetness is a coarse grid over the city rather than one number, so a shower
 * leaves part of the circuit damp while the rest dries — and the racing line
 * dries first because cars run over it.
 */
export class Environment {
  constructor(worldW, worldH, hour = 12, weatherId = 'clear', seed = 'w') {
    this.worldW = worldW;
    this.worldH = worldH;
    this.hour = hour;
    this.hoursPerSecond = 0.012;
    this.weatherId = weatherId;
    this.nextWeatherId = weatherId;
    this.blend = 1;
    this.changeTimer = 80;
    this.locked = false;
    this.dynamic = true;
    this.rng = new Rng(seed);
    this.wet = new Float32Array(WET_COLS * WET_ROWS);
    this.crosswind = 0;
    this.windPhase = 0;
    this.lightning = 0;
    this.lightningTimer = 7;
    this.params = { ...WEATHER[weatherId] };
    this.sky = computeSky(hour, this.params);
    const start = this.params.rain > 0.4 ? 0.8 : this.params.rain > 0.1 ? 0.4 : 0;
    this.wet.fill(start);
  }

  setWeather(id, instant = false) {
    if (!WEATHER[id]) return;
    this.nextWeatherId = id;
    if (instant) {
      this.weatherId = id;
      this.blend = 1;
      this.params = { ...WEATHER[id] };
      const start = this.params.rain > 0.4 ? 0.8 : this.params.rain > 0.1 ? 0.4 : 0;
      this.wet.fill(start);
    } else this.blend = 0;
  }

  update(dt) {
    this.hour = (this.hour + dt * this.hoursPerSecond + 24) % 24;

    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt * 0.08);
      const a = WEATHER[this.weatherId];
      const b = WEATHER[this.nextWeatherId];
      const k = this.blend;
      this.params = {
        ...b,
        grip: lerp(a.grip, b.grip, k),
        visibility: lerp(a.visibility, b.visibility, k),
        rain: lerp(a.rain, b.rain, k),
        wetRate: lerp(a.wetRate, b.wetRate, k),
        dryRate: lerp(a.dryRate, b.dryRate, k),
        wind: lerp(a.wind, b.wind, k),
        tintAmount: lerp(a.tintAmount, b.tintAmount, k),
        darken: lerp(a.darken, b.darken, k),
        tint: [
          Math.round(lerp(a.tint[0], b.tint[0], k)),
          Math.round(lerp(a.tint[1], b.tint[1], k)),
          Math.round(lerp(a.tint[2], b.tint[2], k)),
        ],
      };
      if (this.blend >= 1) this.weatherId = this.nextWeatherId;
    } else if (this.dynamic && !this.locked) {
      this.changeTimer -= dt;
      if (this.changeTimer <= 0) {
        this.changeTimer = 70 + this.rng.next() * 110;
        const options = WEATHER[this.weatherId].next ?? WEATHER_IDS;
        this.setWeather(this.rng.pick(options));
      }
    }

    this.windPhase += dt * (0.4 + this.params.wind);
    this.crosswind = Math.sin(this.windPhase) * this.params.wind * 2.4;

    if (this.params.lightning) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 3 + this.rng.next() * 9;
        this.lightning = 1;
      }
    }
    this.lightning = Math.max(0, this.lightning - dt * 3.4);

    // Wetness: rain soaks the grid, sun and wind dry it.
    const sun = clamp01(this.sky.daylight);
    for (let i = 0; i < this.wet.length; i++) {
      let w = this.wet[i];
      if (this.params.wetRate > 0) w += this.params.wetRate * dt;
      else w -= this.params.dryRate * dt * (0.4 + sun * 0.9 + this.params.wind * 0.5);
      this.wet[i] = clamp01(w);
    }
    this.sky = computeSky(this.hour, this.params);
  }

  wetnessAt(x, y) {
    const cx = clamp(Math.floor((x / this.worldW) * WET_COLS), 0, WET_COLS - 1);
    const cy = clamp(Math.floor((y / this.worldH) * WET_ROWS), 0, WET_ROWS - 1);
    return this.wet[cy * WET_COLS + cx];
  }

  /** Cars drying the racing line is a real effect the player can use. */
  dryAt(x, y, amount) {
    const cx = clamp(Math.floor((x / this.worldW) * WET_COLS), 0, WET_COLS - 1);
    const cy = clamp(Math.floor((y / this.worldH) * WET_ROWS), 0, WET_ROWS - 1);
    const i = cy * WET_COLS + cx;
    if (this.params.wetRate > 0) return;
    this.wet[i] = clamp01(this.wet[i] - amount);
  }

  get averageWetness() {
    let sum = 0;
    for (let i = 0; i < this.wet.length; i++) sum += this.wet[i];
    return sum / this.wet.length;
  }
}

export function computeSky(hour, w) {
  // Daylight curve: dark before five, up to full by ten, down after six.
  const h = ((hour % 24) + 24) % 24;
  let daylight;
  if (h < 4.5 || h > 21) daylight = 0;
  else if (h < 7) daylight = clamp01((h - 4.5) / 2.5);
  else if (h < 18) daylight = 1;
  else daylight = clamp01((21 - h) / 3);
  daylight = clamp01(daylight * (1 - (w.darken ?? 0) * 0.5));

  const nightTint = [58, 72, 124];
  const dawnTint = [255, 186, 142];
  const dayTint = [255, 252, 244];
  let ambient, ambientAmount;
  if (daylight < 0.35) {
    ambient = nightTint;
    ambientAmount = lerp(0.62, 0.22, daylight / 0.35);
  } else if (h < 8 || h > 17) {
    ambient = dawnTint;
    ambientAmount = 0.2;
  } else {
    ambient = dayTint;
    ambientAmount = 0.03;
  }
  const lampsOn = clamp01(1 - daylight * 1.9);
  const sunAngle = ((h - 6) / 12) * Math.PI;
  return {
    daylight,
    ambient,
    ambientAmount,
    sunTint: daylight > 0.3 ? [255, 236, 200] : [120, 140, 200],
    sunAmount: daylight > 0.3 ? 0.08 : 0.02,
    lampsOn,
    lightAngle: sunAngle + Math.PI * 0.25,
    shadowLength: lerp(2.4, 1, daylight),
    skyTop: daylight > 0.5 ? [86, 142, 196] : daylight > 0.2 ? [120, 96, 140] : [12, 18, 38],
    skyBottom: daylight > 0.5 ? [168, 200, 226] : daylight > 0.2 ? [232, 150, 110] : [30, 40, 72],
  };
}

export function pickWeather(rng, plan) {
  if (!plan || plan.kind === 'random') {
    return rng.pickWeighted(WEATHER_IDS, WEATHER_IDS.map((id) => WEATHER[id].weight));
  }
  if (plan.kind === 'fixed') return plan.weather;
  if (plan.kind === 'wet') return rng.pick(['drizzle', 'rain', 'storm']);
  if (plan.kind === 'dry') return rng.pick(['clear', 'cloud']);
  return 'clear';
}

// =========================================================================
// Civilian traffic
// =========================================================================

const TRAFFIC_KINDS = ['cityCar', 'taxi', 'van', 'truck', 'bus'];
const KIND_WEIGHT = {
  downtown: [50, 22, 14, 8, 6], nightDistrict: [58, 24, 10, 6, 2],
  industrial: [26, 6, 26, 32, 10], harbor: [30, 6, 22, 34, 8],
  rural: [52, 2, 22, 20, 4], mountain: [62, 2, 20, 14, 2],
};
const KIND_MASS = { cityCar: 1050, taxi: 1350, van: 1800, truck: 7200, bus: 9800 };
const KIND_SPEED = { cityCar: 13, taxi: 13.5, van: 12, truck: 10.5, bus: 10 };
const PAINTS_BY_KIND = {
  cityCar: ['harbor_white', 'ash', 'graphite', 'moss', 'signal_red', 'cobalt', 'cream'],
  taxi: ['mustard'], van: ['harbor_white', 'ash', 'cobalt'],
  truck: ['harbor_white', 'signal_red', 'cobalt', 'moss'], bus: ['signal_red', 'moss', 'harbor_white'],
};

export class Traffic {
  constructor(city, config, seed = 't') {
    this.liveries = new Map();
    this.city = city;
    this.config = config;
    this.rng = new Rng(seed);
    this.cars = [];
    this.pool = [];
    this.nextId = 1;
    this.clock = 0;
    this.spawnAccum = 0;
    this.cameraX = 0;
    this.cameraY = 0;
    this.signalPhase = new Map();
    /** Racer poses, refreshed each frame by whoever owns this system. */
    this.racers = [];
    for (const r of city.roads) this.signalPhase.set(r.id, this.rng.next());
  }

  get list() { return this.cars; }

  clear() {
    for (const c of this.cars) this.pool.push(c);
    this.cars.length = 0;
  }

  /** Fills the area around a point before the player can see it empty. */
  prewarm(x, y, attempts = 70) {
    this.cameraX = x; this.cameraY = y;
    for (let i = 0; i < attempts; i++) this.trySpawn(true);
  }

  update(dt, weatherSpeed = 1, weatherDensity = 1) {
    this.clock += dt;
    const target = this.targetCount(weatherDensity);
    this.spawnAccum += dt * 8;
    while (this.spawnAccum >= 1 && this.cars.length < target) {
      this.spawnAccum -= 1;
      this.trySpawn(false);
    }
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      this.stepCar(car, dt, weatherSpeed);
      car.camDist = dist(car.x, car.y, this.cameraX, this.cameraY);
      // Recycle anything that has fallen a long way behind the camera.
      if (!car.active || car.camDist > 3200) {
        this.cars.splice(i, 1);
        this.pool.push(car);
      }
    }
  }

  targetCount(weatherDensity) {
    const base = 26 * (this.config.density ?? 1) * weatherDensity;
    return Math.round(clamp(base, 0, 48));
  }

  trySpawn(anywhere) {
    const city = this.city;
    const roads = city.roads;
    for (let attempt = 0; attempt < 12; attempt++) {
      const road = roads[this.rng.int(0, roads.length - 1)];
      if (this.config.regions && !this.config.regions.includes(road.region)) continue;
      const s = this.rng.range(20, Math.max(40, road.length - 20));
      const at = pointAlong(road, s);
      if (!at) continue;
      const d = dist(at.x, at.y, this.cameraX, this.cameraY);
      // Spawn out of sight but close enough to matter.
      if (!anywhere && (d < 700 || d > 2200)) continue;
      if (anywhere && d > 2600) continue;
      const kind = this.pickKind(road.region);
      const dir = this.rng.chance(0.5) ? 1 : -1;
      const laneCount = Math.max(1, Math.floor(road.lanes / 2));
      const laneWidth = road.half / Math.max(1, laneCount);
      const car = this.obtain();
      car.kind = kind;
      car.silhouette = kind;
      car.appearance = this.paintFor(kind);
      car.roadId = road.id;
      car.dir = dir;
      car.s = s;
      car.lane = dir * laneWidth * 0.5;
      car.laneTarget = car.lane;
      car.cruise = KIND_SPEED[kind] * this.rng.range(0.85, 1.12);
      car.speed = car.cruise * 0.8;
      car.mass = KIND_MASS[kind];
      car.disturbed = 0;
      car.vx = 0; car.vy = 0;
      car.braking = false;
      car.active = true;
      car.camDist = d;
      this.applyPose(car, road, at.x, at.y, at.heading);
      this.cars.push(car);
      return true;
    }
    return false;
  }

  obtain() {
    const reused = this.pool.pop();
    if (reused) return reused;
    return {
      id: this.nextId++, kind: 'cityCar', silhouette: 'cityCar', appearance: defaultAppearance(),
      roadId: '', dir: 1, s: 0, lane: 0, laneTarget: 0, x: 0, y: 0, heading: 0,
      speed: 0, cruise: 12, mass: 1200, disturbed: 0, vx: 0, vy: 0,
      braking: false, active: false, camDist: 0,
    };
  }

  pickKind(region) {
    const w = KIND_WEIGHT[region] ?? KIND_WEIGHT.downtown;
    return this.rng.pickWeighted(TRAFFIC_KINDS, w);
  }

  /**
   * Civilians draw from a fixed set of liveries per kind rather than a fresh
   * random one each spawn. Each distinct appearance costs a baked 64-angle
   * sprite sheet, so a city whose every car is unique spends the whole frame
   * re-baking sheets; a dozen liveries look just as varied in traffic.
   */
  paintFor(kind) {
    let pool = this.liveries.get(kind);
    if (!pool) {
      pool = [];
      const rng = new Rng(`livery:${kind}`);
      const paints = PAINTS_BY_KIND[kind] ?? PAINTS_BY_KIND.cityCar;
      for (let i = 0; i < Math.min(6, paints.length * 2); i++) {
        const a = defaultAppearance();
        a.paint = paints[i % paints.length];
        a.paintSecondary = 'graphite';
        a.wheel = ['steel', 'hubcap', 'fivespoke'][i % 3];
        a.tint = [0.2, 0.3, 0.4][i % 3];
        if (kind === 'taxi') a.decal = 'checker';
        pool.push(a);
      }
      this.liveries.set(kind, pool);
    }
    return this.rng.pick(pool);
  }

  applyPose(car, road, x, y, heading) {
    car.heading = car.dir === 1 ? heading : wrapAngle(heading + Math.PI);
    car.x = x - Math.sin(heading) * car.lane;
    car.y = y + Math.cos(heading) * car.lane;
    void road;
  }

  stepCar(car, dt, weatherSpeed) {
    const city = this.city;
    const road = city.road(car.roadId);
    if (!road) { car.active = false; return; }

    if (car.disturbed > 0) {
      car.disturbed = Math.max(0, car.disturbed - dt);
      car.x += car.vx * dt * PX_PER_M;
      car.y += car.vy * dt * PX_PER_M;
      car.vx = damp(car.vx, 0, 3.4, dt);
      car.vy = damp(car.vy, 0, 3.4, dt);
      car.heading = wrapAngle(car.heading + car.disturbed * 0.4 * dt);
      car.braking = true;
      car.speed = damp(car.speed, 0, 4, dt);
      if (car.disturbed <= 0) this.reacquire(car);
      return;
    }

    let desired = Math.min(car.cruise, road.speedLimit * 0.92) * weatherSpeed;

    // Slow for the corner ahead.
    const lookS = car.s + car.dir * Math.max(60, car.speed * 14);
    const ahead = pointAlong(road, clamp(lookS, 0, road.length));
    const here = pointAlong(road, clamp(car.s, 0, road.length));
    if (ahead && here) {
      const dh = Math.abs(wrapAngle(ahead.heading - here.heading));
      if (dh > 0.12) desired *= clamp(1 - dh * 0.7, 0.35, 1);
    }

    // Queue behind the nearest car ahead in the same lane.
    let gap = Infinity;
    let aheadSpeed = 0;
    for (const other of this.cars) {
      if (other === car || other.roadId !== car.roadId || other.dir !== car.dir) continue;
      const delta = (other.s - car.s) * car.dir;
      if (delta <= 0 || delta > 400) continue;
      if (Math.abs(other.lane - car.lane) > road.half * 0.4) continue;
      if (delta < gap) { gap = delta; aheadSpeed = other.speed; }
    }
    if (gap < 320) {
      const safe = 110 + car.speed * 14;
      if (gap < safe) desired = Math.min(desired, aheadSpeed * clamp01(gap / safe));
    }

    // Give way to a racer coming up behind. A civilian who stops on the
    // racing line at a red light halts the whole field, because every racer
    // behind simply queues: people here move over and keep rolling.
    let yielding = false;
    for (const r of this.racers) {
      const dx = car.x - r.x;
      const dy = car.y - r.y;
      if (dx * dx + dy * dy > 560 * 560) continue;
      if (dx * Math.cos(r.heading) + dy * Math.sin(r.heading) < -80) continue;
      if (Math.abs(wrapAngle(car.heading - r.heading)) > 1.2) continue;
      yielding = true;
      break;
    }
    if (yielding) desired = Math.max(desired, Math.min(car.cruise * 0.55, road.speedLimit * 0.5));

    // Traffic signals: a twenty-four second cycle, offset per road.
    const endJunction = city.junctions.get(car.dir === 1 ? road.b : road.a);
    const distToEnd = car.dir === 1 ? road.length - car.s : car.s;
    if (endJunction?.lights && !yielding) {
      const phase = this.signalPhase.get(road.id) ?? 0;
      const cycle = (this.clock * 0.5 + phase * 24) % 24;
      const green = cycle < 12;
      const amber = cycle >= 12 && cycle < 14;
      if (!green && distToEnd < 220 && !(amber && distToEnd > 120)) {
        desired = Math.min(desired, Math.max(0, distToEnd - road.half - 24) * 0.06);
      }
    }

    const accel = desired > car.speed ? 3.2 : 7.5;
    car.braking = desired < car.speed - 0.7;
    car.speed = damp(car.speed, Math.max(0, desired), accel * 0.6, dt);
    car.s += car.dir * car.speed * dt * PX_PER_M;

    // Junction transition.
    if ((car.dir === 1 && car.s >= road.length) || (car.dir === -1 && car.s <= 0)) {
      const junction = city.junctions.get(car.dir === 1 ? road.b : road.a);
      if (!junction) { car.active = false; return; }
      const next = this.chooseNext(junction, road);
      if (!next) {
        car.dir = car.dir === 1 ? -1 : 1;
        car.s = clamp(car.s, 4, road.length - 4);
        car.lane = -car.lane;
      } else {
        car.roadId = next.road.id;
        car.dir = next.dir;
        car.s = next.dir === 1 ? 2 : next.road.length - 2;
        const laneCount = Math.max(1, Math.floor(next.road.lanes / 2));
        car.lane = next.dir * (next.road.half / Math.max(1, laneCount)) * 0.5;
      }
    }

    const roadNow = city.road(car.roadId);
    if (roadNow) {
      const laneCount = Math.max(1, Math.floor(roadNow.lanes / 2));
      const laneWidth = roadNow.half / Math.max(1, laneCount);
      if (yielding) {
        // All the way to the kerb, leaving the middle of the road free.
        car.laneTarget = car.dir * roadNow.half * 0.74;
        car.lane = damp(car.lane, car.laneTarget, 3.6, dt);
      } else {
        car.laneTarget = car.dir * laneWidth * 0.5;
        car.lane = damp(car.lane, car.laneTarget, 1.4, dt);
      }
      const at = pointAlong(roadNow, clamp(car.s, 0, roadNow.length));
      if (at) {
        car.x = at.x - Math.sin(at.heading) * car.lane;
        car.y = at.y + Math.cos(at.heading) * car.lane;
        const want = car.dir === 1 ? at.heading : wrapAngle(at.heading + Math.PI);
        car.heading = wrapAngle(car.heading + wrapAngle(want - car.heading) * clamp01(dt * 9));
      }
    }
  }

  chooseNext(junction, from) {
    const options = [];
    for (const id of junction.roads) {
      if (id === from.id) continue;
      const r = this.city.road(id);
      if (!r) continue;
      if (this.config.regions && !this.config.regions.includes(r.region)) continue;
      options.push({ road: r, dir: r.a === junction.id ? 1 : -1 });
    }
    if (!options.length) return null;
    return options[this.rng.int(0, options.length - 1)];
  }

  reacquire(car) {
    const hit = this.city.nearestRoadPoint(car.x, car.y);
    if (!hit) { car.active = false; return; }
    car.roadId = hit.road.id;
    // Work out where along the road it ended up.
    let best = 0, bestD = Infinity;
    for (let i = 0; i < hit.road.points.length; i++) {
      const d = dist(car.x, car.y, hit.road.points[i].x, hit.road.points[i].y);
      if (d < bestD) { bestD = d; best = i; }
    }
    car.s = hit.road.arc[best];
    car.dir = Math.abs(wrapAngle(car.heading - hit.heading)) < Math.PI / 2 ? 1 : -1;
    car.lane = 0;
    car.speed = Math.min(car.speed, car.cruise * 0.5);
  }
}

/** A point and heading at an arc position along a road. */
export function pointAlong(road, s) {
  const arc = road.arc;
  if (!arc || arc.length < 2) return null;
  const target = clamp(s, 0, road.length);
  let i = 0;
  while (i + 1 < arc.length - 1 && arc[i + 1] < target) i++;
  const a = road.points[i];
  const b = road.points[Math.min(road.points.length - 1, i + 1)];
  const seg = Math.max(0.001, arc[Math.min(arc.length - 1, i + 1)] - arc[i]);
  const t = clamp((target - arc[i]) / seg, 0, 1);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    heading: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

export { surfaceDef, TAU };
