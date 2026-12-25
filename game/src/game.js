// The hub.
//
// One Game owns everything that outlives a screen: the display, the renderer,
// input, audio, settings, the career profile and the generated city. Screens
// are scenes on a stack, so an overlay such as the pause menu leaves the race
// intact underneath it.
//
// Logic runs on a fixed step with a capped accumulator, so the simulation is
// deterministic and a stalled tab cannot integrate a multi-second frame.

import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { UI } from './palette.js';
import { clamp, clamp01, damp } from './util.js';
import { setLanguage, t } from './i18n.js';
import { defaultSettings, loadSettings, saveSettings } from './career/settings.js';
import { saveToSlot } from './career/save.js';

const FIXED_DT = 1 / 60;
const MAX_FRAME = 0.25;

export class Game {
  constructor(display) {
    this.display = display;
    const ctx = display.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('This browser cannot provide a 2D canvas context.');
    this.displayCtx = ctx;

    this.renderer = new Renderer();
    this.input = new Input();
    this.settings = loadSettings();
    setLanguage(this.settings.language);
    this.audio = new GameAudio(this.settings.audio);
    this.input.setBindings(this.settings.bindings);
    this.input.gamepadEnabled = this.settings.gamepadEnabled;
    this.input.attach(display);

    this.city = null;
    this.profile = null;
    this.slot = 1;

    this.stack = [];
    this.ops = [];
    this.toasts = [];
    this.accumulator = 0;
    this.lastTime = 0;
    this.running = false;
    this.frameHandle = 0;
    this.fade = 0;
    this.fadeTarget = 0;
    this.fadeAction = null;
    this.fadeSpeed = 1;
    this.frameMs = 16;
    this.sessionTime = 0;
    this.autosaveTimer = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    // The first interaction is what allows audio to start at all.
    const wake = () => this.audio.unlock();
    window.addEventListener('pointerdown', wake, { once: false });
    window.addEventListener('keydown', wake, { once: false });
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, Math.floor(window.innerWidth));
    const h = Math.max(240, Math.floor(window.innerHeight));
    this.display.width = Math.floor(w * dpr);
    this.display.height = Math.floor(h * dpr);
    this.display.style.width = `${w}px`;
    this.display.style.height = `${h}px`;
    this.displayCtx.imageSmoothingEnabled = false;
  }

  // ------------------------------------------------------------- scenes

  get top() { return this.stack[this.stack.length - 1] ?? null; }
  get depth() { return this.stack.length; }

  /**
   * Scene changes are queued and applied between frames: a scene that swapped
   * itself out from inside its own update would be mutating the stack that is
   * being iterated.
   */
  push(scene, payload) {
    this.ops.push(() => {
      this.top?.suspend?.(this);
      this.stack.push(scene);
      scene.enter?.(this, payload);
    });
  }

  pop(result) {
    this.ops.push(() => {
      this.stack.pop()?.exit?.(this);
      this.top?.resume?.(this, result);
    });
  }

  /** Swaps the scene on top for another, leaving everything under it. */
  replace(scene, payload) {
    this.ops.push(() => {
      this.stack.pop()?.exit?.(this);
      this.stack.push(scene);
      scene.enter?.(this, payload);
    });
  }

  /** Clears the stack down to a single scene. Used when leaving a career. */
  reset(scene, payload) {
    this.ops.push(() => {
      while (this.stack.length) this.stack.pop()?.exit?.(this);
      this.stack.push(scene);
      scene.enter?.(this, payload);
    });
  }

  popTo(id) {
    this.ops.push(() => {
      while (this.stack.length > 1 && this.top?.id !== id) this.stack.pop()?.exit?.(this);
      this.top?.resume?.(this);
    });
  }

  /** Fades out, makes the change, fades back in. */
  transition(action, speed = 1) {
    if (this.fadeAction) return;
    this.fadeAction = action;
    this.fadeTarget = 1;
    this.fadeSpeed = speed;
  }

  // ------------------------------------------------------------- toasts

  toast(text, icon = 'info', tone = 'info', life = 3.2) {
    this.toasts.push({ text, icon, tone, life, age: 0 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  toastKey(key, params, icon = 'info', tone = 'info') {
    this.toast(t(key, params), icon, tone);
  }

  // ----------------------------------------------------------- settings

  applySettings(next) {
    this.settings = next;
    setLanguage(next.language);
    this.audio.applySettings(next.audio);
    this.input.setBindings(next.bindings);
    this.input.gamepadEnabled = next.gamepadEnabled;
    this.audio.music.enabled = !next.audio.muted;
    saveSettings(next);
  }

  persistSettings() { saveSettings(this.settings); }

  // ------------------------------------------------------------- saving

  save(slot = this.slot) {
    if (!this.profile) return false;
    this.profile.stats.playTime += this.sessionTime;
    this.sessionTime = 0;
    const r = saveToSlot(this.profile, slot);
    if (!r.ok) {
      this.toastKey(r.errorKey ?? 'save.errorUnavailable', undefined, 'warning', 'bad');
      return false;
    }
    this.slot = slot;
    this.settings.lastSlot = slot;
    saveSettings(this.settings);
    return true;
  }

  // --------------------------------------------------------------- loop

  start(first) {
    this.push(first);
    this.flush();
    this.running = true;
    this.lastTime = performance.now();
    const frame = (now) => {
      if (!this.running) return;
      this.frameHandle = requestAnimationFrame(frame);
      this.tick(now);
    };
    this.frameHandle = requestAnimationFrame(frame);
  }

  stop() {
    this.running = false;
    if (this.frameHandle) cancelAnimationFrame(this.frameHandle);
  }

  flush() {
    while (this.ops.length) this.ops.shift()();
  }

  tick(now) {
    const raw = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clamp(raw, 0, MAX_FRAME);
    this.frameMs = damp(this.frameMs, raw * 1000, 6, dt);
    this.sessionTime += dt;

    this.input.poll(dt);
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 6) {
      this.updateOnce(FIXED_DT);
      // A key press is one event and belongs to one step. Several fixed
      // steps can run inside a single frame, and without this a tap moves
      // a menu cursor two or three rows at once on a slow frame.
      this.input.consumeEdges();
      this.accumulator -= FIXED_DT;
      steps++;
    }
    // A long stall would leave the accumulator permanently behind, so
    // anything past the step cap is dropped rather than caught up.
    if (this.accumulator > FIXED_DT * 6) this.accumulator = 0;

    this.render();
    this.input.endFrame();

    this.autosaveTimer += dt;
    if (this.autosaveTimer > 100 && this.profile) {
      this.autosaveTimer = 0;
      this.save(this.slot);
    }
  }

  updateOnce(dt) {
    this.flush();
    this.stepFade(dt);
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      const x = this.toasts[i];
      x.age += dt;
      if (x.age >= x.life) this.toasts.splice(i, 1);
    }
    this.audio.update(dt);
    // Overlays update alone unless they let the scene below keep running,
    // which is how the pause menu freezes a race.
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const scene = this.stack[i];
      scene.update?.(dt, this);
      if (i > 0 && !scene.transparentUpdate) break;
    }
  }

  stepFade(dt) {
    this.fade = damp(this.fade, this.fadeTarget, 5.5 * this.fadeSpeed, dt);
    if (this.fadeTarget === 1 && this.fade > 0.985) {
      this.fade = 1;
      const action = this.fadeAction;
      this.fadeAction = null;
      this.fadeTarget = 0;
      action?.();
    }
    if (this.fadeTarget === 0 && this.fade < 0.01) this.fade = 0;
  }

  render() {
    const r = this.renderer;
    r.beginFrame();
    // Walk down to the lowest scene that must be drawn: overlays stack on
    // whatever is beneath them.
    let base = this.stack.length - 1;
    while (base > 0 && this.stack[base].overlay) base--;
    for (let i = base; i < this.stack.length; i++) this.stack[i].render?.(r, this);
    this.renderToasts(r);
    if (this.settings.video.scanlines) r.scanlines(0.05);
    if (this.fade > 0.001) r.rect(0, 0, r.w, r.h, [0, 0, 0], clamp01(this.fade));
    r.present(this.display, this.displayCtx);
  }

  renderToasts(r) {
    let y = 34;
    for (const toast of this.toasts) {
      const fade = clamp01(Math.min(toast.age * 5, (toast.life - toast.age) * 3));
      if (fade <= 0.01) continue;
      const w = Math.min(r.w - 24, r.measure(toast.text, { font: undefined }) + 22);
      const x = Math.round((r.w - w) / 2);
      const tone = toast.tone === 'good' ? UI.green : toast.tone === 'bad' ? UI.red : UI.amber;
      r.rect(x, y, w, 14, UI.panelAlt, 0.94 * fade);
      r.rect(x, y, 2, 14, tone, fade);
      r.frame(x, y, w, 14, UI.line, fade);
      r.text(toast.text, x + 8, y + 4, { color: UI.text, alpha: fade });
      y += 17;
    }
  }

  get framesPerSecond() { return this.frameMs > 0.01 ? 1000 / this.frameMs : 60; }
}

export { defaultSettings };
