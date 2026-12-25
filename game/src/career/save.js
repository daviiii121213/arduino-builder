// Multi-slot, versioned saving.
//
// A career is many hours of someone's time, so a blob written by an older
// build is repaired rather than thrown away, and one that cannot be read is
// reported rather than silently replaced.

import { clamp } from '../util.js';

export const SLOT_COUNT = 5;
export const AUTOSAVE_SLOT = 0;
export const PROFILE_VERSION = 1;

const KEY = (slot) => `vh.save.${slot}`;

export const isAutosave = (slot) => slot === AUTOSAVE_SLOT;

function storageOk() {
  try {
    localStorage.setItem('vh.probe', '1');
    localStorage.removeItem('vh.probe');
    return true;
  } catch {
    return false;
  }
}

export function saveToSlot(profile, slot) {
  profile.slot = slot;
  profile.updatedAt = Date.now();
  profile.version = PROFILE_VERSION;
  if (!storageOk()) return { ok: false, errorKey: 'save.errorUnavailable' };
  try {
    localStorage.setItem(KEY(slot), JSON.stringify(profile));
    return { ok: true };
  } catch {
    return { ok: false, errorKey: 'save.errorFull' };
  }
}

export function rawSlot(slot) {
  try {
    return localStorage.getItem(KEY(slot));
  } catch {
    return null;
  }
}

/**
 * Reads a slot. Returns what happened as well as the profile, because a
 * save that had to be repaired on the way in is worth telling the player
 * about rather than silently pretending nothing was wrong.
 */
export function loadFromSlot(slot) {
  const raw = rawSlot(slot);
  if (!raw) return { ok: false, profile: null, repaired: false, error: 'empty' };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, profile: null, repaired: false, error: 'unreadable' };
  }
  const before = parsed?.version;
  const profile = migrate(parsed);
  if (!profile) return { ok: false, profile: null, repaired: false, error: 'not a save' };
  return { ok: true, profile, repaired: before !== PROFILE_VERSION, error: null };
}

/** Just the profile, for the places that only care whether one is there. */
export function profileInSlot(slot) {
  return loadFromSlot(slot).profile;
}

export function deleteSlot(slot) {
  try { localStorage.removeItem(KEY(slot)); } catch { /* nothing to do */ }
}

const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const num = (v, fb) => (typeof v === 'number' && Number.isFinite(v) ? v : fb);

/** Brings a stored blob up to the current shape, filling what is missing. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.name !== 'string' || !Array.isArray(raw.cars)) return null;
  const p = {
    version: PROFILE_VERSION,
    slot: num(raw.slot, 1),
    name: raw.name,
    createdAt: num(raw.createdAt, Date.now()),
    updatedAt: num(raw.updatedAt, Date.now()),
    day: Math.max(1, Math.floor(num(raw.day, 1))),
    hour: num(raw.hour, 10),
    difficulty: ['easy', 'medium', 'hard'].includes(raw.difficulty) ? raw.difficulty : 'medium',
    money: Math.max(0, Math.floor(num(raw.money, 0))),
    category: clamp(Math.floor(num(raw.category, 0)), 0, 4),
    garages: arr(raw.garages),
    cars: arr(raw.cars),
    activeCarUid: typeof raw.activeCarUid === 'string' ? raw.activeCarUid : null,
    unlockedEvents: arr(raw.unlockedEvents),
    unlockedRegions: arr(raw.unlockedRegions),
    unlockedVehicles: arr(raw.unlockedVehicles),
    unlockedCosmetics: arr(raw.unlockedCosmetics),
    seenStory: arr(raw.seenStory),
    events: obj(raw.events),
    trackRecords: obj(raw.trackRecords),
    achievements: obj(raw.achievements),
    notifications: arr(raw.notifications),
    stats: { ...blankStats(), ...obj(raw.stats) },
    roam: raw.roam && typeof raw.roam === 'object' ? raw.roam : null,
    discovered: arr(raw.discovered),
  };
  if (!p.unlockedRegions.length) p.unlockedRegions = ['downtown'];
  for (const c of p.cars) {
    c.brakePercent = clamp(Math.round(num(c.brakePercent, 100)), 0, 100);
    c.distance = num(c.distance, 0);
    c.hours = num(c.hours, 0);
    c.racesEntered = num(c.racesEntered, 0);
    c.racesWon = num(c.racesWon, 0);
    if (!Array.isArray(c.history)) c.history = [];
    if (!c.upgrades || typeof c.upgrades !== 'object') c.upgrades = {};
  }
  if (p.activeCarUid && !p.cars.some((c) => c.uid === p.activeCarUid)) {
    p.activeCarUid = p.cars[0]?.uid ?? null;
  }
  return p;
}

export function blankStats() {
  return {
    racesEntered: 0, racesWon: 0, podiums: 0, dnfs: 0,
    distanceRaced: 0, distanceRoamed: 0, topSpeed: 0,
    driftDistance: 0, contacts: 0, cleanRaces: 0,
    moneyEarned: 0, moneySpent: 0, repairsPaid: 0,
    fuelUsed: 0, tyresFitted: 0, fastestLaps: 0, playTime: 0,
    medals: { bronze: 0, silver: 0, gold: 0, platinum: 0 },
  };
}

/** Everything the load screen needs, without deserialising a whole career. */
export function listSlots() {
  const out = [];
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const raw = rawSlot(slot);
    if (!raw) {
      out.push({ slot, empty: true, corrupt: false, auto: isAutosave(slot) });
      continue;
    }
    const p = profileInSlot(slot);
    if (!p) {
      out.push({ slot, empty: false, corrupt: true, auto: isAutosave(slot) });
      continue;
    }
    let medals = 0;
    for (const id of Object.keys(p.events)) if (p.events[id].medal && p.events[id].medal !== 'none') medals++;
    const active = p.cars.find((c) => c.uid === p.activeCarUid) ?? p.cars[0] ?? null;
    out.push({
      slot, empty: false, corrupt: false, auto: isAutosave(slot),
      name: p.name, day: p.day, money: p.money, category: p.category,
      difficulty: p.difficulty, cars: p.cars.length, medals,
      playTime: p.stats.playTime, updatedAt: p.updatedAt,
      vehicleId: active?.vehicleId ?? null,
    });
  }
  return out;
}

export function mostRecentSlot() {
  let best = null;
  for (const s of listSlots()) {
    if (s.empty || s.corrupt) continue;
    if (!best || s.updatedAt > best.updatedAt) best = s;
  }
  return best ? best.slot : null;
}

export function hasAnySave() {
  return listSlots().some((s) => !s.empty && !s.corrupt);
}
