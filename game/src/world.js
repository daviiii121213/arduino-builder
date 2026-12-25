// Vale Harbor, and the routes through it.
//
// The city is a road graph: junctions joined by roads that carry a width, a
// surface, an edge treatment and a speed limit. Everything else — the
// buildings, the street furniture, the race layouts, the traffic and the
// AI's racing line — is derived from that graph, so the city the player
// drives and the city the map draws are the same object.
//
// It is generated from a fixed seed, so it is the same city every time while
// still being authored by rules rather than by hand.

import { PX_PER_M, Rng, TAU, clamp, clamp01, dist, lerp, pointSegment, wrapAngle } from './util.js';

export const CITY_W = 12800;
export const CITY_H = 9600;

/** How far apart route samples are placed, in world pixels. */
export const SAMPLE_SPACING = 40;

// ---------------------------------------------------------------- districts

export const REGIONS = [
  {
    id: 'downtown', name: { en: 'Kerrow Downtown', pt: 'Centro de Kerrow' },
    blurb: { en: 'Tight blocks, traffic lights and glass. Where everyone starts.',
      pt: 'Quarteirões apertados, semáforos e vidro. Onde todo mundo começa.' },
    bounds: { x: 3400, y: 2600, w: 3600, h: 2800 },
    terrain: 'concrete', accent: [0x5f, 0xd0, 0xe0], unlock: 0, ambience: 'city',
  },
  {
    id: 'nightDistrict', name: { en: 'Halide Row', pt: 'Halide Row' },
    blurb: { en: 'Neon, wet asphalt and nobody asking questions after midnight.',
      pt: 'Neon, asfalto molhado e ninguém perguntando nada depois da meia-noite.' },
    bounds: { x: 7200, y: 2400, w: 2800, h: 2400 },
    terrain: 'asphalt', accent: [0xff, 0x5f, 0xa2], unlock: 1, ambience: 'night',
  },
  {
    id: 'industrial', name: { en: 'Fisher Quay', pt: 'Cais Fisher' },
    blurb: { en: 'Broken asphalt, container stacks and a lot of room to get it wrong.',
      pt: 'Asfalto quebrado, pilhas de contêineres e muito espaço para errar.' },
    bounds: { x: 3000, y: 5800, w: 3400, h: 2600 },
    terrain: 'asphaltWorn', accent: [0xe8, 0xa3, 0x3d], unlock: 1, ambience: 'industrial',
  },
  {
    id: 'harbor', name: { en: 'North Mole', pt: 'Molhe Norte' },
    blurb: { en: 'A breakwater loop with the sea on both sides and nowhere to go wide.',
      pt: 'Uma volta no quebra-mar com mar dos dois lados e nenhum lugar para abrir.' },
    bounds: { x: 7000, y: 5600, w: 3000, h: 2400 },
    terrain: 'concrete', accent: [0x3f, 0x6f, 0x96], unlock: 2, ambience: 'harbor',
  },
  {
    id: 'rural', name: { en: 'Marrow Fields', pt: 'Campos de Marrow' },
    blurb: { en: 'Hedges, loose gravel and corners you only see once.',
      pt: 'Cercas vivas, cascalho solto e curvas que você só vê uma vez.' },
    bounds: { x: 600, y: 2200, w: 2400, h: 4200 },
    terrain: 'grass', accent: [0x6f, 0xdc, 0x7f], unlock: 2, ambience: 'rural',
  },
  {
    id: 'mountain', name: { en: 'Corran Pass', pt: 'Passo de Corran' },
    blurb: { en: 'A switchback climb with a drop on one side and rock on the other.',
      pt: 'Uma subida em ziguezague com um abismo de um lado e rocha do outro.' },
    bounds: { x: 600, y: 300, w: 4200, h: 1800 },
    terrain: 'rock', accent: [0xb5, 0x8c, 0xf0], unlock: 3, ambience: 'mountain',
  },
];

const REGION_BY_ID = new Map(REGIONS.map((r) => [r.id, r]));
export const regionById = (id) => REGION_BY_ID.get(id);

// -------------------------------------------------------------- spatial map

/** Uniform grid over the world, so "what is near this point" is cheap. */
class Grid {
  constructor(w, h, cell) {
    this.cell = cell;
    this.cols = Math.ceil(w / cell);
    this.rows = Math.ceil(h / cell);
    this.cells = new Array(this.cols * this.rows);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] = [];
  }
  index(x, y) {
    const cx = clamp(Math.floor(x / this.cell), 0, this.cols - 1);
    const cy = clamp(Math.floor(y / this.cell), 0, this.rows - 1);
    return cy * this.cols + cx;
  }
  insertRect(id, x, y, w, h) {
    const x0 = clamp(Math.floor(x / this.cell), 0, this.cols - 1);
    const y0 = clamp(Math.floor(y / this.cell), 0, this.rows - 1);
    const x1 = clamp(Math.floor((x + w) / this.cell), 0, this.cols - 1);
    const y1 = clamp(Math.floor((y + h) / this.cell), 0, this.rows - 1);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) this.cells[cy * this.cols + cx].push(id);
  }
  query(x, y, w, h, out, seen) {
    out.length = 0;
    seen.clear();
    const x0 = clamp(Math.floor(x / this.cell), 0, this.cols - 1);
    const y0 = clamp(Math.floor(y / this.cell), 0, this.rows - 1);
    const x1 = clamp(Math.floor((x + w) / this.cell), 0, this.cols - 1);
    const y1 = clamp(Math.floor((y + h) / this.cell), 0, this.rows - 1);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const id of this.cells[cy * this.cols + cx]) {
          if (seen.has(id)) continue;
          seen.add(id);
          out.push(id);
        }
      }
    }
    return out;
  }
}

export class CityMap {
  constructor() {
    this.width = CITY_W;
    this.height = CITY_H;
    this.regions = REGIONS;
    this.junctions = new Map();
    this.roads = [];
    this.roadIndex = new Map();
    this.buildings = [];
    this.props = [];
    this.landmarks = [];
    this.buildingGrid = new Grid(CITY_W, CITY_H, 640);
    this.propGrid = new Grid(CITY_W, CITY_H, 320);
    this.segmentGrid = new Grid(CITY_W, CITY_H, 320);
    this.segments = [];
    this._out = [];
    this._seen = new Set();
  }

  addJunction(j) { this.junctions.set(j.id, j); }

  addRoad(r) {
    r.arc = [0];
    let total = 0;
    for (let i = 1; i < r.points.length; i++) {
      total += dist(r.points[i - 1].x, r.points[i - 1].y, r.points[i].x, r.points[i].y);
      r.arc.push(total);
    }
    r.length = total;
    this.roadIndex.set(r.id, this.roads.length);
    this.roads.push(r);
    const a = this.junctions.get(r.a);
    const b = this.junctions.get(r.b);
    if (a) a.roads.push(r.id);
    if (b) b.roads.push(r.id);
  }

  road(id) {
    const i = this.roadIndex.get(id);
    return i === undefined ? undefined : this.roads[i];
  }

  /** Builds the flat segment table and every spatial index. */
  finalize() {
    this.segments.length = 0;
    for (const road of this.roads) {
      for (let i = 0; i + 1 < road.points.length; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const id = this.segments.length;
        this.segments.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, half: road.half, road });
        const minX = Math.min(a.x, b.x) - road.half;
        const minY = Math.min(a.y, b.y) - road.half;
        this.segmentGrid.insertRect(id, minX, minY, Math.abs(b.x - a.x) + road.half * 2, Math.abs(b.y - a.y) + road.half * 2);
      }
    }
    this.buildings.forEach((b, i) => this.buildingGrid.insertRect(i, b.x, b.y, b.w, b.d));
    this.props.forEach((p, i) => this.propGrid.insertRect(i, p.x - 40, p.y - 40, 80, 80));
  }

  regionAt(x, y) {
    for (const r of this.regions) {
      const b = r.bounds;
      if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) return r;
    }
    return this.regions[0];
  }

  /**
   * What is under a point: which road if any, how far off its centreline, the
   * surface and the edge treatment. Everything about driving reads this.
   */
  sampleSurface(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      const r0 = this.regions[0];
      return { surface: r0.terrain, onRoad: false, offset: 0, half: 0, heading: 0, edge: 'open', road: null, bumpiness: 0.3 };
    }
    const ids = this.segmentGrid.query(x - 60, y - 60, 120, 120, this._out, this._seen);
    let best = null;
    let bestD = Infinity;
    for (const id of ids) {
      const s = this.segments[id];
      const hit = pointSegment(x, y, s.ax, s.ay, s.bx, s.by);
      if (hit.d < bestD) { bestD = hit.d; best = { s, hit }; }
    }
    const region = this.regionAt(x, y);
    if (!best || bestD > best.s.half + 180) {
      return { surface: region.terrain, onRoad: false, offset: 0, half: 0, heading: 0, edge: 'open', road: null, bumpiness: 0.3 };
    }
    const { s, hit } = best;
    const heading = Math.atan2(s.by - s.ay, s.bx - s.ax);
    // Signed offset: positive is to the right of the direction of travel.
    const offset = (x - hit.x) * Math.sin(heading) - (y - hit.y) * Math.cos(heading);
    const onRoad = bestD <= s.half;
    return {
      surface: onRoad ? s.road.surface : region.terrain,
      onRoad,
      offset: -offset,
      half: s.half,
      heading,
      edge: s.road.edge,
      road: s.road,
      bumpiness: onRoad ? s.road.bumpiness : 0.45,
    };
  }

  buildingsNear(x, y, radius, out) {
    out.length = 0;
    const ids = this.buildingGrid.query(x - radius, y - radius, radius * 2, radius * 2, this._out, this._seen);
    for (const id of ids) out.push(this.buildings[id]);
    return out;
  }

  propsNear(x, y, radius, out) {
    out.length = 0;
    const ids = this.propGrid.query(x - radius, y - radius, radius * 2, radius * 2, this._out, this._seen);
    for (const id of ids) out.push(this.props[id]);
    return out;
  }

  solidPropsNear(x, y, radius, out) {
    out.length = 0;
    const ids = this.propGrid.query(x - radius, y - radius, radius * 2, radius * 2, this._out, this._seen);
    for (const id of ids) {
      const p = this.props[id];
      if (!PROP_SOLID[p.kind]) continue;
      out.push(p);
    }
    return out;
  }

  landmark(id) { return this.landmarks.find((l) => l.id === id); }
  landmarksNear(x, y, radius) {
    return this.landmarks.filter((l) => dist(x, y, l.x, l.y) <= radius);
  }

  nearestJunction(x, y) {
    let best = null, bestD = Infinity;
    for (const j of this.junctions.values()) {
      const d = dist(x, y, j.x, j.y);
      if (d < bestD) { bestD = d; best = j; }
    }
    return best;
  }

  /** Nearest point on any road, used to drop the player back on tarmac. */
  nearestRoadPoint(x, y) {
    let best = null, bestD = Infinity;
    const ids = this.segmentGrid.query(x - 900, y - 900, 1800, 1800, this._out, this._seen);
    const pool = ids.length ? ids : this.segments.map((_, i) => i);
    for (const id of pool) {
      const s = this.segments[id];
      const hit = pointSegment(x, y, s.ax, s.ay, s.bx, s.by);
      if (hit.d < bestD) {
        bestD = hit.d;
        best = { x: hit.x, y: hit.y, heading: Math.atan2(s.by - s.ay, s.bx - s.ax), road: s.road };
      }
    }
    return best;
  }
}

// -------------------------------------------------------------- prop tables

/** Which props stop a car, and how big they are in world pixels. */
export const PROP_SOLID = {
  lamp: true, tree: true, pine: true, hydrant: false, bin: false, cone: false,
  barrier: true, bollard: true, sign: false, box: true, container: true, pallet: false,
  crane: true, tank: true, hut: true, fence: true, rock: true, bush: false,
  bench: false, planter: true, neon: false, pump: true, tyreStack: true, light: true,
};
export const PROP_RADIUS = {
  lamp: 6, tree: 26, pine: 22, hydrant: 5, bin: 8, cone: 5, barrier: 20, bollard: 5,
  sign: 5, box: 16, container: 60, pallet: 12, crane: 40, tank: 70, hut: 44,
  fence: 10, rock: 28, bush: 16, bench: 14, planter: 18, neon: 6, pump: 14,
  tyreStack: 18, light: 8,
};

// ------------------------------------------------------------- construction

let nextRoadId = 0;

function junction(city, id, x, y, opts = {}) {
  city.addJunction({
    id, x, y, roads: [],
    lights: opts.lights ?? false,
    elevation: opts.elevation ?? 0,
    region: city.regionAt(x, y).id,
  });
}

function road(city, aId, bId, opts = {}) {
  const a = city.junctions.get(aId);
  const b = city.junctions.get(bId);
  if (!a || !b) return null;
  const id = opts.id ?? `r${nextRoadId++}`;
  let points;
  if (opts.bend) {
    // A quadratic bow, used for sweeping roads and mountain switchbacks.
    const mx = (a.x + b.x) / 2 + opts.bend.x;
    const my = (a.y + b.y) / 2 + opts.bend.y;
    points = [];
    const steps = opts.steps ?? 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      points.push({
        x: mt * mt * a.x + 2 * mt * t * mx + t * t * b.x,
        y: mt * mt * a.y + 2 * mt * t * my + t * t * b.y,
      });
    }
  } else {
    points = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
  }
  const r = {
    id, a: aId, b: bId, points,
    half: opts.half ?? 110,
    lanes: opts.lanes ?? 2,
    surface: opts.surface ?? 'asphalt',
    edge: opts.edge ?? 'kerb',
    bumpiness: opts.bump ?? 0.08,
    speedLimit: opts.limit ?? 16,
    region: a.region,
    name: opts.name ?? id,
  };
  city.addRoad(r);
  return r;
}

/** Lays a rectangular street grid and returns its junction ids by row/column. */
function grid(city, prefix, x, y, cols, rows, gapX, gapY, opts = {}) {
  const ids = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const id = `${prefix}_${c}_${r}`;
      junction(city, id, x + c * gapX, y + r * gapY, { lights: opts.lights && (c + r) % 2 === 0 });
      row.push(id);
    }
    ids.push(row);
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) road(city, ids[r][c], ids[r][c + 1], opts);
      if (r + 1 < rows) road(city, ids[r][c], ids[r + 1][c], opts);
    }
  }
  return ids;
}

/** Lays a chain of junctions along a path, optionally closing it into a loop. */
function chain(city, prefix, pts, opts = {}) {
  const ids = pts.map((p, i) => {
    const id = `${prefix}_${i}`;
    junction(city, id, p.x, p.y, { elevation: p.e ?? 0 });
    return id;
  });
  for (let i = 0; i + 1 < ids.length; i++) {
    road(city, ids[i], ids[i + 1], { ...opts, bend: pts[i + 1].bend, steps: 10 });
  }
  if (opts.closed && ids.length > 2) {
    road(city, ids[ids.length - 1], ids[0], { ...opts, bend: pts[0].bend, steps: 10 });
  }
  return ids;
}

const STREET = { half: 108, lanes: 2, surface: 'asphalt', edge: 'kerb', limit: 15, lights: true };
const AVENUE = { half: 150, lanes: 4, surface: 'asphalt', edge: 'kerb', limit: 20 };
const HIGHWAY = { half: 170, lanes: 4, surface: 'asphalt', edge: 'barrier', limit: 34 };
const QUAY = { half: 138, lanes: 2, surface: 'asphaltWorn', edge: 'fence', limit: 17, bump: 0.26 };
const MOLE = { half: 124, lanes: 2, surface: 'concrete', edge: 'wall', limit: 20, bump: 0.12 };
const LANE = { half: 86, lanes: 2, surface: 'asphaltWorn', edge: 'open', limit: 16, bump: 0.34 };
const TRACKWAY = { half: 92, lanes: 2, surface: 'gravel', edge: 'open', limit: 13, bump: 0.5 };
const PASS = { half: 96, lanes: 2, surface: 'asphalt', edge: 'guardrail', limit: 15, bump: 0.2 };

export function buildValeHarbor() {
  nextRoadId = 0;
  const city = new CityMap();
  const rng = new Rng('vale-harbor-1');

  // -- downtown: a tight lit grid ------------------------------------------
  const dt = grid(city, 'dt', 3600, 2800, 5, 4, 820, 760, STREET);
  // Two avenues cut through it, which is what gives downtown its fast line.
  road(city, dt[0][0], dt[0][4], { ...AVENUE, id: 'av_north' });
  road(city, dt[3][0], dt[3][4], { ...AVENUE, id: 'av_south' });

  // -- night district: grid plus a diagonal --------------------------------
  const nd = grid(city, 'nd', 7400, 2600, 4, 3, 760, 820, { ...STREET, surface: 'asphalt', bump: 0.1 });
  road(city, nd[0][0], nd[2][3], { ...AVENUE, id: 'nd_diagonal', bend: { x: 120, y: -90 }, steps: 8 });

  // -- industrial: wide broken grid ----------------------------------------
  const inz = grid(city, 'in', 3200, 6000, 4, 3, 900, 820, QUAY);
  road(city, inz[0][0], inz[0][3], { ...QUAY, half: 160, id: 'quay_front' });

  // -- harbour: a breakwater loop ------------------------------------------
  const hb = chain(city, 'hb', [
    { x: 7300, y: 6000 }, { x: 8500, y: 5800, bend: { x: 0, y: -140 } },
    { x: 9600, y: 6200, bend: { x: 120, y: -80 } }, { x: 9800, y: 7300, bend: { x: 160, y: 0 } },
    { x: 8900, y: 7800, bend: { x: 0, y: 160 } }, { x: 7600, y: 7500, bend: { x: -60, y: 140 } },
  ], { ...MOLE, closed: true });

  // -- rural: a winding country loop ---------------------------------------
  const ru = chain(city, 'ru', [
    { x: 1400, y: 2600 }, { x: 2200, y: 3100, bend: { x: 60, y: -180 } },
    { x: 2500, y: 4100, bend: { x: 220, y: 0 } }, { x: 2000, y: 5000, bend: { x: 180, y: 140 } },
    { x: 1200, y: 5400, bend: { x: 0, y: 220 } }, { x: 800, y: 4400, bend: { x: -220, y: 60 } },
    { x: 1000, y: 3300, bend: { x: -200, y: -60 } },
  ], { ...LANE, closed: true });
  // A gravel spur through the fields, which is the only loose-surface racing.
  junction(city, 'ru_farm', 2950, 4550);
  road(city, 'ru_2', 'ru_farm', { ...TRACKWAY, bend: { x: 60, y: -120 } , steps: 8 });
  road(city, 'ru_farm', 'ru_3', { ...TRACKWAY, bend: { x: 120, y: 180 }, steps: 8 });

  // -- mountain: a switchback climb ----------------------------------------
  // A switchback is a semicircle, not a kink: each hairpin is laid out as
  // three junctions around a turn wide enough that a car can be driven
  // through it. A pass made of sharp reversals is a pass nobody can race.
  const mt = chain(city, 'mt', [
    { x: 1200, y: 1900, e: 0 },
    { x: 3000, y: 1700, e: 40, bend: { x: 0, y: -120 } },
    { x: 3450, y: 1600, e: 60 },
    { x: 3660, y: 1380, e: 75, bend: { x: 90, y: 0 } },
    { x: 3450, y: 1150, e: 90, bend: { x: 90, y: 0 } },
    { x: 1600, y: 1120, e: 120, bend: { x: 0, y: -90 } },
    { x: 1150, y: 1020, e: 135 },
    { x: 960, y: 800, e: 150, bend: { x: -90, y: 0 } },
    { x: 1150, y: 580, e: 165, bend: { x: -90, y: 0 } },
    { x: 3200, y: 520, e: 195, bend: { x: 0, y: -80 } },
    { x: 3900, y: 780, e: 210, bend: { x: 120, y: 0 } },
  ], PASS);

  // -- the ring: a highway tying every district together --------------------
  const hw = chain(city, 'hw', [
    { x: 5600, y: 1600 }, { x: 8800, y: 1500, bend: { x: 0, y: -170 } },
    { x: 11200, y: 2600, bend: { x: 320, y: -160 } }, { x: 11500, y: 5600, bend: { x: 400, y: 0 } },
    { x: 10400, y: 8300, bend: { x: 300, y: 300 } }, { x: 7200, y: 8900, bend: { x: 0, y: 320 } },
    { x: 4200, y: 8600, bend: { x: -40, y: 340 } }, { x: 2600, y: 7000, bend: { x: -340, y: 200 } },
    { x: 2900, y: 5000, bend: { x: -300, y: 0 } },
    { x: 3300, y: 3000, bend: { x: -280, y: 0 } },
  ], { ...HIGHWAY, closed: true });

  // -- connectors -----------------------------------------------------------
  const link = (a, b, opts) => road(city, a, b, { ...AVENUE, ...opts, id: `cn_${a}__${b}` });
  link(dt[0][2], 'hw_0', { bend: { x: 80, y: -40 }, steps: 6 });
  link(dt[0][4], 'nd_0_0', { bend: { x: 40, y: -60 }, steps: 6 });
  link('nd_2_3', 'hw_2', { bend: { x: 200, y: 0 }, steps: 6 });
  link('nd_2_0', 'dt_3_4', { bend: { x: 80, y: 60 }, steps: 6 });
  link(dt[3][1], 'in_0_1', { bend: { x: -60, y: 60 }, steps: 6 });
  link('in_2_3', 'hb_0', { ...QUAY, bend: { x: 80, y: 120 }, steps: 6 });
  link('hb_3', 'hw_4', { bend: { x: 160, y: 80 }, steps: 6 });
  link('in_2_0', 'hw_6', { ...QUAY, bend: { x: -120, y: 120 }, steps: 6 });
  link('hw_8', 'ru_4', { ...LANE, bend: { x: -80, y: 60 }, steps: 6 });
  link('ru_0', 'mt_0', { ...PASS, bend: { x: -60, y: -60 }, steps: 6 });
  link('mt_10', 'hw_0', { ...PASS, bend: { x: 160, y: -140 }, steps: 8 });
  link('ru_1', 'dt_1_0', { ...LANE, bend: { x: 40, y: -140 }, steps: 6 });
  link('hb_1', 'hw_3', { bend: { x: 200, y: -60 }, steps: 6 });

  city.finalize();
  decorate(city, rng);
  city.finalize();
  return city;
}

// ------------------------------------------------------------- decoration

/** True when nothing within `pad` of this point is a road. */
function clearOfRoads(city, x, y, pad) {
  const s = city.sampleSurface(x, y);
  if (!s.road) return true;
  const hit = city.nearestRoadPoint(x, y);
  if (!hit) return true;
  return dist(x, y, hit.x, hit.y) > (s.half || 120) + pad;
}

const BUILDING_SETS = {
  downtown: ['tower', 'office', 'block', 'shop', 'apartment'],
  nightDistrict: ['neonBar', 'arcade', 'apartment', 'shop', 'block'],
  industrial: ['warehouse', 'factory', 'silo', 'shed'],
  harbor: ['warehouse', 'shed', 'office'],
  rural: ['farmhouse', 'barn', 'shed'],
  mountain: ['cabin', 'shed'],
};
const PROP_SETS = {
  downtown: ['lamp', 'bin', 'hydrant', 'tree', 'sign', 'bench', 'planter', 'bollard'],
  nightDistrict: ['lamp', 'neon', 'bin', 'bollard', 'sign', 'light'],
  industrial: ['container', 'pallet', 'box', 'crane', 'tank', 'cone', 'tyreStack', 'barrier'],
  harbor: ['bollard', 'container', 'lamp', 'barrier', 'crane', 'tyreStack'],
  rural: ['tree', 'bush', 'fence', 'hut', 'rock'],
  mountain: ['pine', 'rock', 'barrier', 'sign', 'bush'],
};

function decorate(city, rng) {
  for (const region of REGIONS) {
    const b = region.bounds;
    const kinds = BUILDING_SETS[region.id] ?? ['block'];
    const props = PROP_SETS[region.id] ?? ['lamp'];
    const area = (b.w * b.h) / 1e6;
    const dense = region.id !== 'rural' && region.id !== 'mountain';
    const target = Math.round(area * (dense ? 14 : 4));
    // Walk the district on a lattice rather than throwing darts at it: the
    // blocks between streets are what buildings actually fill, and random
    // placement rejects nine tries in ten before it finds one.
    const stepX = dense ? 140 : 380;
    const stepY = dense ? 132 : 360;
    let placed = 0;
    const candidates = [];
    for (let gy = b.y + 60; gy < b.y + b.h - 160; gy += stepY) {
      for (let gx = b.x + 60; gx < b.x + b.w - 160; gx += stepX) candidates.push([gx, gy]);
    }
    rng.shuffle(candidates);
    for (const [gx0, gy0] of candidates) {
      if (placed >= target) break;
      const w = rng.int(dense ? 112 : 190, dense ? 248 : 400);
      const d = rng.int(dense ? 104 : 170, dense ? 228 : 340);
      const x = gx0 + rng.range(-14, 14);
      const y = gy0 + rng.range(-14, 14);
      if (x + w > b.x + b.w - 30 || y + d > b.y + b.h - 30) continue;
      // Keep the whole footprint off the carriageway: a building that clips a
      // road is a wall in the middle of a racing line.
      let onRoad = false;
      for (const [cx, cy] of [[x, y], [x + w, y], [x, y + d], [x + w, y + d], [x + w / 2, y + d / 2]]) {
        if (!clearOfRoads(city, cx, cy, 34)) { onRoad = true; break; }
      }
      if (onRoad) continue;
      let overlaps = false;
      for (const other of city.buildings) {
        if (x < other.x + other.w + 16 && x + w + 16 > other.x
          && y < other.y + other.d + 16 && y + d + 16 > other.y) { overlaps = true; break; }
      }
      if (overlaps) continue;
      const kind = rng.pick(kinds);
      city.buildings.push({
        kind, x: Math.round(x), y: Math.round(y), w, d,
        height: Math.round(heightFor(kind, rng)),
        seed: rng.int(0, 999), region: region.id,
      });
      placed++;
    }

    const propCount = Math.round(area * (region.id === 'rural' || region.id === 'mountain' ? 14 : 26));
    for (let i = 0; i < propCount * 4; i++) {
      if (city.props.filter((x) => x.region === region.id).length >= propCount) break;
      const x = rng.range(b.x + 20, b.x + b.w - 20);
      const y = rng.range(b.y + 20, b.y + b.h - 20);
      const kind = rng.pick(props);
      const radius = PROP_RADIUS[kind] ?? 10;
      // Street furniture belongs just off the kerb; scenery belongs away.
      const nearRoad = city.nearestRoadPoint(x, y);
      if (!nearRoad) continue;
      const d = dist(x, y, nearRoad.x, nearRoad.y);
      const s = city.sampleSurface(x, y);
      const want = ROADSIDE[kind] ? [s.half + 30, s.half + 150] : [s.half + 190, 1e9];
      if (d < want[0] || d > want[1]) continue;
      if (!clearOfRoads(city, x, y, radius + 16)) continue;
      let clash = false;
      for (const p of city.props) {
        if (dist(x, y, p.x, p.y) < radius + (PROP_RADIUS[p.kind] ?? 10) + 14) { clash = true; break; }
      }
      if (clash) continue;
      city.props.push({ kind, x: Math.round(x), y: Math.round(y), seed: rng.int(0, 999), region: region.id });
    }
  }
  placeLandmarks(city);
}

const ROADSIDE = { lamp: 1, bin: 1, hydrant: 1, sign: 1, bench: 1, planter: 1, bollard: 1, neon: 1, cone: 1, barrier: 1, light: 1 };

function heightFor(kind, rng) {
  switch (kind) {
    case 'tower': return rng.range(420, 760);
    case 'office': return rng.range(240, 420);
    case 'apartment': return rng.range(200, 340);
    case 'block': return rng.range(150, 260);
    case 'neonBar': return rng.range(120, 200);
    case 'arcade': return rng.range(130, 210);
    case 'shop': return rng.range(100, 160);
    case 'warehouse': return rng.range(130, 200);
    case 'factory': return rng.range(170, 280);
    case 'silo': return rng.range(260, 400);
    case 'barn': return rng.range(120, 180);
    case 'farmhouse': return rng.range(110, 160);
    case 'cabin': return rng.range(90, 130);
    default: return rng.range(90, 150);
  }
}

/** Landmarks mark where events are held and where the shops are. */
function placeLandmarks(city) {
  const L = (id, kind, x, y, name, ref) => {
    city.landmarks.push({ id, kind, x, y, name, ref, radius: 260, region: city.regionAt(x, y).id });
  };
  L('lm_hub_downtown', 'eventHub', 4420, 3560, { en: 'Kerrow Street Meet', pt: 'Encontro da Rua Kerrow' });
  L('lm_hub_night', 'eventHub', 8160, 3420, { en: 'Halide Row', pt: 'Halide Row' });
  L('lm_hub_quay', 'eventHub', 4100, 6820, { en: 'Fisher Quay', pt: 'Cais Fisher' });
  L('lm_hub_mole', 'eventHub', 8500, 5800, { en: 'North Mole', pt: 'Molhe Norte' });
  L('lm_hub_fields', 'eventHub', 2200, 3100, { en: 'Marrow Fields', pt: 'Campos de Marrow' });
  L('lm_hub_pass', 'eventHub', 2100, 1500, { en: 'Corran Pass', pt: 'Passo de Corran' });
  L('lm_hub_ring', 'eventHub', 11200, 2600, { en: 'The Ring', pt: 'O Anel' });
  L('lm_garage', 'garage', 3600, 2800, { en: 'Your Lock-Up', pt: 'Seu Galpão' }, 'g_lockup');
  L('lm_dealer', 'dealer', 5240, 2800, { en: 'Vale Motors', pt: 'Vale Motors' });
  L('lm_view_pass', 'viewpoint', 3200, 480, { en: 'Corran Viewpoint', pt: 'Mirante de Corran' });
  L('lm_view_mole', 'viewpoint', 9800, 7300, { en: 'Breakwater End', pt: 'Ponta do Quebra-mar' });
  L('lm_secret_yard', 'secret', 2950, 4550, { en: 'The Old Yard', pt: 'O Pátio Velho' });
}

// =========================================================================
// Routes
// =========================================================================

/** A* over the junction graph. Returns junction ids inclusive of both ends. */
export function findPath(city, fromId, toId) {
  const start = city.junctions.get(fromId);
  const goal = city.junctions.get(toId);
  if (!start || !goal) return null;
  if (fromId === toId) return [fromId];

  const open = [fromId];
  const came = new Map();
  const g = new Map([[fromId, 0]]);
  const f = new Map([[fromId, dist(start.x, start.y, goal.x, goal.y)]]);
  const closed = new Set();

  while (open.length) {
    let bestI = 0;
    for (let i = 1; i < open.length; i++) if ((f.get(open[i]) ?? Infinity) < (f.get(open[bestI]) ?? Infinity)) bestI = i;
    const current = open.splice(bestI, 1)[0];
    if (current === toId) {
      const path = [current];
      let node = current;
      while (came.has(node)) { node = came.get(node); path.unshift(node); }
      return path;
    }
    closed.add(current);
    const j = city.junctions.get(current);
    if (!j) continue;
    for (const roadId of j.roads) {
      const r = city.road(roadId);
      if (!r) continue;
      const other = r.a === current ? r.b : r.a;
      if (closed.has(other)) continue;
      const tentative = (g.get(current) ?? Infinity) + r.length;
      if (tentative >= (g.get(other) ?? Infinity)) continue;
      came.set(other, current);
      g.set(other, tentative);
      const oj = city.junctions.get(other);
      f.set(other, tentative + dist(oj.x, oj.y, goal.x, goal.y));
      if (!open.includes(other)) open.push(other);
    }
  }
  return null;
}

function directRoad(city, aId, bId) {
  const a = city.junctions.get(aId);
  if (!a) return null;
  for (const id of a.roads) {
    const r = city.road(id);
    if (!r) continue;
    if ((r.a === aId && r.b === bId) || (r.b === aId && r.a === bId)) return id;
  }
  return null;
}

/**
 * Strips out-and-back excursions from a junction chain.
 *
 * Chaining A* legs through a waypoint list can send the route down a spur and
 * straight back up it, which leaves a 180-degree cusp in the centreline. No
 * corner radius can round that, the speed profile drops to walking pace, and
 * every car in the race parks itself there. A spur shows up as a junction
 * whose two neighbours are the same junction.
 */
function removeSpurs(chainIds, closed) {
  for (let guard = 0; guard < 256; guard++) {
    let changed = false;
    for (let i = 1; i + 1 < chainIds.length; i++) {
      if (chainIds[i - 1] === chainIds[i + 1]) { chainIds.splice(i, 2); changed = true; break; }
    }
    if (!changed && closed && chainIds.length > 4 && chainIds[1] === chainIds[chainIds.length - 2]) {
      chainIds.shift();
      chainIds[chainIds.length - 1] = chainIds[0];
      changed = true;
    }
    if (!changed) break;
  }
  return chainIds;
}

/**
 * Moves a closed layout's seam off the junction it starts on.
 *
 * The fillet pass rounds interior vertices only, so whichever vertex a loop
 * starts and ends on keeps its raw right angle — putting an unroundable kink
 * exactly on the start/finish line, where every car on every lap then has to
 * slow to walking pace.
 */
function reseamClosed(raw) {
  const n = raw.length;
  if (n < 5) return raw;
  const ring = raw.slice(0, n - 1);
  const a = ring[0];
  const b = ring[1];
  if (dist(a.x, a.y, b.x, b.y) < 12) return raw;
  const seam = { ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, elevation: (a.elevation + b.elevation) / 2 };
  return [seam, ...ring.slice(1), ring[0], { ...seam }];
}

/** Rounds off the right angles where two streets meet. */
function filletCorners(raw) {
  if (raw.length < 3) return raw;
  const out = [raw[0]];
  for (let i = 1; i + 1 < raw.length; i++) {
    const a = raw[i - 1], p = raw[i], b = raw[i + 1];
    const v1x = a.x - p.x, v1y = a.y - p.y;
    const v2x = b.x - p.x, v2y = b.y - p.y;
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    if (l1 < 1 || l2 < 1) { out.push(p); continue; }
    const d1x = v1x / l1, d1y = v1y / l1;
    const d2x = v2x / l2, d2y = v2y / l2;
    const theta = Math.acos(clamp(d1x * d2x + d1y * d2y, -1, 1));
    if (theta > Math.PI - 0.28) { out.push(p); continue; }
    const radius = Math.min(Math.max(p.half, a.half, b.half) * 1.05, l1 * 0.4, l2 * 0.4);
    if (radius < 6) { out.push(p); continue; }
    const tangent = Math.min(radius / Math.tan(theta / 2), l1 * 0.45, l2 * 0.45);
    const p1x = p.x + d1x * tangent, p1y = p.y + d1y * tangent;
    const p2x = p.x + d2x * tangent, p2y = p.y + d2y * tangent;
    const steps = clamp(Math.round((Math.PI - theta) * 7), 3, 12);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, mt = 1 - t;
      out.push({
        x: mt * mt * p1x + 2 * mt * t * p.x + t * t * p2x,
        y: mt * mt * p1y + 2 * mt * t * p.y + t * t * p2y,
        half: p.half,
        surface: t < 0.5 ? a.surface : b.surface,
        edge: p.edge,
        bumpiness: p.bumpiness,
        elevation: lerp(a.elevation, b.elevation, t),
        roadSlot: t < 0.5 ? a.roadSlot : b.roadSlot,
      });
    }
  }
  out.push(raw[raw.length - 1]);
  return out;
}

/** Tightest corner radius a route may contain, in world pixels. */
// A 90-degree city junction taken at its kerb is a 12 metre radius, which
// is a 39 km/h corner however good the car is: a field of racing cars would
// spend the whole event crawling round them. The roads here are wide, so
// the corners are eased to something that can be driven at racing speed
// while still fitting inside the carriageway.
const MIN_CORNER_RADIUS = 220;

/**
 * Eases corners tighter than any car could take.
 *
 * Runs on the uniformly resampled centreline, where every step is the same
 * length and the turn angle at a point therefore is its curvature. Points
 * over the limit are eased toward the midpoint of their neighbours and the
 * excess diffuses outward into a real arc. Displacement is capped against the
 * road's half-width, so a corner is rounded using the carriageway that was
 * actually drawn and never cuts through a building.
 */
function relaxTightCorners(x, y, half, closed) {
  const n = x.length;
  if (n < 6) return;
  const ox = Float64Array.from(x);
  const oy = Float64Array.from(y);
  const limit = 1 / MIN_CORNER_RADIUS;
  for (let pass = 0; pass < 60; pass++) {
    let worst = 0;
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) continue;
      const ip = closed ? (i - 1 + n) % n : i - 1;
      const inx = closed ? (i + 1) % n : i + 1;
      const v1x = x[i] - x[ip], v1y = y[i] - y[ip];
      const v2x = x[inx] - x[i], v2y = y[inx] - y[i];
      const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
      if (l1 < 0.05 || l2 < 0.05) continue;
      const turn = Math.abs(wrapAngle(Math.atan2(v2y, v2x) - Math.atan2(v1y, v1x)));
      const curv = turn / ((l1 + l2) * 0.5);
      if (curv <= limit) continue;
      if (curv > worst) worst = curv;
      const ease = clamp((curv / limit - 1) * 0.3, 0.03, 0.45);
      const mx = (x[ip] + x[inx]) * 0.5;
      const my = (y[ip] + y[inx]) * 0.5;
      let nx = x[i] + (mx - x[i]) * ease;
      let ny = y[i] + (my - y[i]) * ease;
      // A point may be eased anywhere within the carriageway it started on
      // the centreline of. Capping it at a fraction of that leaves real
      // junction corners untouched, and a corner nobody can take is worse
      // than a corner that uses the width of the road it is on.
      const room = Math.max(10, half[i] * 0.95);
      const dx = nx - ox[i], dy = ny - oy[i];
      const d = Math.hypot(dx, dy);
      if (d > room) { nx = ox[i] + (dx / d) * room; ny = oy[i] + (dy / d) * room; }
      x[i] = nx; y[i] = ny;
    }
    if (worst <= limit) break;
  }
}

/** Builds a drivable route through a list of waypoint junctions. */
export function buildRoute(city, junctionIds, closed) {
  const problems = [];
  if (junctionIds.length < 2) return { route: null, problems: ['a route needs two junctions'] };
  for (const id of junctionIds) if (!city.junctions.has(id)) problems.push(`unknown junction "${id}"`);
  if (problems.length) return { route: null, problems };

  const chainIds = [junctionIds[0]];
  const wrapped = closed ? [...junctionIds, junctionIds[0]] : junctionIds;
  for (let i = 0; i + 1 < wrapped.length; i++) {
    const a = wrapped[i], b = wrapped[i + 1];
    if (directRoad(city, a, b)) { chainIds.push(b); continue; }
    const path = findPath(city, a, b);
    if (!path) return { route: null, problems: [`no path from "${a}" to "${b}"`] };
    for (let k = 1; k < path.length; k++) chainIds.push(path[k]);
  }
  removeSpurs(chainIds, closed);
  if (chainIds.length < 2) return { route: null, problems: ['the waypoints collapsed'] };

  const raw = [];
  const roadIds = [];
  for (let i = 0; i + 1 < chainIds.length; i++) {
    const aId = chainIds[i], bId = chainIds[i + 1];
    const rid = directRoad(city, aId, bId);
    if (!rid) return { route: null, problems: [`chain break between "${aId}" and "${bId}"`] };
    const r = city.road(rid);
    const slot = roadIds.length;
    roadIds.push(rid);
    const forward = r.a === aId;
    const ja = city.junctions.get(r.a);
    const jb = city.junctions.get(r.b);
    const pts = forward ? r.points : [...r.points].reverse();
    const startIdx = raw.length === 0 ? 0 : 1;
    for (let k = startIdx; k < pts.length; k++) {
      const t = k / Math.max(1, pts.length - 1);
      const tt = forward ? t : 1 - t;
      raw.push({
        x: pts[k].x, y: pts[k].y, half: r.half, surface: r.surface, edge: r.edge,
        bumpiness: r.bumpiness, elevation: lerp(ja.elevation, jb.elevation, tt), roadSlot: slot,
      });
    }
  }
  if (raw.length < 3) return { route: null, problems: ['too few points'] };

  let poly = raw;
  if (closed) {
    const first = poly[0], last = poly[poly.length - 1];
    if (dist(first.x, first.y, last.x, last.y) > 8) poly.push({ ...first });
    poly = reseamClosed(poly);
  }
  const route = resample(filletCorners(poly), roadIds, chainIds, closed);
  if (!route) return { route: null, problems: ['resampling failed'] };
  return { route, problems };
}

function resample(raw, roadIds, chainIds, closed) {
  const cum = [0];
  for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + dist(raw[i - 1].x, raw[i - 1].y, raw[i].x, raw[i].y));
  const total = cum[cum.length - 1];
  if (total < SAMPLE_SPACING * 4) return null;

  const count = Math.max(8, Math.round(total / SAMPLE_SPACING));
  const step = total / count;
  const n = closed ? count : count + 1;

  const x = new Float32Array(n), y = new Float32Array(n), half = new Float32Array(n);
  const elevation = new Float32Array(n), bumpiness = new Float32Array(n);
  const roadOf = new Int32Array(n), arc = new Float32Array(n);
  const surfaceIds = new Array(n), edges = new Array(n);

  let cursor = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.min(total, i * step);
    while (cursor + 1 < cum.length && cum[cursor + 1] < s) cursor++;
    const a = raw[cursor];
    const b = raw[Math.min(raw.length - 1, cursor + 1)];
    const segLen = Math.max(0.0001, cum[Math.min(cum.length - 1, cursor + 1)] - cum[cursor]);
    const k = clamp((s - cum[cursor]) / segLen, 0, 1);
    x[i] = a.x + (b.x - a.x) * k;
    y[i] = a.y + (b.y - a.y) * k;
    const src = k < 0.5 ? a : b;
    half[i] = src.half;
    surfaceIds[i] = src.surface;
    edges[i] = src.edge;
    bumpiness[i] = src.bumpiness;
    elevation[i] = a.elevation + (b.elevation - a.elevation) * k;
    roadOf[i] = src.roadSlot;
  }

  relaxTightCorners(x, y, half, closed);
  arc[0] = 0;
  for (let i = 1; i < n; i++) arc[i] = arc[i - 1] + dist(x[i - 1], y[i - 1], x[i], y[i]);
  const length = closed ? arc[n - 1] + dist(x[n - 1], y[n - 1], x[0], y[0]) : arc[n - 1];

  const heading = new Float32Array(n), curvature = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ip = closed ? (i - 1 + n) % n : Math.max(0, i - 1);
    const inx = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
    heading[i] = Math.atan2(y[inx] - y[ip], x[inx] - x[ip]);
  }
  for (let i = 0; i < n; i++) {
    const ip = closed ? (i - 1 + n) % n : Math.max(0, i - 1);
    const inx = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
    const dTheta = wrapAngle(heading[inx] - heading[ip]);
    const ds = dist(x[ip], y[ip], x[inx], y[inx]) || step * 2;
    curvature[i] = dTheta / ds;
  }
  smooth(curvature, closed, 2);

  let loose = 0, absCurv = 0, longest = 0, run = 0, climb = 0;
  for (let i = 0; i < n; i++) {
    const surf = surfaceIds[i];
    if (surf === 'dirt' || surf === 'gravel' || surf === 'sand' || surf === 'grass') loose++;
    absCurv += Math.abs(curvature[i]);
    if (Math.abs(curvature[i]) < 0.0004) { run += step; if (run > longest) longest = run; } else run = 0;
    if (i > 0) climb += Math.max(0, elevation[i] - elevation[i - 1]);
  }

  return {
    junctions: chainIds, roadIds, closed, count: n, length,
    x, y, heading, curvature, half, elevation, bumpiness, surfaceIds, edges, roadOf, arc,
    looseShare: loose / n,
    technical: absCurv / (length / PX_PER_M),
    longestStraight: longest / PX_PER_M,
    climb: climb / PX_PER_M,
  };
}

function smooth(arr, closed, passes) {
  const n = arr.length;
  const tmp = new Float32Array(n);
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < n; i++) {
      const ip = closed ? (i - 1 + n) % n : Math.max(0, i - 1);
      const inx = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
      tmp[i] = (arr[ip] + arr[i] * 2 + arr[inx]) / 4;
    }
    arr.set(tmp);
  }
}

// ------------------------------------------------------------- racing line

/**
 * A racing line as a lateral offset per sample. Built by pulling the line
 * toward the inside of each corner and then smoothing, which produces the
 * out-in-out shape without any search.
 */
export function computeRacingLine(route, opts = {}) {
  const n = route.count;
  const aggression = clamp01(opts.aggression ?? 0.85);
  const bias = opts.bias ?? 0;
  const out = new Float32Array(n);
  const look = Math.max(2, Math.round(260 / SAMPLE_SPACING));
  for (let i = 0; i < n; i++) {
    // Average the curvature over a corner's length, not one sample.
    let c = 0;
    for (let k = -look; k <= look; k++) {
      const j = route.closed ? (i + k + n * 2) % n : clamp(i + k, 0, n - 1);
      c += route.curvature[j] * (1 - Math.abs(k) / (look + 1));
    }
    c /= look;
    const room = route.half[i] * 0.78;
    out[i] = clamp(-Math.sign(c) * Math.min(1, Math.abs(c) * 3400) * room * aggression + bias * room * 0.4, -room, room);
  }
  smooth(out, route.closed, 6);
  return out;
}

export function offsetPoint(route, i, offset, into) {
  const h = route.heading[i];
  into.x = route.x[i] + Math.sin(h) * offset;
  into.y = route.y[i] - Math.cos(h) * offset;
  return into;
}

/**
 * Maximum speed at every sample, from a backward braking pass and a forward
 * acceleration pass over the cornering limit. The AI drives to this and the
 * par time is integrated from it, so both agree about what is possible.
 */
export function computeSpeedProfile(route, line, p) {
  const n = route.count;
  const v = new Float32Array(n);
  const tmp = { x: 0, y: 0 };
  const px = new Float32Array(n), py = new Float32Array(n);
  for (let i = 0; i < n; i++) { offsetPoint(route, i, line[i], tmp); px[i] = tmp.x; py[i] = tmp.y; }

  // Cornering limit from the curvature of the line itself.
  for (let i = 0; i < n; i++) {
    const ip = route.closed ? (i - 1 + n) % n : Math.max(0, i - 1);
    const inx = route.closed ? (i + 1) % n : Math.min(n - 1, i + 1);
    const h0 = Math.atan2(py[i] - py[ip], px[i] - px[ip]);
    const h1 = Math.atan2(py[inx] - py[i], px[inx] - px[i]);
    const ds = (dist(px[ip], py[ip], px[i], py[i]) + dist(px[i], py[i], px[inx], py[inx])) / PX_PER_M;
    const curv = Math.abs(wrapAngle(h1 - h0)) / Math.max(0.5, ds);
    const grip = p.grip * (SURF_GRIP[route.surfaceIds[i]] ?? 1);
    if (curv < 1e-5) { v[i] = p.topSpeed; continue; }
    // Downforce raises the limit with speed, so solve for it rather than
    // assuming a fixed grip.
    let lo = 2, hi = p.topSpeed;
    for (let k = 0; k < 18; k++) {
      const mid = (lo + hi) / 2;
      const lat = (grip * 9.81 + p.downforcePerKg * mid * mid) / curv;
      if (mid * mid <= lat) lo = mid; else hi = mid;
    }
    v[i] = Math.min(p.topSpeed, lo * p.commitment);
  }

  const stepM = (route.length / n) / PX_PER_M;
  // Backward: never arrive at a corner faster than you can brake from.
  for (let pass = 0; pass < (route.closed ? 2 : 1); pass++) {
    for (let k = n - 1; k >= 0; k--) {
      const i = k;
      const inx = route.closed ? (i + 1) % n : Math.min(n - 1, i + 1);
      const limit = Math.sqrt(v[inx] * v[inx] + 2 * p.brake * stepM);
      if (v[i] > limit) v[i] = limit;
    }
  }
  // Forward: never leave a corner faster than you can accelerate to.
  for (let pass = 0; pass < (route.closed ? 2 : 1); pass++) {
    for (let i = 0; i < n; i++) {
      const ip = route.closed ? (i - 1 + n) % n : Math.max(0, i - 1);
      const limit = Math.sqrt(v[ip] * v[ip] + 2 * p.accel * stepM);
      if (v[i] > limit) v[i] = limit;
    }
  }
  for (let i = 0; i < n; i++) v[i] = Math.max(3, v[i]);
  return v;
}

const SURF_GRIP = { asphalt: 1, asphaltWorn: 0.93, concrete: 0.96, cobble: 0.85, dirt: 0.74, gravel: 0.7, grass: 0.56, sand: 0.5, metal: 0.88 };

/** Nearest route sample to a point, searched in a window around a hint. */
/**
 * The sample a car is at, searched outwards from where it was last frame.
 *
 * The window has to stay small. On a tight city loop the far side of a block
 * is only a few metres away in a straight line, so a wide search happily
 * snaps a car to the opposite carriageway — which reads as an enormous jump
 * in progress and hands out checkpoints nobody drove to. A car covers about
 * one sample per frame at racing speed, so a handful either side is plenty;
 * the search widens only when the car is genuinely nowhere near the route.
 */
export function nearestSample(route, px, py, hint, window = 12) {
  const n = route.count;
  const scan = (w) => {
    let best = hint, bestD = Infinity;
    for (let k = -w; k <= w; k++) {
      const i = route.closed ? ((hint + k) % n + n) % n : clamp(hint + k, 0, n - 1);
      const d = (route.x[i] - px) ** 2 + (route.y[i] - py) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { best, bestD };
  };
  const near = scan(window);
  // Within a road's width of the route: the local answer is the right one.
  if (near.bestD < (route.half[near.best] * 2.5) ** 2) return near.best;
  // Properly lost — off the route entirely — so look across the whole thing.
  let best = near.best, bestD = near.bestD;
  for (let i = 0; i < n; i++) {
    const d = (route.x[i] - px) ** 2 + (route.y[i] - py) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function lateralOffset(route, i, px, py) {
  const h = route.heading[i];
  return (px - route.x[i]) * Math.sin(h) - (py - route.y[i]) * Math.cos(h);
}

export function alongTrack(route, i, px, py) {
  const h = route.heading[i];
  return route.arc[i] + (px - route.x[i]) * Math.cos(h) + (py - route.y[i]) * Math.sin(h);
}

export function lookAheadCurvature(route, i, metres) {
  const n = route.count;
  const steps = Math.max(1, Math.round((metres * PX_PER_M) / SAMPLE_SPACING));
  let worst = 0;
  for (let k = 0; k <= steps; k++) {
    const j = route.closed ? (i + k) % n : Math.min(n - 1, i + k);
    if (Math.abs(route.curvature[j]) > Math.abs(worst)) worst = route.curvature[j];
  }
  return worst;
}

export { TAU, clamp as _clamp };
