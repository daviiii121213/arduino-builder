/**
 * On-screen controls for phones and tablets: an analog stick on the left for
 * steering, a pair of pedals on the right for throttle and brake, plus a nitro
 * button and a handbrake button.
 *
 * The pads are drawn into the same low-resolution buffer as the rest of the
 * game, but they are sized in CSS pixels so a thumb always has the same amount
 * of glass to land on whatever the zoom happens to be.
 */

import { clamp } from './math';

const INK = '#0d1014';
const PLATE = '#161c28';
const RIM = '#4a566e';
const BONE = '#f2f0e8';
const CYAN = '#59d8f0';
const AMBER = '#f2b33d';
const GO = '#5fd06a';
const KERB = '#e0553f';

/** Radius a thumb pad wants, in CSS pixels. */
const PAD_CSS = 46;
const BUTTON_CSS = 30;
/** A pedal face, in CSS pixels: wide enough for a thumb, tall enough to aim at. */
const PEDAL_W_CSS = 54;
const PEDAL_H_CSS = 86;

/** Hand-drawn bolt for the nitro button. */
const BOLT = [
  '....XXX',
  '...XXX.',
  '..XXX..',
  '.XXX...',
  'XXXXXXX',
  '..XXXX.',
  '...XXX.',
  '..XXX..',
  '.XXX...',
  '.XX....',
  '.X.....',
];

/** Chevrons stamped into the pedal faces: up goes, down stops. */
const PEDAL_UP = [
  '...XX...',
  '..XXXX..',
  '.XX..XX.',
  'XX....XX',
  '........',
  '...XX...',
  '..XXXX..',
  '.XX..XX.',
  'XX....XX',
];

const PEDAL_DOWN = [
  'XX....XX',
  '.XX..XX.',
  '..XXXX..',
  '...XX...',
  '........',
  'XX....XX',
  '.XX..XX.',
  '..XXXX..',
  '...XX...',
];

/** Two skid streaks for the handbrake button. */
const SKID = [
  '.....XXX',
  '...XXX..',
  '.XXX....',
  'XX......',
  '....XXX.',
  '..XXX...',
  'XXX.....',
];

export interface TouchState {
  steer: number;
  throttle: number;
  nitro: boolean;
  handbrake: boolean;
}

interface Pad {
  cx: number;
  cy: number;
  r: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Layout {
  left: Pad;
  gas: Rect;
  brake: Rect;
  boost: Pad;
  drift: Pad;
  pause: Rect;
}

interface Touching {
  zone: 'left' | 'gas' | 'brake' | 'boost' | 'drift' | 'pause';
  /** Where the stick was grabbed — the pad floats to the thumb. */
  ox: number;
  oy: number;
  x: number;
  y: number;
  /** False while a finger that grabbed a pedal has slid off it. */
  armed: boolean;
}

function pixelCircle(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  fill: boolean,
): void {
  g.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const span = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
    if (fill) {
      g.fillRect(cx - span, cy + y, span * 2 + 1, 1);
    } else {
      g.fillRect(cx - span, cy + y, 1, 1);
      g.fillRect(cx + span, cy + y, 1, 1);
    }
  }
  if (!fill) {
    for (let x = -r; x <= r; x++) {
      const span = Math.floor(Math.sqrt(Math.max(0, r * r - x * x)));
      g.fillRect(cx + x, cy - span, 1, 1);
      g.fillRect(cx + x, cy + span, 1, 1);
    }
  }
}

function stamp(
  g: CanvasRenderingContext2D,
  map: string[],
  x: number,
  y: number,
  color: string,
  scale = 1,
): void {
  g.fillStyle = color;
  map.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      if (row[rx] !== '.') g.fillRect(x + rx * scale, y + ry * scale, scale, scale);
    }
  });
}

/** Past this fraction of the pad radius the stick reads as full lock. */
const FULL = 0.8;
const DEADZONE = 0.16;

function axis(delta: number, r: number): number {
  const raw = clamp(delta / (r * FULL), -1, 1);
  const mag = Math.abs(raw);
  if (mag <= DEADZONE) return 0;
  return Math.sign(raw) * ((mag - DEADZONE) / (1 - DEADZONE));
}

export class TouchControls {
  /** True once the player has actually touched the glass. */
  active = false;
  /** Set by the game: the pads only listen while a race is being driven. */
  enabled = false;

  private canvas: HTMLCanvasElement;
  private pointers = new Map<number, Touching>();
  private layout: Layout | null = null;
  private pauseTap = false;
  /** Buffer height the pads were last measured against. */
  private vh = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', (e) => this.onUp(e));
    // Stop the browser from turning a two-finger drag into a page gesture.
    canvas.addEventListener('touchmove', (e) => {
      if (this.active) e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => {
      if (this.active) e.preventDefault();
    });
  }

  /** Turns the pads on for good; called on the first touch, or by a test. */
  enableTouchUi(): void {
    this.active = true;
  }

  /** A keyboard press means there is a keyboard: put the pads away. */
  sawKeyboard(): void {
    if (!this.active) return;
    this.active = false;
    this.pointers.clear();
  }

  /** Recomputed every frame: the buffer can change size at any moment. */
  measure(w: number, h: number, cssScale: number): void {
    this.vh = h;
    const r = Math.round(clamp(PAD_CSS / cssScale, 16, Math.min(w, h) * 0.22));
    const br = Math.round(clamp(BUTTON_CSS / cssScale, 11, Math.min(w, h) * 0.14));
    const m = 8 + r;

    // The pedal box: accelerator outermost, brake beside it, the way they sit
    // in a car. Both are measured in CSS pixels so a foot — thumb — always gets
    // the same amount of glass, then trimmed to whatever buffer there is.
    const pw = Math.round(clamp(PEDAL_W_CSS / cssScale, 16, w * 0.17));
    const ph = Math.round(clamp(PEDAL_H_CSS / cssScale, 24, h * 0.42));
    const gas: Rect = { x: w - 8 - pw, y: h - 6 - ph, w: pw, h: ph };
    const brakeH = Math.max(20, Math.round(ph * 0.86));
    const brake: Rect = { x: gas.x - 6 - pw, y: h - 6 - brakeH, w: pw, h: brakeH };

    const boostCx = w - 10 - br;
    const boostCy = Math.min(gas.y, brake.y) - 10 - br;
    this.layout = {
      left: { cx: m, cy: h - m - 4, r },
      gas,
      brake,
      boost: { cx: boostCx, cy: boostCy, r: br },
      drift: { cx: boostCx - br * 2 - 10, cy: boostCy, r: Math.round(br * 0.86) },
      pause: { x: w - 8 - 16, y: 5, w: 16, h: 16 },
    };
  }

  /** Which pedal, if any, a point is on — with slack, so near enough counts. */
  private pedalAt(x: number, y: number, slack = 8): 'gas' | 'brake' | null {
    const l = this.layout;
    if (!l) return null;
    const on = (p: Rect): boolean =>
      x >= p.x - slack && x <= p.x + p.w + slack && y >= p.y - slack && y <= p.y + p.h + slack;
    if (on(l.gas)) return 'gas';
    if (on(l.brake)) return 'brake';
    return null;
  }

  /** True when the game should keep its HUD clear of the pads. */
  get showing(): boolean {
    return this.active && this.enabled && this.layout !== null;
  }

  /**
   * The glass the pads leave free along the bottom: the gap between the stick
   * and the brake pedal. The HUD puts its circuit map there, so the map never
   * lands under a thumb. Null when the pads are down, or the gap is too mean
   * to be worth anything.
   */
  get freeBand(): { x: number; w: number; bottom: number; h: number } | null {
    const l = this.layout;
    if (!this.active || !l) return null;
    const x = l.left.cx + l.left.r + 6;
    const right = l.brake.x - 6;
    const bottom = this.vh - 6;
    // Above the stick there is nothing but sky; the band is as tall as the
    // taller of the two things beside it.
    const top = Math.min(l.left.cy - l.left.r, l.brake.y);
    const w = right - x;
    if (w < 34) return null;
    return { x, w, bottom, h: Math.max(0, bottom - top) };
  }

  private toBuffer(e: PointerEvent): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  private onDown(e: PointerEvent): void {
    if (e.pointerType === 'touch') this.active = true;
    if (!this.active || !this.enabled || !this.layout) return;
    const p = this.toBuffer(e);
    if (!p) return;
    const hit = (pad: Pad, slack = 6): boolean =>
      Math.hypot(p.x - pad.cx, p.y - pad.cy) <= pad.r + slack;

    const l = this.layout;
    let zone: Touching['zone'];
    if (
      p.x >= l.pause.x - 6 &&
      p.x <= l.pause.x + l.pause.w + 6 &&
      p.y >= l.pause.y - 6 &&
      p.y <= l.pause.y + l.pause.h + 6
    ) {
      zone = 'pause';
      this.pauseTap = true;
    } else if (hit(l.boost, 10)) zone = 'boost';
    else if (hit(l.drift, 10)) zone = 'drift';
    else {
      const pedal = this.pedalAt(p.x, p.y);
      if (pedal) zone = pedal;
      else if (p.x < this.canvas.width / 2) zone = 'left';
      // The right of the screen that is not a pedal does nothing: a palm
      // resting there must not drive the car.
      else return;
    }

    // The stick springs to wherever the thumb landed, inside its own corner.
    const steering = zone === 'left';
    const ox = steering ? clamp(p.x, l.left.r + 2, this.canvas.width - l.left.r - 2) : p.x;
    const oy = steering ? clamp(p.y, l.left.r + 2, this.canvas.height - l.left.r - 2) : p.y;
    this.pointers.set(e.pointerId, { zone, ox, oy, x: p.x, y: p.y, armed: true });
    if (this.canvas.setPointerCapture) {
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Capture is a nicety; losing it just means a move outside stops the stick.
      }
    }
    e.preventDefault();
  }

  private onMove(e: PointerEvent): void {
    const held = this.pointers.get(e.pointerId);
    if (!held) return;
    const p = this.toBuffer(e);
    if (!p) return;
    held.x = p.x;
    held.y = p.y;
    if (held.zone === 'gas' || held.zone === 'brake') {
      // A thumb can roll straight from one pedal to the other, and letting it
      // slide off lifts the foot without losing the finger.
      const pedal = this.pedalAt(p.x, p.y);
      held.armed = pedal !== null;
      if (pedal) held.zone = pedal;
    }
  }

  private onUp(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
  }

  /** The pad geometry, flattened for the automated browser test. */
  debugLayout(): Record<string, number> | null {
    const l = this.layout;
    if (!l) return null;
    return {
      leftX: l.left.cx,
      leftY: l.left.cy,
      padR: l.left.r,
      gasX: l.gas.x + l.gas.w / 2,
      gasY: l.gas.y + l.gas.h / 2,
      gasW: l.gas.w,
      gasH: l.gas.h,
      gasLeft: l.gas.x,
      gasTop: l.gas.y,
      brakeX: l.brake.x + l.brake.w / 2,
      brakeY: l.brake.y + l.brake.h / 2,
      brakeW: l.brake.w,
      brakeH: l.brake.h,
      brakeLeft: l.brake.x,
      brakeTop: l.brake.y,
      boostX: l.boost.cx,
      boostY: l.boost.cy,
      boostR: l.boost.r,
      driftX: l.drift.cx,
      driftY: l.drift.cy,
      driftR: l.drift.r,
      pauseX: l.pause.x + l.pause.w / 2,
      pauseY: l.pause.y + l.pause.h / 2,
    };
  }

  /** Consumed by the game: true once per tap on the pause square. */
  takePause(): boolean {
    const tapped = this.pauseTap;
    this.pauseTap = false;
    return tapped;
  }

  clear(): void {
    this.pointers.clear();
    this.pauseTap = false;
  }

  get state(): TouchState {
    const out: TouchState = { steer: 0, throttle: 0, nitro: false, handbrake: false };
    if (!this.active || !this.enabled || !this.layout) return out;
    let gas = false;
    let brake = false;
    for (const held of this.pointers.values()) {
      if (held.zone === 'left') {
        out.steer = axis(held.x - held.ox, this.layout.left.r);
      } else if (held.zone === 'gas') gas = gas || held.armed;
      else if (held.zone === 'brake') brake = brake || held.armed;
      else if (held.zone === 'boost') out.nitro = true;
      else if (held.zone === 'drift') out.handbrake = true;
    }
    // Both pedals at once cancel out, exactly as they would in a car.
    out.throttle = (gas ? 1 : 0) - (brake ? 1 : 0);
    return out;
  }

  /** True while that pedal is actually pressed; used by the drawing below. */
  private pressed(zone: 'gas' | 'brake'): boolean {
    for (const p of this.pointers.values()) if (p.zone === zone && p.armed) return true;
    return false;
  }

  private held(zone: Touching['zone']): Touching | null {
    for (const p of this.pointers.values()) if (p.zone === zone) return p;
    return null;
  }

  draw(g: CanvasRenderingContext2D, nitroRatio: number, nitroLocked: boolean): void {
    if (!this.showing || !this.layout) return;
    const l = this.layout;
    const prev = g.globalAlpha;
    g.globalAlpha = 0.78;

    this.drawStick(g, l.left, 'left', true);
    this.drawPedal(g, l.brake, 'brake');
    this.drawPedal(g, l.gas, 'gas');

    // Nitro: lit while there is anything in the tank, dark once it is locked.
    const boostHeld = this.held('boost') !== null;
    const boostColor = nitroLocked ? '#5c2b2b' : boostHeld ? '#bff6ff' : CYAN;
    pixelCircle(g, l.boost.cx, l.boost.cy + 1, l.boost.r, INK, true);
    pixelCircle(g, l.boost.cx, l.boost.cy, l.boost.r, boostHeld ? '#1d3b47' : PLATE, true);
    pixelCircle(g, l.boost.cx, l.boost.cy, l.boost.r, boostColor, false);
    // A ring of ticks around the button doubles as a second nitro gauge.
    const ticks = 12;
    const lit = Math.round(clamp(nitroRatio, 0, 1) * ticks);
    for (let i = 0; i < ticks; i++) {
      const a = -Math.PI / 2 + (i / ticks) * Math.PI * 2;
      const rr = l.boost.r + 3;
      g.fillStyle = i < lit ? boostColor : '#26303f';
      g.fillRect(
        Math.round(l.boost.cx + Math.cos(a) * rr),
        Math.round(l.boost.cy + Math.sin(a) * rr),
        1,
        1,
      );
    }
    const bs = l.boost.r >= 16 ? 2 : 1;
    stamp(
      g,
      BOLT,
      Math.round(l.boost.cx - (BOLT[0].length * bs) / 2),
      Math.round(l.boost.cy - (BOLT.length * bs) / 2),
      boostHeld ? BONE : boostColor,
      bs,
    );

    // Handbrake, a size down and beside it.
    const driftHeld = this.held('drift') !== null;
    pixelCircle(g, l.drift.cx, l.drift.cy + 1, l.drift.r, INK, true);
    pixelCircle(g, l.drift.cx, l.drift.cy, l.drift.r, driftHeld ? '#3d3320' : PLATE, true);
    pixelCircle(g, l.drift.cx, l.drift.cy, l.drift.r, AMBER, false);
    stamp(
      g,
      SKID,
      Math.round(l.drift.cx - SKID[0].length / 2),
      Math.round(l.drift.cy - SKID.length / 2),
      driftHeld ? BONE : AMBER,
    );

    // Pause: two bars on a plate, top right.
    const p = l.pause;
    g.fillStyle = INK;
    g.fillRect(p.x, p.y, p.w, p.h);
    g.fillStyle = PLATE;
    g.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
    g.fillStyle = RIM;
    g.fillRect(p.x + 1, p.y + 1, p.w - 2, 1);
    g.fillStyle = BONE;
    g.fillRect(p.x + 5, p.y + 4, 2, p.h - 8);
    g.fillRect(p.x + 9, p.y + 4, 2, p.h - 8);

    g.globalAlpha = prev;
  }

  /** One pad: a ring on the glass with the knob wherever the thumb is. */
  private drawStick(
    g: CanvasRenderingContext2D,
    pad: Pad,
    zone: 'left',
    steering: boolean,
  ): void {
    const held = this.held(zone);
    const cx = held ? Math.round(held.ox) : pad.cx;
    const cy = held ? Math.round(held.oy) : pad.cy;

    pixelCircle(g, cx, cy, pad.r, INK, true);
    pixelCircle(g, cx, cy, pad.r - 1, PLATE, true);
    pixelCircle(g, cx, cy, pad.r, RIM, false);
    pixelCircle(g, cx, cy, Math.round(pad.r * 0.55), '#1d2432', false);

    // Little arrows on the axis this pad actually drives, so the two pads
    // never look interchangeable.
    g.fillStyle = '#48546e';
    for (let i = -1; i <= 1; i += 2) {
      const ax = steering ? cx + i * (pad.r - 6) : cx;
      const ay = steering ? cy : cy + i * (pad.r - 6);
      for (let k = 0; k < 3; k++) {
        if (steering) g.fillRect(ax + i * k, ay - (2 - k), 1, (2 - k) * 2 + 1);
        else g.fillRect(ax - (2 - k), ay + i * k, (2 - k) * 2 + 1, 1);
      }
    }

    const knobR = Math.max(5, Math.round(pad.r * 0.42));
    let kx = 0;
    let ky = 0;
    if (held) {
      // The knob only slides along the axis its pad reads, so what you see is
      // exactly what the car is being told — and it never leaves the ring.
      const along = steering ? held.x - held.ox : held.y - held.oy;
      const cap = pad.r - knobR - 2;
      const k = clamp(along, -cap, cap);
      kx = steering ? k : 0;
      ky = steering ? 0 : k;
    }
    const knobX = Math.round(cx + kx);
    const knobY = Math.round(cy + ky);
    pixelCircle(g, knobX, knobY + 1, knobR, INK, true);
    pixelCircle(g, knobX, knobY, knobR, held ? '#33506b' : '#232c3c', true);
    pixelCircle(g, knobX, knobY, knobR, held ? CYAN : RIM, false);
    g.fillStyle = held ? BONE : '#5d6a82';
    g.fillRect(knobX - 1, knobY - 1, 3, 1);
    g.fillRect(knobX - 1, knobY + 1, 3, 1);
  }

  /**
   * One foot pedal: a hinge arm at the top and a ribbed rubber face that drops
   * a couple of pixels and lights up under a thumb.
   */
  private drawPedal(g: CanvasRenderingContext2D, box: Rect, kind: 'gas' | 'brake'): void {
    const down = this.pressed(kind);
    const tint = kind === 'gas' ? GO : KERB;
    const armH = Math.max(3, Math.round(box.h * 0.13));
    const travel = down ? 2 : 0;
    const faceY = box.y + armH + travel;
    const faceH = Math.max(8, box.h - armH - travel);
    const x = box.x;
    const w = box.w;

    // Rounded pixel plate: the top and bottom rows pull in, nothing else does.
    const plate = (px: number, py: number, pw: number, ph: number, color: string): void => {
      g.fillStyle = color;
      for (let dy = 0; dy < ph; dy++) {
        const inset = dy < 2 || dy >= ph - 2 ? (dy === 0 || dy === ph - 1 ? 2 : 1) : 0;
        if (pw - inset * 2 > 0) g.fillRect(px + inset, py + dy, pw - inset * 2, 1);
      }
    };

    // Hinge: the arm the pedal swings on, anchored to the top of its slot.
    const armW = Math.max(4, Math.round(w * 0.22));
    const armX = Math.round(x + w / 2 - armW / 2);
    g.fillStyle = INK;
    g.fillRect(armX - 1, box.y, armW + 2, armH + travel + 2);
    g.fillStyle = '#39445a';
    g.fillRect(armX, box.y + 1, armW, armH + travel);
    g.fillStyle = RIM;
    g.fillRect(armX, box.y + 1, armW, 1);

    // The face, with its own shadow so it reads as standing off the glass.
    plate(x - 1, faceY - 1, w + 2, faceH + 2, INK);
    plate(x, faceY, w, faceH, down ? '#222c3c' : PLATE);
    g.fillStyle = down ? BONE : tint;
    for (let dy = 0; dy < faceH; dy++) {
      const inset = dy < 2 || dy >= faceH - 2 ? (dy === 0 || dy === faceH - 1 ? 2 : 1) : 0;
      g.fillRect(x + inset, faceY + dy, 1, 1);
      g.fillRect(x + w - 1 - inset, faceY + dy, 1, 1);
    }
    g.fillRect(x + 2, faceY, w - 4, 1);
    g.fillRect(x + 2, faceY + faceH - 1, w - 4, 1);

    // Rubber tread, moulded differently on each pedal so the two are told
    // apart by their pattern and not only by green against red: the throttle
    // has staggered studs, the brake has full-width ribs.
    const ribTop = faceY + Math.round(faceH * 0.42);
    const treadBottom = faceY + faceH - 6;
    if (kind === 'gas') {
      let row = 0;
      for (let ry = ribTop; ry <= treadBottom - 2; ry += 5, row++) {
        for (let rx = x + 4 + (row % 2) * 3; rx <= x + w - 7; rx += 6) {
          g.fillStyle = '#121824';
          g.fillRect(rx, ry, 3, 2);
          g.fillStyle = down ? '#44536c' : '#2b3446';
          g.fillRect(rx, ry + 2, 3, 1);
        }
      }
    } else {
      for (let ry = ribTop; ry <= treadBottom - 2; ry += 5) {
        g.fillStyle = '#121824';
        g.fillRect(x + 4, ry, w - 8, 2);
        g.fillStyle = down ? '#44536c' : '#2b3446';
        g.fillRect(x + 4, ry + 2, w - 8, 1);
      }
    }

    // A band along the foot of the face: one bar for the throttle, two for the
    // brake, so a glance at the bottom of the screen tells them apart.
    g.fillStyle = down ? BONE : tint;
    if (kind === 'gas') {
      g.fillRect(x + 3, faceY + faceH - 4, w - 6, 2);
    } else {
      g.fillRect(x + 3, faceY + faceH - 5, w - 6, 1);
      g.fillRect(x + 3, faceY + faceH - 3, w - 6, 1);
    }

    // Which way the pedal sends you.
    const map = kind === 'gas' ? PEDAL_UP : PEDAL_DOWN;
    const scale = w >= 34 ? 2 : 1;
    const iconW = map[0].length * scale;
    const iconH = map.length * scale;
    const iconY = faceY + Math.max(2, Math.round((ribTop - faceY - iconH) / 2));
    stamp(g, map, Math.round(x + w / 2 - iconW / 2), iconY, down ? BONE : tint, scale);
  }
}
