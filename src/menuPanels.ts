/**
 * Panels a screen hands a box to and forgets about: the championship calendar
 * and the note under the weather picker. Neither knows anything about the menu
 * beyond the box it is given.
 */
import { clamp } from './math';
import { drawText, textWidth } from './font';
import { clampWidth, ellipsize, fitParagraph, fitScale, type Box, type Ui } from './layout';
import { pick, t } from './i18n';
import { BONE, DIM, INK, inset, plate, readable, rect } from './widgets';
import { getWeatherIcons } from './icons';
import type { WeatherDef } from './weather';

/**
 * The shared calendar plate used by the championship and the bracket: one
 * row per round, with the columns measured so nothing ever runs into the
 * circuit name or the weather icon.
 */
export function calendar(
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
  // The heading sits at the top of the plate; the first row starts clear of
  // its last pixel row rather than painting over it.
  const headH = ui.bodyScale * 7 + 7;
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

export function weatherNote(g: CanvasRenderingContext2D, ui: Ui, box: Box, weather: WeatherDef): void {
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
      color: readable(weather.tint),
      shadow: INK,
      align: 'center',
    });
  }
}
