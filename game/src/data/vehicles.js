// The cars.
//
// Every number here is a real physical quantity the simulation reads: mass in
// kg, power in kW, torque in Nm, grip coefficients per axle, gear ratios, and
// the road speed at which an automatic box changes up out of each gear. None
// of it is a hidden "performance score" — the index shown in the garage is
// derived from these, not the other way round.
//
// The cars are invented. Where a silhouette is recognisable it is a type — a
// hot hatch, a wedge-nosed supercar — not a copy of a particular model.

import { clamp } from '../util.js';

export const CLASS_ORDER = ['starter', 'street', 'sport', 'super', 'elite'];
export const DRIVETRAIN_LABEL = { fwd: 'FWD', rwd: 'RWD', awd: 'AWD' };

/**
 * Builds the physics block. Shift speeds are derived from the redline, the
 * ratios and the wheel radius, so a car can never be asked to change up at a
 * speed that gear cannot reach.
 */
function physics(o) {
  const p = {
    mass: o.mass,
    powerKw: o.kw,
    torqueNm: o.nm,
    drivetrain: o.dt,
    gripFront: o.gf,
    gripRear: o.gr,
    dragArea: o.drag,
    downforce: o.df ?? 0,
    rearBias: o.bias ?? 0.5,
    wheelbase: o.wb ?? 2.6,
    trackWidth: o.tw ?? 1.6,
    cgHeight: o.cg ?? 0.52,
    springRate: o.spring ?? 32000,
    damping: o.damp ?? 0.42,
    maxSteer: o.steer ?? 0.52,
    steerSpeed: o.steerSpeed ?? 4.2,
    brakeForce: o.brake,
    brakeBias: o.brakeBias ?? 0.62,
    idleRpm: o.idle ?? 850,
    redlineRpm: o.redline,
    torquePeakRpm: o.tq ?? o.redline * 0.55,
    powerPeakRpm: o.pk ?? o.redline * 0.86,
    turbo: o.turbo ?? 0,
    turboLag: o.lag ?? 0.6,
    finalDrive: o.final ?? 3.9,
    gearRatios: o.gears,
    shiftTime: o.shiftTime ?? 0.22,
    wheelRadius: o.wheelR ?? 0.32,
    fuelCapacity: o.fuel,
    fuelBurn: o.burn,
    brakeWearRate: o.brakeWear,
    tyreWearScale: o.tyreWear ?? 1,
    nitroCapacity: o.nitro ?? 0,
    nitroBoost: o.nitroBoost ?? 0,
  };
  p.shiftUpSpeeds = deriveShiftSpeeds(p);
  return p;
}

function deriveShiftSpeeds(p) {
  const shiftRpm = p.redlineRpm * 0.95;
  const out = [];
  for (let i = 0; i < p.gearRatios.length; i++) {
    const ratio = p.gearRatios[i] * p.finalDrive;
    const wheelRadS = (shiftRpm * Math.PI * 2) / 60 / ratio;
    out.push(wheelRadS * p.wheelRadius * 3.6);
  }
  return out;
}

/** Steady-state top speed, solved against drag rather than guessed. */
export function estimateTopSpeed(p) {
  let lo = 5, hi = 160;
  for (let i = 0; i < 40; i++) {
    const v = (lo + hi) / 2;
    const drive = (p.powerKw * 1000 * 0.86) / Math.max(1, v);
    const drag = 0.5 * 1.225 * p.dragArea * v * v;
    const roll = p.mass * 9.81 * 0.014;
    if (drive > drag + roll) lo = v; else hi = v;
  }
  return lo;
}

/** 0-100 km/h, integrated rather than approximated. */
export function estimateZeroTo100(p) {
  const target = 100 / 3.6;
  const dt = 0.02;
  let v = 0, time = 0;
  const driven = p.drivetrain === 'awd' ? 1 : p.drivetrain === 'rwd' ? p.rearBias : 1 - p.rearBias;
  const grip = (p.gripFront + p.gripRear) / 2;
  while (v < target && time < 30) {
    const power = p.powerKw * 1000 * 0.88;
    const gearForce = (p.torqueNm * p.finalDrive * p.gearRatios[0] * 0.9) / p.wheelRadius;
    const force = Math.min(power / Math.max(2.2, v), gearForce);
    const tractionLimit = p.mass * 9.81 * grip * driven * 1.05;
    const net = Math.min(force, tractionLimit) - 0.5 * 1.225 * p.dragArea * v * v - p.mass * 9.81 * 0.014;
    v += (net / p.mass) * dt;
    time += dt;
  }
  return time;
}

/**
 * A single 0-1000 number for sorting and for event entry limits, weighted so
 * power-to-weight dominates but grip and braking genuinely count — which is
 * what stops a straight-line special from qualifying for a technical event.
 */
export function performanceIndex(p) {
  const ptw = (p.powerKw * 1000) / p.mass;
  const grip = (p.gripFront + p.gripRear) / 2;
  const aero = p.downforce * 1000;
  const raw = ptw * 1.75 + grip * 210 + p.brakeForce * 7.4 + aero * 0.9 - 120;
  return clamp(Math.round(raw), 1, 1000);
}

const V = [];
const add = (o) => { V.push(o); return o; };

// --------------------------------------------------------------- STARTER (0)
add({
  id: 'sable_rs', make: 'Vendel', model: 'Sable RS', year: 1989, silhouette: 'coupe',
  class: 'starter', rarity: 'common', price: 0, resale: 0.42, sound: 'oldFour', heirloom: true,
  stock: { paint: 'ember', wheel: 'fivespoke', tint: 0.25 },
  availability: { kind: 'story' },
  tags: ['classic', 'light'],
  blurb: {
    en: 'A late-eighties coupe your uncle kept running long past the point of sense. Thin steel, no assistance, and a willing little engine.',
    pt: 'Um cupê do fim dos anos oitenta que seu tio manteve vivo muito além do razoável. Chapa fina, nenhuma assistência e um motorzinho voluntarioso.',
  },
  note: { en: 'Light and honest. It will tell you everything you do wrong.', pt: 'Leve e honesto. Vai te contar cada erro que você cometer.' },
  physics: physics({
    mass: 980, kw: 61, nm: 118, dt: 'rwd', gf: 1.02, gr: 1.0, drag: 0.74, bias: 0.49,
    brake: 9.4, redline: 6400, final: 4.66, gears: [3.3, 2.0, 1.38, 1.0, 0.82],
    fuel: 52, burn: 0.0042, brakeWear: 0.52, wheelR: 0.3, steer: 0.56,
  }),
});
add({
  id: 'pelt_90', make: 'Corran', model: 'Pelt 90', year: 1994, silhouette: 'hatch',
  class: 'starter', rarity: 'common', price: 7600, resale: 0.5, sound: 'oldFour',
  stock: { paint: 'harbor_white', wheel: 'hubcap', tint: 0.2 },
  availability: { kind: 'dealer', fromCategory: 0 },
  tags: ['hatch', 'light', 'fwd'],
  blurb: {
    en: 'The cheapest way into Vale Harbor racing. Front-drive, under a tonne, and absolutely everywhere in this city.',
    pt: 'O jeito mais barato de entrar nas corridas de Vale Harbor. Tração dianteira, menos de uma tonelada, e espalhado por toda a cidade.',
  },
  note: { en: 'Understeers if you ask too much. Rewards a tidy line.', pt: 'Sai de frente se você exagerar. Premia a linha limpa.' },
  physics: physics({
    mass: 910, kw: 52, nm: 102, dt: 'fwd', gf: 1.04, gr: 0.96, drag: 0.70, bias: 0.4,
    brake: 9.0, redline: 6600, final: 5.07, gears: [3.45, 1.95, 1.3, 0.97, 0.78],
    fuel: 45, burn: 0.0038, brakeWear: 0.48, wheelR: 0.29, steer: 0.58,
  }),
});
add({
  id: 'kerrow_van', make: 'Harkin', model: 'Kerrow Panel', year: 1991, silhouette: 'van',
  class: 'starter', rarity: 'common', price: 9200, resale: 0.46, sound: 'diesel',
  stock: { paint: 'ash', wheel: 'steel', tint: 0.3 },
  availability: { kind: 'dealer', fromCategory: 0 },
  tags: ['heavy', 'fwd', 'oddball'],
  blurb: {
    en: 'A works van someone lowered and lightened for a bet. It should not be quick and it is not, but it will not stop either.',
    pt: 'Uma van de serviço que alguém rebaixou e aliviou numa aposta. Não deveria ser rápida e não é, mas também não para.',
  },
  note: { en: 'Heavy, tall and strangely stable. Brakes early.', pt: 'Pesada, alta e estranhamente estável. Freia cedo.' },
  physics: physics({
    mass: 1340, kw: 54, nm: 168, dt: 'fwd', gf: 0.98, gr: 0.9, drag: 0.96, bias: 0.42,
    brake: 8.6, redline: 4800, final: 4.41, gears: [3.9, 2.2, 1.4, 1.0, 0.8],
    fuel: 60, burn: 0.0045, brakeWear: 0.74, wheelR: 0.32, cg: 0.66, steer: 0.5,
  }),
});

// ---------------------------------------------------------------- STREET (1)
add({
  id: 'kaze', make: 'Ishino', model: 'Kaze GT', year: 1998, silhouette: 'coupe',
  class: 'street', rarity: 'common', price: 21000, resale: 0.55, sound: 'four',
  stock: { paint: 'cobalt', wheel: 'mesh', spoiler: 'lip', tint: 0.35 },
  availability: { kind: 'dealer', fromCategory: 1 },
  tags: ['balanced', 'rwd', 'tuner'],
  blurb: {
    en: 'The tuner default: rear drive, a strong block and a chassis that takes twice the power it left the factory with.',
    pt: 'O padrão dos preparadores: tração traseira, bloco forte e chassi que aguenta o dobro da potência de fábrica.',
  },
  note: { en: 'Neutral and tunable. Learns whatever you teach it.', pt: 'Neutro e ajustável. Aprende o que você ensinar.' },
  physics: physics({
    mass: 1120, kw: 106, nm: 182, dt: 'rwd', gf: 1.1, gr: 1.12, drag: 0.70, bias: 0.52,
    brake: 11.2, redline: 7600, final: 5.30, gears: [3.2, 2.08, 1.48, 1.14, 0.9, 0.74],
    fuel: 60, burn: 0.0062, brakeWear: 0.46, turbo: 0.22, lag: 0.5, nitro: 4, nitroBoost: 0.3,
  }),
});
add({
  id: 'brack_gt', make: 'Vendel', model: 'Brack GT', year: 2001, silhouette: 'sedan',
  class: 'street', rarity: 'common', price: 26500, resale: 0.54, sound: 'six',
  stock: { paint: 'graphite', wheel: 'fivespoke', tint: 0.4 },
  availability: { kind: 'dealer', fromCategory: 1 },
  tags: ['balanced', 'rwd', 'comfort'],
  blurb: {
    en: 'A big saloon with a smooth six. Heavier than it looks and far faster than it looks, which is the point.',
    pt: 'Um sedã grande com um seis cilindros macio. Mais pesado do que parece e bem mais rápido do que parece — essa é a graça.',
  },
  note: { en: 'Long wheelbase, lazy rotation, superb on the ring.', pt: 'Entre-eixos longo, giro preguiçoso, ótimo no anel.' },
  physics: physics({
    mass: 1380, kw: 124, nm: 238, dt: 'rwd', gf: 1.08, gr: 1.1, drag: 0.74, bias: 0.53, wb: 2.85,
    brake: 11.0, redline: 6800, final: 4.86, gears: [3.4, 2.1, 1.44, 1.08, 0.86, 0.7],
    fuel: 70, burn: 0.0074, brakeWear: 0.58, nitro: 4, nitroBoost: 0.28,
  }),
});
add({
  id: 'spool_r', make: 'Corran', model: 'Spool R', year: 2003, silhouette: 'hatch',
  class: 'street', rarity: 'uncommon', price: 31000, resale: 0.57, sound: 'fourTurbo',
  stock: { paint: 'signal_red', wheel: 'spoke10', spoiler: 'ducktail', decal: 'stripes', tint: 0.3 },
  availability: { kind: 'dealer', fromCategory: 1 },
  tags: ['hatch', 'turbo', 'fwd'],
  blurb: {
    en: 'A hot hatch with far more boost than traction. Wonderful once it is hooked up and comic until then.',
    pt: 'Um hatch esportivo com muito mais turbo do que tração. Ótimo quando agarra, e cômico até lá.',
  },
  note: { en: 'Torque steer is a feature. Be smooth on the exit.', pt: 'O torque no volante faz parte. Seja suave na saída.' },
  physics: physics({
    mass: 1180, kw: 122, nm: 236, dt: 'fwd', gf: 1.14, gr: 0.98, drag: 0.72, bias: 0.38,
    brake: 11.6, redline: 6800, final: 4.68, gears: [3.5, 2.1, 1.46, 1.1, 0.88, 0.72],
    fuel: 58, burn: 0.0078, brakeWear: 0.56, turbo: 0.55, lag: 0.72, nitro: 5, nitroBoost: 0.32,
  }),
});
add({
  id: 'marrow_4', make: 'Thackery', model: 'Marrow 4x', year: 2004, silhouette: 'offroad',
  class: 'street', rarity: 'uncommon', price: 34000, resale: 0.56, sound: 'fourTurbo',
  stock: { paint: 'moss', wheel: 'steel', bumper: 'rally', lights: 'amberfog', tint: 0.3 },
  availability: { kind: 'dealer', fromCategory: 1 },
  tags: ['awd', 'rally', 'loose'],
  blurb: {
    en: 'A rally homologation that spent its life on gravel. All-wheel drive, long travel, and utterly unbothered by a broken surface.',
    pt: 'Uma homologação de rali que viveu no cascalho. Tração integral, curso longo, e totalmente indiferente a piso ruim.',
  },
  note: { en: 'Slower on asphalt, untouchable on dirt.', pt: 'Mais lento no asfalto, imbatível na terra.' },
  physics: physics({
    mass: 1320, kw: 119, nm: 248, dt: 'awd', gf: 1.06, gr: 1.06, drag: 0.88, bias: 0.5, cg: 0.6,
    brake: 10.8, redline: 6600, final: 4.91, gears: [3.6, 2.2, 1.5, 1.12, 0.88, 0.72],
    fuel: 64, burn: 0.0079, brakeWear: 0.62, turbo: 0.5, lag: 0.68, spring: 24000, damp: 0.5,
    nitro: 5, nitroBoost: 0.3,
  }),
});

// ----------------------------------------------------------------- SPORT (2)
add({
  id: 'tsurugi', make: 'Ishino', model: 'Tsurugi', year: 2008, silhouette: 'sports',
  class: 'sport', rarity: 'uncommon', price: 68000, resale: 0.6, sound: 'sixTurbo',
  stock: { paint: 'harbor_white', wheel: 'split', spoiler: 'wing', tint: 0.4 },
  availability: { kind: 'dealer', fromCategory: 2 },
  tags: ['balanced', 'awd', 'turbo'],
  blurb: {
    en: 'Twin-turbo, all-wheel drive, and a differential that thinks faster than most drivers. The benchmark of its decade.',
    pt: 'Biturbo, tração integral, e um diferencial que pensa mais rápido que a maioria dos pilotos. A referência da sua década.',
  },
  note: { en: 'Point it and it goes. Hard to unsettle.', pt: 'Aponte e ele vai. Difícil de desestabilizar.' },
  physics: physics({
    mass: 1480, kw: 166, nm: 310, dt: 'awd', gf: 1.22, gr: 1.24, drag: 0.72, df: 0.00012, bias: 0.52,
    brake: 13.4, redline: 7200, final: 4.13, gears: [3.3, 2.1, 1.52, 1.18, 0.95, 0.78],
    fuel: 68, burn: 0.0108, brakeWear: 0.48, turbo: 0.62, lag: 0.55, nitro: 6, nitroBoost: 0.34,
  }),
});
add({
  id: 'quay_rs', make: 'Vendel', model: 'Quay RS', year: 2011, silhouette: 'muscle',
  class: 'sport', rarity: 'uncommon', price: 74000, resale: 0.58, sound: 'v8',
  stock: { paint: 'sunset', wheel: 'deepdish', exhaust: 'dual', decal: 'racing', tint: 0.35 },
  availability: { kind: 'dealer', fromCategory: 2 },
  tags: ['muscle', 'rwd', 'power'],
  blurb: {
    en: 'A big naturally aspirated eight in a short body. No cleverness, no turbo lag, and a noise that empties pavements.',
    pt: 'Um oito aspirado grande num corpo curto. Nada de esperteza, nada de atraso de turbo, e um barulho que esvazia calçadas.',
  },
  note: { en: 'All the power, none of the patience. Mind the exits.', pt: 'Toda a potência, nenhuma paciência. Cuidado nas saídas.' },
  physics: physics({
    mass: 1560, kw: 188, nm: 372, dt: 'rwd', gf: 1.14, gr: 1.2, drag: 0.78, bias: 0.56,
    brake: 12.6, redline: 6600, final: 4.04, gears: [3.1, 1.95, 1.4, 1.08, 0.88, 0.72],
    fuel: 76, burn: 0.0132, brakeWear: 0.66, nitro: 6, nitroBoost: 0.36,
  }),
});
add({
  id: 'halide', make: 'Nerez', model: 'Halide Turbo', year: 2013, silhouette: 'targa',
  class: 'sport', rarity: 'rare', price: 92000, resale: 0.62, sound: 'flatSix',
  stock: { paint: 'cream', wheel: 'turbofan', spoiler: 'ducktail', tint: 0.3 },
  availability: { kind: 'dealer', fromCategory: 2 },
  tags: ['balanced', 'rwd', 'rearEngine'],
  blurb: {
    en: 'Engine behind the axle, which should be a terrible idea and instead gives it traction nothing else in the class has.',
    pt: 'Motor atrás do eixo, o que deveria ser péssima ideia e em vez disso dá uma tração que nada na categoria tem.',
  },
  note: { en: 'Enormous rear grip. Lift mid-corner at your peril.', pt: 'Aderência traseira enorme. Tirar o pé no meio da curva é por sua conta.' },
  physics: physics({
    mass: 1420, kw: 175, nm: 318, dt: 'rwd', gf: 1.06, gr: 1.36, drag: 0.70, df: 0.00014, bias: 0.62,
    brake: 13.8, redline: 7400, final: 4.13, gears: [3.4, 2.15, 1.55, 1.2, 0.96, 0.78],
    fuel: 66, burn: 0.0118, brakeWear: 0.44, turbo: 0.5, lag: 0.5, nitro: 6, nitroBoost: 0.34,
  }),
});

// ----------------------------------------------------------------- SUPER (3)
add({
  id: 'furia', make: 'Marretti', model: 'Furia', year: 2016, silhouette: 'supercar',
  class: 'super', rarity: 'rare', price: 198000, resale: 0.64, sound: 'v10',
  stock: { paint: 'signal_red', wheel: 'blade', spoiler: 'gt', tint: 0.45 },
  availability: { kind: 'dealer', fromCategory: 3 },
  tags: ['supercar', 'rwd', 'aero'],
  blurb: {
    en: 'Mid-engined, naturally aspirated, and geared so the top of third arrives faster than most cars see all day.',
    pt: 'Motor central, aspirado, e relações tais que o fim da terceira chega mais rápido do que a maioria dos carros vê o dia todo.',
  },
  note: { en: 'Savage above six thousand. Needs commitment to work.', pt: 'Brutal acima de seis mil. Exige coragem para funcionar.' },
  physics: physics({
    mass: 1430, kw: 236, nm: 336, dt: 'rwd', gf: 1.3, gr: 1.4, drag: 0.86, df: 0.00032, bias: 0.58,
    brake: 15.6, redline: 8600, final: 4.50, gears: [3.1, 2.05, 1.5, 1.18, 0.96, 0.8],
    fuel: 82, burn: 0.0165, brakeWear: 0.4, nitro: 7, nitroBoost: 0.38, cg: 0.44,
  }),
});
add({
  id: 'mole_gt', make: 'Nerez', model: 'Mole GT3', year: 2018, silhouette: 'sports',
  class: 'super', rarity: 'rare', price: 214000, resale: 0.66, sound: 'flatSix',
  stock: { paint: 'midnight', wheel: 'race', spoiler: 'gt', decal: 'racing', tint: 0.5 },
  availability: { kind: 'dealer', fromCategory: 3 },
  tags: ['supercar', 'awd', 'aero', 'track'],
  blurb: {
    en: 'A homologated racer with number lights still in the doors. Brutally effective and almost impossible to upset.',
    pt: 'Um carro de corrida homologado com as luzes de número ainda nas portas. Brutalmente eficaz e quase impossível de desestabilizar.',
  },
  note: { en: 'Braking is its superpower. Trust it far later than feels sane.', pt: 'O freio é o superpoder dele. Confie bem mais tarde do que parece sensato.' },
  physics: physics({
    mass: 1390, kw: 240, nm: 342, dt: 'awd', gf: 1.36, gr: 1.4, drag: 0.92, df: 0.00042, bias: 0.55,
    brake: 16.8, redline: 8200, final: 4.25, gears: [3.2, 2.1, 1.56, 1.22, 0.98, 0.82],
    fuel: 84, burn: 0.0158, brakeWear: 0.36, nitro: 7, nitroBoost: 0.36, cg: 0.42,
  }),
});

// ----------------------------------------------------------------- ELITE (4)
add({
  id: 'crown_v', make: 'Marretti', model: 'Crown V', year: 2022, silhouette: 'hyper',
  class: 'elite', rarity: 'exotic', price: 520000, resale: 0.7, sound: 'v12',
  stock: { paint: 'void', wheel: 'race', spoiler: 'active', tint: 0.55 },
  availability: { kind: 'dealer', fromCategory: 4 },
  tags: ['hypercar', 'awd', 'aero'],
  blurb: {
    en: 'Hybrid-assisted twelve, active aero and four driven wheels. The fastest thing that will ever be legal on Vale Harbor streets.',
    pt: 'Doze cilindros com apoio híbrido, aerodinâmica ativa e quatro rodas motrizes. A coisa mais rápida que será legal nas ruas de Vale Harbor.',
  },
  note: { en: 'Effortless. The limit is your nerve, not the car.', pt: 'Sem esforço. O limite é sua coragem, não o carro.' },
  physics: physics({
    mass: 1510, kw: 278, nm: 410, dt: 'awd', gf: 1.42, gr: 1.46, drag: 0.96, df: 0.00052, bias: 0.52,
    brake: 17.4, redline: 9000, final: 4.40, gears: [3.0, 2.0, 1.5, 1.2, 1.0, 0.84],
    fuel: 90, burn: 0.0205, brakeWear: 0.34, nitro: 8, nitroBoost: 0.4, cg: 0.4,
  }),
});
add({
  id: 'proto_h', make: 'Harkin', model: 'Proto H', year: 2024, silhouette: 'proto',
  class: 'elite', rarity: 'legendary', price: 0, resale: 0.6, sound: 'turbine',
  stock: { paint: 'chrome', wheel: 'race', spoiler: 'active', decal: 'racing', tint: 0.6 },
  availability: { kind: 'reward', eventId: 'ev_crown_final' },
  tags: ['prototype', 'awd', 'aero', 'track'],
  blurb: {
    en: 'The Harbor Works prototype your uncle never finished. Somebody did. Nothing in the city will stay with it.',
    pt: 'O protótipo da Harbor Works que seu tio nunca terminou. Alguém terminou. Nada na cidade vai acompanhá-lo.',
  },
  note: { en: 'A racing car with number plates. Treat it accordingly.', pt: 'Um carro de corrida emplacado. Trate-o como tal.' },
  physics: physics({
    mass: 1120, kw: 293, nm: 398, dt: 'awd', gf: 1.5, gr: 1.54, drag: 1.02, df: 0.00068, bias: 0.5,
    brake: 19.2, redline: 9600, final: 4.56, gears: [3.0, 2.05, 1.55, 1.24, 1.02, 0.86],
    fuel: 86, burn: 0.0212, brakeWear: 0.3, nitro: 9, nitroBoost: 0.44, cg: 0.36,
  }),
});

export const VEHICLES = V;
const BY_ID = new Map(V.map((v) => [v.id, v]));
export const vehicleById = (id) => BY_ID.get(id);
export function requireVehicle(id) {
  const v = BY_ID.get(id);
  if (v) return v;
  console.warn(`[data] unknown vehicle "${id}"`);
  return V[0];
}
export const vehicleName = (v) => `${v.make} ${v.model}`;
export function dealerStock(category) {
  return V.filter((v) => v.availability.kind === 'dealer' && category >= v.availability.fromCategory);
}
