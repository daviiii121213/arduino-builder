// Runs the race, records one car's path, then stops the loop and draws the
// path over the city so the failure can be seen rather than inferred.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 60) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck at ' + await stack()); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('P');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(600);
console.log(JSON.stringify(await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director, w = sc.world, M = window.__mods;
  const keep = d.entrants[1];
  for (const e of d.entrants) if (e !== keep) { e.dnf = true; e.finished = true; }
  w.cars.length = 0; w.cars.push(keep.car);
  w.traffic.list.length = 0;
  const input = { throttle: 0, brake: 0, steer: 0, autoGearbox: true, assist: true };
  const path = [];
  for (let i = 0; i < 120 * 22; i++) {
    d.update(1 / 120, input);
    if (i % 6 === 0) path.push([keep.car.x, keep.car.y]);
  }
  g.stop();
  // Draw it.
  const r = g.renderer;
  const route = d.track.route;
  let cx = 0, cy = 0;
  for (let i = 0; i < route.count; i++) { cx += route.x[i]; cy += route.y[i]; }
  cx /= route.count; cy /= route.count;
  const zoom = 0.16;
  r.beginFrame();
  new M.WorldRenderer(g.city).draw(r, { x: cx, y: cy, zoom }, null, [], null, null, null, { bare: true });
  const ctx = r.ctx;
  const sx = (x) => (x - cx) * zoom + 256;
  const sy = (y) => (y - cy) * zoom + 144;
  for (const [off, col, wdt] of [[1, '#4ad07a', 1], [-1, '#4ad07a', 1], [0, '#ffd27a', 1]]) {
    ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.beginPath();
    for (let k = 0; k < route.count; k++) {
      const h = route.heading[k], dd = off * route.half[k];
      const px = sx(route.x[k] + Math.sin(h) * dd), py = sy(route.y[k] - Math.cos(h) * dd);
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    if (route.closed) ctx.closePath();
    ctx.stroke();
  }
  ctx.strokeStyle = '#ff5fa2'; ctx.lineWidth = 1.4; ctx.beginPath();
  path.forEach(([x, y], k) => { if (k === 0) ctx.moveTo(sx(x), sy(y)); else ctx.lineTo(sx(x), sy(y)); });
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx(route.x[d.track.startIndex]) - 2, sy(route.y[d.track.startIndex]) - 2, 5, 5);
  r.present(g.display, g.displayCtx);
  return { points: path.length, last: path[path.length - 1].map(Math.round) };
}), null, 1));
await p.waitForTimeout(300);
await p.screenshot({ path: '/tmp/claude-0/s/108850081537/scratchpad/51-path.png' });
await b.close();
