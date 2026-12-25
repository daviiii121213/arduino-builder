// Photo mode: pause everything, move the camera, and keep the picture.

import { UI, rgb } from '../palette.js';
import { t } from '../i18n.js';
import { clamp, clamp01 } from '../util.js';
import { FONT_TINY } from '../render.js';
import { hintBar, panel, slider } from '../ui/widgets.js';

const FILTERS = ['none', 'warm', 'cool', 'noir', 'faded', 'neon'];
const FILTER_TINT = {
  none: null, warm: rgb(0xffb878), cool: rgb(0x6fa8ff), noir: rgb(0x9aa4b4),
  faded: rgb(0xd8cfc0), neon: rgb(0xff5fa2),
};

export class PhotoScene {
  constructor() {
    this.id = 'photo';
    this.overlay = true;
    this.row = 0;
    this.zoom = 1.4;
    this.angle = 0;
    this.height = 0;
    this.filter = 0;
    this.hideUi = false;
    this.flash = 0;
  }

  enter(game, payload) {
    this.world = payload?.world ?? null;
    this.saved = this.world ? { mode: this.world.camera.mode, zoom: this.world.camera.zoom } : null;
    if (this.world) this.world.camera.mode = 'photo';
    game.audio.engine.ctx?.suspend?.().catch(() => {});
  }

  exit(game) {
    if (this.world && this.saved) {
      this.world.camera.mode = this.saved.mode;
      this.world.camera.zoom = this.saved.zoom;
    }
    game.audio.engine.ctx?.resume?.().catch(() => {});
  }

  update(dt, game) {
    const input = game.input;
    this.flash = Math.max(0, this.flash - dt * 2.5);
    if (input.justPressed('cancel') || input.justPressed('photo')) { game.pop(); return; }
    if (input.repeat('uiDown')) this.row = (this.row + 1) % 4;
    if (input.repeat('uiUp')) this.row = (this.row + 3) % 4;
    const step = (input.isDown('uiLeft') ? -1 : 0) + (input.isDown('uiRight') ? 1 : 0);
    if (step) {
      if (this.row === 0) this.zoom = clamp(this.zoom + step * dt * 1.2, 0.5, 4);
      else if (this.row === 1) this.angle += step * dt * 1.4;
      else if (this.row === 2) this.height = clamp(this.height + step * dt * 60, -80, 80);
      else if (input.repeat('uiLeft') || input.repeat('uiRight')) {
        this.filter = (this.filter + step + FILTERS.length) % FILTERS.length;
      }
    }
    if (input.justPressed('confirm')) {
      this.flash = 1;
      game.audio.sfx.camera();
      this.capture(game);
    }
    if (input.justPressed('lookBack')) this.hideUi = !this.hideUi;
    if (this.world) {
      const cam = this.world.camera;
      cam.zoom = this.zoom;
      cam.photoAngle = this.angle;
      cam.photoHeight = this.height;
      cam.update(dt, this.world.player, { photo: true });
    }
  }

  capture(game) {
    const p = game.profile;
    if (!p) return;
    // A photo is stored as what it would take to redraw it, not as pixels:
    // the save stays small and the gallery can render it at any size.
    p.photos = p.photos ?? [];
    p.photos.unshift({
      id: `ph${Date.now().toString(36)}`,
      day: p.day,
      x: this.world?.player?.x ?? 0,
      y: this.world?.player?.y ?? 0,
      heading: this.world?.player?.heading ?? 0,
      carUid: p.activeCarUid,
      hour: this.world?.env.hour ?? 12,
      weather: this.world?.env.weather ?? 'clear',
      zoom: this.zoom, angle: this.angle, filter: FILTERS[this.filter],
    });
    if (p.photos.length > 24) p.photos.length = 24;
    game.save(game.slot);
    game.toast(t('photo.saved'), 'info', 'good');
  }

  render(r, game) {
    if (this.world) this.world.draw(r, {});
    const tintC = FILTER_TINT[FILTERS[this.filter]];
    if (tintC) r.grade(tintC, FILTERS[this.filter] === 'noir' ? 0.5 : 0.24, 'multiply');
    if (this.flash > 0) r.rect(0, 0, r.w, r.h, rgb(0xffffff), this.flash * 0.8);
    if (this.hideUi) return;

    // Framing marks, so the picture can be composed.
    for (let i = 1; i < 3; i++) {
      r.rect(Math.round((r.w / 3) * i), 0, 1, r.h, UI.text, 0.12);
      r.rect(0, Math.round((r.h / 3) * i), r.w, 1, UI.text, 0.12);
    }
    const w = 150;
    panel(r, 6, r.h - 76, w, 54, { fill: UI.panelAlt, alpha: 0.88, accent: UI.cyan });
    const rows = [
      [t('photo.zoom'), clamp01((this.zoom - 0.5) / 3.5)],
      [t('photo.angle'), clamp01(((this.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2))],
      [t('photo.height'), clamp01((this.height + 80) / 160)],
    ];
    let y = r.h - 70;
    for (let i = 0; i < rows.length; i++) {
      slider(r, 12, y, w - 12, rows[i][0], rows[i][1], i === this.row);
      y += 12;
    }
    r.text(t('photo.filter'), 12, y, { font: FONT_TINY, color: this.row === 3 ? UI.amber : UI.textDim });
    r.text(t(`photo.filter.${FILTERS[this.filter]}`), 12 + 70, y,
      { font: FONT_TINY, color: this.row === 3 ? UI.text : UI.textDim });
    hintBar(r, [['W/S', t('common.navigate')], ['A/D', t('common.adjust')],
      ['ENTER', t('photo.capture')], ['SHIFT', t('photo.hideUi')], ['ESC', t('common.back')]]);
    void game;
  }
}

export { FILTERS };
