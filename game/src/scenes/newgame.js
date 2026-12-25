// New career.
//
// A name, a slot and a difficulty. The difficulty step is deliberately not a
// row of little square markers: each option is a full card with its own
// animated road and plainly labelled trait bars, because the choice is worth
// understanding before it is made.

import { UI, mix, rgb } from '../palette.js';
import { t } from '../i18n.js';
import { clamp, clamp01 } from '../util.js';
import { listSlots, isAutosave } from '../career/save.js';
import { newProfile, grantCar, notify, refreshUnlocks } from '../career/profile.js';
import { GARAGES } from '../data/parts.js';
import { requireVehicle } from '../data/vehicles.js';
import { FONT_TINY } from '../render.js';
import { button, hintBar, listRow, panel, screenHeader, segmentBar } from '../ui/widgets.js';
import { StoryScene } from './story.js';

const DIFFICULTIES = ['easy', 'medium', 'hard'];

/** What each difficulty actually changes, as bars the player can read. */
const TRAITS = {
  easy: [0.35, 0.45, 0.35, 0.4, 0.35],
  medium: [0.65, 0.7, 0.65, 0.7, 0.65],
  hard: [1, 1, 1, 1, 1],
};
const TRAIT_KEYS = ['difficulty.rivalSkill', 'difficulty.rivalKit', 'difficulty.wear', 'difficulty.traffic', 'difficulty.medals'];

export class NewGameScene {
  constructor() {
    this.id = 'newgame';
    this.step = 'name';
    this.name = '';
    this.slot = 1;
    this.difficulty = 'medium';
    this.slots = [];
    this.confirmIndex = 0;
    this.age = 0;
  }

  enter(game) {
    this.slots = listSlots().filter((s) => !isAutosave(s.slot));
    this.difficulty = game.settings.gameplay.difficulty;
    const free = this.slots.find((s) => s.empty);
    this.slot = free ? free.slot : this.slots[0]?.slot ?? 1;
    this.step = 'name';
    this.name = '';
    game.input.beginText('');
    game.audio.music.play('menu', 0.35);
  }

  exit(game) { game.input.endText(); }

  update(dt, game) {
    this.age += dt;
    const input = game.input;

    if (this.step === 'name') {
      this.name = input.textValue;
      if (input.justPressed('confirm')) {
        input.endText();
        this.step = 'slot';
        game.audio.sfx.ui('select');
      } else if (input.justPressed('cancel')) {
        input.endText();
        game.audio.sfx.ui('back');
        game.transition(() => game.pop());
      }
      return;
    }

    if (input.justPressed('cancel')) {
      game.audio.sfx.ui('back');
      if (this.step === 'slot') { this.step = 'name'; input.beginText(this.name); }
      else if (this.step === 'difficulty') this.step = 'slot';
      else this.step = 'difficulty';
      return;
    }

    if (this.step === 'slot') {
      const dir = input.repeat('uiDown') ? 1 : input.repeat('uiUp') ? -1 : 0;
      if (dir !== 0 && this.slots.length) {
        const at = Math.max(0, this.slots.findIndex((s) => s.slot === this.slot));
        const next = clamp(at + dir, 0, this.slots.length - 1);
        if (this.slots[next].slot !== this.slot) { this.slot = this.slots[next].slot; game.audio.sfx.ui('move'); }
      }
      if (input.justPressed('confirm')) { this.step = 'difficulty'; game.audio.sfx.ui('select'); }
      return;
    }

    if (this.step === 'difficulty') {
      const dir = input.repeat('uiDown') ? 1 : input.repeat('uiUp') ? -1 : 0;
      if (dir !== 0) {
        const i = clamp(DIFFICULTIES.indexOf(this.difficulty) + dir, 0, DIFFICULTIES.length - 1);
        if (DIFFICULTIES[i] !== this.difficulty) { this.difficulty = DIFFICULTIES[i]; game.audio.sfx.ui('move'); }
      }
      if (input.justPressed('confirm')) { this.step = 'confirm'; this.confirmIndex = 0; game.audio.sfx.ui('select'); }
      return;
    }

    if (input.repeat('uiLeft')) this.confirmIndex = 0;
    if (input.repeat('uiRight')) this.confirmIndex = 1;
    if (input.justPressed('confirm')) {
      if (this.confirmIndex === 0) { game.audio.sfx.purchase(); this.create(game); }
      else this.step = 'difficulty';
    }
  }

  create(game) {
    const label = (this.name.trim() || t('newgame.defaultName')).toUpperCase().slice(0, 16);
    const p = newProfile(label, this.difficulty, this.slot);
    // The inheritance: his lock-up and the car inside it. Given, not bought,
    // so the career starts with something to drive and almost no money.
    p.garages.push(GARAGES[0].id);
    p.money = 2400;
    const car = grantCar(p, 'sable_rs', 'inheritance', GARAGES[0].id);
    if (car) {
      // It has been standing for years: tired, faded and nearly dry.
      const def = requireVehicle('sable_rs');
      car.condition.engine = 0.62;
      car.condition.gearbox = 0.7;
      car.condition.suspension = 0.58;
      car.condition.brakes = 0.55;
      car.condition.body = 0.74;
      car.condition.tyres = 0.4;
      car.condition.fuel = def.physics.fuelCapacity * 0.28;
      car.brakePercent = 55;
      car.blemish.rust = 0.42;
      car.blemish.dirt = 0.65;
      car.distance = 1_842_000;
      p.activeCarUid = car.uid;
    }
    refreshUnlocks(p);
    notify(p, 'story', 'history.acquired');
    game.profile = p;
    game.slot = this.slot;
    game.settings.gameplay.difficulty = this.difficulty;
    game.persistSettings();
    game.save(this.slot);
    game.transition(() => game.replace(new StoryScene(), { chapter: 'intro', then: 'hub' }));
  }

  render(r, game) {
    r.clear(UI.ink);
    r.gradientV(0, 0, r.w, r.h, rgb(0x0a0e18), rgb(0x151c2c), 1, 10);
    const top = screenHeader(r, t('newgame.title'), t('game.subtitle'));

    // Progress as a connected track, not as separate boxes.
    const steps = [t('newgame.namePrompt'), t('newgame.chooseSlot'), t('newgame.chooseDifficulty'), t('newgame.begin')];
    const active = this.step === 'name' ? 0 : this.step === 'slot' ? 1 : this.step === 'difficulty' ? 2 : 3;
    const tx = 14;
    const tw = r.w - 28;
    r.rect(tx, top + 5, tw, 1, UI.line);
    for (let i = 0; i < steps.length; i++) {
      const px = tx + Math.round((i / (steps.length - 1)) * tw);
      const on = i <= active;
      r.rect(px - 2, top + 2, 5, 7, on ? UI.amber : UI.panelHi);
      r.rect(px - 1, top + 3, 3, 5, on ? mix(UI.amber, UI.text, 0.5) : UI.line);
    }
    r.text(steps[active], r.w / 2, top + 13, { align: 'center', color: UI.text, spacing: 1 });

    const body = top + 28;
    if (this.step === 'name') this.renderName(r, body);
    else if (this.step === 'slot') this.renderSlots(r, body);
    else this.renderDifficulty(r, body, this.step === 'confirm');

    if (this.step === 'confirm') {
      const bw = 96;
      button(r, r.w / 2 - bw - 6, r.h - 30, bw, 14, t('newgame.begin'), this.confirmIndex === 0);
      button(r, r.w / 2 + 6, r.h - 30, bw, 14, t('common.back'), this.confirmIndex === 1);
    }

    hintBar(r, this.step === 'name'
      ? [['TYPE', t('common.name')], ['ENTER', t('common.next')], ['ESC', t('common.back')]]
      : [['W/S', t('common.navigate')], ['ENTER', t('common.select')], ['ESC', t('common.back')]]);
    void game;
  }

  renderName(r, y) {
    const w = 262;
    const x = Math.round((r.w - w) / 2);
    panel(r, x, y + 14, w, 54, { fill: UI.panelAlt, border: UI.lineHi, accent: UI.amber, pattern: 'grid' });
    r.text(t('newgame.nameHint'), r.w / 2, y + 22, { align: 'center', font: FONT_TINY, color: UI.textDim });
    const fx = x + 20;
    const fy = y + 40;
    r.rect(fx, fy + 14, w - 40, 1, UI.lineHi);
    const shown = this.name.toUpperCase();
    const tw = r.measure(shown, { scale: 2 });
    r.text(shown, fx, fy, { scale: 2, color: UI.text, spacing: 1 });
    if ((this.age * 2) % 2 < 1.2) r.rect(fx + tw + 2, fy, 5, 12, UI.amber);
    if (!shown) r.text(t('newgame.defaultName'), fx + 8, fy + 3, { color: UI.textFaint });
    r.text(`${this.name.length}/16`, x + w - 8, y + 60, { align: 'right', font: FONT_TINY, color: UI.textFaint });
  }

  renderSlots(r, y) {
    const x = 44;
    const w = r.w - 88;
    let ty = y + 4;
    for (const s of this.slots) {
      const on = s.slot === this.slot;
      listRow(r, x, ty, w, 22, { selected: on });
      r.text(`${t('common.slot')} ${s.slot}`, x + 8, ty + 3, { color: on ? UI.amber : UI.textDim });
      if (s.empty) r.text(t('save.slotEmpty'), x + 62, ty + 3, { color: UI.textFaint });
      else if (s.corrupt) {
        r.text(t('save.corrupt'), x + 62, ty + 3, { color: UI.red });
        r.text(t('save.corruptHint'), x + 62, ty + 12, { font: FONT_TINY, color: UI.redDim });
      } else {
        r.text(s.name, x + 62, ty + 3, { color: UI.text });
        r.text(`${t('save.day', { day: s.day })} · ${t('save.cars', { n: s.cars })} · ${t('save.medals', { n: s.medals })}`,
          x + 62, ty + 12, { font: FONT_TINY, color: UI.textDim });
        r.text(t('save.overwrite'), x + w - 8, ty + 12, { align: 'right', font: FONT_TINY, color: UI.redDim });
      }
      ty += 24;
    }
  }

  renderDifficulty(r, y, locked) {
    const x = 20;
    const w = r.w - 40;
    let ty = y;
    for (const d of DIFFICULTIES) {
      const on = d === this.difficulty;
      const h = on ? 56 : 24;
      const accent = d === 'easy' ? UI.green : d === 'medium' ? UI.amber : UI.red;
      panel(r, x, ty, w, h, {
        fill: on ? mix(UI.panelAlt, accent, 0.1) : UI.panel,
        border: on ? accent : UI.line,
        accent: on ? accent : null,
        pattern: on ? 'diagonal' : 'none',
      });
      // Its own little scene, so each option is a picture rather than a box.
      this.strip(r, x + 4, ty + 4, 36, h - 8, d, on);
      r.text(t(`difficulty.${d}`), x + 46, ty + 5, { scale: on ? 2 : 1, color: on ? UI.text : UI.textDim, spacing: 1 });
      if (on) {
        r.paragraph(t(`difficulty.${d}Blurb`), x + 46, ty + 22, w - 196, { font: FONT_TINY, color: UI.textDim, lineGap: 7 });
        const bx = x + w - 136;
        let by = ty + 6;
        for (let i = 0; i < TRAIT_KEYS.length; i++) {
          r.text(t(TRAIT_KEYS[i]), bx, by, { font: FONT_TINY, color: UI.textFaint });
          segmentBar(r, bx + 60, by, 68, 4, Math.round(clamp01(TRAITS[d][i]) * 5), 5, accent, UI.panelHi);
          by += 9;
        }
      }
      ty += h + 4;
    }
    if (locked) r.text(t('difficulty.changeLater'), r.w / 2, ty + 2, { align: 'center', font: FONT_TINY, color: UI.textFaint });
  }

  /** Clear road, damp road, storm-lit road — one per difficulty. */
  strip(r, x, y, w, h, d, active) {
    const sky = d === 'easy' ? rgb(0x4a6a8a) : d === 'medium' ? rgb(0x39465c) : rgb(0x1d2434);
    const road = d === 'easy' ? rgb(0x4a5060) : d === 'medium' ? rgb(0x363c4a) : rgb(0x232936);
    r.rect(x, y, w, h, sky);
    const horizon = y + Math.round(h * 0.42);
    r.rect(x, horizon, w, y + h - horizon, road);
    r.line(x, horizon, x + w - 1, horizon, mix(sky, road, 0.5));
    for (let i = 0; i < 4; i++) {
      const tt = (i + ((this.age * (active ? 1.2 : 0.4)) % 1)) / 4;
      const ly = horizon + Math.round(tt * tt * (y + h - horizon));
      const lw = Math.max(1, Math.round(tt * 5));
      r.rect(x + Math.round(w / 2) - Math.round(lw / 2), ly, lw, Math.max(1, Math.round(tt * 3)), UI.text, 0.5 + tt * 0.4);
    }
    if (d === 'hard') {
      for (let i = 0; i < 14; i++) {
        r.rect(x + ((i * 7 + Math.round(this.age * 30)) % w), y + ((i * 11 + Math.round(this.age * 90)) % h), 1, 3, rgb(0xc8dcf0), 0.4);
      }
    }
    r.frame(x, y, w, h, mix(UI.line, sky, 0.4));
  }
}
