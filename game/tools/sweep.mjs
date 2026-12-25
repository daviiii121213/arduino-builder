// Runs every event, in a headless simulation of the real race, and reports
// whether the field can actually complete it.
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const only = process.argv[2] ? process.argv[2].split(',') : null;
await p.evaluate((v) => { window.__verbose = v; }, !!process.env.VERBOSE);
const rows = await p.evaluate((only) => {
  const g = window.__game, M = window.__mods;
  const out = [];
  for (const ev of M.EVENTS) {
    if (only && !only.includes(ev.id)) continue;
    try {
      const track = M.getTrackRoute(g.city, ev.trackId);
      if (!track) { out.push({ id: ev.id, error: 'layout could not be built' }); continue; }
      const seed = `sweep:${ev.id}`;
      const weather = M.pickWeather(new M.Rng(seed + 'w'), ev.weather);
      const world = new M.DriveWorld(g, { seed, weather, hour: ev.hour ?? 12,
        traffic: ev.traffic ?? 0.5, dynamicWeather: false });
      world.wearScale = 1.6;
      // A car matched to the event, so the sweep tests the event, not a car.
      const want = (ev.requirements?.minIndex ?? 200) + 60;
      let def = M.vehicles.VEHICLES[0];
      for (const v of M.vehicles.VEHICLES) {
        if (ev.requirements?.classes && !ev.requirements.classes.includes(v.class)) continue;
        if (Math.abs(M.vehicles.performanceIndex(v.physics) - want)
          < Math.abs(M.vehicles.performanceIndex(def.physics) - want)) def = v;
      }
      const owned = M.profile.makeOwnedCar(def.id, 'g_lockup', 'bought', 1, 0);
      const playerCar = world.makeCar(1, owned, 'TEST');
      playerCar.isPlayer = true;
      const field = M.buildField({ event: ev, track, difficulty: 'medium',
        playerIndex: M.profile.carIndex(owned), seed,
        wetness: world.env.averageWetness, looseShare: track.looseShare }, playerCar, 'TEST');
      const d = new M.RaceDirector({ event: ev, track, laps: ev.laps ?? 1,
        difficulty: 'medium', category: ev.category, parIndex: M.profile.carIndex(owned) }, world);
      d.stage(field);
      // The player is driven by a copy of a rival's brain, so every entrant
      // is exercised and the event is judged on its own merits.
      const auto = new M.AiDriver(playerCar,
        M.personality('balanced', new M.Rng(seed + 'p')), 'medium', track, seed + 'a');
      auto.sampleIndex = d.player.sampleIndex;
      d.setAutopilot(auto);
      const budget = 120 * 60 * 30;
      let steps = 0;
      const diary = [];
      while (d.phase !== 'finished' && steps < budget) {
        d.update(1 / 120, null);
        steps++;
        if (window.__verbose && steps % (120 * 15) === 0) {
          const e = d.player ?? d.entrants[0];
          diary.push(`${Math.round(d.clock)}s idx${e.sampleIndex} lap${e.lap} cp${e.nextCheckpoint} ` +
            `${Math.round(e.car.speedKmh)}km/h lat${Math.round(M.lateralOffset(track.route, e.sampleIndex, e.car.x, e.car.y))} ` +
            `half${Math.round(track.route.half[e.sampleIndex])} rec${e.recoveries} stuck${e.stalledTimer.toFixed(1)}`);
        }
      }
      if (window.__verbose) out.diary = diary;
      const st = d.standings();
      if (window.__verbose) out.push({ id: ev.id, diary });
      out.push({ id: ev.id, laps: ev.laps, phase: d.phase, clock: Math.round(d.clock),
        finished: st.filter(e => e.finished && !e.dnf).length, of: st.length,
        lapsDone: st.map(e => e.lap).join(''),
        winner: Math.round(st[0].totalTime), fastest: +d.fastestLap.toFixed(2),
        medal: d.evaluateMedal(), pits: st.reduce((a, e) => a + e.pitStops, 0),
        recoveries: st.reduce((a, e) => a + e.recoveries, 0),
        par: Math.round(M.parEventTime(track, M.profile.carIndex(owned), ev.laps ?? 1)) });
      world.dispose();
    } catch (err) { out.push({ id: ev.id, error: String(err && err.message || err).slice(0, 90) }); }
  }
  return out;
}, only);
const pad = (v, n) => String(v).padStart(n);
console.log(`${'event'.padEnd(20)}${pad('laps',5)}${pad('phase',10)}${pad('clock',6)}${pad('fin',5)}${pad('lapsDone',10)}${pad('win',6)}${pad('fast',7)}${pad('par',6)}${pad('pit',4)}${pad('rec',5)}  medal`);
for (const r of rows) {
  if (r.diary) { console.log(r.id); r.diary.forEach(l => console.log('   ' + l)); continue; }
  if (r.error) { console.log(`${r.id.padEnd(20)}  ERROR ${r.error}`); continue; }
  console.log(`${r.id.padEnd(20)}${pad(r.laps,5)}${pad(r.phase,10)}${pad(r.clock,6)}${pad(r.finished + '/' + r.of,5)}${pad(r.lapsDone,10)}${pad(r.winner,6)}${pad(r.fastest,7)}${pad(r.par,6)}${pad(r.pits,4)}${pad(r.recoveries,5)}  ${r.medal}`);
}
console.log('errors:', errs.slice(0, 5).join(' | ') || 'none');
await b.close();
