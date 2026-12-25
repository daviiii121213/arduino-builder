import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
console.log(await p.evaluate(() => {
  const g = window.__game, M = window.__mods;
  const tr = M.getTrackRoute(g.city, 'tk_kerrow');
  const r = tr.route;
  const out = [];
  for (let i = 88; i <= 112; i++) {
    const j = (i + 1) % r.count;
    const impl = Math.atan2(r.y[j] - r.y[i], r.x[j] - r.x[i]);
    const step = Math.hypot(r.x[j] - r.x[i], r.y[j] - r.y[i]);
    out.push(`${String(i).padStart(3)} x=${Math.round(r.x[i])} y=${Math.round(r.y[i])} step=${step.toFixed(1)} head=${(r.heading[i]*57).toFixed(0)} implied=${(impl*57).toFixed(0)} half=${Math.round(r.half[i])} arc=${Math.round(r.arc[i])} surf=${r.surfaceIds?.[i]}`);
  }
  return out.join('\n');
}));
await b.close();
