// Boot: generates the city and bakes the art across frames, so the tab never
// freezes and the player can see what is happening.

import { ALL_GLYPHS, textCanvas, FONT_MAIN } from '../font.js';
import { UI, mix, rgb } from '../palette.js';
import { chequerStrip, terrainTile, TERRAIN_KINDS } from '../art/env.js';
import { carThumb, cleanBlemish, defaultAppearance, getCarSheet } from '../art/cars.js';
import { VEHICLES } from '../data/vehicles.js';
import { buildValeHarbor } from '../world.js';
import { t } from '../i18n.js';
import { clamp01 } from '../util.js';
import { FONT_TINY } from '../render.js';
import { chequerDivider } from '../ui/widgets.js';
import { MenuScene } from './menu.js';
import { wordmark } from '../art/ui.js';

export class BootScene {
  constructor() {
    this.id = 'boot';
    this.steps = [];
    this.cursor = 0;
    this.progress = 0;
    this.shown = 0;
    this.label = '';
    this.age = 0;
    this.handedOver = false;
  }

  enter(game) {
    this.steps = buildSteps(game);
    document.getElementById('boot')?.classList.add('gone');
  }

  update(dt, game) {
    this.age += dt;
    // One step per frame: the bar stays honest and the tab stays responsive.
    if (this.cursor < this.steps.length) {
      const step = this.steps[this.cursor];
      this.label = t(step.key);
      try { step.run(); } catch (err) { console.error(`[boot] ${step.key} failed`, err); }
      this.cursor++;
      this.progress = this.cursor / this.steps.length;
    }
    this.shown += (this.progress - this.shown) * Math.min(1, dt * 7);
    if (this.cursor >= this.steps.length && this.shown > 0.99 && !this.handedOver) {
      this.handedOver = true;
      game.transition(() => game.replace(new MenuScene()));
    }
  }

  render(r, game) {
    r.clear(UI.ink);
    // A road running to a vanishing point, which is the whole idea of the game.
    const cy = Math.round(r.h * 0.6);
    r.gradientV(0, 0, r.w, cy, mix(UI.ink, UI.panel, 0.55), UI.panelAlt);
    r.rect(0, cy, r.w, r.h - cy, UI.panel);
    const vpx = r.w / 2;
    for (let i = 0; i < 12; i++) {
      const tt = i / 12;
      const y = cy + Math.round(tt * tt * (r.h - cy));
      const spread = 8 + tt * r.w * 0.9;
      r.line(vpx - spread, y, vpx + spread, y, mix(UI.panel, UI.line, 0.4 * (1 - tt)));
    }
    const scroll = (this.age * 36) % 26;
    for (let i = 0; i < 9; i++) {
      const tt = (i + scroll / 26) / 9;
      const y = cy + Math.round(tt * tt * (r.h - cy));
      const w = Math.max(1, Math.round(tt * 7));
      r.rect(vpx - w / 2, y, w, Math.max(1, Math.round(tt * 9)), mix(UI.textFaint, UI.text, tt), 0.4 + tt * 0.5);
    }

    r.spriteCentered(wordmark(), r.w / 2, 60);
    r.text(t('game.subtitle'), r.w / 2, 92, { align: 'center', font: FONT_TINY, color: UI.textDim, spacing: 1 });
    chequerDivider(r, r.w / 2 - 92, 102, 184, 0.8);

    const bw = 204;
    const bx = Math.round((r.w - bw) / 2);
    const by = r.h - 48;
    r.rect(bx - 1, by - 1, bw + 2, 8, UI.panelHi);
    r.frame(bx - 1, by - 1, bw + 2, 8, UI.line);
    const fill = Math.round(clamp01(this.shown) * bw);
    for (let x = 0; x < fill; x += 3) r.rect(bx + x, by, 2, 6, mix(UI.amberDim, UI.amber, x / Math.max(1, bw)));
    r.text(this.label, r.w / 2, by + 12, { align: 'center', font: FONT_TINY, color: UI.textDim });
    r.text(`${Math.round(this.shown * 100)}%`, r.w / 2, by - 13, { align: 'center', color: UI.amber });
    void game;
  }
}

function buildSteps(game) {
  const steps = [];
  steps.push({ key: 'boot.fonts', run: () => { wordmark(); textCanvas(FONT_MAIN, UI.text, ALL_GLYPHS.slice(0, 40).join('')); } });
  steps.push({ key: 'boot.icons', run: () => { chequerStrip(64, 4); for (const k of TERRAIN_KINDS) terrainTile(k, 0); } });
  steps.push({ key: 'boot.city', run: () => { game.city = buildValeHarbor(); } });
  const batch = 4;
  for (let i = 0; i < VEHICLES.length; i += batch) {
    const slice = VEHICLES.slice(i, i + batch);
    steps.push({
      key: 'boot.cars',
      run: () => {
        for (const v of slice) carThumb(v.silhouette, { ...defaultAppearance(), ...v.stock }, 64, 26, cleanBlemish());
      },
    });
  }
  steps.push({
    key: 'boot.ready',
    run: () => {
      const first = VEHICLES[0];
      getCarSheet(first.silhouette, { ...defaultAppearance(), ...first.stock }, cleanBlemish());
    },
  });
  return steps;
}

export { rgb };
