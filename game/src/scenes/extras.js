// Extras: records, statistics, achievements, the gallery and the credits.

import { UI, mix, rgb } from '../palette.js';
import { say, t } from '../i18n.js';
import { clamp01, lapTime, money } from '../util.js';
import { FONT_TINY } from '../render.js';
import { ACHIEVEMENTS } from '../data/events.js';
import { TRACKS, trackById } from '../data/tracks.js';
import { requireVehicle, vehicleName } from '../data/vehicles.js';
import { medalCount } from '../career/profile.js';
import { medalSprite } from '../art/ui.js';
import {
  bar, chequerDivider, hintBar, labelValue, listRow, panel, scrollbar, screenHeader, tabs,
} from '../ui/widgets.js';

const TABS = ['records', 'stats', 'achievements', 'gallery', 'credits'];

export class ExtrasScene {
  constructor() {
    this.id = 'extras';
    this.tab = 0;
    this.row = 0;
    this.scroll = 0;
    this.age = 0;
  }

  enter(game) { game.audio.music.play('menu', 0.3); }

  update(dt, game) {
    this.age += dt;
    const input = game.input;
    if (input.justPressed('tabNext')) { this.tab = (this.tab + 1) % TABS.length; this.row = 0; this.scroll = 0; }
    if (input.justPressed('tabPrev')) { this.tab = (this.tab + TABS.length - 1) % TABS.length; this.row = 0; this.scroll = 0; }
    if (input.justPressed('cancel') || input.justPressed('extras')) { game.audio.sfx.ui('back'); game.pop(); return; }
    const n = this.rowCount(game);
    if (n > 0) {
      if (input.repeat('uiDown')) { this.row = (this.row + 1) % n; game.audio.sfx.ui('move'); }
      if (input.repeat('uiUp')) { this.row = (this.row - 1 + n) % n; game.audio.sfx.ui('move'); }
      if (this.row < this.scroll) this.scroll = this.row;
      if (this.row >= this.scroll + 9) this.scroll = this.row - 8;
    }
  }

  rowCount(game) {
    const p = game.profile;
    switch (TABS[this.tab]) {
      case 'records': return TRACKS.length;
      case 'achievements': return ACHIEVEMENTS.length;
      case 'gallery': return p?.photos?.length ?? 0;
      default: return 0;
    }
  }

  render(r, game) {
    const p = game.profile;
    r.clear(UI.ink);
    r.gradientV(0, 0, r.w, r.h, rgb(0x0a0e18), UI.ink, 1, 8);
    const top = screenHeader(r, t('extras.title'), p ? p.name : t('game.subtitle'));
    tabs(r, 8, top, r.w - 16, TABS.map((x) => t(`extras.tab.${x}`)), this.tab);
    const x = 14;
    const w = r.w - 28;
    const y = top + 20;
    const h = r.h - y - 24;
    panel(r, x - 4, y - 4, w + 8, h + 8, { fill: UI.panel });

    switch (TABS[this.tab]) {
      case 'records': this.renderRecords(r, p, x, y, w, h); break;
      case 'stats': this.renderStats(r, p, x, y, w, h); break;
      case 'achievements': this.renderAchievements(r, p, x, y, w, h); break;
      case 'gallery': this.renderGallery(r, game, x, y, w, h); break;
      default: this.renderCredits(r, x, y, w, h); break;
    }
    hintBar(r, [['Q/E', t('common.tabs')], ['W/S', t('common.navigate')], ['ESC', t('common.back')]]);
    void mix;
  }

  renderRecords(r, p, x, y, w) {
    let ly = y;
    for (let i = this.scroll; i < Math.min(TRACKS.length, this.scroll + 9); i++) {
      const track = TRACKS[i];
      const rec = p?.trackRecords?.[track.id];
      listRow(r, x, ly, w, 15, { selected: i === this.row });
      r.text(say(track.name), x + 6, ly + 3, { color: i === this.row ? UI.text : UI.textDim });
      if (rec) {
        r.text(lapTime(rec.bestLap), x + w - 110, ly + 3, { color: UI.gold });
        r.text(vehicleName(requireVehicle(rec.vehicleId)), x + w - 6, ly + 4,
          { align: 'right', font: FONT_TINY, color: UI.textFaint });
      } else {
        r.text(t('extras.noRecord'), x + w - 6, ly + 4, { align: 'right', font: FONT_TINY, color: UI.textFaint });
      }
      ly += 17;
    }
    if (TRACKS.length > 9) scrollbar(r, x + w + 1, y, 150, TRACKS.length, 9, this.scroll);
    void trackById;
  }

  renderStats(r, p, x, y, w) {
    if (!p) return;
    const s = p.stats;
    const col = Math.floor(w / 2) - 8;
    const left = [
      [t('stats.racesEntered'), String(s.racesEntered)],
      [t('stats.racesWon'), String(s.racesWon)],
      [t('stats.podiums'), String(s.podiums)],
      [t('stats.dnfs'), String(s.dnfs)],
      [t('stats.fastestLaps'), String(s.fastestLaps)],
      [t('stats.cleanRaces'), String(s.cleanRaces)],
      [t('stats.distance'), `${(s.distanceRaced / 1000).toFixed(1)} km`],
      [t('stats.topSpeed'), `${Math.round(s.topSpeed)} km/h`],
    ];
    const right = [
      [t('stats.driftDistance'), `${(s.driftDistance / 1000).toFixed(2)} km`],
      [t('stats.contacts'), String(s.contacts)],
      [t('stats.fuelUsed'), `${s.fuelUsed.toFixed(0)} L`],
      [t('stats.tyresFitted'), String(s.tyresFitted)],
      [t('stats.moneyEarned'), money(s.moneyEarned)],
      [t('stats.moneySpent'), money(s.moneySpent)],
      [t('stats.repairsPaid'), money(s.repairsPaid)],
      [t('stats.medals'), String(medalCount(p))],
    ];
    let ly = y + 2;
    for (let i = 0; i < left.length; i++) {
      labelValue(r, x + 4, ly, col, left[i][0], left[i][1], UI.text, FONT_TINY);
      labelValue(r, x + col + 12, ly, col, right[i][0], right[i][1], UI.text, FONT_TINY);
      ly += 11;
    }
    chequerDivider(r, x + 4, ly + 2, w - 8, 0.4);
    ly += 10;
    r.text(t('stats.medalBreakdown'), x + 4, ly, { font: FONT_TINY, color: UI.amber });
    let mx = x + 110;
    for (const tier of ['bronze', 'silver', 'gold', 'platinum']) {
      r.sprite(medalSprite(tier, 12), mx, ly - 2);
      r.text(String(s.medals?.[tier] ?? 0), mx + 15, ly, { font: FONT_TINY, color: UI.text });
      mx += 40;
    }
  }

  renderAchievements(r, p, x, y, w) {
    let ly = y;
    for (let i = this.scroll; i < Math.min(ACHIEVEMENTS.length, this.scroll + 9); i++) {
      const a = ACHIEVEMENTS[i];
      const st = p?.achievements?.[a.id] ?? { unlocked: false, progress: 0 };
      listRow(r, x, ly, w, 15, { selected: i === this.row });
      r.text(say(a.name), x + 6, ly + 2, { font: FONT_TINY, color: st.unlocked ? UI.gold : UI.textDim });
      r.text(say(a.blurb), x + 6, ly + 9, { font: FONT_TINY, color: UI.textFaint });
      bar(r, x + w - 110, ly + 5, 64, 5, clamp01(st.progress), st.unlocked ? UI.gold : UI.amber);
      r.text(st.unlocked ? t('extras.unlocked') : `${Math.round(clamp01(st.progress) * 100)}%`,
        x + w - 6, ly + 5, { align: 'right', font: FONT_TINY, color: st.unlocked ? UI.gold : UI.textDim });
      ly += 17;
    }
    if (ACHIEVEMENTS.length > 9) scrollbar(r, x + w + 1, y, 150, ACHIEVEMENTS.length, 9, this.scroll);
  }

  renderGallery(r, game, x, y, w, h) {
    const p = game.profile;
    const photos = p?.photos ?? [];
    if (!photos.length) {
      r.text(t('extras.noPhotos'), x + w / 2, y + h / 2 - 4, { align: 'center', color: UI.textFaint });
      return;
    }
    // Thumbnails, drawn from what the photo recorded rather than stored pixels.
    const cols = 5;
    const tw = Math.floor((w - (cols - 1) * 4) / cols);
    const th = Math.round(tw * 0.56);
    for (let i = 0; i < Math.min(photos.length, cols * 3); i++) {
      const ph = photos[i];
      const px = x + (i % cols) * (tw + 4);
      const py = y + Math.floor(i / cols) * (th + 6);
      const night = ph.hour >= 20 || ph.hour < 6;
      r.rect(px, py, tw, th, night ? rgb(0x0e1424) : rgb(0x2b3344));
      r.rect(px, py + Math.round(th * 0.55), tw, th - Math.round(th * 0.55), night ? rgb(0x161b26) : rgb(0x3a4152));
      r.rect(px + Math.round(tw * 0.3), py + Math.round(th * 0.6), Math.round(tw * 0.4), Math.round(th * 0.2),
        i === this.row ? UI.amber : UI.textDim);
      r.frame(px, py, tw, th, i === this.row ? UI.amber : UI.line);
      r.text(t('save.day', { day: ph.day }), px + 2, py + th - 8, { font: FONT_TINY, color: UI.textFaint });
    }
    const sel = photos[this.row];
    if (sel) {
      r.text(`${t(`weather.${sel.weather}`)} · ${String(Math.floor(sel.hour)).padStart(2, '0')}:00 · ${t(`photo.filter.${sel.filter}`)}`,
        x + 4, y + h - 10, { font: FONT_TINY, color: UI.textDim });
    }
  }

  renderCredits(r, x, y, w, h) {
    const lines = [
      ['', t('credits.made')],
      ['', ''],
      [t('credits.art'), t('credits.artBody')],
      [t('credits.audio'), t('credits.audioBody')],
      [t('credits.city'), t('credits.cityBody')],
      [t('credits.physics'), t('credits.physicsBody')],
      ['', ''],
      ['', t('credits.original')],
      ['', t('credits.thanks')],
    ];
    let ly = y + 6;
    for (const [head, body] of lines) {
      if (head) {
        r.text(head, x + 8, ly, { color: UI.amber });
        r.paragraph(body, x + 86, ly, w - 94, { font: FONT_TINY, color: UI.textDim, lineGap: 8 });
        ly += Math.max(12, r.wrap(body, w - 94, { font: FONT_TINY }).length * 8 + 4);
      } else if (body) {
        r.paragraph(body, x + 8, ly, w - 16, { color: UI.text, lineGap: 10 });
        ly += r.wrap(body, w - 16).length * 10 + 4;
      } else ly += 6;
    }
    void h;
  }
}
