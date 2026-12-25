import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 60) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck'); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('Q');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub'); await key('Enter'); await waitFor('brief'); await key('Enter'); await waitFor('race');
await p.waitForTimeout(600);
console.log(await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director;
  const ai = d.entrants[1].ai;
  const car = d.entrants[1].car;
  const p2 = car.physics;
  const r = d.track.route;
  const rows = [];
  for (let i = 14; i <= 44; i += 2) {
    const c = Math.abs(r.curvature[i]);
    rows.push(`${String(i).padStart(3)} R=${String(c > 1e-6 ? Math.round(1/c) : 9999).padStart(5)}  profile=${(ai.speeds[i]*3.6).toFixed(0).padStart(4)} km/h  line=${Math.round(ai.line[i])}`);
  }
  return `brakeForce=${p2.brakeForce} grip=${p2.gripFront}/${p2.gripRear} mass=${p2.mass} tyres=${car.compound} cond=${car.condition.tyres.toFixed(2)}\n` + rows.join('\n');
}));
await b.close();
