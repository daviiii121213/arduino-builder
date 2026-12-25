// Main menu.
//
// Drawn as a scene rather than a list of buttons: the city sits behind it, a
// car idles under a street lamp, and the wordmark is the same baked art the
// boot screen used. Options that cannot do anything are shown greyed rather
// than hidden, so the shape of the menu never changes under the player.

import { cleanBlemish, defaultAppearance, getCarSide } from '../art/cars.js';
import { UI, mix, rgb, shade } from '../palette.js';
import { patternTile } from '../art/env.js';
import { wordmark } from '../art/ui.js';
import { t } from '../i18n.js';
import { Rng, clamp01 } from '../util.js';
import { requireVehicle } from '../data/vehicles.js';
import { hasAnySave, loadFromSlot, mostRecentSlot } from '../career/save.js';
import { FONT_TINY } from '../render.js';
import { chequerDivider, hintBar, listRow, newPrompt, openPrompt, renderPrompt, updatePrompt } from '../ui/widgets.js';

const ENTRIES = [
  { id: 'new', key: 'menu.newGame' },
  { id: 'continue', key: 'menu.continue' },
  { id: 'load', key: 'menu.loadGame' },
  { id: 'settings', key: 'menu.settings' },
  { id: 'extras', key: 'menu.extras' },
  { id: 'exit', key: 'menu.exit' },
];

export class MenuScene {
  constructor() {
    this.id = 'menu';
    this.index = 0;
    this.age = 0;
    this.carX = -80;
    this.lamp = 1;
    this.prompt = newPrompt();
    const rng = new Rng('menu-stars');
    this.stars = [];
    for (let i = 0; i < 54; i++) this.stars.push([rng.next(), rng.next() * 0.44, 0.2 + rng.next() * 0.8]);
    this.sky = [];
    for (const [seed, baseY, maxH, lit] of [[7, 124, 28, 0.2], [11, 140, 38, 0.32]]) {
      const r2 = new Rng(`sky${seed}`);
      const band = [];
      let x = -8;
      while (x < 540) {
        const w = 10 + Math.floor(r2.next() * 22);
        const h = 8 + Math.floor(r2.next() * maxH);
        const windows = [];
        for (let wy = baseY - h + 3; wy < baseY - 2; wy += 4) {
          for (let wx = x + 2; wx < x + w - 2; wx += 3) {
            if (r2.chance(lit)) windows.push([wx, wy, r2.chance(0.7)]);
          }
        }
        band.push({ x, w, h, baseY, windows });
        x += w + 1 + Math.floor(r2.next() * 4);
      }
      this.sky.push(band);
    }
  }

  enter(game) {
    game.audio.music.play('menu', 0.4);
    game.profile = null;
    this.index = hasAnySave() ? 1 : 0;
  }

  resume(game) { game.audio.music.play('menu', 0.4); }

  enabled(id) {
    if (id === 'continue') return mostRecentSlot() !== null;
    if (id === 'load') return hasAnySave();
    return true;
  }

  update(dt, game) {
    this.age += dt;
    this.lamp = 0.86 + Math.sin(this.age * 7.3) * 0.05 + Math.sin(this.age * 23) * 0.03;
    this.carX = Math.min(150, this.carX + dt * 42);
    if (updatePrompt(this.prompt, game.input)) return;

    const input = game.input;
    let moved = 0;
    if (input.repeat('uiDown')) moved = 1;
    if (input.repeat('uiUp')) moved = -1;
    if (moved !== 0) {
      this.index = (this.index + moved + ENTRIES.length) % ENTRIES.length;
      game.audio.sfx.ui('move');
    }
    if (input.justPressed('confirm')) {
      const entry = ENTRIES[this.index];
      if (!this.enabled(entry.id)) { game.audio.sfx.ui('deny'); return; }
      game.audio.sfx.ui('select');
      this.activate(entry.id, game);
    }
  }

  activate(id, game) {
    switch (id) {
      case 'new':
        import('./newgame.js').then((m) => game.transition(() => game.push(new m.NewGameScene())));
        break;
      case 'continue': {
        const slot = mostRecentSlot();
        if (slot === null) return;
        const loaded = loadFromSlot(slot);
        if (!loaded.ok) {
          game.audio.sfx.ui('deny');
          game.toastKey('save.loadFailed', undefined, 'bad');
          return;
        }
        game.profile = loaded.profile;
        game.slot = slot;
        if (loaded.repaired) game.toastKey('save.repaired', undefined, 'warning');
        import('./hub.js').then((m) => game.transition(() => game.push(new m.HubScene())));
        break;
      }
      case 'load':
        import('./load.js').then((m) => game.transition(() => game.push(new m.LoadScene())));
        break;
      case 'settings':
        import('./settings.js').then((m) => game.push(new m.SettingsScene()));
        break;
      case 'extras':
        import('./extras.js').then((m) => game.push(new m.ExtrasScene()));
        break;
      default:
        openPrompt(this.prompt, t('menu.exitConfirm'), t('common.yes'), t('common.no'),
          () => game.toastKey('menu.exitHint', undefined, 'exit'));
        break;
    }
  }

  render(r, game) {
    this.backdrop(r);
    r.spriteCentered(wordmark(), r.w / 2, 40);
    r.text(t('game.subtitle'), r.w / 2, 70, { align: 'center', font: FONT_TINY, color: UI.textDim, spacing: 1 });
    chequerDivider(r, r.w / 2 - 96, 80, 192, 0.75);

    const x = 42;
    const w = 168;
    let y = 102;
    for (let i = 0; i < ENTRIES.length; i++) {
      const e = ENTRIES[i];
      const on = i === this.index;
      const usable = this.enabled(e.id);
      listRow(r, x, y, w, 16, { selected: on, disabled: !usable });
      r.text(t(e.key), x + 10, y + 4, {
        color: !usable ? UI.textFaint : on ? UI.text : UI.textDim,
        spacing: on ? 1 : 0,
      });
      if (on) r.text('>', x + w - 10, y + 4, { color: UI.amber });
      y += 18;
    }

    const e = ENTRIES[this.index];
    r.rect(0, r.h - 34, r.w, 22, UI.ink, 0.74);
    r.line(0, r.h - 34, r.w, r.h - 34, UI.line);
    r.text(t(`menu.blurb.${e.id}`), r.w / 2, r.h - 29, { align: 'center', font: FONT_TINY, color: UI.textDim });
    if (!this.enabled(e.id)) {
      r.text(t('menu.needSave'), r.w / 2, r.h - 21, { align: 'center', font: FONT_TINY, color: UI.redDim });
    }
    hintBar(r, [['W/S', t('common.navigate')], ['ENTER', t('common.select')]]);
    if (game.settings.video.showFps) {
      r.text(String(Math.round(game.framesPerSecond)), r.w - 6, 4, { align: 'right', font: FONT_TINY, color: UI.textFaint });
    }
    renderPrompt(r, this.prompt);
  }

  backdrop(r) {
    r.gradientV(0, 0, r.w, 122, rgb(0x080c18), rgb(0x1d2740), 1, 12);
    for (let i = 0; i < this.stars.length; i++) {
      const [sx, sy, br] = this.stars[i];
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(this.age * 0.8 + i));
      r.rect(Math.round(sx * r.w), Math.round(sy * 122), 1, 1, UI.text, br * tw * 0.7);
    }
    for (let b = 0; b < this.sky.length; b++) {
      const colour = b === 0 ? rgb(0x101725) : rgb(0x0b1120);
      for (const block of this.sky[b]) {
        r.rect(block.x, block.baseY - block.h, block.w, block.h, colour);
        r.line(block.x, block.baseY - block.h, block.x + block.w - 1, block.baseY - block.h, shade(colour, 0.3));
        for (const [wx, wy, warm] of block.windows) {
          r.rect(wx, wy, 1, 1, warm ? rgb(0xffd486) : rgb(0xa8d4ff), 0.85);
        }
      }
    }
    r.rect(0, 140, r.w, r.h - 140, rgb(0x191d26));
    r.line(0, 140, r.w, 140, rgb(0x2b323e));
    r.tile(patternTile('diagonal', rgb(0x232935)), 0, 178, r.w, r.h - 178, 0, 0, 0.45);
    r.rect(0, 176, r.w, 2, rgb(0x2c3340));
    for (let x = -((this.age * 20) % 42); x < r.w; x += 42) {
      r.rect(Math.round(x), 212, 18, 2, mix(UI.textFaint, UI.text, 0.3), 0.45);
    }

    // A street lamp with a real pool of light.
    const lx = 306;
    const ly = 178;
    r.rect(lx, ly - 72, 2, 72, rgb(0x2a2f3a));
    r.rect(lx, ly - 72, 14, 2, rgb(0x2a2f3a));
    r.rect(lx + 12, ly - 72, 4, 3, mix(rgb(0xffd486), UI.text, 0.2));
    r.ctx.globalCompositeOperation = 'lighter';
    r.polygon([lx + 10, ly - 68, lx + 18, ly - 68, lx + 60, ly, lx - 32, ly], rgb(0x6a5228), 0.22 * this.lamp);
    r.ctx.globalCompositeOperation = 'source-over';
    r.glow(lx + 14, ly - 70, 58, rgb(0xffd486), 0.42 * this.lamp);

    // The heirloom rolling in under the lamp.
    const def = requireVehicle('sable_rs');
    const side = getCarSide(def.silhouette, { ...defaultAppearance(), ...def.stock }, cleanBlemish(), 2);
    const cx = 262 + this.carX;
    r.ctx.globalAlpha = 0.4;
    r.ctx.fillStyle = '#05070c';
    r.ctx.beginPath();
    r.ctx.ellipse(cx, ly + 2, side.width * 0.44, 4, 0, 0, Math.PI * 2);
    r.ctx.fill();
    r.ctx.globalAlpha = 1;
    r.sprite(side, Math.round(cx - side.width / 2), Math.round(ly - side.height + 2));
    r.grade(rgb(0x2c3a6a), 0.2, 'multiply');
    r.vignette(0.4);
    void clamp01;
  }
}
