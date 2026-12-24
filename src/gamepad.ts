/**
 * The gamepad: analogue steering, triggers for the pedals, and the menus.
 *
 * The browser gives no events for a pad — it hands out a fresh snapshot of
 * every controller when asked — so unlike the keyboard this module is polled
 * once a frame from the game loop. It turns that snapshot into the two things
 * the game already understands: driving controls shaped like the on-screen
 * pads produce, and a queue of menu actions shaped like key presses.
 *
 * The snapshot source is injectable, so the whole thing is tested headlessly
 * by handing it a plain object instead of a controller.
 */
import { clamp } from './math';
import type { MenuAction } from './menu';

export interface PadButton {
  readonly pressed: boolean;
  readonly value: number;
}

export interface PadSnapshot {
  readonly axes: readonly number[];
  readonly buttons: readonly PadButton[];
  readonly mapping?: string;
  readonly connected?: boolean;
  readonly id?: string;
}

export type PadSource = () => readonly (PadSnapshot | null | undefined)[];

/** Driving controls, in the same shape the on-screen pads produce. */
export interface PadDrive {
  steer: number;
  throttle: number;
  nitro: boolean;
  handbrake: boolean;
}

/** Buttons in the standard mapping every console-style pad reports. */
export const BUTTON = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  select: 8,
  start: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;

/** A stick rests where it likes; nothing under this counts as a push. */
export const STICK_DEADZONE = 0.28;
/** A trigger at rest is not always exactly zero either. */
export const TRIGGER_FLOOR = 0.12;
/** How far a stick must go before it counts as a menu press. */
export const MENU_EDGE = 0.55;
/** Hold a direction this long before it starts repeating, then this often. */
export const REPEAT_DELAY = 0.4;
export const REPEAT_RATE = 0.12;

/** Zero inside the deadzone, and the rest of the throw rescaled to 0..1. */
export function deadzone(value: number, dead = STICK_DEADZONE): number {
  const v = clamp(value, -1, 1);
  if (Math.abs(v) <= dead) return 0;
  return clamp((Math.abs(v) - dead) / (1 - dead), 0, 1) * Math.sign(v);
}

const held = (pad: PadSnapshot, index: number): boolean => {
  const button = pad.buttons[index];
  return button ? button.pressed || button.value > 0.5 : false;
};

const amount = (pad: PadSnapshot, index: number): number => {
  const button = pad.buttons[index];
  if (!button) return 0;
  const raw = button.value > 0 ? button.value : button.pressed ? 1 : 0;
  return raw > TRIGGER_FLOOR ? clamp(raw, 0, 1) : 0;
};

/** Directions, as a pad reports them: d-pad first, stick as a fallback. */
function direction(pad: PadSnapshot): { x: number; y: number } {
  let x = 0;
  let y = 0;
  if (held(pad, BUTTON.left)) x -= 1;
  if (held(pad, BUTTON.right)) x += 1;
  if (held(pad, BUTTON.up)) y -= 1;
  if (held(pad, BUTTON.down)) y += 1;
  if (x === 0) {
    const stick = deadzone(pad.axes[0] ?? 0);
    if (Math.abs(stick) >= MENU_EDGE) x = Math.sign(stick);
  }
  if (y === 0) {
    const stick = deadzone(pad.axes[1] ?? 0);
    if (Math.abs(stick) >= MENU_EDGE) y = Math.sign(stick);
  }
  // Some pads put the d-pad on axis 9 as a hat; a 1 there means "up".
  return { x, y };
}

const ACTION_OF: Array<{ key: string; action: MenuAction }> = [
  { key: 'up', action: 'up' },
  { key: 'down', action: 'down' },
  { key: 'left', action: 'left' },
  { key: 'right', action: 'right' },
];

export class GamepadControls {
  /** True once a pad has actually been used; a key press clears it. */
  active = false;

  private source: PadSource;
  private drive: PadDrive = { steer: 0, throttle: 0, nitro: false, handbrake: false };
  private actions: MenuAction[] = [];
  /** Seconds a direction has been held, for the menu repeat. */
  private holdTime: Record<string, number> = { up: 0, down: 0, left: 0, right: 0 };
  private wasDown: Record<string, boolean> = {};
  private pauseTap = false;
  private restartTap = false;
  private plugged = false;
  private moved = false;

  constructor(source?: PadSource) {
    this.source =
      source ??
      (() =>
        typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
          ? (navigator.getGamepads() as unknown as readonly (PadSnapshot | null)[])
          : []);
  }

  /** The first pad that is plugged in and reporting. */
  private read(): PadSnapshot | null {
    let pads: readonly (PadSnapshot | null | undefined)[] = [];
    try {
      pads = this.source() ?? [];
    } catch {
      // A browser that refuses the API simply has no pad.
      return null;
    }
    for (const pad of pads) {
      if (!pad || pad.connected === false) continue;
      if (!Array.isArray(pad.axes) && !Array.isArray(pad.buttons)) continue;
      return pad;
    }
    return null;
  }

  /** Reads every pad once. Called from the game loop with the frame's dt. */
  poll(dt: number): void {
    this.actions = [];
    const pad = this.read();
    this.plugged = pad !== null;
    if (!pad) {
      this.drive = { steer: 0, throttle: 0, nitro: false, handbrake: false };
      this.wasDown = {};
      for (const key of Object.keys(this.holdTime)) this.holdTime[key] = 0;
      this.moved = false;
      return;
    }

    // Driving. The triggers are analogue, so a careful squeeze is a careful
    // throttle; a pad with only buttons still gets full travel from A and B.
    const steer = deadzone(pad.axes[0] ?? 0);
    const gas = Math.max(amount(pad, BUTTON.rt), held(pad, BUTTON.a) ? 1 : 0);
    const brake = Math.max(amount(pad, BUTTON.lt), held(pad, BUTTON.b) ? 1 : 0);
    this.drive = {
      steer,
      throttle: clamp(gas - brake, -1, 1),
      nitro: held(pad, BUTTON.x) || held(pad, BUTTON.rb),
      handbrake: held(pad, BUTTON.y) || held(pad, BUTTON.lb),
    };

    // Menus. A direction fires once on the push, then repeats while it is held,
    // the same way a held arrow key does.
    const dir = direction(pad);
    const now: Record<string, boolean> = {
      up: dir.y < 0,
      down: dir.y > 0,
      left: dir.x < 0,
      right: dir.x > 0,
    };
    for (const { key, action } of ACTION_OF) {
      if (!now[key]) {
        this.holdTime[key] = 0;
        this.wasDown[key] = false;
        continue;
      }
      if (!this.wasDown[key]) {
        this.actions.push(action);
        this.holdTime[key] = 0;
        this.wasDown[key] = true;
        continue;
      }
      this.holdTime[key] += dt;
      if (this.holdTime[key] >= REPEAT_DELAY) {
        this.holdTime[key] -= REPEAT_RATE;
        this.actions.push(action);
      }
    }

    const tap = (name: string, down: boolean): boolean => {
      const fired = down && !this.wasDown[name];
      this.wasDown[name] = down;
      return fired;
    };
    if (tap('confirm', held(pad, BUTTON.a))) this.actions.push('confirm');
    if (tap('back', held(pad, BUTTON.b))) this.actions.push('back');
    if (tap('start', held(pad, BUTTON.start))) this.pauseTap = true;
    if (tap('select', held(pad, BUTTON.select))) this.restartTap = true;

    this.moved =
      this.actions.length > 0 ||
      this.pauseTap ||
      this.restartTap ||
      Math.abs(this.drive.steer) > 0 ||
      this.drive.throttle !== 0 ||
      this.drive.nitro ||
      this.drive.handbrake;
    if (this.moved) this.active = true;
  }

  /** True while any pad is plugged in, used or not. */
  get connected(): boolean {
    return this.plugged;
  }

  /** Driving controls, in the same shape the on-screen pads produce. */
  get state(): PadDrive {
    return this.drive;
  }

  /** Menu actions since the last poll, in order, repeats included. */
  get menuPresses(): MenuAction[] {
    return this.actions;
  }

  /** True if the pad produced any of these actions since the last poll. */
  tapped(...actions: MenuAction[]): boolean {
    return actions.some((a) => this.actions.includes(a));
  }

  /** True once per press of Start. */
  takePause(): boolean {
    const was = this.pauseTap;
    this.pauseTap = false;
    return was;
  }

  /** True once per press of Select. */
  takeRestart(): boolean {
    const was = this.restartTap;
    this.restartTap = false;
    return was;
  }

  /** True while anything on the pad is off its rest position. */
  get anyInput(): boolean {
    return this.moved;
  }

  /** Brings the pad hints up without a real pad; used by the tests. */
  usePad(on = true): void {
    this.active = on;
  }

  /** A keyboard or a finger took over: put the pad hints away. */
  standDown(): void {
    this.active = false;
  }

  /** Drops everything held, e.g. when a race ends. */
  clear(): void {
    this.drive = { steer: 0, throttle: 0, nitro: false, handbrake: false };
    this.actions = [];
    this.pauseTap = false;
    this.restartTap = false;
    this.wasDown = {};
  }

  /** Flattened pad state for the browser test. */
  debugState(): Record<string, number | boolean> {
    return {
      connected: this.plugged,
      active: this.active,
      steer: Number(this.drive.steer.toFixed(3)),
      throttle: Number(this.drive.throttle.toFixed(3)),
      nitro: this.drive.nitro,
      handbrake: this.drive.handbrake,
      actions: this.actions.length,
    };
  }
}
