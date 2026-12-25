// The event brief: what the race is, what it pays, and whether the car in
// the garage is in any state to do it.

import { UI, mix, rgb } from '../palette.js';
import { say, t } from '../i18n.js';
import { clamp, lapTime, money } from '../util.js';
import { FONT_TINY } from '../render.js';
import { requireEvent } from '../data/events.js';
import { requireTrack } from '../data/tracks.js';
import { getTrackRoute, medalRequirement, parEventTime } from '../sim/race.js';
import {
  activeCar, carHealth, carIndex, checkEligibility, eventRecord, spend,
} from '../career/profile.js';
import { requireVehicle, vehicleName } from '../data/vehicles.js';
import { recommendTyre, tyre } from '../data/parts.js';
import { medalSprite } from '../art/ui.js';
import { carThumb } from '../art/cars.js';
import { bar, button, chequerDivider, hintBar, labelValue, panel, screenHeader } from '../ui/widgets.js';
import { GarageScene } from './garage.js';
import { RaceScene } from './race.js';

export class BriefScene {
  constructor() {
    this.id = 'brief';
    this.index = 0;
    this.carIndexSel = 0;
    this.age = 0;
  }

  enter(game, payload) {
    this.eventId = payload?.eventId;
    const p = game.profile;
    const car = activeCar(p);
    this.carIndexSel = Math.max(0, p.cars.findIndex((c) => c.uid === car?.uid));
    this.index = 0;
    game.audio.music.play('brief', 0.4);
  }

  resume() { this.index = 0; }

  get event() { return requireEvent(this.eventId); }
  car(game) { return game.profile.cars[this.carIndexSel] ?? null; }

  update(dt, game) {
    this.age += dt;
    const input = game.input;
    const p = game.profile;
    const cars = p.cars;

    if (input.repeat('uiLeft') && cars.length > 1) {
      this.carIndexSel = (this.carIndexSel - 1 + cars.length) % cars.length;
      p.activeCarUid = cars[this.carIndexSel].uid;
      game.audio.sfx.ui('move');
    }
    if (input.repeat('uiRight') && cars.length > 1) {
      this.carIndexSel = (this.carIndexSel + 1) % cars.length;
      p.activeCarUid = cars[this.carIndexSel].uid;
      game.audio.sfx.ui('move');
    }
    if (input.repeat('uiDown')) { this.index = clamp(this.index + 1, 0, 1); game.audio.sfx.ui('move'); }
    if (input.repeat('uiUp')) { this.index = clamp(this.index - 1, 0, 1); game.audio.sfx.ui('move'); }

    if (input.justPressed('garage')) {
      game.transition(() => game.push(new GarageScene()));
      return;
    }
    if (input.justPressed('cancel')) {
      game.audio.sfx.ui('back');
      game.transition(() => game.pop());
      return;
    }
    if (input.justPressed('confirm')) {
      if (this.index === 1) { game.transition(() => game.push(new GarageScene())); return; }
      const car = this.car(game);
      const check = checkEligibility(p, this.event, car);
      if (!check.ok) {
        game.audio.sfx.ui('deny');
        game.toast(t(check.reasons[0].key, check.reasons[0].params), 'warning', 'bad');
        return;
      }
      if (!spend(p, this.event.entryFee)) {
        game.audio.sfx.ui('deny');
        return;
      }
      game.audio.sfx.ui('select');
      game.save(game.slot);
      game.transition(() => game.replace(new RaceScene(), { eventId: this.eventId, car }));
    }
  }

  render(r, game) {
    const p = game.profile;
    const e = this.event;
    const track = requireTrack(e.trackId);
    const tr = getTrackRoute(game.city, e.trackId);
    const car = this.car(game);

    r.clear(UI.ink);
    r.gradientV(0, 0, r.w, r.h, rgb(0x0b101c), UI.ink, 1, 8);
    const top = screenHeader(r, say(e.name), say(e.subtitle ?? track.name));

    // ---- the layout --------------------------------------------------------
    panel(r, 8, top, 158, 150, { fill: UI.panel, accent: UI.cyan });
    if (tr) this.drawLayout(r, tr, 14, top + 6, 146, 108);
    let iy = top + 118;
    labelValue(r, 14, iy, 146, t('brief.length'),
      `${(tr ? tr.lengthM / 1000 : 0).toFixed(2)} km`, UI.text, FONT_TINY); iy += 9;
    labelValue(r, 14, iy, 146, t('brief.corners'), String(tr?.corners ?? 0), UI.text, FONT_TINY); iy += 9;
    labelValue(r, 14, iy, 146, t('brief.laps'),
      e.laps > 1 ? `${e.laps}` : t('brief.oneLap'), UI.text, FONT_TINY);

    // ---- conditions and rules -----------------------------------------------
    const mx = 172;
    const mw = 150;
    panel(r, mx, top, mw, 150, { fill: UI.panel, accent: UI.amber });
    let my = top + 5;
    r.text(t('brief.conditions'), mx + 6, my, { font: FONT_TINY, color: UI.amber }); my += 10;
    labelValue(r, mx + 6, my, mw - 12, t('brief.format'), t(`race.${e.kind}`), UI.text, FONT_TINY); my += 9;
    labelValue(r, mx + 6, my, mw - 12, t('brief.weather'),
      e.weather.kind === 'fixed' ? t(`weather.${e.weather.weather}`) : t(`brief.weather${e.weather.kind === 'dry' ? 'Dry' : 'Unknown'}`),
      UI.text, FONT_TINY); my += 9;
    labelValue(r, mx + 6, my, mw - 12, t('brief.time'), `${String(e.hour).padStart(2, '0')}:00`, UI.text, FONT_TINY); my += 9;
    labelValue(r, mx + 6, my, mw - 12, t('brief.field'), String(e.fieldSize), UI.text, FONT_TINY); my += 9;
    labelValue(r, mx + 6, my, mw - 12, t('brief.pits'),
      e.allowPits && tr?.pit ? t('common.yes') : t('common.no'), UI.text, FONT_TINY); my += 11;
    chequerDivider(r, mx + 6, my - 2, mw - 12, 0.4);
    r.text(t('brief.medals'), mx + 6, my + 2, { font: FONT_TINY, color: UI.amber }); my += 12;
    const tiers = ['bronze', 'silver', 'gold', 'platinum'];
    const rec = eventRecord(p, e.id);
    for (let i = 0; i < 4; i++) {
      const got = tiers.indexOf(rec.medal) >= i;
      r.sprite(medalSprite(tiers[i], 9), mx + 6, my);
      r.text(medalRequirement({ event: e, laps: e.laps, parIndex: car ? carIndex(car) : 400 }, tr, i, t),
        mx + 18, my + 1, { font: FONT_TINY, color: got ? UI.green : UI.textDim });
      my += 10;
    }

    // ---- money and the car ---------------------------------------------------
    const cx = 328;
    const cw = r.w - cx - 8;
    panel(r, cx, top, cw, 150, { fill: UI.panelAlt, accent: UI.green });
    let cy = top + 5;
    labelValue(r, cx + 6, cy, cw - 12, t('brief.entryFee'), money(e.entryFee),
      p.money >= e.entryFee ? UI.text : UI.red, FONT_TINY); cy += 9;
    labelValue(r, cx + 6, cy, cw - 12, t('brief.prize'), money(e.rewards.win), UI.green, FONT_TINY); cy += 9;
    labelValue(r, cx + 6, cy, cw - 12, t('brief.podiumPrize'), money(e.rewards.podium), UI.textDim, FONT_TINY); cy += 9;
    labelValue(r, cx + 6, cy, cw - 12, t('brief.balance'), money(p.money), UI.green, FONT_TINY); cy += 12;
    chequerDivider(r, cx + 6, cy - 3, cw - 12, 0.4);

    if (car) {
      const def = requireVehicle(car.vehicleId);
      r.sprite(carThumb(def, car.appearance, 46, car.blemish), cx + 4, cy);
      r.text(vehicleName(def), cx + 54, cy + 2, { font: FONT_TINY, color: UI.text });
      r.text(`${t('garage.index')} ${carIndex(car)}`, cx + 54, cy + 11, { font: FONT_TINY, color: UI.amber });
      const h = carHealth(car);
      bar(r, cx + 54, cy + 21, cw - 62, 4, h, h > 0.6 ? UI.green : h > 0.3 ? UI.yellow : UI.red);
      r.text(`${t('garage.tyres')} ${tyre(car.compound).short}`, cx + 6, cy + 30,
        { font: FONT_TINY, color: UI.textDim });
      const want = recommendTyre(e.weather.kind === 'fixed' ? e.weather.weather : 'clear', tr?.looseShare ?? 0);
      if (want !== car.compound) {
        r.text(t('brief.tyreAdvice', { name: tyre(want).short }), cx + 6, cy + 39,
          { font: FONT_TINY, color: UI.orange });
      }
      if (p.cars.length > 1) {
        r.text(`< ${this.carIndexSel + 1}/${p.cars.length} >`, cx + cw - 8, cy + 39,
          { align: 'right', font: FONT_TINY, color: UI.textFaint });
      }
    }

    // ---- the briefing line and the buttons -----------------------------------
    const by = top + 154;
    r.paragraph(say(e.briefing ?? e.blurb), 10, by, r.w - 20, { font: FONT_TINY, color: UI.textDim, lineGap: 8 });

    const check = checkEligibility(p, this.event, car);
    if (!check.ok) {
      let ry = by + 20;
      for (const reason of check.reasons.slice(0, 2)) {
        r.text(`! ${t(reason.key, reason.params)}`, 10, ry, { font: FONT_TINY, color: UI.orange });
        ry += 8;
      }
    } else if (tr) {
      r.text(t('brief.par', { time: lapTime(parEventTime(tr, carIndex(car), e.laps)) }), 10, by + 20,
        { font: FONT_TINY, color: UI.textFaint });
    }

    const bw = 120;
    button(r, r.w / 2 - bw - 6, r.h - 30, bw, 15, t('brief.start'), this.index === 0, !check.ok);
    button(r, r.w / 2 + 6, r.h - 30, bw, 15, t('hub.garage'), this.index === 1);
    hintBar(r, [['A/D', t('brief.changeCar')], ['W/S', t('common.select')],
      ['ENTER', t('common.confirm')], ['ESC', t('common.back')]]);
    void mix;
  }

  /** The layout drawn from the route, scaled into the panel. */
  drawLayout(r, tr, x, y, w, h) {
    const pts = tr.minimap;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      minX = Math.min(minX, pts[i]); maxX = Math.max(maxX, pts[i]);
      minY = Math.min(minY, pts[i + 1]); maxY = Math.max(maxY, pts[i + 1]);
    }
    const scale = Math.min(w / Math.max(1, maxX - minX), h / Math.max(1, maxY - minY)) * 0.92;
    const ox = x + (w - (maxX - minX) * scale) / 2;
    const oy = y + (h - (maxY - minY) * scale) / 2;
    const ctx = r.ctx;
    // Drawn twice: a wide dark bed, then the carriageway over it.
    for (const [width, colour] of [[7, 'rgba(10,14,22,0.9)'], [4.4, 'rgba(90,102,124,0.95)']]) {
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = colour;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) {
        const px = ox + (pts[i] - minX) * scale;
        const py = oy + (pts[i + 1] - minY) * scale;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      if (tr.route.closed) ctx.closePath();
      ctx.stroke();
    }
    const si = tr.startIndex;
    const sx = ox + (tr.route.x[si] - minX) * scale;
    const sy = oy + (tr.route.y[si] - minY) * scale;
    for (let i = 0; i < 4; i++) r.rect(sx - 3 + i * 2, sy - 2 + (i % 2) * 2, 2, 2, i % 2 ? UI.text : UI.ink);
    if (tr.pit) {
      const px = ox + (tr.pit.x - minX) * scale;
      const py = oy + (tr.pit.y - minY) * scale;
      r.rect(px - 1, py - 1, 3, 3, UI.amber);
      r.text('P', px + 4, py - 3, { font: FONT_TINY, color: UI.amber });
    }
  }
}
