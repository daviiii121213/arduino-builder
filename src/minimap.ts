/**
 * The circuit, drawn small. The same picture serves the menu's circuit picker
 * and the live map in the race HUD, so a player sees one shape in both places.
 *
 * Maps are pure functions of the circuit and the size asked for, so they are
 * drawn once and kept: a race asks for the same map every frame.
 */
import { makeCanvas, ctx2d, rng } from './pixel';
import type { Vec } from './math';
import type { Track } from './tracks';

const INK = '#0d1014';
const BONE = '#f2f0e8';

export interface TrackMap {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  /** World to map: mapX = ox + worldX * scale. */
  ox: number;
  oy: number;
  scale: number;
}

const cache = new Map<string, TrackMap>();

/** Where a car standing at `world` belongs on the map, in map pixels. */
export function mapPos(map: TrackMap, world: Vec): Vec {
  return { x: map.ox + world.x * map.scale, y: map.oy + world.y * map.scale };
}

export interface MapOptions {
  /** Margin kept clear around the ribbon: generous in the menu, tight in the HUD. */
  pad?: number;
  /** Stippled grass behind the circuit; off leaves the map transparent. */
  grass?: boolean;
  /** Width of the racing surface in map pixels: a road in the menu, a line in the HUD. */
  road?: number;
}

/**
 * The circuit as a small picture: stippled grass, the ribbon of track and the
 * start/finish line.
 */
export function trackMap(track: Track, w: number, h: number, opts: MapOptions = {}): TrackMap {
  const pad = opts.pad ?? 10;
  const grass = opts.grass ?? true;
  const road = Math.max(2, Math.round(opts.road ?? 5));
  const key = `${track.def.id}:${w}x${h}:${pad}:${grass ? 1 : 0}:${road}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const cv = makeCanvas(w, h);
  const g = ctx2d(cv);
  const theme = track.def.theme;
  const rect = (x: number, y: number, rw: number, rh: number, color: string): void => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(rw), Math.round(rh));
  };

  if (grass) {
    rect(0, 0, w, h, INK);
    rect(1, 1, w - 2, h - 2, theme.grass.dark);

    // The same treatment the real grass gets, in miniature: broad tonal
    // blotches first, then a light stipple, so the map is a little picture of
    // the place rather than a flat swatch. Seeded, so a circuit always draws
    // the same map.
    const rand = rng(track.def.decorSeed);
    for (let i = 0; i < Math.max(4, Math.round((w * h) / 900)); i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const r = 3 + rand() * Math.max(4, Math.min(w, h) * 0.12);
      const tone = rand() < 0.5 ? theme.grass.base : theme.grass.deep;
      for (let y = -r; y <= r; y++) {
        for (let x = -r; x <= r; x++) {
          const d = Math.hypot(x, y);
          if (d > r || rand() < d / r) continue;
          const px = Math.round(cx + x);
          const py = Math.round(cy + y);
          if (px < 1 || py < 1 || px > w - 2 || py > h - 2) continue;
          rect(px, py, 1, 1, tone);
        }
      }
    }
    for (let i = 0; i < (w * h) / 44; i++) {
      const px = 1 + Math.floor(rand() * (w - 2));
      const py = 1 + Math.floor(rand() * (h - 2));
      rect(px, py, 1, 1, rand() < 0.5 ? theme.grass.light : theme.grass.deep);
    }
  } else {
    g.clearRect(0, 0, w, h);
  }

  const scale = Math.min((w - pad * 2) / track.def.worldW, (h - pad * 2) / track.def.worldH);
  const ox = (w - track.def.worldW * scale) / 2;
  const oy = (h - track.def.worldH * scale) / 2;
  const at = (i: number): Vec => {
    const p = track.wp(i);
    return { x: ox + p.x * scale, y: oy + p.y * scale };
  };

  g.lineJoin = 'round';
  g.lineCap = 'round';
  const trace = (width: number, color: string): void => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (let i = 0; i <= track.count; i++) {
      const p = at(i);
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
    g.closePath();
    g.stroke();
  };
  trace(road + 4, INK);
  trace(road + 2, theme.shoulder);
  trace(road, theme.surface.base);
  // The painted edge, where the circuit has one, catches the eye the way it
  // does on the track itself.
  if (theme.edgeLine && road >= 5) trace(road - 2, theme.surface.light);

  // Start/finish marker on the line itself.
  const start = at(0);
  const nx = Math.round(start.x);
  const ny = Math.round(start.y);
  const tile = Math.max(1, Math.round(road / 2.5));
  for (let i = 0; i < 4; i++) {
    rect(nx - tile * 2 + i * tile, ny - tile - 1, tile, tile + 1, i % 2 === 0 ? BONE : INK);
    rect(nx - tile * 2 + i * tile, ny, tile, tile + 1, i % 2 === 0 ? INK : BONE);
  }

  const map: TrackMap = { canvas: cv, w, h, ox, oy, scale };
  cache.set(key, map);
  return map;
}
