// Load game: the slots, with enough of each career shown to tell them apart.

import { UI, rgb } from '../palette.js';
import { t } from '../i18n.js';
import { money } from '../util.js';
import { FONT_TINY } from '../render.js';
import { AUTOSAVE_SLOT, deleteSlot, listSlots, loadFromSlot } from '../career/save.js';
import { medalSprite } from '../art/ui.js';
import {
  hintBar, listRow, newPrompt, openPrompt, panel, renderPrompt, screenHeader, updatePrompt,
} from '../ui/widgets.js';
import { HubScene } from './hub.js';

export class LoadScene {
  constructor() {
    this.id = 'load';
    this.index = 0;
    this.slots = [];
    this.prompt = newPrompt();
  }

  enter(game) {
    this.slots = listSlots();
    const first = this.slots.findIndex((s) => !s.empty);
    this.index = Math.max(0, first);
    game.audio.music.play('menu', 0.3);
  }

  update(dt, game) {
    if (updatePrompt(this.prompt, game.input)) return;
    const input = game.input;
    const n = this.slots.length;
    if (input.repeat('uiDown')) { this.index = (this.index + 1) % n; game.audio.sfx.ui('move'); }
    if (input.repeat('uiUp')) { this.index = (this.index - 1 + n) % n; game.audio.sfx.ui('move'); }
    if (input.justPressed('cancel')) { game.audio.sfx.ui('back'); game.transition(() => game.pop()); return; }

    const slot = this.slots[this.index];
    if (input.justPressed('confirm') && slot && !slot.empty) {
      const loaded = loadFromSlot(slot.slot);
      if (!loaded.ok) {
        game.audio.sfx.ui('deny');
        game.toast(t('save.loadFailed'), 'warning', 'bad');
        return;
      }
      game.profile = loaded.profile;
      game.slot = slot.slot;
      if (loaded.repaired) game.toast(t('save.repaired'), 'warning');
      game.audio.sfx.ui('select');
      game.transition(() => game.replace(new HubScene()));
    }
    if (input.justPressed('shiftDown') && slot && !slot.empty && slot.slot !== AUTOSAVE_SLOT) {
      openPrompt(this.prompt, t('save.confirmDelete', { n: slot.slot }), t('common.yes'), t('common.no'), () => {
        deleteSlot(slot.slot);
        this.slots = listSlots();
      });
    }
  }

  render(r, game) {
    r.clear(UI.ink);
    r.gradientV(0, 0, r.w, r.h, rgb(0x0a0e18), UI.ink, 1, 8);
    const top = screenHeader(r, t('load.title'), t('load.subtitle'));
    const x = 28;
    const w = r.w - 56;
    let y = top + 4;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      const on = i === this.index;
      listRow(r, x, y, w, 30, { selected: on, disabled: s.empty });
      const label = s.slot === AUTOSAVE_SLOT ? t('save.autosave') : `${t('common.slot')} ${s.slot}`;
      r.text(label, x + 8, y + 4, { color: on ? UI.amber : UI.textDim });
      if (s.empty) {
        r.text(t('save.slotEmpty'), x + 86, y + 4, { color: UI.textFaint });
      } else if (s.corrupt) {
        r.text(t('save.corrupt'), x + 86, y + 4, { color: UI.red });
      } else {
        r.text(s.name, x + 86, y + 3, { color: UI.text });
        r.text(`${t('save.day', { day: s.day })} · ${money(s.money)} · ${t('save.cars', { n: s.cars })}`,
          x + 86, y + 13, { font: FONT_TINY, color: UI.textDim });
        r.text(`${t('hub.category')} ${s.category} · ${t(`difficulty.${s.difficulty}`)}`,
          x + 86, y + 21, { font: FONT_TINY, color: UI.textFaint });
        let mx = x + w - 10;
        for (const tier of ['platinum', 'gold', 'silver', 'bronze']) {
          const n = s.medalsByTier?.[tier] ?? 0;
          if (!n) continue;
          r.text(`${n}`, mx, y + 12, { align: 'right', font: FONT_TINY, color: UI.textDim });
          mx -= 10;
          r.sprite(medalSprite(tier, 10), mx - 2, y + 9);
          mx -= 14;
        }
        r.text(new Date(s.updatedAt).toLocaleDateString(), x + w - 8, y + 3,
          { align: 'right', font: FONT_TINY, color: UI.textFaint });
      }
      y += 32;
    }
    hintBar(r, [['W/S', t('common.navigate')], ['ENTER', t('load.load')],
      ['X', t('load.delete')], ['ESC', t('common.back')]]);
    renderPrompt(r, this.prompt);
    void panel; void game;
  }
}
