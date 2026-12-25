// Colour.
//
// One palette for the whole game so the interface, the city and the cars read
// as a single object. Ramps are generated from a base colour rather than
// hand-picked, which is what keeps thirty car paints consistent with each
// other without authoring ninety swatches.

import { clamp } from './util.js';

export const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
export const css = (c, a = 1) => (a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`);

export const mix = (a, b, t) => {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
};

/** Negative darkens, positive lightens, preserving hue. */
export const shade = (c, k) => (k >= 0
  ? mix(c, [255, 255, 255], k)
  : [Math.round(c[0] * (1 + k)), Math.round(c[1] * (1 + k)), Math.round(c[2] * (1 + k))]);

export const luma = (c) => (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255;

export function saturate(c, k) {
  const l = luma(c) * 255;
  return [
    clamp(Math.round(l + (c[0] - l) * (1 + k)), 0, 255),
    clamp(Math.round(l + (c[1] - l) * (1 + k)), 0, 255),
    clamp(Math.round(l + (c[2] - l) * (1 + k)), 0, 255),
  ];
}

export function hsl(h, s, l) {
  const hh = ((h % 1) + 1) % 1;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh * 6) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  const seg = Math.floor(hh * 6);
  if (seg === 0) { r = c; g = x; } else if (seg === 1) { r = x; g = c; }
  else if (seg === 2) { g = c; b = x; } else if (seg === 3) { g = x; b = c; }
  else if (seg === 4) { r = x; b = c; } else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/**
 * Five-step ramp from one base colour: deep shadow, shadow, base, light,
 * highlight. Shadows are pushed toward blue and highlights toward warm, which
 * is the trick that makes flat pixel shading look lit rather than greyed.
 */
export function ramp5(base) {
  return [
    mix(shade(base, -0.62), [18, 24, 44], 0.3),
    shade(base, -0.34),
    base,
    mix(shade(base, 0.26), [255, 238, 210], 0.18),
    mix(shade(base, 0.52), [255, 246, 226], 0.3),
  ];
}

export const UI = {
  ink: rgb(0x05070c),
  panel: rgb(0x0d1220),
  panelAlt: rgb(0x131a2b),
  panelHi: rgb(0x1b2438),
  line: rgb(0x2b3a55),
  lineHi: rgb(0x3f5378),
  text: rgb(0xe8eef7),
  textDim: rgb(0x8fa0bd),
  textFaint: rgb(0x5b6b87),
  amber: rgb(0xffb347),
  amberDim: rgb(0xb87a29),
  amberDark: rgb(0x6d4413),
  cyan: rgb(0x5fd0e0),
  green: rgb(0x6fdc7f),
  greenDim: rgb(0x3d8a4c),
  red: rgb(0xff6b6b),
  redDim: rgb(0x9e3535),
  orange: rgb(0xffa040),
  yellow: rgb(0xffe066),
  violet: rgb(0xb58cf0),
  bronze: rgb(0xc8804a),
  silver: rgb(0xc9d4e2),
  gold: rgb(0xffcf40),
  platinum: rgb(0x9ff0ff),
};

export const WORLD = {
  asphalt: rgb(0x3a4050),
  asphaltDark: rgb(0x2c313e),
  asphaltWorn: rgb(0x474d5e),
  concrete: rgb(0x767f8e),
  concreteDark: rgb(0x545c69),
  cobble: rgb(0x6a6054),
  kerb: rgb(0xb9c1cd),
  kerbRed: rgb(0xc0503f),
  lineWhite: rgb(0xdfe6f0),
  lineYellow: rgb(0xe0b74a),
  dirt: rgb(0x8a6a44),
  dirtDark: rgb(0x6b5133),
  gravel: rgb(0x9a9384),
  grass: rgb(0x4a7a42),
  grassDark: rgb(0x365c31),
  grassDry: rgb(0x7d8a45),
  foliage: rgb(0x2f5c36),
  foliageDark: rgb(0x1f4026),
  foliageLight: rgb(0x468a48),
  water: rgb(0x2a4c6e),
  waterLight: rgb(0x3f6f96),
  rock: rgb(0x6b6459),
  rockDark: rgb(0x4c473e),
  sand: rgb(0xc9b183),
  brick: rgb(0x8c4b3c),
  brickDark: rgb(0x6a382c),
  glassDay: rgb(0x6f93b8),
  glassNight: rgb(0x1a2740),
  windowLit: rgb(0xffd88a),
  windowLitCool: rgb(0xa8d4ff),
  steel: rgb(0x6e7480),
  steelDark: rgb(0x4b5058),
  rust: rgb(0x8a5330),
  neonPink: rgb(0xff5fa2),
  neonCyan: rgb(0x54e6f0),
  neonLime: rgb(0xa8f05a),
  neonViolet: rgb(0xa46bf5),
  hazard: rgb(0xe8a33d),
  barrier: rgb(0xd8d8d0),
  barrierRed: rgb(0xc44a3a),
};

export const MEDAL_COLOUR = {
  none: rgb(0x4a5568),
  bronze: UI.bronze,
  silver: UI.silver,
  gold: UI.gold,
  platinum: UI.platinum,
};

/**
 * Car paints. Each is a base colour plus a finish, which decides how the ramp
 * behaves: metallic gets a brighter highlight, matte loses it entirely, and
 * pearl shifts hue between the shadow and the light.
 */
export const PAINTS = [
  { id: 'primer', name: 'Primer Grey', base: rgb(0x6e7078), finish: 'matte', price: 0 },
  { id: 'harbor_white', name: 'Harbor White', base: rgb(0xd8dde4), finish: 'solid', price: 240 },
  { id: 'ash', name: 'Ash', base: rgb(0x9aa0aa), finish: 'metallic', price: 320 },
  { id: 'graphite', name: 'Graphite', base: rgb(0x3d424c), finish: 'metallic', price: 380 },
  { id: 'midnight', name: 'Midnight', base: rgb(0x1e2740), finish: 'metallic', price: 420 },
  { id: 'signal_red', name: 'Signal Red', base: rgb(0xc2342c), finish: 'solid', price: 460 },
  { id: 'ember', name: 'Ember', base: rgb(0x9c2f22), finish: 'metallic', price: 520 },
  { id: 'sunset', name: 'Sunset Orange', base: rgb(0xe07a2a), finish: 'solid', price: 540 },
  { id: 'mustard', name: 'Mustard', base: rgb(0xd0a233), finish: 'solid', price: 500 },
  { id: 'moss', name: 'Moss', base: rgb(0x4e6b3c), finish: 'solid', price: 460 },
  { id: 'teal', name: 'Harbor Teal', base: rgb(0x2b7a7f), finish: 'metallic', price: 580 },
  { id: 'cobalt', name: 'Cobalt', base: rgb(0x2b4c96), finish: 'metallic', price: 600 },
  { id: 'lilac', name: 'Lilac', base: rgb(0x8d7bc0), finish: 'pearl', price: 760 },
  { id: 'rose', name: 'Dust Rose', base: rgb(0xc08a94), finish: 'pearl', price: 760 },
  { id: 'cream', name: 'Cream', base: rgb(0xe4d7b4), finish: 'solid', price: 420 },
  { id: 'bronze_paint', name: 'Bronze', base: rgb(0x8a6534), finish: 'metallic', price: 700 },
  { id: 'jade', name: 'Jade', base: rgb(0x2f8a5c), finish: 'pearl', price: 820, unlock: { kind: 'category', value: 3 } },
  { id: 'oxblood', name: 'Oxblood', base: rgb(0x5e1f22), finish: 'metallic', price: 880, unlock: { kind: 'category', value: 3 } },
  { id: 'neon_lime', name: 'Neon Lime', base: rgb(0xa8d83a), finish: 'solid', price: 980, unlock: { kind: 'region', value: 'nightDistrict' } },
  { id: 'neon_pink', name: 'Neon Pink', base: rgb(0xe8459a), finish: 'solid', price: 980, unlock: { kind: 'region', value: 'nightDistrict' } },
  { id: 'chrome', name: 'Polished Chrome', base: rgb(0xc4ccd6), finish: 'chrome', price: 2400, unlock: { kind: 'category', value: 5 } },
  { id: 'void', name: 'Void Black', base: rgb(0x14161c), finish: 'pearl', price: 2200, unlock: { kind: 'category', value: 5 } },
];

const PAINT_BY_ID = new Map(PAINTS.map((p) => [p.id, p]));
export const paintById = (id) => PAINT_BY_ID.get(id) ?? PAINTS[0];

/** The ramp a paint actually paints with, given its finish. */
export function paintRamp(id) {
  const p = paintById(id);
  const r = ramp5(p.base);
  switch (p.finish) {
    case 'matte':
      // No specular: compress the top of the ramp toward the base.
      return [r[0], r[1], r[2], mix(r[2], r[3], 0.45), mix(r[2], r[3], 0.7)];
    case 'metallic':
      return [r[0], r[1], r[2], shade(r[3], 0.1), shade(r[4], 0.22)];
    case 'pearl':
      // Hue shifts cool in shadow and warm in light.
      return [mix(r[0], rgb(0x2a2f6a), 0.3), mix(r[1], rgb(0x3a4480), 0.18), r[2],
        mix(r[3], rgb(0xffd9a8), 0.24), mix(r[4], rgb(0xfff0d0), 0.4)];
    case 'chrome':
      return [rgb(0x20242c), rgb(0x4a525e), rgb(0x9aa4b2), rgb(0xd8e0ea), rgb(0xffffff)];
    default:
      return r;
  }
}
