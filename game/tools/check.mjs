import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 220) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 60) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck at ' + await stack()); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('CHK');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
await p.evaluate(() => { window.__game.profile.money = 90000; });
await key('KeyG'); await waitFor('garage');
await key('KeyE');
console.log('workshop row/tab', await p.evaluate(() => { const s = window.__game.stack.at(-1); return [s.tab, s.row]; }));
await key('KeyS', 2);
console.log('row after S,S', await p.evaluate(() => window.__game.stack.at(-1).row));
await key('Enter');
console.log('after brakes', await p.evaluate(() => {
  const g = window.__game, c = g.profile.cars[0];
  return { brakes: c.brakePercent, money: g.profile.money };
}));
await key('KeyE'); await key('Enter'); await p.waitForTimeout(300); await key('Enter');
console.log('after upgrade', await p.evaluate(() => {
  const g = window.__game, c = g.profile.cars[0];
  return { upgrades: c.upgrades, money: g.profile.money };
}));
await key('Escape'); await waitFor('hub');
await p.evaluate(() => window.__game.save(window.__game.slot));
console.log('slots before reload', await p.evaluate(() => window.__mods.profile ? null : null) ?? 'n/a');
await p.reload(); await p.waitForTimeout(9000);
console.log('menu state', await p.evaluate(() => {
  const g = window.__game, s = g.stack.at(-1);
  return { scene: s.id, index: s.index, entries: s.entries?.map(e => e.id) };
}));
await key('Enter'); await p.waitForTimeout(2500);
console.log('after continue', await p.evaluate(() => {
  const g = window.__game;
  return { stack: g.stack.map(s => s.id).join('>'), name: g.profile?.name, money: g.profile?.money };
}));
await b.close();
