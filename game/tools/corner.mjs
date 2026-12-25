// Photographs one stretch of a layout, with the route drawn over the city.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const [track, at, zoom] = [process.argv[2] ?? 'tk_kerrow', +(process.argv[3] ?? 38), +(process.argv[4] ?? 0.35)];
console.log(JSON.stringify(await p.evaluate(({ track, at, zoom }) => {
  const g = window.__game, M = window.__mods, r = g.renderer;
  const tr = M.getTrackRoute(g.city, track);
  const route = tr.route;
  const i = Math.min(at, route.count - 1);
  const view = new M.WorldRenderer(g.city);
  const cam = { x: route.x[i], y: route.y[i], zoom };
  r.beginFrame();
  view.draw(r, cam, null, [], null, null, null, { bare: true });
  // The centreline and both edges, so the carriageway is unmistakable.
  const ctx = r.ctx;
  const sx = (x) => (x - cam.x) * zoom + 256;
  const sy = (y) => (y - cam.y) * zoom + 144;
  for (const [off, col, wdt] of [[0, '#ffd27a', 1.5], [1, '#64e07a', 1], [-1, '#64e07a', 1]]) {
    ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.beginPath();
    for (let k = 0; k < route.count; k++) {
      const h = route.heading[k];
      const d = off * route.half[k];
      const px = sx(route.x[k] + Math.sin(h) * d);
      const py = sy(route.y[k] - Math.cos(h) * d);
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    if (route.closed) ctx.closePath();
    ctx.stroke();
  }
  ctx.fillStyle = '#ff5fa2';
  for (let k = 0; k < route.count; k += 5) {
    ctx.fillRect(sx(route.x[k]) - 1, sy(route.y[k]) - 1, 3, 3);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx(route.x[i]) - 2, sy(route.y[i]) - 2, 5, 5);
  r.present(g.display, g.displayCtx);
  return { i, x: Math.round(route.x[i]), y: Math.round(route.y[i]),
    half: Math.round(route.half[i]),
    radii: Array.from({ length: 16 }, (_, k) => {
      const j = (i - 8 + k + route.count) % route.count;
      const c = Math.abs(route.curvature[j]);
      return c > 1e-6 ? Math.round(1 / c) : 9999;
    }) };
}, { track, at, zoom }), null, 1));
await p.screenshot({ path: `/tmp/claude-0/s/108850081537/scratchpad/50-corner.png` });
await b.close();
