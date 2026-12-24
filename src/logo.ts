import { spriteFromMap, type Palette } from './pixel';

/**
 * The wordmark, drawn by hand rather than set in the 5x7 screen font: slab
 * letters leaning into the corner, a white pixel along every top edge, a hard
 * red shadow two pixels down and across, and three chips knocked out of the
 * paint so it looks like a sign that has been on a pit wall for a season.
 *
 * K outline  F face  H lit edge  S shadow
 */

const PIXEL_MAP = [
  '..KHHHHHHK..KHHHHHHKKHHK..KHHKKHHHHHHHKKHHK.....',
  '.KKFFFFFFK..KFFFFFFKKFFKKKKFFKKFFFFFFFKKFFK.....',
  '.KHFFFFFFKKKKFFFFFFKKFHKKHHFFKHFFFFFFFKHFFKKK...',
  '.KFFKSFFSSSKKKFFSSSSSFFSSFFKKSFFKSSSSSSFFKSSK...',
  '.KFFKSFFSSSK.KFFSSSSSFFHHFFKKSFFKSSSSSSFFKSSK...',
  '.KFFSHFFSSKK.KFFSSKKKKFFFFKSSKFFHHHHKKKFFSSKK...',
  'KKFFHFFFSSK.KKFFSSKKKKHFFHKSSKFFFFFFKKKFFSSK....',
  'KHFFFFFKSSK.KHFFSSKKHHFFFFSSKHFFFFFFKKHFFSSK....',
  'KFFKSSKSSSK.KFFKSSKKFFKKFFSKKFFKSSSSSSFFKSSK....',
  'KFFKSSSSSKKKKFFKSSKHFFKKFFHSKFFKSSSSSSFFKSSKKK..',
  'KFFSSKKKKKKHHFFHHKKFFKSSKFFSKFFHHHHHKKFFHHHHHK..',
  'KFFSSK....KFFFFFFKKFFKSSKFFSKFFFFFFFKKFFFFFFFK..',
  'KFFSSK....KFFFFFFKKFFSSKKFFSSFFFFFFFKKFFFFFFFKKK',
  'KKKSSK....KKKSSSSSSKKSSKKKKSSKKSSSSSSSKKSSSSSSSK',
  '..KSSK......KSSSSSSKKSSK..KSSKKSSSSSSSKKSSSSSSSK',
  '..KKKK......KKKKKKKKKKKK..KKKKKKKKKKKKKKKKKKKKKK',
];

const RACER_MAP = [
  '..KHHHHHHK...KKHHHHKK..KKHHHHHKKKHHHHHHHKKHHHHHHK..',
  '.KKFFFFFFK..KKHFFFFHKKKKHFFFFFHKKFFFFFFFKKFFFFFFK..',
  '.KHFFFFFFKKKKHFFFFFFKKHHFFFFFFFKHFFFFFFFKHFFFFFFKKK',
  '.KFFKSHFSSSKHFFKKFFHSKFFKKKSFFSSFFKSSSSSSFFKSFFSSSK',
  '.KFFHHFFSSSKFFKKSSFFSSFFKKSSSSSSFFKSSSSSSFFHHFFSSSK',
  '.KFFFFFFKSKKFFHHHHFFSKFFSSKKKKSSFFHHHHKKKFFFFFKSSKK',
  'KKFFFFFKSSKKFFFFFFFFSSFFSSK..KKKFFFFFFKKKFFFFFKSSK.',
  'KHFFSFFSSSKHFFFFFFFFSHFFSSKKKKKHFFFFFFKKHFFSFFSSKK.',
  'KFFKSFFSSKKFFKSSSFFSSFFKSSKHHKKFFKSSSSSSFFKSFFSSK..',
  'KFFKSFFHSKKFFKSSSFFSSFFHHHHFFKKFFKSSSSSSFFKSFFHSK..',
  'KFFSSKFFSKKFFSSKKFFSSKFFFFFFFKKFFHHHHHKKFFSSKFFSK..',
  'KFFSSKFFHKKFFSSKKFFSSKKFFFFFKSSFFFFFFFKKFFSSKFFHKK.',
  'KFFSSKKFFSKFFSSKKFFSSKKKSSSSSSSFFFFFFFKKFFSSKKFFSK.',
  'KKKSSKKKSSKKKSSKKKKSSK.KKSSSSSKKKSSSSSSSKKSSKKKSSKK',
  '..KSSK.KKSSKKSSK..KSSK..KKKKKKK.KSSSSSSSKKSSK.KKSSK',
  '..KKKK..KKKKKKKK..KKKK..........KKKKKKKKKKKKK..KKKK',
];

const LOGO_PALETTE: Palette = {
  K: '#120c10',
  F: '#f2f0e8',
  H: '#ffffff',
  S: '#c8332b',
  '.': null,
};

let cache: { pixel: HTMLCanvasElement; racer: HTMLCanvasElement } | null = null;

/** The two words of the wordmark, built once. */
export function wordmark(): { pixel: HTMLCanvasElement; racer: HTMLCanvasElement } {
  if (!cache) {
    cache = {
      pixel: spriteFromMap(PIXEL_MAP, LOGO_PALETTE),
      racer: spriteFromMap(RACER_MAP, LOGO_PALETTE),
    };
  }
  return cache;
}

/** Width and height of the whole wordmark at a given whole-pixel scale. */
export function wordmarkSize(scale: number): { w: number; h: number } {
  const art = wordmark();
  return {
    w: Math.max(art.pixel.width, art.racer.width) * scale,
    h: (art.pixel.height + art.racer.height - 1) * scale,
  };
}

/** Draws the wordmark centred on `cx`, its top edge at `y`. */
export function drawWordmark(
  g: CanvasRenderingContext2D,
  cx: number,
  y: number,
  scale: number,
): void {
  const art = wordmark();
  const place = (sprite: HTMLCanvasElement, top: number): void => {
    g.drawImage(
      sprite,
      Math.round(cx - (sprite.width * scale) / 2),
      Math.round(top),
      sprite.width * scale,
      sprite.height * scale,
    );
  };
  place(art.pixel, y);
  // The second word tucks up under the first, the way a stacked sign is set.
  place(art.racer, y + (art.pixel.height - 1) * scale);
}
