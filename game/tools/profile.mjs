// Where the frame time goes, measured in the real browser.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, limit = 40) => {
  for (let i = 0; i < limit; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(400); }
  throw new Error('stuck at ' + await stack());
};
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('T');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(2000);
const out = await p.evaluate(async () => {
  const g = window.__game;
  const sc = g.stack[g.stack.length - 1];
  const d = sc.director, w = sc.world, r = g.renderer;
  const time = (label, fn, n = 20) => {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) fn();
    return [label, +((performance.now() - t0) / n).toFixed(2)];
  };
  const rows = [];
  rows.push(time('director.update', () => d.update(1 / 120, { throttle: 1, brake: 0, steer: 0 })));
  rows.push(time('world.step', () => w.step(1 / 120, { throttle: 1, brake: 0, steer: 0 })));
  rows.push(time('world.draw', () => { r.beginFrame(); w.draw(r, {}); }, 3));
  const wr = w.renderer ?? w.worldRenderer ?? w.view;
  if (wr) {
    const cam = w.camera, env = w.env;
    const view = { x: cam.x - 256 / cam.zoom, y: cam.y - 144 / cam.zoom, w: 512 / cam.zoom, h: 288 / cam.zoom };
    rows.push(time('  ground', () => { r.beginFrame(); wr.drawGround(r, view); }, 3));
    rows.push(time('  roads', () => { r.beginFrame(); wr.drawRoads(r, view, env); }, 3));
    rows.push(time('  props', () => { wr.layers.length = 0; wr.collectProps(view, env); }, 3));
    rows.push(time('  buildings', () => { wr.layers.length = 0; wr.collectBuildings(view, env); }, 3));
    rows.push(time('  layerDraw', () => { for (const l of wr.layers) l.draw(r); }, 3));
    rows.push(time('  lighting', () => wr.drawLighting(r, env, 2), 3));
    rows.push(time('  weather', () => wr.drawWeather(r, env, 2), 3));
    rows.push(time('  grade', () => wr.drawGrade(r, env, 2, {}), 3));
    rows.push(time('  collectTraffic', () => { wr.layers.length = 0; wr.collectTraffic(w.traffic, env); }, 3));
    rows.push(time('  collectCars', () => { wr.layers.length = 0; wr.collectCars(w.cars, env); }, 3));
    rows.push(time('  drawTrafficLayers', () => { wr.layers.length = 0; wr.collectTraffic(w.traffic, env); for (const l of wr.layers) l.draw(r); }, 3));
    rows.push(time('  drawCarLayers', () => { wr.layers.length = 0; wr.collectCars(w.cars, env); for (const l of wr.layers) l.draw(r); }, 3));
  } else rows.push(['no world renderer handle', 0]);
  rows.push(time('traffic', () => w.traffic.update(1 / 120, w.player)));
  rows.push(time('env', () => w.env.update(1 / 120)));
  rows.push(time('particles', () => w.particles.update(1 / 120)));
  rows.push(time('sense x8', () => { for (const e of d.entrants) d.sense(e); }));


  return { rows, traffic: w.traffic.list.length, cars: w.cars.length, parts: w.particles.count,
    };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
