import { spriteFromMap, type Palette } from './pixel';

/** Roadside scenery, all hand-drawn as character maps (one char = one pixel). */

const TREE_MAP = [
  '.......KKKK........',
  '.....KKHHHHKK......',
  '...KKHHHHHHGGKK....',
  '..KHHHHLLLHGGGGK...',
  '.KKHHLLLLLHGGGGGK..',
  '.KHHLLLLLLLGGGGGGK.',
  'KKHLLLLGGLLGGGGGGDK',
  'KHHLLLGGGGLGGGGGDDK',
  'KHLLLGGGGGGGGGGDDDK',
  'KHLLGGGGTTGGGGGDDDK',
  'KGLGGGGGTTGGGGDDDDK',
  'KGGGGGGGGGGGGDDDDDK',
  'KGGGGGGGGGGGDDDDDDK',
  '.KGGGGGGGGGDDDDDDK.',
  '.KKGGGGGGGDDDDDDKK.',
  '..KKGGGGGDDDDDDK...',
  '....KKGGGDDDDKK....',
  '......KKDDDKK......',
  '........KKK........',
];

const PINE_MAP = [
  '.......KKK.......',
  '......KHHHK......',
  '..KK..KHGHK..KK..',
  '.KHHK.KGHGK.KHGK.',
  '.KGHK.KGGGK.KHGK.',
  '..KGHKKGGGKKHGK..',
  '...KGHGGGGGHGK...',
  'KKKKGGGHHHGGGKKK.',
  'KHHGGGHTTTHGGGHK.',
  'KKKKGGGHHHGGGKKK.',
  '...KGHGGGGGHGK...',
  '..KGHKKGGGKKHGKK.',
  '.KGHK.KGGGK.KHGK.',
  '.KHK..KGGGK..KHK.',
  '..KK..KGDGK..KK..',
  '......KDDDK......',
  '.......KKK.......',
];

const ROCK_MAP = [
  '...KKKKK......',
  '..KLLLMMKK....',
  '.KLLLMMMMMK...',
  'KLLMMMMMMMDK..',
  'KLMMMMMMMDDDK.',
  'KMMMMMMMDDDDDK',
  'KMMMMMMDDDDDDK',
  'KKMMMDDDDDDKK.',
  'KKMMDDDDDKK...',
  '..KKKKKKKK....',
];

const BUSH_MAP = [
  '...KKKK......',
  '.KDGHHGDK....',
  'KDGHHGGGDK...',
  'KDGGGGGGGDDK.',
  'KDGGGGGGGDDK.',
  'KDDGGGGGDDK..',
  'KKDDGGGDDK...',
  '.KKDDDDKK....',
];

const TYRES_MAP = [
  '..KKKKKK.....',
  'KKTTTTTTKK...',
  'KTUUTTTTTTK..',
  'KTUTKKKKTTTK.',
  'KTTKMMMMKTTK.',
  'KTKMMEEMMKTK.',
  'KTKMEEEEMKTK.',
  'KTKMMEEMMKTK.',
  'KTTKMMMMKTTK.',
  'KTTTKKKKTTTK.',
  'KKTTTTTTKKK..',
  '..KKKKKK.....',
];

const BARRIER_MAP = [
  'KKKKKKKKKKKKKKKKKKKK',
  'KWWWRRRWWWRRRWWWRRWK',
  'KWWWRRRWWWRRRWWWRRWK',
  'KMWWRRRWWMRRRWWWRRMK',
  'KDDDDDDDDDDDDDDDDDDK',
  'KKDDDDDDDDDDDDDDDDKK',
  '.KKKKKKKKKKKKKKKKKK.',
];

const HAY_MAP = [
  '..KKKKKKKKKKKK.....',
  '.KLLYYYYYYYYYDK....',
  'KLYYLLYYYYYYYDDK...',
  'KLYYYYLLYYYYYYDDK..',
  'KLYYYYYYLLYYYYYDDK.',
  'KYYLLYYYYYLLYYYYDDK',
  'KYYYYYLLYYYYYLLYYDK',
  'KYYLLYYYYLLYYYYYYDK',
  'KYYYYYYYYYYYYLLYDDK',
  'KDYYYYLLYYYYYYYDDDK',
  'KDDYYYYYYYYYYDDDDK.',
  'KKDDDDDDDDDDDDKK...',
];

const CONE_MAP = [
  '..KK.....',
  '.KOOK....',
  '.KOOOK...',
  'KOWWOK...',
  'KOWWOOK..',
  'KOOOOOOK.',
  'KDOOOODK.',
  'KKDDDDKK.',
  'KKKKKK...',
];

const TREE_PAL: Palette = {
  K: '#0f2411',
  D: '#1d4420',
  G: '#357a35',
  L: '#5aa847',
  H: '#86d16a',
  T: '#5a3a22',
  '.': null,
};

const PINE_PAL: Palette = {
  K: '#0b2415',
  D: '#133a24',
  G: '#256b3a',
  H: '#4fa35c',
  T: '#43301f',
  '.': null,
};

const ROCK_PAL: Palette = {
  K: '#2e3139',
  D: '#4f545c',
  L: '#b4bcc4',
  M: '#7b8089',
  '.': null,
};

const TYRE_PAL: Palette = {
  K: '#101116',
  T: '#2a2c33',
  M: '#6c7079',
  U: '#474a53',
  E: '#3c4049',
  '.': null,
};

const BARRIER_PAL: Palette = {
  K: '#17181d',
  D: '#5c5f66',
  M: '#9a9890',
  W: '#e8e6df',
  R: '#c8332b',
  '.': null,
};

const HAY_PAL: Palette = {
  K: '#5c4318',
  D: '#9a7c34',
  L: '#f0dc94',
  Y: '#d7b558',
  '.': null,
};

const CONE_PAL: Palette = {
  K: '#2a2118',
  D: '#9c4f16',
  W: '#f5e7cf',
  O: '#e07a25',
  '.': null,
};

export type DecorKind =
  | 'tree'
  | 'pine'
  | 'rock'
  | 'bush'
  | 'tyres'
  | 'barrier'
  | 'hay'
  | 'cone';

/** Radius used for collisions; 0 means the prop is scenery you drive over. */
export const DECOR_RADIUS: Record<DecorKind, number> = {
  tree: 9,
  pine: 8,
  rock: 6,
  bush: 0,
  tyres: 6,
  barrier: 10,
  hay: 8,
  cone: 0,
};

const DEFS: Record<DecorKind, { map: string[]; palette: Palette }> = {
  tree: { map: TREE_MAP, palette: TREE_PAL },
  pine: { map: PINE_MAP, palette: PINE_PAL },
  rock: { map: ROCK_MAP, palette: ROCK_PAL },
  bush: { map: BUSH_MAP, palette: TREE_PAL },
  tyres: { map: TYRES_MAP, palette: TYRE_PAL },
  barrier: { map: BARRIER_MAP, palette: BARRIER_PAL },
  hay: { map: HAY_MAP, palette: HAY_PAL },
  cone: { map: CONE_MAP, palette: CONE_PAL },
};

export const DECOR_MAPS = DEFS;

let cache: Record<DecorKind, HTMLCanvasElement> | null = null;

export function getDecorSprites(): Record<DecorKind, HTMLCanvasElement> {
  if (!cache) {
    const out = {} as Record<DecorKind, HTMLCanvasElement>;
    (Object.keys(DEFS) as DecorKind[]).forEach((k) => {
      out[k] = spriteFromMap(DEFS[k].map, DEFS[k].palette);
    });
    cache = out;
  }
  return cache;
}
