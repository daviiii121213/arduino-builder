/** Small helpers for building pixel art at runtime: no external assets. */

/** Deterministic PRNG (mulberry32) so textures look identical every run. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Palette = Record<string, string | null>;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas context unavailable');
  g.imageSmoothingEnabled = false;
  return g;
}

/**
 * Turns a hand-drawn character map into a sprite canvas, one char = one pixel.
 * '.' (and any char missing from the palette) is transparent.
 */
export function spriteFromMap(map: string[], palette: Palette): HTMLCanvasElement {
  const h = map.length;
  const w = map.reduce((m, row) => Math.max(m, row.length), 0);
  const cv = makeCanvas(w, h);
  const g = ctx2d(cv);
  for (let y = 0; y < h; y++) {
    const row = map[y];
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (!color) continue;
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
  }
  return cv;
}

/** Seamless speckled ground texture: flat base colour plus scattered pixels. */
export function noiseTile(
  size: number,
  base: string,
  specks: Array<{ color: string; density: number }>,
  seed: number,
): HTMLCanvasElement {
  const cv = makeCanvas(size, size);
  const g = ctx2d(cv);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const rand = rng(seed);
  for (const s of specks) {
    g.fillStyle = s.color;
    const count = Math.round(size * size * s.density);
    for (let i = 0; i < count; i++) {
      g.fillRect(Math.floor(rand() * size), Math.floor(rand() * size), 1, 1);
    }
  }
  return cv;
}

export interface GrassColors {
  base: string;
  light: string;
  dark: string;
  deep: string;
  tuft: string;
}

/** Grass tile with little tufts so the field is not a flat colour field. */
export function grassTile(seed: number, colors: GrassColors): HTMLCanvasElement {
  // Grass is mostly flat colour with a handful of deliberate blades: a field of
  // single random pixels reads as television static, not as a lawn.
  // A wide tile: at 48 the repeat shows up as a grid once a whole field of it
  // is on screen.
  const size = 96;
  const cv = makeCanvas(size, size);
  const g = ctx2d(cv);
  g.fillStyle = colors.base;
  g.fillRect(0, 0, size, size);
  const rand = rng(seed);

  // Broad, soft blotches of a neighbouring tone, dithered at the edge.
  for (let i = 0; i < 14; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 6 + rand() * 10;
    g.fillStyle = rand() < 0.5 ? colors.light : colors.dark;
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d > r || rand() < d / r) continue;
        g.fillRect(Math.round(cx + x + size) % size, Math.round(cy + y + size) % size, 1, 1);
      }
    }
  }

  // Blades, drawn as little three-pixel hooks and grouped in twos and threes
  // the way grass actually grows.
  const blade = (bx: number, by: number, colour: string): void => {
    g.fillStyle = colour;
    const px = (x: number, y: number): void =>
      g.fillRect(((x % size) + size) % size, ((y % size) + size) % size, 1, 1);
    px(bx, by);
    px(bx, by + 1);
    px(rand() < 0.5 ? bx - 1 : bx + 1, by + 1);
  };
  for (let i = 0; i < 34; i++) {
    const bx = Math.floor(rand() * size);
    const by = Math.floor(rand() * size);
    const n = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      blade(
        bx + Math.floor(rand() * 5) - 2,
        by + Math.floor(rand() * 5) - 2,
        rand() < 0.6 ? colors.tuft : colors.deep,
      );
    }
  }

  // A thin scatter of dry stalks to break up the flat.
  g.fillStyle = colors.deep;
  for (let i = 0; i < 56; i++) {
    g.fillRect(Math.floor(rand() * size), Math.floor(rand() * size), 1, 1);
  }
  return cv;
}

export function makePattern(tile: HTMLCanvasElement, g: CanvasRenderingContext2D): CanvasPattern {
  const p = g.createPattern(tile, 'repeat');
  if (!p) throw new Error('failed to create pattern');
  return p;
}
