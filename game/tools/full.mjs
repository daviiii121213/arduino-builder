// Runs a whole event on autopilot and reports what the career did with it.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
const errs = [];
p.on('pageerror', e => errs.push(e.message + ' | ' + (e.stack || '').split('\n')[1]));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 60) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck at ' + await stack()); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('AUTO');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
const before = await p.evaluate(() => ({ money: window.__game.profile.money, day: window.__game.profile.day }));
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(1200);
// Hand the player's car to an AI driver and run the simulation hard.
const ok = await p.evaluate(async () => {
  const g = window.__game;
  const sc = g.stack[g.stack.length - 1];
  const d = sc.director;
  const mod = window.__raceMod;
  const pl = d.player;
  const { AiDriver, personality } = sc.constructor.__ai ?? {};
  if (!d.entrants[1]?.ai) return 'no ai to copy';
  const proto = Object.getPrototypeOf(d.entrants[1].ai);
  const ai = Object.create(proto);
  Object.assign(ai, d.entrants[1].ai);
  ai.car = pl.car;
  ai.sampleIndex = pl.sampleIndex;
  ai.reactionBuffer = [];
  ai.input = { ...d.entrants[1].ai.input };
  ai.speeds = ai.buildProfile(0, 1);
  d.setAutopilot(ai);
  void mod; void AiDriver; void personality;
  return 'ok';
});
console.log('autopilot:', ok);
const t0 = Date.now();
let last = null;
while (Date.now() - t0 < 180000) {
  await p.waitForTimeout(2000);
  const now = await stack();
  if (now.endsWith('results')) break;
  last = await p.evaluate(() => {
    const g = window.__game; const sc = g.stack[g.stack.length - 1];
    const d = sc.director; if (!d) return null;
    const pl = d.player;
    return { phase: d.phase, clock: +d.clock.toFixed(1), lap: pl.lap, pos: pl.position,
      brake: pl.car.brakePercent, tyres: +pl.car.condition.tyres.toFixed(3),
      fuel: +pl.car.condition.fuel.toFixed(1), kmh: Math.round(pl.car.speedKmh),
      gear: pl.car.gear, shifts: pl.car.shiftCount ?? 0, fps: Math.round(g.framesPerSecond) };
  });
  if (last) process.stdout.write(`\r${JSON.stringify(last)}          `);
}
console.log('\nfinal scene:', await stack());
const after = await p.evaluate(() => {
  const g = window.__game; const sc = g.stack[g.stack.length - 1];
  const pr = g.profile;
  const car = pr.cars[0];
  return { scene: sc.id, money: pr.money, day: pr.day, medals: pr.stats.medals,
    outcome: sc.outcome, summary: sc.summary ? { prize: sc.summary.prize, net: sc.summary.net, newMedal: sc.summary.newMedal } : null,
    car: { brake: car.brakePercent, tyres: +car.condition.tyres.toFixed(3), fuel: +car.condition.fuel.toFixed(1),
      engine: +car.condition.engine.toFixed(3), body: +car.condition.body.toFixed(3), km: Math.round(car.distance / 1000) },
    events: Object.values(pr.events).map(e => `${e.eventId} ${e.medal} P${e.bestPosition}`),
    unlocked: pr.unlockedEvents.length };
});
console.log(JSON.stringify({ before, after }, null, 1));
await p.screenshot({ path: '/tmp/claude-0/s/108850081537/scratchpad/30-results.png' });
console.log('errors:', errs.slice(0, 5).join('\n') || 'none');
await b.close();
