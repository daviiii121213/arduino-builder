// Runs the race headlessly for a while, then photographs the whole layout
// from above with every car on it, so the failure can simply be looked at.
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
await p.keyboard.type('A');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(800);
const seconds = Number(process.argv[2] ?? 25);
console.log(JSON.stringify(await p.evaluate((secs) => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director, w = sc.world;
  const input = { throttle: 0, brake: 0, steer: 0, autoGearbox: true, assist: true };
  for (let i = 0; i < 120 * secs; i++) d.update(1 / 120, input);
  // Park the camera above the middle of the layout and widen right out.
  const r = d.track.route;
  let cx = 0, cy = 0;
  for (let i = 0; i < r.count; i++) { cx += r.x[i]; cy += r.y[i]; }
  w.camera.x = cx / r.count; w.camera.y = cy / r.count;
  w.camera.zoom = 0.3;
  w.camera.shakeAmount = 0;
  return d.entrants.map(e => ({ n: e.name.slice(0, 12), idx: e.sampleIndex,
    kmh: Math.round(e.car.speedKmh), x: Math.round(e.car.x), y: Math.round(e.car.y),
    lat: Math.round(Math.abs(e.car.lateralG * 100) / 100), onRoad: e.car.surface?.onRoad,
    surf: e.car.surface?.surface, body: +e.car.condition.body.toFixed(2) }));
}, seconds), null, 1));
await p.waitForTimeout(400);
await p.screenshot({ path: '/tmp/claude-0/s/108850081537/scratchpad/40-aerial.png' });
await b.close();
