// Placeholder while the screen is being built; replaced in a later step.
import { UI } from '../palette.js';
import { t } from '../i18n.js';
import { hintBar, screenHeader } from '../ui/widgets.js';
export class SettingsScene {
  constructor() { this.id = 'settings'; }
  update(dt, game) {
    if (game.input.justPressed('cancel')) game.transition(() => game.pop());
  }
  render(r) {
    r.clear(UI.ink);
    screenHeader(r, 'settings'.toUpperCase());
    r.text(t('common.loading'), r.w / 2, r.h / 2, { align: 'center', color: UI.textDim });
    hintBar(r, [['ESC', t('common.back')]]);
  }
}
