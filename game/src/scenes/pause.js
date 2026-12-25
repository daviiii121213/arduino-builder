// Pause: an overlay, so the race stays on screen behind it.

import { UI, mix } from '../palette.js';
import { t } from '../i18n.js';
import { FONT_TINY } from '../render.js';
import { button, newPrompt, openPrompt, panel, renderPrompt, updatePrompt } from '../ui/widgets.js';

export class PauseScene {
  constructor() {
    this.id = 'pause';
    this.overlay = true;
    this.index = 0;
    this.prompt = newPrompt();
    this.entries = ['resume', 'restart', 'settings', 'quit'];
  }

  enter(game, payload) {
    this.onQuit = payload?.onQuit;
    this.onRestart = payload?.onRestart;
    this.index = 0;
    game.audio.engine.ctx?.suspend?.().catch(() => {});
  }

  exit(game) {
    game.audio.engine.ctx?.resume?.().catch(() => {});
  }

  update(dt, game) {
    if (updatePrompt(this.prompt, game.input)) return;
    const input = game.input;
    if (input.repeat('uiDown')) { this.index = (this.index + 1) % this.entries.length; game.audio.sfx.ui('move'); }
    if (input.repeat('uiUp')) { this.index = (this.index - 1 + this.entries.length) % this.entries.length; game.audio.sfx.ui('move'); }
    if (input.justPressed('pause') || input.justPressed('cancel')) { game.audio.sfx.ui('back'); game.pop(); return; }
    if (input.justPressed('confirm')) {
      const id = this.entries[this.index];
      game.audio.sfx.ui('select');
      if (id === 'resume') game.pop();
      else if (id === 'restart') { game.pop(); this.onRestart?.(); }
      else if (id === 'settings') {
        import('./settings.js').then((m) => game.push(new m.SettingsScene()));
      } else {
        openPrompt(this.prompt, t('pause.quitConfirm'), t('common.yes'), t('common.no'), () => {
          game.pop();
          this.onQuit?.();
        });
      }
    }
  }

  render(r, game) {
    r.rect(0, 0, r.w, r.h, UI.ink, 0.62);
    const w = 180;
    const h = 24 + this.entries.length * 18;
    const x = Math.round((r.w - w) / 2);
    const y = Math.round((r.h - h) / 2);
    panel(r, x, y, w, h, { fill: UI.panelAlt, border: UI.lineHi, accent: UI.amber, pattern: 'grid' });
    r.text(t('pause.title'), x + w / 2, y + 6, { align: 'center', color: UI.amber, spacing: 2 });
    let by = y + 20;
    for (let i = 0; i < this.entries.length; i++) {
      button(r, x + 12, by, w - 24, 15, t(`pause.${this.entries[i]}`), i === this.index);
      by += 18;
    }
    r.text(t('pause.quitConfirm'), r.w / 2, y + h + 6, { align: 'center', font: FONT_TINY, color: UI.textFaint });
    renderPrompt(r, this.prompt);
    void game; void mix;
  }
}
