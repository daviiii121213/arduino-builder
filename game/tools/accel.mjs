// Can a car accelerate in the world at all? Isolates the surface, the
// collisions and the AI from one another.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const key = async (k, n = 1, w = 150) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(w); } };
const stack = () => p.evaluate(() => window.__game?.stack?.map(s => s.id).join('>'));
const waitFor = async (id, l = 60) => { for (let i = 0; i < l; i++) { if ((await stack()).endsWith(id)) return; await p.waitForTimeout(500); } throw new Error('stuck at ' + await stack()); };
await key('Enter'); await waitFor('newgame');
await p.keyboard.type('X');
for (let i = 0; i < 4; i++) { await key('Enter'); await p.waitForTimeout(700); }
await waitFor('story');
await p.keyboard.down('Escape'); await p.waitForTimeout(1800); await p.keyboard.up('Escape');
await waitFor('hub');
await key('Enter'); await waitFor('brief');
await key('Enter'); await waitFor('race');
await p.waitForTimeout(800);
console.log(JSON.stringify(await p.evaluate(() => {
  const g = window.__game, sc = g.stack[g.stack.length - 1], d = sc.director, w = sc.world;
  const car = d.entrants[1].car;
  const r = d.track.route;
  // Put it on the centreline, pointing the right way, with nothing near it.
  const i = 20;
  car.recoverTo(r.x[i], r.y[i], r.heading[i]);
  const surf = w.city.sampleSurface(car.x, car.y);
  const env = { wetness: w.env.wetnessAt(car.x, car.y), grip: w.env.params.grip,
    wearScale: w.wearScale, surf: { onRoad: surf.onRoad, surface: surf.surface, lateral: Math.round(surf.lateral), half: Math.round(surf.half) } };
  const input = { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false, autoGearbox: true, assist: false };
  const rows = [];
  // Physics alone, no world: step the car directly.
  // (a) the car on its own, with the surface it is standing on
  for (let step = 0; step < 120 * 8; step++) {
    const sm = w.city.sampleSurface(car.x, car.y);
    car.step(1 / 120, input, { surface: sm.surface, onRoad: sm.onRoad, wetness: 0,
      weatherGrip: 1, bumpiness: sm.bumpiness, crosswind: 0, gradient: 0, wearScale: 1 });
    if (step % 120 === 0) rows.push({ t: step / 120, kmh: Math.round(car.speedKmh), gear: car.gear,
      rpm: Math.round(car.rpm), surf: sm.surface, onRoad: sm.onRoad });
  }
  // (b) the same car, but with static collisions applied as the game does
  const car2 = d.entrants[2].car;
  car2.recoverTo(r.x[60], r.y[60], r.heading[60]);
  const rows2 = [];
  for (let step = 0; step < 120 * 8; step++) {
    const sm = w.city.sampleSurface(car2.x, car2.y);
    car2.step(1 / 120, input, { surface: sm.surface, onRoad: sm.onRoad, wetness: 0,
      weatherGrip: 1, bumpiness: sm.bumpiness, crosswind: 0, gradient: 0, wearScale: 1 });
    w.collisions.resolveStatic(car2, sm);
    if (step % 120 === 0) rows2.push({ t: step / 120, kmh: Math.round(car2.speedKmh),
      surf: sm.surface, onRoad: sm.onRoad, lat: Math.round(sm.lateral), half: Math.round(sm.half) });
  }
  return { env, rows, rows2 };
}), null, 1));
await b.close();
