// The career: the profile, the money, the workshop and progression.
//
// Everything a save slot holds is plain data with no behaviour, so it
// serialises straight to JSON. All the rules that read or change it live in
// this file, which is why the economy can be balanced in one place.

import { clamp, clamp01, lerp } from '../util.js';
import { cleanBlemish, defaultAppearance } from '../art/cars.js';
import { freshCondition, freshDamage } from '../sim/vehicle.js';
import {
  GARAGES, TYRES, UPGRADES, bestLabour, hasFacility, maxLevel, requireGarage,
  tierOf, totalCapacity, tyre, unlockMet, upgradeInvestment, COSMETIC_GROUPS,
} from '../data/parts.js';
import { PAINTS } from '../palette.js';
import { ACHIEVEMENTS, EVENTS, requireEvent } from '../data/events.js';
import { VEHICLES, performanceIndex, requireVehicle, vehicleName } from '../data/vehicles.js';
import { applyUpgrades } from '../data/parts.js';
import { blankStats } from './save.js';

let uidCounter = 0;
export function newUid(prefix = 'c') {
  uidCounter += 1;
  return `${prefix}${Date.now().toString(36)}${uidCounter.toString(36)}`;
}

export function makeOwnedCar(vehicleId, garageId, origin, day, paid) {
  const def = requireVehicle(vehicleId);
  return {
    uid: newUid(),
    vehicleId,
    nickname: '',
    garageId,
    upgrades: {},
    appearance: { ...defaultAppearance(), ...def.stock },
    blemish: cleanBlemish(),
    condition: freshCondition(def.physics.fuelCapacity),
    damage: freshDamage(),
    compound: def.class === 'starter' || def.class === 'street' ? 'road' : 'sport',
    distance: 0,
    hours: 0,
    brakePercent: 100,
    paid,
    acquiredOn: day,
    origin,
    history: [{ day, kind: 'acquired', key: 'history.acquired' }],
    racesEntered: 0,
    racesWon: 0,
  };
}

export function newProfile(name, difficulty, slot) {
  const now = Date.now();
  return {
    version: 1, slot, name, createdAt: now, updatedAt: now,
    day: 1, hour: 10, difficulty, money: 0, category: 0,
    garages: [], cars: [], activeCarUid: null,
    unlockedEvents: [], unlockedRegions: ['downtown'], unlockedVehicles: [], unlockedCosmetics: [],
    seenStory: [], events: {}, trackRecords: {}, achievements: {},
    notifications: [], stats: blankStats(), roam: null, discovered: [],
  };
}

export const findCar = (p, uid) => (uid ? p.cars.find((c) => c.uid === uid) ?? null : null);
export const activeCar = (p) => findCar(p, p.activeCarUid) ?? p.cars[0] ?? null;
export const carsInGarage = (p, id) => p.cars.filter((c) => c.garageId === id);

export function notify(p, kind, key, params) {
  p.notifications.unshift({ id: newUid('n'), kind, key, params, day: p.day, read: false });
  if (p.notifications.length > 40) p.notifications.length = 40;
}

export function addHistory(car, day, kind, key, params, cost) {
  car.history.unshift({ day, kind, key, params, cost });
  if (car.history.length > 30) car.history.length = 30;
}

export function eventRecord(p, eventId) {
  let r = p.events[eventId];
  if (!r) {
    r = { eventId, attempts: 0, completed: false, bestPosition: 0, bestTime: Infinity, bestLap: Infinity, medal: 'none' };
    p.events[eventId] = r;
  }
  return r;
}

// =========================================================================
// Money
// =========================================================================

export const FUEL_PRICE = 3.4;
const LABOUR_BASE = 240;

export function tradeInValue(car) {
  const def = requireVehicle(car.vehicleId);
  const c = car.condition;
  const wear = (c.engine + c.gearbox + c.suspension + c.brakes + c.body) / 5;
  const mileage = clamp01(car.distance / 4_000_000) * 0.22;
  const cosmetic = 1 - car.blemish.rust * 0.14;
  const parts = upgradeInvestment(car.upgrades) * 0.35;
  return Math.round(def.price * def.resale * clamp(wear - mileage, 0.2, 1) * cosmetic + parts);
}

export function purchasePrice(vehicleId, category) {
  const def = requireVehicle(vehicleId);
  const scarcity = def.rarity === 'legendary' ? 1.18 : def.rarity === 'exotic' ? 1.1 : def.rarity === 'rare' ? 1.05 : 1;
  return Math.round(def.price * scarcity * (1 + Math.max(0, category - 2) * 0.02));
}

const labourRate = (p) => bestLabour(p.garages);

export function refuelQuote(p, car) {
  const def = requireVehicle(car.vehicleId);
  const missing = Math.max(0, def.physics.fuelCapacity - car.condition.fuel);
  const free = hasFacility(p.garages, 'freeFuel');
  const parts = free ? 0 : Math.round(missing * FUEL_PRICE);
  return { key: 'work.refuel', parts, labour: 0, total: parts, condition: car.condition.fuel / def.physics.fuelCapacity };
}

export function tyreQuote(p, car, compound) {
  const t = tyre(compound);
  const def = requireVehicle(car.vehicleId);
  const size = 0.7 + clamp01(def.physics.mass / 2200) * 0.8;
  const free = hasFacility(p.garages, 'freeTyres') && (compound === 'road' || compound === 'sport');
  const parts = free ? 0 : Math.round(t.price * size);
  const labour = free ? 0 : Math.round(LABOUR_BASE * 0.35 * labourRate(p));
  return { key: 'work.tyres', parts, labour, total: parts + labour, condition: car.condition.tyres };
}

export function brakeQuote(p, car) {
  const def = requireVehicle(car.vehicleId);
  const missing = clamp01((100 - car.brakePercent) / 100);
  const grade = 0.6 + clamp01(def.physics.brakeForce / 22) * 1.4;
  const parts = Math.round(1900 * grade * missing);
  const labour = Math.round(LABOUR_BASE * 0.9 * missing * labourRate(p));
  return { key: 'work.brakes', parts, labour, total: parts + labour, condition: car.brakePercent / 100 };
}

export function serviceQuote(p, car) {
  const def = requireVehicle(car.vehicleId);
  const c = car.condition;
  const worn = (1 - c.engine) * 2.4 + (1 - c.gearbox) * 1.5 + (1 - c.suspension) * 1.2;
  const grade = 0.5 + clamp01(def.price / 400_000) * 2.4;
  const parts = Math.round(3200 * grade * worn);
  const labour = Math.round(LABOUR_BASE * 2.2 * worn * labourRate(p));
  return { key: 'work.service', parts, labour, total: parts + labour, condition: (c.engine + c.gearbox + c.suspension) / 3 };
}

export function bodyQuote(p, car) {
  const def = requireVehicle(car.vehicleId);
  const b = car.blemish;
  const dent = (b.dentFront + b.dentRear + b.dentLeft + b.dentRight) / 4;
  const work = dent * 2.2 + b.glass * 1.1 + (1 - car.condition.body) * 1.6;
  const grade = 0.5 + clamp01(def.price / 400_000) * 2.2;
  const parts = Math.round(2600 * grade * work);
  const labour = Math.round(LABOUR_BASE * 2.6 * work * labourRate(p));
  return { key: 'work.body', parts, labour, total: parts + labour, condition: car.condition.body };
}

export function restoreQuote(p, car) {
  const def = requireVehicle(car.vehicleId);
  const work = car.blemish.rust;
  const grade = 0.6 + clamp01(def.price / 400_000) * 2;
  const parts = Math.round(2200 * grade * work);
  const labour = Math.round(LABOUR_BASE * 3 * work * labourRate(p));
  return { key: 'work.restore', parts, labour, total: parts + labour, condition: 1 - car.blemish.rust };
}

export function fullQuote(p, car) {
  const all = [refuelQuote(p, car), tyreQuote(p, car, car.compound), brakeQuote(p, car),
    serviceQuote(p, car), bodyQuote(p, car), restoreQuote(p, car)];
  let parts = 0, labour = 0, condition = 0;
  for (const q of all) { parts += q.parts; labour += q.labour; condition += q.condition; }
  return { key: 'work.full', parts, labour, total: parts + labour, condition: condition / all.length };
}

export function spend(p, amount, repair = false) {
  if (amount <= 0) return true;
  if (p.money < amount) return false;
  p.money -= amount;
  p.stats.moneySpent += amount;
  if (repair) p.stats.repairsPaid += amount;
  return true;
}

export function earn(p, amount) {
  if (amount <= 0) return;
  p.money += amount;
  p.stats.moneyEarned += amount;
}

// =========================================================================
// The workshop
// =========================================================================

const fail = (key, params) => ({ ok: false, key, params });

export function freeSpace(p) { return totalCapacity(p.garages) - p.cars.length; }

export function garageWithSpace(p, preferred) {
  if (preferred && p.garages.includes(preferred)
    && carsInGarage(p, preferred).length < requireGarage(preferred).capacity) return preferred;
  for (const id of p.garages) {
    if (carsInGarage(p, id).length < requireGarage(id).capacity) return id;
  }
  return null;
}

export function buyGarage(p, garageId) {
  const g = requireGarage(garageId);
  if (p.garages.includes(garageId)) return fail('shop.nothingToDo');
  if (p.category < g.fromCategory) return fail('shop.categoryLocked', { value: g.fromCategory });
  if (!spend(p, g.price)) return fail('shop.cannotAfford', { value: g.price });
  p.garages.push(garageId);
  notify(p, 'unlock', 'notify.garage', { name: g.name });
  afterChange(p);
  return { ok: true, key: 'shop.garageBought', params: { name: g.name }, cost: g.price };
}

export function buyCar(p, vehicleId) {
  const def = requireVehicle(vehicleId);
  const price = purchasePrice(vehicleId, p.category);
  const garage = garageWithSpace(p);
  if (!garage) return fail('shop.noSpace');
  if (!spend(p, price)) return fail('shop.cannotAfford', { value: price });
  const car = makeOwnedCar(vehicleId, garage, 'bought', p.day, price);
  p.cars.push(car);
  if (!p.activeCarUid) p.activeCarUid = car.uid;
  afterChange(p);
  return { ok: true, key: 'shop.bought', params: { name: vehicleName(def) }, cost: price };
}

export function grantCar(p, vehicleId, origin, garageId) {
  const garage = garageWithSpace(p, garageId) ?? p.garages[0] ?? null;
  if (!garage) return null;
  const car = makeOwnedCar(vehicleId, garage, origin, p.day, 0);
  p.cars.push(car);
  if (!p.activeCarUid) p.activeCarUid = car.uid;
  return car;
}

export function sellCar(p, car) {
  const def = requireVehicle(car.vehicleId);
  if (p.cars.length <= 1) return fail('shop.lastCar');
  if (def.heirloom) return fail('shop.heirloom');
  const value = tradeInValue(car);
  p.cars = p.cars.filter((c) => c.uid !== car.uid);
  if (p.activeCarUid === car.uid) p.activeCarUid = p.cars[0]?.uid ?? null;
  earn(p, value);
  afterChange(p);
  return { ok: true, key: 'shop.sold', params: { name: vehicleName(def), value } };
}

export function upgradeCost(car, id) {
  const next = tierOf(id, (car.upgrades[id] ?? 0) + 1);
  return next ? next.price : null;
}

export function installUpgrade(p, car, id) {
  const def = requireVehicle(car.vehicleId);
  if (def.bannedUpgrades?.includes(id)) return fail('shop.partNotFitted');
  const level = car.upgrades[id] ?? 0;
  if (level >= maxLevel(id)) return fail('shop.maxLevel');
  const next = tierOf(id, level + 1);
  if (!next) return fail('shop.maxLevel');
  const gate = next.fromCategory ?? 0;
  if (p.category < gate) return fail('shop.categoryLocked', { value: gate });
  if (!spend(p, next.price)) return fail('shop.cannotAfford', { value: next.price });
  car.upgrades[id] = level + 1;
  addHistory(car, p.day, 'upgrade', 'history.upgrade', { name: next.name }, next.price);
  afterChange(p);
  return { ok: true, key: 'shop.installed', params: { name: next.name }, cost: next.price };
}

export function removeUpgrade(p, car, id) {
  const level = car.upgrades[id] ?? 0;
  if (level <= 0) return fail('shop.nothingFitted');
  const tierDef = tierOf(id, level);
  car.upgrades[id] = level - 1;
  const refund = Math.round((tierDef?.price ?? 0) * 0.4);
  earn(p, refund);
  return { ok: true, key: 'shop.removed', params: { value: refund } };
}

function unlockContext(p) {
  const achievements = Object.keys(p.achievements).filter((id) => p.achievements[id]?.unlocked);
  return { category: p.category, regions: p.unlockedRegions, achievements };
}

export function cosmeticList(key) {
  const g = COSMETIC_GROUPS.find((x) => x.key === key);
  if (!g) return [];
  return g.paint ? PAINTS : g.list;
}

export function cosmeticAvailable(p, key, id) {
  const opt = cosmeticList(key).find((x) => x.id === id);
  if (!opt) return false;
  return unlockMet(opt.unlock, unlockContext(p));
}

export function applyCosmetic(p, car, key, id) {
  const opt = cosmeticList(key).find((x) => x.id === id);
  if (!opt) return fail('shop.locked');
  if (!unlockMet(opt.unlock, unlockContext(p))) return fail('shop.locked');
  const price = opt.price ?? 0;
  if (!spend(p, price)) return fail('shop.cannotAfford', { value: price });
  if (key === 'tint') car.appearance.tint = opt.value;
  else car.appearance[key] = id;
  addHistory(car, p.day, 'paint', 'history.cosmetic', undefined, price);
  return { ok: true, key: 'shop.applied', cost: price };
}

export function refuel(p, car) {
  const def = requireVehicle(car.vehicleId);
  const q = refuelQuote(p, car);
  if (car.condition.fuel >= def.physics.fuelCapacity - 0.01) return fail('shop.tankFull');
  if (!spend(p, q.total, true)) return fail('shop.cannotAfford', { value: q.total });
  car.condition.fuel = def.physics.fuelCapacity;
  return { ok: true, key: 'shop.refuelled', cost: q.total };
}

export function fitTyres(p, car, compound) {
  const q = tyreQuote(p, car, compound);
  if (!spend(p, q.total, true)) return fail('shop.cannotAfford', { value: q.total });
  car.compound = compound;
  car.condition.tyres = 1;
  p.stats.tyresFitted += 1;
  addHistory(car, p.day, 'service', 'history.tyres', { name: tyre(compound).short }, q.total);
  return { ok: true, key: 'shop.tyresFitted', params: { name: tyre(compound).short }, cost: q.total };
}

export function serviceBrakes(p, car) {
  if (car.brakePercent >= 100) return fail('shop.nothingToDo');
  const q = brakeQuote(p, car);
  if (!spend(p, q.total, true)) return fail('shop.cannotAfford', { value: q.total });
  car.brakePercent = 100;
  car.condition.brakes = 1;
  addHistory(car, p.day, 'service', 'history.brakes', undefined, q.total);
  return { ok: true, key: 'shop.brakesServiced', cost: q.total };
}

export function serviceMechanical(p, car) {
  const q = serviceQuote(p, car);
  if (q.condition >= 0.999) return fail('shop.nothingToDo');
  if (!spend(p, q.total, true)) return fail('shop.cannotAfford', { value: q.total });
  car.condition.engine = 1;
  car.condition.gearbox = 1;
  car.condition.suspension = 1;
  car.blemish.dirt = 0;
  addHistory(car, p.day, 'service', 'history.service', undefined, q.total);
  return { ok: true, key: 'shop.serviced', cost: q.total };
}

export function repairBody(p, car) {
  const q = bodyQuote(p, car);
  if (q.total <= 0) return fail('shop.nothingToDo');
  if (!spend(p, q.total, true)) return fail('shop.cannotAfford', { value: q.total });
  car.condition.body = 1;
  const rust = car.blemish.rust;
  car.blemish = cleanBlemish();
  // Panel work does not undo years of paint fade; only a restoration does.
  car.blemish.rust = rust;
  car.damage = freshDamage();
  addHistory(car, p.day, 'repair', 'history.body', undefined, q.total);
  return { ok: true, key: 'shop.bodyRepaired', cost: q.total };
}

export function restorePaint(p, car) {
  if (car.blemish.rust <= 0.001) return fail('shop.nothingToDo');
  const q = restoreQuote(p, car);
  if (!spend(p, q.total, true)) return fail('shop.cannotAfford', { value: q.total });
  car.blemish.rust = 0;
  addHistory(car, p.day, 'repair', 'history.restore', undefined, q.total);
  return { ok: true, key: 'shop.restored', cost: q.total };
}

export function fullService(p, car) {
  let spent = 0;
  for (const step of [refuel, serviceBrakes, serviceMechanical, repairBody, restorePaint]) {
    const r = step(p, car);
    if (r.ok) spent += r.cost ?? 0;
  }
  const t = fitTyres(p, car, car.compound);
  if (t.ok) spent += t.cost ?? 0;
  if (spent === 0) return fail('shop.nothingToDo');
  return { ok: true, key: 'shop.fullService', cost: spent };
}

export function carHealth(car) {
  const c = car.condition;
  return clamp01((c.engine + c.gearbox + c.suspension + c.body + car.brakePercent / 100) / 5);
}

export function carIndex(car) {
  const def = requireVehicle(car.vehicleId);
  return performanceIndex(applyUpgrades(def.physics, car.upgrades));
}

// =========================================================================
// Progression
// =========================================================================

/** Medals needed to reach each category. */
const CATEGORY_MEDALS = [0, 3, 8, 16, 26];

export function medalCount(p, atLeast = 'bronze') {
  const order = ['none', 'bronze', 'silver', 'gold', 'platinum'];
  const floor = order.indexOf(atLeast);
  let n = 0;
  for (const id of Object.keys(p.events)) if (order.indexOf(p.events[id].medal) >= floor) n++;
  return n;
}

export const categoryRequirement = (c) => CATEGORY_MEDALS[clamp(c, 0, CATEGORY_MEDALS.length - 1)];

export function conditionMet(p, c) {
  switch (c.kind) {
    case 'category': return p.category >= c.value;
    case 'event': return p.events[c.eventId]?.completed === true;
    case 'medal': {
      const order = ['none', 'bronze', 'silver', 'gold', 'platinum'];
      const r = p.events[c.eventId];
      return !!r && order.indexOf(r.medal) >= order.indexOf(c.tier);
    }
    default: return false;
  }
}

export const eventUnlocked = (p, e) =>
  p.unlockedEvents.includes(e.id) || e.unlock.every((c) => conditionMet(p, c));

export const availableEvents = (p) => EVENTS.filter((e) => eventUnlocked(p, e));

export function checkEligibility(p, e, car) {
  const reasons = [];
  if (!car) return { ok: false, reasons: [{ key: 'entry.noCar' }] };
  const def = requireVehicle(car.vehicleId);
  const index = carIndex(car);
  const r = e.requirements ?? {};
  if (r.minIndex !== undefined && index < r.minIndex) {
    reasons.push({ key: 'entry.minIndex', params: { value: r.minIndex, have: index } });
  }
  if (r.maxIndex !== undefined && index > r.maxIndex) {
    reasons.push({ key: 'entry.maxIndex', params: { value: r.maxIndex, have: index } });
  }
  if (r.classes && !r.classes.includes(def.class)) {
    reasons.push({ key: 'entry.classes', params: { value: r.classes.join(', ').toUpperCase() } });
  }
  if (r.drivetrain && def.physics.drivetrain !== r.drivetrain) {
    reasons.push({ key: 'entry.drivetrain', params: { value: r.drivetrain.toUpperCase() } });
  }
  const worst = Math.min(car.condition.engine, car.condition.gearbox, car.condition.suspension, car.condition.body);
  const floor = r.minCondition ?? 0.2;
  if (worst < floor) reasons.push({ key: 'entry.condition', params: { value: Math.round(floor * 100) } });
  if (car.condition.fuel <= 0.5) reasons.push({ key: 'entry.fuel' });
  if (p.money < e.entryFee) reasons.push({ key: 'entry.fee', params: { value: e.entryFee } });
  return { ok: reasons.length === 0, reasons };
}

export function refreshCategory(p) {
  let advanced = false;
  while (p.category < 4 && medalCount(p) >= categoryRequirement(p.category + 1)) {
    p.category += 1;
    advanced = true;
    notify(p, 'unlock', 'notify.category', { value: p.category });
  }
  return advanced;
}

export function refreshUnlocks(p) {
  for (const e of EVENTS) {
    if (p.unlockedEvents.includes(e.id)) continue;
    if (e.unlock.every((c) => conditionMet(p, c))) {
      p.unlockedEvents.push(e.id);
      notify(p, 'unlock', 'notify.event', { name: e.name });
    }
  }
  // Districts open as the career moves on, so the map grows with the player.
  for (const region of ['nightDistrict', 'industrial', 'harbor', 'rural', 'mountain', 'highway']) {
    if (p.unlockedRegions.includes(region)) continue;
    const need = { nightDistrict: 1, industrial: 1, harbor: 2, rural: 2, mountain: 3, highway: 2 }[region] ?? 9;
    if (p.category >= need) p.unlockedRegions.push(region);
  }
}

export function refreshAchievements(p) {
  const earned = [];
  for (const a of ACHIEVEMENTS) {
    const state = p.achievements[a.id] ?? { unlocked: false, progress: 0, day: 0 };
    if (!state.unlocked) {
      const have = p.stats[a.stat] ?? 0;
      state.progress = clamp01(have / a.value);
      if (state.progress >= 1) {
        state.unlocked = true;
        state.day = p.day;
        earn(p, a.reward);
        earned.push(a);
        notify(p, 'achievement', 'notify.achievement', { name: a.name, reward: a.reward });
      }
    }
    p.achievements[a.id] = state;
  }
  return earned;
}

export function afterChange(p) {
  refreshCategory(p);
  refreshUnlocks(p);
  refreshAchievements(p);
}

/** Folds a finished race into the career. The only place that does. */
export function applyRaceOutcome(p, o) {
  const e = requireEvent(o.eventId);
  const car = findCar(p, o.carUid) ?? activeCar(p);
  const rec = eventRecord(p, o.eventId);
  const order = ['none', 'bronze', 'silver', 'gold', 'platinum'];
  const previousMedal = rec.medal;

  rec.attempts += 1;
  if (o.finished) {
    rec.completed = true;
    if (rec.bestPosition === 0 || o.position < rec.bestPosition) rec.bestPosition = o.position;
    if (o.totalTime > 0 && o.totalTime < rec.bestTime) rec.bestTime = o.totalTime;
  }
  if (Number.isFinite(o.bestLap) && o.bestLap > 0 && o.bestLap < rec.bestLap) rec.bestLap = o.bestLap;

  const newMedal = order.indexOf(o.medal) > order.indexOf(rec.medal);
  if (newMedal) {
    rec.medal = o.medal;
    if (o.medal !== 'none') p.stats.medals[o.medal] = (p.stats.medals[o.medal] ?? 0) + 1;
  }

  let newRecord = false;
  const existing = p.trackRecords[e.trackId];
  if (Number.isFinite(o.bestLap) && o.bestLap > 0 && (!existing || o.bestLap < existing.bestLap)) {
    p.trackRecords[e.trackId] = { trackId: e.trackId, bestLap: o.bestLap, vehicleId: car?.vehicleId ?? '', day: p.day };
    newRecord = true;
    notify(p, 'record', 'notify.record', { name: e.name });
  }

  const prize = !o.finished ? 0
    : o.position === 1 ? e.rewards.win
      : o.position <= 3 ? e.rewards.podium : e.rewards.finish;
  const tierIndex = order.indexOf(o.medal) - 1;
  const medalBonus = newMedal && tierIndex >= 0 ? e.rewards.medal[tierIndex] : 0;
  earn(p, prize + medalBonus);

  const s = p.stats;
  s.racesEntered += 1;
  if (o.finished && o.position === 1) s.racesWon += 1;
  if (o.finished && o.position <= 3) s.podiums += 1;
  if (o.dnf) s.dnfs += 1;
  s.distanceRaced += o.distance;
  s.topSpeed = Math.max(s.topSpeed, o.topSpeedKmh);
  s.driftDistance += o.driftMetres;
  s.contacts += o.contacts;
  if (o.contacts === 0 && o.finished) s.cleanRaces += 1;
  s.fuelUsed += o.fuelUsed;
  if (o.hadFastestLap) s.fastestLaps += 1;

  if (car) {
    car.racesEntered += 1;
    if (o.finished && o.position === 1) car.racesWon += 1;
    addHistory(car, p.day, 'race', 'history.race', { name: e.name, position: o.position });
    if (newRecord) addHistory(car, p.day, 'record', 'history.record', { name: e.name });
  }

  let unlockedVehicle = null;
  if (o.finished && o.position === 1 && e.rewards.unlockVehicle
    && !p.unlockedVehicles.includes(e.rewards.unlockVehicle)) {
    p.unlockedVehicles.push(e.rewards.unlockVehicle);
    unlockedVehicle = e.rewards.unlockVehicle;
    notify(p, 'unlock', 'notify.vehicle', { name: vehicleName(requireVehicle(unlockedVehicle)) });
  }

  const categoryAdvanced = refreshCategory(p);
  refreshUnlocks(p);
  const achievements = refreshAchievements(p);
  p.day += 1;

  return {
    prize, medalBonus, entryFee: e.entryFee, net: prize + medalBonus - e.entryFee,
    newRecord, newMedal, previousMedal, achievements, categoryAdvanced, unlockedVehicle,
  };
}

/** What the dealer will sell this player today. */
export function dealerCatalogue(p) {
  const out = [];
  for (const v of VEHICLES) {
    const a = v.availability;
    if (a.kind === 'dealer' && p.category >= a.fromCategory) out.push(v);
    else if (p.unlockedVehicles.includes(v.id)) out.push(v);
  }
  const owned = new Set(p.cars.map((c) => c.vehicleId));
  return out.sort((a, b) => (owned.has(a.id) ? 1 : 0) - (owned.has(b.id) ? 1 : 0) || a.price - b.price);
}

export function nextStoryEvent(p) {
  for (const e of EVENTS) {
    if (!e.storyBeat || p.events[e.id]?.completed) continue;
    if (eventUnlocked(p, e)) return e;
  }
  return null;
}

export { UPGRADES, GARAGES, TYRES, PAINTS, COSMETIC_GROUPS, lerp };
