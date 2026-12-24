import { makeCanvas, ctx2d, rng } from './pixel';
import type { Vec } from './math';

export type WeatherId = 'sunny' | 'rain' | 'night' | 'storm';

export interface WeatherDef {
  id: WeatherId;
  name: string;
  namePt: string;
  blurb: string;
  blurbPt: string;
  /** Multiplies the surface grip: rain makes everything slide. */
  gripMul: number;
  /** Multiplies top speed. */
  speedMul: number;
  /** 1 = full daylight; lower darkens the world and shortens sight lines. */
  visibility: number;
  /** Swatch shown on the weather picker. */
  tint: string;
}

/** Everything the game can run, including the condition kept for the final. */
export const ALL_WEATHERS: WeatherDef[] = [
  {
    id: 'sunny',
    name: 'SUNNY',
    namePt: 'SOL',
    blurb: 'Dry line, full grip, clear sight. Racing as intended.',
    blurbPt: 'Pista seca, aderência total, tudo à vista. Corrida como deve ser.',
    gripMul: 1,
    speedMul: 1,
    visibility: 1,
    tint: '#f2c14e',
  },
  {
    id: 'rain',
    name: 'RAIN',
    namePt: 'CHUVA',
    blurb: 'Standing water. The car steps out early and the braking zones grow.',
    blurbPt: 'Água na pista. O carro escapa cedo e a frenagem fica bem mais longa.',
    gripMul: 0.7,
    speedMul: 0.94,
    visibility: 0.86,
    tint: '#5b8fc9',
  },
  {
    id: 'night',
    name: 'NIGHT',
    namePt: 'NOITE',
    blurb: 'Headlights only. You corner on what the beam shows you.',
    blurbPt: 'Só os faróis. Você faz a curva com o que o facho mostrar.',
    gripMul: 0.94,
    speedMul: 1,
    visibility: 0.32,
    tint: '#3b3f78',
  },
  {
    // Night and rain at once: the tournament final only, never on the picker.
    id: 'storm',
    name: 'NIGHT STORM',
    namePt: 'TEMPESTADE',
    blurb: 'Rain in the dark. Headlights, standing water and no margin at all.',
    blurbPt: 'Chuva no escuro. Faróis, água na pista e nenhuma margem.',
    gripMul: 0.66,
    speedMul: 0.93,
    visibility: 0.28,
    tint: '#2a3350',
  },
];

/** The three conditions the player can choose from. */
export const WEATHERS: WeatherDef[] = ALL_WEATHERS.slice(0, 3);

export const DEFAULT_WEATHER = ALL_WEATHERS[0];

export function weatherById(id: WeatherId): WeatherDef {
  return ALL_WEATHERS.find((w) => w.id === id) ?? DEFAULT_WEATHER;
}

interface Drop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

export interface LightSource {
  pos: Vec;
  heading: number;
  /** Player headlights reach further than the AI's. */
  strength: number;
}

/**
 * Draws the weather over the finished frame: rain streaks and a cold veil, or
 * night darkness punched through by each car's headlights.
 */
export class WeatherFx {
  private drops: Drop[] = [];
  private splashes: Array<{ x: number; y: number; life: number }> = [];
  private rand = rng(90210);
  private mask: HTMLCanvasElement | null = null;
  private maskCtx: CanvasRenderingContext2D | null = null;
  /**
   * Headlight gradients are the same shape every frame — only the car moves —
   * so they are built once per beam strength and translated into place. A
   * gradient belongs to the context that made it, hence two caches.
   */
  private maskBeams = new Map<number, { glow: CanvasGradient; beam: CanvasGradient }>();
  private washBeams = new Map<number, CanvasGradient>();
  private w = 0;
  private h = 0;
  private flicker = 0;

  private resize(w: number, h: number): void {
    if (this.w === w && this.h === h) return;
    this.w = w;
    this.h = h;
    this.mask = makeCanvas(w, h);
    this.maskCtx = ctx2d(this.mask);
    // The gradients belong to the old context; the new one needs its own.
    this.maskBeams.clear();
    this.washBeams.clear();
    this.drops = [];
    const count = Math.round((w * h) / 620);
    for (let i = 0; i < count; i++) {
      this.drops.push({
        x: this.rand() * w,
        y: this.rand() * h,
        len: 4 + Math.floor(this.rand() * 4),
        speed: 420 + this.rand() * 260,
      });
    }
  }

  update(dt: number, weather: WeatherDef, w: number, h: number): void {
    this.resize(w, h);
    this.flicker += dt;
    if (weather.id !== 'rain' && weather.id !== 'storm') return;
    // Rain falls at a slant; drops that leave the view come back at the top.
    for (const d of this.drops) {
      d.y += d.speed * dt;
      d.x -= d.speed * 0.32 * dt;
      if (d.y > h) {
        d.y = -d.len;
        d.x = this.rand() * (w + 200);
      }
      if (d.x < -8) d.x += w + 8;
    }
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      this.splashes[i].life -= dt;
      if (this.splashes[i].life <= 0) this.splashes.splice(i, 1);
    }
    if (this.splashes.length < 40) {
      for (let i = 0; i < 3; i++) {
        this.splashes.push({ x: this.rand() * w, y: this.rand() * h, life: 0.12 + this.rand() * 0.1 });
      }
    }
  }

  /** Rain and night both paint on top of the world, after the cars. */
  draw(g: CanvasRenderingContext2D, weather: WeatherDef, lights: LightSource[]): void {
    if (weather.id === 'rain') this.drawRain(g);
    else if (weather.id === 'night') this.drawNight(g, lights);
    else if (weather.id === 'storm') {
      // Both at once: the beams first, then the rain falling through them.
      this.drawNight(g, lights);
      this.drawRain(g);
    }
  }

  private drawRain(g: CanvasRenderingContext2D): void {
    // Cold veil first, so the whole scene reads as wet and overcast.
    g.fillStyle = 'rgba(24,42,72,0.34)';
    g.fillRect(0, 0, this.w, this.h);

    g.fillStyle = 'rgba(196,220,246,0.6)';
    for (const d of this.drops) {
      const x = Math.round(d.x);
      const y = Math.round(d.y);
      // One-pixel-wide slanted streak: pure pixel art, no line antialiasing.
      // The slant steps left exactly once, at the fourth pixel, so the streak
      // is two rects rather than up to seven — the same pixels, a third of the
      // calls, and there are hundreds of drops on screen.
      const first = Math.min(d.len, 4);
      g.fillRect(x, y, 1, first);
      if (d.len > 4) g.fillRect(x - 1, y + 4, 1, d.len - 4);
    }

    g.fillStyle = 'rgba(206,228,248,0.5)';
    for (const s of this.splashes) {
      const x = Math.round(s.x);
      const y = Math.round(s.y);
      g.fillRect(x - 1, y, 1, 1);
      g.fillRect(x + 1, y, 1, 1);
      g.fillRect(x, y - 1, 1, 1);
    }
  }

  /** Glow and beam for one strength, built at the origin and moved into place. */
  private maskBeamsFor(mg: CanvasRenderingContext2D, strength: number) {
    let entry = this.maskBeams.get(strength);
    if (!entry) {
      const glow = mg.createRadialGradient(0, 0, 0, 0, 0, 42 * strength);
      glow.addColorStop(0, 'rgba(0,0,0,0.95)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      const beam = mg.createRadialGradient(0, 0, 10, 0, 0, 150 * strength);
      beam.addColorStop(0, 'rgba(0,0,0,0.95)');
      beam.addColorStop(0.55, 'rgba(0,0,0,0.72)');
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      entry = { glow, beam };
      this.maskBeams.set(strength, entry);
    }
    return entry;
  }

  /** The warm wash for one strength, on the screen's own context. */
  private washFor(g: CanvasRenderingContext2D, strength: number): CanvasGradient {
    let beam = this.washBeams.get(strength);
    if (!beam) {
      beam = g.createRadialGradient(0, 0, 6, 0, 0, 140 * strength);
      beam.addColorStop(0, 'rgba(255,236,170,0.30)');
      beam.addColorStop(1, 'rgba(255,214,120,0)');
      this.washBeams.set(strength, beam);
    }
    return beam;
  }

  /** A light that cannot put a pixel on the buffer is not drawn at all. */
  private reaches(light: LightSource): boolean {
    const reach = 150 * light.strength;
    return (
      light.pos.x + reach >= 0 &&
      light.pos.x - reach <= this.w &&
      light.pos.y + reach >= 0 &&
      light.pos.y - reach <= this.h
    );
  }

  private drawNight(g: CanvasRenderingContext2D, lights: LightSource[]): void {
    const mask = this.mask;
    const mg = this.maskCtx;
    if (!mask || !mg) return;

    // 'copy' lays the darkness down and throws away last frame's holes in one
    // pass, instead of clearing and then filling.
    mg.globalCompositeOperation = 'copy';
    mg.fillStyle = 'rgba(6,8,20,0.88)';
    mg.fillRect(0, 0, this.w, this.h);

    // Punch the darkness out around each car and along its headlight beam.
    mg.globalCompositeOperation = 'destination-out';
    for (const light of lights) {
      if (!this.reaches(light)) continue;
      const { pos, heading, strength } = light;
      const { glow, beam } = this.maskBeamsFor(mg, strength);
      mg.save();
      mg.translate(pos.x, pos.y);
      mg.fillStyle = glow;
      mg.beginPath();
      mg.arc(0, 0, 42 * strength, 0, Math.PI * 2);
      mg.fill();

      const reach = 150 * strength;
      const spread = 0.42;
      mg.rotate(heading);
      mg.fillStyle = beam;
      mg.beginPath();
      mg.moveTo(0, 0);
      mg.arc(0, 0, reach, -spread, spread);
      mg.closePath();
      mg.fill();
      mg.restore();
    }
    mg.globalCompositeOperation = 'source-over';

    g.drawImage(mask, 0, 0);

    // A warm wash inside the beams so headlights read as light, not just a hole.
    g.globalCompositeOperation = 'lighter';
    for (const light of lights) {
      if (!this.reaches(light)) continue;
      const { pos, heading, strength } = light;
      const reach = 140 * strength;
      g.save();
      g.translate(pos.x, pos.y);
      g.rotate(heading);
      g.fillStyle = this.washFor(g, strength);
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, reach, -0.4, 0.4);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
  }
}
