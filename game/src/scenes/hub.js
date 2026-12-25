// The hub: the city map, with everything the career offers on it.
//
// Events sit at their district's meeting point. Panning the map moves a
// cursor between them rather than scrolling freely, so a controller and the
// keyboard both work without a pointer.

import { UI, mix, rgb } from '../palette.js';
import { say, t } from '../i18n.js';
import { clamp, clamp01, damp, money } from '../util.js';
import { FONT_TINY } from '../render.js';
import { REGIONS } from '../world.js';
import { EVENTS, requireEvent } from '../data/events.js';
import { requireTrack } from '../data/tracks.js';
import {
  activeCar, availableEvents, carHealth, carIndex, categoryRequirement,
  checkEligibility, eventRecord, medalCount,
} from '../career/profile.js';
import { requireVehicle, vehicleName } from '../data/vehicles.js';
import { drawCityOverview } from '../render/world.js';
import { medalSprite } from '../art/ui.js';
import { carThumb } from '../art/cars.js';
import { bar, hintBar, listRow, panel, scrollbar } from '../ui/widgets.js';
import { BriefScene } from './brief.js';
import { GarageScene } from './garage.js';
import { ExtrasScene } from './extras.js';
import { SettingsScene } from './settings.js';
import { FreeRoamScene } from './roam.js';

export class HubScene {
  constructor() {
    this.id = 'hub';
    this.index = 0;
    this.scroll = 0;
    this.age = 0;
    this.focus = { x: 0, y: 0 };
    this.events = [];
  }

  enter(game) {
    this.refresh(game);
    game.audio.music.play('hub', 0.4);
    game.audio.ambience.setBed('city');
    const c = this.currentEvent;
    if (c) { this.focus.x = c.x; this.focus.y = c.y; }
  }

  resume(game) { this.refresh(game); game.audio.music.play('hub', 0.4); }

  refresh(game) {
    const p = game.profile;
    if (!p) return;
    const open = availableEvents(p);
    this.events = open.map((e) => {
      const track = requireTrack(e.trackId);
      const lm = game.city.landmark(e.hub) ?? regionCentre(game.city, track.region);
      return { event: e, x: lm.x, y: lm.y, region: track.region };
    }).sort((a, b) => a.event.category - b.event.category || a.event.id.localeCompare(b.event.id));
    this.index = clamp(this.index, 0, Math.max(0, this.events.length - 1));
  }

  get currentEvent() { return this.events[this.index] ?? null; }

  update(dt, game) {
    this.age += dt;
    const input = game.input;
    const p = game.profile;
    if (!p) return;

    const n = this.events.length;
    if (n > 0) {
      if (input.repeat('uiDown')) { this.index = (this.index + 1) % n; game.audio.sfx.ui('move'); }
      if (input.repeat('uiUp')) { this.index = (this.index - 1 + n) % n; game.audio.sfx.ui('move'); }
      const c = this.currentEvent;
      this.focus.x = damp(this.focus.x, c.x, 6, dt);
      this.focus.y = damp(this.focus.y, c.y, 6, dt);
      if (this.index < this.scroll) this.scroll = this.index;
      if (this.index >= this.scroll + 9) this.scroll = this.index - 8;
    }

    if (input.justPressed('confirm') && this.currentEvent) {
      game.audio.sfx.ui('select');
      game.transition(() => game.push(new BriefScene(), { eventId: this.currentEvent.event.id }));
    }
    if (input.justPressed('garage')) {
      game.audio.sfx.ui('open');
      game.transition(() => game.push(new GarageScene()));
    }
    if (input.justPressed('freeRoam')) {
      game.audio.sfx.ui('open');
      game.transition(() => game.push(new FreeRoamScene()));
    }
    if (input.justPressed('extras')) {
      game.audio.sfx.ui('open');
      game.push(new ExtrasScene());
    }
    if (input.justPressed('pause')) {
      game.audio.sfx.ui('open');
      game.push(new SettingsScene());
    }
    if (input.justPressed('cancel')) {
      game.audio.sfx.ui('back');
      game.save(game.slot);
      game.transition(() => game.popTo('menu'));
    }
  }

  render(r, game) {
    const p = game.profile;
    r.clear(UI.ink);
    r.gradientV(0, 0, r.w, r.h, rgb(0x0a101c), UI.ink, 1, 8);
    if (!p) return;

    // ---- the bar across the top -------------------------------------------
    panel(r, 0, 0, r.w, 20, { fill: UI.panelAlt, border: null });
    r.rect(0, 20, r.w, 1, UI.amber, 0.4);
    r.text(p.name, 8, 6, { color: UI.text, spacing: 1 });
    r.text(money(p.money), 150, 6, { color: UI.green });
    r.text(`${t('hub.category')} ${p.category}`, 230, 6, { color: UI.amber });
    const need = categoryRequirement(Math.min(4, p.category + 1));
    const have = medalCount(p);
    if (p.category < 4) {
      r.text(`${have}/${need}`, 290, 6, { font: FONT_TINY, color: UI.textDim });
      bar(r, 290, 13, 40, 3, clamp01(have / Math.max(1, need)), UI.amber);
    }
    r.text(t('hub.day', { day: p.day }), r.w - 8, 6, { align: 'right', color: UI.textDim });

    // ---- the map ------------------------------------------------------------
    const mapX = 8;
    const mapY = 26;
    const mapW = 220;
    const mapH = 150;
    panel(r, mapX - 3, mapY - 3, mapW + 6, mapH + 6, { fill: UI.panel, accent: UI.cyan });
    const view = drawCityOverview(r, game.city, mapX, mapY, mapW, mapH);
    const sx = view.scale;
    const sy = view.scale;
    const ox = view.ox;
    const oy = view.oy;

    for (const region of REGIONS) {
      if (!p.unlockedRegions.includes(region.id)) continue;
      const cx = ox + (region.bounds.x + region.bounds.w / 2) * sx;
      const cy = oy + (region.bounds.y + region.bounds.h / 2) * sy;
      r.text(say(region.name).toUpperCase().slice(0, 12), cx, cy - 4,
        { align: 'center', font: FONT_TINY, color: UI.textFaint, alpha: 0.7 });
    }

    for (let i = 0; i < this.events.length; i++) {
      const it = this.events[i];
      const on = i === this.index;
      const px = ox + it.x * sx;
      const py = oy + it.y * sy;
      const rec = p.events[it.event.id];
      const col = rec?.completed ? UI.green : UI.amber;
      if (on) {
        const pulse = 3 + Math.sin(this.age * 5) * 1.6;
        r.circleOutline(px, py, pulse + 3, UI.amber, 0.7);
        r.circleOutline(px, py, pulse + 6, UI.amber, 0.25);
      }
      r.rect(px - 2, py - 2, 5, 5, UI.ink);
      r.rect(px - 1, py - 1, 3, 3, on ? UI.text : col);
      if (rec && rec.medal !== 'none') r.sprite(medalSprite(rec.medal, 7), px + 3, py - 6);
    }
    // The player's own lock-up.
    const home = game.city.landmark('lm_hub_downtown');
    if (home) {
      r.rect(ox + home.x * sx - 1, oy + home.y * sy - 1, 3, 3, UI.cyan);
    }

    // ---- the event list -------------------------------------------------------
    const lx = 236;
    const lw = r.w - lx - 8;
    panel(r, lx, mapY - 3, lw, 112, { fill: UI.panel });
    r.text(t('hub.events'), lx + 6, mapY, { font: FONT_TINY, color: UI.amber });
    let ly = mapY + 10;
    const visible = this.events.slice(this.scroll, this.scroll + 9);
    for (let i = 0; i < visible.length; i++) {
      const it = visible[i];
      const idx = this.scroll + i;
      const on = idx === this.index;
      const rec = p.events[it.event.id];
      listRow(r, lx + 3, ly, lw - 8, 11, { selected: on });
      r.text(say(it.event.name).slice(0, 26), lx + 8, ly + 2,
        { font: FONT_TINY, color: on ? UI.text : UI.textDim });
      r.text(t(`race.${it.event.kind}`).slice(0, 9), lx + lw - 46, ly + 2,
        { font: FONT_TINY, color: UI.textFaint });
      if (rec && rec.medal !== 'none') r.sprite(medalSprite(rec.medal, 8), lx + lw - 16, ly + 1);
      ly += 12;
    }
    if (this.events.length > 9) {
      scrollbar(r, lx + lw - 4, mapY + 10, 108, this.events.length, 9, this.scroll);
    }

    // ---- the selected event ------------------------------------------------
    const dy = mapY + 114;
    panel(r, lx, dy, lw, r.h - dy - 26, { fill: UI.panelAlt, accent: UI.amber });
    const sel = this.currentEvent;
    const car = activeCar(p);
    if (sel) {
      const e = sel.event;
      const track = requireTrack(e.trackId);
      r.text(say(e.name), lx + 6, dy + 4, { color: UI.text });
      r.text(`${t(`race.${e.kind}`)} · ${say(track.name)}`, lx + 6, dy + 14,
        { font: FONT_TINY, color: UI.textDim });
      r.text(`${t('brief.entryFee')} ${money(e.entryFee)}`, lx + 6, dy + 23,
        { font: FONT_TINY, color: p.money >= e.entryFee ? UI.green : UI.red });
      r.text(`${t('brief.prize')} ${money(e.rewards.win)}`, lx + 90, dy + 23,
        { font: FONT_TINY, color: UI.green });
      const check = checkEligibility(p, e, car);
      r.text(check.ok ? t('entry.ready') : t(check.reasons[0].key, check.reasons[0].params),
        lx + 6, dy + 33, { font: FONT_TINY, color: check.ok ? UI.green : UI.orange });
      const rec = eventRecord(p, e.id);
      if (rec.attempts > 0) {
        r.text(t('brief.bestPosition', { n: rec.bestPosition || '—' }), lx + 6, dy + 42,
          { font: FONT_TINY, color: UI.textFaint });
      }
    }

    // ---- the current car -----------------------------------------------------
    const cx0 = 8;
    const cy0 = mapY + 156;
    panel(r, cx0, cy0, 220, r.h - cy0 - 26, { fill: UI.panelAlt, accent: UI.cyan });
    if (car) {
      const def = requireVehicle(car.vehicleId);
      r.sprite(carThumb(def, car.appearance, 54, car.blemish), cx0 + 4, cy0 + 4);
      r.text(vehicleName(def), cx0 + 62, cy0 + 4, { color: UI.text });
      r.text(`${t('garage.index')} ${carIndex(car)}`, cx0 + 62, cy0 + 14, { font: FONT_TINY, color: UI.amber });
      const h = carHealth(car);
      r.text(t('garage.condition'), cx0 + 62, cy0 + 23, { font: FONT_TINY, color: UI.textDim });
      bar(r, cx0 + 110, cy0 + 23, 100, 4, h, h > 0.6 ? UI.green : h > 0.3 ? UI.yellow : UI.red);
      r.text(`${t('hud.brakes')} ${car.brakePercent}%`, cx0 + 62, cy0 + 32,
        { font: FONT_TINY, color: car.brakePercent > 50 ? UI.textDim : UI.orange });
      r.text(`${t('hud.fuel')} ${car.condition.fuel.toFixed(0)}L`, cx0 + 150, cy0 + 32,
        { font: FONT_TINY, color: UI.textDim });
    } else {
      r.text(t('entry.noCar'), cx0 + 8, cy0 + 8, { color: UI.orange });
    }

    hintBar(r, [
      ['W/S', t('common.navigate')], ['ENTER', t('hub.enter')],
      ['G', t('hub.garage')], ['F', t('hub.freeRoam')], ['X', t('hub.extras')], ['ESC', t('common.back')],
    ]);
    void EVENTS; void requireEvent; void mix;
  }
}

function regionCentre(city, id) {
  const region = REGIONS.find((x) => x.id === id) ?? REGIONS[0];
  void city;
  return { x: region.bounds.x + region.bounds.w / 2, y: region.bounds.y + region.bounds.h / 2 };
}
