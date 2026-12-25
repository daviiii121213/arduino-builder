// The bitmap typeface.
//
// One hand-drawn 5x6 face on a 5x9 cell: rows 0-1 hold accents, rows 2-7 the
// letter, row 8 a descender. Portuguese needs the accents, so they are drawn
// as marks composed onto the base letter rather than as separate glyphs, which
// keeps the table small and guarantees Á and A line up.
//
// Glyphs are baked once per (font, colour) into an atlas canvas; drawing text
// is then one blit per character.

import { PixelBuffer, makeCanvas } from './pixel.js';

const CAPS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#'],
  B: ['####.', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#..##', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '.#.#.', '#...#'],
  Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#####'],
};

const DIGITS = {
  0: ['.###.', '#...#', '#..##', '##..#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.'],
  5: ['#####', '#....', '####.', '....#', '#...#', '.###.'],
  6: ['..##.', '.#...', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '..#..', '..#..'],
  8: ['.###.', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '.##..'],
};

/** Lowercase: `top` is the first row used, 8 means it descends. */
const LOWER = {
  a: { top: 4, rows: ['.###.', '....#', '.####', '#...#', '.####'] },
  b: { top: 2, rows: ['#....', '#....', '####.', '#...#', '#...#', '####.'] },
  c: { top: 4, rows: ['.####', '#....', '#....', '#....', '.####'] },
  d: { top: 2, rows: ['....#', '....#', '.####', '#...#', '#...#', '.####'] },
  e: { top: 4, rows: ['.###.', '#...#', '#####', '#....', '.####'] },
  f: { top: 2, rows: ['..##.', '.#...', '####.', '.#...', '.#...', '.#...'] },
  g: { top: 4, rows: ['.####', '#...#', '.####', '....#', '####.'], desc: true },
  h: { top: 2, rows: ['#....', '#....', '####.', '#...#', '#...#', '#...#'] },
  i: { top: 2, rows: ['..#..', '.....', '.##..', '..#..', '..#..', '.###.'] },
  j: { top: 2, rows: ['...#.', '.....', '..##.', '...#.', '...#.', '##..'], desc: true },
  k: { top: 2, rows: ['#....', '#....', '#..#.', '###..', '#.#..', '#..#.'] },
  l: { top: 2, rows: ['.##..', '..#..', '..#..', '..#..', '..#..', '.###.'] },
  m: { top: 4, rows: ['##.#.', '#.#.#', '#.#.#', '#...#', '#...#'] },
  n: { top: 4, rows: ['####.', '#...#', '#...#', '#...#', '#...#'] },
  o: { top: 4, rows: ['.###.', '#...#', '#...#', '#...#', '.###.'] },
  p: { top: 4, rows: ['####.', '#...#', '####.', '#....', '#....'], desc: true },
  q: { top: 4, rows: ['.####', '#...#', '.####', '....#', '....#'], desc: true },
  r: { top: 4, rows: ['#.##.', '##...', '#....', '#....', '#....'] },
  s: { top: 4, rows: ['.####', '#....', '.###.', '....#', '####.'] },
  t: { top: 2, rows: ['.#...', '.#...', '####.', '.#...', '.#...', '..##.'] },
  u: { top: 4, rows: ['#...#', '#...#', '#...#', '#...#', '.####'] },
  v: { top: 4, rows: ['#...#', '#...#', '#...#', '.#.#.', '..#..'] },
  w: { top: 4, rows: ['#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'] },
  x: { top: 4, rows: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'] },
  y: { top: 4, rows: ['#...#', '#...#', '.####', '....#', '####.'], desc: true },
  z: { top: 4, rows: ['#####', '...#.', '..#..', '.#...', '#####'] },
};

const PUNCT = {
  ' ': { top: 2, rows: ['.....'], w: 3 },
  '.': { top: 7, rows: ['..#..'] },
  ',': { top: 7, rows: ['..#..', '.#...'], desc: true },
  ':': { top: 3, rows: ['..#..', '.....', '.....', '..#..'] },
  ';': { top: 3, rows: ['..#..', '.....', '.....', '..#..', '.#...'], desc: true },
  '!': { top: 2, rows: ['..#..', '..#..', '..#..', '..#..', '.....', '..#..'] },
  '?': { top: 2, rows: ['.###.', '#...#', '...#.', '..#..', '.....', '..#..'] },
  "'": { top: 2, rows: ['..#..', '..#..'] },
  '"': { top: 2, rows: ['.#.#.', '.#.#.'] },
  '-': { top: 4, rows: ['.....', '####.'] },
  '+': { top: 3, rows: ['..#..', '..#..', '#####', '..#..', '..#..'] },
  '=': { top: 4, rows: ['#####', '.....', '#####'] },
  '&': { top: 2, rows: ['.##..', '#..#.', '.##..', '#..#.', '#...#', '.###.'] },
  '\u2014': { top: 4, rows: ['.....', '#####'] },
  '\u2019': { top: 2, rows: ['..##.', '...#.'] },
  '{': { top: 2, rows: ['...##', '..#..', '.##..', '..#..', '..#..', '...##'] },
  '}': { top: 2, rows: ['##...', '..#..', '..##.', '..#..', '..#..', '##...'] },
  '/': { top: 2, rows: ['....#', '...#.', '..#..', '..#..', '.#...', '#....'] },
  '\\': { top: 2, rows: ['#....', '.#...', '..#..', '..#..', '...#.', '....#'] },
  '(': { top: 2, rows: ['..##.', '.#...', '.#...', '.#...', '.#...', '..##.'] },
  ')': { top: 2, rows: ['.##..', '...#.', '...#.', '...#.', '...#.', '.##..'] },
  '[': { top: 2, rows: ['.###.', '.#...', '.#...', '.#...', '.#...', '.###.'] },
  ']': { top: 2, rows: ['.###.', '...#.', '...#.', '...#.', '...#.', '.###.'] },
  '<': { top: 2, rows: ['...#.', '..#..', '.#...', '..#..', '...#.'] },
  '>': { top: 2, rows: ['.#...', '..#..', '...#.', '..#..', '.#...'] },
  '%': { top: 2, rows: ['##..#', '##.#.', '..#..', '.#.##', '#..##'] },
  '*': { top: 2, rows: ['#.#.#', '.###.', '#####', '.###.', '#.#.#'] },
  '#': { top: 2, rows: ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'] },
  '·': { top: 4, rows: ['.....', '..#..'] },
  '°': { top: 2, rows: ['.##..', '.##..'] },
  '_': { top: 7, rows: ['#####'] },
  '|': { top: 2, rows: ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..'] },
};

/** Accent marks, drawn in the two rows above a letter. */
const ACCENTS = {
  acute: ['...#.', '..#..'],
  grave: ['.#...', '..#..'],
  circ: ['..#..', '.#.#.'],
  tilde: ['.##.#', '#..#.'],
  diaer: ['.#.#.', '.....'],
};

/** Accented letters, as base + mark, plus the two that are not marks. */
const ACCENTED = {
  'Á': ['A', 'acute'], 'À': ['A', 'grave'], 'Â': ['A', 'circ'], 'Ã': ['A', 'tilde'], 'Ä': ['A', 'diaer'],
  'É': ['E', 'acute'], 'Ê': ['E', 'circ'], 'È': ['E', 'grave'],
  'Í': ['I', 'acute'], 'Î': ['I', 'circ'],
  'Ó': ['O', 'acute'], 'Ô': ['O', 'circ'], 'Õ': ['O', 'tilde'], 'Ö': ['O', 'diaer'],
  'Ú': ['U', 'acute'], 'Û': ['U', 'circ'], 'Ü': ['U', 'diaer'],
  'á': ['a', 'acute'], 'à': ['a', 'grave'], 'â': ['a', 'circ'], 'ã': ['a', 'tilde'],
  'é': ['e', 'acute'], 'ê': ['e', 'circ'], 'è': ['e', 'grave'],
  'í': ['i', 'acute'], 'î': ['i', 'circ'],
  'ó': ['o', 'acute'], 'ô': ['o', 'circ'], 'õ': ['o', 'tilde'],
  'ú': ['u', 'acute'], 'û': ['u', 'circ'], 'ü': ['u', 'diaer'],
};


/**
 * The small face.
 *
 * Squeezing the big face down never worked — the rows that carry a letter's
 * identity are exactly the ones a proportional squash throws away. This is a
 * separate 3x5 table, drawn to be read at label size. It is uppercase only;
 * lowercase borrows the capital, which is right for an interface that is
 * uppercase anyway, and accents become a single mark on the row above.
 */
const TINY = {
  '&': ['##.', '#..', '##.', '#.#', '###'],
  '\u2014': ['...', '...', '###', '...', '...'],
  '\u2019': ['.#.', '.#.', '...', '...', '...'],
  '{': ['.##', '.#.', '##.', '.#.', '.##'],
  '}': ['##.', '.#.', '.##', '.#.', '##.'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'], D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'], J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'], N: ['#.#', '###', '###', '###', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'], P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '.#.'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  0: ['.#.', '#.#', '#.#', '#.#', '.#.'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'],
  4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '.#.'], 7: ['###', '..#', '.#.', '.#.', '.#.'],
  8: ['.#.', '#.#', '.#.', '#.#', '.#.'], 9: ['.#.', '#.#', '###', '..#', '##.'],
  ' ': ['..', '..', '..', '..', '..'],
  '.': ['...', '...', '...', '...', '.#.'], ',': ['...', '...', '...', '.#.', '#..'],
  ':': ['...', '.#.', '...', '.#.', '...'], ';': ['...', '.#.', '...', '.#.', '#..'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'], '?': ['##.', '..#', '.#.', '...', '.#.'],
  '-': ['...', '...', '###', '...', '...'], '+': ['...', '.#.', '###', '.#.', '...'],
  '/': ['..#', '..#', '.#.', '#..', '#..'], '%': ['#.#', '..#', '.#.', '#..', '#.#'],
  '(': ['..#', '.#.', '.#.', '.#.', '..#'], ')': ['#..', '.#.', '.#.', '.#.', '#..'],
  '[': ['.##', '.#.', '.#.', '.#.', '.##'], ']': ['##.', '.#.', '.#.', '.#.', '##.'],
  '<': ['..#', '.#.', '#..', '.#.', '..#'], '>': ['#..', '.#.', '..#', '.#.', '#..'],
  '=': ['...', '###', '...', '###', '...'], '·': ['...', '...', '.#.', '...', '...'],
  '°': ['##.', '##.', '...', '...', '...'], '_': ['...', '...', '...', '...', '###'],
  "'": ['.#.', '.#.', '...', '...', '...'], '"': ['#.#', '#.#', '...', '...', '...'],
  '*': ['#.#', '.#.', '###', '.#.', '#.#'], '#': ['#.#', '###', '#.#', '###', '#.#'],
  '|': ['.#.', '.#.', '.#.', '.#.', '.#.'], '\\': ['#..', '#..', '.#.', '..#', '..#'],
};

/** In the small face an accent is one mark on the row above the letter. */
const TINY_MARK = { acute: '..#', grave: '#..', circ: '.#.', tilde: '###', diaer: '#.#' };

const CELL_W = 5;
const CELL_H = 9;

function emptyGlyph() {
  return { pix: [], w: CELL_W, adv: CELL_W + 1 };
}

/** Turns row strings into a list of set pixels, trimmed to the inked width. */
function buildGlyph(rows, top, forcedWidth) {
  const pix = [];
  let maxX = -1;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== '#') continue;
      pix.push([c, top + r]);
      if (c > maxX) maxX = c;
    }
  }
  const w = forcedWidth ?? Math.max(1, maxX + 1);
  return { pix, w, adv: w + 1 };
}

function applyAccent(base, markRows) {
  const pix = base.pix.slice();
  let maxX = base.w - 1;
  for (let r = 0; r < markRows.length; r++) {
    for (let c = 0; c < markRows[r].length; c++) {
      if (markRows[r][c] !== '#') continue;
      pix.push([c, r]);
      if (c > maxX) maxX = c;
    }
  }
  return { pix, w: Math.max(base.w, maxX + 1), adv: Math.max(base.w, maxX + 1) + 1 };
}

function buildTable() {
  const g = new Map();
  for (const [ch, rows] of Object.entries(CAPS)) g.set(ch, buildGlyph(rows, 2));
  for (const [ch, rows] of Object.entries(DIGITS)) g.set(ch, buildGlyph(rows, 2));
  for (const [ch, def] of Object.entries(LOWER)) g.set(ch, buildGlyph(def.rows, def.top));
  for (const [ch, def] of Object.entries(PUNCT)) g.set(ch, buildGlyph(def.rows, def.top, def.w));
  // Cedilla: a C with a tail hanging into the descender row.
  const cTail = (base) => ({ pix: [...base.pix, [2, 8], [1, 8]], w: base.w, adv: base.adv });
  g.set('Ç', cTail(g.get('C')));
  g.set('ç', cTail(g.get('c')));
  for (const [ch, [base, mark]] of Object.entries(ACCENTED)) {
    const b = g.get(base);
    if (b) g.set(ch, applyAccent(b, ACCENTS[mark]));
  }
  return g;
}

/** The small table, built the same way but from the 3x5 shapes. */
function buildTinyTable() {
  const g = new Map();
  for (const [ch, rows] of Object.entries(TINY)) g.set(ch, buildGlyph(rows, 1, ch === ' ' ? 2 : undefined));
  // Lowercase borrows the capital: the interface is uppercase anyway, and a
  // legible capital beats an illegible three-pixel lowercase.
  for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
    const up = g.get(ch.toUpperCase());
    if (up) g.set(ch, up);
  }
  const mark = (base, rows) => {
    const pix = base.pix.slice();
    for (let c = 0; c < rows.length; c++) if (rows[c] === '#') pix.push([c, 0]);
    return { pix, w: base.w, adv: base.adv };
  };
  const cTail = (base) => ({ pix: [...base.pix, [1, 6]], w: base.w, adv: base.adv });
  g.set('Ç', cTail(g.get('C')));
  g.set('ç', cTail(g.get('C')));
  for (const [ch, [baseCh, markId]] of Object.entries(ACCENTED)) {
    const b = g.get(baseCh.toUpperCase()) ?? g.get(baseCh);
    if (b) g.set(ch, mark(b, TINY_MARK[markId]));
  }
  return g;
}

const GLYPHS = buildTable();
const TINY_GLYPHS = buildTinyTable();

/**
 * A font is a glyph table plus a cell size. The two faces are drawn
 * separately rather than scaled from one another.
 */
export const FONT_MAIN = { id: 'main', cellW: CELL_W, height: CELL_H, table: GLYPHS };
export const FONT_TINY = { id: 'tiny', cellW: 3, height: 7, table: TINY_GLYPHS };

const atlasCache = new Map();

function atlasKey(font, colour) {
  return `${font.id}:${colour[0]},${colour[1]},${colour[2]}`;
}

/** Bakes every glyph for one font and colour into a single strip canvas. */
function getAtlas(font, colour) {
  const key = atlasKey(font, colour);
  const hit = atlasCache.get(key);
  if (hit) return hit;

  const chars = [...font.table.keys()];
  const cellW = font.cellW + 2;
  const cellH = font.height;
  const buf = new PixelBuffer(cellW * chars.length, cellH);
  const index = new Map();
  chars.forEach((ch, i) => {
    index.set(ch, i);
    for (const [px, py] of font.table.get(ch).pix) buf.set(i * cellW + px, py, colour);
  });
  const built = { canvas: buf.toCanvas(), cellW, cellH, index };
  atlasCache.set(key, built);
  // Bounded so a screen that cycles many colours cannot grow without limit.
  if (atlasCache.size > 80) atlasCache.delete(atlasCache.keys().next().value);
  return built;
}

export function clearFontCache() { atlasCache.clear(); }

export function glyphAdvance(font, ch) {
  const g = font.table.get(ch);
  return g ? g.adv : font.cellW + 1;
}

export function measureText(font, text, spacing = 0) {
  let w = 0;
  for (const ch of text) w += glyphAdvance(font, ch) + spacing;
  return Math.max(0, w - spacing);
}

/** Greedy word wrap against the real measured width. */
export function wrapText(font, text, maxWidth, spacing = 0) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (measureText(font, candidate, spacing) <= maxWidth || !line) line = candidate;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws a run of text; returns the width drawn. */
export function drawText(ctx, font, colour, text, x, y, spacing = 0, alpha = 1) {
  const atlas = getAtlas(font, colour);
  let dx = Math.round(x);
  const dy = Math.round(y);
  const prev = ctx.globalAlpha;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  for (const ch of text) {
    const i = atlas.index.get(ch);
    if (i !== undefined) {
      ctx.drawImage(atlas.canvas, i * atlas.cellW, 0, atlas.cellW, atlas.cellH, dx, dy, atlas.cellW, atlas.cellH);
    }
    dx += glyphAdvance(font, ch) + spacing;
  }
  if (alpha !== 1) ctx.globalAlpha = prev;
  return dx - Math.round(x);
}

/** Renders a string into its own canvas — used for baked headings. */
export function textCanvas(font, colour, text, spacing = 0) {
  const w = Math.max(1, measureText(font, text, spacing));
  const { canvas, ctx } = makeCanvas(w, font.height);
  drawText(ctx, font, colour, text, 0, 0, spacing);
  return canvas;
}

export const ALL_GLYPHS = [...GLYPHS.keys()];
