import { clamp } from './math';
import { drawText, textWidth } from './font';
import { makeCanvas, ctx2d, rng } from './pixel';
import { getWeatherIcons } from './icons';
import type { CarSpec } from './cars';
import type { Track } from './tracks';
import type { WeatherDef } from './weather';
import { MAIN_ROWS, PAUSE_ROWS, SETTINGS_ROWS, SETUP_ROWS, type MenuModel, type Screen } from './menu';
import { POINTS, ROUNDS, type RoundLabel } from './championship';
import { PHASES, TOURNAMENT_LAPS } from './tournament';
import { getTournamentSpecs } from './cars';
import { MAX_OPPONENTS } from './difficulty';
import { buildGrid } from './race';
import { LANGUAGES, page, pick, t } from './i18n';
import {
  centreBox,
  clampWidth,
  ellipsize,
  fitParagraph,
  wrapToWidth,
  fitScale,
  split,
  stack,
  uiFor,
  type Box,
  type Ui,
} from './layout';

/**
 * Draws the menus: chequered header, beveled plates, pixel type and live
 * previews of the car, the circuit and the weather. Every element is filled
 * rectangles at 1:1 buffer pixels, so it stays crisp when the buffer is scaled.
 *
 * Nothing here is placed at a fixed offset. Each screen asks `layout.ts` for a
 * content box and sizes its panels, rows and type from that, so the same code
 * lays out a 320-wide phone held upright and an ultrawide desktop strip.
 */

const INK = '#0d1014';
const BONE = '#f2f0e8';
const DIM = '#98a0ad';
const PLATE = '#232936';
const PLATE_LIT = '#33405a';
const EDGE = '#4a566e';
const KERB = '#c8332b';
const GO = '#5fd06a';

export interface MenuContext {
  specs: CarSpec[];
  tracks: Track[];
  weathers: WeatherDef[];
  /** True once the on-screen pads are up: the controls page then lists them. */
  touch?: boolean;
  /** Screen pixels per buffer pixel, so controls can be sized for a thumb. */
  zoom?: number;
}

export interface HitBox {
  x: number;
  y: number;
  w: number;
  h: number;
  index: number;
}

function screenTitle(screen: Screen): string {
  switch (screen) {
    case 'car':
      return t('selectCar');
    case 'track':
      return t('selectTrack');
    case 'weather':
      return t('selectWeather');
    case 'setup':
      return t('raceSetup');
    case 'competition':
      return t('championship');
    case 'tournament':
      return t('tournament');
    case 'settings':
      return t('settings');
    case 'controls':
      return t('controls');
    case 'sound':
      return t('sound');
    case 'language':
      return t('language');
    case 'howto':
      return t('howTo');
    default:
      return '';
  }
}

function footer(screen: Screen): string {
  switch (screen) {
    case 'main':
      return t('footMain');
    case 'car':
    case 'track':
      return t('footPick');
    case 'weather':
      return t('footPick');
    case 'setup':
      return t('footStart');
    case 'competition':
    case 'tournament':
      return t('footSeason');
    case 'settings':
    case 'language':
      return t('footSelect');
    case 'sound':
      return t('footSound');
    case 'pause':
      return t('footPause');
    default:
      return t('footBack');
  }
}

/** Filled rect on whole pixels: every panel and bar is built from these. */
function rect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** A plate with a hard outline, a lit top edge and a shadowed bottom edge. */
function plate(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { fill?: string; edge?: string; lit?: boolean } = {},
): void {
  const fill = opts.fill ?? PLATE;
  rect(g, x, y, w, h, INK);
  rect(g, x + 1, y + 1, w - 2, h - 2, opts.edge ?? EDGE);
  rect(g, x + 2, y + 2, w - 4, h - 4, fill);
  rect(g, x + 2, y + 2, w - 4, 1, opts.lit ? '#6d7f9e' : '#39445a');
  rect(g, x + 2, y + h - 3, w - 4, 1, '#161b26');
}

/** The start/finish chequer, used as the menu's header and footer rules. */
function chequer(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, phase = 0): void {
  const size = Math.max(2, Math.round(h / 2));
  for (let cx = 0; cx * size < w; cx++) {
    for (let cy = 0; cy * size < h; cy++) {
      const light = (cx + cy + phase) % 2 === 0;
      rect(g, x + cx * size, y + cy * size, Math.min(size, w - cx * size), Math.min(size, h - cy * size), light ? BONE : INK);
    }
  }
}

/** Segmented pixel bar: the shape used for car stats, sliders and the nitro gauge. */
export function segmentBar(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  color: string,
  segments = 10,
): void {
  rect(g, x, y, w, h, INK);
  rect(g, x + 1, y + 1, w - 2, h - 2, '#1c222e');
  const inner = w - 4;
  const segW = inner / segments;
  const filled = Math.round(Math.max(0, Math.min(1, ratio)) * segments);
  for (let i = 0; i < filled; i++) {
    rect(g, x + 2 + i * segW, y + 2, Math.max(1, segW - 1), h - 4, color);
    rect(g, x + 2 + i * segW, y + 2, Math.max(1, segW - 1), 1, '#ffffff33');
  }
}

/** Inset of a panel's contents from its own edge. */
function inset(ui: Ui): number {
  return Math.max(4, Math.round(ui.pad * 0.6));
}

export class MenuRenderer {
  private minimaps = new Map<string, HTMLCanvasElement>();
  private hits: HitBox[] = [];
  private time = 0;
  private ui: Ui = uiFor(640, 360, 1);

  update(dt: number): void {
    this.time += dt;
  }

  /** Rows the mouse can click, in buffer pixels, from the last frame drawn. */
  get hitBoxes(): HitBox[] {
    return this.hits;
  }

  /** Screens without a heading get the band the heading would have used. */
  private untitled(ui: Ui): Box {
    const top = ui.ruleH + ui.pad;
    return { x: ui.pad, y: top, w: ui.w - ui.pad * 2, h: Math.max(24, ui.h - ui.footerH - top) };
  }

  draw(g: CanvasRenderingContext2D, w: number, h: number, model: MenuModel, ctx: MenuContext): void {
    this.hits = [];
    const ui = uiFor(w, h, ctx.zoom ?? 1);
    this.ui = ui;

    // Scrim over the attract race so the type always reads.
    rect(g, 0, 0, w, h, 'rgba(8,10,16,0.72)');
    chequer(g, 0, 0, w, ui.ruleH);
    chequer(g, 0, h - ui.ruleH, w, ui.ruleH, 1);

    const title = screenTitle(model.screen);
    if (title) {
      const scale = fitScale(title, ui.content.w, ui.titleScale);
      drawText(g, title, ui.pad, ui.ruleH + Math.round(ui.gap * 0.5), {
        scale,
        color: BONE,
        shadow: INK,
      });
    }

    switch (model.screen) {
      case 'main':
        this.drawMain(g, ui, model);
        break;
      case 'car':
        this.drawCar(g, ui, model, ctx);
        break;
      case 'track':
        this.drawTrack(g, ui, model, ctx);
        break;
      case 'weather':
        this.drawWeather(g, ui, model, ctx);
        break;
      case 'setup':
        this.drawSetup(g, ui, model, ctx);
        break;
      case 'competition':
        this.drawCompetition(g, ui, model, ctx);
        break;
      case 'tournament':
        this.drawTournament(g, ui, model, ctx);
        break;
      case 'settings':
        this.drawButtons(
          g,
          ui,
          model.index,
          SETTINGS_ROWS.map((row) =>
            row === 'controls'
              ? t('controls')
              : row === 'sound'
                ? t('sound')
                : row === 'language'
                  ? t('language')
                  : row === 'howto'
                    ? t('howTo')
                    : t('back'),
          ),
        );
        break;
      case 'language':
        this.drawLanguage(g, ui, model);
        break;
      case 'pause':
        this.drawPause(g, ui, model);
        break;
      case 'sound':
        this.drawSound(g, ui, model);
        break;
      case 'controls':
        this.drawControls(g, ui, ctx.touch === true);
        break;
      case 'howto':
        this.drawHowTo(g, ui);
        break;
    }

    // The hint line is the longest string on most screens, and the longest
    // again in Portuguese: it shrinks, then it is cut to the width.
    const foot = footer(model.screen);
    const room = ui.w - ui.pad * 2;
    const fs = fitScale(foot, room, ui.bodyScale);
    // The hints are separate tips: a narrow screen drops whole ones from the
    // end rather than showing half a word.
    let line = foot;
    const tips = foot.split('   ').filter(Boolean);
    while (tips.length > 1 && textWidth(line, { scale: fs }) > room) {
      tips.pop();
      line = tips.join('   ');
    }
    drawText(g, ellipsize(line, room, fs), ui.w / 2, ui.h - ui.ruleH - Math.round(ui.gap * 0.6) - fs * 7, {
      scale: fs,
      color: DIM,
      shadow: INK,
      align: 'center',
    });
  }

  // ---- screens -------------------------------------------------------------

  private drawMain(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel): void {
    const c = this.untitled(ui);
    const cx = Math.round(ui.w / 2);

    const labels = MAIN_ROWS.map((row) =>
      row === 'play'
        ? t('play')
        : row === 'practice'
          ? t('practice')
          : row === 'competition'
            ? t('competition')
            : row === 'tournament'
              ? t('tournament')
              : t('settings'),
    );

    // The wordmark takes a share of the height and never more width than it has.
    const logoScale = Math.round(
      clamp(Math.min((c.w * 0.78) / 33, (c.h * 0.33) / 17), 2, 6),
    );
    const logoH = logoScale * 17;
    const tagScale = ui.bodyScale;
    const tagH = tagScale * 7 + ui.gap;

    const top = c.y;
    drawText(g, 'PIXEL', cx, top, { scale: logoScale, color: KERB, align: 'center', tracking: 2 });
    drawText(g, 'PIXEL', cx - logoScale, top - logoScale, {
      scale: logoScale,
      color: BONE,
      align: 'center',
      tracking: 2,
    });
    const second = top + logoScale * 9;
    drawText(g, 'RACER', cx, second, { scale: logoScale, color: KERB, align: 'center', tracking: 2 });
    drawText(g, 'RACER', cx - logoScale, second - logoScale, {
      scale: logoScale,
      color: BONE,
      align: 'center',
      tracking: 2,
    });

    const tagline = ellipsize(t('tagline'), c.w, tagScale);
    drawText(g, tagline, cx, top + logoH + Math.round(ui.gap * 0.5), {
      scale: tagScale,
      color: DIM,
      shadow: INK,
      align: 'center',
    });

    const listTop = top + logoH + tagH;
    const avail = c.y + c.h - listTop;
    // Upright screens give the buttons more of their width; wide ones keep the
    // stack from stretching into a banner.
    const bw = clampWidth(c, ui.portrait ? 0.78 : 0.62, 110, 300);
    const st = stack(labels.length, avail, {
      rowH: Math.max(ui.target, 18),
      gap: Math.max(3, Math.round(ui.gap * 0.6)),
      minRow: 13,
      minGap: 2,
      // Tall screens get taller buttons rather than a bigger hole in the middle.
      maxRow: Math.round(clamp(avail * 0.13, ui.target, 56)),
      maxGap: Math.round(clamp(avail * 0.045, 3, 18)),
    });
    // Sits a touch above the true middle, where the eye expects it.
    const y0 = listTop + Math.max(0, Math.round((avail - st.height) * 0.45));
    labels.forEach((label, i) => {
      this.button(g, cx - bw / 2, y0 + i * (st.rowH + st.gap), bw, st.rowH, label, model.index === i, i);
    });
  }

  /** Car select: the field down one side, the chosen car and its numbers beside it. */
  private drawCar(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel, ctx: MenuContext): void {
    const c = ui.content;
    const names = ctx.specs.map((s) => s.name);
    const spec = ctx.specs[model.carIndex];

    if (this.sideBySide(ui)) {
      const { left, right } = split(c, ui.gap, 0.28, 84, 160);
      this.list(g, ui, left, names, model.index);
      this.carPanel(g, ui, right, spec, ctx.specs);
    } else {
      const listH = this.listHeight(ui, names.length, Math.round(c.h * 0.42));
      this.list(g, ui, { ...c, h: listH }, names, model.index);
      this.carPanel(
        g,
        ui,
        { x: c.x, y: c.y + listH + ui.gap, w: c.w, h: c.h - listH - ui.gap },
        spec,
        ctx.specs,
      );
    }
  }

  /** The chosen car on a stage, with its blurb and stat bars beside or under it. */
  private carPanel(
    g: CanvasRenderingContext2D,
    ui: Ui,
    box: Box,
    spec: CarSpec,
    all: CarSpec[],
  ): void {
    if (box.h < 40 || box.w < 60) return;
    plate(g, box.x, box.y, box.w, box.h);
    const pad = inset(ui);
    const inner: Box = { x: box.x + pad, y: box.y + pad, w: box.w - pad * 2, h: box.h - pad * 2 };

    // A panel that is far taller than it is wide stacks the stage over the
    // numbers; otherwise the car would be a sliver beside a column of text.
    const wide = inner.w >= 230 && inner.w >= inner.h * 0.9;
    const stage: Box = wide
      ? {
          x: inner.x,
          y: inner.y,
          w: Math.round(clamp(inner.w * 0.34, 54, 140)),
          h: inner.h,
        }
      : {
          x: inner.x,
          y: inner.y,
          w: inner.w,
          h: Math.round(clamp(inner.h * 0.44, 40, 260)),
        };
    const info: Box = wide
      ? {
          x: stage.x + stage.w + ui.gap,
          y: inner.y,
          w: inner.w - stage.w - ui.gap,
          h: inner.h,
        }
      : {
          x: inner.x,
          y: stage.y + stage.h + Math.round(ui.gap * 0.6),
          w: inner.w,
          h: inner.h - stage.h - Math.round(ui.gap * 0.6),
        };

    plate(g, stage.x, stage.y, stage.w, stage.h, { fill: '#151b26' });
    const sprite = spec.sprite;
    const scale = Math.max(
      1,
      Math.floor(Math.min((stage.w - 10) / sprite.width, (stage.h - 10) / sprite.height)),
    );
    const bob = Math.round(Math.sin(this.time * 2) * Math.min(2, scale));
    const carX = Math.round(stage.x + stage.w / 2 - (sprite.width * scale) / 2);
    const carY = Math.round(stage.y + stage.h / 2 - (sprite.height * scale) / 2) + bob;
    rect(g, carX + 4, carY + sprite.height * scale - 3, Math.max(2, sprite.width * scale - 8), 3, '#0b0e14');
    g.imageSmoothingEnabled = false;
    g.drawImage(sprite, carX, carY, sprite.width * scale, sprite.height * scale);

    // Name, blurb and bars share whatever the stage left behind.
    let y = info.y;
    const nameScale = fitScale(spec.name, info.w, ui.bodyScale + 1);
    drawText(g, spec.name, info.x, y, { scale: nameScale, color: spec.tint, shadow: INK });
    y += nameScale * 7 + 3;

    const norm = (value: number, pickStat: (s: CarSpec['stats']) => number): number => {
      const values = all.map((s) => pickStat(s.stats));
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      return hi === lo ? 1 : 0.12 + 0.88 * ((value - lo) / (hi - lo));
    };
    const stats = spec.stats;
    const bars: Array<[string, number, string]> = [
      [t('speed'), norm(stats.maxSpeed, (s) => s.maxSpeed), '#e0553f'],
      [t('accel'), norm(stats.accel, (s) => s.accel), '#f2b33d'],
      [t('grip'), norm(stats.grip, (s) => s.grip), '#5fd06a'],
      [t('nitro'), norm(stats.nitroCapacity, (s) => s.nitroCapacity), '#59d8f0'],
      // Gentler on the brakes is better, so this bar is inverted.
      [t('brakes'), norm(-stats.brakeWear, (s) => -s.brakeWear), '#7fd0e8'],
    ];
    const barRowH = Math.max(
      9,
      Math.min(Math.max(13, ui.bodyScale * 7 + 12), Math.floor((info.y + info.h - y) / (bars.length + 2))),
    );
    const barLabel = clamp(Math.floor((barRowH - 3) / 7), 1, 2);
    const barsH = bars.length * barRowH;
    const tankLine = ui.bodyScale * 7 + 2;
    const blurbRoom = info.y + info.h - y - barsH - tankLine - 2;

    if (blurbRoom >= 9) {
      const para = fitParagraph(pick(spec.blurb, spec.blurbPt), info.w, blurbRoom, ui.bodyScale);
      para.lines.forEach((line, i) => {
        drawText(g, line, info.x, y + i * para.line, { scale: para.scale, color: DIM });
      });
      y += para.lines.length * para.line + 3;
    }

    const labelW = Math.max(...bars.map(([label]) => textWidth(label, { scale: barLabel }))) + 5;
    const barW = Math.max(16, info.w - labelW - 2);
    bars.forEach(([label, value, color], i) => {
      const ry = y + i * barRowH;
      if (ry + barRowH > info.y + info.h) return;
      drawText(g, label, info.x, ry + 1, { scale: barLabel, color: BONE });
      segmentBar(g, info.x + labelW, ry, barW, Math.max(5, barRowH - 3), value, color);
    });
    const tankY = y + barsH;
    if (tankY + 7 <= info.y + info.h) {
      const line = `${t('tank')} ${stats.nitroCapacity.toFixed(1)}S   ${t('gears')} ${stats.shiftUp.length + 1}`;
      drawText(g, ellipsize(line, info.w, barLabel), info.x, tankY + 1, {
        scale: barLabel,
        color: '#59d8f0',
      });
    }
  }

  /** Circuit select: the field of circuits, a drawn map and the facts. */
  private drawTrack(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel, ctx: MenuContext): void {
    const c = ui.content;
    const names = ctx.tracks.map((tr) => tr.def.name);
    const track = ctx.tracks[model.trackIndex];

    let panel: Box;
    if (this.sideBySide(ui)) {
      const { left, right } = split(c, ui.gap, 0.3, 96, 180);
      this.list(g, ui, left, names, model.index);
      panel = right;
    } else {
      const listH = this.listHeight(ui, names.length, Math.round(c.h * 0.34));
      this.list(g, ui, { ...c, h: listH }, names, model.index);
      panel = { x: c.x, y: c.y + listH + ui.gap, w: c.w, h: c.h - listH - ui.gap };
    }
    if (panel.h < 40) return;

    plate(g, panel.x, panel.y, panel.w, panel.h);
    const pad = inset(ui);
    const inner: Box = {
      x: panel.x + pad,
      y: panel.y + pad,
      w: panel.w - pad * 2,
      h: panel.h - pad * 2,
    };

    const info = track.info;
    const facts: Array<[string, string]> = [
      [t('surface'), track.def.surface === 'dirt' ? t('dirt') : t('asphalt')],
      [t('length'), `${info.lengthM} M`],
      [t('corners'), String(info.corners)],
      [t('width'), `${track.def.halfWidth * 2} PX`],
      [t('grip'), `${Math.round(track.def.gripScale * 100)}%`],
      [t('difficulty'), '***'.slice(0, info.difficulty)],
    ];

    // Side by side only while the panel is not much taller than it is wide:
    // on an upright phone the map goes on top, where it can be big.
    const wide = inner.w >= 250 && inner.w >= inner.h * 0.9;
    const mapSide = wide
      ? Math.round(Math.min(inner.w * 0.42, inner.h))
      : Math.round(Math.min(inner.w, inner.h * 0.44));
    const mapBox: Box = { x: inner.x, y: inner.y, w: mapSide, h: Math.min(mapSide, inner.h) };
    const text: Box = wide
      ? {
          x: inner.x + mapSide + ui.gap,
          y: inner.y,
          w: inner.w - mapSide - ui.gap,
          h: inner.h,
        }
      : {
          x: inner.x,
          y: inner.y + mapBox.h + Math.round(ui.gap * 0.6),
          w: inner.w,
          h: inner.h - mapBox.h - Math.round(ui.gap * 0.6),
        };

    if (mapBox.w >= 24 && mapBox.h >= 24) {
      const map = this.minimap(track, mapBox.w, mapBox.h);
      g.drawImage(map, mapBox.x, mapBox.y);
    }

    let y = text.y;
    const nameScale = fitScale(track.def.name, text.w, ui.bodyScale + 1);
    drawText(g, track.def.name, text.x, y, { scale: nameScale, color: BONE, shadow: INK });
    y += nameScale * 7 + 3;

    const factRowH = Math.max(
      8,
      Math.min(
        Math.max(ui.bodyScale * 7 + 4, 26),
        Math.floor((text.y + text.h - y) / (facts.length + 1)),
      ),
    );
    const factScale = clamp(Math.floor((factRowH - 2) / 7), 1, 2);
    const factsH = facts.length * factRowH;
    const blurbRoom = text.y + text.h - y - factsH - 2;
    if (blurbRoom >= 9) {
      const para = fitParagraph(
        pick(track.def.tagline, track.def.taglinePt),
        text.w,
        blurbRoom,
        ui.bodyScale,
      );
      para.lines.forEach((line, i) => {
        drawText(g, line, text.x, y + i * para.line, { scale: para.scale, color: DIM });
      });
      y += para.lines.length * para.line + 2;
    }

    facts.forEach(([label, value], i) => {
      const ry = y + i * factRowH;
      if (ry + 7 > text.y + text.h) return;
      drawText(g, label, text.x, ry, { scale: factScale, color: DIM });
      drawText(g, value, text.x + text.w, ry, {
        scale: factScale,
        color: label === t('difficulty') ? KERB : BONE,
        align: 'right',
      });
    });
  }

  /** Conditions: one tile per weather, laid across or stacked when narrow. */
  private drawWeather(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel, ctx: MenuContext): void {
    const c = ui.content;
    const icons = getWeatherIcons();
    const count = ctx.weathers.length;
    const chosen = ctx.weathers[model.weatherIndex];

    const across = Math.floor((c.w - (count - 1) * ui.gap) / count) >= 68;
    const noteH = ui.line * 3 + 4;
    const tilesH = Math.max(40, Math.min(c.h - noteH, Math.round(c.h * 0.62)));

    if (across) {
      const tileW = Math.floor((c.w - (count - 1) * ui.gap) / count);
      // Tiles grow on a tall screen rather than leaving the rest of it blank,
      // and the group sits a little above the middle of what is left.
      const tileH = Math.min(
        tilesH,
        Math.max(Math.round(tileW * 1.15), Math.round(c.h * 0.26)),
        Math.round(c.h * 0.5),
      );
      const totalW = count * tileW + (count - 1) * ui.gap;
      const x0 = Math.round(c.x + (c.w - totalW) / 2);
      const y = c.y + Math.max(0, Math.round((c.h - tileH - ui.gap - noteH) * 0.4));
      ctx.weathers.forEach((weather, i) => {
        this.weatherTile(g, ui, { x: x0 + i * (tileW + ui.gap), y, w: tileW, h: tileH }, weather, icons[weather.id], model.index === i, i);
      });
      this.weatherNote(g, ui, { x: c.x, y: y + tileH + ui.gap, w: c.w, h: c.y + c.h - y - tileH - ui.gap }, chosen);
    } else {
      const st = stack(count, tilesH, {
        rowH: Math.max(ui.target, 26),
        gap: Math.max(3, Math.round(ui.gap * 0.6)),
        minRow: 20,
        minGap: 2,
      });
      ctx.weathers.forEach((weather, i) => {
        this.weatherRow(
          g,
          ui,
          { x: c.x, y: c.y + i * (st.rowH + st.gap), w: c.w, h: st.rowH },
          weather,
          icons[weather.id],
          model.index === i,
          i,
        );
      });
      const used = st.height + ui.gap;
      this.weatherNote(g, ui, { x: c.x, y: c.y + used, w: c.w, h: c.h - used }, chosen);
    }
  }

  private weatherTile(
    g: CanvasRenderingContext2D,
    ui: Ui,
    box: Box,
    weather: WeatherDef,
    icon: HTMLCanvasElement,
    selected: boolean,
    index: number,
  ): void {
    plate(g, box.x, box.y, box.w, box.h, { fill: selected ? PLATE_LIT : PLATE, lit: selected });
    this.hits.push({ ...box, index });

    const label = pick(weather.name, weather.namePt);
    const labelScale = fitScale(label, box.w - 8, ui.bodyScale + 1);
    const labelH = labelScale * 7;
    const room = box.h - labelH - 14;
    const scale = Math.max(1, Math.floor(Math.min(room / icon.height, (box.w - 16) / icon.width)));
    g.imageSmoothingEnabled = false;
    const iconY = box.y + Math.max(5, Math.round((room - icon.height * scale) / 2) + 5);
    g.drawImage(
      icon,
      Math.round(box.x + box.w / 2 - (icon.width * scale) / 2),
      iconY,
      icon.width * scale,
      icon.height * scale,
    );
    drawText(g, label, box.x + box.w / 2, box.y + box.h - labelH - 6, {
      scale: labelScale,
      color: selected ? BONE : DIM,
      shadow: INK,
      align: 'center',
    });
    if (selected) rect(g, box.x + 2, box.y + box.h - 4, box.w - 4, 2, weather.tint);
  }

  private weatherRow(
    g: CanvasRenderingContext2D,
    ui: Ui,
    box: Box,
    weather: WeatherDef,
    icon: HTMLCanvasElement,
    selected: boolean,
    index: number,
  ): void {
    plate(g, box.x, box.y, box.w, box.h, { fill: selected ? PLATE_LIT : PLATE, lit: selected });
    this.hits.push({ ...box, index });
    const scale = Math.max(1, Math.floor((box.h - 8) / icon.height));
    g.imageSmoothingEnabled = false;
    g.drawImage(
      icon,
      box.x + 6,
      Math.round(box.y + box.h / 2 - (icon.height * scale) / 2),
      icon.width * scale,
      icon.height * scale,
    );
    const textX = box.x + 10 + icon.width * scale;
    const label = pick(weather.name, weather.namePt);
    const labelScale = fitScale(label, box.x + box.w - textX - 6, ui.bodyScale + 1);
    drawText(g, label, textX, Math.round(box.y + box.h / 2 - (labelScale * 7) / 2), {
      scale: labelScale,
      color: selected ? BONE : DIM,
      shadow: INK,
    });
    if (selected) rect(g, box.x + 2, box.y + box.h - 4, box.w - 4, 2, weather.tint);
  }

  private weatherNote(g: CanvasRenderingContext2D, ui: Ui, box: Box, weather: WeatherDef): void {
    if (box.h < 9) return;
    const figures = `${t('grip')} ${Math.round(weather.gripMul * 100)}%    ${t('visibility')} ${Math.round(weather.visibility * 100)}%`;
    const figuresH = ui.bodyScale * 7 + 2;
    const para = fitParagraph(
      pick(weather.blurb, weather.blurbPt),
      box.w,
      Math.max(0, box.h - figuresH),
      ui.bodyScale,
    );
    para.lines.forEach((line, i) => {
      drawText(g, line, box.x + box.w / 2, box.y + i * para.line, {
        scale: para.scale,
        color: BONE,
        shadow: INK,
        align: 'center',
      });
    });
    const fy = box.y + para.lines.length * para.line + 2;
    if (fy + figuresH <= box.y + box.h + 2) {
      // The numbers are the point of the line, so it shrinks rather than cuts.
      const fs = fitScale(figures, box.w, ui.bodyScale);
      drawText(g, ellipsize(figures, box.w, fs), box.x + box.w / 2, fy, {
        scale: fs,
        color: weather.tint,
        shadow: INK,
        align: 'center',
      });
    }
  }

  /** Last stop before the lights: how many rivals, and how hard they race. */
  private drawSetup(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel, ctx: MenuContext): void {
    const c = ui.content;
    const pw = clampWidth(c, 1, 160, 380);
    const px = Math.round(c.x + (c.w - pw) / 2);

    const startIndex = SETUP_ROWS.indexOf('start');
    const btnH = Math.max(ui.target, 20);
    const btnW = clampWidth(c, 0.6, 110, 240);
    const btnY = c.y + c.h - btnH;

    // Rows grow with the room above the button, so the panel does not sit as a
    // thin strip at the top of a tall screen.
    const roomAbove = btnY - ui.gap - c.y;
    const rowH = Math.round(
      clamp(roomAbove * 0.1, Math.max(Math.min(ui.target, 30), 18), 44),
    );
    const panelH = rowH * 2 + inset(ui) * 2;

    const order = buildGrid(ctx.specs.length, model.carIndex, model.opponents);
    const chipCap = Math.round(clamp(roomAbove * 0.07, 24, 44));
    const chipW = Math.max(
      14,
      Math.min(chipCap, Math.floor((pw - (order.length - 1) * 3) / order.length)),
    );
    const chipH = Math.min(56, Math.max(18, Math.round(chipW * 1.3)));
    const gridH = chipH + ui.bodyScale * 7 + 4;
    const showGrid = roomAbove - panelH - ui.gap >= gridH + 10;
    // What the group actually needs, so any slack is shared above and below it
    // instead of piling up in the middle.
    const natural =
      panelH +
      ui.gap +
      (showGrid ? gridH + Math.round(ui.gap * 0.6) : 0) +
      ui.bodyScale * 7 * 2;
    const top = c.y + Math.max(0, Math.round((roomAbove - natural) * 0.45));
    plate(g, px, top, pw, panelH);

    const difficultyLabels = [t('easy'), t('normal'), t('hard')];
    const rowsData: Array<{ label: string; value: string; color: string; pips?: { filled: number; total: number } }> = [
      {
        label: t('opponents'),
        value: String(model.opponents),
        color: '#f2b33d',
        pips: { filled: model.opponents, total: MAX_OPPONENTS },
      },
      {
        label: t('difficulty2'),
        value: difficultyLabels[model.difficulty],
        color: ['#5fd06a', '#f2b33d', KERB][model.difficulty],
      },
    ];

    // One label size for both rows, picked so the longest of them still clears
    // the widest value.
    const valueScaleAll = Math.min(ui.bodyScale + 1, 2);
    const widestValue = Math.max(
      ...rowsData.map((row) => textWidth(row.value, { scale: valueScaleAll })),
    );
    const labelRoom = Math.max(24, pw - 14 - widestValue - 20 - 8);
    const labelScale = Math.min(
      ui.bodyScale,
      ...rowsData.map((row) => fitScale(` ${row.label}`, labelRoom, ui.bodyScale)),
    );

    rowsData.forEach((row, i) => {
      const y = top + inset(ui) + i * rowH;
      const selected = model.index === i;
      if (selected) rect(g, px + 3, y, pw - 6, rowH - 2, PLATE_LIT);
      const valueScale = valueScaleAll;
      const valueW = textWidth(row.value, { scale: valueScale });
      const arrowW = selected ? 10 : 0;
      // The value owns the right of the row, so the label is cut to what is
      // left rather than running into it.
      const labelMax = Math.max(24, pw - 14 - valueW - arrowW * 2 - 8);
      const labelText = ellipsize(selected ? `>${row.label}` : ` ${row.label}`, labelMax, labelScale);
      drawText(g, labelText, px + 6, y + Math.round((rowH - labelScale * 7) / 2), {
        scale: labelScale,
        color: selected ? BONE : DIM,
      });
      const labelW = textWidth(labelText, { scale: labelScale }) + 10;

      const vx = px + pw - 8;
      drawText(g, row.value, vx - arrowW, y + Math.round((rowH - valueScale * 7) / 2), {
        scale: valueScale,
        color: row.color,
        align: 'right',
      });
      if (selected) {
        drawText(g, '<', vx - arrowW - valueW - 8, y + Math.round((rowH - 7) / 2), { scale: 1, color: BONE });
        drawText(g, '>', vx, y + Math.round((rowH - 7) / 2), { scale: 1, color: BONE, align: 'right' });
      }

      // Pips showing where the value sits in its range, for the field size.
      if (row.pips) {
        const free = pw - labelW - valueW - arrowW * 2 - 20;
        const pipW = Math.floor(free / row.pips.total);
        const pipX = vx - arrowW - valueW - 12 - row.pips.total * pipW;
        // Pips are the first thing to go when the row runs out of width.
        if (pipW >= 4 && pipX >= px + labelW) {
          const size = Math.min(7, pipW - 2);
          for (let k = 0; k < row.pips.total; k++) {
            const on = k < row.pips.filled;
            const py = y + Math.round((rowH - size) / 2);
            rect(g, pipX + k * pipW, py, size, size, INK);
            rect(g, pipX + k * pipW + 1, py + 1, size - 2, size - 2, on ? row.color : '#2a3346');
          }
        }
      }
      this.hits.push({ x: px + 3, y, w: pw - 6, h: rowH - 2, index: i });
    });

    // Whatever is left between the panel and the button holds the grid and
    // the blurb; both step aside when there is no room for them.
    let y = top + panelH + ui.gap;

    if (showGrid) {
      drawText(g, ellipsize(`${t('gridPreview')}  ${order.length}`, pw, ui.bodyScale), px, y, {
        scale: ui.bodyScale,
        color: DIM,
      });
      const chipY = y + ui.bodyScale * 7 + 3;
      order.forEach((specIndex, slot) => {
        const spec = ctx.specs[specIndex];
        const x = px + slot * (chipW + 3);
        const mine = specIndex === model.carIndex;
        plate(g, x, chipY, chipW, chipH, { fill: mine ? PLATE_LIT : '#1b2130', lit: mine });
        const cs = Math.max(
          1,
          Math.floor(Math.min((chipW - 4) / spec.sprite.width, (chipH - 6) / spec.sprite.height)),
        );
        g.imageSmoothingEnabled = false;
        g.drawImage(
          spec.sprite,
          Math.round(x + chipW / 2 - (spec.sprite.width * cs) / 2),
          Math.round(chipY + chipH / 2 - (spec.sprite.height * cs) / 2),
          spec.sprite.width * cs,
          spec.sprite.height * cs,
        );
        if (mine) rect(g, x + 2, chipY + chipH - 4, chipW - 4, 2, spec.tint);
      });
      y = chipY + chipH + Math.round(ui.gap * 0.6);
    }

    const blurbRoom = btnY - ui.gap - y;
    if (blurbRoom >= 8) {
      const blurbs = [t('easyBlurb'), t('normalBlurb'), t('hardBlurb')];
      const para = fitParagraph(blurbs[model.difficulty], c.w, blurbRoom, ui.bodyScale);
      para.lines.forEach((line, i) => {
        drawText(g, line, ui.w / 2, y + i * para.line, {
          scale: para.scale,
          color: BONE,
          shadow: INK,
          align: 'center',
        });
      });
    }

    this.button(
      g,
      Math.round(c.x + (c.w - btnW) / 2),
      btnY,
      btnW,
      btnH,
      t('startRace'),
      model.index === startIndex,
      startIndex,
    );
  }

  /** The season calendar: three rounds, the points on offer, and the car. */
  private drawCompetition(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel, ctx: MenuContext): void {
    const c = ui.content;
    const tint = ['#5fd06a', '#f2b33d', KERB];
    const labelFor = (label: RoundLabel): string =>
      label === 'easy' ? t('roundEasy') : label === 'medium' ? t('roundMedium') : t('roundHard');

    const bottom = this.calendar(
      g,
      ui,
      ROUNDS.map((round, i) => ({
        tint: tint[i],
        lead: `${t('round')} ${i + 1}`,
        sub: labelFor(round.label),
        name: ctx.tracks.find((tr) => tr.def.id === round.trackId)?.def.name ?? round.trackId,
        detail: `${round.laps} ${t('laps')}`,
        weather: round.weather,
      })),
      t('calendar'),
    );

    const btnH = Math.max(ui.target, 20);
    const btnW = clampWidth(c, 0.62, 120, 250);
    const btnY = c.y + c.h - btnH;
    const notes: Array<[string, string]> = [
      [`${t('points')}  ${POINTS.join(' - ')}`, BONE],
      [t('seasonBlurb'), DIM],
      [t('fieldWarning'), '#f2b33d'],
    ];
    const spec = ctx.specs[model.carIndex];
    this.notesAndCar(g, ui, bottom, btnY, notes, spec);
    this.button(g, Math.round(c.x + (c.w - btnW) / 2), btnY, btnW, btnH, t('startSeason'), true, 0);
  }

  /** The bracket: four rounds, the field shrinking to one. */
  private drawTournament(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel, ctx: MenuContext): void {
    const c = ui.content;
    const tint = ['#5fd06a', '#f2b33d', '#e0813f', KERB];
    const phaseName = (index: number): string =>
      index === 0 ? t('groupStage') : index === 1 ? t('phaseSix') : index === 2 ? t('phaseFour') : t('phaseFinal');

    const bottom = this.calendar(
      g,
      ui,
      PHASES.map((phase, i) => ({
        tint: tint[i],
        lead: phaseName(i),
        sub: `${phase.groups > 1 ? `2 x ${phase.fieldSize}` : String(phase.fieldSize)} > ${phase.advance * phase.groups}`,
        name: ctx.tracks.find((tr) => tr.def.id === phase.trackId)?.def.name ?? phase.trackId,
        detail: `${TOURNAMENT_LAPS} ${t('laps')}`,
        weather: phase.weather,
      })),
      `${t('bracket')}   12 ${t('entrants')}`,
      true,
    );

    const btnH = Math.max(ui.target, 20);
    const btnW = clampWidth(c, 0.68, 130, 270);
    const btnY = c.y + c.h - btnH;
    const specs = getTournamentSpecs();
    const spec = specs[model.carIndex] ?? ctx.specs[model.carIndex];
    this.notesAndCar(
      g,
      ui,
      bottom,
      btnY,
      [
        [t('tournamentBlurb'), DIM],
        [t('finalWarning'), KERB],
      ],
      spec,
    );
    this.button(g, Math.round(c.x + (c.w - btnW) / 2), btnY, btnW, btnH, t('startTournament'), true, 0);
  }

  /**
   * The shared calendar plate used by the championship and the bracket: one
   * row per round, with the columns measured so nothing ever runs into the
   * circuit name or the weather icon.
   */
  private calendar(
    g: CanvasRenderingContext2D,
    ui: Ui,
    entries: Array<{ tint: string; lead: string; sub: string; name: string; detail: string; weather: string }>,
    heading: string,
    leadWide = false,
  ): number {
    const c = ui.content;
    const pw = clampWidth(c, 1, 180, 400);
    const px = Math.round(c.x + (c.w - pw) / 2);
    const pad = inset(ui);
    const headH = ui.bodyScale * 7 + 3;
    // Rows take their share of a tall screen, and their type grows with them.
    const rowH = Math.round(clamp(c.h * 0.075, Math.max(18, Math.min(ui.target, 28)), 44));
    const rowScale = clamp(Math.floor((rowH / 2 - 1) / 7), 1, 2);
    const ph = headH + entries.length * rowH + pad;
    plate(g, px, c.y, pw, ph);
    drawText(g, ellipsize(heading, pw - pad * 2, ui.bodyScale), px + pad, c.y + 4, {
      scale: ui.bodyScale,
      color: DIM,
    });

    const icons = getWeatherIcons();
    const iconW = Math.min(28, rowH - 6);
    const leadW = Math.max(
      ...entries.map((e) =>
        Math.max(textWidth(e.lead, { scale: rowScale }), textWidth(e.sub, { scale: rowScale })),
      ),
    );
    const nameX = px + 10 + Math.min(leadW + 8, Math.round(pw * (leadWide ? 0.46 : 0.36)));
    const nameW = px + pw - nameX - iconW - 10;

    entries.forEach((entry, i) => {
      const y = c.y + headH + i * rowH;
      rect(g, px + 3, y, pw - 6, rowH - 2, i % 2 === 0 ? '#1b2130' : '#20283a');
      rect(g, px + 3, y, 3, rowH - 2, entry.tint);
      const halfA = y + Math.round(rowH / 2) - rowScale * 7 - 1;
      const halfB = y + Math.round(rowH / 2) + 1;
      const leadMax = nameX - px - 12;
      drawText(g, ellipsize(entry.lead, leadMax, rowScale), px + 9, halfA, {
        scale: rowScale,
        color: entry.tint,
      });
      drawText(g, ellipsize(entry.sub, leadMax, rowScale), px + 9, halfB, { scale: rowScale, color: DIM });
      if (nameW > 20) {
        drawText(g, ellipsize(entry.name, nameW, rowScale), nameX, halfA, { scale: rowScale, color: BONE });
        drawText(g, ellipsize(entry.detail, nameW, rowScale), nameX, halfB, {
          scale: rowScale,
          color: DIM,
        });
      }
      const icon = icons[entry.weather];
      if (icon) {
        g.imageSmoothingEnabled = false;
        g.drawImage(icon, px + pw - iconW - 6, y + Math.round((rowH - iconW) / 2), iconW, iconW);
      }
    });

    return c.y + ph + ui.gap;
  }

  /** Centred notes under a calendar, and the player's car if there is room. */
  private notesAndCar(
    g: CanvasRenderingContext2D,
    ui: Ui,
    top: number,
    bottom: number,
    notes: Array<[string, string]>,
    spec: CarSpec,
  ): void {
    const c = ui.content;
    let y = top;
    for (const [text, color] of notes) {
      const room = bottom - ui.gap - y;
      if (room < 8) return;
      const para = fitParagraph(text, c.w, Math.min(room, ui.line * 3), ui.bodyScale);
      para.lines.forEach((line, i) => {
        drawText(g, line, ui.w / 2, y + i * para.line, {
          scale: para.scale,
          color,
          shadow: INK,
          align: 'center',
        });
      });
      y += para.lines.length * para.line + 2;
    }

    const room = bottom - ui.gap - y;
    const nameH = ui.bodyScale * 7;
    if (room < spec.sprite.height + nameH + 4) return;
    const scale = Math.max(1, Math.min(5, Math.floor((room - nameH - 4) / spec.sprite.height)));
    g.imageSmoothingEnabled = false;
    g.drawImage(
      spec.sprite,
      Math.round(ui.w / 2 - (spec.sprite.width * scale) / 2),
      y,
      spec.sprite.width * scale,
      spec.sprite.height * scale,
    );
    drawText(g, spec.name, ui.w / 2, y + spec.sprite.height * scale + 2, {
      scale: ui.bodyScale,
      color: spec.tint,
      shadow: INK,
      align: 'center',
    });
  }

  private drawSound(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel): void {
    const c = ui.content;
    const entries: Array<[string, number | boolean]> = [
      [t('master'), model.sound.master],
      [t('effects'), model.sound.sfx],
      [t('engine'), model.sound.engine],
      [t('mute'), model.sound.muted],
      [t('back'), false],
    ];
    const pw = clampWidth(c, 1, 160, 330);
    const px = Math.round(c.x + (c.w - pw) / 2);
    const pad = inset(ui);
    const st = stack(entries.length, Math.min(c.h, Math.round(c.h * 0.9)) - pad * 2, {
      rowH: Math.max(Math.min(ui.target, 26), 16),
      gap: 2,
      minRow: 14,
      minGap: 1,
    });
    const ph = st.height + pad * 2;
    const py = Math.round(c.y + Math.max(0, (c.h - ph) / 2));
    plate(g, px, py, pw, ph);

    // Measured with the selection marker, so the bar never butts up against
    // the longest label.
    const labelW =
      Math.max(...entries.map(([label]) => textWidth(`>${label}`, { scale: ui.bodyScale }))) + 10;
    const valueW = textWidth('100%', { scale: ui.bodyScale }) + 6;

    entries.forEach(([label, value], i) => {
      const isBack = i === entries.length - 1;
      const y = py + pad + i * (st.rowH + st.gap);
      const selected = model.index === i;
      if (selected) rect(g, px + 3, y, pw - 6, st.rowH, PLATE_LIT);
      drawText(g, selected ? `>${label}` : ` ${label}`, px + 6, y + Math.round((st.rowH - ui.bodyScale * 7) / 2), {
        scale: ui.bodyScale,
        color: selected ? BONE : DIM,
      });
      this.hits.push({ x: px + 3, y, w: pw - 6, h: st.rowH, index: i });
      if (isBack) return;
      if (typeof value === 'number') {
        const barX = px + 6 + labelW;
        const barW = Math.max(12, pw - 12 - labelW - valueW);
        segmentBar(g, barX, y + Math.round((st.rowH - 10) / 2), barW, Math.min(10, st.rowH - 4), value, '#59d8f0');
        drawText(g, `${Math.round(value * 100)}%`, px + pw - 6, y + Math.round((st.rowH - ui.bodyScale * 7) / 2), {
          scale: ui.bodyScale,
          color: BONE,
          align: 'right',
        });
      } else {
        drawText(g, value ? t('on') : t('off'), px + pw - 6, y + Math.round((st.rowH - ui.bodyScale * 7) / 2), {
          scale: ui.bodyScale,
          color: value ? KERB : GO,
          align: 'right',
        });
      }
    });
  }

  private drawControls(g: CanvasRenderingContext2D, ui: Ui, touch: boolean): void {
    const c = ui.content;
    const entries: Array<[string[], string]> = touch
      ? [
          [[t('padLeft')], t('touchSteer')],
          [[t('padGas')], t('touchThrottle')],
          [[t('padBrake')], t('touchBrake')],
          [[t('padBoost')], t('touchNitro')],
          [[t('padDrift')], t('touchDrift')],
          [[t('padPause')], t('touchPause')],
        ]
      : [
          [['W', 'UP'], t('keyAccelerate')],
          [['S', 'DOWN'], t('keyBrake')],
          [['A', 'LEFT'], t('keyLeft')],
          [['D', 'RIGHT'], t('keyRight')],
          [['SHIFT'], t('keyNitro')],
          [['SPACE'], t('keyDrift')],
          [['R'], t('keyRestart')],
          [['ESC'], t('keyPause')],
        ];

    const pw = clampWidth(c, 1, 170, 380);
    const px = Math.round(c.x + (c.w - pw) / 2);
    const pad = inset(ui);
    let top = c.y;
    if (touch) {
      drawText(g, t('touchTitle'), px, top, { scale: 1, color: DIM });
      top += 10;
    }
    const room0 = c.y + c.h - top - pad * 2;
    const st = stack(entries.length, room0, {
      rowH: 17,
      gap: 0,
      minRow: 10,
      minGap: 0,
      // A tall screen gets a taller list instead of a plate stranded at the top.
      maxRow: Math.round(clamp(room0 / entries.length, 17, 34)),
      maxGap: 2,
    });
    // The type is as big as the row AND the width allow: a label cut in half
    // would be worse than a smaller line that reads.
    const keysW = (scale: number): number =>
      Math.max(
        ...entries.map(([keys]) =>
          keys.reduce((sum, key) => sum + textWidth(key, { scale }) + 14, 0),
        ),
      );
    const actionsW = (scale: number): number =>
      Math.max(...entries.map(([, action]) => textWidth(action, { scale })));
    let rowScale = clamp(Math.floor((st.rowH - 6) / 7), 1, 2);
    while (rowScale > 1 && keysW(rowScale) + actionsW(rowScale) + pad * 2 + 8 > pw) rowScale--;
    const capH = rowScale * 7 + 6;
    const ph = st.height + pad * 2;
    // Centred in what is left, a touch above the middle.
    const py = top + Math.max(0, Math.round((c.y + c.h - top - ph) * 0.35));
    plate(g, px, py, pw, ph);

    entries.forEach(([keys, action], i) => {
      const y = py + pad + i * (st.rowH + st.gap);
      let x = px + pad;
      for (const key of keys) {
        x += this.keycap(g, x, y + Math.round((st.rowH - capH) / 2), key, pw * 0.4, rowScale) + 4;
      }
      const room = px + pw - pad - x - 4;
      if (room > 12) {
        drawText(g, ellipsize(action, room, rowScale), px + pw - pad, y + Math.round((st.rowH - rowScale * 7) / 2), {
          scale: rowScale,
          color: BONE,
          align: 'right',
        });
      }
    });
  }

  /** How to play: the page is re-wrapped to whatever width there is. */
  private drawHowTo(g: CanvasRenderingContext2D, ui: Ui): void {
    const c = ui.content;
    const pad = inset(ui);
    // The page arrives pre-broken into lines; join it back into paragraphs so
    // it can be re-wrapped to this screen instead of the one it was written for.
    const paragraphs: string[] = [];
    let current = '';
    for (const line of page('howTo')) {
      if (line === '') {
        if (current) paragraphs.push(current);
        current = '';
      } else {
        current = current ? `${current} ${line}` : line;
      }
    }
    if (current) paragraphs.push(current);

    const innerW = c.w - pad * 2;
    const room = c.h - pad * 2;
    // One size for the whole page: a paragraph that shrank on its own would
    // read as a different, lesser kind of text.
    const layoutAt = (scale: number): { blocks: Array<{ lines: string[]; line: number; scale: number }>; height: number } => {
      const lineH = scale * 7 + Math.max(2, scale);
      const gapH = Math.max(2, Math.round(lineH * 0.4));
      const blocks: Array<{ lines: string[]; line: number; scale: number }> = [];
      let height = 0;
      for (const para of paragraphs) {
        const lines = wrapToWidth(para, innerW, scale);
        blocks.push({ lines, line: lineH, scale });
        height += lines.length * lineH + gapH;
      }
      return { blocks, height };
    };
    let laid = layoutAt(ui.bodyScale);
    for (let scale = ui.bodyScale - 1; scale >= 1 && laid.height > room; scale--) laid = layoutAt(scale);
    // Still too long for a very short screen: drop whole paragraphs from the
    // end rather than squeezing the type further.
    const blocks: Array<{ lines: string[]; line: number; scale: number }> = [];
    let budget = room;
    for (const block of laid.blocks) {
      const need = block.lines.length * block.line + Math.max(2, Math.round(block.line * 0.4));
      if (need > budget) break;
      blocks.push(block);
      budget -= need;
    }

    const baseGap = blocks.length ? Math.max(2, Math.round(blocks[0].line * 0.4)) : 2;
    const text = blocks.reduce((sum, b) => sum + b.lines.length * b.line, 0);
    // Leftover height becomes air between the paragraphs, so a short page reads
    // as a laid-out page instead of a block of text with a hole under it.
    const slack = Math.max(0, c.h - pad * 2 - text - baseGap * blocks.length);
    const gapH = baseGap + (blocks.length ? Math.min(Math.round(slack / blocks.length), baseGap * 3) : 0);
    const used = text + gapH * blocks.length + pad * 2;
    plate(g, c.x, c.y, c.w, Math.min(c.h, used));
    let y = c.y + pad;
    for (const block of blocks) {
      block.lines.forEach((line, i) => {
        drawText(g, line, c.x + pad, y + i * block.line, { scale: block.scale, color: DIM });
      });
      y += block.lines.length * block.line + gapH;
    }
  }

  /** Language picker: the active one keeps a lit plate and a kerb marker. */
  private drawLanguage(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel): void {
    const c = ui.content;
    const bw = clampWidth(c, 0.7, 130, 260);
    const st = stack(LANGUAGES.length, c.h, {
      rowH: Math.max(ui.target, 20),
      gap: ui.gap,
      minRow: 16,
      minGap: 3,
    });
    const x = Math.round(c.x + (c.w - bw) / 2);
    const y0 = Math.round(c.y + Math.max(0, (c.h - st.height) / 3));
    LANGUAGES.forEach((entry, i) => {
      const y = y0 + i * (st.rowH + st.gap);
      this.button(g, x, y, bw, st.rowH, entry.label, model.index === i, i);
      if (entry.id === model.language && x - 12 >= 0) {
        // Chequered tick beside the language actually in use.
        for (let k = 0; k < 3; k++) {
          rect(g, x - 12 + k * 3, y + st.rowH / 2 - 3, 3, 3, k % 2 === 0 ? BONE : KERB);
          rect(g, x - 12 + k * 3, y + st.rowH / 2, 3, 3, k % 2 === 0 ? KERB : BONE);
        }
      }
    });
  }

  /** In-race pause menu: the rows on a plate over a darkened track. */
  private drawPause(g: CanvasRenderingContext2D, ui: Ui, model: MenuModel): void {
    const c = this.untitled(ui);
    const labels = PAUSE_ROWS.map((row) =>
      row === 'settings' ? t('settings') : row === 'quit' ? t('toMenu') : t('resume'),
    );
    const pad = inset(ui);
    const titleScale = Math.min(ui.bodyScale + 1, 3);
    const headH = titleScale * 7 + 8;
    const bw = clampWidth(c, 0.72, 130, 250);
    const st = stack(labels.length, c.h - headH - pad * 2, {
      rowH: Math.max(ui.target, 20),
      gap: Math.max(3, Math.round(ui.gap * 0.6)),
      minRow: 15,
      minGap: 2,
    });
    const box = centreBox(c, bw + pad * 2 + 8, headH + st.height + pad * 2);
    plate(g, box.x, box.y, box.w, box.h, { fill: '#1b2130' });
    drawText(g, t('paused'), box.x + box.w / 2, box.y + pad, {
      scale: titleScale,
      color: BONE,
      shadow: INK,
      align: 'center',
    });
    chequer(g, box.x + pad, box.y + pad + titleScale * 7 + 2, box.w - pad * 2, 4);
    const bx = Math.round(box.x + (box.w - bw) / 2);
    labels.forEach((label, i) => {
      this.button(g, bx, box.y + pad + headH + i * (st.rowH + st.gap), bw, st.rowH, label, model.index === i, i);
    });
  }

  /** A centred column of buttons, used by the settings list. */
  private drawButtons(g: CanvasRenderingContext2D, ui: Ui, index: number, labels: string[]): void {
    const c = ui.content;
    const bw = clampWidth(c, 0.62, 120, 260);
    const st = stack(labels.length, c.h, {
      rowH: Math.max(ui.target, 20),
      gap: Math.max(3, Math.round(ui.gap * 0.6)),
      minRow: 14,
      minGap: 2,
    });
    const x = Math.round(c.x + (c.w - bw) / 2);
    const y0 = Math.round(c.y + Math.max(0, (c.h - st.height) / 3));
    labels.forEach((label, i) => {
      this.button(g, x, y0 + i * (st.rowH + st.gap), bw, st.rowH, label, index === i, i);
    });
  }

  // ---- pieces --------------------------------------------------------------

  /** True when there is room for a list beside a detail panel. */
  private sideBySide(ui: Ui): boolean {
    return ui.content.w >= 300 && !ui.portrait && ui.content.h >= 120;
  }

  private listHeight(ui: Ui, count: number, max: number): number {
    const st = stack(count, max - 6, {
      rowH: Math.max(Math.min(ui.target, 24), 14),
      gap: 1,
      minRow: 11,
      minGap: 0,
    });
    return st.height + 6;
  }

  private button(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    selected: boolean,
    index: number,
  ): void {
    const nudge = selected ? Math.round(Math.sin(this.time * 6) * 1) : 0;
    plate(g, x, y + nudge, w, h, { fill: selected ? PLATE_LIT : PLATE, lit: selected });
    if (selected && h >= 14) {
      // Kerb slabs down both edges mark the active button.
      for (let i = 0; i < Math.floor((h - 8) / 6); i++) {
        const c = i % 2 === 0 ? KERB : BONE;
        rect(g, x + 3, y + nudge + 4 + i * 6, 3, 5, c);
        rect(g, x + w - 6, y + nudge + 4 + i * 6, 3, 5, c);
      }
    }
    // Long labels (and longer translations) step down a size rather than
    // spilling over the edges of the plate.
    const room = w - (selected ? 20 : 12);
    const scale = Math.min(fitScale(label, room, this.ui.bodyScale + 1), Math.max(1, Math.floor((h - 4) / 7)));
    drawText(g, ellipsize(label, room, scale), x + w / 2, y + nudge + Math.round((h - scale * 7) / 2), {
      scale,
      color: selected ? BONE : DIM,
      shadow: INK,
      align: 'center',
    });
    this.hits.push({ x, y, w, h, index });
  }

  /** The scrolling-free column of names used by the car and circuit screens. */
  private list(
    g: CanvasRenderingContext2D,
    ui: Ui,
    box: Box,
    labels: string[],
    selected: number,
  ): void {
    const st = stack(labels.length, box.h - 8, {
      rowH: Math.max(Math.min(ui.target, 24), 14),
      gap: 1,
      minRow: 11,
      minGap: 0,
    });
    plate(g, box.x, box.y, box.w, Math.min(box.h, st.height + 8));
    labels.forEach((label, i) => {
      const ry = box.y + 4 + i * (st.rowH + st.gap);
      const active = i === selected;
      if (active) {
        rect(g, box.x + 3, ry, box.w - 6, st.rowH, PLATE_LIT);
        rect(g, box.x + 3, ry, 2, st.rowH, KERB);
      }
      const scale = Math.min(ui.bodyScale, Math.max(1, Math.floor((st.rowH - 2) / 7)));
      drawText(
        g,
        ellipsize(active ? `>${label}` : ` ${label}`, box.w - 10, scale),
        box.x + 6,
        ry + Math.round((st.rowH - scale * 7) / 2),
        { scale, color: active ? BONE : DIM },
      );
      this.hits.push({ x: box.x + 3, y: ry, w: box.w - 6, h: st.rowH, index: i });
    });
  }

  /** A drawn key cap; returns its width so rows can lay several out. */
  private keycap(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string,
    maxW = 999,
    scale = 1,
  ): number {
    const text = ellipsize(label, Math.max(10, maxW - 10), scale);
    const w = textWidth(text, { scale }) + 10;
    const h = scale * 7 + 6;
    rect(g, x, y, w, h, INK);
    rect(g, x + 1, y + 1, w - 2, h - 2, '#39445a');
    rect(g, x + 1, y + 1, w - 2, 1, '#6d7f9e');
    drawText(g, text, x + w / 2, y + 3, { scale, color: BONE, align: 'center' });
    return w;
  }

  /** Track map drawn from the real centre line, cached per track and size. */
  private minimap(track: Track, w: number, h: number): HTMLCanvasElement {
    const key = `${track.def.id}:${w}x${h}`;
    const cached = this.minimaps.get(key);
    if (cached) return cached;

    const cv = makeCanvas(w, h);
    const g = ctx2d(cv);
    const theme = track.def.theme;
    rect(g, 0, 0, w, h, INK);
    rect(g, 1, 1, w - 2, h - 2, theme.grass.dark);

    // Stipple the grass so the map is pixel art, not a flat swatch. Seeded,
    // so a given circuit always draws the same map.
    const rand = rng(track.def.decorSeed);
    for (let i = 0; i < (w * h) / 26; i++) {
      const px = 1 + Math.floor(rand() * (w - 2));
      const py = 1 + Math.floor(rand() * (h - 2));
      rect(g, px, py, 1, 1, rand() < 0.5 ? theme.grass.base : theme.grass.deep);
    }

    const pad = 10;
    const scale = Math.min((w - pad * 2) / track.def.worldW, (h - pad * 2) / track.def.worldH);
    const ox = (w - track.def.worldW * scale) / 2;
    const oy = (h - track.def.worldH * scale) / 2;
    const at = (i: number): { x: number; y: number } => {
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
    trace(8, theme.shoulder);
    trace(5, theme.surface.base);

    // Start/finish marker on the line itself.
    const start = at(0);
    const nx = Math.round(start.x);
    const ny = Math.round(start.y);
    for (let i = 0; i < 4; i++) {
      rect(g, nx - 4 + i * 2, ny - 3, 2, 3, i % 2 === 0 ? BONE : INK);
      rect(g, nx - 4 + i * 2, ny, 2, 3, i % 2 === 0 ? INK : BONE);
    }

    this.minimaps.set(key, cv);
    return cv;
  }
}
