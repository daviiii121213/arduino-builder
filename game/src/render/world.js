// Drawing Vale Harbor.
//
// Ground, roads, markings and skid marks, then everything with height sorted
// by its southern edge so a car passes in front of a wall and behind a roof.
// Then particles, the night lighting pass, weather and the colour grade.

import { buildingSprite, propSprite, terrainFor, terrainTile } from '../art/env.js';
import { angleCell, cleanBlemish, getCarSheet } from '../art/cars.js';
import { UI, WORLD, css, mix, shade } from '../palette.js';
import { clamp, clamp01, dist } from '../util.js';
import { VIEW_H, VIEW_W } from '../pixel.js';

const TILE = 64;
const NO_BLEMISH = cleanBlemish();

export class WorldRenderer {
  constructor(city) {
    this.patterns = new Map();
    this.city = city;
    this.layers = [];
    this.lights = [];
    this.buildingBuf = [];
    this.propBuf = [];
    this.camX = 0; this.camY = 0; this.zoom = 1;
    this.rainPhase = 0;
  }

  sx(x) { return (x - this.camX) * this.zoom + VIEW_W / 2; }
  sy(y) { return (y - this.camY) * this.zoom + VIEW_H / 2; }
  toWorld(px, py) {
    return { x: (px - VIEW_W / 2) / this.zoom + this.camX, y: (py - VIEW_H / 2) / this.zoom + this.camY };
  }
  step(dt) { this.rainPhase += dt; }

  draw(r, cam, env, cars, traffic, particles, skids, opts = {}) {
    this.camX = cam.x; this.camY = cam.y; this.zoom = cam.zoom;
    this.layers.length = 0;
    this.lights.length = 0;
    const effects = opts.effects ?? 2;
    const view = {
      x: this.camX - VIEW_W / this.zoom / 2, y: this.camY - VIEW_H / this.zoom / 2,
      w: VIEW_W / this.zoom, h: VIEW_H / this.zoom,
    };

    this.drawGround(r, view);
    this.drawRoads(r, view, env);
    if (opts.startLine) this.drawStartLine(r, opts.startLine);
    if (opts.gates) this.drawGates(r, opts.gates);
    if (opts.racingLine) this.drawRacingLine(r, opts.racingLine);
    if (skids) this.drawSkids(r, skids);

    this.collectProps(view, env);
    this.collectBuildings(view, env);
    if (traffic) this.collectTraffic(traffic, env);
    this.collectCars(cars, env);
    this.layers.sort((a, b) => a.z - b.z);
    for (const l of this.layers) l.draw(r);

    if (particles) this.drawParticles(r, particles);
    if (!opts.bare) {
      this.drawLighting(r, env, effects);
      this.drawWeather(r, env, effects);
      this.drawGrade(r, env, effects, opts);
    }
    if (opts.dim) r.rect(0, 0, VIEW_W, VIEW_H, UI.ink, clamp01(opts.dim));
  }

  drawGround(r, view) {
    const z = this.zoom;
    const x0 = Math.floor(view.x / TILE) * TILE;
    const y0 = Math.floor(view.y / TILE) * TILE;
    const cols = Math.ceil(view.w / TILE) + 2;
    const rows = Math.ceil(view.h / TILE) + 2;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const wx = x0 + i * TILE;
        const wy = y0 + j * TILE;
        const region = this.city.regionAt(wx + TILE / 2, wy + TILE / 2);
        const tile = terrainTile(terrainFor(region.terrain), ((wx / TILE) * 7 + (wy / TILE) * 13) & 3);
        r.spriteRegion(tile, 0, 0, TILE, TILE, this.sx(wx), this.sy(wy), TILE * z + 1, TILE * z + 1);
      }
    }
  }

  drawRoads(r, view, env) {
    const ctx = r.ctx;
    const z = this.zoom;
    const pad = 420;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const road of this.city.roads) {
      if (!this.visible(road, view, pad)) continue;
      const wet = env ? env.wetnessAt(road.points[0].x, road.points[0].y) : 0;
      ctx.strokeStyle = css(roadColour(road.surface, wet));
      ctx.lineWidth = Math.max(1, road.half * 2 * z);
      ctx.beginPath();
      for (let i = 0; i < road.points.length; i++) {
        const p = road.points[i];
        if (i === 0) ctx.moveTo(this.sx(p.x), this.sy(p.y));
        else ctx.lineTo(this.sx(p.x), this.sy(p.y));
      }
      ctx.stroke();
    }

    // A second carriageway pass in texture. A flat stroke reads as a hole in
    // the map next to textured pavement, and the grain is what tells the eye
    // how fast the car is going once the road is otherwise featureless.
    if (z > 0.5) {
      for (const road of this.city.roads) {
        if (!this.visible(road, view, pad)) continue;
        const pattern = this.surfacePattern(ctx, road.surface, z);
        if (!pattern) continue;
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = pattern;
        ctx.lineWidth = Math.max(1, road.half * 2 * z - 1);
        ctx.beginPath();
        for (let i = 0; i < road.points.length; i++) {
          const p = road.points[i];
          if (i === 0) ctx.moveTo(this.sx(p.x), this.sy(p.y));
          else ctx.lineTo(this.sx(p.x), this.sy(p.y));
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Edges and markings in a third pass, so they sit over every carriageway.
    for (const road of this.city.roads) {
      if (!this.visible(road, view, pad)) continue;
      if (road.edge !== 'open' && z > 0.34) {
        ctx.strokeStyle = css(edgeColour(road.edge));
        ctx.lineWidth = Math.max(1, 3 * z);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          for (let i = 0; i < road.points.length; i++) {
            const p = road.points[i];
            const q = road.points[Math.min(road.points.length - 1, i + 1)];
            const a = Math.atan2(q.y - p.y, q.x - p.x);
            const nx = Math.sin(a) * road.half * side;
            const ny = -Math.cos(a) * road.half * side;
            if (i === 0) ctx.moveTo(this.sx(p.x + nx), this.sy(p.y + ny));
            else ctx.lineTo(this.sx(p.x + nx), this.sy(p.y + ny));
          }
          ctx.stroke();
        }
      }
      if (road.lanes >= 2 && z > 0.45 && (road.surface === 'asphalt' || road.surface === 'concrete')) {
        const wet = env ? env.wetnessAt(road.points[0].x, road.points[0].y) : 0;
        ctx.strokeStyle = css(WORLD.lineWhite, 0.45 + wet * 0.2);
        ctx.lineWidth = Math.max(1, 1.4 * z);
        ctx.setLineDash([11 * z, 13 * z]);
        ctx.beginPath();
        for (let i = 0; i < road.points.length; i++) {
          const p = road.points[i];
          if (i === 0) ctx.moveTo(this.sx(p.x), this.sy(p.y));
          else ctx.lineTo(this.sx(p.x), this.sy(p.y));
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
  }

  /**
   * A tiled surface texture, aligned to the world rather than the screen so
   * that it scrolls with the road instead of crawling across it.
   */
  surfacePattern(ctx, surface, z) {
    const kind = surface === 'cobble' ? 'cobble'
      : surface === 'dirt' ? 'dirt'
        : surface === 'gravel' ? 'gravel'
          : surface === 'concrete' ? 'concrete'
            : surface === 'asphaltWorn' ? 'asphaltWorn'
              : 'asphalt';
    let pat = this.patterns.get(kind);
    if (pat === undefined) {
      pat = ctx.createPattern(terrainTile(kind, 0), 'repeat');
      this.patterns.set(kind, pat);
    }
    if (!pat) return null;
    // The pattern's own transform does the scrolling: the alternative is
    // translating the whole context, which would move the path with it.
    if (typeof DOMMatrix === 'function') {
      const ox = (-this.camX * z + VIEW_W / 2) % (TILE * z);
      const oy = (-this.camY * z + VIEW_H / 2) % (TILE * z);
      pat.setTransform(new DOMMatrix().translate(ox, oy).scale(z));
    }
    return pat;
  }

  visible(road, view, pad) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of road.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return !(maxX < view.x - pad || minX > view.x + view.w + pad
      || maxY < view.y - pad || minY > view.y + view.h + pad);
  }

  drawStartLine(r, s) {
    const ctx = r.ctx;
    const nx = Math.sin(s.heading);
    const ny = -Math.cos(s.heading);
    const cells = 12;
    const step = (s.half * 2) / cells;
    for (let i = 0; i < cells; i++) {
      const t = -s.half + i * step;
      ctx.save();
      ctx.translate(this.sx(s.x + nx * t), this.sy(s.y + ny * t));
      ctx.rotate(s.heading);
      ctx.fillStyle = i % 2 === 0 ? '#e8eef7' : '#12161f';
      ctx.fillRect(-5 * this.zoom, 0, 10 * this.zoom, step * this.zoom + 1);
      ctx.restore();
    }
  }

  drawGates(r, gates) {
    const ctx = r.ctx;
    ctx.lineWidth = Math.max(1, 2 * this.zoom);
    ctx.strokeStyle = 'rgba(255,179,71,0.28)';
    for (let i = 0; i + 3 < gates.length; i += 4) {
      const nx = Math.sin(gates[i + 2]) * gates[i + 3];
      const ny = -Math.cos(gates[i + 2]) * gates[i + 3];
      ctx.beginPath();
      ctx.moveTo(this.sx(gates[i] - nx), this.sy(gates[i + 1] - ny));
      ctx.lineTo(this.sx(gates[i] + nx), this.sy(gates[i + 1] + ny));
      ctx.stroke();
    }
  }

  drawRacingLine(r, pts) {
    const ctx = r.ctx;
    ctx.strokeStyle = 'rgba(95,208,224,0.38)';
    ctx.lineWidth = Math.max(1, 2 * this.zoom);
    ctx.beginPath();
    for (let i = 0; i + 1 < pts.length; i += 2) {
      if (i === 0) ctx.moveTo(this.sx(pts[i]), this.sy(pts[i + 1]));
      else ctx.lineTo(this.sx(pts[i]), this.sy(pts[i + 1]));
    }
    ctx.stroke();
  }

  drawSkids(r, skids) {
    const ctx = r.ctx;
    ctx.lineCap = 'round';
    skids.forEach((x0, y0, x1, y1, alpha, width) => {
      const sx0 = this.sx(x0);
      if (sx0 < -40 || sx0 > VIEW_W + 40) return;
      const sy0 = this.sy(y0);
      if (sy0 < -40 || sy0 > VIEW_H + 40) return;
      ctx.strokeStyle = `rgba(16,18,24,${alpha * 0.6})`;
      ctx.lineWidth = Math.max(1, width * this.zoom);
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(this.sx(x1), this.sy(y1));
      ctx.stroke();
    });
    ctx.lineCap = 'butt';
  }

  collectBuildings(view, env) {
    const cx = view.x + view.w / 2;
    const cy = view.y + view.h / 2;
    const radius = Math.hypot(view.w, view.h) / 2 + 700;
    const lamps = env ? env.sky.lampsOn : 0;
    for (const b of this.city.buildingsNear(cx, cy, radius, this.buildingBuf)) {
      const sp = buildingSprite(b);
      this.layers.push({
        z: b.y + b.d,
        draw: (r) => {
          const dx = this.sx(b.x + sp.ox);
          const dy = this.sy(b.y + sp.oy);
          const w = sp.w * this.zoom;
          const h = sp.h * this.zoom;
          if (dx > VIEW_W || dy > VIEW_H || dx + w < 0 || dy + h < 0) return;
          r.spriteRegion(sp.canvas, 0, 0, sp.w, sp.h, dx, dy, w, h);
          if (sp.emissive && lamps > 0.02) {
            r.ctx.globalCompositeOperation = 'lighter';
            r.spriteRegion(sp.emissive, 0, 0, sp.w, sp.h, dx, dy, w, h, lamps);
            r.ctx.globalCompositeOperation = 'source-over';
          }
        },
      });
      if (lamps > 0.05 && sp.emissive) {
        this.lights.push({ x: b.x + b.w / 2, y: b.y + b.d * 0.9, r: Math.max(b.w, b.d) * 0.7, c: [255, 212, 150], s: 0.2 * lamps });
      }
    }
  }

  collectProps(view, env) {
    const cx = view.x + view.w / 2;
    const cy = view.y + view.h / 2;
    const radius = Math.hypot(view.w, view.h) / 2 + 240;
    const lamps = env ? env.sky.lampsOn : 0;
    for (const p of this.city.propsNear(cx, cy, radius, this.propBuf)) {
      const sp = propSprite(p.kind, p.seed & 7);
      this.layers.push({
        z: p.y,
        draw: (r) => {
          const dx = this.sx(p.x + sp.ox);
          const dy = this.sy(p.y + sp.oy);
          const w = sp.w * this.zoom;
          const h = sp.h * this.zoom;
          if (dx > VIEW_W || dy > VIEW_H || dx + w < 0 || dy + h < 0) return;
          r.spriteRegion(sp.canvas, 0, 0, sp.w, sp.h, dx, dy, w, h);
          if (sp.emissive && lamps > 0.02) {
            r.ctx.globalCompositeOperation = 'lighter';
            r.spriteRegion(sp.emissive, 0, 0, sp.w, sp.h, dx, dy, w, h, lamps);
            r.ctx.globalCompositeOperation = 'source-over';
          }
        },
      });
      if (sp.emissive && lamps > 0.03) {
        this.lights.push({ x: p.x, y: p.y - 8, r: 110, c: [255, 208, 140], s: 0.45 * lamps });
      }
    }
  }

  collectCars(cars, env) {
    const lamps = env ? env.sky.lampsOn : 0;
    const shadowLen = env ? env.sky.shadowLength : 1.4;
    const lightAngle = env ? env.sky.lightAngle : 1;
    for (const car of cars) {
      const sheet = getCarSheet(car.def.silhouette, car.appearance, car.blemish);
      const cell = angleCell(car.heading);
      const sw = sheet.cell;
      this.layers.push({
        z: car.y + 1,
        draw: (r) => {
          const dw = sw * this.zoom;
          const dx = this.sx(car.x) - dw / 2;
          const dy = this.sy(car.y) - dw / 2;
          if (dx > VIEW_W || dy > VIEW_H || dx + dw < 0 || dy + dw < 0) return;
          const ctx = r.ctx;
          ctx.globalAlpha = 0.34;
          ctx.fillStyle = '#05070c';
          ctx.beginPath();
          ctx.ellipse(
            this.sx(car.x) + Math.cos(lightAngle) * 3 * shadowLen * this.zoom,
            this.sy(car.y) + Math.sin(lightAngle) * 3 * shadowLen * this.zoom,
            sheet.lengthPx * 0.44 * this.zoom, sheet.widthPx * 0.48 * this.zoom,
            car.heading, 0, Math.PI * 2,
          );
          ctx.fill();
          ctx.globalAlpha = 1;
          r.spriteRegion(sheet.sheet, cell * sw, 0, sw, sw, dx, dy, dw, dw);
          const braking = car.brakeLight ?? 0;
          if (lamps > 0.05 || braking > 0.05) {
            ctx.globalCompositeOperation = 'lighter';
            if (lamps > 0.05) r.spriteRegion(sheet.lights, cell * sw, 0, sw, sw, dx, dy, dw, dw, lamps);
            if (braking > 0.05) r.spriteRegion(sheet.brake, cell * sw, 0, sw, sw, dx, dy, dw, dw, braking);
            ctx.globalCompositeOperation = 'source-over';
          }
        },
      });
      if (lamps > 0.05) {
        this.lights.push({
          x: car.x + Math.cos(car.heading) * 52, y: car.y + Math.sin(car.heading) * 52,
          r: 160, c: [255, 240, 210], s: 0.45 * lamps,
        });
      }
    }
  }

  collectTraffic(traffic, env) {
    const lamps = env ? env.sky.lampsOn : 0;
    for (const t of traffic.list) {
      const sheet = getCarSheet(t.silhouette, t.appearance, NO_BLEMISH);
      const cell = angleCell(t.heading);
      const sw = sheet.cell;
      this.layers.push({
        z: t.y + 1,
        draw: (r) => {
          const dw = sw * this.zoom;
          const dx = this.sx(t.x) - dw / 2;
          const dy = this.sy(t.y) - dw / 2;
          if (dx > VIEW_W || dy > VIEW_H || dx + dw < 0 || dy + dw < 0) return;
          const ctx = r.ctx;
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = '#05070c';
          ctx.beginPath();
          ctx.ellipse(this.sx(t.x) + 2, this.sy(t.y) + 2,
            sheet.lengthPx * 0.42 * this.zoom, sheet.widthPx * 0.46 * this.zoom, t.heading, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          r.spriteRegion(sheet.sheet, cell * sw, 0, sw, sw, dx, dy, dw, dw);
          if (lamps > 0.05 || t.braking) {
            ctx.globalCompositeOperation = 'lighter';
            if (lamps > 0.05) r.spriteRegion(sheet.lights, cell * sw, 0, sw, sw, dx, dy, dw, dw, lamps);
            if (t.braking) r.spriteRegion(sheet.brake, cell * sw, 0, sw, sw, dx, dy, dw, dw, 0.9);
            ctx.globalCompositeOperation = 'source-over';
          }
        },
      });
    }
  }

  drawParticles(r, particles) {
    const ctx = r.ctx;
    particles.forEach((x, y, rad, colour, alpha, additive, streak, vx, vy) => {
      const px = this.sx(x);
      const py = this.sy(y);
      if (px < -30 || px > VIEW_W + 30 || py < -30 || py > VIEW_H + 30) return;
      const rr = Math.max(0.6, rad * this.zoom);
      ctx.globalAlpha = clamp01(alpha);
      if (additive) ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = css(colour);
      if (streak) {
        const len = Math.hypot(vx, vy) * 0.03 * this.zoom;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.atan2(vy, vx));
        ctx.fillRect(-len, -rr / 2, len, Math.max(1, rr));
        ctx.restore();
      } else {
        ctx.fillRect(Math.round(px - rr / 2), Math.round(py - rr / 2), Math.max(1, Math.round(rr)), Math.max(1, Math.round(rr)));
      }
      if (additive) ctx.globalCompositeOperation = 'source-over';
    });
    ctx.globalAlpha = 1;
  }

  drawLighting(r, env, effects) {
    if (!env) return;
    const sky = env.sky;
    if (sky.ambientAmount > 0.01) r.grade(sky.ambient, sky.ambientAmount, 'multiply');
    if (effects > 0 && sky.lampsOn > 0.03) {
      const ctx = r.ctx;
      ctx.globalCompositeOperation = 'lighter';
      for (const l of this.lights) {
        const px = this.sx(l.x);
        const py = this.sy(l.y);
        const rad = l.r * this.zoom;
        if (px + rad < 0 || px - rad > VIEW_W || py + rad < 0 || py - rad > VIEW_H) continue;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        g.addColorStop(0, css(l.c, 0.4 * l.s));
        g.addColorStop(1, css(l.c, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (env.lightning > 0.01) r.rect(0, 0, VIEW_W, VIEW_H, [220, 235, 255], env.lightning * 0.45);
  }

  drawWeather(r, env, effects) {
    if (!env || effects === 0) return;
    const p = env.params;
    if (p.rain > 0.02) {
      const ctx = r.ctx;
      const count = Math.round(p.rain * (effects === 2 ? 170 : 70));
      const wind = env.crosswind * 3;
      ctx.strokeStyle = `rgba(190,215,240,${0.14 + p.rain * 0.22})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        // A deterministic column per drop, so the rain falls rather than
        // flickering randomly every frame.
        const sxk = (i * 61.7) % 1;
        const syk = (i * 137.13) % 1;
        const x = (sxk * (VIEW_W + 80) + this.rainPhase * wind * 30) % (VIEW_W + 80) - 40;
        const y = (syk * VIEW_H + this.rainPhase * (300 + syk * 260)) % (VIEW_H + 30) - 15;
        ctx.moveTo(x, y);
        ctx.lineTo(x + wind * 0.5, y + 5 + p.rain * 8);
      }
      ctx.stroke();
    }
    if (p.visibility < 0.94) r.rect(0, 0, VIEW_W, VIEW_H, [178, 190, 205], (1 - p.visibility) * 0.52);
  }

  drawGrade(r, env, effects, opts) {
    if (!env) return;
    const p = env.params;
    if (p.tintAmount > 0.01) r.grade(p.tint, p.tintAmount, 'multiply');
    if (p.darken > 0.01) r.rect(0, 0, VIEW_W, VIEW_H, [4, 6, 12], p.darken);
    if (effects === 2 && opts.vignette !== false) r.vignette(0.34);
  }
}

function roadColour(surface, wet) {
  const base = surface === 'cobble' ? WORLD.cobble
    : surface === 'dirt' ? WORLD.dirt
      : surface === 'gravel' ? WORLD.gravel
        : surface === 'concrete' ? WORLD.concrete
          : surface === 'asphaltWorn' ? WORLD.asphaltWorn
            : WORLD.asphalt;
  // Wet asphalt goes darker and bluer, which is most of what sells rain.
  return mix(base, shade(mix(base, [30, 42, 60], 0.35), -0.3), clamp01(wet));
}

function edgeColour(edge) {
  switch (edge) {
    case 'kerb': return WORLD.kerb;
    case 'wall': return WORLD.concreteDark;
    case 'barrier': return WORLD.barrier;
    case 'guardrail': return WORLD.steel;
    case 'fence': return WORLD.steelDark;
    default: return WORLD.grassDark;
  }
}

/** The whole-city overview the map screen draws. */
export function drawCityOverview(r, city, x, y, w, h, highlight) {
  const scale = Math.min(w / city.width, h / city.height);
  const ox = x + (w - city.width * scale) / 2;
  const oy = y + (h - city.height * scale) / 2;
  const ctx = r.ctx;
  for (const region of city.regions) {
    const b = region.bounds;
    const on = !highlight || region.id === highlight;
    r.rect(ox + b.x * scale, oy + b.y * scale, b.w * scale, b.h * scale,
      mix(UI.panel, region.accent, on ? 0.2 : 0.07), 0.95);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(126,146,180,0.6)';
  ctx.beginPath();
  for (const road of city.roads) {
    for (let i = 0; i < road.points.length; i++) {
      const p = road.points[i];
      if (i === 0) ctx.moveTo(ox + p.x * scale, oy + p.y * scale);
      else ctx.lineTo(ox + p.x * scale, oy + p.y * scale);
    }
  }
  ctx.stroke();
  return { scale, ox, oy };
}

export { dist, clamp };
