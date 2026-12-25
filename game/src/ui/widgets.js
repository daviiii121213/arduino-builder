// Shared interface pieces, so every screen reads as one object.

import { chequerStrip, patternTile } from '../art/env.js';
import { UI, mix } from '../palette.js';
import { FONT_TINY } from '../render.js';
import { clamp, clamp01, damp } from '../util.js';

/** A panel with cut corners: what stops the interface looking like boxes. */
export function panel(r, x, y, w, h, style = {}) {
  const fill = style.fill ?? UI.panel;
  const border = style.border ?? UI.line;
  const a = style.alpha ?? 1;
  const cut = 3;
  r.rect(x + cut, y, w - cut * 2, h, fill, a);
  r.rect(x, y + cut, cut, h - cut * 2, fill, a);
  r.rect(x + w - cut, y + cut, cut, h - cut * 2, fill, a);
  if (style.pattern && style.pattern !== 'none') {
    const tile = patternTile(style.pattern, mix(fill, UI.line, 0.6));
    r.pushClip(x + 1, y + 1, w - 2, h - 2);
    r.tile(tile, x + 1, y + 1, w - 2, h - 2, 0, 0, 0.45 * a);
    r.popClip();
  }
  r.line(x + cut, y, x + w - cut - 1, y, border, a);
  r.line(x + cut, y + h - 1, x + w - cut - 1, y + h - 1, border, a);
  r.line(x, y + cut, x, y + h - cut - 1, border, a);
  r.line(x + w - 1, y + cut, x + w - 1, y + h - cut - 1, border, a);
  for (let i = 0; i < cut; i++) {
    r.rect(x + cut - 1 - i, y + i, 1, 1, border, a);
    r.rect(x + w - cut + i, y + i, 1, 1, border, a);
    r.rect(x + cut - 1 - i, y + h - 1 - i, 1, 1, border, a);
    r.rect(x + w - cut + i, y + h - 1 - i, 1, 1, border, a);
  }
  if (style.accent) r.rect(x + cut + 2, y + 1, Math.min(18, w - cut * 2 - 4), 1, style.accent, a);
}

export function titledPanel(r, x, y, w, h, title, style = {}) {
  panel(r, x, y, w, h, style);
  const barH = 12;
  r.rect(x + 3, y + 1, w - 6, barH - 1, mix(style.fill ?? UI.panel, UI.line, 0.42));
  r.line(x + 2, y + barH, x + w - 3, y + barH, style.border ?? UI.line);
  r.text(title, x + 6, y + 3, { color: UI.amber, spacing: 1 });
  return y + barH + 2;
}

export function bar(r, x, y, w, h, value, colour, back = UI.panelHi, alpha = 1) {
  r.rect(x, y, w, h, back, alpha);
  const fill = Math.round(clamp01(value) * (w - 2));
  if (fill > 0) r.rect(x + 1, y + 1, fill, h - 2, colour, alpha);
  r.frame(x, y, w, h, mix(back, UI.line, 0.7), alpha);
}

export function segmentBar(r, x, y, w, h, filled, total, colour, back = UI.panelHi) {
  if (total <= 0) return;
  const gap = 1;
  const seg = Math.max(1, Math.floor((w - gap * (total - 1)) / total));
  for (let i = 0; i < total; i++) r.rect(x + i * (seg + gap), y, seg, h, i < filled ? colour : back);
}

export function conditionBar(r, x, y, w, h, value) {
  const v = clamp01(value);
  bar(r, x, y, w, h, v, v > 0.66 ? UI.green : v > 0.33 ? UI.yellow : UI.red);
}

export function labelValue(r, x, y, w, label, value, colour = UI.text) {
  r.text(label, x, y, { font: FONT_TINY, color: UI.textDim });
  r.text(value, x + w, y, { align: 'right', color: colour });
}

export function keyHint(r, x, y, keyText, label) {
  const kw = r.measure(keyText, { font: FONT_TINY }) + 6;
  r.rect(x, y - 1, kw, 9, UI.panelHi);
  r.frame(x, y - 1, kw, 9, UI.line);
  r.text(keyText, x + 3, y + 1, { font: FONT_TINY, color: UI.amber });
  r.text(label, x + kw + 4, y + 1, { font: FONT_TINY, color: UI.textDim });
  return kw + 8 + r.measure(label, { font: FONT_TINY });
}

export function hintBar(r, hints) {
  const y = r.h - 11;
  r.rect(0, y - 2, r.w, 13, UI.ink, 0.86);
  r.line(0, y - 2, r.w, y - 2, UI.line);
  let x = 6;
  for (const [k, label] of hints) x += keyHint(r, x, y + 1, k, label) + 6;
}

export function listRow(r, x, y, w, h, style) {
  const accent = style.accent ?? UI.amber;
  if (style.selected) {
    r.rect(x, y, w, h, mix(UI.panelHi, accent, 0.18));
    r.rect(x, y, 2, h, accent);
    r.line(x, y, x + w - 1, y, mix(UI.line, accent, 0.4));
    r.line(x, y + h - 1, x + w - 1, y + h - 1, mix(UI.line, accent, 0.2));
  } else {
    // Unselected rows are only a hint of a panel: a solid block would read as
    // a grey column sitting on top of whatever the screen is drawn over.
    r.rect(x, y, w, h, UI.panel, 0.18);
    r.rect(x, y, 1, h, UI.line, 0.5);
  }
  if (style.disabled) r.rect(x, y, w, h, UI.ink, 0.35);
}

export function scrollbar(r, x, y, h, count, visible, scroll) {
  if (count <= visible) return;
  r.rect(x, y, 2, h, UI.panelHi);
  const thumb = Math.max(6, Math.round((visible / count) * h));
  const pos = Math.round((scroll / Math.max(1, count - visible)) * (h - thumb));
  r.rect(x, y + pos, 2, thumb, UI.amberDim);
}

/**
 * Tabs with a connected underline rather than separate boxes — the request
 * was specifically that pages not read as a row of little squares.
 */
export function tabs(r, x, y, w, labels, active) {
  const h = 13;
  const each = Math.floor(w / Math.max(1, labels.length));
  for (let i = 0; i < labels.length; i++) {
    const tx = x + i * each;
    const on = i === active;
    r.rect(tx, y, each - 1, h, on ? UI.panelHi : UI.panel);
    if (on) {
      r.rect(tx, y, each - 1, 1, UI.amber);
      r.line(tx, y + h, tx + each - 2, y + h, UI.panelHi);
    }
    r.text(labels[i], tx + (each - 1) / 2, y + 4, {
      align: 'center', font: FONT_TINY, color: on ? UI.text : UI.textFaint,
    });
  }
  r.line(x, y + h, x + w - 1, y + h, UI.line);
  return y + h + 3;
}

export function slider(r, x, y, w, value, selected) {
  r.rect(x, y + 2, w, 3, UI.panelHi);
  const fill = Math.round(clamp01(value) * w);
  r.rect(x, y + 2, fill, 3, selected ? UI.amber : UI.amberDim);
  const kx = clamp(x + fill - 2, x, x + w - 4);
  r.rect(kx, y, 4, 7, selected ? UI.text : UI.textDim);
  r.rect(kx + 1, y + 1, 2, 5, selected ? UI.amber : UI.amberDim);
}

export function chooser(r, x, y, w, text, selected) {
  if (selected) {
    r.text('<', x, y, { color: UI.amber });
    r.text('>', x + w, y, { align: 'right', color: UI.amber });
  }
  r.text(text, x + w / 2, y, { align: 'center', color: selected ? UI.text : UI.textDim });
}

export function toggle(r, x, y, on, selected) {
  r.rect(x, y + 1, 26, 6, on ? mix(UI.greenDim, UI.green, 0.4) : UI.panelHi);
  r.frame(x, y + 1, 26, 6, selected ? UI.amber : UI.line);
  r.rect(on ? x + 17 : x + 1, y, 8, 8, on ? UI.green : UI.textFaint);
}

export function chequerDivider(r, x, y, w, alpha = 1) {
  r.sprite(chequerStrip(Math.max(2, Math.round(w)), 4), x, y, { alpha });
}

export function screenHeader(r, title, subtitle, right) {
  // Tall enough that the subtitle clears both the title's descenders and
  // the chequered rule beneath it.
  const h = 30;
  r.rect(0, 0, r.w, h, UI.panel);
  r.rect(0, 0, r.w, 1, UI.amberDark);
  r.text(title, 8, 3, { scale: 2, color: UI.text, spacing: 1, shadow: UI.ink });
  if (subtitle) r.text(subtitle, 8, 21, { font: FONT_TINY, color: UI.textDim });
  if (right) r.text(right, r.w - 8, 10, { align: 'right', color: UI.amber });
  chequerDivider(r, 0, h, r.w, 0.85);
  return h + 6;
}

export function button(r, x, y, w, h, label, selected, disabled = false) {
  panel(r, x, y, w, h, {
    fill: disabled ? UI.panel : selected ? mix(UI.panelHi, UI.amber, 0.24) : UI.panelHi,
    border: selected ? UI.amber : UI.line,
  });
  r.text(label, x + w / 2, y + (h - 9) / 2, {
    align: 'center', color: disabled ? UI.textFaint : selected ? UI.text : UI.textDim,
  });
}

// ------------------------------------------------------------- prompts

export function newPrompt() {
  return { open: false, message: '', confirmLabel: 'OK', cancelLabel: 'CANCEL', index: 1, onConfirm: null };
}

/**
 * Opens a yes/no prompt. `startOnConfirm` puts the cursor on yes, which is
 * right for a purchase the player has just chosen to make; it defaults to
 * no, which is right for anything that destroys something.
 */
export function openPrompt(p, message, confirmLabel, cancelLabel, onConfirm, startOnConfirm = false) {
  p.open = true;
  p.message = message;
  p.confirmLabel = confirmLabel;
  p.cancelLabel = cancelLabel;
  p.index = startOnConfirm ? 0 : 1;
  p.onConfirm = onConfirm;
}

/** Returns true when the prompt swallowed this frame's input. */
export function updatePrompt(p, input) {
  if (!p.open) return false;
  if (input.repeat('uiLeft')) p.index = 0;
  if (input.repeat('uiRight')) p.index = 1;
  if (input.justPressed('confirm')) {
    p.open = false;
    if (p.index === 0) p.onConfirm?.();
    p.onConfirm = null;
  } else if (input.justPressed('cancel')) {
    p.open = false;
    p.onConfirm = null;
  }
  return true;
}

export function renderPrompt(r, p) {
  if (!p.open) return;
  r.rect(0, 0, r.w, r.h, UI.ink, 0.7);
  const w = 248;
  const h = 64;
  const x = Math.round((r.w - w) / 2);
  const y = Math.round((r.h - h) / 2);
  panel(r, x, y, w, h, { fill: UI.panelAlt, border: UI.lineHi, accent: UI.amber });
  const lines = r.wrap(p.message, w - 20);
  let ty = y + 11;
  for (const line of lines.slice(0, 3)) {
    r.text(line, x + w / 2, ty, { align: 'center', color: UI.text });
    ty += 10;
  }
  const bw = 88;
  const by = y + h - 19;
  button(r, x + 14, by, bw, 14, p.confirmLabel, p.index === 0);
  button(r, x + w - 14 - bw, by, bw, 14, p.cancelLabel, p.index === 1);
}

/** Keyboard list state: wrapping, scrolling and a little easing. */
export class ListState {
  constructor(visible) {
    this.visible = visible;
    this.index = 0;
    this.scroll = 0;
    this.smooth = 0;
  }
  clampTo(count) {
    if (count <= 0) { this.index = 0; this.scroll = 0; return; }
    this.index = clamp(this.index, 0, count - 1);
    if (this.index < this.scroll) this.scroll = this.index;
    if (this.index >= this.scroll + this.visible) this.scroll = this.index - this.visible + 1;
    this.scroll = clamp(this.scroll, 0, Math.max(0, count - this.visible));
  }
  step(input, count, wrap = true) {
    if (count <= 0) return false;
    let moved = 0;
    if (input.repeat('uiDown')) moved = 1;
    if (input.repeat('uiUp')) moved = -1;
    if (moved !== 0) {
      this.index += moved;
      if (wrap) this.index = ((this.index % count) + count) % count;
    }
    this.clampTo(count);
    return moved !== 0;
  }
  animate(dt) { this.smooth = damp(this.smooth, this.index - this.scroll, 18, dt); }
}
