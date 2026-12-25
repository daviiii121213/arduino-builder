// The city's art: ground tiles, buildings and street furniture.
//
// Buildings are drawn as a roof lifted above its footprint with a south wall
// under it. That fake extrusion is what turns a top-down map into a place:
// the car passes in front of the wall and behind the roof, and the taller the
// building the more of the street it hides.
//
// Everything carries a second, emissive layer for lit windows and neon, which
// the renderer adds on top after dark.

import { PixelBuffer } from '../pixel.js';
import { WORLD, mix, rgb, shade } from '../palette.js';
import { Rng, clamp, clamp01, lerp } from '../util.js';

const TILE = 64;

function sprite(day, emissive, ox, oy) {
  return {
    canvas: day.toCanvas(),
    emissive: emissive && emissive.bounds() ? emissive.toCanvas() : null,
    ox, oy, w: day.w, h: day.h,
  };
}

// ------------------------------------------------------------------ ground

const terrainCache = new Map();

/**
 * Seamless 64x64 ground tiles. Noise is sampled with wrapping coordinates so
 * the tile repeats without a visible grid.
 */
export function terrainTile(kind, variant = 0) {
  const key = `${kind}:${variant}`;
  const hit = terrainCache.get(key);
  if (hit) return hit;
  const buf = new PixelBuffer(TILE, TILE);
  const rng = new Rng(`terrain:${key}`);
  const paint = TERRAIN[kind] ?? TERRAIN.concrete;
  paint(buf, rng);
  const out = buf.toCanvas();
  terrainCache.set(key, out);
  return out;
}

export function clearEnvCache() {
  terrainCache.clear();
  buildingCache.clear();
  propCache.clear();
}

/** Scatters speckles of a colour over a tile, which is most of the texture. */
function speckle(buf, rng, colour, amount, alpha = 1) {
  const n = Math.round(TILE * TILE * amount);
  for (let i = 0; i < n; i++) {
    buf.blend(rng.int(0, TILE - 1), rng.int(0, TILE - 1), colour, alpha * rng.range(0.4, 1));
  }
}

const TERRAIN = {
  asphalt: (buf, rng) => {
    buf.fill(WORLD.asphalt);
    speckle(buf, rng, shade(WORLD.asphalt, -0.22), 0.16, 0.7);
    speckle(buf, rng, shade(WORLD.asphalt, 0.16), 0.08, 0.5);
  },
  asphaltWorn: (buf, rng) => {
    buf.fill(WORLD.asphaltWorn);
    speckle(buf, rng, shade(WORLD.asphaltWorn, -0.3), 0.2, 0.8);
    speckle(buf, rng, WORLD.dirt, 0.04, 0.4);
    // Cracks: short random walks, which read as repair scars.
    for (let c = 0; c < 5; c++) {
      let x = rng.int(0, TILE - 1), y = rng.int(0, TILE - 1);
      for (let i = 0; i < rng.int(8, 22); i++) {
        buf.blend(x, y, shade(WORLD.asphaltWorn, -0.5), 0.7);
        x = (x + rng.int(-1, 1) + TILE) % TILE;
        y = (y + rng.int(0, 1)) % TILE;
      }
    }
  },
  concrete: (buf, rng) => {
    buf.fill(WORLD.concrete);
    speckle(buf, rng, shade(WORLD.concrete, -0.18), 0.14, 0.6);
    // Expansion joints on a 32 px grid.
    buf.hline(0, TILE - 1, 0, shade(WORLD.concrete, -0.35));
    buf.vline(0, 0, TILE - 1, shade(WORLD.concrete, -0.35));
    buf.hline(0, TILE - 1, 32, shade(WORLD.concrete, -0.28), 0.7);
    buf.vline(32, 0, TILE - 1, shade(WORLD.concrete, -0.28), 0.7);
  },
  cobble: (buf, rng) => {
    buf.fill(shade(WORLD.cobble, -0.3));
    for (let y = 0; y < TILE; y += 5) {
      const stagger = (y / 5) % 2 === 0 ? 0 : 3;
      for (let x = -3; x < TILE; x += 6) {
        const c = mix(WORLD.cobble, shade(WORLD.cobble, rng.range(-0.3, 0.25)), 1);
        buf.roundRect(x + stagger, y, 5, 4, 1, c);
      }
    }
  },
  dirt: (buf, rng) => {
    buf.fill(WORLD.dirt);
    speckle(buf, rng, WORLD.dirtDark, 0.22, 0.8);
    speckle(buf, rng, shade(WORLD.dirt, 0.2), 0.08, 0.5);
    // Ruts running along the tile.
    for (const y of [18, 44]) {
      for (let x = 0; x < TILE; x++) {
        buf.blend(x, y + rng.int(-1, 1), WORLD.dirtDark, 0.5);
      }
    }
  },
  gravel: (buf, rng) => {
    buf.fill(shade(WORLD.gravel, -0.25));
    for (let i = 0; i < 520; i++) {
      const x = rng.int(0, TILE - 1), y = rng.int(0, TILE - 1);
      const c = shade(WORLD.gravel, rng.range(-0.2, 0.3));
      buf.set(x, y, c);
      if (rng.chance(0.4)) buf.set((x + 1) % TILE, y, shade(c, -0.2));
    }
  },
  grass: (buf, rng) => {
    buf.fill(WORLD.grass);
    speckle(buf, rng, WORLD.grassDark, 0.26, 0.8);
    speckle(buf, rng, WORLD.grassDry, 0.06, 0.5);
    // Blades: single vertical pairs, which is all grass needs from above.
    for (let i = 0; i < 90; i++) {
      const x = rng.int(0, TILE - 1), y = rng.int(0, TILE - 2);
      buf.set(x, y, shade(WORLD.grass, 0.25));
      buf.set(x, y + 1, WORLD.grassDark);
    }
  },
  sand: (buf, rng) => {
    buf.fill(WORLD.sand);
    speckle(buf, rng, shade(WORLD.sand, -0.18), 0.18, 0.6);
    for (let y = 0; y < TILE; y += 7) {
      for (let x = 0; x < TILE; x++) {
        buf.blend(x, (y + Math.round(Math.sin(x * 0.2) * 2) + TILE) % TILE, shade(WORLD.sand, -0.12), 0.5);
      }
    }
  },
  rock: (buf, rng) => {
    buf.fill(WORLD.rock);
    for (let i = 0; i < 26; i++) {
      const x = rng.int(0, TILE - 1), y = rng.int(0, TILE - 1);
      const r = rng.int(3, 8);
      buf.ellipse(x, y, r, Math.round(r * 0.7), shade(WORLD.rock, rng.range(-0.25, 0.2)));
    }
    speckle(buf, rng, WORLD.rockDark, 0.12, 0.6);
  },
  water: (buf, rng) => {
    buf.fill(WORLD.water);
    for (let y = 0; y < TILE; y++) {
      const t = 0.5 + 0.5 * Math.sin(y * 0.4);
      buf.hline(0, TILE - 1, y, mix(WORLD.water, WORLD.waterLight, t * 0.25));
    }
    for (let i = 0; i < 40; i++) {
      const x = rng.int(0, TILE - 4), y = rng.int(0, TILE - 1);
      buf.hline(x, x + rng.int(1, 3), y, WORLD.waterLight, 0.5);
    }
  },
  metal: (buf, rng) => {
    buf.fill(WORLD.steel);
    for (let x = 0; x < TILE; x += 8) {
      buf.vline(x, 0, TILE - 1, WORLD.steelDark);
      buf.vline(x + 1, 0, TILE - 1, shade(WORLD.steel, 0.14));
    }
    speckle(buf, rng, WORLD.rust, 0.03, 0.4);
  },
};

export const TERRAIN_KINDS = Object.keys(TERRAIN);

/** The ground tile a surface id should use. */
export function terrainFor(surfaceId) {
  if (TERRAIN[surfaceId]) return surfaceId;
  return 'concrete';
}

// --------------------------------------------------------------- buildings

const buildingCache = new Map();

/**
 * A building sprite: roof, south wall, and the lit windows on both.
 *
 * `height` is how far the roof is lifted in world pixels. The sprite's anchor
 * is the footprint's top-left corner, and `oy` is negative by that height.
 */
export function buildingSprite(p) {
  const key = `${p.kind}:${p.w}:${p.d}:${p.height}:${p.seed}`;
  const hit = buildingCache.get(key);
  if (hit) return hit;

  // How far the roof is lifted above its footprint. The whole illusion is
  // that the roof sits north of the plan and a wall fills the gap below it,
  // so the taller the building the more of the street behind it disappears.
  const lift = clamp(Math.round(p.height * 0.34), 8, 150);
  const w = p.w;
  const d = p.d;
  const buf = new PixelBuffer(w + 4, d + lift + 6);
  const emis = new PixelBuffer(buf.w, buf.h);
  const rng = new Rng(`b:${key}`);
  const ox = -2;
  const oy = -lift - 2;
  const pal = BUILDING_PALETTE[p.kind] ?? BUILDING_PALETTE.block;
  const wall = pal.wall(rng);
  const roofCol = pal.roof(rng);

  const roofTop = 2;
  const wallTop = 2 + d;

  // ---- the south wall, which is the face the camera actually sees --------
  for (let y = 0; y < lift; y++) {
    const t = y / Math.max(1, lift - 1);
    // Light falls off down the wall, and the very bottom is in shadow.
    const col = t > 0.9 ? shade(wall, -0.5) : mix(shade(wall, 0.08), shade(wall, -0.34), t);
    buf.hline(2, w + 1, wallTop + y, col);
  }

  // ---- the roof ----------------------------------------------------------
  for (let y = 0; y < d; y++) {
    const t = y / Math.max(1, d - 1);
    buf.hline(2, w + 1, roofTop + y, mix(shade(roofCol, 0.1), shade(roofCol, -0.18), t));
  }
  // Roof texture: felt and gravel, patched where it has been repaired. A
  // flat wash reads as a hole in the map from above.
  for (let i = 0; i < w * d * 0.05; i++) {
    buf.blend(2 + rng.int(0, w - 1), roofTop + rng.int(0, d - 1), shade(roofCol, -0.3), 0.3 + rng.next() * 0.4);
  }
  for (let i = 0; i < Math.max(1, Math.round(w * d / 2600)); i++) {
    const px = 2 + rng.int(2, Math.max(3, w - 12));
    const py = roofTop + rng.int(2, Math.max(3, d - 10));
    buf.rect(px, py, rng.int(6, 14), rng.int(4, 9), shade(roofCol, rng.range(-0.18, 0.14)), 0.7);
  }
  // Parapet around the edge, lit on the north side and shadowed on the south.
  buf.hline(2, w + 1, roofTop, shade(roofCol, 0.28));
  buf.hline(2, w + 1, roofTop + 1, shade(roofCol, 0.12));
  buf.vline(2, roofTop, wallTop - 1, shade(roofCol, 0.16));
  buf.vline(w + 1, roofTop, wallTop - 1, shade(roofCol, -0.28));
  // The roof's own south lip, which separates it from the wall.
  buf.hline(2, w + 1, wallTop - 1, shade(roofCol, -0.5));
  buf.hline(2, w + 1, wallTop - 2, shade(roofCol, -0.3));
  pal.roofDetail?.(buf, 2, roofTop, w, d, rng, roofCol);

  // ---- windows, on the wall where they read ------------------------------
  if (pal.windows && lift >= 10) {
    const rows = Math.max(1, Math.floor((lift - 4) / 7));
    const cols = Math.max(1, Math.floor((w - 4) / 9));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = 4 + c * 9;
        const y = wallTop + 3 + r * 7;
        if (y + 4 > wallTop + lift - 1) continue;
        const lit = rng.chance(pal.litChance ?? 0.4);
        const col = lit ? (rng.chance(0.75) ? WORLD.windowLit : WORLD.windowLitCool) : WORLD.glassNight;
        buf.rect(x, y, 5, 4, lit ? col : shade(WORLD.glassNight, 0.1));
        if (lit) emis.rect(x, y, 5, 4, col, 190);
      }
    }
  }
  pal.extra?.(buf, emis, w, d, lift, rng, wallTop);

  buf.outline(rgb(0x0a0d14));
  const out = sprite(buf, emis, ox, oy);
  buildingCache.set(key, out);
  if (buildingCache.size > 300) buildingCache.delete(buildingCache.keys().next().value);
  return out;
}

const BUILDING_PALETTE = {
  tower: {
    wall: (r) => mix(rgb(0x39434f), rgb(0x4a5260), r.next()),
    roof: (r) => shade(rgb(0x2e3540), r.range(-0.1, 0.1)),
    windows: true, litChance: 0.46,
    roofDetail: (b, x, y, w, h, r) => {
      // A plant room and a couple of vents, which is what a tower roof is.
      b.rect(x + Math.round(w * 0.3), y + Math.round(h * 0.3), Math.round(w * 0.4), Math.max(3, Math.round(h * 0.4)), rgb(0x242a33));
      b.rect(x + 3, y + 3, 4, 3, rgb(0x5a6372));
      if (r.chance(0.5)) b.rect(x + w - 8, y + 4, 5, 3, rgb(0x5a6372));
      b.hline(x, x + w - 1, y + Math.round(h * 0.5), rgb(0x3a424e), 0.4);
    },
    extra: (b, e, w, d, lift, r) => {
      // A red aircraft light on the roof of the tallest blocks.
      if (lift < 40) return;
      b.rect(Math.round(w / 2), 3, 2, 2, rgb(0xff4040));
      e.rect(Math.round(w / 2) - 1, 2, 4, 4, rgb(0xff4040), 220);
      void r;
    },
  },
  office: {
    wall: (r) => mix(rgb(0x44505e), rgb(0x56626f), r.next()),
    roof: () => rgb(0x333b45), windows: true, litChance: 0.42,
    roofDetail: (b, x, y, w, h, r) => {
      for (let i = 0; i < 3; i++) {
        if (!r.chance(0.6)) continue;
        b.rect(x + 4 + i * Math.round(w / 3), y + 3, 7, Math.max(3, Math.round(h * 0.4)), rgb(0x3f4753));
      }
    },
  },
  block: {
    wall: (r) => mix(WORLD.brick, rgb(0x6f5a4c), r.next() * 0.5),
    roof: () => rgb(0x4a4038), windows: true, litChance: 0.34,
  },
  apartment: {
    wall: (r) => mix(rgb(0x7a6a5c), rgb(0x8c7a66), r.next()),
    roof: () => rgb(0x50463c), windows: true, litChance: 0.5,
    extra: (b, e, w, d, lift, r, wallTop) => {
      // Balconies: a shadow line under each window row.
      for (let y = 7; y < lift; y += 7) b.hline(3, w, wallTop + y + 4, rgb(0x2e2a26), 0.6);
      void e; void r;
    },
  },
  shop: {
    wall: (r) => mix(rgb(0x8a7a66), rgb(0xa08c72), r.next()),
    roof: () => rgb(0x5a4f42), windows: false,
    extra: (b, e, w, d, lift, r, wallTop) => {
      // A lit shopfront along the whole frontage, with an awning above it.
      const y = wallTop + Math.max(1, lift - 7);
      const col = r.chance(0.5) ? WORLD.windowLit : rgb(0xbfe0ff);
      b.rect(3, y, w - 2, 6, col);
      e.rect(3, y, w - 2, 6, col, 170);
      for (let x = 3; x < w + 1; x += 6) b.rect(x, y - 2, 3, 2, WORLD.barrierRed);
    },
  },
  neonBar: {
    wall: (r) => mix(rgb(0x2a2434), rgb(0x3a2e46), r.next()),
    roof: () => rgb(0x221c2c), windows: true, litChance: 0.3,
    extra: (b, e, w, d, lift, r, wallTop) => {
      const cols = [WORLD.neonPink, WORLD.neonCyan, WORLD.neonLime, WORLD.neonViolet];
      const c = cols[r.int(0, cols.length - 1)];
      const y = wallTop + Math.max(1, lift - 9);
      b.rect(4, y, w - 4, 2, c);
      e.rect(3, y - 1, w - 2, 4, c, 230);
      // A vertical sign down one corner of the wall.
      if (r.chance(0.6)) {
        const sx = r.chance(0.5) ? 2 : w;
        b.rect(sx, wallTop + 2, 2, Math.max(4, lift - 5), c);
        e.rect(sx - 1, wallTop + 1, 4, Math.max(6, lift - 3), c, 200);
      }
    },
  },
  arcade: {
    wall: (r) => mix(rgb(0x2e2a3c), rgb(0x3e3650), r.next()),
    roof: () => rgb(0x252036), windows: true, litChance: 0.55,
    extra: (b, e, w, d, lift, r, wallTop) => {
      const y = wallTop + Math.max(1, lift - 8);
      for (let x = 4; x < w; x += 5) {
        const c = r.chance(0.5) ? WORLD.neonCyan : WORLD.neonPink;
        b.rect(x, y, 3, 5, c);
        e.rect(x, y, 3, 5, c, 200);
      }
    },
  },
  warehouse: {
    wall: (r) => mix(rgb(0x5c6068), rgb(0x6e737c), r.next()),
    roof: () => rgb(0x474c55), windows: false,
    roofDetail: (b, x, y, w, h) => {
      // Corrugated roof: alternating light and dark runs.
      for (let i = 0; i < w; i += 4) b.vline(x + i, y, y + h - 1, rgb(0x3e434b));
      b.hline(x, x + w - 1, y + Math.round(h / 2), rgb(0x565c66), 0.5);
    },
    extra: (b, e, w, d, lift, r, wallTop) => {
      // Roller doors along the frontage.
      const y = wallTop + Math.max(1, lift - 10);
      for (let x = 5; x < w - 6; x += 18) {
        b.rect(x, y, 12, 9, rgb(0x3a4048));
        for (let i = 0; i < 9; i += 2) b.hline(x, x + 11, y + i, rgb(0x2e343c));
      }
      void e; void r;
    },
  },
  factory: {
    wall: (r) => mix(rgb(0x55505a), rgb(0x655f68), r.next()),
    roof: () => rgb(0x413c46), windows: true, litChance: 0.25,
    roofDetail: (b, x, y, w, h, r) => {
      // Chimneys and a sawtooth roof light.
      for (let i = 0; i < 2; i++) {
        if (!r.chance(0.7)) continue;
        const cx = x + 6 + i * Math.round(w * 0.5);
        b.rect(cx, y - 5, 6, 10, rgb(0x55505a));
        b.rect(cx, y - 6, 6, 2, rgb(0x6b6570));
      }
      for (let i = 4; i < w - 4; i += 7) b.rect(x + i, y + Math.round(h * 0.45), 4, 3, rgb(0x6f93b8), 0.7);
    },
  },
  silo: {
    wall: (r) => mix(rgb(0x8a8e96), rgb(0x9aa0a8), r.next()),
    roof: () => rgb(0x70757d), windows: false,
    roofDetail: (b, x, y, w, h) => {
      // Silo tops read as a row of circles from above.
      for (let i = 0; i < w; i += 10) {
        b.ellipse(x + i + 5, y + Math.round(h / 2), 5, Math.min(5, Math.round(h / 2)), rgb(0x868b94));
        b.ellipse(x + i + 5, y + Math.round(h / 2), 3, Math.min(3, Math.round(h / 3)), rgb(0x9aa0a8));
      }
    },
    extra: (b, e, w, d, lift, r, wallTop) => {
      // Banding around each silo on the wall face.
      for (let i = 0; i < w; i += 10) {
        for (let y = 2; y < lift; y += 4) b.hline(i + 2, i + 9, wallTop + y, rgb(0x767b84), 0.5);
      }
      void e; void r;
    },
  },
  shed: {
    wall: (r) => mix(rgb(0x6a5f52), rgb(0x7c7062), r.next()),
    roof: () => rgb(0x4e463c), windows: false,
  },
  barn: {
    wall: () => WORLD.brickDark,
    roof: () => rgb(0x5c3f32), windows: false,
    extra: (b, e, w, d, lift, r, wallTop) => {
      const y = wallTop + Math.max(1, lift - 11);
      b.rect(Math.round(w / 2) - 5, y, 10, 10, rgb(0x3a2a22));
      b.vline(Math.round(w / 2), y, y + 9, rgb(0x4e3a2e));
      void e; void r;
    },
  },
  farmhouse: {
    wall: (r) => mix(rgb(0xb8a68c), rgb(0xcdbb9e), r.next()),
    roof: () => rgb(0x6b4a3a), windows: true, litChance: 0.5,
  },
  cabin: {
    wall: (r) => mix(rgb(0x6b5340), rgb(0x7d634c), r.next()),
    roof: () => rgb(0x4a3a2c), windows: true, litChance: 0.6,
    extra: (b, e, w, d, lift, r, wallTop) => {
      // Log courses on the visible face.
      for (let y = 2; y < lift; y += 3) b.hline(2, w + 1, wallTop + y, rgb(0x59412f), 0.45);
      void e; void r;
    },
  },
};

export const BUILDING_KINDS = Object.keys(BUILDING_PALETTE);

// --------------------------------------------------------------- props

const propCache = new Map();

/** World size of a prop in pixels, so a tree is a tree and not a shrub. */
export const PROP_SIZE = {
  lamp: 10, tree: 54, pine: 46, hydrant: 9, bin: 14, cone: 9, barrier: 44,
  bollard: 8, sign: 12, box: 30, container: 120, pallet: 22, crane: 86,
  tank: 140, hut: 86, fence: 40, rock: 54, bush: 30, bench: 26, planter: 30,
  neon: 16, pump: 26, tyreStack: 32, light: 14,
};

export function propSprite(kind, seed = 0) {
  const key = `${kind}:${seed}`;
  const hit = propCache.get(key);
  if (hit) return hit;
  const size = PROP_SIZE[kind] ?? 16;
  const buf = new PixelBuffer(size + 8, size + 20);
  const emis = new PixelBuffer(buf.w, buf.h);
  const rng = new Rng(`p:${key}`);
  const painter = PROPS[kind] ?? PROPS.bollard;
  painter(buf, emis, size, rng);
  buf.outline(rgb(0x0a0d14));
  const out = sprite(buf, emis, -Math.round(buf.w / 2), -Math.round(buf.h * 0.72));
  propCache.set(key, out);
  if (propCache.size > 260) propCache.delete(propCache.keys().next().value);
  return out;
}

const PROPS = {
  lamp: (b, e, s) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    b.ellipse(cx, base, 3, 2, rgb(0x2a2f3a));
    b.rect(cx - 1, base - s * 1.5, 2, s * 1.5, rgb(0x3a4048));
    b.rect(cx - 1, base - s * 1.5, 7, 2, rgb(0x3a4048));
    b.rect(cx + 4, base - s * 1.5, 3, 2, rgb(0xffd486));
    e.rect(cx + 3, base - s * 1.5 - 1, 5, 4, rgb(0xffd486), 230);
  },
  light: (b, e, s) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    b.rect(cx - 1, base - s, 2, s, rgb(0x3a4048));
    b.ellipse(cx, base - s, 4, 3, rgb(0xdceaf6));
    e.ellipse(cx, base - s, 6, 5, rgb(0xdceaf6), 0.8);
  },
  neon: (b, e, s, r) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    const cols = [WORLD.neonPink, WORLD.neonCyan, WORLD.neonLime, WORLD.neonViolet];
    const c = cols[r.int(0, cols.length - 1)];
    b.rect(cx - 1, base - s, 2, s, rgb(0x2a2434));
    b.rect(cx - Math.round(s / 3), base - s - 4, Math.round(s * 0.7), 5, c);
    e.rect(cx - Math.round(s / 3) - 1, base - s - 5, Math.round(s * 0.7) + 2, 7, c, 220);
  },
  tree: (b, e, s, r) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    b.rect(cx - 2, base - Math.round(s * 0.3), 4, Math.round(s * 0.3), rgb(0x5a4332));
    // Canopy as overlapping blobs, shaded from the top left.
    const cr = Math.round(s * 0.42);
    const cy = base - Math.round(s * 0.52);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + r.next();
      b.circle(cx + Math.round(Math.cos(a) * cr * 0.4), cy + Math.round(Math.sin(a) * cr * 0.3),
        Math.round(cr * 0.62), WORLD.foliageDark);
    }
    b.circle(cx, cy, Math.round(cr * 0.8), WORLD.foliage);
    b.circle(cx - Math.round(cr * 0.25), cy - Math.round(cr * 0.25), Math.round(cr * 0.5), WORLD.foliageLight);
    void e;
  },
  pine: (b, e, s) => {
    const cx = Math.round(b.w / 2);
    const base = b.h - 4;
    b.rect(cx - 1, base - Math.round(s * 0.2), 3, Math.round(s * 0.2), rgb(0x4a3828));
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const half = Math.round(lerp(s * 0.42, s * 0.12, t));
      const y = base - Math.round(s * (0.2 + t * 0.7));
      b.polygon([cx - half, y + 4, cx, y - 5, cx + half, y + 4], i === 0 ? WORLD.foliageDark : WORLD.foliage);
      b.polygon([cx - Math.round(half * 0.5), y + 2, cx, y - 3, cx, y + 2], WORLD.foliageLight);
    }
    void e;
  },
  bush: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    for (let i = 0; i < 4; i++) {
      b.circle(cx + r.int(-4, 4), base - 4 + r.int(-3, 1), Math.round(s * 0.3), WORLD.foliageDark);
    }
    b.circle(cx, base - 6, Math.round(s * 0.26), WORLD.foliage);
    void e;
  },
  rock: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.ellipse(cx, base - Math.round(s * 0.16), Math.round(s * 0.46), Math.round(s * 0.3), WORLD.rock);
    b.ellipse(cx - 2, base - Math.round(s * 0.24), Math.round(s * 0.3), Math.round(s * 0.2), shade(WORLD.rock, 0.18));
    for (let i = 0; i < 6; i++) {
      b.set(cx + r.int(-6, 6), base - r.int(2, 10), WORLD.rockDark);
    }
    void e;
  },
  hydrant: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - 2, base - s, 4, s, WORLD.barrierRed);
    b.rect(cx - 3, base - s - 1, 6, 2, shade(WORLD.barrierRed, 0.2));
    b.rect(cx - 4, base - Math.round(s * 0.6), 8, 2, shade(WORLD.barrierRed, -0.2));
    void e;
  },
  bin: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.roundRect(cx - 4, base - s, 8, s, 1, rgb(0x3f4a42));
    b.rect(cx - 5, base - s - 1, 10, 2, rgb(0x55615a));
    void e;
  },
  cone: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.polygon([cx - 4, base, cx, base - s, cx + 4, base], rgb(0xe8762a));
    b.hline(cx - 3, cx + 3, base - Math.round(s * 0.45), rgb(0xf0f4fa));
    b.rect(cx - 5, base - 1, 10, 2, rgb(0xc85f20));
    void e;
  },
  bollard: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - 1, base - s, 3, s, rgb(0x55606e));
    b.rect(cx - 1, base - s, 3, 2, rgb(0xffb347));
    void e;
  },
  sign: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - 1, base - s, 2, s, rgb(0x6a7280));
    const w = Math.round(s * 0.9);
    b.rect(cx - Math.round(w / 2), base - s - 7, w, 7, r.chance(0.5) ? rgb(0x2f6b9a) : rgb(0x3f7a4a));
    b.hline(cx - Math.round(w / 2) + 1, cx + Math.round(w / 2) - 2, base - s - 4, rgb(0xdfe6f0), 0.8);
    void e;
  },
  bench: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - Math.round(s / 2), base - 5, s, 3, rgb(0x7a5e42));
    b.rect(cx - Math.round(s / 2), base - 9, s, 2, rgb(0x8a6c4e));
    b.rect(cx - Math.round(s / 2) + 1, base - 3, 2, 3, rgb(0x4a5058));
    b.rect(cx + Math.round(s / 2) - 3, base - 3, 2, 3, rgb(0x4a5058));
    void e;
  },
  planter: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - Math.round(s / 2), base - 6, s, 6, rgb(0x8a7a66));
    b.circle(cx - 3, base - 9, 4, WORLD.foliageDark);
    b.circle(cx + 3, base - 10, 5, WORLD.foliage);
    void e;
  },
  barrier: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - Math.round(s / 2), base - 8, s, 6, WORLD.barrier);
    for (let x = 0; x < s; x += 8) b.rect(cx - Math.round(s / 2) + x, base - 8, 4, 6, WORLD.barrierRed);
    b.rect(cx - Math.round(s / 2), base - 2, s, 2, rgb(0x55606e));
    void e;
  },
  fence: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    for (let x = -Math.round(s / 2); x < s / 2; x += 6) b.rect(cx + x, base - 10, 2, 10, rgb(0x6a5a44));
    b.hline(cx - Math.round(s / 2), cx + Math.round(s / 2), base - 8, rgb(0x7c6c52));
    b.hline(cx - Math.round(s / 2), cx + Math.round(s / 2), base - 4, rgb(0x7c6c52));
    void e;
  },
  box: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const c = r.chance(0.5) ? rgb(0x8a6c4e) : rgb(0x6a7280);
    b.rect(cx - Math.round(s / 2), base - s, s, s, c);
    b.rect(cx - Math.round(s / 2), base - s, s, 3, shade(c, 0.2));
    b.hline(cx - Math.round(s / 2), cx + Math.round(s / 2) - 1, base - Math.round(s / 2), shade(c, -0.3));
    void e;
  },
  pallet: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    for (let y = 0; y < 3; y++) b.rect(cx - Math.round(s / 2), base - 4 - y * 3, s, 2, rgb(0x9a7c52));
    void e;
  },
  container: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const cols = [rgb(0xc44a3a), rgb(0x2f6b9a), rgb(0x3f7a4a), rgb(0xd8a23a), rgb(0x8a5330)];
    const c = cols[r.int(0, cols.length - 1)];
    const h = Math.round(s * 0.42);
    b.rect(cx - Math.round(s / 2), base - h, s, h, c);
    b.rect(cx - Math.round(s / 2), base - h, s, 4, shade(c, 0.22));
    for (let x = 0; x < s; x += 5) b.vline(cx - Math.round(s / 2) + x, base - h + 4, base - 1, shade(c, -0.18));
    b.rect(cx - Math.round(s / 2), base - h, 3, h, shade(c, -0.3));
    b.rect(cx + Math.round(s / 2) - 3, base - h, 3, h, shade(c, -0.3));
  },
  tyreStack: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    for (let i = 0; i < 3; i++) {
      b.ellipse(cx, base - 3 - i * 4, Math.round(s * 0.4), 3, rgb(0x24282e));
      b.ellipse(cx, base - 3 - i * 4, Math.round(s * 0.2), 2, rgb(0x3a4048));
    }
    void e;
  },
  crane: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const h = Math.round(s * 0.7);
    b.rect(cx - 3, base - h, 6, h, rgb(0xd8a23a));
    for (let y = 0; y < h; y += 5) b.hline(cx - 3, cx + 2, base - h + y, rgb(0xa87c22));
    b.rect(cx - Math.round(s * 0.45), base - h - 4, Math.round(s * 0.9), 4, rgb(0xd8a23a));
    b.rect(cx + Math.round(s * 0.3), base - h, 2, Math.round(h * 0.4), rgb(0x55606e));
    if (r.chance(0.6)) { b.rect(cx - 2, base - h - 6, 3, 2, rgb(0xff4040)); e.rect(cx - 3, base - h - 7, 5, 4, rgb(0xff4040), 200); }
  },
  tank: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const h = Math.round(s * 0.34);
    b.ellipse(cx, base - h, Math.round(s * 0.46), Math.round(s * 0.2), rgb(0x9aa0a8));
    b.rect(cx - Math.round(s * 0.46), base - h, Math.round(s * 0.92), h, rgb(0x8a9098));
    for (let x = 0; x < s * 0.9; x += 9) b.vline(cx - Math.round(s * 0.46) + x, base - h, base - 1, rgb(0x7a8088), 0.5);
    b.ellipse(cx, base - h, Math.round(s * 0.34), Math.round(s * 0.14), rgb(0xaab0b8));
    void e;
  },
  hut: (b, e, s, r) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    const h = Math.round(s * 0.42);
    b.rect(cx - Math.round(s / 2), base - h, s, h, rgb(0x7a6a58));
    b.rect(cx - Math.round(s / 2) - 2, base - h - 4, s + 4, 5, rgb(0x5c4c3c));
    const lit = r.chance(0.5);
    b.rect(cx - 3, base - Math.round(h * 0.6), 6, 5, lit ? WORLD.windowLit : WORLD.glassNight);
    if (lit) e.rect(cx - 3, base - Math.round(h * 0.6), 6, 5, WORLD.windowLit, 180);
  },
  pump: (b, e, s) => {
    const cx = Math.round(b.w / 2), base = b.h - 4;
    b.rect(cx - 4, base - s, 8, s, rgb(0xc44a3a));
    b.rect(cx - 3, base - s + 2, 6, 5, rgb(0x1b2438));
    e.rect(cx - 3, base - s + 2, 6, 5, rgb(0x5fd0e0), 120);
    b.rect(cx + 3, base - Math.round(s * 0.6), 3, 2, rgb(0x3a4048));
  },
};

export const PROP_KINDS = Object.keys(PROPS);

/** Patterned tiles used by the interface, generated the same way. */
const patternCache = new Map();
export function patternTile(id, colour) {
  const key = `${id}:${colour.join(',')}`;
  const hit = patternCache.get(key);
  if (hit) return hit;
  const buf = new PixelBuffer(8, 8);
  if (id === 'grid') { buf.hline(0, 7, 0, colour); buf.vline(0, 0, 7, colour); }
  else if (id === 'diagonal') { for (let i = 0; i < 8; i++) buf.set(i, (i + 4) % 8, colour); }
  else if (id === 'carbon') {
    buf.rect(0, 0, 4, 4, colour, 0.5); buf.rect(4, 4, 4, 4, colour, 0.5);
  } else if (id === 'dots') { buf.set(2, 2, colour); buf.set(6, 6, colour); }
  else if (id === 'hazard') { for (let i = 0; i < 8; i++) { buf.set(i, i, colour); buf.set((i + 1) % 8, i, colour); } }
  else if (id === 'circuit') {
    buf.hline(0, 5, 2, colour); buf.vline(5, 2, 7, colour); buf.set(0, 6, colour);
  }
  const out = buf.toCanvas();
  patternCache.set(key, out);
  return out;
}

/** The chequered strip used as a divider and on the start line. */
export function chequerStrip(width, height = 4) {
  const buf = new PixelBuffer(Math.max(1, width), height);
  const cell = Math.max(2, Math.floor(height / 2));
  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      const on = ((x / cell | 0) + (y / cell | 0)) % 2 === 0;
      buf.rect(x, y, cell, cell, on ? rgb(0xe8eef7) : rgb(0x12161f));
    }
  }
  return buf.toCanvas();
}

export { clamp, clamp01 };
