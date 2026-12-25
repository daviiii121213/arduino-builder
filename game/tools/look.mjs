// Drops straight into a race and takes a few pictures of it.
import { chromium } from 'playwright';
const SHOT = '/tmp/claude-0/s/108850081537/scratchpad';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 40) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(400); } throw new Error('stuck at ' + await stack()); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('T');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
const shots = process.argv.slice(2);
if (shots.includes('garage')) {
  await p.keyboard.press('KeyG'); await waitFor('garage'); await p.waitForTimeout(800);
  for (let i = 0; i < 6; i++) { await p.screenshot({ path: `${SHOT}/g${i}.png` }); await key('KeyE'); await p.waitForTimeout(500); }
  await b.close(); process.exit(0);
}
await key('Enter'); await waitFor('brief'); await p.waitForTimeout(600);
await p.screenshot({ path: `${SHOT}/20-brief.png` });
await key('Enter'); await waitFor('race'); await p.waitForTimeout(5000);
await p.keyboard.down('KeyW');
await p.waitForTimeout(4000); await p.screenshot({ path: `${SHOT}/21-race.png` });
await p.waitForTimeout(6000); await p.screenshot({ path: `${SHOT}/22-race.png` });
await p.keyboard.up('KeyW');
await b.close();
