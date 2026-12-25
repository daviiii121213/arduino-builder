// Visual harness: renders the art so it can be looked at rather than guessed.
import { PAINTS, UI, css, rgb } from '../src/palette.js';
import { cleanBlemish, defaultAppearance, getCarSheet, getCarSide, SILHOUETTES } from '../src/art/cars.js';
import { VEHICLES, requireVehicle } from '../src/data/vehicles.js';
import { FONT_MAIN, FONT_TINY, textCanvas } from '../src/font.js';
import { buildValeHarbor } from '../src/world.js';
import { BUILDING_KINDS, PROP_KINDS, TERRAIN_KINDS, buildingSprite, chequerStrip, propSprite, terrainTile } from '../src/art/env.js';

const out = document.getElementById('out');
const head = (t) => { const h = document.createElement('h2'); h.textContent = t; out.appendChild(h); };
const row = () => { const d = document.createElement('div'); d.className = 'row'; out.appendChild(d); return d; };
const cell = (parent, canvas, label, scale = 2) => {
  const c = document.createElement('div'); c.className = 'cell';
  const holder = document.createElement('canvas');
  holder.width = canvas.width * scale; holder.height = canvas.height * scale;
  const ctx = holder.getContext('2d'); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0, holder.width, holder.height);
  c.appendChild(holder);
  const s = document.createElement('span'); s.textContent = label; c.appendChild(s);
  parent.appendChild(c);
};
const line = (t, col = '#dfe6f0') => { const p = document.createElement('pre'); p.style.color = col; p.textContent = t; out.appendChild(p); };

// ---- typeface -------------------------------------------------------------
head('TYPEFACE');
{
  const r = row();
  cell(r, textCanvas(FONT_MAIN, UI.text, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'), 'caps', 2);
  cell(r, textCanvas(FONT_MAIN, UI.text, 'abcdefghijklmnopqrstuvwxyz'), 'lower', 2);
  const r2 = row();
  cell(r2, textCanvas(FONT_MAIN, UI.amber, '0123456789 .,:;!?-+/()[]<>%'), 'digits + punctuation', 2);
  cell(r2, textCanvas(FONT_MAIN, UI.green, 'ÁÀÂÃÉÊÍÓÔÕÚÇ áàâãéêíóôõúç'), 'accents', 2);
  const r3 = row();
  cell(r3, textCanvas(FONT_TINY, UI.textDim, 'TINY FACE: condicao dos freios 100%'), 'tiny', 2);
  cell(r3, textCanvas(FONT_MAIN, UI.text, 'Herança de Asfalto · Vale Harbor'), 'mixed', 2);
}

// ---- car silhouettes ------------------------------------------------------
head('SILHOUETTES (side elevation)');
{
  const r = row();
  for (const sil of SILHOUETTES) {
    const app = { ...defaultAppearance(), paint: 'cobalt', wheel: 'fivespoke' };
    cell(r, getCarSide(sil, app, cleanBlemish(), 2), sil, 1);
  }
}

head('THE FLEET');
{
  const r = row();
  for (const v of VEHICLES) {
    const app = { ...defaultAppearance(), ...v.stock };
    cell(r, getCarSide(v.silhouette, app, cleanBlemish(), 2), `${v.make} ${v.model}`, 1);
  }
}

head('PAINT FINISHES');
{
  const r = row();
  for (const p of PAINTS) {
    const app = { ...defaultAppearance(), paint: p.id, wheel: 'split', spoiler: 'ducktail' };
    cell(r, getCarSide('sports', app, cleanBlemish(), 2), p.id, 1);
  }
}

head('WEAR AND DAMAGE');
{
  const r = row();
  const app = { ...defaultAppearance(), paint: 'ember', wheel: 'fivespoke' };
  const states = [
    ['fresh', cleanBlemish()],
    ['dirty', { ...cleanBlemish(), dirt: 0.8 }],
    ['rusty', { ...cleanBlemish(), rust: 0.7, dirt: 0.4 }],
    ['dented', { ...cleanBlemish(), dentFront: 0.8, dentLeft: 0.6, glass: 0.5 }],
    ['wrecked', { dirt: 0.9, rust: 0.8, dentFront: 0.9, dentRear: 0.8, dentLeft: 0.9, dentRight: 0.7, glass: 0.9 }],
  ];
  for (const [label, b] of states) cell(r, getCarSide('coupe', app, b, 3), label, 1);
}

head('ROTATION SHEET (16 of 64 headings)');
{
  const r = row();
  const app = { ...defaultAppearance(), paint: 'signal_red', wheel: 'split', spoiler: 'gt', decal: 'racing' };
  const sheet = getCarSheet('supercar', app, cleanBlemish());
  for (let a = 0; a < 64; a += 4) {
    const c = document.createElement('canvas');
    c.width = sheet.cell * 2; c.height = sheet.cell * 2;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet.sheet, a * sheet.cell, 0, sheet.cell, sheet.cell, 0, 0, c.width, c.height);
    const d = document.createElement('div'); d.className = 'cell'; d.appendChild(c);
    const s = document.createElement('span'); s.textContent = `${Math.round(a / 64 * 360)}°`; d.appendChild(s);
    r.appendChild(d);
  }
}

head('TOP-DOWN FLEET');
{
  const r = row();
  for (const v of VEHICLES) {
    const app = { ...defaultAppearance(), ...v.stock };
    const sheet = getCarSheet(v.silhouette, app, cleanBlemish());
    const c = document.createElement('canvas');
    c.width = sheet.cell * 2; c.height = sheet.cell * 2;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet.sheet, 0, 0, sheet.cell, sheet.cell, 0, 0, c.width, c.height);
    const d = document.createElement('div'); d.className = 'cell'; d.appendChild(c);
    const s = document.createElement('span'); s.textContent = v.model; d.appendChild(s);
    r.appendChild(d);
  }
}

head('GROUND');
{
  const r = row();
  for (const k of TERRAIN_KINDS) cell(r, terrainTile(k, 0), k, 2);
}

head('BUILDINGS');
{
  const r = row();
  for (const k of BUILDING_KINDS) {
    const sp = buildingSprite({ kind: k, w: 150, d: 130, height: 260, seed: 3 });
    const c = document.createElement('canvas');
    c.width = sp.w * 2; c.height = sp.h * 2;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#2b3240'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(sp.canvas, 0, 0, c.width, c.height);
    if (sp.emissive) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(sp.emissive, 0, 0, c.width, c.height); ctx.globalCompositeOperation = 'source-over'; }
    const d = document.createElement('div'); d.className = 'cell'; d.appendChild(c);
    const sEl = document.createElement('span'); sEl.textContent = k; d.appendChild(sEl);
    r.appendChild(d);
  }
}

head('STREET FURNITURE');
{
  const r = row();
  for (const k of PROP_KINDS) {
    const sp = propSprite(k, 1);
    const c = document.createElement('canvas');
    c.width = sp.w * 2; c.height = sp.h * 2;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#3a4050'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(sp.canvas, 0, 0, c.width, c.height);
    if (sp.emissive) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(sp.emissive, 0, 0, c.width, c.height); ctx.globalCompositeOperation = 'source-over'; }
    const d = document.createElement('div'); d.className = 'cell'; d.appendChild(c);
    const sEl = document.createElement('span'); sEl.textContent = k; d.appendChild(sEl);
    r.appendChild(d);
  }
  const r2 = row();
  cell(r2, chequerStrip(160, 6), 'chequer', 2);
}

// ---- the city -------------------------------------------------------------
head('VALE HARBOR');
{
  const t0 = performance.now();
  const city = buildValeHarbor();
  const ms = (performance.now() - t0).toFixed(0);
  const W = 760, H = Math.round(760 * city.height / city.width);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const sx = W / city.width;
  ctx.fillStyle = '#0d1220'; ctx.fillRect(0, 0, W, H);
  for (const reg of city.regions) {
    const b = reg.bounds;
    ctx.fillStyle = css(reg.accent, 0.1);
    ctx.fillRect(b.x * sx, b.y * sx, b.w * sx, b.h * sx);
    ctx.strokeStyle = css(reg.accent, 0.4);
    ctx.strokeRect(b.x * sx, b.y * sx, b.w * sx, b.h * sx);
  }
  ctx.fillStyle = '#2b3240';
  for (const b of city.buildings) ctx.fillRect(b.x * sx, b.y * sx, b.w * sx, b.d * sx);
  for (const road of city.roads) {
    ctx.strokeStyle = road.surface === 'gravel' ? '#9a9384' : road.surface === 'asphaltWorn' ? '#474d5e' : '#5a6376';
    ctx.lineWidth = Math.max(1, road.half * 2 * sx);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    road.points.forEach((p, i) => (i ? ctx.lineTo(p.x * sx, p.y * sx) : ctx.moveTo(p.x * sx, p.y * sx)));
    ctx.stroke();
  }
  ctx.fillStyle = '#8fa0bd';
  for (const p of city.props) ctx.fillRect(p.x * sx - 1, p.y * sx - 1, 2, 2);
  ctx.fillStyle = '#ffb347';
  for (const l of city.landmarks) { ctx.beginPath(); ctx.arc(l.x * sx, l.y * sx, 4, 0, 7); ctx.fill(); }
  out.appendChild(c);
  line(`built in ${ms} ms · ${city.junctions.size} junctions · ${city.roads.length} roads · ${city.buildings.length} buildings · ${city.props.length} props`);
}

document.title = 'Lab READY';
