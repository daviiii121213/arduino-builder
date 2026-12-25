// Walks the interface and photographs each screen.
import { chromium } from 'playwright';
const SHOT = '/tmp/claude-0/s/108850081537/scratchpad';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
const errs = [];
p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 200) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 60) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck at ' + await stack()); };
const shot = async (n) => { await p.waitForTimeout(400); await p.screenshot({ path: `${SHOT}/s-${n}.png` }); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('CLAUDE');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await shot('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub'); await shot('hub');
// Give the career some money so the garage has something to show.
await p.evaluate(() => { window.__game.profile.money = 180000; });
await key('KeyG'); await waitFor('garage');
for (const name of ['cars', 'workshop', 'upgrades', 'style', 'history', 'dealer']) {
  await shot('garage-' + name);
  await key('KeyE');
}
await key('Escape'); await waitFor('hub');
await key('KeyX'); await waitFor('extras');
for (const name of ['records', 'stats', 'achievements', 'gallery', 'credits']) {
  await shot('extras-' + name);
  await key('KeyE');
}
await key('Escape'); await waitFor('hub');
await key('Escape'); await waitFor('settings');
for (const name of ['audio', 'video', 'gameplay', 'controls']) {
  await shot('settings-' + name);
  await key('KeyE');
}
await key('Escape'); await waitFor('hub');
await key('Enter'); await waitFor('brief'); await shot('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(1500);
// Let an AI drive so the race reaches a real finish.
await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director, M = window.__mods;
  const auto = new M.AiDriver(d.player.car, M.personality('smooth', new M.Rng('shots')), 'medium', d.track, 'shots');
  auto.sampleIndex = d.player.sampleIndex;
  d.setAutopilot(auto);
});
await p.waitForTimeout(12000); await shot('race');
await p.keyboard.press('Escape'); await p.waitForTimeout(600); await shot('pause');
await p.keyboard.press('Escape'); await p.waitForTimeout(600);
// Fast-forward to the end of the race.
await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director;
  let n = 0;
  while (d.phase !== 'finished' && n < 120 * 60 * 6) { d.update(1 / 120, null); n++; }
});
await waitFor('results', 40); await shot('results');
console.log('errors:', errs.slice(0, 6).join('\n') || 'none');
await b.close();
