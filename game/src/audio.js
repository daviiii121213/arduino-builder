// Sound.
//
// Everything is synthesised at runtime — there are no audio files. Engines
// are built from stacked sawtooth partials whose frequency follows the real
// crankshaft speed, so a gearshift is heard because the revs actually drop.
// Music is generated from chord progressions into a scheduled note queue.

import { Rng, clamp, clamp01, lerp } from './util.js';

const BUSES = ['music', 'sfx', 'engine', 'ambience'];

export class Audio {
  constructor(settings) {
    this.ctx = null;
    this.ready = false;
    this.settings = settings;
    this.master = null;
    this.bus = {};
    this.noiseBuffer = null;
    this.failed = false;
  }

  /** Browsers only allow audio after a gesture, so this is called on input. */
  unlock() {
    if (this.ctx || this.failed) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { this.failed = true; return; }
      this.ctx = new Ctx({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      for (const b of BUSES) {
        const g = this.ctx.createGain();
        g.connect(this.master);
        this.bus[b] = g;
      }
      // One second of noise, reused by every effect that needs it.
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Slightly pink: cheaper on the ears and more like real noise.
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      }
      this.ready = true;
      this.applySettings(this.settings);
    } catch (err) {
      console.warn('[audio] unavailable', err);
      this.failed = true;
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  applySettings(s) {
    this.settings = s;
    if (!this.ready) return;
    const m = s.muted ? 0 : clamp01(s.master);
    this.master.gain.value = m * 0.9;
    for (const b of BUSES) this.bus[b].gain.value = clamp01(s[b] ?? 1);
  }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  /** A one-shot tone. The building block of nearly every effect. */
  tone(busName, { type = 'sine', freq = 440, to = null, dur = 0.2, gain = 0.3, attack = 0.005, delay = 0, detune = 0, curve = 'exp' }) {
    if (!this.ready) return;
    const t = this.now + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (to !== null) {
      if (curve === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
      else osc.frequency.linearRampToValueAtTime(Math.max(20, to), t + dur);
    }
    if (detune) osc.detune.setValueAtTime(detune, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.bus[busName] ?? this.bus.sfx);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** A burst of filtered noise: impacts, gravel, wind, tyre scrub. */
  noise(busName, { dur = 0.2, gain = 0.3, freq = 1200, q = 1, type = 'bandpass', sweep = null, delay = 0 }) {
    if (!this.ready) return;
    const t = this.now + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (sweep !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweep), t + dur);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.bus[busName] ?? this.bus.sfx);
    src.start(t);
    src.stop(t + dur + 0.05);
  }
}

// ---------------------------------------------------------------- engines

/** Each engine character is a set of partials and a timbre. */
const ENGINE_PROFILE = {
  oldFour: { cylinders: 4, partials: [1, 2, 3, 4.5], weights: [1, 0.6, 0.3, 0.14], rough: 0.5, filter: 1500, type: 'sawtooth' },
  four: { cylinders: 4, partials: [1, 2, 3, 4, 6], weights: [1, 0.66, 0.34, 0.2, 0.1], rough: 0.36, filter: 2000, type: 'sawtooth' },
  fourTurbo: { cylinders: 4, partials: [1, 2, 3, 5], weights: [1, 0.7, 0.4, 0.2], rough: 0.4, filter: 1700, type: 'sawtooth', whistle: true },
  six: { cylinders: 6, partials: [1, 1.5, 2, 3, 4], weights: [1, 0.5, 0.7, 0.34, 0.18], rough: 0.2, filter: 2400, type: 'sawtooth' },
  sixTurbo: { cylinders: 6, partials: [1, 1.5, 2, 3, 4.5], weights: [1, 0.52, 0.72, 0.36, 0.2], rough: 0.24, filter: 2200, type: 'sawtooth', whistle: true },
  flatSix: { cylinders: 6, partials: [1, 2, 2.5, 3.5, 5], weights: [1, 0.6, 0.5, 0.4, 0.22], rough: 0.3, filter: 2800, type: 'sawtooth' },
  v8: { cylinders: 8, partials: [0.5, 1, 1.5, 2, 3], weights: [0.7, 1, 0.5, 0.56, 0.24], rough: 0.46, filter: 1500, type: 'sawtooth' },
  v10: { cylinders: 10, partials: [1, 2, 2.5, 3, 4, 5], weights: [1, 0.64, 0.4, 0.5, 0.3, 0.18], rough: 0.18, filter: 3200, type: 'sawtooth' },
  v12: { cylinders: 12, partials: [1, 2, 3, 4, 5, 6], weights: [1, 0.6, 0.46, 0.34, 0.24, 0.16], rough: 0.12, filter: 3600, type: 'sawtooth' },
  diesel: { cylinders: 4, partials: [0.5, 1, 1.5, 2], weights: [1, 0.8, 0.4, 0.2], rough: 0.8, filter: 900, type: 'square' },
  turbine: { cylinders: 12, partials: [1, 2, 4, 8], weights: [1, 0.5, 0.3, 0.2], rough: 0.05, filter: 4200, type: 'sawtooth', whistle: true },
};

/**
 * One engine voice. The fundamental is the firing frequency: revs times
 * cylinders over two, over sixty. That is why the pitch drops on a gearshift
 * without anything having to fake it.
 */
export class EngineVoice {
  constructor(audio, character) {
    this.audio = audio;
    this.profile = ENGINE_PROFILE[character] ?? ENGINE_PROFILE.four;
    this.started = false;
    this.oscs = [];
    this.gains = [];
    this.out = null;
    this.filter = null;
    this.noiseGain = null;
    this.whistle = null;
    this.whistleGain = null;
  }

  start() {
    const a = this.audio;
    if (!a.ready || this.started) return;
    this.started = true;
    const ctx = a.ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = this.profile.filter;
    this.filter.Q.value = 0.8;
    this.filter.connect(this.out);
    this.out.connect(a.bus.engine);

    for (let i = 0; i < this.profile.partials.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = this.profile.type;
      const g = ctx.createGain();
      g.gain.value = this.profile.weights[i] * 0.1;
      osc.connect(g);
      g.connect(this.filter);
      osc.start();
      this.oscs.push(osc);
      this.gains.push(g);
    }
    // Induction and exhaust roughness.
    const noise = ctx.createBufferSource();
    noise.buffer = a.noiseBuffer;
    noise.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 400;
    nf.Q.value = 0.7;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    noise.connect(nf);
    nf.connect(this.noiseGain);
    this.noiseGain.connect(this.filter);
    noise.start();
    this.noiseFilter = nf;

    if (this.profile.whistle) {
      this.whistle = ctx.createOscillator();
      this.whistle.type = 'sine';
      this.whistleGain = ctx.createGain();
      this.whistleGain.gain.value = 0;
      this.whistle.connect(this.whistleGain);
      this.whistleGain.connect(a.bus.engine);
      this.whistle.start();
    }
  }

  /** `state` carries rpm, throttle, load, boost and distance-based volume. */
  update(state) {
    if (!this.started || !this.audio.ready) return;
    const ctx = this.audio.ctx;
    const t = ctx.currentTime;
    const p = this.profile;
    const fire = (state.rpm * (p.cylinders / 2)) / 60;
    const vol = clamp01(state.volume);
    for (let i = 0; i < this.oscs.length; i++) {
      const f = clamp(fire * p.partials[i], 20, 12000);
      this.oscs[i].frequency.setTargetAtTime(f, t, 0.02);
      const w = p.weights[i] * (1 + state.throttle * 0.5);
      this.gains[i].gain.setTargetAtTime(w * 0.09 * vol, t, 0.04);
    }
    this.filter.frequency.setTargetAtTime(
      clamp(p.filter * (0.5 + state.throttle * 0.9) * (0.7 + state.rpmFraction * 0.8), 200, 9000), t, 0.05);
    this.noiseFilter.frequency.setTargetAtTime(clamp(fire * 2.2, 80, 4000), t, 0.05);
    this.noiseGain.gain.setTargetAtTime(p.rough * 0.045 * vol * (0.4 + state.throttle * 0.9), t, 0.05);
    this.out.gain.setTargetAtTime(vol * 0.9, t, 0.05);
    if (this.whistle) {
      this.whistle.frequency.setTargetAtTime(clamp(2400 + state.boost * 5200, 200, 9000), t, 0.06);
      this.whistleGain.gain.setTargetAtTime(state.boost * 0.022 * vol, t, 0.08);
    }
  }

  stop() {
    if (!this.started) return;
    this.started = false;
    for (const o of this.oscs) { try { o.stop(); } catch { /* already stopped */ } }
    this.oscs = [];
    try { this.whistle?.stop(); } catch { /* already stopped */ }
  }
}

// ------------------------------------------------------------------- music

const SCALE = [0, 2, 3, 5, 7, 8, 10];
const THEMES = {
  menu: { root: 48, bpm: 84, prog: [0, 5, 3, 4], drums: 'soft', lead: 0.3, pad: 0.5 },
  garage: { root: 45, bpm: 76, prog: [0, 3, 5, 4], drums: 'soft', lead: 0.2, pad: 0.6 },
  map: { root: 50, bpm: 92, prog: [0, 4, 5, 3], drums: 'mid', lead: 0.35, pad: 0.45 },
  race: { root: 52, bpm: 146, prog: [0, 0, 5, 3], drums: 'hard', lead: 0.5, pad: 0.3 },
  raceNight: { root: 50, bpm: 138, prog: [0, 3, 4, 5], drums: 'hard', lead: 0.45, pad: 0.35 },
  story: { root: 43, bpm: 66, prog: [0, 5, 3, 0], drums: 'none', lead: 0.18, pad: 0.7 },
  results: { root: 55, bpm: 104, prog: [0, 4, 5, 0], drums: 'mid', lead: 0.4, pad: 0.4 },
  victory: { root: 57, bpm: 118, prog: [0, 4, 5, 4], drums: 'hard', lead: 0.55, pad: 0.4 },
};
export const MUSIC_THEMES = Object.keys(THEMES);

const midiToHz = (n) => 440 * Math.pow(2, (n - 69) / 12);

/**
 * The music director schedules a bar at a time. Nothing is pre-rendered, so
 * the intensity can follow the race without a crossfade.
 */
export class Music {
  constructor(audio) {
    this.audio = audio;
    this.theme = null;
    this.nextBar = 0;
    this.bar = 0;
    this.intensity = 0.5;
    this.rng = new Rng('music');
    this.enabled = true;
  }

  play(id, intensity = 0.5) {
    if (this.theme === id) { this.intensity = intensity; return; }
    this.theme = THEMES[id] ? id : 'menu';
    this.intensity = intensity;
    this.bar = 0;
    this.nextBar = 0;
  }

  stop() { this.theme = null; }

  update() {
    const a = this.audio;
    if (!a.ready || !this.theme || !this.enabled) return;
    const t = a.now;
    if (this.nextBar === 0) this.nextBar = t + 0.1;
    // Schedule a little ahead so the browser never starves.
    while (this.nextBar < t + 0.6) {
      this.scheduleBar(this.nextBar);
      const th = THEMES[this.theme];
      this.nextBar += (60 / th.bpm) * 4;
      this.bar++;
    }
  }

  scheduleBar(when) {
    const a = this.audio;
    const th = THEMES[this.theme];
    const beat = 60 / th.bpm;
    const degree = th.prog[this.bar % th.prog.length];
    const root = th.root + SCALE[degree % SCALE.length];
    const level = clamp01(this.intensity);

    // Pad: a held chord, two or three notes.
    const chord = [0, 3, 7].map((semi) => root + semi);
    for (const n of chord) {
      a.tone('music', {
        type: 'triangle', freq: midiToHz(n), dur: beat * 3.6,
        gain: 0.035 * th.pad, attack: 0.25, delay: when - a.now,
      });
    }
    // Bass on every beat, stronger as the intensity rises.
    for (let b = 0; b < 4; b++) {
      a.tone('music', {
        type: 'square', freq: midiToHz(root - 24), dur: beat * 0.42,
        gain: 0.05 + level * 0.03, attack: 0.004, delay: when - a.now + b * beat,
      });
    }
    // Lead: a short arpeggio figure that changes with the bar.
    if (th.lead > 0) {
      const steps = [0, 4, 7, 12, 7, 4];
      for (let i = 0; i < 6; i++) {
        if (this.rng.chance(0.25)) continue;
        a.tone('music', {
          type: 'square', freq: midiToHz(root + steps[(i + this.bar) % steps.length] + 12),
          dur: beat * 0.26, gain: 0.022 * th.lead * (0.5 + level), attack: 0.004,
          delay: when - a.now + i * beat * 0.66,
        });
      }
    }
    // Drums.
    if (th.drums !== 'none') {
      const hard = th.drums === 'hard';
      for (let b = 0; b < 4; b++) {
        const d = when - a.now + b * beat;
        if (b % 2 === 0) a.tone('music', { type: 'sine', freq: 110, to: 42, dur: 0.16, gain: 0.14 + level * 0.06, delay: d });
        if (b % 2 === 1) a.noise('music', { dur: 0.13, gain: 0.05 + level * 0.04, freq: 1800, q: 0.8, delay: d });
        if (hard) {
          a.noise('music', { dur: 0.045, gain: 0.018, freq: 7000, q: 1.2, type: 'highpass', delay: d + beat * 0.5 });
          a.noise('music', { dur: 0.045, gain: 0.014, freq: 7000, q: 1.2, type: 'highpass', delay: d });
        }
      }
    }
  }
}

// -------------------------------------------------------------------- sfx

export class Sfx {
  constructor(audio) {
    this.audio = audio;
    this.lastUi = 0;
  }

  ui(kind) {
    const a = this.audio;
    const now = a.now;
    if (now - this.lastUi < 0.02) return;
    this.lastUi = now;
    switch (kind) {
      case 'move': a.tone('sfx', { type: 'square', freq: 660, dur: 0.035, gain: 0.045 }); break;
      case 'select': a.tone('sfx', { type: 'square', freq: 520, to: 880, dur: 0.09, gain: 0.07 }); break;
      case 'back': a.tone('sfx', { type: 'square', freq: 520, to: 300, dur: 0.1, gain: 0.06 }); break;
      case 'deny': a.tone('sfx', { type: 'square', freq: 220, to: 160, dur: 0.14, gain: 0.07 }); break;
      case 'tab': a.tone('sfx', { type: 'triangle', freq: 880, dur: 0.05, gain: 0.05 }); break;
      case 'toggle': a.tone('sfx', { type: 'square', freq: 740, dur: 0.04, gain: 0.05 }); break;
      case 'slider': a.tone('sfx', { type: 'sine', freq: 900, dur: 0.025, gain: 0.03 }); break;
      case 'open': a.tone('sfx', { type: 'triangle', freq: 300, to: 620, dur: 0.16, gain: 0.06 }); break;
      default: a.tone('sfx', { type: 'triangle', freq: 620, to: 300, dur: 0.14, gain: 0.05 }); break;
    }
  }

  countdown(step) {
    const a = this.audio;
    if (step > 0) a.tone('sfx', { type: 'square', freq: 440, dur: 0.18, gain: 0.12 });
    else {
      a.tone('sfx', { type: 'square', freq: 880, dur: 0.4, gain: 0.16 });
      a.tone('sfx', { type: 'sawtooth', freq: 440, dur: 0.4, gain: 0.08 });
    }
  }

  collision(intensity, intoCar = false) {
    const a = this.audio;
    const i = clamp01(intensity);
    if (i < 0.02) return;
    a.noise('sfx', { dur: 0.1 + i * 0.3, gain: 0.08 + i * 0.3, freq: intoCar ? 260 : 420, sweep: 90, q: 0.6 });
    a.tone('sfx', { type: 'triangle', freq: 90 + i * 60, to: 40, dur: 0.2 + i * 0.3, gain: 0.1 + i * 0.22 });
    if (i > 0.4) a.noise('sfx', { dur: 0.3, gain: i * 0.1, freq: 3200, q: 2, type: 'highpass', delay: 0.02 });
  }

  scrape(intensity) {
    const i = clamp01(intensity);
    if (i < 0.04) return;
    this.audio.noise('sfx', { dur: 0.1, gain: i * 0.07, freq: 2600, q: 3 });
  }

  gearShift(up) {
    const a = this.audio;
    // A mechanical clack, then the engine note dropping.
    a.noise('sfx', { dur: 0.045, gain: 0.07, freq: 2400, q: 4 });
    a.tone('sfx', { type: 'square', freq: up ? 320 : 240, to: up ? 220 : 320, dur: 0.07, gain: 0.045 });
  }

  blowoff(strength) {
    this.audio.noise('sfx', { dur: 0.16, gain: clamp01(strength) * 0.11, freq: 4200, sweep: 1400, q: 1.4 });
  }

  nitro() {
    const a = this.audio;
    a.noise('sfx', { dur: 0.6, gain: 0.14, freq: 900, sweep: 4200, q: 0.8 });
    a.tone('sfx', { type: 'sawtooth', freq: 120, to: 420, dur: 0.5, gain: 0.07 });
  }

  brakeSqueal(strength) {
    const s = clamp01(strength);
    if (s < 0.2) return;
    this.audio.tone('sfx', { type: 'sawtooth', freq: 2600 + s * 900, dur: 0.14, gain: s * 0.022 });
  }

  horn(kind = 'small') {
    const a = this.audio;
    const base = kind === 'truck' ? 180 : kind === 'bus' ? 150 : kind === 'sport' ? 420 : 340;
    a.tone('sfx', { type: 'square', freq: base, dur: 0.42, gain: 0.09 });
    a.tone('sfx', { type: 'square', freq: base * 1.26, dur: 0.42, gain: 0.07 });
  }

  checkpoint() {
    this.audio.tone('sfx', { type: 'sine', freq: 880, to: 1320, dur: 0.12, gain: 0.07 });
  }

  lap(fastest) {
    const a = this.audio;
    a.tone('sfx', { type: 'square', freq: 660, dur: 0.1, gain: 0.08 });
    a.tone('sfx', { type: 'square', freq: 990, dur: 0.14, gain: 0.08, delay: 0.1 });
    if (fastest) a.tone('sfx', { type: 'square', freq: 1320, dur: 0.2, gain: 0.08, delay: 0.22 });
  }

  medal(tier) {
    const a = this.audio;
    const notes = tier === 'platinum' ? [72, 76, 79, 84] : tier === 'gold' ? [67, 71, 74, 79]
      : tier === 'silver' ? [64, 67, 71] : [60, 64, 67];
    notes.forEach((n, i) => a.tone('sfx', { type: 'triangle', freq: midiToHz(n), dur: 0.42, gain: 0.1, delay: i * 0.1 }));
  }

  purchase() {
    const a = this.audio;
    a.tone('sfx', { type: 'square', freq: 740, dur: 0.07, gain: 0.07 });
    a.tone('sfx', { type: 'square', freq: 1100, dur: 0.12, gain: 0.07, delay: 0.07 });
  }

  wrench() {
    this.audio.noise('sfx', { dur: 0.2, gain: 0.07, freq: 1800, q: 3 });
  }

  record() {
    const a = this.audio;
    [76, 79, 83, 88].forEach((n, i) => a.tone('sfx', { type: 'square', freq: midiToHz(n), dur: 0.3, gain: 0.08, delay: i * 0.08 }));
  }

  thunder(distance) {
    const a = this.audio;
    const d = clamp01(distance);
    a.noise('sfx', { dur: 1.4 + d, gain: 0.16 * (1 - d * 0.6), freq: 220 - d * 120, q: 0.4, type: 'lowpass', delay: d * 0.9 });
  }

  camera() {
    this.audio.noise('sfx', { dur: 0.05, gain: 0.1, freq: 3400, q: 2 });
  }
}

// --------------------------------------------------------------- ambience

const BEDS = {
  city: { hum: 90, humGain: 0.02, birds: 0, traffic: 0.5, wind: 0.1 },
  night: { hum: 70, humGain: 0.024, birds: 0, traffic: 0.22, wind: 0.14 },
  industrial: { hum: 60, humGain: 0.034, birds: 0, traffic: 0.2, wind: 0.2 },
  harbor: { hum: 50, humGain: 0.02, birds: 0.1, traffic: 0.1, wind: 0.42 },
  rural: { hum: 0, humGain: 0, birds: 0.4, traffic: 0.04, wind: 0.3 },
  mountain: { hum: 0, humGain: 0, birds: 0.2, traffic: 0.02, wind: 0.6 },
  garage: { hum: 110, humGain: 0.03, birds: 0, traffic: 0.02, wind: 0 },
};

/** A quiet continuous bed per district, plus occasional one-shots. */
export class Ambience {
  constructor(audio) {
    this.audio = audio;
    this.bed = 'city';
    this.started = false;
    this.windGain = null;
    this.humGain = null;
    this.hum = null;
    this.timer = 0;
    this.rainGain = null;
    this.rng = new Rng('amb');
  }

  start() {
    const a = this.audio;
    if (!a.ready || this.started) return;
    this.started = true;
    const ctx = a.ctx;

    const wind = ctx.createBufferSource();
    wind.buffer = a.noiseBuffer;
    wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 420;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(wf); wf.connect(this.windGain); this.windGain.connect(a.bus.ambience);
    wind.start();

    const rain = ctx.createBufferSource();
    rain.buffer = a.noiseBuffer;
    rain.loop = true;
    const rf = ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.frequency.value = 2400;
    rf.Q.value = 0.5;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(rf); rf.connect(this.rainGain); this.rainGain.connect(a.bus.ambience);
    rain.start();

    this.hum = ctx.createOscillator();
    this.hum.type = 'sawtooth';
    this.hum.frequency.value = 90;
    const hf = ctx.createBiquadFilter();
    hf.type = 'lowpass';
    hf.frequency.value = 240;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.hum.connect(hf); hf.connect(this.humGain); this.humGain.connect(a.bus.ambience);
    this.hum.start();
  }

  setBed(id) { this.bed = BEDS[id] ? id : 'city'; }

  update(dt, rain = 0) {
    if (!this.started || !this.audio.ready) return;
    const bed = BEDS[this.bed] ?? BEDS.city;
    const t = this.audio.now;
    this.windGain.gain.setTargetAtTime(bed.wind * 0.05, t, 0.6);
    this.humGain.gain.setTargetAtTime(bed.humGain, t, 0.6);
    if (bed.hum > 0) this.hum.frequency.setTargetAtTime(bed.hum, t, 0.8);
    this.rainGain.gain.setTargetAtTime(clamp01(rain) * 0.07, t, 0.5);

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 2.5 + this.rng.next() * 7;
      if (bed.birds > 0 && this.rng.chance(bed.birds)) {
        const f = 2200 + this.rng.next() * 1600;
        this.audio.tone('ambience', { type: 'sine', freq: f, to: f * 1.3, dur: 0.1, gain: 0.014 });
        this.audio.tone('ambience', { type: 'sine', freq: f * 1.2, to: f, dur: 0.08, gain: 0.011, delay: 0.12 });
      }
      if (bed.traffic > 0 && this.rng.chance(bed.traffic)) {
        this.audio.noise('ambience', { dur: 1.2, gain: 0.016, freq: 300, sweep: 180, q: 0.5 });
      }
    }
  }
}

export class GameAudio {
  constructor(settings) {
    this.engine = new Audio(settings);
    this.sfx = new Sfx(this.engine);
    this.music = new Music(this.engine);
    this.ambience = new Ambience(this.engine);
    this.voices = new Map();
  }

  unlock() {
    this.engine.unlock();
    this.ambience.start();
  }

  applySettings(s) { this.engine.applySettings(s); }

  /** One voice per car, created on demand and reused. */
  voiceFor(id, character) {
    let v = this.voices.get(id);
    if (!v) {
      v = new EngineVoice(this.engine, character);
      v.start();
      this.voices.set(id, v);
    }
    return v;
  }

  releaseVoices() {
    for (const v of this.voices.values()) v.stop();
    this.voices.clear();
  }

  update(dt, rain = 0) {
    this.music.update();
    this.ambience.update(dt, rain);
  }
}

export { lerp, ENGINE_PROFILE };
