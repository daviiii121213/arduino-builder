import { spriteFromMap, makeCanvas, ctx2d, type Palette } from './pixel';

/**
 * Every car is drawn by hand as a character map, one char per pixel, nose
 * pointing up and the light coming over the driver's left shoulder, so the
 * lit flank is always the one on the left of the map.
 *
 * K outline   D body shade  B body      L body highlight  S livery stripe
 * G glass     W glass glint P helmet    H headlight       R tail light
 * M chrome    N decal       E shadow    T tyre            U tyre tread
 */

/** Compact hot hatch: short nose, twin bonnet stripes, mirrors out at the A-pillar. */
const BOLT_MAP = [
  '.....KKLBBDKK.....',
  '....KKHHBBHHKK....',
  '...KKLHHBBHHDKK...',
  '..KKLLBBBBBBDDKK..',
  '..KLLBBEEEEBBDDK..',
  '..KLLBBSBBSBBDDK..',
  'KKKLLBBSBBSBBDDKKK',
  'KTTLLBBSBBSBBDDTTK',
  'KTULLBBSBBSBBDDUTK',
  'KTULLBBSBBSBBDDUTK',
  'KTTLLBBSBBSBBDDTTK',
  'KKKLLBBSBBSBBDDKKK',
  '..KLLBBBBBBBBDDK..',
  '..KLLBWGGGGGBDDK..',
  '..KLLBGGPPGGBDDK..',
  '.MKLLBGGPPGGBDDKM.',
  '..KLLBBBBBBBBDDK..',
  '..KLLBBSBBSBBDDK..',
  '..KLLBBSBBSBBDDK..',
  '..KLLBGGGGGGBDDK..',
  '..KLLBGGGGGGBDDK..',
  '..KLLBGGGGGGBDDK..',
  'KKKLLBBBBBBBBDDKKK',
  'KTTLLBBSBBSBBDDTTK',
  'KTULLBBSBBSBBDDUTK',
  'KTULLBBSBBSBBDDUTK',
  'KTTLLBBSBBSBBDDTTK',
  'KKKKLLBBBBBBDDKKKK',
  '...KKLRRMMRRDKK...',
  '....KKLLBBDDKK....',
];

/** Long-tailed prototype: pointed nose, bubble canopy, rear wing on two pylons. */
const COMET_MAP = [
  '.....KKLDKK.....',
  '....KKLBBDKK....',
  '....KLHBBHDK....',
  '...KKLHBBHDKK...',
  '...KLLBBBBDDK...',
  '..KKLLBSSBDDKK..',
  '..KLLBESSEBDDK..',
  'KKKLLBESSEBDDKKK',
  'TTLLBBBSSBBBDDTT',
  'TULLBBBSSBBBDDUT',
  'TULLBBBSSBBBDDUT',
  'TTLLBBBSSBBBDDTT',
  'KKLLBBBBBBBBDDKK',
  '.KLLBWGGGGGBDDK.',
  'MKLLBGGGGGGBDDKM',
  '.KLLBGGPPGGBDDK.',
  '.KLLBGGPPGGBDDK.',
  '.KLLBBBBBBBBDDK.',
  '.KLLBBBSSBBBDDK.',
  '.KLLBBBSSBBBDDK.',
  '.KLLBGGGGGGBDDK.',
  '.KLLBGGGGGGBDDK.',
  '.KLLBGGGGGGBDDK.',
  'KKLLBBBBBBBBDDKK',
  'TTLLBBBSSBBBDDTT',
  'TULLBBBSSBBBDDUT',
  'TULLBBBSSBBBDDUT',
  'TTLLBBBSSBBBDDTT',
  'KKLLBBBSSBBBDDKK',
  '.KKLLBRBBRBDDKK.',
  '..KLLBBBBBBDDK..',
  'KKKKKDMMMMDKKKKK',
  'KLLLLLLLLLLLLLLK',
  'KDDDDDDDDDDDDDDK',
];

/** Stubby buggy: open cockpit, roll hoop, wheels right out at the corners. */
const PEBBLE_MAP = [
  '....KKLLBBDDKK....',
  '...KKLHBBBBHDKK...',
  '...KLLHBBBBHDDK...',
  '.KKKLLBBMMBBDDKKK.',
  '.KTTLLBBMMBBDDTTK.',
  '.KTULLBBBBBBDDUTK.',
  '.KTTLLBBBBBBDDTTK.',
  '.KTULLBBBBBBDDUTK.',
  '.KTTLLMMDDMMDDTTK.',
  '.KKKLLDEEEEDDDKKK.',
  '...KLLDEPPEDDDK...',
  '...KLLDEPPEDDDK...',
  '...KLLDEEEEDDDK...',
  '...KLMMMBBMMMDK...',
  '.KKKLLSBBBBSDDKKK.',
  '.KTTLLSBBBBSDDTTK.',
  '.KTULLSBBBBSDDUTK.',
  '.KTTLLBEEEEBDDTTK.',
  '.KTULLBEEEEBDDUTK.',
  '.KTTLLBEEEEBDDTTK.',
  '.KKKLLBBBBBBDDKKK.',
  '...KKLLRBBRDDKK...',
  '....KKLLBBDDKK....',
  '.....KKLBBDKK.....',
];

/** Flat-bed pickup: bull bar, cab up front, ribbed bed behind. */
const BOULDER_MAP = [
  '....KKLLBBBBDDKK....',
  '...KKLMMMBBMMMDKK...',
  '..KKLLHHBBBBHHDDKK..',
  '..KLLBHHBBBBHHBDDK..',
  'KKKLLBBBBBBBBBBDDKKK',
  'KTTLLBBEEBBEEBBDDTTK',
  'KTULLBBEEBBEEBBDDUTK',
  'KTTLLBBBBBBBBBBDDTTK',
  'KTULLBBBBBBBBBBDDUTK',
  'KTTLLBWWGGGGGGBDDTTK',
  'KKKLLBGGGGGGGGBDDKKK',
  '.MKLLBGGGPPGGGBDDKM.',
  '..KLLBGGGPPGGGBDDK..',
  '..KLLBBBBBBBBBBDDK..',
  '..KLLBGGGGGGGGBDDK..',
  '..KLLBGGGGGGGGBDDK..',
  '..KLLBBBBBBBBBBDDK..',
  '..KLLLDDDDDDDDBDDK..',
  '..KLLLDDDDDDDDBDDK..',
  '..KLLLDDDDDDDDBDDK..',
  '..KLLLBBBBBBBBBDDK..',
  '..KLLLDDDDDDDDBDDK..',
  'KKKLLLDDDDDDDDBDDKKK',
  'KTTLLLDDDDDDDDBDDTTK',
  'KTULLLDDDDDDDDBDDUTK',
  'KTTLLLBBBBBBBBBDDTTK',
  'KTULLLDDDDDDDDBDDUTK',
  'KTTLLLDDDDDDDDBDDTTK',
  'KKKLLBBBBBBBBBBDDKKK',
  '..KKLLRRBBBBRRDDKK..',
  '...KKLLBBBBBBDDKK...',
  '....KKLLBBBBDDKK....',
];

/** Featherweight roadster: narrow tub, wheels on stalks, boat tail. */
const ZEPHYR_MAP = [
  '.....KKLDKK.....',
  '....KKLBBDKK....',
  '...KKLLHHDDKK...',
  '.KKKLLBHHBDDKKK.',
  '.KTTLLBBBBDDTTK.',
  '.KTULLBNNBDDUTK.',
  '.KTTLLBEEBDDTTK.',
  '.KTULLBEEBDDUTK.',
  '.KTTLLBNNBDDTTK.',
  '.KKLLBBBBBBDDKK.',
  '..KLLBBBBBBDDK..',
  '..KLLBBBBBBDDK..',
  '..KLLMMBBMMDDK..',
  '..KLLWEEEEEDDK..',
  '..KLLEEPPEEDDK..',
  '..KLLEEPPEEDDK..',
  '..KLLEEEEEEDDK..',
  'KKKLLBSBBSBDDKKK',
  'KTTLLBSBBSBDDTTK',
  'KTULLBSBBSBDDUTK',
  'KTTLLBSBBSBDDTTK',
  'KTULLBSBBSBDDUTK',
  'KTTLLBSBBSBDDTTK',
  'KKKLLBBBBBBDDKKK',
  '..KKLLBMMBDDKK..',
  '...KLLBMMBDDK...',
  '...KKLLBBDDKK...',
  '....KKLRRDKK....',
  '.....KLBBDK.....',
  '.....KKLDKK.....',
];

/** Muscle car: scooped bonnet, wide hips, side pipes down the flanks. */
const VULCAN_MAP = [
  '.....KKLLBBDDKK.....',
  '....KKLLBBBBDDKK....',
  '...KKLHHBBBBHHDKK...',
  '..KKLLHHBBBBHHDDKK..',
  'KKKLLBSSBBBBSSBDDKKK',
  'KTTLLBSSEEEESSBDDTTK',
  'KTULLBSSEEEESSBDDUTK',
  'KTTLLBSSEEEESSBDDTTK',
  'KTULLBSSEEEESSBDDUTK',
  'KTTLLBSSBBBBSSBDDTTK',
  'KKKLLBSSBBBBSSBDDKKK',
  '..KLLBSSBBBBSSBDDK..',
  '..KLLBSSBBBBSSBDDK..',
  '..KLLBSSBBBBSSBDDK..',
  '..KLLBWWGGGGGGBDDK..',
  '..KLLBGGGGGGGGBDDK..',
  '.MKLLBGGGPPGGGBDDKM.',
  '..KLLBGGGPPGGGBDDK..',
  '..KMLBBBBBBBBBBDMK..',
  '..KMLBSSBBBBSSBDMK..',
  '..KMLBSSBBBBSSBDMK..',
  '..KMLBGGGGGGGGBDMK..',
  '..KMLBGGGGGGGGBDMK..',
  'KKKMLBGGGGGGGGBDMKKK',
  'KTTMLBBBBBBBBBBDMTTK',
  'KTULLBSSBBBBSSBDDUTK',
  'KTTLLBSSBBBBSSBDDTTK',
  'KTULLBSSBBBBSSBDDUTK',
  'KKTTLLBBBBBBBBDDTTKK',
  '.KKKKLRRBBBBRRDKKKK.',
  '....KKLLBBBBDDKK....',
  '.....KKLLBBDDKK.....',
];

export interface CarStats {
  /** Top speed on clean asphalt, world pixels per second. */
  maxSpeed: number;
  /** Forward acceleration, px/s^2. */
  accel: number;
  /** Braking force when reversing the throttle, px/s^2. */
  brake: number;
  /** Top speed while reversing. */
  reverseMax: number;
  /** Steering rate in radians/second at speed. */
  turnRate: number;
  /** Lateral grip; lower slides more. */
  grip: number;
  /** Rolling drag. */
  drag: number;
  /** Used by collisions; heavier cars shove lighter ones. */
  mass: number;
  /** Collision radius. */
  radius: number;
  /** Seconds of nitro the tank holds. */
  nitroCapacity: number;
  /** Top speed and acceleration multiplier while the nitro is burning. */
  nitroBoost: number;
  /** Nitro refilled per second while not boosting. */
  nitroRegen: number;
  /**
   * Speeds (world px/s) at which the box shifts up. One entry per change, so
   * five entries is a six-speed and four is a five-speed.
   */
  shiftUp: number[];
  /** Brake condition lost per second of hard braking, in percent. */
  brakeWear: number;
}

export interface CarSpec {
  id: string;
  name: string;
  /** One line for the car select screen, in both languages. */
  blurb: string;
  blurbPt: string;
  stats: CarStats;
  sprite: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  /** Colour used for dust/skid tint and minimal HUD readouts. */
  tint: string;
}

interface CarDef {
  id: string;
  name: string;
  blurb: string;
  blurbPt: string;
  map: string[];
  palette: Palette;
  tint: string;
  stats: CarStats;
}

const OUTLINE = '#14161c';
const GLASS = '#2d4256';
const GLINT = '#9fd0e8';
const HEAD = '#ffeba6';
const TAIL = '#e8503c';
const TYRE = '#2c313c';
const TREAD = '#5c6576';
const CHROME = '#9aa3ad';
const SHADE = '#101218';
const DECAL = '#f0ece0';

function pal(dark: string, body: string, light: string, stripe: string, helmet: string): Palette {
  return {
    K: OUTLINE,
    D: dark,
    B: body,
    L: light,
    S: stripe,
    G: GLASS,
    W: GLINT,
    H: HEAD,
    R: TAIL,
    M: CHROME,
    T: TYRE,
    U: TREAD,
    P: helmet,
    N: DECAL,
    E: SHADE,
    '.': null,
  };
}

/** Flat dark silhouette of a sprite, used as the drop shadow. */
function silhouette(map: string[]): HTMLCanvasElement {
  const h = map.length;
  const w = map.reduce((m, r) => Math.max(m, r.length), 0);
  const cv = makeCanvas(w, h);
  const g = ctx2d(cv);
  g.fillStyle = 'rgba(0,0,0,0.32)';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < map[y].length; x++) {
      if (map[y][x] !== '.') g.fillRect(x, y, 1, 1);
    }
  }
  return cv;
}

const DEFS: CarDef[] = [
  {
    id: 'bolt',
    name: 'BOLT',
    blurb: 'The all-rounder. Nothing to relearn, nothing to fear.',
    blurbPt: 'O equilibrado. Nada para reaprender, nada a temer.',
    map: BOLT_MAP,
    palette: pal('#8c2020', '#d63b32', '#f08070', '#f3e7cf', '#f2d14c'),
    tint: '#d63b32',
    stats: {
      maxSpeed: 300,
      accel: 250,
      brake: 340,
      reverseMax: 110,
      turnRate: 2.7,
      grip: 6.5,
      drag: 0.45,
      mass: 1,
      radius: 11,
      nitroCapacity: 4,
      nitroBoost: 1.28,
      nitroRegen: 0.35,
      shiftUp: [55, 105, 158, 210, 258],
      brakeWear: 1.8,
    },
  },
  {
    id: 'comet',
    name: 'COMET',
    blurb: 'Fastest thing here once it is rolling. Getting rolling takes a while.',
    blurbPt: 'O mais rápido depois que embala. Embalar é que demora.',
    map: COMET_MAP,
    palette: pal('#1b3f6b', '#2f7fc4', '#79c2f0', '#ffd45e', '#e8e2d2'),
    tint: '#2f7fc4',
    stats: {
      maxSpeed: 345,
      accel: 195,
      brake: 300,
      reverseMax: 100,
      turnRate: 2.2,
      grip: 5.6,
      drag: 0.38,
      mass: 1,
      radius: 11,
      nitroCapacity: 3,
      nitroBoost: 1.22,
      nitroRegen: 0.28,
      shiftUp: [62, 124, 186, 248, 302],
      brakeWear: 2.2,
    },
  },
  {
    id: 'pebble',
    name: 'PEBBLE',
    blurb: 'Slowest on the straight, untouchable through the corners.',
    blurbPt: 'O mais lento na reta, imbatível nas curvas.',
    map: PEBBLE_MAP,
    palette: pal('#6d7d16', '#aecb2a', '#d8ee66', '#2f3a44', '#e4573d'),
    tint: '#b7cc35',
    stats: {
      maxSpeed: 268,
      accel: 295,
      brake: 380,
      reverseMax: 120,
      turnRate: 3.25,
      grip: 7.6,
      drag: 0.5,
      mass: 0.85,
      radius: 10,
      nitroCapacity: 5,
      nitroBoost: 1.32,
      nitroRegen: 0.5,
      shiftUp: [58, 114, 172, 224],
      brakeWear: 1.2,
    },
  },
  {
    id: 'boulder',
    name: 'BOULDER',
    blurb: 'Heavy. Wins every touch, pays for it on turn-in.',
    blurbPt: 'Pesado. Vence todo toque e paga na entrada da curva.',
    map: BOULDER_MAP,
    palette: pal('#4a2f6b', '#7d4fb0', '#a97fd4', '#e0d8ea', '#f2d14c'),
    tint: '#7c4bb0',
    stats: {
      maxSpeed: 292,
      accel: 215,
      brake: 330,
      reverseMax: 105,
      turnRate: 2.35,
      grip: 6.9,
      drag: 0.42,
      mass: 1.35,
      radius: 12,
      nitroCapacity: 4.5,
      nitroBoost: 1.25,
      nitroRegen: 0.34,
      shiftUp: [64, 126, 188, 244],
      brakeWear: 2.6,
    },
  },
  {
    id: 'zephyr',
    name: 'ZEPHYR',
    blurb: 'A kart with delusions. Feather-light, and the tank never seems to empty.',
    blurbPt: 'Um kart com pretensão. Leve como pena e com tanque que não acaba.',
    map: ZEPHYR_MAP,
    palette: pal('#15757a', '#2bb8bd', '#7fe2e2', '#f0ece0', '#e8503c'),
    tint: '#22b5c4',
    stats: {
      maxSpeed: 275,
      accel: 310,
      brake: 400,
      reverseMax: 125,
      turnRate: 3.4,
      grip: 8,
      drag: 0.52,
      mass: 0.72,
      radius: 10,
      nitroCapacity: 6,
      nitroBoost: 1.3,
      nitroRegen: 0.55,
      shiftUp: [44, 88, 132, 178, 228],
      brakeWear: 1,
    },
  },
  {
    id: 'vulcan',
    name: 'VULCAN',
    blurb: 'Half engine, half bodywork. Enormous tank, brutal boost, glacial refill.',
    blurbPt: 'Metade motor, metade lataria. Tanque enorme, impulso brutal, recarga lenta.',
    map: VULCAN_MAP,
    palette: pal('#8a3c0c', '#e07a1e', '#f5aa52', '#2f3a44', '#f3e7cf'),
    tint: '#e2701c',
    stats: {
      maxSpeed: 318,
      accel: 230,
      brake: 320,
      reverseMax: 100,
      turnRate: 2.3,
      grip: 6.2,
      drag: 0.4,
      mass: 1.25,
      radius: 12,
      nitroCapacity: 7.5,
      nitroBoost: 1.38,
      nitroRegen: 0.22,
      shiftUp: [70, 138, 204, 268],
      brakeWear: 2.4,
    },
  },
];

/** Stats only — safe to import outside the browser (tests, headless sim). */
export const CAR_STATS: Array<{
  id: string;
  name: string;
  blurb: string;
  blurbPt: string;
  stats: CarStats;
}> = DEFS.map((d) => ({
  id: d.id,
  name: d.name,
  blurb: d.blurb,
  blurbPt: d.blurbPt,
  stats: d.stats,
}));

export const CAR_MAPS: Array<{ id: string; map: string[] }> = DEFS.map((d) => ({
  id: d.id,
  map: d.map,
}));

/**
 * Second liveries. A tournament runs twelve entries drawn from the same six
 * cars, so each model fields a second car in its own colours: same shape, same
 * stats, unmistakably a different entry on track.
 */
const LIVERY_B: Record<string, [string, string, string, string, string]> = {
  bolt: ['#1f4f6b', '#38a2c8', '#8fdcef', '#12222c', '#f3e7cf'],
  comet: ['#6b1f5a', '#c23fa0', '#f08fd8', '#2b0f24', '#ffd45e'],
  pebble: ['#7a4a12', '#e0912a', '#f7cc7a', '#3a2408', '#2bb8bd'],
  boulder: ['#1d5137', '#2f9c66', '#7fdcaa', '#0e2a1c', '#f2d14c'],
  zephyr: ['#7a2020', '#d64545', '#f79a9a', '#2c0d0d', '#f0ece0'],
  vulcan: ['#3a3f4a', '#8b95a6', '#d7dde6', '#14161c', '#e8503c'],
};

let cache: CarSpec[] | null = null;
let tournamentCache: CarSpec[] | null = null;

/**
 * The twelve tournament entries: every car in its own colours, then every car
 * again in its second livery, named "II".
 */
export function getTournamentSpecs(): CarSpec[] {
  if (!tournamentCache) {
    const first = getCarSpecs();
    const second = DEFS.map((d) => {
      const alt = LIVERY_B[d.id] ?? ['#333', '#777', '#bbb', '#111', '#f0ece0'];
      const palette = pal(alt[0], alt[1], alt[2], alt[3], alt[4]);
      return {
        id: `${d.id}-ii`,
        name: `${d.name} II`,
        blurb: d.blurb,
        blurbPt: d.blurbPt,
        stats: d.stats,
        tint: alt[1],
        sprite: spriteFromMap(d.map, palette),
        shadow: silhouette(d.map),
      };
    });
    tournamentCache = [...first, ...second];
  }
  return tournamentCache;
}

/** Builds (once) the sprite canvases for all four cars. */
export function getCarSpecs(): CarSpec[] {
  if (!cache) {
    cache = DEFS.map((d) => ({
      id: d.id,
      name: d.name,
      blurb: d.blurb,
      blurbPt: d.blurbPt,
      stats: d.stats,
      tint: d.tint,
      sprite: spriteFromMap(d.map, d.palette),
      shadow: silhouette(d.map),
    }));
  }
  return cache;
}
