// Traces one AI car's path, to see where and why it leaves the road.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 60) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck at ' + await stack()); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('Y');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(800);
const out = await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director, w = sc.world;
  const M = window.__mods;
  // Only one car on track, so nothing else can be blamed.
  const keep = d.entrants[1];
  for (const e of d.entrants) if (e !== keep) { e.dnf = true; e.finished = true; e.car.active = false; }
  w.cars.length = 0; w.cars.push(keep.car);
  w.traffic.list.length = 0;
  const input = { throttle: 0, brake: 0, steer: 0, autoGearbox: true, assist: true };
  const rows = [];
  const r = d.track.route;
  let lastHit = '';
  for (let step = 0; step < 120 * 70; step++) {
    d.update(1 / 120, input);
    for (const ev of w.events) if (ev.kind === 'collision') lastHit = `${ev.collision.kind}@${(d.clock).toFixed(1)}`;
    if (step % 60) continue;
    const c = keep.car;
    rows.push({ t: +d.clock.toFixed(1), kmh: Math.round(c.speedKmh), idx: keep.sampleIndex,
      lat: Math.round(M.lateralOffset(r, keep.sampleIndex, c.x, c.y)),
      half: Math.round(r.half[keep.sampleIndex]),
      thr: +keep.ai.input.throttle.toFixed(1), brk: +keep.ai.input.brake.toFixed(1),
      str: +keep.ai.input.steer.toFixed(2), slip: Math.round(c.slipAngle * 57),
      wheel: Math.round(c.steerAngle * 57), yaw: Math.round(c.yawRate * 57), lf: Math.round(c.latFront ?? 0), ld: Math.round(c.loadFront ?? 0),
      lap: keep.lap, cp: keep.nextCheckpoint, hit: lastHit, stuck: +keep.stalledTimer.toFixed(1) });
    lastHit = '';
  }
  return { rows, laps: keep.lap, phase: d.phase, best: keep.bestLap };
});
console.log(`${'t'.padStart(6)}${'kmh'.padStart(5)}${'idx'.padStart(5)}${'lat'.padStart(6)}${'half'.padStart(5)}${'thr'.padStart(5)}${'brk'.padStart(5)}${'str'.padStart(6)}${'slip'.padStart(5)}${'whl'.padStart(5)}${'yaw'.padStart(5)}${'latF'.padStart(6)}${'lap'.padStart(4)}${'cp'.padStart(3)}${'stuck'.padStart(6)}  hit`);
for (const r of out.rows) {
  console.log(`${String(r.t).padStart(6)}${String(r.kmh).padStart(5)}${String(r.idx).padStart(5)}${String(r.lat).padStart(6)}${String(r.half).padStart(5)}${String(r.thr).padStart(5)}${String(r.brk).padStart(5)}${String(r.str).padStart(6)}${String(r.slip).padStart(5)}${String(r.wheel).padStart(5)}${String(r.yaw).padStart(5)}${String(r.lf).padStart(6)}${String(r.lap).padStart(4)}${String(r.cp).padStart(3)}${String(r.stuck).padStart(6)}  ${r.hit}`);
}
console.log('laps', out.laps, 'phase', out.phase, 'best', out.best);
await b.close();
