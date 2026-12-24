import { drawText } from './font';
import { clamp } from './math';
import { ellipsize, fitScale, uiFor, type Ui } from './layout';
import { rng } from './pixel';
import { awardForPlace, getAward, getDriver, type Award } from './drivers';
import { padHints, t } from './i18n';
import { drawTable } from './standings';
import type { Standing } from './championship';
import type { CarSpec } from './cars';

/**
 * The podium scene played after a top-three finish: the car rolls in, the
 * driver climbs out and raises the trophy or the medal, confetti falls.
 */

interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  spin: number;
}

const PALETTE = ['#c8332b', '#f2c14e', '#59d8f0', '#5fd06a', '#f2f0e8', '#e2701c'];

/** Beat times, in seconds from the start of the scene. */
const DRIVE_IN = 0.9;
const CLIMB_OUT = 1.5;
const RAISE = 2.1;
export const VICTORY_LENGTH = 6.5;

const INK = '#0d1014';
const BONE = '#f2f0e8';

export class Celebration {
  private time = 0;
  private confetti: Confetti[] = [];
  private rand = rng(1312);
  readonly award: Award;

  constructor(
    readonly spec: CarSpec,
    readonly place: number,
    /**
     * Set for the end of a championship: its own heading, the champion's name
     * and the final table drawn alongside the podium.
     */
    private readonly season?: {
      title: string;
      subtitle: string;
      rows: Standing[];
      specs: CarSpec[];
      /** Off for a knockout, which has places rather than points. */
      showPoints?: boolean;
    },
  ) {
    this.award = awardForPlace(place) ?? 'bronze';
  }

  /** True once the scene has run its course (or the player skipped it). */
  done = false;

  skip(): void {
    this.done = true;
  }

  get title(): string {
    if (this.season) return this.season.title;
    return this.place === 1 ? t('champion') : this.place === 2 ? t('secondPlace') : t('thirdPlace');
  }

  get awardName(): string {
    return this.place === 1 ? t('trophy') : this.place === 2 ? t('silverMedal') : t('bronzeMedal');
  }

  update(dt: number, w: number, h: number): void {
    this.time += dt;
    if (this.time > VICTORY_LENGTH) this.done = true;

    if (this.time > RAISE && this.confetti.length < 90 && this.rand() < dt * 60) {
      for (let i = 0; i < 2; i++) {
        this.confetti.push({
          x: this.rand() * w,
          y: -4,
          vx: (this.rand() - 0.5) * 26,
          vy: 26 + this.rand() * 44,
          color: PALETTE[Math.floor(this.rand() * PALETTE.length)],
          size: this.rand() < 0.5 ? 2 : 3,
          spin: this.rand() * 6,
        });
      }
    }
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.x += c.vx * dt + Math.sin((this.time + c.spin) * 3) * 12 * dt;
      c.y += c.vy * dt;
      if (c.y > h + 6) this.confetti.splice(i, 1);
    }
  }

  /** True once a controller has been used: the skip hint names its buttons. */
  padHints = false;

  draw(g: CanvasRenderingContext2D, w: number, h: number, ui: Ui = uiFor(w, h)): void {
    const rect = (x: number, y: number, rw: number, rh: number, color: string): void => {
      g.fillStyle = color;
      g.fillRect(Math.round(x), Math.round(y), Math.round(rw), Math.round(rh));
    };

    // The scene animates in from off-stage, so it draws inside a clip: nothing
    // can spill past the edges of the buffer whatever size it is.
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();

    // Night-sky backdrop with a few stars, so the podium reads as a stage.
    rect(0, 0, w, h, '#131a2a');
    const stars = rng(77);
    for (let i = 0; i < 70; i++) {
      const sx = Math.floor(stars() * w);
      const sy = Math.floor(stars() * h * 0.6);
      rect(sx, sy, 1, 1, stars() < 0.3 ? '#8fa4d0' : '#3d4b6b');
    }

    // The banner at the top sets the floor for everything on the stage.
    const banner = this.titleBox(w, ui);
    // The stage sits low enough that a tall screen does not end in a slab of
    // empty ground, and high enough to leave room for the podium above it.
    const groundY = Math.round(clamp(h * (h > w ? 0.8 : 0.72), banner.bottom + 44, h - 24));

    // Grandstand behind the podium: a dark bank of heads behind a rail, with
    // the odd camera flash going off in it.
    const standH = Math.round(clamp(h * 0.13, 14, 70));
    const standTop = groundY - standH;
    const headH = Math.max(2, Math.floor((standH - 6) / 4));
    rect(0, standTop, w, standH, '#161d2c');
    const crowd = rng(4242);
    for (let row = 0; row < 4; row++) {
      const hy = standTop + 3 + row * headH;
      if (hy + headH > groundY - 4) break;
      for (let hx = 2 + (row % 2) * 3; hx < w; hx += 6) {
        if (crowd() < 0.15) continue;
        rect(hx, hy, 3, 3, crowd() < 0.5 ? '#28334c' : '#1f2739');
        rect(hx, hy + 3, 3, Math.max(1, headH - 3), '#141a28');
        if (crowd() < 0.02 && Math.floor(this.time * 7 + hx) % 5 === 0) {
          rect(hx, hy - 2, 2, 2, '#fff3c4');
        }
      }
    }
    rect(0, standTop, w, 2, '#3b4a6b');
    rect(0, groundY - 4, w, 4, '#101623');

    rect(0, groundY, w, h - groundY, '#232936');
    rect(0, groundY, w, 2, '#39445a');
    // Chequered apron along the front of the stage.
    const apron = Math.max(4, Math.min(8, h - groundY - 2));
    for (let i = 0; i * 8 < w; i++) {
      rect(i * 8, h - apron, Math.min(8, w - i * 8), apron, i % 2 === 0 ? BONE : INK);
    }

    const cx = Math.round(w / 2);
    const podiumW = Math.round(clamp(w * 0.26, 48, 150));
    const tallest = groundY - banner.bottom - 10;
    const podiumH = Math.round(
      clamp(
        tallest * (this.place === 1 ? 0.3 : this.place === 2 ? 0.22 : 0.17),
        14,
        Math.max(50, h * 0.12),
      ),
    );
    const podiumX = cx - podiumW / 2;
    const podiumY = groundY - podiumH;
    rect(podiumX - 2, podiumY - 2, podiumW + 4, podiumH + 4, INK);
    rect(podiumX, podiumY, podiumW, podiumH, '#3a4560');
    rect(podiumX, podiumY, podiumW, 3, '#5c6c92');
    rect(podiumX, podiumY + podiumH - 3, podiumW, 3, '#222a3c');
    const placeScale = Math.max(1, Math.min(3, Math.floor((podiumH - 8) / 7)));
    drawText(g, String(this.place), cx, podiumY + Math.round((podiumH - placeScale * 7) / 2), {
      scale: placeScale,
      color: BONE,
      shadow: INK,
      align: 'center',
    });

    // The car rolls in from the left and parks beside the podium.
    const carSprite = this.spec.sprite;
    const carScale = Math.max(1, Math.min(4, Math.floor(podiumW / 26)));
    const carTargetX = Math.min(
      cx + podiumW / 2 + Math.round(carSprite.height * carScale * 0.8),
      w - Math.round(carSprite.height * carScale * 0.5) - 4,
    );
    const carX = this.time < DRIVE_IN ? -40 + (carTargetX + 40) * (this.time / DRIVE_IN) : carTargetX;
    const carY = groundY - carSprite.height * carScale * 0.5;
    g.imageSmoothingEnabled = false;
    g.save();
    g.translate(Math.round(carX), Math.round(carY));
    // Parked broadside so the artwork reads at this size.
    g.rotate(-Math.PI / 2);
    g.drawImage(
      carSprite,
      -Math.round((carSprite.width * carScale) / 2),
      -Math.round((carSprite.height * carScale) / 2),
      carSprite.width * carScale,
      carSprite.height * carScale,
    );
    g.restore();

    if (this.time < CLIMB_OUT) {
      if (this.time > 0.35) this.drawTitle(g, w, ui);
      g.restore();
      return;
    }

    const driver = getDriver(this.spec.id);
    const raising = this.time >= RAISE;
    const sprite = raising ? driver.cheer : driver.idle;
    // The driver and the silverware have to fit between the podium and the
    // banner, so they are sized from that gap rather than a fixed number.
    const headroom = podiumY - banner.bottom - 6;
    // Capped against the width too, so the driver never outgrows the podium.
    const scale = Math.max(
      1,
      Math.min(6, Math.floor(headroom / (sprite.height * 1.5)), Math.floor(podiumW / sprite.width)),
    );
    const dw = sprite.width * scale;
    const dh = sprite.height * scale;
    // Climbing out: the driver rises from behind the car onto the podium.
    const climb = Math.min(1, (this.time - CLIMB_OUT) / (RAISE - CLIMB_OUT));
    const hop = raising ? Math.round(Math.sin(this.time * 6) * 2) : 0;
    const dx = Math.round(cx - dw / 2);
    const dy = Math.round(podiumY - dh + (1 - climb) * 18) + hop;
    rect(dx + 4, podiumY - 2, dw - 8, 2, '#1a2030');
    g.drawImage(sprite, dx, dy, dw, dh);

    if (raising) {
      const award = getAward(this.award);
      const awardScale = Math.max(1, Math.min(4, scale - 1));
      const aw = award.width * awardScale;
      const ah = award.height * awardScale;
      const lift = Math.round(Math.sin(this.time * 4) * 3);
      const ax = Math.round(cx - aw / 2);
      const ay = Math.round(dy - ah + scale * 2 + lift);
      if (this.award === 'trophy') {
        // Cup lifted overhead, its base resting in both hands.
        g.drawImage(award, ax, ay, aw, ah);
      } else {
        // A medal is held up by its ribbon, so it hangs disc-up from the hands.
        g.save();
        g.translate(cx, ay + ah);
        g.scale(1, -1);
        g.drawImage(award, Math.round(-aw / 2), 0, aw, ah);
        g.restore();
      }

      // Sparkles around the silverware.
      const spark = rng(Math.floor(this.time * 8) + 5);
      for (let i = 0; i < 6; i++) {
        const sx = cx - aw / 2 - 6 + spark() * (aw + 12);
        const sy = dy - ah + spark() * (ah + 10);
        rect(sx, sy, 2, 2, spark() < 0.5 ? '#fff3c4' : '#ffd75e');
      }
    }

    for (const c of this.confetti) rect(c.x, c.y, c.size, c.size, c.color);
    this.drawTitle(g, w, ui);

    // Final table beside the podium, so the season reads at a glance. It only
    // appears where there is width to spare; the banner always carries the
    // result on its own.
    if (this.season && this.season.rows.length > 0 && w >= 360) {
      const tableW = Math.round(clamp(w * 0.28, 110, 180));
      const tableY = banner.bottom + 6;
      const room = podiumY - tableY - 6;
      const rowHeight = Math.max(8, Math.min(12, Math.floor((room - 16) / this.season.rows.length)));
      if (room > 30) {
        drawTable(g, ui.pad, tableY, tableW, this.season.rows, {
          showRacePoints: false,
          showPoints: this.season.showPoints ?? true,
          rowHeight,
          specs: this.season.specs,
        });
      }
    }

    g.restore();
  }

  /** Where the banner sits and how far down the stage it reaches. */
  private titleBox(w: number, ui: Ui): { scale: number; sub: number; bottom: number } {
    const room = w - ui.pad * 2;
    const scale = fitScale(this.title, room, ui.bodyScale + (this.season ? 1 : 2));
    const sub = fitScale(
      this.season ? this.season.subtitle : `${this.spec.name}   ${this.awardName}`,
      room,
      ui.bodyScale,
    );
    const top = ui.ruleH + Math.round(ui.pad * 0.6);
    return { scale, sub, bottom: top + scale * 7 + 4 + sub * 7 + 4 + ui.bodyScale * 7 };
  }

  private drawTitle(g: CanvasRenderingContext2D, w: number, ui: Ui): void {
    const cx = Math.round(w / 2);
    const room = w - ui.pad * 2;
    const box = this.titleBox(w, ui);
    const top = ui.ruleH + Math.round(ui.pad * 0.6);
    drawText(g, ellipsize(this.title, room, box.scale), cx, top, {
      scale: box.scale,
      color: '#f2c14e',
      shadow: INK,
      align: 'center',
    });
    const subtitle = this.season ? this.season.subtitle : `${this.spec.name}   ${this.awardName}`;
    drawText(g, ellipsize(subtitle, room, box.sub), cx, top + box.scale * 7 + 4, {
      scale: box.sub,
      color: BONE,
      shadow: INK,
      align: 'center',
    });
    if (this.time > 1.6 && Math.floor(this.time * 2) % 2 === 0) {
      drawText(g, padHints(t('skipHint'), this.padHints), cx, top + box.scale * 7 + 4 + box.sub * 7 + 4, {
        scale: ui.bodyScale,
        color: '#98a0ad',
        shadow: INK,
        align: 'center',
      });
    }
  }
}
