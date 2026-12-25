// Input.
//
// The game asks for abstract actions, never for keys. A binding maps one
// action to up to two key codes plus a gamepad button, so remapping is a
// change to one table and nothing downstream knows about it.

import { clamp, clamp01, deadzone } from './util.js';

export const ACTIONS = [
  'accelerate', 'brake', 'steerLeft', 'steerRight', 'handbrake', 'nitro',
  'shiftUp', 'shiftDown', 'lookBack', 'horn', 'resetCar', 'cameraCycle',
  'uiUp', 'uiDown', 'uiLeft', 'uiRight', 'confirm', 'cancel',
  'tabPrev', 'tabNext', 'pause', 'map', 'garage', 'freeRoam', 'extras', 'photo', 'restart',
];

/** Grouped for the settings screen, with the ones that must stay bound. */
export const ACTION_INFO = [
  { id: 'accelerate', group: 'driving', essential: true },
  { id: 'brake', group: 'driving', essential: true },
  { id: 'steerLeft', group: 'driving', essential: true },
  { id: 'steerRight', group: 'driving', essential: true },
  { id: 'handbrake', group: 'driving', essential: false },
  { id: 'nitro', group: 'driving', essential: false },
  { id: 'shiftUp', group: 'driving', essential: false },
  { id: 'shiftDown', group: 'driving', essential: false },
  { id: 'lookBack', group: 'camera', essential: false },
  { id: 'cameraCycle', group: 'camera', essential: false },
  { id: 'horn', group: 'camera', essential: false },
  { id: 'resetCar', group: 'camera', essential: false },
  { id: 'photo', group: 'camera', essential: false },
  { id: 'restart', group: 'camera', essential: false },
  { id: 'uiUp', group: 'interface', essential: true },
  { id: 'uiDown', group: 'interface', essential: true },
  { id: 'uiLeft', group: 'interface', essential: true },
  { id: 'uiRight', group: 'interface', essential: true },
  { id: 'confirm', group: 'interface', essential: true },
  { id: 'cancel', group: 'interface', essential: true },
  { id: 'tabPrev', group: 'interface', essential: false },
  { id: 'tabNext', group: 'interface', essential: false },
  { id: 'pause', group: 'interface', essential: true },
  { id: 'map', group: 'interface', essential: false },
  { id: 'garage', group: 'interface', essential: false },
  { id: 'freeRoam', group: 'interface', essential: false },
  { id: 'extras', group: 'interface', essential: false },
];

export function defaultBindings() {
  return {
    accelerate: ['KeyW', 'ArrowUp'],
    brake: ['KeyS', 'ArrowDown'],
    steerLeft: ['KeyA', 'ArrowLeft'],
    steerRight: ['KeyD', 'ArrowRight'],
    handbrake: ['Space', ''],
    nitro: ['ShiftLeft', 'ShiftRight'],
    shiftUp: ['KeyE', 'PageUp'],
    shiftDown: ['KeyQ', 'PageDown'],
    lookBack: ['KeyB', ''],
    horn: ['KeyH', ''],
    resetCar: ['KeyR', ''],
    cameraCycle: ['KeyC', ''],
    uiUp: ['KeyW', 'ArrowUp'],
    uiDown: ['KeyS', 'ArrowDown'],
    uiLeft: ['KeyA', 'ArrowLeft'],
    uiRight: ['KeyD', 'ArrowRight'],
    confirm: ['Enter', 'Space'],
    cancel: ['Escape', 'Backspace'],
    tabPrev: ['KeyQ', ''],
    tabNext: ['KeyE', ''],
    pause: ['Escape', ''],
    map: ['KeyM', ''],
    garage: ['KeyG', ''],
    freeRoam: ['KeyF', ''],
    extras: ['KeyX', ''],
    photo: ['KeyP', ''],
    restart: ['KeyT', ''],
  };
}

const GAMEPAD = {
  accelerate: [7, 0], brake: [6, 1], handbrake: [2], nitro: [3, 5],
  shiftUp: [5], shiftDown: [4], lookBack: [10], cameraCycle: [11],
  confirm: [0], cancel: [1], tabPrev: [4], tabNext: [5],
  uiUp: [12], uiDown: [13], uiLeft: [14], uiRight: [15], pause: [9],
};

/** Human-readable key names, because "KeyW" is not a label. */
export function keyLabel(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  if (code.startsWith('Arrow')) return code.slice(5).toUpperCase();
  const named = {
    Space: 'SPACE', Enter: 'ENTER', Escape: 'ESC', Backspace: 'BKSP', Tab: 'TAB',
    ShiftLeft: 'L SHIFT', ShiftRight: 'R SHIFT', ControlLeft: 'L CTRL', ControlRight: 'R CTRL',
    AltLeft: 'L ALT', AltRight: 'R ALT', PageUp: 'PG UP', PageDown: 'PG DN',
    Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'",
    BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`',
  };
  return named[code] ?? code.toUpperCase();
}

const REPEAT_DELAY = 0.38;
const REPEAT_RATE = 0.085;

export class Input {
  constructor() {
    this.bindings = defaultBindings();
    this.down = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.held = new Map();
    this.repeats = new Map();
    this.gamepadEnabled = true;
    this.gamepadIndex = -1;
    this.gamepadName = '';
    this.axes = [0, 0, 0, 0];
    this.padButtons = [];
    this.captureTarget = null;
    this.captureResolve = null;
    this.textActive = false;
    this.text = '';
    this.pointer = { x: 0, y: 0, down: false, clicked: false };
  }

  attach(target) {
    const onKey = (e, isDown) => {
      // The browser's own shortcuts stay out of the way while playing.
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (isDown && this.captureTarget) {
        e.preventDefault();
        this.finishCapture(e.code === 'Escape' ? null : e.code);
        return;
      }
      if (isDown && this.textActive) {
        e.preventDefault();
        if (e.key.length === 1 && this.text.length < 16) this.text += e.key;
        else if (e.code === 'Backspace') this.text = this.text.slice(0, -1);
      }
      if (isDown) {
        if (!this.down.has(e.code)) this.pressed.add(e.code);
        this.down.add(e.code);
      } else {
        this.down.delete(e.code);
        this.released.add(e.code);
      }
    };
    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));
    window.addEventListener('blur', () => { this.down.clear(); });
    target.addEventListener('pointerdown', (e) => {
      this.pointer.down = true;
      this.pointer.clicked = true;
      target.focus?.();
      void e;
    });
    window.addEventListener('pointerup', () => { this.pointer.down = false; });
    window.addEventListener('pointermove', (e) => {
      const rect = target.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
    });
    window.addEventListener('gamepadconnected', (e) => {
      this.gamepadIndex = e.gamepad.index;
      this.gamepadName = e.gamepad.id.slice(0, 28);
    });
    window.addEventListener('gamepaddisconnected', () => { this.gamepadIndex = -1; });
  }

  poll(dt) {
    this.padButtons = [];
    this.axes = [0, 0, 0, 0];
    if (this.gamepadEnabled && typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads?.[this.gamepadIndex] ?? [...(pads ?? [])].find(Boolean);
      if (pad) {
        this.gamepadName = pad.id.slice(0, 28);
        this.padButtons = pad.buttons.map((b) => b.value ?? (b.pressed ? 1 : 0));
        this.axes = [pad.axes[0] ?? 0, pad.axes[1] ?? 0, pad.axes[2] ?? 0, pad.axes[3] ?? 0];
      }
    }
    // Auto-repeat for menu navigation, computed from how long a key is held.
    for (const action of ACTIONS) {
      const isDown = this.isDown(action);
      const prev = this.held.get(action) ?? 0;
      const now = isDown ? prev + dt : 0;
      this.held.set(action, now);
      const before = repeatCount(prev);
      const after = repeatCount(now);
      this.repeats.set(action, (isDown && !this.wasDown(action, prev)) || after > before);
    }
  }

  wasDown(action, prevHeld) { return prevHeld > 0; }

  /**
   * Marks the one-shot signals as spent, after an update step has had its
   * chance to read them.
   */
  consumeEdges() {
    this.pressed.clear();
    this.released.clear();
    this.pointer.clicked = false;
    for (const action of ACTIONS) this.repeats.set(action, false);
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.pointer.clicked = false;
  }

  isDown(action) {
    const keys = this.bindings[action] ?? [];
    for (const k of keys) if (k && this.down.has(k)) return true;
    const pad = GAMEPAD[action];
    if (pad && this.padButtons.length) {
      for (const b of pad) if ((this.padButtons[b] ?? 0) > 0.5) return true;
    }
    return false;
  }

  justPressed(action) {
    const keys = this.bindings[action] ?? [];
    for (const k of keys) if (k && this.pressed.has(k)) return true;
    return false;
  }

  /**
   * True on the first press and then on each auto-repeat tick.
   *
   * A tap shorter than a frame is over before the next poll, so the held
   * timer never sees it: the press itself has to count, or a quick press
   * of a menu key does nothing at all.
   */
  repeat(action) {
    return this.repeats.get(action) === true || this.justPressed(action);
  }

  /** Analogue value for an axis pair, with the stick taking priority. */
  axis(negative, positive) {
    const keyboard = (this.isDown(positive) ? 1 : 0) - (this.isDown(negative) ? 1 : 0);
    if (keyboard !== 0) return keyboard;
    return 0;
  }

  steerAxis() {
    const stick = deadzone(this.axes[0]);
    if (Math.abs(stick) > 0.01) return clamp(stick, -1, 1);
    return this.axis('steerLeft', 'steerRight');
  }

  throttleAxis() {
    const trigger = this.padButtons[7] ?? 0;
    if (trigger > 0.05) return clamp01(trigger);
    return this.isDown('accelerate') ? 1 : 0;
  }

  brakeAxis() {
    const trigger = this.padButtons[6] ?? 0;
    if (trigger > 0.05) return clamp01(trigger);
    return this.isDown('brake') ? 1 : 0;
  }

  // -- rebinding ----------------------------------------------------------

  beginCapture(action, slot) {
    this.captureTarget = { action, slot };
    return new Promise((resolve) => { this.captureResolve = resolve; });
  }

  finishCapture(code) {
    const target = this.captureTarget;
    this.captureTarget = null;
    if (target && code) {
      const list = this.bindings[target.action] ?? ['', ''];
      // A key can only mean one thing in each context, so clear it elsewhere.
      const info = ACTION_INFO.find((a) => a.id === target.action);
      for (const other of ACTIONS) {
        if (other === target.action) continue;
        const otherInfo = ACTION_INFO.find((a) => a.id === other);
        if (!info || !otherInfo || otherInfo.group !== info.group) continue;
        this.bindings[other] = (this.bindings[other] ?? []).map((k) => (k === code ? '' : k));
      }
      list[target.slot] = code;
      this.bindings[target.action] = list;
    }
    this.captureResolve?.(code ?? null);
    this.captureResolve = null;
  }

  cancelCapture() { this.finishCapture(null); }
  get capturing() { return this.captureTarget !== null; }

  clearBinding(action, slot) {
    const info = ACTION_INFO.find((a) => a.id === action);
    const list = this.bindings[action] ?? ['', ''];
    // An essential control may not be left with nothing bound at all.
    if (info?.essential && list.filter(Boolean).length <= 1) return false;
    list[slot] = '';
    this.bindings[action] = list;
    return true;
  }

  resetBindings() { this.bindings = defaultBindings(); }

  setBindings(b) {
    const base = defaultBindings();
    if (!b) { this.bindings = base; return; }
    for (const a of ACTIONS) {
      const given = b[a];
      base[a] = Array.isArray(given) ? [given[0] ?? '', given[1] ?? ''] : base[a];
    }
    this.bindings = base;
  }

  gamepadStatus() {
    return { connected: this.padButtons.length > 0, name: this.gamepadName };
  }

  // -- text entry ---------------------------------------------------------

  beginText(initial = '') { this.textActive = true; this.text = initial; }
  endText() { this.textActive = false; return this.text; }
  get textValue() { return this.text; }
}

/** How many auto-repeat ticks have elapsed after `t` seconds held. */
function repeatCount(t) {
  return t < REPEAT_DELAY ? 0 : 1 + Math.floor((t - REPEAT_DELAY) / REPEAT_RATE);
}
