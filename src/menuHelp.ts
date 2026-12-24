/**
 * The two help pages under SETTINGS: what the controls are, and how to play.
 *
 * Both are pure drawing against a `Ui` box — no menu state, no hit testing —
 * so they live out here rather than in the renderer, which is where the
 * screens that do carry state belong.
 */
import { clamp } from './math';
import { drawText, textWidth } from './font';
import { clampWidth, ellipsize, stack, wrapToWidth, type Ui } from './layout';
import { page, t } from './i18n';
import { BONE, DIM, inset, keycap, plate } from './widgets';

export function drawControls(
  g: CanvasRenderingContext2D,
  ui: Ui,
  touch: boolean,
  gamepad = false,
  steer: 'stick' | 'wheel' | 'arrows' = 'stick',
): void {
  const c = ui.content;
  // The page lists whichever device the player last used, so the help is
  // about the thing in their hands.
  const entries: Array<[string[], string]> = gamepad
    ? [
        [[t('padStick')], t('gamepadSteer')],
        [[t('padTriggerR')], t('gamepadThrottle')],
        [[t('padTriggerL')], t('gamepadBrake')],
        [[t('padButtonX')], t('gamepadNitro')],
        [[t('padButtonY')], t('gamepadDrift')],
        [[t('padDpad')], t('gamepadMenu')],
        [[t('padButtonA')], t('gamepadSelect')],
        [[t('padButtonB')], t('gamepadBack')],
        [[t('padStart')], t('gamepadPause')],
      ]
    : touch
    ? [
        steer === 'wheel'
          ? [[t('padWheel')], t('touchWheel')]
          : steer === 'arrows'
            ? [[t('padArrows')], t('touchArrows')]
            : [[t('padLeft')], t('touchSteer')],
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
  const heading = gamepad ? t('gamepadTitle') : touch ? t('touchTitle') : '';
  if (heading) {
    drawText(g, heading, px, top, { scale: 1, color: DIM });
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
      x += keycap(g, x, y + Math.round((st.rowH - capH) / 2), key, pw * 0.4, rowScale) + 4;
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
export function drawHowTo(g: CanvasRenderingContext2D, ui: Ui): void {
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
