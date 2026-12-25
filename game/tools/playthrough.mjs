// A whole career in one run: start, race, collect the money, service the
// car, buy an upgrade, save, reload and check it all came back.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
const errs = [];
p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 200) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 80) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck at ' + await stack()); };
const step = (name, v) => console.log(`${name.padEnd(26)} ${JSON.stringify(v)}`);

await key('Enter'); await waitFor('newgame');
await p.keyboard.type('CAREER');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
step('new career', await p.evaluate(() => {
  const pr = window.__game.profile;
  return { name: pr.name, money: pr.money, cars: pr.cars.length, day: pr.day,
    brakes: pr.cars[0].brakePercent, rust: +pr.cars[0].blemish.rust.toFixed(2) };
}));

// --- race it -------------------------------------------------------------
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(1200);
await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director, M = window.__mods;
  const auto = new M.AiDriver(d.player.car, M.personality('smooth', new M.Rng('run')), 'medium', d.track, 'run');
  auto.sampleIndex = d.player.sampleIndex;
  d.setAutopilot(auto);
  let n = 0;
  while (d.phase !== 'finished' && n < 120 * 60 * 8) { d.update(1 / 120, null); n++; }
});
await waitFor('results', 60);
const after = await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], pr = g.profile, c = pr.cars[0];
  return { pos: sc.outcome.position, medal: sc.outcome.medal, prize: sc.summary.prize,
    money: pr.money, races: pr.stats.racesEntered, day: pr.day,
    brakes: c.brakePercent, tyres: +c.condition.tyres.toFixed(2), fuel: +c.condition.fuel.toFixed(1),
    unlocked: pr.unlockedEvents.length, km: Math.round(c.distance / 1000) };
});
step('after the race', after);

// --- spend the money -----------------------------------------------------
await key('Enter'); await waitFor('hub');
await key('KeyG'); await waitFor('garage');
await key('KeyE');                       // workshop
await key('Enter'); await p.waitForTimeout(400);  // refuel
await key('KeyS', 2); await key('Enter'); await p.waitForTimeout(500); // rebuild brakes
const serviced = await p.evaluate(() => {
  const c = window.__game.profile.cars[0];
  return { money: window.__game.profile.money, brakes: c.brakePercent, fuel: +c.condition.fuel.toFixed(1),
    repairsPaid: window.__game.profile.stats.repairsPaid };
});
step('after the workshop', serviced);

await key('KeyE'); await p.waitForTimeout(300);   // upgrades
await key('Enter'); await p.waitForTimeout(300);
await key('Enter'); await p.waitForTimeout(600);  // confirm the prompt
const upgraded = await p.evaluate(() => {
  const g = window.__game, c = g.profile.cars[0], M = window.__mods;
  return { money: g.profile.money, upgrades: c.upgrades, index: M.profile.carIndex(c) };
});
step('after an upgrade', upgraded);

// --- save, reload, compare ----------------------------------------------
await key('Escape'); await waitFor('hub');
const before = await p.evaluate(() => {
  const g = window.__game;
  g.save(g.slot);
  const c = g.profile.cars[0];
  return { money: g.profile.money, day: g.profile.day, brakes: c.brakePercent,
    tyres: +c.condition.tyres.toFixed(3), upgrades: JSON.stringify(c.upgrades),
    km: Math.round(c.distance), medals: JSON.stringify(g.profile.stats.medals) };
});
await p.reload();
await p.waitForTimeout(9000);
await key('Enter'); await waitFor('hub', 60);
const reloaded = await p.evaluate(() => {
  const g = window.__game, c = g.profile.cars[0];
  return { money: g.profile.money, day: g.profile.day, brakes: c.brakePercent,
    tyres: +c.condition.tyres.toFixed(3), upgrades: JSON.stringify(c.upgrades),
    km: Math.round(c.distance), medals: JSON.stringify(g.profile.stats.medals) };
});
step('before the reload', before);
step('after the reload', reloaded);
const same = JSON.stringify(before) === JSON.stringify(reloaded);
console.log(same ? 'SAVE/LOAD: identical' : 'SAVE/LOAD: MISMATCH');
console.log('errors:', errs.slice(0, 6).join('\n') || 'none');
await b.close();
