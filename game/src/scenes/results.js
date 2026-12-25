// Results: what the race paid, what it cost, and what it did to the car.

import { UI, mix } from '../palette.js';
import { medalSprite, positionBadge } from '../art/ui.js';
import { t, say } from '../i18n.js';
import { lapTime, money } from '../util.js';
import { FONT_TINY } from '../render.js';
import { applyRaceOutcome } from '../career/profile.js';
import { requireEvent } from '../data/events.js';
import { bar, button, chequerDivider, hintBar, labelValue, panel, screenHeader } from '../ui/widgets.js';

export class ResultsScene {
  constructor() {
    this.id = 'results';
    this.age = 0;
    this.index = 0;
    this.summary = null;
    this.outcome = null;
    this.standings = [];
  }

  enter(game, payload) {
    this.outcome = payload?.outcome ?? null;
    this.standings = payload?.standings ?? [];
    this.par = payload?.par ?? 0;
    if (game.profile && this.outcome && !this.applied) {
      this.applied = true;
      this.summary = applyRaceOutcome(game.profile, this.outcome);
      game.save(game.slot);
    }
    const won = this.outcome?.position === 1 && this.outcome?.finished;
    game.audio.music.play(won ? 'victory' : 'results', won ? 0.7 : 0.4);
    if (this.outcome?.medal && this.outcome.medal !== 'none') game.audio.sfx.medal(this.outcome.medal);
    if (this.summary?.newRecord) game.audio.sfx.record();
  }

  update(dt, game) {
    this.age += dt;
    const input = game.input;
    if (input.repeat('uiLeft')) this.index = 0;
    if (input.repeat('uiRight')) this.index = 1;
    if (input.justPressed('confirm')) {
      game.audio.sfx.ui('select');
      if (this.index === 0) game.transition(() => game.popTo('hub'));
      else {
        import('./race.js').then((m) => {
          const car = game.profile?.cars.find((c) => c.uid === this.outcome.carUid);
          game.transition(() => game.replace(new m.RaceScene(), { eventId: this.outcome.eventId, car }));
        });
      }
    }
    if (input.justPressed('cancel')) game.transition(() => game.popTo('hub'));
  }

  render(r, game) {
    const o = this.outcome;
    r.clear(UI.ink);
    r.gradientV(0, 0, r.w, r.h, mix(UI.ink, UI.panel, 0.5), UI.ink, 1, 10);
    if (!o) return;
    const event = requireEvent(o.eventId);
    const top = screenHeader(r, t('results.title'), say(event.name));

    // The headline: position and medal.
    const won = o.finished && o.position === 1;
    panel(r, 8, top, 150, 62, { fill: UI.panelAlt, accent: won ? UI.gold : UI.amber, pattern: 'carbon' });
    r.sprite(positionBadge(o.position, 22, won), 16, top + 8);
    r.text(o.dnf ? t('results.dnf') : `P${o.position}`, 46, top + 8, { scale: 2, color: won ? UI.gold : UI.text });
    r.text(`/${o.fieldSize}`, 46, top + 24, { font: FONT_TINY, color: UI.textFaint });
    r.sprite(medalSprite(o.medal, 36), 110, top + 6);
    r.text(t(`medal.${o.medal}`), 100, top + 44, { font: FONT_TINY, color: UI.textDim });
    if (this.summary?.newMedal && o.medal !== 'none') {
      r.text(t('common.new'), 100, top + 52, { font: FONT_TINY, color: UI.green });
    }

    // Money.
    const mx = 166;
    panel(r, mx, top, 150, 62, { fill: UI.panelAlt, accent: UI.green });
    let my = top + 6;
    labelValue(r, mx + 6, my, 138, t('results.prize'), money(this.summary?.prize ?? 0), UI.green); my += 11;
    labelValue(r, mx + 6, my, 138, t('results.medalBonus'), money(this.summary?.medalBonus ?? 0), UI.green); my += 11;
    labelValue(r, mx + 6, my, 138, t('results.entryFee'), money(-(this.summary?.entryFee ?? 0)), UI.red); my += 13;
    chequerDivider(r, mx + 6, my - 2, 138, 0.5);
    labelValue(r, mx + 6, my + 3, 138, t('results.net'), money(this.summary?.net ?? 0),
      (this.summary?.net ?? 0) >= 0 ? UI.green : UI.red);

    // Your race.
    const sx = 324;
    panel(r, sx, top, r.w - sx - 8, 62, { fill: UI.panelAlt, accent: UI.cyan });
    let sy = top + 6;
    const w = r.w - sx - 20;
    labelValue(r, sx + 6, sy, w, t('results.totalTime'), lapTime(o.totalTime)); sy += 11;
    labelValue(r, sx + 6, sy, w, t('results.bestLap'), lapTime(o.bestLap),
      this.summary?.newRecord ? UI.gold : UI.text); sy += 11;
    labelValue(r, sx + 6, sy, w, t('results.topSpeed'), `${Math.round(o.topSpeedKmh)} km/h`); sy += 11;
    labelValue(r, sx + 6, sy, w, t('results.contacts'), String(o.contacts),
      o.contacts === 0 ? UI.green : UI.textDim);
    if (this.summary?.newRecord) {
      r.text(t('results.newRecord'), sx + 6, top + 52, { font: FONT_TINY, color: UI.gold });
    }

    // Classification.
    const cy = top + 68;
    panel(r, 8, cy, 240, r.h - cy - 34, { fill: UI.panel });
    r.text(t('results.title'), 14, cy + 4, { font: FONT_TINY, color: UI.amber });
    let ly = cy + 14;
    for (const e of this.standings.slice(0, 8)) {
      const mine = e.isPlayer;
      r.rect(12, ly, 232, 11, mine ? mix(UI.panelHi, UI.amber, 0.22) : UI.panel, 0.8);
      r.text(String(e.position), 16, ly + 2, { font: FONT_TINY, color: mine ? UI.amber : UI.textFaint });
      r.text(e.name.slice(0, 18), 28, ly + 2, { font: FONT_TINY, color: mine ? UI.text : UI.textDim });
      r.text(e.dnf ? t('results.dnf') : lapTime(e.bestLap), 240, ly + 2,
        { align: 'right', font: FONT_TINY, color: UI.textDim });
      r.rect(241, ly + 1, 2, 9, e.accent);
      ly += 12;
    }

    // Wear, which is the part that costs money later.
    const wx = 256;
    panel(r, wx, cy, r.w - wx - 8, r.h - cy - 34, { fill: UI.panel });
    r.text(t('results.wear'), wx + 6, cy + 4, { font: FONT_TINY, color: UI.amber });
    const car = game.profile?.cars.find((c) => c.uid === o.carUid);
    let wy = cy + 16;
    if (car) {
      const rows = [
        [t('garage.tyres'), car.condition.tyres],
        [t('hud.brakes'), car.brakePercent / 100],
        [t('garage.engine'), car.condition.engine],
        [t('garage.body'), car.condition.body],
      ];
      for (const [label, v] of rows) {
        r.text(label, wx + 6, wy, { font: FONT_TINY, color: UI.textDim });
        bar(r, wx + 70, wy, r.w - wx - 110, 5, v, v > 0.6 ? UI.green : v > 0.3 ? UI.yellow : UI.red);
        r.text(`${Math.round(v * 100)}%`, r.w - 14, wy, { align: 'right', font: FONT_TINY, color: UI.textDim });
        wy += 11;
      }
      r.text(`${t('garage.fuel')} ${car.condition.fuel.toFixed(0)}L`, wx + 6, wy, { font: FONT_TINY, color: UI.textFaint });
      wy += 12;
    }
    if (this.summary?.achievements?.length) {
      r.text(t('results.achievements'), wx + 6, wy, { font: FONT_TINY, color: UI.green });
      wy += 9;
      for (const a of this.summary.achievements.slice(0, 3)) {
        r.text(say(a.name), wx + 6, wy, { font: FONT_TINY, color: UI.text });
        wy += 8;
      }
    }
    if (this.summary?.categoryAdvanced) {
      r.text(t('notify.category', { value: game.profile.category }), wx + 6, wy, { font: FONT_TINY, color: UI.amber });
    }

    const bw = 110;
    button(r, r.w / 2 - bw - 4, r.h - 30, bw, 15, t('common.continue'), this.index === 0);
    button(r, r.w / 2 + 4, r.h - 30, bw, 15, t('results.retry'), this.index === 1);
    hintBar(r, [['A/D', t('common.select')], ['ENTER', t('common.confirm')]]);
  }
}
