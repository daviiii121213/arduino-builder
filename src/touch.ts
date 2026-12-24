/**
 * On-screen controls for phones and tablets: an analog stick on the left for
 * steering, a pair of pedals on the right for throttle and brake, plus a nitro
 * button and a handbrake button.
 *
 * The pads are drawn into the same low-resolution buffer as the rest of the
 * game, but they are sized in CSS pixels so a thumb always has the same amount
 * of glass to land on whatever the zoom happens to be.
 */

import { clamp, wrapAngle } from './math';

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

/** The three ways a thumb can steer. Picked in SETTINGS -> STEERING. */
export const STEER_MODES = ['stick', 'wheel', 'arrows'] as const;
export type SteerMode = (typeof STEER_MODES)[number];

/** Sensitivity steps offered in the settings, as multipliers on the lock. */
export const STEER_SENS = [0.6, 0.8, 1, 1.25, 1.5] as const;
export const DEFAULT_SENS = 2;

/** How far the wheel turns, in radians, between centre and full lock. */
export const WHEEL_LOCK = 2.2;
/** Seconds the wheel takes to come back to centre on its own. */
const WHEEL_RETURN = 0.22;
/** Seconds an arrow takes to wind on to full lock, and back off again. */
const ARROW_ON = 0.26;
const ARROW_OFF = 0.12;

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
  /** The wheel sits where the stick does, a size up: it is turned, not pushed. */
  wheel: Pad;
  arrowL: Rect;
  arrowR: Rect;
  gas: Rect;
  brake: Rect;
  boost: Pad;
  drift: Pad;
  pause: Rect;
}

interface Touching {
  zone: 'left' | 'wheel' | 'steerL' | 'steerR' | 'gas' | 'brake' | 'boost' | 'drift' | 'pause';
  /** Where the stick was grabbed — the pad floats to the thumb. */
  ox: number;
  oy: number;
  x: number;
  y: number;
  /** False while a finger that grabbed a pedal has slid off it. */
  armed: boolean;
  /** Where the wheel stood, and where the finger was, when it was grabbed. */
  grabAngle?: number;
  grabWheel?: number;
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

  /** Which control the left hand gets. Set from the settings. */
  steerMode: SteerMode = 'stick';
  /** Multiplier on the lock the control asks for, from the settings. */
  sensitivity = 1;

  private canvas: HTMLCanvasElement;
  private pointers = new Map<number, Touching>();
  private layout: Layout | null = null;
  private pauseTap = false;
  /** Where the wheel stands, in radians, centre at zero. */
  private wheelAngle = 0;
  /** How much lock the arrows have wound on, -1 to 1. */
  private arrowSteer = 0;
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
    // The wheel is turned rather than pushed, so it wants to be bigger than the
    // stick; the arrows are two keys, sized like the pedals they sit opposite.
    const wr = Math.round(clamp(r * 1.3, 18, Math.min(w, h) * 0.3));
    const aw = Math.round(clamp(r * 1.15, 18, w * 0.17));
    const ah = Math.round(clamp(r * 1.3, 20, h * 0.3));
    const arrowY = h - 6 - ah;
    this.layout = {
      left: { cx: m, cy: h - m - 4, r },
      wheel: { cx: 8 + wr, cy: h - 8 - wr, r: wr },
      arrowL: { x: 8, y: arrowY, w: aw, h: ah },
      arrowR: { x: 8 + aw + 6, y: arrowY, w: aw, h: ah },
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

  /** Which arrow, if any, a point is on — with slack, as the pedals have. */
  private arrowAt(x: number, y: number, slack = 8): 'steerL' | 'steerR' | null {
    const l = this.layout;
    if (!l) return null;
    const on = (p: Rect): boolean =>
      x >= p.x - slack && x <= p.x + p.w + slack && y >= p.y - slack && y <= p.y + p.h + slack;
    if (on(l.arrowL)) return 'steerL';
    if (on(l.arrowR)) return 'steerR';
    return null;
  }

  /** The right-hand edge of whichever steering control is in use. */
  private get steerEdge(): number {
    const l = this.layout;
    if (!l) return 0;
    if (this.steerMode === 'wheel') return l.wheel.cx + l.wheel.r;
    if (this.steerMode === 'arrows') return l.arrowR.x + l.arrowR.w;
    return l.left.cx + l.left.r;
  }

  /** The top of whichever steering control is in use. */
  private get steerTop(): number {
    const l = this.layout;
    if (!l) return 0;
    if (this.steerMode === 'wheel') return l.wheel.cy - l.wheel.r;
    if (this.steerMode === 'arrows') return l.arrowL.y;
    return l.left.cy - l.left.r;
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
    const x = this.steerEdge + 6;
    const right = l.brake.x - 6;
    const bottom = this.vh - 6;
    // Above the stick there is nothing but sky; the band is as tall as the
    // taller of the two things beside it.
    const top = Math.min(this.steerTop, l.brake.y);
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
      const arrow = this.steerMode === 'arrows' ? this.arrowAt(p.x, p.y) : null;
      if (pedal) zone = pedal;
      else if (arrow) zone = arrow;
      else if (this.steerMode === 'wheel' && hit(l.wheel, 14)) zone = 'wheel';
      else if (this.steerMode === 'stick' && p.x < this.canvas.width / 2) zone = 'left';
      // Anything else — the right of the screen that is not a pedal, or the
      // sky above a wheel — does nothing: a palm resting there must not drive
      // the car.
      else return;
    }

    // The stick springs to wherever the thumb landed, inside its own corner.
    const steering = zone === 'left';
    const ox = steering ? clamp(p.x, l.left.r + 2, this.canvas.width - l.left.r - 2) : p.x;
    const oy = steering ? clamp(p.y, l.left.r + 2, this.canvas.height - l.left.r - 2) : p.y;
    const held: Touching = { zone, ox, oy, x: p.x, y: p.y, armed: true };
    if (zone === 'wheel') {
      // The wheel is grabbed, not pushed: remember where the rim was taken
      // hold of and where it stood, and turn it by the difference from there.
      held.grabAngle = Math.atan2(p.y - l.wheel.cy, p.x - l.wheel.cx);
      held.grabWheel = this.wheelAngle;
    }
    this.pointers.set(e.pointerId, held);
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
    if (held.zone === 'steerL' || held.zone === 'steerR') {
      // A thumb can roll from one arrow to the other, and sliding off lets go.
      const arrow = this.arrowAt(p.x, p.y);
      held.armed = arrow !== null;
      if (arrow) held.zone = arrow;
    }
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

  /**
   * The part of the controls that moves on its own: a wheel nobody is holding
   * comes back to centre, and the arrows wind the lock on and off rather than
   * slamming it from nothing to full. Called once a frame with the real dt.
   */
  update(dt: number): void {
    const step = clamp(dt, 0, 0.1);

    const wheel = this.held('wheel');
    const l = this.layout;
    if (wheel && l) {
      // Turned by how far the finger has travelled round the hub, not by where
      // it is: grabbing the rim anywhere feels the same.
      const now = Math.atan2(wheel.y - l.wheel.cy, wheel.x - l.wheel.cx);
      const moved = wrapAngle(now - (wheel.grabAngle ?? now));
      this.wheelAngle = clamp((wheel.grabWheel ?? 0) + moved, -WHEEL_LOCK, WHEEL_LOCK);
    } else if (this.wheelAngle !== 0) {
      // Let go and it unwinds itself, the way a real one does.
      const back = (WHEEL_LOCK / WHEEL_RETURN) * step;
      this.wheelAngle =
        Math.abs(this.wheelAngle) <= back ? 0 : this.wheelAngle - Math.sign(this.wheelAngle) * back;
    }

    const want =
      (this.heldArrow('steerR') ? 1 : 0) - (this.heldArrow('steerL') ? 1 : 0);
    // Winding on takes longer than letting go: a car is easier to straighten
    // than to turn, and a twitchy button is no fun to drive.
    const rate = want === 0 ? 1 / ARROW_OFF : 1 / ARROW_ON;
    const delta = rate * step;
    if (Math.abs(want - this.arrowSteer) <= delta) this.arrowSteer = want;
    else this.arrowSteer += Math.sign(want - this.arrowSteer) * delta;
  }

  /** True while that arrow is pressed and the thumb has not slid off it. */
  private heldArrow(zone: 'steerL' | 'steerR'): boolean {
    for (const p of this.pointers.values()) if (p.zone === zone && p.armed) return true;
    return false;
  }

  /** How far the wheel stands from centre, -1 to 1; used by the tests. */
  get wheelTurn(): number {
    return this.wheelAngle / WHEEL_LOCK;
  }

  /** The pad geometry, flattened for the automated browser test. */
  debugLayout(): Record<string, number> | null {
    const l = this.layout;
    if (!l) return null;
    return {
      leftX: l.left.cx,
      leftY: l.left.cy,
      padR: l.left.r,
      wheelX: l.wheel.cx,
      wheelY: l.wheel.cy,
      wheelR: l.wheel.r,
      arrowLX: l.arrowL.x + l.arrowL.w / 2,
      arrowRX: l.arrowR.x + l.arrowR.w / 2,
      arrowY: l.arrowL.y + l.arrowL.h / 2,
      arrowW: l.arrowL.w,
      arrowH: l.arrowL.h,
      arrowLeft: l.arrowL.x,
      arrowRight: l.arrowR.x + l.arrowR.w,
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
    this.wheelAngle = 0;
    this.arrowSteer = 0;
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
    // Whichever control is in use, the sensitivity is the last word on how
    // much lock it asks for.
    if (this.steerMode === 'wheel') out.steer = this.wheelAngle / WHEEL_LOCK;
    else if (this.steerMode === 'arrows') out.steer = this.arrowSteer;
    out.steer = clamp(out.steer * this.sensitivity, -1, 1);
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

    if (this.steerMode === 'wheel') {
      drawWheel(g, l.wheel, this.wheelAngle / WHEEL_LOCK, this.held('wheel') !== null);
    } else if (this.steerMode === 'arrows') {
      drawArrowKey(g, l.arrowL, -1, this.heldArrow('steerL'), Math.max(0, -this.arrowSteer));
      drawArrowKey(g, l.arrowR, 1, this.heldArrow('steerR'), Math.max(0, this.arrowSteer));
    } else {
      this.drawStick(g, l.left, 'left', true);
    }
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
    // The pad floats to wherever the thumb landed; the knob only slides along
    // the axis the pad reads, so what you see is what the car is being told.
    const centre: Pad = held ? { cx: Math.round(held.ox), cy: Math.round(held.oy), r: pad.r } : pad;
    const knobR = Math.max(5, Math.round(pad.r * 0.42));
    const cap = pad.r - knobR - 2;
    const along = held ? (steering ? held.x - held.ox : held.y - held.oy) : 0;
    drawStickArt(g, centre, clamp(along / cap, -1, 1), held !== null, steering);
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

/** A dot-by-dot line, so a spoke lands on whole pixels like everything else. */
function pixelLine(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  width = 1,
): void {
  const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
  g.fillStyle = color;
  const off = Math.floor(width / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    g.fillRect(Math.round(x0 + (x1 - x0) * t) - off, Math.round(y0 + (y1 - y0) * t) - off, width, width);
  }
}

/**
 * The steering wheel: a rim, a hub, three spokes and a marker at twelve
 * o'clock that shows at a glance how far from centre it stands. `turn` is -1
 * to 1; the whole thing rotates with it, so letting go and watching it come
 * back is the feedback for the self-centring.
 */
export function drawWheel(
  g: CanvasRenderingContext2D,
  pad: Pad,
  turn: number,
  held: boolean,
): void {
  const { cx, cy, r } = pad;
  const angle = clamp(turn, -1, 1) * WHEEL_LOCK;
  const rimW = Math.max(2, Math.round(r * 0.16));
  const hubR = Math.max(4, Math.round(r * 0.3));

  // Rim, with its own shadow so it stands off the road behind it.
  pixelCircle(g, cx, cy + 1, r, INK, true);
  pixelCircle(g, cx, cy, r, held ? '#27374d' : PLATE, true);
  for (let i = 0; i < rimW; i++) {
    pixelCircle(g, cx, cy, r - i, i === 0 ? INK : held ? CYAN : RIM, false);
  }
  pixelCircle(g, cx, cy, r - rimW, '#10151f', true);

  // Three spokes, at the quarters a real wheel has them.
  const inner = hubR - 1;
  const outer = r - rimW + 1;
  for (const spoke of [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6]) {
    const a = angle + spoke;
    pixelLine(
      g,
      cx + Math.cos(a) * inner,
      cy + Math.sin(a) * inner,
      cx + Math.cos(a) * outer,
      cy + Math.sin(a) * outer,
      held ? '#4a6c8f' : '#39445a',
      Math.max(2, Math.round(r * 0.13)),
    );
  }

  // Hub.
  pixelCircle(g, cx, cy, hubR, INK, true);
  pixelCircle(g, cx, cy, hubR - 1, held ? '#33506b' : '#232c3c', true);
  pixelCircle(g, cx, cy, hubR - 1, held ? CYAN : RIM, false);

  // The marker rides the rim: level with the top when the wheel is centred.
  const mark = angle - Math.PI / 2;
  const mx = Math.round(cx + Math.cos(mark) * (r - rimW / 2 - 1));
  const my = Math.round(cy + Math.sin(mark) * (r - rimW / 2 - 1));
  const ms = Math.max(2, Math.round(r * 0.14));
  g.fillStyle = INK;
  g.fillRect(mx - ms, my - ms, ms * 2, ms * 2);
  g.fillStyle = Math.abs(turn) < 0.04 ? BONE : held ? CYAN : AMBER;
  g.fillRect(mx - ms + 1, my - ms + 1, ms * 2 - 2, ms * 2 - 2);
}

/**
 * One arrow key. `wound` is how much lock this side has actually got on, 0 to
 * 1, drawn as a bar up the face: holding an arrow winds the lock on rather
 * than slamming it over, and the bar is what says so.
 */
export function drawArrowKey(
  g: CanvasRenderingContext2D,
  box: Rect,
  dir: -1 | 1,
  held: boolean,
  wound: number,
): void {
  const { x, y, w, h } = box;
  const plate = (px: number, py: number, pw: number, ph: number, color: string): void => {
    g.fillStyle = color;
    for (let dy = 0; dy < ph; dy++) {
      const inset = dy < 2 || dy >= ph - 2 ? (dy === 0 || dy === ph - 1 ? 2 : 1) : 0;
      if (pw - inset * 2 > 0) g.fillRect(px + inset, py + dy, pw - inset * 2, 1);
    }
  };

  plate(x - 1, y - 1, w + 2, h + 2, INK);
  plate(x, y, w, h, held ? '#27374d' : PLATE);

  // The lock wound on so far, filling from the bottom.
  const fill = Math.round((h - 4) * clamp(wound, 0, 1));
  if (fill > 0) {
    g.fillStyle = held ? '#1d3b47' : '#1b2735';
    g.fillRect(x + 2, y + h - 2 - fill, w - 4, fill);
    g.fillStyle = held ? CYAN : '#2f5b6d';
    g.fillRect(x + 2, y + h - 2 - fill, w - 4, 1);
  }

  // Edge, lit on the side it turns towards so the pair never look alike.
  g.fillStyle = held ? CYAN : RIM;
  for (let dy = 2; dy < h - 2; dy++) {
    g.fillRect(dir < 0 ? x : x + w - 1, y + dy, 1, 1);
  }
  g.fillRect(x + 2, y, w - 4, 1);
  g.fillRect(x + 2, y + h - 1, w - 4, 1);

  // A solid triangle: the one shape that reads as a direction at any size. It
  // is drawn from the point outwards, a column at a time, so the tip is one
  // pixel and the back is the full height.
  const size = Math.max(4, Math.min(Math.round(w * 0.42), Math.round(h * 0.42)));
  const tipX = Math.round(x + w / 2 + (dir * size) / 2);
  const midY = Math.round(y + h / 2);
  g.fillStyle = held ? BONE : '#8da3c4';
  for (let i = 0; i < size; i++) {
    const half = Math.max(1, i + 1);
    g.fillRect(tipX - dir * i - (dir < 0 ? 0 : 1), midY - half, 1, half * 2);
  }
}

/**
 * The analogue stick, drawn at a given place with the knob `lean` of the way
 * to the edge (-1 to 1). The live control and the settings preview both come
 * through here, so they cannot drift apart.
 */
export function drawStickArt(
  g: CanvasRenderingContext2D,
  pad: Pad,
  lean: number,
  held: boolean,
  steering = true,
): void {
  const { cx, cy, r } = pad;

  pixelCircle(g, cx, cy, r, INK, true);
  pixelCircle(g, cx, cy, r - 1, PLATE, true);
  pixelCircle(g, cx, cy, r, RIM, false);
  pixelCircle(g, cx, cy, Math.round(r * 0.55), '#1d2432', false);

  // Little arrows on the axis this pad actually drives, so the two pads
  // never look interchangeable.
  g.fillStyle = '#48546e';
  for (let i = -1; i <= 1; i += 2) {
    const ax = steering ? cx + i * (r - 6) : cx;
    const ay = steering ? cy : cy + i * (r - 6);
    for (let k = 0; k < 3; k++) {
      if (steering) g.fillRect(ax + i * k, ay - (2 - k), 1, (2 - k) * 2 + 1);
      else g.fillRect(ax - (2 - k), ay + i * k, (2 - k) * 2 + 1, 1);
    }
  }

  const knobR = Math.max(5, Math.round(r * 0.42));
  const cap = r - knobR - 2;
  const k = clamp(lean, -1, 1) * cap;
  const knobX = Math.round(cx + (steering ? k : 0));
  const knobY = Math.round(cy + (steering ? 0 : k));
  pixelCircle(g, knobX, knobY + 1, knobR, INK, true);
  pixelCircle(g, knobX, knobY, knobR, held ? '#33506b' : '#232c3c', true);
  pixelCircle(g, knobX, knobY, knobR, held ? CYAN : RIM, false);
  g.fillStyle = held ? BONE : '#5d6a82';
  g.fillRect(knobX - 1, knobY - 1, 3, 1);
  g.fillRect(knobX - 1, knobY + 1, 3, 1);
}
