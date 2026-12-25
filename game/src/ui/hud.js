// The race HUD.
//
// The speedometer is the centrepiece: a drawn pixel-art dial reading 0 to 260
// in twenties, with the current gear in the middle. A five-speed car never
// shows a sixth. Under the nitrous bar sits brake condition, which falls in
// whole percentage points and names the band it is in, because that is what
// the driver is actually feeling through the pedal.

import { PixelBuffer } from '../pixel.js';
import { UI, mix, rgb, shade } from '../palette.js';
import { FONT_TINY } from '../render.js';
import * as FONT_HELPERS from '../font.js';
import { t } from '../i18n.js';
import { brakeBand } from '../sim/vehicle.js';
import { clamp, clamp01, gapTime, lapTime, lerp } from '../util.js';
import { bar, panel } from './widgets.js';

const DIAL_SIZE = 88;
const DIAL_MAX = 260;
// Opens 90 degrees at the bottom and is symmetric about straight up, so
// half scale points at twelve o'clock. The sweep is as wide as it can be
// without the three-digit numbers touching each other at this radius.
const START_ANGLE = Math.PI * 0.75;
const SWEEP = Math.PI * 1.5;

let faceCache = null;

/**
 * The dial face, baked once: bezel, graduations, numbers and the red zone.
 * Only the needle and the gear are drawn per frame.
 */
function dialFace() {
  if (faceCache) return faceCache;
  const s = DIAL_SIZE;
  const buf = new PixelBuffer(s, s);
  const c = s / 2 - 0.5;
  const rOuter = s / 2 - 1;

  // Bezel: a dark ring with a brushed highlight on the upper left.
  buf.circle(c, c, rOuter, rgb(0x1b2232));
  buf.circle(c, c, rOuter - 1, rgb(0x0b0f18));
  for (let a = 0; a < 64; a++) {
    const ang = (a / 64) * Math.PI * 2;
    const lit = Math.cos(ang + Math.PI * 0.75) * 0.5 + 0.5;
    buf.set(Math.round(c + Math.cos(ang) * rOuter), Math.round(c + Math.sin(ang) * rOuter),
      mix(rgb(0x2b3a55), rgb(0x6c7f9e), lit));
  }

  const tickR = rOuter - 3;
  for (let v = 0; v <= DIAL_MAX; v += 10) {
    const ang = START_ANGLE + (v / DIAL_MAX) * SWEEP;
    const major = v % 20 === 0;
    const len = major ? 6 : 3;
    const col = v >= 220 ? UI.red : major ? UI.text : UI.textFaint;
    for (let i = 0; i < len; i++) {
      buf.set(Math.round(c + Math.cos(ang) * (tickR - i)), Math.round(c + Math.sin(ang) * (tickR - i)), col);
    }
  }
  // The red zone arc.
  for (let v = 220; v <= DIAL_MAX; v += 2) {
    const ang = START_ANGLE + (v / DIAL_MAX) * SWEEP;
    buf.set(Math.round(c + Math.cos(ang) * (tickR + 1)), Math.round(c + Math.sin(ang) * (tickR + 1)), UI.red);
  }

  const out = buf.toCanvas();
  // Numbers are drawn with the real typeface, so they match the rest of the
  // interface rather than being a second, hand-made set of digits.
  const ctx = out.getContext('2d');
  // Every twenty is numbered. Side by side they would not fit at this size,
  // so the forties sit on the outer ring, picked out brighter for counting
  // by, and the twenties between them on an inner one. Two rings is how a
  // real instrument solves the same problem.
  const outerR = tickR - 8;
  const innerR = tickR - 18;
  for (let v = 0; v <= DIAL_MAX; v += 20) {
    const ang = START_ANGLE + (v / DIAL_MAX) * SWEEP;
    const nr = v % 40 === 0 ? outerR : innerR;
    drawTiny(ctx, String(v), c + Math.cos(ang) * nr, c + Math.sin(ang) * nr,
      v >= 220 ? UI.red : v % 40 === 0 ? UI.text : UI.textDim);
  }
  faceCache = out;
  return out;
}

/** Centred tiny-face text straight onto a canvas, for the baked dial. */
function drawTiny(ctx, text, cx, cy, colour) {
  const { drawText, measureText } = FONT_HELPERS;
  const w = measureText(FONT_TINY, text, 0);
  drawText(ctx, FONT_TINY, colour, text, Math.round(cx - w / 2), Math.round(cy - FONT_TINY.height / 2), 0);
}


export function clearHudCache() { faceCache = null; }

/**
 * Draws the speedometer. `speed` is in km/h; the needle stops at the end of
 * the dial while the digital readout keeps counting, which is what a real
 * instrument does when a car outruns its own gauge.
 */
export function drawSpeedometer(r, x, y, speed, gear, gearCount, rpmFraction, reverse) {
  const face = dialFace();
  r.sprite(face, x, y);
  const c = DIAL_SIZE / 2 - 0.5;
  const cx = x + c;
  const cy = y + c;

  // Rev lamp around the bezel as the engine approaches the limiter.
  if (rpmFraction > 0.86) {
    const k = clamp01((rpmFraction - 0.86) / 0.14);
    r.circleOutline(cx, cy, DIAL_SIZE / 2 - 1, mix(UI.amber, UI.red, k), 0.35 + k * 0.65);
  }

  const shown = clamp(speed, 0, DIAL_MAX);
  const ang = START_ANGLE + (shown / DIAL_MAX) * SWEEP;
  const len = DIAL_SIZE / 2 - 10;
  // The needle: a tapered line with a counterweight behind the pivot.
  const ctx = r.ctx;
  ctx.strokeStyle = `rgb(${UI.red[0]},${UI.red[1]},${UI.red[2]})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(ang) * 5, cy - Math.sin(ang) * 5);
  ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
  ctx.stroke();
  r.circle(cx, cy, 4, rgb(0x1b2232));
  r.circle(cx, cy, 3, rgb(0x3a4458));

  // The middle of the dial carries the gear and the digital speed, stacked
  // and kept well inside the ring of numbers so the two never collide.
  const label = reverse ? t('hud.reverse') : String(clamp(gear, 1, gearCount));
  r.rect(cx - 13, cy - 16, 26, 15, UI.ink, 0.5);
  r.text(label, cx, cy - 16, { align: 'center', scale: 2, color: UI.text, shadow: UI.ink });
  r.rect(cx - 17, cy + 6, 34, 11, UI.ink, 0.5);
  r.text(`${Math.round(speed)}`, cx, cy + 7, { align: 'center', color: UI.amber });
  r.text(t('hud.speedUnit'), cx, cy + 18, { align: 'center', font: FONT_TINY, color: UI.textFaint });

  // The gear ladder: one pip per gear this car actually has, so a five-speed
  // never shows a sixth.
  const pw = 4;
  const total = gearCount * (pw + 1) - 1;
  for (let i = 0; i < gearCount; i++) {
    const px = Math.round(cx - total / 2 + i * (pw + 1));
    const on = i + 1 === gear && !reverse;
    r.rect(px, cy + 27, pw, 2, on ? UI.amber : UI.panelHi);
  }
}

/** The brake condition readout: a bar, a percentage and the band's name. */
export function drawBrakeBar(r, x, y, w, percent) {
  const band = brakeBand(percent);
  const colour = band === 'normal' ? UI.green
    : band === 'slight' ? UI.yellow
      : band === 'reduced' ? UI.orange
        : band === 'severe' ? UI.red : mix(UI.red, UI.ink, 0.35);
  r.text(t('hud.brakes'), x, y, { font: FONT_TINY, color: UI.textDim });
  r.text(`${Math.round(percent)}%`, x + w, y, { align: 'right', font: FONT_TINY, color: colour });
  bar(r, x, y + 8, w, 5, percent / 100, colour);
  // The four band boundaries, marked on the bar itself.
  for (const mark of [25, 50, 75]) {
    r.rect(x + 1 + Math.round((mark / 100) * (w - 2)), y + 8, 1, 5, UI.ink, 0.5);
  }
  r.text(t(`brake.${band}`), x, y + 15, { font: FONT_TINY, color: colour });
}

/** Everything else: position, lap, times, fuel, tyres, damage, minimap. */
export function drawRaceHud(r, game, director, world, opts = {}) {
  const p = director.player;
  if (!p) return;
  const car = p.car;
  const settings = game.settings;

  // ---- top left: position and lap --------------------------------------
  panel(r, 4, 4, 86, 32, { fill: UI.panelAlt, alpha: 0.88, accent: UI.amber });
  r.text(t('hud.pos'), 9, 7, { font: FONT_TINY, color: UI.textDim });
  r.text(`${p.position}`, 9, 14, { scale: 2, color: UI.text });
  r.text(`/${director.entrants.length}`, 24, 20, { font: FONT_TINY, color: UI.textFaint });
  const laps = director.targetLaps();
  if (laps > 1) {
    r.text(t('hud.lap'), 50, 7, { font: FONT_TINY, color: UI.textDim });
    r.text(`${Math.min(p.lap + 1, laps)}/${laps}`, 50, 14, { color: UI.text });
  } else {
    r.text(t('hud.sector'), 50, 7, { font: FONT_TINY, color: UI.textDim });
    r.text(`${p.nextCheckpoint}/${director.track.checkpoints.length}`, 50, 14, { color: UI.text });
  }

  // ---- top centre: the clock and lap times ------------------------------
  const clock = Math.max(0, director.clock);
  r.text(lapTime(clock), r.w / 2, 6, { align: 'center', scale: 2, color: UI.text, shadow: UI.ink });
  if (Number.isFinite(p.bestLap)) {
    r.text(`${t('hud.best')} ${lapTime(p.bestLap)}`, r.w / 2, 22, { align: 'center', font: FONT_TINY, color: UI.amber });
  }
  if (Number.isFinite(p.lastLap)) {
    r.text(`${t('hud.last')} ${lapTime(p.lastLap)}`, r.w / 2, 30, { align: 'center', font: FONT_TINY, color: UI.textDim });
  }
  if (p.position > 1 && Number.isFinite(p.gapAhead) && p.gapAhead > 0) {
    r.text(`${t('hud.gap')} ${gapTime(p.gapAhead)}`, r.w / 2, 38, { align: 'center', font: FONT_TINY, color: UI.textFaint });
  }

  // ---- bottom right: the speedometer ------------------------------------
  const dialX = r.w - DIAL_SIZE - 6;
  const dialY = r.h - DIAL_SIZE - 16;
  drawSpeedometer(r, dialX, dialY, car.speedKmh, car.gear, car.gearCount, car.rpmFraction, car.vLong < -0.5);

  // ---- bottom left: nitrous, brakes, fuel, tyres, damage ----------------
  const bx = 6;
  let by = r.h - 76;
  const bw = 92;
  if (car.physics.nitroCapacity > 0) {
    const nf = clamp01(car.nitroRemaining / Math.max(0.1, car.physics.nitroCapacity));
    r.text(t('hud.nitro'), bx, by, { font: FONT_TINY, color: UI.textDim });
    r.text(`${Math.round(nf * 100)}%`, bx + bw, by, { align: 'right', font: FONT_TINY, color: UI.cyan });
    bar(r, bx, by + 8, bw, 5, nf, car.nitroActive ? UI.text : UI.cyan);
    by += 18;
  }
  // Brake condition sits directly beneath the nitrous bar, as asked.
  drawBrakeBar(r, bx, by, bw, car.brakePercent);
  by += 24;

  const fuel = car.fuelFraction;
  r.text(t('hud.fuel'), bx, by, { font: FONT_TINY, color: UI.textDim });
  r.text(`${car.condition.fuel.toFixed(0)}L`, bx + bw, by, { align: 'right', font: FONT_TINY, color: fuel > 0.2 ? UI.textDim : UI.red });
  bar(r, bx, by + 7, bw, 4, fuel, fuel > 0.2 ? UI.cyan : UI.red);
  by += 14;
  r.text(t('hud.tyres'), bx, by, { font: FONT_TINY, color: UI.textDim });
  r.text(`${Math.round(car.condition.tyres * 100)}%`, bx + bw, by, { align: 'right', font: FONT_TINY, color: UI.textDim });
  bar(r, bx, by + 7, bw, 4, car.condition.tyres,
    car.condition.tyres > 0.5 ? UI.green : car.condition.tyres > 0.2 ? UI.yellow : UI.red);

  // ---- warnings ----------------------------------------------------------
  if (p.wrongWayTimer > 0.6) {
    const flash = Math.sin(director.clock * 9) > 0;
    if (flash) r.text(t('hud.wrongWay'), r.w / 2, r.h / 2 - 40, { align: 'center', scale: 2, color: UI.red, shadow: UI.ink });
  }
  if (laps > 1 && p.lap === laps - 1 && opts.finalLapAge < 4) {
    r.text(t('hud.finalLap'), r.w / 2, 52, { align: 'center', color: UI.amber, shadow: UI.ink });
  }
  if (p.pitPhase === 'serving') {
    panel(r, r.w / 2 - 54, r.h / 2 - 16, 108, 32, { fill: UI.panelAlt, border: UI.amber, accent: UI.amber });
    r.text(t('hud.pitting'), r.w / 2, r.h / 2 - 10, { align: 'center', color: UI.text });
    bar(r, r.w / 2 - 44, r.h / 2 + 2, 88, 6, 1 - clamp01(p.pitTimer / 14), UI.amber);
  }

  // ---- countdown ----------------------------------------------------------
  if (director.phase === 'countdown') {
    const n = Math.ceil(-director.clock);
    const text = n > 0 && n <= 3 ? String(n) : n <= 0 ? t('hud.go') : '';
    if (text) {
      const pop = 1 - clamp01((-director.clock) % 1);
      r.text(text, r.w / 2, r.h / 2 - 24, {
        align: 'center', scale: 4, color: n <= 0 ? UI.green : UI.amber, shadow: UI.ink, alpha: 0.5 + pop * 0.5,
      });
    }
  }

  // ---- standings strip ----------------------------------------------------
  const order = director.standings();
  const sx = r.w - 96;
  let sy = 6;
  for (let i = 0; i < Math.min(6, order.length); i++) {
    const e = order[i];
    const mine = e.isPlayer;
    r.rect(sx, sy, 90, 9, mine ? mix(UI.panelHi, UI.amber, 0.25) : UI.panel, 0.8);
    r.text(`${e.position}`, sx + 4, sy + 2, { font: FONT_TINY, color: mine ? UI.amber : UI.textFaint });
    r.text(e.name.slice(0, 14), sx + 14, sy + 2, { font: FONT_TINY, color: mine ? UI.text : UI.textDim });
    r.rect(sx + 87, sy + 1, 2, 7, e.accent);
    sy += 10;
  }

  // ---- minimap -------------------------------------------------------------
  if (settings.video.minimap) drawMinimap(r, director, 6, 42);
  void world;
}

/** The layout, drawn from the real route, with every car on it. */
export function drawMinimap(r, director, x, y) {
  const tr = director.track;
  const pts = tr.minimap;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    if (pts[i] < minX) minX = pts[i];
    if (pts[i] > maxX) maxX = pts[i];
    if (pts[i + 1] < minY) minY = pts[i + 1];
    if (pts[i + 1] > maxY) maxY = pts[i + 1];
  }
  const size = 62;
  const scale = Math.min(size / Math.max(1, maxX - minX), size / Math.max(1, maxY - minY));
  const ox = x + (size - (maxX - minX) * scale) / 2;
  const oy = y + (size - (maxY - minY) * scale) / 2;
  panel(r, x - 3, y - 3, size + 6, size + 6, { fill: UI.panel, alpha: 0.8 });

  const ctx = r.ctx;
  ctx.strokeStyle = 'rgba(143,160,189,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const px = ox + (pts[i] - minX) * scale;
    const py = oy + (pts[i + 1] - minY) * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  if (tr.route.closed) ctx.closePath();
  ctx.stroke();

  for (const e of director.entrants) {
    const px = ox + (e.car.x - minX) * scale;
    const py = oy + (e.car.y - minY) * scale;
    if (px < x - 4 || px > x + size + 4 || py < y - 4 || py > y + size + 4) continue;
    r.rect(px - 1, py - 1, e.isPlayer ? 3 : 2, e.isPlayer ? 3 : 2, e.isPlayer ? UI.amber : e.accent);
  }
  // The start line.
  const s = tr.route;
  r.rect(ox + (s.x[tr.startIndex] - minX) * scale - 1, oy + (s.y[tr.startIndex] - minY) * scale - 1, 2, 2, UI.text);
}

export { lerp, shade };
