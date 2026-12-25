// Building a race field.
//
// Rivals are generated to match the player rather than drawn from a fixed
// list, so an event is competitive whatever the player turns up in. The
// difficulty decides how much the field has spent on its cars and how well
// it drives them — never how fast the cars simply go, because a rival that
// is quicker in a straight line for no reason is the thing that makes an
// AI field feel cheap.

import { Rng, clamp, clamp01, lerp } from '../util.js';
import { applyUpgrades, UPGRADES } from '../data/parts.js';
import { VEHICLES, performanceIndex, requireVehicle } from '../data/vehicles.js';
import { PAINTS } from '../palette.js';
import { cleanBlemish, defaultAppearance } from '../art/cars.js';
import { Car, freshCondition, freshDamage } from '../sim/vehicle.js';
import { AiDriver, DIFFICULTY, STYLES, personality } from '../sim/race.js';

const FIRST = ['Nadia', 'Bruno', 'Ilma', 'Dex', 'Petra', 'Saoirse', 'Emeric', 'Yara', 'Osric',
  'Trine', 'Verity', 'Hark', 'Mabel', 'Signe', 'Tarl', 'Odile', 'Vasil', 'Ines', 'Bram', 'Nolan'];
const LAST = ['Vasco', 'Kesk', 'Vetch', 'Corvale', 'Solheim', 'Renn', 'Halloway', 'Nesbit',
  'Grange', 'Brannoch', 'Thackery', 'Orbeck', 'Corbin', 'Marrow', 'Quist', 'Sallow', 'Trent', 'Vance'];

/** Named rivals who turn up again and again, with a style of their own. */
export const RIVALS = [
  { id: 'rv_nadia', name: 'Nadia Vasco', style: 'aggressive', accent: [0xff, 0x5f, 0xa2], car: { 1: 'spool_r', 2: 'tsurugi', 3: 'furia', 4: 'crown_v' } },
  { id: 'rv_dex', name: 'Dex Corvale', style: 'erratic', accent: [0xa8, 0xf0, 0x5a], car: { 1: 'kaze', 2: 'quay_rs', 3: 'furia', 4: 'crown_v' } },
  { id: 'rv_petra', name: 'Petra Solheim', style: 'smooth', accent: [0x5f, 0xd0, 0xe0], car: { 1: 'brack_gt', 2: 'halide', 3: 'mole_gt', 4: 'crown_v' } },
  { id: 'rv_saoirse', name: 'Saoirse Renn', style: 'defensive', accent: [0xb5, 0x8c, 0xf0], car: { 1: 'marrow_4', 2: 'tsurugi', 3: 'mole_gt', 4: 'crown_v' } },
  { id: 'rv_emeric', name: 'Emeric Halloway', style: 'balanced', accent: [0xff, 0xb3, 0x47], car: { 1: 'kaze', 2: 'halide', 3: 'furia', 4: 'crown_v' } },
];

function paintFor(rng, accent) {
  // Pick the paint nearest the driver's accent colour, so the car on track
  // matches the name tag beside it.
  let best = PAINTS[0];
  let bestD = Infinity;
  for (const p of PAINTS) {
    if (p.unlock) continue;
    const d = (p.base[0] - accent[0]) ** 2 + (p.base[1] - accent[1]) ** 2 + (p.base[2] - accent[2]) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  void rng;
  return best.id;
}

/** The cheapest spread of upgrades that lands near a target index. */
function upgradesForIndex(def, targetIndex, rng, budget) {
  const levels = {};
  const order = rng.shuffle(UPGRADES.map((u) => u.id));
  let guard = 0;
  while (performanceIndex(applyUpgrades(def.physics, levels)) < targetIndex && guard < 80) {
    guard++;
    let moved = false;
    for (const id of order) {
      const lv = levels[id] ?? 0;
      const cat = UPGRADES.find((u) => u.id === id);
      if (lv >= cat.tiers.length) continue;
      // The difficulty's budget caps how deep the field goes into the catalogue.
      if (lv >= Math.round(cat.tiers.length * clamp01(budget))) continue;
      levels[id] = lv + 1;
      moved = true;
      if (performanceIndex(applyUpgrades(def.physics, levels)) >= targetIndex) break;
    }
    if (!moved) break;
  }
  return levels;
}

/** Chooses a car from the catalogue closest to a target index. */
function pickVehicle(targetIndex, rng, allowed) {
  const pool = VEHICLES.filter((v) => {
    if (v.availability.kind === 'reward') return false;
    if (allowed && !allowed.includes(v.class)) return false;
    return true;
  });
  const scored = pool.map((v) => ({ v, d: Math.abs(performanceIndex(v.physics) - targetIndex * 0.82) }));
  scored.sort((a, b) => a.d - b.d);
  // Pick from the nearest handful so a field is not fourteen identical cars.
  const top = scored.slice(0, Math.min(5, scored.length));
  return top[rng.int(0, top.length - 1)].v;
}

/**
 * Builds the whole field: the player, the event's named rivals and enough
 * generated privateers to fill the grid.
 */
export function buildField(ctx, playerCar, playerName) {
  const rng = new Rng(`${ctx.event.id}:${ctx.seed}`);
  const tune = DIFFICULTY[ctx.difficulty] ?? DIFFICULTY.medium;
  const field = [{ car: playerCar, ai: null, name: playerName, accent: [0xff, 0xb3, 0x47] }];

  const playerIndex = ctx.playerIndex;
  const size = Math.max(1, ctx.event.fieldSize);
  const category = ctx.event.category;

  const named = [];
  if (ctx.event.rival) {
    const r = RIVALS.find((x) => x.name === ctx.event.rival);
    if (r) named.push(r);
  }
  // Fill the rest of the named slots from the roster, deterministically.
  for (const r of rng.shuffle([...RIVALS])) {
    if (named.length >= Math.min(3, size - 1)) break;
    if (!named.includes(r)) named.push(r);
  }

  let id = 2;
  for (let i = 1; i < size; i++) {
    const rival = named[i - 1];
    // Rival pace is a spread around the player, tightened by difficulty: the
    // field is competitive rather than uniformly faster.
    const spread = lerp(0.2, 0.08, clamp01(tune.commitment));
    const bias = lerp(-0.1, 0.04, clamp01(tune.budget - 0.74));
    const target = clamp(playerIndex * (1 + bias + rng.spread(spread)), 60, 1000);

    const def = rival && rival.car[category]
      ? requireVehicle(rival.car[category])
      : pickVehicle(target, rng, ctx.event.requirements?.classes);
    const levels = upgradesForIndex(def, target, rng, tune.budget);
    const physics = applyUpgrades(def.physics, levels);

    const accent = rival ? rival.accent : [rng.int(80, 255), rng.int(80, 255), rng.int(80, 255)];
    const appearance = { ...defaultAppearance(), ...def.stock, paint: paintFor(rng, accent) };
    if (rng.chance(0.4)) appearance.decal = rng.pick(['stripes', 'racing', 'checker', 'none']);
    if (rng.chance(0.5)) appearance.wheel = rng.pick(['fivespoke', 'mesh', 'split', 'deepdish', 'race']);

    const blemish = cleanBlemish();
    blemish.dirt = rng.range(0, 0.35);
    blemish.rust = rng.chance(0.3) ? rng.range(0, 0.25) : 0;

    const condition = freshCondition(physics.fuelCapacity);
    // Rivals arrive with cars in sensible but not perfect order.
    condition.tyres = rng.range(0.82, 1);
    condition.engine = rng.range(0.86, 1);
    condition.body = rng.range(0.88, 1);

    const compound = ctx.wetness > 0.5 ? (category >= 1 ? 'wet' : 'road')
      : ctx.looseShare > 0.3 ? 'gravel'
        : category >= 2 ? (rng.chance(0.5) ? 'soft' : 'hard')
          : category >= 1 ? 'sport' : 'road';

    const name = rival ? rival.name : `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
    const car = new Car(id, def, physics, appearance, blemish, compound, condition, freshDamage(), name);
    car.brakePercent = Math.round(rng.range(78, 100));
    const style = rival ? rival.style : rng.pick(STYLES);
    const ai = new AiDriver(car, personality(style, rng), ctx.difficulty, ctx.track, `${ctx.seed}:${id}`);
    field.push({ car, ai, name, accent, rivalId: rival?.id });
    id++;
  }
  return field;
}
