// Settings: audio, video, gameplay, controls and language.
// Every control can be rebound; the ones a car cannot be driven without
// cannot be left unbound.

import { UI, mix, rgb } from '../palette.js';
import { LANGUAGES, setLanguage, t, language } from '../i18n.js';
import { clamp, clamp01 } from '../util.js';
import { FONT_TINY } from '../render.js';
import { ACTION_INFO, defaultBindings, keyLabel } from '../input.js';
import {
  chooser, hintBar, listRow, newPrompt, openPrompt, panel, renderPrompt,
  scrollbar, screenHeader, slider, tabs, toggle, updatePrompt,
} from '../ui/widgets.js';

const TABS = ['audio', 'video', 'gameplay', 'controls'];
const GROUPS = ['driving', 'interface'];

export class SettingsScene {
  constructor() {
    this.id = 'settings';
    this.tab = 0;
    this.row = 0;
    this.scroll = 0;
    this.capturing = null;
    this.prompt = newPrompt();
  }

  enter(game) { this.rowsFor(game); game.audio.music.play('menu', 0.3); }

  exit(game) { game.persistSettings(); }

  rowsFor(game) {
    const s = game.settings;
    switch (TABS[this.tab]) {
      case 'audio': return [
        { kind: 'slider', key: 'master', value: s.audio.master, label: t('settings.master') },
        { kind: 'slider', key: 'music', value: s.audio.music, label: t('settings.music') },
        { kind: 'slider', key: 'sfx', value: s.audio.sfx, label: t('settings.sfx') },
        { kind: 'slider', key: 'engine', value: s.audio.engine, label: t('settings.engine') },
        { kind: 'slider', key: 'ambience', value: s.audio.ambience, label: t('settings.ambience') },
        { kind: 'toggle', key: 'muteUnfocused', value: s.audio.muteUnfocused, label: t('settings.muteUnfocused') },
      ];
      case 'video': return [
        { kind: 'choice', key: 'scaling', value: s.video.scaling, label: t('settings.scaling'),
          options: ['integer', 'fit'], names: [t('settings.scaleInteger'), t('settings.scaleFit')] },
        { kind: 'toggle', key: 'scanlines', value: s.video.scanlines, label: t('settings.scanlines') },
        { kind: 'toggle', key: 'vignette', value: s.video.vignette, label: t('settings.vignette') },
        { kind: 'toggle', key: 'screenShake', value: s.video.screenShake, label: t('settings.screenShake') },
        { kind: 'toggle', key: 'speedLines', value: s.video.speedLines, label: t('settings.speedLines') },
        { kind: 'toggle', key: 'minimap', value: s.video.minimap, label: t('settings.minimap') },
        { kind: 'toggle', key: 'showFps', value: s.video.showFps, label: t('settings.showFps') },
        { kind: 'slider', key: 'particles', value: s.video.particles, label: t('settings.particles') },
      ];
      case 'gameplay': return [
        { kind: 'choice', key: 'language', value: language(), label: t('settings.language'),
          options: LANGUAGES.map((l) => l.id), names: LANGUAGES.map((l) => l.name) },
        { kind: 'choice', key: 'difficulty', value: s.gameplay.difficulty, label: t('settings.difficulty'),
          options: ['easy', 'medium', 'hard'],
          names: ['easy', 'medium', 'hard'].map((d) => t(`difficulty.${d}`)) },
        { kind: 'choice', key: 'transmission', value: s.gameplay.transmission, label: t('settings.transmission'),
          options: ['auto', 'manual'], names: [t('settings.auto'), t('settings.manual')] },
        { kind: 'toggle', key: 'drivingAssist', value: s.gameplay.drivingAssist, label: t('settings.drivingAssist') },
        { kind: 'toggle', key: 'showRacingLine', value: s.gameplay.showRacingLine, label: t('settings.showRacingLine') },
        { kind: 'choice', key: 'units', value: s.gameplay.units, label: t('settings.units'),
          options: ['metric', 'imperial'], names: [t('settings.metric'), t('settings.imperial')] },
        { kind: 'action', key: 'reset', label: t('settings.resetAll') },
      ];
      default: {
        const rows = [];
        for (const group of GROUPS) {
          rows.push({ kind: 'header', label: t(`settings.group.${group}`) });
          for (const info of ACTION_INFO.filter((a) => a.group === group)) {
            rows.push({ kind: 'bind', key: info.id, label: t(`action.${info.id}`), essential: info.essential });
          }
        }
        rows.push({ kind: 'action', key: 'resetBindings', label: t('settings.resetBindings') });
        return rows;
      }
    }
  }

  update(dt, game) {
    if (updatePrompt(this.prompt, game.input)) return;
    const input = game.input;

    if (this.capturing) {
      const captured = input.captured();
      if (captured) {
        if (captured !== 'cancelled') {
          input.setBinding(this.capturing.key, this.capturing.slot, captured);
          game.settings.bindings = input.bindings;
          game.persistSettings();
          game.audio.sfx.ui('select');
        }
        this.capturing = null;
      }
      return;
    }

    if (input.justPressed('tabNext')) { this.tab = (this.tab + 1) % TABS.length; this.row = 0; this.scroll = 0; }
    if (input.justPressed('tabPrev')) { this.tab = (this.tab + TABS.length - 1) % TABS.length; this.row = 0; this.scroll = 0; }
    if (input.justPressed('cancel')) {
      game.audio.sfx.ui('back');
      game.persistSettings();
      game.pop();
      return;
    }

    const rows = this.rowsFor(game);
    const pick = (d) => {
      let i = this.row;
      for (let n = 0; n < rows.length; n++) {
        i = (i + d + rows.length) % rows.length;
        if (rows[i].kind !== 'header') break;
      }
      return i;
    };
    if (input.repeat('uiDown')) { this.row = pick(1); game.audio.sfx.ui('move'); }
    if (input.repeat('uiUp')) { this.row = pick(-1); game.audio.sfx.ui('move'); }
    const visible = 10;
    if (this.row < this.scroll) this.scroll = this.row;
    if (this.row >= this.scroll + visible) this.scroll = this.row - visible + 1;

    const item = rows[this.row];
    if (!item) return;
    const dir = (input.isDown('uiRight') ? 1 : 0) - (input.isDown('uiLeft') ? 1 : 0);

    if (item.kind === 'slider' && dir) {
      const v = clamp01(item.value + dir * dt * 0.8);
      game.settings.audio[item.key] = v;
      if (TABS[this.tab] === 'video') game.settings.video[item.key] = v;
      game.applySettings();
    } else if (item.kind === 'toggle' && (input.justPressed('confirm') || input.repeat('uiLeft') || input.repeat('uiRight'))) {
      const bucket = TABS[this.tab];
      game.settings[bucket][item.key] = !game.settings[bucket][item.key];
      game.applySettings();
      game.audio.sfx.ui('select');
    } else if (item.kind === 'choice' && (input.repeat('uiLeft') || input.repeat('uiRight'))) {
      const step = input.repeat('uiRight') ? 1 : -1;
      const at = Math.max(0, item.options.indexOf(item.value));
      const next = item.options[(at + step + item.options.length) % item.options.length];
      if (item.key === 'language') {
        setLanguage(next);
        game.settings.language = next;
      } else {
        game.settings.gameplay[item.key] = next;
      }
      game.applySettings();
      game.audio.sfx.ui('select');
    } else if (item.kind === 'bind' && input.justPressed('confirm')) {
      this.capturing = { key: item.key, slot: 0 };
      input.beginCapture();
      game.audio.sfx.ui('open');
    } else if (item.kind === 'bind' && input.justPressed('shiftDown')) {
      if (!item.essential) {
        input.clearBinding(item.key, 0);
        game.settings.bindings = input.bindings;
        game.persistSettings();
      } else game.audio.sfx.ui('deny');
    } else if (item.kind === 'action' && input.justPressed('confirm')) {
      if (item.key === 'resetBindings') {
        openPrompt(this.prompt, t('settings.confirmReset'), t('common.yes'), t('common.no'), () => {
          game.input.setBindings(defaultBindings());
          game.settings.bindings = game.input.bindings;
          game.persistSettings();
        });
      } else {
        openPrompt(this.prompt, t('settings.confirmResetAll'), t('common.yes'), t('common.no'), () => {
          game.resetSettings();
        });
      }
    }
  }

  render(r, game) {
    r.clear(UI.ink);
    r.gradientV(0, 0, r.w, r.h, rgb(0x0a0e18), UI.ink, 1, 8);
    const top = screenHeader(r, t('settings.title'), t('game.subtitle'));
    tabs(r, 8, top, r.w - 16, TABS.map((x) => t(`settings.tab.${x}`)), this.tab);

    const rows = this.rowsFor(game);
    const bx = 24;
    const bw = r.w - 48;
    const by = top + 20;
    panel(r, bx - 6, by - 4, bw + 12, r.h - by - 24, { fill: UI.panel });
    let y = by;
    for (let i = this.scroll; i < Math.min(rows.length, this.scroll + 10); i++) {
      const item = rows[i];
      const on = i === this.row;
      if (item.kind === 'header') {
        r.text(item.label, bx, y + 2, { font: FONT_TINY, color: UI.amber });
        r.rect(bx, y + 10, bw, 1, UI.line);
        y += 13;
        continue;
      }
      listRow(r, bx - 2, y, bw + 4, 13, { selected: on });
      if (item.kind === 'slider') slider(r, bx + 2, y + 2, bw - 4, item.label, item.value, on);
      else if (item.kind === 'toggle') toggle(r, bx + 2, y + 2, bw - 4, item.label, item.value, on);
      else if (item.kind === 'choice') {
        const at = Math.max(0, item.options.indexOf(item.value));
        chooser(r, bx + 2, y + 2, bw - 4, item.label, item.names[at], on);
      } else if (item.kind === 'bind') {
        r.text(item.label, bx + 4, y + 3, { color: on ? UI.text : UI.textDim });
        const bound = game.input.bindings[item.key] ?? [];
        const text = this.capturing?.key === item.key ? t('settings.pressKey')
          : (bound.filter(Boolean).map(keyLabel).join(' / ') || t('settings.unbound'));
        r.text(text, bx + bw - 6, y + 3, {
          align: 'right',
          color: this.capturing?.key === item.key ? UI.amber : bound.filter(Boolean).length ? UI.text : UI.red,
        });
      } else {
        r.text(item.label, bx + bw / 2, y + 3, { align: 'center', color: on ? UI.amber : UI.textDim });
      }
      y += 15;
    }
    if (rows.length > 10) scrollbar(r, bx + bw + 2, by, r.h - by - 28, rows.length, 10, this.scroll);

    if (this.capturing) {
      panel(r, r.w / 2 - 80, r.h / 2 - 20, 160, 40, { fill: UI.panelAlt, border: UI.amber, accent: UI.amber });
      r.text(t('settings.pressKey'), r.w / 2, r.h / 2 - 10, { align: 'center', color: UI.text });
      r.text(t('settings.escCancels'), r.w / 2, r.h / 2 + 4, { align: 'center', font: FONT_TINY, color: UI.textDim });
    }

    hintBar(r, TABS[this.tab] === 'controls'
      ? [['Q/E', t('common.tabs')], ['ENTER', t('settings.rebind')], ['X', t('settings.clear')], ['ESC', t('common.back')]]
      : [['Q/E', t('common.tabs')], ['A/D', t('common.adjust')], ['ESC', t('common.back')]]);
    renderPrompt(r, this.prompt);
    void clamp; void mix;
  }
}
