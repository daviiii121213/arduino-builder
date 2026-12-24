import { drawText, textWidth } from './font';
import { clamp } from './math';
import { ellipsize, fitScale, uiFor, type Ui } from './layout';
import { t } from './i18n';
import type { Standing } from './championship';
import type { CarSpec } from './cars';

/**
 * The championship table, drawn in the same plate-and-kerb style as the menus.
 * Used between rounds and again, in miniature, on the champion screen.
 */

const INK = '#0d1014';
const BONE = '#f2f0e8';
const DIM = '#98a0ad';
const KERB = '#c8332b';
const PLATE = '#232936';
const ROW_A = '#1b2130';
const ROW_B = '#20283a';

export interface TableOptions {
  /** Column of points scored in the round just run. */
  showRacePoints?: boolean;
  /** Points column; off for a knockout, where there are no points. */
  showPoints?: boolean;
  rowHeight?: number;
  /** Car tints, so a driver's row carries their colour. */
  specs?: CarSpec[];
}

function rect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Through and out, drawn as shapes so the news does not depend on seeing red
 *  and green apart: a tick for a driver who goes on, a cross for one who does not. */
const TICK = ['.....', '....#', '#..#.', '.#.#.', '..#..'];
const CROSS = ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'];
/** Side of the mark, in buffer pixels, at a given type scale. */
export const MARK_W = 5;

function statusMark(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  advanced: boolean,
  color: string,
): void {
  const rows = advanced ? TICK : CROSS;
  g.fillStyle = color;
  rows.forEach((line, ry) => {
    for (let cx = 0; cx < line.length; cx++) {
      if (line[cx] === '#') g.fillRect(x + cx * scale, y + ry * scale, scale, scale);
    }
  });
}

/** Draws the table and returns the height it used. Columns are measured, so a
 * narrow table drops the driver's name to an initial rather than overlapping. */
export function drawTable(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  rows: Standing[],
  opts: TableOptions = {},
): number {
  const rowH = opts.rowHeight ?? 13;
  const showRace = opts.showRacePoints ?? true;
  const showPoints = opts.showPoints ?? true;
  // Type grows with the rows, so a table given more height reads better rather
  // than floating in its own plate.
  const scale = clamp(Math.floor((rowH - 3) / 7), 1, 2);
  const headH = scale * 7 + 3;
  const height = headH + rows.length * rowH + 6;

  rect(g, x - 2, y - 2, w + 4, height + 4, INK);
  rect(g, x, y, w, height, PLATE);

  const posW = Math.max(textWidth('88', { scale }), textWidth(t('pos'), { scale }));
  const raceW = showRace
    ? Math.max(textWidth('+10', { scale }), textWidth(t('raceCol'), { scale })) + 8
    : 0;
  const totalW = showPoints
    ? Math.max(textWidth('100', { scale }), textWidth(t('pts'), { scale })) + 8
    : 0;
  const posX = x + 5;
  // Six pixels of air after the widest position, so POS never touches the name.
  const nameX = posX + posW + 6;
  const nameW = Math.max(10, x + w - nameX - raceW - totalW - 6);
  const raceX = x + w - totalW - 6;
  const totalX = x + w - 6;

  drawText(g, t('pos'), posX, y + 3, { scale, color: DIM });
  drawText(g, ellipsize(t('driver'), nameW, scale), nameX, y + 3, { scale, color: DIM });
  if (showRace) drawText(g, t('raceCol'), raceX, y + 3, { scale, color: DIM, align: 'right' });
  if (showPoints) drawText(g, t('pts'), totalX, y + 3, { scale, color: DIM, align: 'right' });

  rows.forEach((row, i) => {
    const ry = y + headH + i * rowH;
    rect(g, x + 2, ry, w - 4, rowH - 1, i % 2 === 0 ? ROW_A : ROW_B);
    if (row.isPlayer) {
      rect(g, x + 2, ry, w - 4, rowH - 1, '#33405a');
      rect(g, x + 2, ry, 2, rowH - 1, KERB);
    }
    const tint = opts.specs?.[row.carIndex]?.tint;
    const ty = ry + Math.max(1, Math.round((rowH - 1 - scale * 7) / 2));
    drawText(g, String(row.place), posX, ty, { scale, color: row.isPlayer ? BONE : DIM });
    drawText(g, ellipsize(row.name, nameW, scale), nameX, ty, {
      scale,
      color: row.isPlayer ? BONE : (tint ?? DIM),
    });
    if (showRace) {
      const gained = row.lastPosition > 0 ? `+${row.lastPoints}` : '-';
      drawText(g, gained, raceX, ty, { scale, color: row.lastPoints > 0 ? '#5fd06a' : DIM, align: 'right' });
    }
    if (showPoints) {
      drawText(g, String(row.points), totalX, ty, { scale, color: BONE, align: 'right' });
    }
  });

  return height;
}

export interface PhaseRow {
  place: number;
  name: string;
  advanced: boolean;
  isPlayer: boolean;
  tint?: string;
}

export interface PhaseView {
  title: string;
  subtitle: string;
  groups: Array<{ label: string; rows: PhaseRow[] }>;
  /** Rows above this line go through; drawn as a cut across the table. */
  cut: number;
  nextLine: string;
  playerOut: boolean;
  outMessage: string;
  hint: string;
  time: number;
}

/**
 * The elimination screen: who went through, who is out, and what comes next.
 * Two columns for the group stage, one for every round after it.
 */
export function drawPhaseScreen(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: PhaseView,
  ui: Ui = uiFor(w, h),
): void {
  rect(g, 0, 0, w, h, 'rgba(8,10,16,0.88)');
  for (let i = 0; i * 6 < w; i++) {
    // The last tile is cut to the buffer: widths are rarely a multiple of six.
    const tile = Math.min(6, w - i * 6);
    rect(g, i * 6, 0, tile, ui.ruleH, i % 2 === 0 ? BONE : INK);
    rect(g, i * 6, h - ui.ruleH, tile, ui.ruleH, i % 2 === 0 ? INK : BONE);
  }

  const room = w - ui.pad * 2;
  const titleScale = fitScale(view.title, room, ui.bodyScale + 1);
  const subScale = fitScale(view.subtitle, room, ui.bodyScale);
  const titleY = ui.ruleH + Math.round(ui.pad * 0.6);
  const subY = titleY + titleScale * 7 + 3;
  drawText(g, view.title, w / 2, titleY, { scale: titleScale, color: BONE, shadow: INK, align: 'center' });
  drawText(g, ellipsize(view.subtitle, room, subScale), w / 2, subY, {
    scale: subScale,
    color: '#f2c14e',
    shadow: INK,
    align: 'center',
  });

  const top = subY + subScale * 7 + ui.gap;
  const footY = h - ui.ruleH - ui.gap - ui.bodyScale * 7;
  const tallest = Math.max(...view.groups.map((gr) => gr.rows.length));

  // Groups sit side by side while there is width for them, and stack when
  // there is not — which is what a phone held upright gets.
  const columns = view.groups.length;
  const sideBySide =
    columns === 1 ||
    ((w - ui.pad * 2 - (columns - 1) * ui.gap) / columns >= 136 && w >= h * 0.75);
  const perColumn = sideBySide ? 1 : columns;
  const bandH = Math.floor((footY - top - ui.gap * (perColumn - 1)) / perColumn);
  const rowH = Math.round(clamp((bandH - 18) / tallest, 8, 22));
  const rowScale = clamp(Math.floor((rowH - 3) / 7), 1, 2);
  const headRow = rowScale * 7 + 5;
  const colW = sideBySide
    ? Math.min(300, Math.floor((w - ui.pad * 2 - (columns - 1) * ui.gap) / columns))
    : Math.min(360, w - ui.pad * 2);
  const totalW = sideBySide ? columns * colW + (columns - 1) * ui.gap : colW;
  const x0 = Math.round((w - totalW) / 2);
  // Whatever the tables do not need is shared above and below them.
  const blockH = sideBySide
    ? tallest * rowH + headRow + 6
    : perColumn * (tallest * rowH + headRow + 6) + (perColumn - 1) * ui.gap;
  const top0 = top + Math.max(0, Math.round((footY - top - blockH - ui.line) * 0.35));

  view.groups.forEach((group, ci) => {
    const x = sideBySide ? x0 + ci * (colW + ui.gap) : x0;
    const y = sideBySide ? top0 : top0 + ci * (tallest * rowH + headRow + 6 + ui.gap);
    const height = group.rows.length * rowH + headRow + 6;
    rect(g, x - 2, y - 2, colW + 4, height + 4, INK);
    rect(g, x, y, colW, height, PLATE);
    drawText(g, ellipsize(group.label, colW - 10, rowScale), x + 5, y + 3, {
      scale: rowScale,
      color: DIM,
    });

    // Every row carries the tick or the cross; the word only joins it when the
    // name would still have room to be a name rather than an initial.
    const wordW = Math.max(
      textWidth(t('through'), { scale: rowScale }),
      textWidth(t('eliminated'), { scale: rowScale }),
    );
    const markW = MARK_W * rowScale;
    const nameX = x + 6 + textWidth('88', { scale: rowScale }) + 5;
    const nameFloor = textWidth('MMMMM', { scale: rowScale });
    const showWord = x + colW - nameX - (markW + 6 + wordW + 6) - 4 >= nameFloor;
    const stateW = markW + 6 + (showWord ? wordW : 0) + 6;
    const nameW = Math.max(10, x + colW - nameX - stateW - 4);

    group.rows.forEach((row, i) => {
      const ry = y + headRow + i * rowH;
      rect(g, x + 2, ry, colW - 4, rowH - 1, i % 2 === 0 ? ROW_A : ROW_B);
      if (row.isPlayer) {
        rect(g, x + 2, ry, colW - 4, rowH - 1, '#33405a');
        rect(g, x + 2, ry, 2, rowH - 1, KERB);
      }
      const ty = ry + Math.max(1, Math.round((rowH - 1 - rowScale * 7) / 2));
      drawText(g, String(row.place), x + 6, ty, { scale: rowScale, color: row.isPlayer ? BONE : DIM });
      drawText(g, ellipsize(row.name, nameW, rowScale), nameX, ty, {
        scale: rowScale,
        color: row.isPlayer ? BONE : (row.tint ?? DIM),
      });
      const stateColor = row.advanced ? '#5fd06a' : '#c8332b';
      if (showWord) {
        drawText(g, row.advanced ? t('through') : t('eliminated'), x + colW - 5, ty, {
          scale: rowScale,
          color: stateColor,
          align: 'right',
        });
      }
      statusMark(
        g,
        x + colW - 5 - (showWord ? wordW + 6 : 0) - markW,
        ty + rowScale,
        rowScale,
        row.advanced,
        stateColor,
      );
    });

    // The cut: a chequered line under the last car that goes through.
    const cutY = y + headRow - 1 + view.cut * rowH;
    if (cutY < y + height) {
      for (let i = 0; i * 4 < colW - 4; i++) {
        rect(g, x + 2 + i * 4, cutY, Math.min(4, colW - 4 - i * 4), 1, i % 2 === 0 ? BONE : KERB);
      }
    }
  });

  const tablesBottom = top0 + blockH + Math.round(ui.gap * 0.6);
  const note = view.playerOut ? view.outMessage : view.nextLine;
  if (note && tablesBottom + ui.bodyScale * 7 <= footY) {
    // The line that says what happens next shrinks to fit rather than cutting.
    const noteScale = fitScale(note, room, ui.bodyScale);
    drawText(g, ellipsize(note, room, noteScale), w / 2, tablesBottom, {
      scale: noteScale,
      color: view.playerOut ? KERB : BONE,
      shadow: INK,
      align: 'center',
    });
  }

  if (Math.floor(view.time * 2) % 2 === 0) {
    drawText(g, ellipsize(view.hint, room, ui.bodyScale), w / 2, footY, {
      scale: ui.bodyScale,
      color: DIM,
      shadow: INK,
      align: 'center',
    });
  }
}

export interface StandingsView {
  rows: Standing[];
  /** 1-based round just completed. */
  round: number;
  totalRounds: number;
  /** Where the player came in the race just run. */
  playerPosition: number;
  playerPoints: number;
  /** Line describing the next round, empty when the season is over. */
  nextRound: string;
  specs: CarSpec[];
  /** Blink phase for the prompt. */
  time: number;
}

/** The between-rounds screen: race result on top, championship table below. */
export function drawStandingsScreen(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: StandingsView,
  ui: Ui = uiFor(w, h),
): void {
  rect(g, 0, 0, w, h, 'rgba(8,10,16,0.86)');

  // Chequered rules top and bottom, the same device the menus use.
  for (let i = 0; i * 6 < w; i++) {
    // The last tile is cut to the buffer: widths are rarely a multiple of six.
    const tile = Math.min(6, w - i * 6);
    rect(g, i * 6, 0, tile, ui.ruleH, i % 2 === 0 ? BONE : INK);
    rect(g, i * 6, h - ui.ruleH, tile, ui.ruleH, i % 2 === 0 ? INK : BONE);
  }

  const room = w - ui.pad * 2;
  const titleScale = fitScale(t('standings'), room, ui.bodyScale + 1);
  const subtitle = `${t('round')} ${view.round}/${view.totalRounds}   ${t('youFinished')} P${view.playerPosition}  +${view.playerPoints} ${t('pts')}`;
  const subScale = fitScale(subtitle, room, ui.bodyScale);
  const titleY = ui.ruleH + Math.round(ui.pad * 0.6);
  const subY = titleY + titleScale * 7 + 3;
  drawText(g, t('standings'), w / 2, titleY, { scale: titleScale, color: BONE, shadow: INK, align: 'center' });
  drawText(g, ellipsize(subtitle, room, subScale), w / 2, subY, {
    scale: subScale,
    color: '#f2c14e',
    shadow: INK,
    align: 'center',
  });

  const top = subY + subScale * 7 + ui.gap;
  const footY = h - ui.ruleH - ui.gap - ui.bodyScale * 7;
  const nextH = view.nextRound ? ui.bodyScale * 7 + ui.gap : 0;
  const rowH = Math.round(
    clamp((footY - top - nextH - 18) / Math.max(1, view.rows.length), 8, 22),
  );
  const tableW = Math.round(clamp(w * 0.72, Math.min(170, room), 360));
  const tableX = Math.round((w - tableW) / 2);
  // The table sits a little above the middle of the space it has, so a tall
  // screen does not leave it pinned under the heading.
  const tableH = (rowH > 10 ? rowH - 3 + 4 : 10) + view.rows.length * rowH + 6;
  const tableY = top + Math.max(0, Math.round((footY - nextH - top - tableH) * 0.35));
  const used = drawTable(g, tableX, tableY, tableW, view.rows, { specs: view.specs, rowHeight: rowH });

  if (view.nextRound) {
    const line = `${t('nextRound')}: ${view.nextRound}`;
    const y = tableY + used + Math.round(ui.gap * 0.8);
    if (y + ui.bodyScale * 7 <= footY) {
      drawText(g, ellipsize(line, room, ui.bodyScale), w / 2, y, {
        scale: ui.bodyScale,
        color: BONE,
        shadow: INK,
        align: 'center',
      });
    }
  }

  if (Math.floor(view.time * 2) % 2 === 0) {
    drawText(g, ellipsize(t('continueRace'), room, ui.bodyScale), w / 2, footY, {
      scale: ui.bodyScale,
      color: DIM,
      shadow: INK,
      align: 'center',
    });
  }
}
