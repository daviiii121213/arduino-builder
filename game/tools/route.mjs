// Is the route actually drivable? Checks every sample against the city.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
console.log(JSON.stringify(await p.evaluate(() => {
  const g = window.__game;
  const city = g.city;
  const M = window.__mods;
  const out = [];
  for (const id of ['tk_kerrow', 'tk_downtown_grand', 'tk_halide', 'tk_quay', 'tk_mole',
    'tk_fields', 'tk_corran_climb', 'tk_ring', 'tk_grand_tour', 'tk_crosscity',
    'tk_lantern', 'tk_neon_sprint', 'tk_foundry', 'tk_yard', 'tk_corran_descent']) {
    const tr = M.getTrackRoute(city, id);
    if (!tr) { out.push({ id, error: 'not built' }); continue; }
    const r = tr.route;
    let offRoad = 0, nearBuilding = 0, tight = 0, worstCorner = 0, minBuild = 1e9;
    const buf = [];
    for (let i = 0; i < r.count; i++) {
      const s = city.sampleSurface(r.x[i], r.y[i]);
      if (!s.onRoad) offRoad++;
      // The widest the racing line ever goes, each side.
      const half = r.half[i] * 0.82;
      for (const side of [-1, 1]) {
        const px = r.x[i] + Math.sin(r.heading[i]) * half * side;
        const py = r.y[i] - Math.cos(r.heading[i]) * half * side;
        for (const bl of city.buildingsNear(px, py, 90, buf)) {
          const dx = Math.max(bl.x - px, 0, px - (bl.x + bl.w));
          const dy = Math.max(bl.y - py, 0, py - (bl.y + bl.d));
          const d = Math.hypot(dx, dy);
          if (d < minBuild) minBuild = d;
          if (d < 24) nearBuilding++;
        }
      }
      const c = Math.abs(r.curvature[i]);
      if (c > worstCorner) worstCorner = c;
      if (c > 1 / 120) tight++;
    }
    out.push({ id, samples: r.count, lengthM: Math.round(tr.lengthM), closed: r.closed,
      offRoad, nearBuilding, tight, minBuild: Math.round(minBuild),
      radiusMin: Math.round(1 / Math.max(worstCorner, 1e-6)),
      halfMin: Math.round(Math.min(...r.half)), halfMax: Math.round(Math.max(...r.half)),
      problems: tr.problems });
  }
  return out;
}), null, 1));
await b.close();
