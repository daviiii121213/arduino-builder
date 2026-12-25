// The opening.
//
// Illustrated beats with dialogue typed out a character at a time. The
// pictures are generated the same way as everything else; nothing here is a
// wall of text on a panel.

import { UI, mix, rgb } from '../palette.js';
import { say, t } from '../i18n.js';
import { clamp01, damp } from '../util.js';
import { FONT_TINY } from '../render.js';
import { storyArt, storyGrade, ART_H, ART_W } from '../art/story.js';
import { CHAPTERS } from '../data/story.js';
import { chequerDivider, panel } from '../ui/widgets.js';
import { HubScene } from './hub.js';

const CHARS_PER_SECOND = 40;

export class StoryScene {
  constructor() {
    this.id = 'story';
    this.chapter = CHAPTERS[0];
    this.sceneIndex = 0;
    this.lineIndex = 0;
    this.typed = 0;
    this.hold = 0;
    this.skipHeld = 0;
    this.push = 0;
    this.fade = 1;
    this.then = 'hub';
    this.done = false;
    this.age = 0;
  }

  enter(game, payload) {
    this.chapter = CHAPTERS.find((c) => c.id === payload?.chapter) ?? CHAPTERS[0];
    this.then = payload?.then ?? 'hub';
    this.sceneIndex = 0;
    this.lineIndex = 0;
    this.typed = 0;
    this.fade = 1;
    this.done = false;
    this.applyScene(game);
  }

  get scene() { return this.chapter.scenes[this.sceneIndex]; }

  applyScene(game) {
    const s = this.scene;
    if (!s) return;
    game.audio.music.play(s.music ?? 'story', 0.35);
    game.audio.ambience.setBed(s.ambience ?? 'city');
    this.push = 0;
    this.fade = 1;
  }

  update(dt, game) {
    this.age += dt;
    const input = game.input;
    const s = this.scene;
    if (!s || this.done) return;
    this.fade = damp(this.fade, 0, 3.4, dt);
    this.push += dt;

    if (input.isDown('cancel')) {
      this.skipHeld += dt;
      if (this.skipHeld > 1.1) { this.done = true; this.complete(game); return; }
    } else this.skipHeld = Math.max(0, this.skipHeld - dt * 2);

    const line = s.lines[this.lineIndex];
    if (!line) { this.nextScene(game); return; }
    const text = say(line.text);
    if (this.typed < text.length) {
      this.typed = Math.min(text.length, this.typed + dt * CHARS_PER_SECOND);
      if (input.justPressed('confirm')) this.typed = text.length;
      return;
    }
    this.hold += dt;
    if (input.justPressed('confirm') || this.hold >= (line.hold ?? 3.4)) {
      this.hold = 0;
      this.typed = 0;
      this.lineIndex++;
      game.audio.sfx.ui('move');
      if (this.lineIndex >= s.lines.length) this.nextScene(game);
    }
  }

  nextScene(game) {
    this.sceneIndex++;
    this.lineIndex = 0;
    this.typed = 0;
    this.hold = 0;
    if (this.sceneIndex >= this.chapter.scenes.length) { this.done = true; this.complete(game); return; }
    this.applyScene(game);
  }

  complete(game) {
    const p = game.profile;
    if (p) {
      for (const s of this.chapter.scenes) if (!p.seenStory.includes(s.id)) p.seenStory.push(s.id);
      game.save(game.slot);
    }
    if (this.then === 'hub') game.transition(() => game.replace(new HubScene()));
    else game.transition(() => game.pop());
  }

  render(r, game) {
    r.clear(rgb(0x05070c));
    const s = this.scene;
    if (!s) return;
    const art = storyArt(s.art);
    const zoom = 2 + Math.min(0.12, this.push * 0.012);
    const dw = ART_W * zoom;
    const dh = ART_H * zoom;
    const dx = Math.round((r.w - dw) / 2 - Math.sin(this.push * 0.18) * 3);
    const dy = Math.round((r.h - dh) / 2 - 10);
    r.spriteRegion(art.canvas, 0, 0, ART_W, ART_H, dx, dy, dw, dh);
    if (art.emissive) {
      r.ctx.globalCompositeOperation = 'lighter';
      r.spriteRegion(art.emissive, 0, 0, ART_W, ART_H, dx, dy, dw, dh, 0.9);
      r.ctx.globalCompositeOperation = 'source-over';
    }
    const grade = storyGrade(s.hour ?? 12);
    r.grade(grade.tint, grade.amount, 'multiply');
    r.vignette(0.5);
    if (art.foreground) r.spriteRegion(art.foreground, 0, 0, ART_W, ART_H, dx, dy, dw, dh);

    r.rect(0, 0, r.w, 18, rgb(0x05070c));
    r.rect(0, r.h - 74, r.w, 74, rgb(0x05070c), 0.92);
    chequerDivider(r, 0, 18, r.w, 0.5);
    if (s.caption) r.text(say(s.caption).toUpperCase(), 8, 6, { font: FONT_TINY, color: UI.amberDim, spacing: 1 });
    r.text(`${t('story.chapter', { n: CHAPTERS.indexOf(this.chapter) + 1 })} · ${say(this.chapter.title)}`,
      r.w - 8, 6, { align: 'right', font: FONT_TINY, color: UI.textFaint, spacing: 1 });

    const line = s.lines[this.lineIndex];
    if (line) {
      const boxX = 14;
      const boxW = r.w - 28;
      const boxY = r.h - 66;
      panel(r, boxX, boxY, boxW, 52, { fill: mix(UI.panelAlt, rgb(0x05070c), 0.3), border: UI.line, accent: UI.amber });
      let ty = boxY + 8;
      if (line.speaker) {
        r.text(say(line.speaker).toUpperCase(), boxX + 10, ty, { color: UI.amber, spacing: 1 });
        ty += 11;
      }
      const text = say(line.text);
      for (const l of r.wrap(text.slice(0, Math.floor(this.typed)), boxW - 24).slice(0, 4)) {
        r.text(l, boxX + 10, ty, { color: UI.text });
        ty += 9;
      }
      if (this.typed >= text.length && (this.age * 2) % 2 < 1.3) {
        r.text('>', boxX + boxW - 12, boxY + 40, { color: UI.amber });
      }
    }

    if (this.skipHeld > 0.05) {
      const k = clamp01(this.skipHeld / 1.1);
      const cx = r.w - 22;
      const cy = r.h - 84;
      r.circleOutline(cx, cy, 8, UI.line);
      for (let i = 0; i < Math.round(k * 16); i++) {
        const a = -Math.PI / 2 + (i / 16) * Math.PI * 2;
        r.rect(Math.round(cx + Math.cos(a) * 8), Math.round(cy + Math.sin(a) * 8), 1, 1, UI.amber);
      }
      r.text(t('story.skip'), cx - 14, cy - 3, { align: 'right', font: FONT_TINY, color: UI.textDim });
    } else {
      r.text(t('story.continue'), r.w - 10, r.h - 88, { align: 'right', font: FONT_TINY, color: UI.textFaint });
    }
    if (this.fade > 0.01) r.rect(0, 0, r.w, r.h, rgb(0x05070c), this.fade);
    void game;
  }
}
