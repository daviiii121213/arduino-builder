// Why is the field crawling? Looks at one AI's reasoning frame by frame.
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
await p.keyboard.type('W');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(800);
console.log(JSON.stringify(await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director;
  const input = { throttle: 0, brake: 1, steer: 0, handbrake: false, nitro: false, autoGearbox: true, assist: true };
  const rows = [];
  const hits = {};
  const w = sc.world;
  for (let step = 0; step < 120 * 60; step++) {
    d.update(1 / 120, input);
    for (const ev of (w.events ?? [])) { if (ev.kind !== 'collision') continue; const c = ev.collision;
      const k = `${c.kind}#${c.carId}`;
      hits[k] = (hits[k] ?? 0) + 1;
    }
    if (step % 600 !== 0) continue;
    const e = d.entrants[1];
    const s = d.sense(e);
    const ai = e.ai;
    rows.push({
      t: +d.clock.toFixed(0), kmh: Math.round(e.car.speedKmh),
      thr: +ai.input.throttle.toFixed(2), brk: +ai.input.brake.toFixed(2), str: +ai.input.steer.toFixed(2),
      target: +(ai.speeds[Math.min(ai.speeds.length - 1, ai.sampleIndex + 4)] * 3.6).toFixed(0),
      idx: ai.sampleIndex, lat: Math.round(e.car.lateralG * 100) / 100,
      ahead: s.aheadGap === Infinity ? -1 : +s.aheadGap.toFixed(0),
      follow: s.followGap === Infinity ? -1 : +s.followGap.toFixed(0),
      fspd: +s.followSpeed.toFixed(1),
      traffic: s.trafficGap === Infinity ? -1 : +s.trafficGap.toFixed(0),
      stuck: +e.stalledTimer.toFixed(1), surf: e.car.surface?.surface ?? '?',
      off: Math.round(e.car.offTrack ?? 0), contact: e.car.contactTimer ?? 0,
    });
  }
  const route = d.track.route;
  const e1 = d.entrants[1];
  return { rows, hits, half: Math.round(route.half[0]), count: route.count,
    where: { x: Math.round(e1.car.x), y: Math.round(e1.car.y) },
    nearBuildings: w.city.buildingsNear(e1.car.x, e1.car.y, 200, []).map(bl => ({
      x: Math.round(bl.x), y: Math.round(bl.y), w: bl.w, h: bl.h,
      d: Math.round(Math.hypot(bl.x - e1.car.x, bl.y - e1.car.y)) })).slice(0, 4),
    nearProps: w.city.solidPropsNear(e1.car.x, e1.car.y, 120, []).map(pr => ({
      kind: pr.kind, d: Math.round(Math.hypot(pr.x - e1.car.x, pr.y - e1.car.y)) })).slice(0, 4),
    minSpeed: Math.round(Math.min(...d.entrants[1].ai.speeds) * 3.6),
    maxSpeed: Math.round(Math.max(...d.entrants[1].ai.speeds) * 3.6) };
}), null, 1));
await b.close();
