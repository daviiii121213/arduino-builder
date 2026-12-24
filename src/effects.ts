import { rng } from './pixel';
import type { Vec } from './math';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  ramp: readonly string[];
  size: number;
  shrink: boolean;
  drag: number;
}

const rand = rng(4242);

/**
 * Chunky pixel dust, spray and exhaust flame.
 *
 * Nothing here fades with alpha: a puff steps down a short hand-picked colour
 * ramp instead, so every pixel on screen stays a colour from the game's own
 * palette rather than a muddy blend with whatever is behind it.
 */
export interface PuffOptions {
  /** How far off the given direction a puff may wander, in px/s. */
  spread?: number;
  /** Seconds the puff lives, before a small random spread. */
  life?: number;
  /** Starting edge length in pixels. */
  size?: number;
  /** Shrink to a single pixel over the puff's life (flame) or hold (dust). */
  shrink?: boolean;
  /** Velocity kept per step: lower settles faster. */
  drag?: number;
}

/** Fire: white hot at the nozzle, cooling through gold to a dying ember. */
export const FLAME_CORE = ['#fff8e2', '#ffe08a', '#ffab42', '#e0532a'] as const;
export const FLAME_EDGE = ['#d9f6ff', '#7fe2f5', '#3fa8d8', '#2a6a96'] as const;
/** Dry dirt thrown off a tyre. */
export const DUST_DRY = ['#e2cda1', '#c3a977', '#9c8459', '#6f5d3e'] as const;
/** Water picked up off a wet surface. */
export const SPRAY_WET = ['#eef6ff', '#c3d8ef', '#9ab4d0', '#76909f'] as const;

export class Particles {
  private items: Particle[] = [];

  spawn(pos: Vec, dir: Vec, ramp: readonly string[], count = 1, opts: PuffOptions = {}): void {
    const spread = opts.spread ?? 40;
    const base = opts.life ?? 0.45;
    for (let i = 0; i < count; i++) {
      if (this.items.length > 400) return;
      const life = base * (0.75 + rand() * 0.5);
      this.items.push({
        x: pos.x,
        y: pos.y,
        vx: -dir.x * (0.1 + rand() * 0.2) + (rand() - 0.5) * spread,
        vy: -dir.y * (0.1 + rand() * 0.2) + (rand() - 0.5) * spread,
        life,
        maxLife: life,
        ramp,
        size: opts.size ?? (rand() < 0.5 ? 2 : 3),
        shrink: opts.shrink ?? false,
        drag: opts.drag ?? 0.94,
      });
    }
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.items.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
    }
  }

  draw(g: CanvasRenderingContext2D, camX: number, camY: number): void {
    for (const p of this.items) {
      const spent = 1 - Math.max(0, Math.min(1, p.life / p.maxLife));
      const step = Math.min(p.ramp.length - 1, Math.floor(spent * p.ramp.length));
      const size = p.shrink ? Math.max(1, Math.round(p.size * (1 - spent * 0.75))) : p.size;
      g.fillStyle = p.ramp[step];
      g.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), size, size);
    }
  }

  clear(): void {
    this.items.length = 0;
  }
}
