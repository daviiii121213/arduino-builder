// Watches a whole field race, to see whether an event can actually finish.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 60) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck at ' + await stack()); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('F');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(1000);
// Run the clock fast so a three-lap race fits in a test: step the scene
// directly rather than waiting for real time.
const report = await p.evaluate(async () => {
  const g = window.__game;
  const sc = g.stack[g.stack.length - 1];
  const d = sc.director;
  const input = { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false,
    shiftUp: false, shiftDown: false, autoGearbox: true, assist: true };
  const log = [];
  const dt = 1 / 120;
  for (let step = 0; step < 120 * 240; step++) {
    d.update(dt, input);
    if (step % (120 * 20) === 0) {
      log.push({ t: +d.clock.toFixed(0), phase: d.phase,
        laps: d.entrants.map(e => e.lap).join(''),
        stuck: d.entrants.map(e => Math.round(e.stalledTimer)).join(','),
        kmh: d.entrants.map(e => Math.round(e.car.speedKmh)).join(',') });
    }
    if (d.phase === 'finished') break;
  }
  return { log, phase: d.phase, clock: +d.clock.toFixed(1),
    results: d.standings().map(e => ({ p: e.position, n: e.name.slice(0, 14), lap: e.lap,
      t: +e.finishTime.toFixed(1), best: +e.bestLap.toFixed(2), dnf: e.dnf,
      stops: e.pitStops, brake: e.car.brakePercent, tyres: +e.car.condition.tyres.toFixed(2),
      fuel: +e.car.condition.fuel.toFixed(1), rec: e.recoveries })),
    fastest: +d.fastestLap.toFixed(2), medal: d.evaluateMedal() };
});
console.log(JSON.stringify(report, null, 1));
console.log('errors:', errs.slice(0, 4).join('\n') || 'none');
await b.close();
