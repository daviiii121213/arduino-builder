// Settings, with a repair pass so a malformed blob never breaks start-up.

import { clamp, clamp01 } from '../util.js';
import { defaultBindings } from '../input.js';

export const SETTINGS_VERSION = 1;
const KEY = 'vh.settings';

export function defaultSettings() {
  return {
    version: SETTINGS_VERSION,
    language: 'en',
    audio: { master: 0.8, music: 0.6, sfx: 0.85, engine: 0.75, ambience: 0.5, muted: false },
    video: {
      effects: 2, screenShake: 0.7, scanlines: false, vignette: true,
      speedLines: true, minimap: true, showFps: false, reducedMotion: false,
    },
    gameplay: {
      difficulty: 'medium', transmission: 'auto', drivingAssist: false,
      units: 'metric', showRacingLine: false, tutorialHints: true,
    },
    bindings: defaultBindings(),
    gamepadEnabled: true,
    lastSlot: null,
  };
}

/** Repairs anything missing or out of range rather than rejecting the blob. */
export function normalizeSettings(raw) {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const num = (v, lo, hi, fb) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : fb);
  const bool = (v, fb) => (typeof v === 'boolean' ? v : fb);
  const pick = (v, allowed, fb) => (allowed.includes(v) ? v : fb);
  const a = raw.audio ?? {};
  const vi = raw.video ?? {};
  const g = raw.gameplay ?? {};
  return {
    version: SETTINGS_VERSION,
    language: pick(raw.language, ['en', 'pt-BR'], d.language),
    audio: {
      master: clamp01(num(a.master, 0, 1, d.audio.master)),
      music: clamp01(num(a.music, 0, 1, d.audio.music)),
      sfx: clamp01(num(a.sfx, 0, 1, d.audio.sfx)),
      engine: clamp01(num(a.engine, 0, 1, d.audio.engine)),
      ambience: clamp01(num(a.ambience, 0, 1, d.audio.ambience)),
      muted: bool(a.muted, false),
    },
    video: {
      effects: pick(vi.effects, [0, 1, 2], 2),
      screenShake: clamp01(num(vi.screenShake, 0, 1, d.video.screenShake)),
      scanlines: bool(vi.scanlines, false),
      vignette: bool(vi.vignette, true),
      speedLines: bool(vi.speedLines, true),
      minimap: bool(vi.minimap, true),
      showFps: bool(vi.showFps, false),
      reducedMotion: bool(vi.reducedMotion, false),
    },
    gameplay: {
      difficulty: pick(g.difficulty, ['easy', 'medium', 'hard'], 'medium'),
      transmission: pick(g.transmission, ['auto', 'manual'], 'auto'),
      drivingAssist: bool(g.drivingAssist, false),
      units: pick(g.units, ['metric', 'imperial'], 'metric'),
      showRacingLine: bool(g.showRacingLine, false),
      tutorialHints: bool(g.tutorialHints, true),
    },
    bindings: raw.bindings && typeof raw.bindings === 'object' ? raw.bindings : d.bindings,
    gamepadEnabled: bool(raw.gamepadEnabled, true),
    lastSlot: typeof raw.lastSlot === 'number' ? raw.lastSlot : null,
  };
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    return normalizeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}
