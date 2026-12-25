// Drives the first event in a real browser and reports what happened.
import { chromium } from 'playwright';
const SHOT = '/tmp/claude-0/s/108850081537/scratchpad';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(1, 4).join('\n')));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
// New career. Driven by what is actually on screen rather than by timing.
const waitFor = async (id, limit = 40) => {
  for (let i = 0; i < limit; i++) {
    if ((await stack()).endsWith(id)) return true;
    await p.waitForTimeout(400);
  }
  throw new Error(`never reached ${id}, stuck at ${await stack()}`);
};
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('TESTER'); await p.waitForTimeout(300);
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
console.log('at hub:', await stack());
await key('Enter'); await waitFor('brief');
console.log('at brief:', await stack());
await p.screenshot({ path: `${SHOT}/10-brief.png` });
await key('Enter'); await waitFor('race');
await p.waitForTimeout(1500);
console.log('at race:', await stack());
await p.screenshot({ path: `${SHOT}/11-countdown.png` });
// Drive: throttle, with a bit of steering and the odd brake.
await p.keyboard.down('KeyW');
await p.waitForTimeout(3500);
await p.screenshot({ path: `${SHOT}/12-racing.png` });
for (let i = 0; i < 6; i++) {
  await p.keyboard.down(i % 2 ? 'KeyA' : 'KeyD'); await p.waitForTimeout(500);
  await p.keyboard.up(i % 2 ? 'KeyA' : 'KeyD'); await p.waitForTimeout(400);
}
await p.keyboard.up('KeyW');
await p.keyboard.down('KeyS'); await p.waitForTimeout(1800); await p.keyboard.up('KeyS');
await p.screenshot({ path: `${SHOT}/13-braking.png` });
const info = await p.evaluate(() => {
  const g = window.__game;
  const sc = g.stack[g.stack.length - 1];
  const d = sc.director; const w = sc.world;
  if (!d) return { scene: sc.id };
  return {
    scene: sc.id, phase: d.phase, clock: +d.clock.toFixed(1),
    entrants: d.entrants.map(e => ({
      name: e.name, pos: e.position, lap: e.lap, cp: e.nextCheckpoint,
      kmh: +(e.car.speedKmh).toFixed(0), gear: e.car.gear, gears: e.car.gearCount,
      brakePct: e.car.brakePercent, tyres: +(e.car.condition.tyres).toFixed(3),
      fuel: +(e.car.condition.fuel).toFixed(1), progress: Math.round(e.totalProgress),
      stuck: +(e.stalledTimer).toFixed(1),
    })),
    trackLen: Math.round(d.track.lengthM), checkpoints: d.track.checkpoints.length,
    problems: d.track.problems, traffic: w.traffic.list.length, particles: w.particles.count,
    weather: w.env.weather, hour: +w.env.hour.toFixed(1), fps: Math.round(g.framesPerSecond),
  };
});
console.log(JSON.stringify(info, null, 1));
console.log('errors:', errs.slice(0, 6).join('\n') || 'none');
await b.close();
