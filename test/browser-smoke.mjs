/**
 * Optional end-to-end smoke test: drives the real game in a real browser.
 *
 *   npm i -D playwright            # not a default dependency
 *   npm run dev                    # in another shell
 *   node test/browser-smoke.mjs
 *
 * Set PW_CHROMIUM to use a Chromium that is already on the machine.
 */
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const URL = process.env.GAME_URL ?? 'http://localhost:5173/';
// This machine ships a Chromium of its own; a fresh checkout (or CI) uses the
// one Playwright downloads, so the path is only passed when it is really there.
const BINARY = process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium';
const launchOptions = {
  args: ['--no-sandbox'],
  ...(BINARY && existsSync(BINARY) ? { executablePath: BINARY } : {}),
};

let failures = 0;
const check = (name, cond, detail = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}${detail ? ` -> ${detail}` : ''}`);
  }
};

const browser = await chromium.launch(launchOptions);
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
});

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);

const state = () => page.evaluate(() => window.__game.menuState());
const cars = () => page.evaluate(() => window.__game.carsDebug());
const player = async () => (await cars()).find((c) => c.isPlayer);
const press = async (key, times = 1) => {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(70);
  }
};
/** Main menu rows, in order, so the tests never hard-code an index. */
const MAIN = { play: 0, practice: 1, competition: 2, tournament: 3, settings: 4 };

/**
 * Leaves whatever is on screen the way a player would: skip a podium scene,
 * pause a running race, then pick RETURN TO MAIN MENU.
 */
const quitToMenu = async () => {
  for (let guard = 0; guard < 10; guard++) {
    const s = await state();
    if (s.mode === 'menu') return;
    if (s.mode === 'victory') {
      await press('Enter');
    } else if (s.mode === 'race') {
      await press('Escape');
    } else if (s.screen !== 'pause') {
      await press('Escape');
    } else {
      await moveTo(1);
      await press('Enter');
    }
  }
  throw new Error('could not get back to the main menu');
};

/** Walks a selection screen's cursor to a wanted row. */
const moveTo = async (want) => {
  for (let guard = 0; guard < 12; guard++) {
    const s = await state();
    if (s.index === want) return;
    await press('ArrowDown');
  }
  throw new Error(`could not reach row ${want}`);
};

console.log('\nboot');
check('canvas has a low-res pixel buffer', await page.evaluate(() => {
  const c = document.querySelector('canvas');
  return c.width > 200 && c.width < window.innerWidth;
}));
const boot = await state();
check('the game opens on the main menu', boot.mode === 'menu' && boot.screen === 'main', JSON.stringify(boot));
check('an attract race runs behind the menu', (await cars()).length === 6);

console.log('\nsettings');
await moveTo(MAIN.settings);
await press('Enter');
check('settings opens', (await state()).screen === 'settings');
await press('Enter');
check('controls page opens', (await state()).screen === 'controls');
await press('Escape');
// Settings rows: controls, steering, sound, language, how to play, back.
await moveTo(1);
await press('Enter');
check('the steering page opens', (await state()).screen === 'steering');
await press('Escape');
await moveTo(2);
await press('Enter');
check('sound page opens', (await state()).screen === 'sound');
await press('ArrowLeft', 3);
await press('Escape');
await moveTo(4);
await press('Enter');
check('how to play opens', (await state()).screen === 'howto');
await press('Escape');
await press('Escape');
check('back reaches the main menu', (await state()).screen === 'main');

console.log('\nlanguage');
await moveTo(MAIN.settings);
await press('Enter');                       // settings
await moveTo(3);
await press('Enter');                       // language
check('language screen opens', (await state()).screen === 'language');
await moveTo(1);
await press('Enter');                       // Portuguese
check('portuguese is applied', (await state()).language === 'pt', JSON.stringify(await state()));
check('the menu stays usable in portuguese', (await state()).screen === 'settings');
await moveTo(0);
await press('Enter');                       // controls, now translated
check('a translated page opens', (await state()).screen === 'controls');
await press('Escape');
await moveTo(3);                            // the language row, now in Portuguese
await press('Enter');
await moveTo(0);
await press('Enter');                       // back to english
check('english can be restored', (await state()).language === 'en');
await press('Escape');
check('settings closes back to the main menu', (await state()).screen === 'main');

console.log('\nrace setup');
await moveTo(MAIN.play);
await press('Enter');
check('play opens car select', (await state()).screen === 'car');
await moveTo(5);
check('the sixth car can be picked', (await state()).car === 5);
await press('Enter');
check('car select leads to circuit select', (await state()).screen === 'track');
await moveTo(2);
await press('Enter');
check('circuit select leads to conditions', (await state()).screen === 'weather' && (await state()).track === 2);
await moveTo(1);
await press('Enter');
check('conditions lead to the race setup screen', (await state()).screen === 'setup', (await state()).screen);

console.log('\nrace setup');
await moveTo(0);
const beforeField = (await state()).opponents;
await press('ArrowLeft');
check('the field size can be trimmed', (await state()).opponents === beforeField - 1, JSON.stringify(await state()));
await press('ArrowRight');
await moveTo(1);
await press('ArrowLeft', 3);
check('difficulty drops to easy', (await state()).difficulty === 0, JSON.stringify(await state()));
await press('ArrowRight');
check('difficulty steps back to normal', (await state()).difficulty === 1);
await moveTo(2);
await press('Enter');
const racing = await state();
check('the race starts', racing.mode === 'race', JSON.stringify(racing));
check('the chosen field size lines up', (await cars()).length === racing.opponents + 1, `${(await cars()).length} cars`);
check('the player drives the car they chose', (await player()).name === 'VULCAN', (await player()).name);

console.log('\nstart sequence');
check('the field is held before the lights go out', racing.released === false, JSON.stringify(racing));
const held = await cars();
check('nobody has moved off the grid', held.every((c) => c.speed === 0), held.map((c) => c.speed).join(','));
await page.keyboard.down('w');
await page.waitForTimeout(900);
const stillHeld = await player();
check('holding the throttle does not jump the start', stillHeld.speed === 0, String(stillHeld.speed));
// Wait out the rest of the sequence.
for (let i = 0; i < 60 && !(await state()).released; i++) await page.waitForTimeout(150);
check('the race is released after the lights', (await state()).released === true);
await page.waitForTimeout(600);
check('the field moves once released', (await player()).speed > 20, String((await player()).speed));
check('the GO banner is still up right after the start', (await state()).startSignal === 'go', JSON.stringify(await state()));
// Coast while the banner runs out, so the driving checks start on the road.
await page.keyboard.up('w');
await page.waitForTimeout(1300);
check('the GO banner clears itself', (await state()).startSignal === 'none', JSON.stringify(await state()));

console.log('\ndriving');
// Fresh grid for the handling checks, so nothing that happened above (a trip
// through the grass, a marshal recovery) can skew them.
await press('r');
await page.evaluate(() => window.__game.releaseStart());
await page.waitForTimeout(200);
const before = await player();
await page.keyboard.down('w');
await page.waitForTimeout(2200);
const moving = await player();
check('W accelerates', moving.speed > 60, String(moving.speed));
check('the car moved', Math.hypot(moving.x - before.x, moving.y - before.y) > 80);

await page.keyboard.down('Shift');
await page.waitForTimeout(1200);
const boosting = await player();
check('SHIFT burns nitro', boosting.nitroActive === true && boosting.nitro < before.nitro, JSON.stringify(boosting));
await page.keyboard.up('Shift');
await page.waitForTimeout(900);
const refilling = await player();
check('nitro refills once released', refilling.nitro > boosting.nitro && !refilling.nitroActive);

await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(600);
await page.keyboard.up('ArrowLeft');
const turned = await player();
check('steering changes the heading', Math.abs(turned.heading - moving.heading) > 0.1);
await page.keyboard.up('w');
const beforeBrake = await player();
await page.keyboard.down('s');
await page.waitForTimeout(1000);
await page.keyboard.up('s');
const braked = await player();
// Compare road speed along the car, since a long enough press ends in reverse.
check('S brakes', braked.forward < beforeBrake.forward, `${braked.forward} < ${beforeBrake.forward}`);

console.log('\ngearbox and brakes');
await press('r');
await page.evaluate(() => window.__game.releaseStart());
await page.waitForTimeout(200);
const idle = await player();
check('the car starts in first gear', idle.gear === 1, JSON.stringify(idle));
check('the box has five or six ratios', idle.gearCount === 5 || idle.gearCount === 6, String(idle.gearCount));
await page.keyboard.down('w');
await page.waitForTimeout(1500);
const pulling = await player();
check('it changes up as the speed builds', pulling.gear > 1, `gear ${pulling.gear} at ${pulling.speed}`);
check('the revs read inside the range', pulling.rpm > 0 && pulling.rpm <= 1, String(pulling.rpm));
await page.keyboard.up('w');
check('brakes are untouched by driving', (await player()).brake === 100, String((await player()).brake));

// Hand it to the AI for a stint so it is genuinely up to speed on the line,
// rather than parked in the grass off the first corner.
await page.evaluate(() => window.__game.autopilot(18));
await page.waitForTimeout(200);
const flying = await player();
check('it works up to a high gear', flying.gear >= 4, `gear ${flying.gear} at ${flying.speed}`);
check('it never selects a gear the box has not got', flying.gear <= flying.gearCount, `${flying.gear}/${flying.gearCount}`);

await page.keyboard.down('s');
await page.waitForTimeout(1600);
await page.keyboard.up('s');
const braked2 = await player();
check('braking wears the brakes', braked2.brake < 100, `${braked2.brake}%`);
check('the brake reading is a whole percent', Number.isInteger(braked2.brake), String(braked2.brake));
check('it changes back down as the car slows', braked2.gear < flying.gear, `${braked2.gear} < ${flying.gear}`);

console.log('\npause menu');
await press('Escape');
const paused = await state();
check('escape opens the pause menu', paused.mode === 'paused' && paused.screen === 'pause', JSON.stringify(paused));
const frozen = await player();
await page.waitForTimeout(500);
const stillFrozen = await player();
check('the race is frozen while paused', frozen.x === stillFrozen.x && frozen.y === stillFrozen.y);
await moveTo(0);
await press('Enter');                       // settings from pause
check('pause opens settings', (await state()).screen === 'settings');
await press('Escape');
check('settings returns to the pause menu', (await state()).screen === 'pause');
await moveTo(2);
await press('Enter');                       // continue
check('continue resumes the race', (await state()).mode === 'race');

console.log('\ntrack recovery');
// Put the car out on the grass and wait for the marshals.
await page.evaluate(() => window.__game.strandPlayer());
await page.keyboard.down('w');
await page.waitForTimeout(400);
let sawOffTrack = false;
let recovered = false;
for (let i = 0; i < 60; i++) {
  const p = await player();
  if (p.offTrack) sawOffTrack = true;
  if (sawOffTrack && !p.offTrack && p.recovery !== 'none') { recovered = true; break; }
  await page.waitForTimeout(150);
}
await page.keyboard.up('w');
check('the car went off the road', sawOffTrack);
check('the marshals put it back on', recovered, JSON.stringify(await player()));

console.log('\nvictory podium');
for (const place of [1, 2, 3]) {
  await page.evaluate((p) => window.__game.showVictory(p), place);
  await page.waitForTimeout(500);
  const s = await state();
  check(`P${place} plays its animation`, s.mode === 'victory' && s.place === place, JSON.stringify(s));
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  check(`P${place} can be skipped`, (await state()).mode !== 'victory');
}

console.log('\nfull races, every circuit and condition');
for (const [track, weather, label] of [[0, 0, 'bayside/sunny'], [1, 1, 'dustbowl/rain'], [2, 2, 'serpentine/night']]) {
  await quitToMenu();
  await page.waitForTimeout(200);
  await moveTo(MAIN.play);
  await press('Enter'); // play
  await press('Enter'); // car
  await moveTo(track);
  await press('Enter');
  await moveTo(weather);
  await press('Enter');
  await moveTo(2);      // setup: START RACE
  await press('Enter');
  const started = await state();
  check(`${label}: race starts on the chosen circuit`, started.mode === 'race' && started.track === track && started.weather === weather, JSON.stringify(started));
  await page.evaluate(() => window.__game.releaseStart());
  const race = await page.evaluate(() => window.__game.simulateRace(500));
  check(`${label}: the whole field finishes`, race.allFinished, JSON.stringify(race));
  check(`${label}: everyone completes 3 laps`, race.laps.every((l) => l === 3), race.laps.join(','));
  check(`${label}: positions are unique`, new Set(race.positions).size === 6, race.positions.join(','));
}

await quitToMenu();
await page.waitForTimeout(200);
check('quitting from the pause menu returns to the main menu', (await state()).mode === 'menu');

console.log('\nfree practice');
await quitToMenu();
await moveTo(MAIN.practice);
await press('Enter');                       // FREE PRACTICE -> car
check('practice opens the car select', (await state()).screen === 'car');
await press('Enter');                       // car -> circuits
check('every circuit is on offer', (await state()).screen === 'track');
await moveTo(2);
await press('Enter');                       // circuit -> conditions
check('then the conditions', (await state()).screen === 'weather');
await press('Enter');                       // straight out on track
await page.waitForTimeout(300);
const prac = await state();
check('practice starts without a setup screen', prac.mode === 'race' && prac.practice === true, JSON.stringify(prac));
check('the player is alone on track', (await cars()).length === 1, String((await cars()).length));
check('there is no flag to run to', prac.laps > 100, String(prac.laps));
await page.evaluate(() => window.__game.releaseStart());
await page.evaluate(() => window.__game.autopilot(90));
await page.waitForTimeout(300);
const timed = await state();
check('laps are timed', timed.bestLap > 5 && timed.lastLap > 5, JSON.stringify({ best: timed.bestLap, last: timed.lastLap }));
check('the best lap is never slower than the last', timed.bestLap <= timed.lastLap + 0.001);
await press('Escape');
check('the pause menu still works in practice', (await state()).mode === 'paused');
await quitToMenu();
check('practice can be left', (await state()).mode === 'menu' && (await state()).practice === false);

console.log('\ncompetition mode');
await quitToMenu();
await moveTo(MAIN.competition);
await press('Enter');                       // COMPETITION -> car select
check('competition opens the car select', (await state()).screen === 'car');
await press('Enter');                       // pick car -> calendar
check('the season calendar opens', (await state()).screen === 'competition');
await press('Enter');                       // start the season
await page.waitForTimeout(300);
let season = await state();
check('round one starts', season.mode === 'race' && season.season === true && season.seasonRound === 1, JSON.stringify(season));
check('round one is three laps', season.laps === 3, String(season.laps));
check('the championship runs a full six-car grid', (await cars()).length === 6);

const seenLaps = [];
for (let round = 1; round <= 3; round++) {
  seenLaps.push((await state()).laps);
  await page.evaluate(() => window.__game.releaseStart());
  await page.evaluate(() => window.__game.simulateRace(700));
  await page.waitForTimeout(400);
  const after = await state();
  if (round < 3) {
    check(`round ${round} ends on the standings`, after.mode === 'standings', JSON.stringify(after));
    check(`round ${round} scored the player`, after.playerPoints > 0, String(after.playerPoints));
    await page.waitForTimeout(500);
    await press('Enter');
    await page.waitForTimeout(400);
    check(`round ${round + 1} starts`, (await state()).mode === 'race' && (await state()).seasonRound === round + 1, JSON.stringify(await state()));
  } else {
    check('the season ends with the champion scene', after.mode === 'victory' && after.seasonDone === true, JSON.stringify(after));
  }
}
check('the rounds run 3, 4 and 6 laps', seenLaps.join(',') === '3,4,6', seenLaps.join(','));

// The champion scene plays out and hands back to the menu.
await page.keyboard.press('Enter');
await page.waitForTimeout(600);
check('the season returns to the main menu', (await state()).mode === 'menu' && (await state()).season === false, JSON.stringify(await state()));

console.log('\nelimination tournament');
await quitToMenu();
await moveTo(MAIN.tournament);
await press('Enter');                       // TOURNAMENT -> car select
check('the tournament opens the car select', (await state()).screen === 'car');
await press('Enter');                       // pick car -> bracket briefing
check('the bracket briefing opens', (await state()).screen === 'tournament');
await press('Enter');                       // enter the tournament
await page.waitForTimeout(300);
let tour = await state();
check('the group stage starts', tour.mode === 'race' && tour.tournament === true && tour.phase === 'group', JSON.stringify(tour));
check('every elimination race is three laps', tour.laps === 3, String(tour.laps));
check('twelve cars are entered', tour.fieldLeft === 12, String(tour.fieldLeft));
check('the player races a group of six', (await cars()).length === 6, String((await cars()).length));

const phases = [];
let eliminated = false;
for (let round = 1; round <= 4; round++) {
  await page.evaluate(() => window.__game.releaseStart());
  await page.evaluate(() => window.__game.simulateRace(700));
  await page.waitForTimeout(500);
  const after = await state();
  phases.push(`${after.phase}:${after.fieldLeft}`);
  if (after.mode === 'victory') {
    check('the final crowns a champion', after.tourChampion.length > 0 && after.fieldLeft === 1, JSON.stringify(after));
    break;
  }
  check(`round ${round} ends on the elimination screen`, after.mode === 'bracket', JSON.stringify(after));
  if (after.playerOut) {
    eliminated = true;
    check('an eliminated player is out of the field', after.fieldLeft > 0 && after.tourChampion === '');
    await page.waitForTimeout(500);
    await press('Enter');
    await page.waitForTimeout(400);
    const back = await state();
    check('an eliminated run ends at the menu, with no way to continue', back.mode === 'menu' && back.tournament === false, JSON.stringify(back));
    break;
  }
  await page.waitForTimeout(500);
  await press('Enter');
  await page.waitForTimeout(400);
  const next = await state();
  if (next.mode === 'victory') {
    check('the final crowns a champion', next.tourChampion.length > 0, JSON.stringify(next));
    break;
  }
  check(`round ${round + 1} starts`, next.mode === 'race' && next.laps === 3, JSON.stringify(next));
}
console.log(`  [bracket] ${phases.join(' -> ')}${eliminated ? ' (player eliminated)' : ''}`);
const cuts = phases.map((p) => Number(p.split(':')[1]));
check('the field only ever shrinks', cuts.every((n, i) => i === 0 || n <= cuts[i - 1]), cuts.join(','));

console.log('\nphone: layout and on-screen pads');
{
  // A phone held sideways, with a real touch screen and a retina buffer.
  const phone = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  });
  const mob = await phone.newPage();
  const mobErrors = [];
  mob.on('pageerror', (e) => mobErrors.push(String(e.message)));
  mob.on('console', (m) => {
    if (m.type() === 'error') mobErrors.push(m.text());
  });
  await mob.goto(URL, { waitUntil: 'networkidle' });
  await mob.waitForTimeout(400);

  const mstate = () => mob.evaluate(() => window.__game.menuState());
  const mplayer = async () =>
    (await mob.evaluate(() => window.__game.carsDebug())).find((c) => c.isPlayer);

  let m = await mstate();
  check('the phone gets a buffer the menus fit in', m.bufferW >= 340 && m.bufferH >= 280, `${m.bufferW}x${m.bufferH} at zoom ${m.zoom}`);
  check('the page does not scroll under a thumb', await mob.evaluate(() => getComputedStyle(document.body).touchAction) === 'none');
  check('the pads are away until a finger arrives', m.touch === false);

  // Into a race the keyboard way, then hand over to the glass.
  await mob.keyboard.press('Enter');           // PLAY
  await mob.waitForTimeout(120);
  await mob.keyboard.press('Enter');           // car
  await mob.waitForTimeout(120);
  await mob.keyboard.press('Enter');           // circuit
  await mob.waitForTimeout(120);
  await mob.keyboard.press('Enter');           // weather
  await mob.waitForTimeout(120);
  await mob.keyboard.press('Enter');           // setup -> go
  await mob.waitForTimeout(400);
  m = await mstate();
  check('a race starts on the phone', m.mode === 'race', JSON.stringify(m));
  await mob.evaluate(() => window.__game.releaseStart());

  await mob.evaluate(() => window.__game.forceTouch());
  m = await mstate();
  check('the pads can be brought up', m.touch === true);
  const box = await mob.evaluate(() => window.__game.touchLayout());
  const scale = 844 / m.bufferW;                 // buffer pixels -> css pixels
  const css = (v) => v * scale;
  check(
    'the controls are laid out on screen',
    box !== null && box.leftX > 0 && box.gasLeft + box.gasW <= m.bufferW,
    JSON.stringify(box),
  );
  check(
    'stick and pedals sit in the lower half',
    box.leftY > m.bufferH / 2 && box.gasY > m.bufferH / 2 && box.brakeY > m.bufferH / 2,
  );
  check('the gas pedal is outboard of the brake', box.gasX > box.brakeX, `${box.gasX} vs ${box.brakeX}`);

  // The gas pedal: the car pulls away.
  const before = await mplayer();
  await mob.mouse.move(css(box.gasX), css(box.gasY));
  await mob.mouse.down();
  await mob.waitForTimeout(900);
  const rolling = await mplayer();
  check('the gas pedal accelerates the car', rolling.forward > before.forward + 20, `${before.forward} -> ${rolling.forward}`);

  // The brake pedal, with the car rolling: it slows down.
  await mob.mouse.move(css(box.brakeX), css(box.brakeY));
  await mob.waitForTimeout(700);
  const slowed = await mplayer();
  check('the brake pedal slows the car', slowed.speed < rolling.speed - 5, `${rolling.speed} -> ${slowed.speed}`);
  await mob.mouse.up();
  await mob.mouse.move(css(box.gasX), css(box.gasY));
  await mob.mouse.down();
  await mob.waitForTimeout(500);

  // Left pad across: the car changes direction.
  const headingA = rolling.heading;
  await mob.mouse.up();
  await mob.mouse.move(css(box.leftX), css(box.leftY));
  await mob.mouse.down();
  await mob.mouse.move(css(box.leftX + box.padR), css(box.leftY));
  await mob.waitForTimeout(700);
  const turned = await mplayer();
  await mob.mouse.up();
  check('the left pad steers the car', Math.abs(turned.heading - headingA) > 0.15, `${headingA} -> ${turned.heading}`);

  // The bolt burns nitro.
  await mob.mouse.move(css(box.boostX), css(box.boostY));
  await mob.mouse.down();
  await mob.waitForTimeout(400);
  const boosting = await mplayer();
  await mob.mouse.up();
  check('the bolt button burns nitro', boosting.nitroActive === true, JSON.stringify({ nitro: boosting.nitro }));
  await mob.waitForTimeout(200);
  check('nitro stops on release', (await mplayer()).nitroActive === false);

  // The pause square opens the pause menu, and the menu is tappable.
  await mob.mouse.click(css(box.pauseX), css(box.pauseY));
  await mob.waitForTimeout(250);
  m = await mstate();
  check('the pause square opens the pause menu', m.mode === 'paused' && m.screen === 'pause', JSON.stringify(m));

  // Two taps on a row: one to move the cursor there, one to take it.
  await mob.mouse.click(css(box.pauseX), css(box.pauseY));   // harmless while paused
  await mob.waitForTimeout(150);
  await mob.keyboard.press('Escape');
  await mob.waitForTimeout(250);
  m = await mstate();
  check('the race carries on after the pause menu', m.mode === 'race', JSON.stringify(m));
  check('a key press puts the pads away again', m.touch === false);

  // Portrait: nothing falls off the edge.
  await mob.setViewportSize({ width: 390, height: 844 });
  await mob.waitForTimeout(300);
  m = await mstate();
  check('portrait still fits the menus', m.bufferW >= 340 && m.bufferH >= 280, `${m.bufferW}x${m.bufferH} at zoom ${m.zoom}`);
  await mob.evaluate(() => window.__game.forceTouch());
  const tall = await mob.evaluate(() => window.__game.touchLayout());
  check(
    'portrait keeps the controls inside the screen',
    tall.leftX - tall.padR >= 0 &&
      tall.gasLeft + tall.gasW <= m.bufferW &&
      tall.gasTop + tall.gasH <= m.bufferH &&
      tall.leftY + tall.padR <= m.bufferH,
    JSON.stringify(tall),
  );
  check(
    'portrait keeps the stick clear of the pedals',
    tall.leftX + tall.padR < tall.brakeLeft,
    `${tall.leftX + tall.padR} vs ${tall.brakeLeft}`,
  );

  // Back at the menu, a finger alone has to be able to work the thing.
  await mob.setViewportSize({ width: 844, height: 390 });
  await mob.waitForTimeout(300);
  await mob.keyboard.press('Escape');
  await mob.waitForTimeout(200);
  m = await mstate();
  if (m.screen === 'pause') {
    const rows = await mob.evaluate(() => window.__game.menuHits());
    // PAUSE_ROWS is settings, quit, resume — row 1 is the way out.
    const quit = rows.find((r) => r.index === 1);
    const q = 844 / (await mstate()).bufferW;
    await mob.touchscreen.tap(quit.cx * q, quit.cy * q);
    await mob.waitForTimeout(150);
    await mob.touchscreen.tap(quit.cx * q, quit.cy * q);
    await mob.waitForTimeout(300);
  }
  m = await mstate();
  check('a finger can leave a race from the pause menu', m.mode === 'menu', JSON.stringify(m));
  check('touching the screen brings the pads back', m.touch === true);

  const main = await mob.evaluate(() => window.__game.menuHits());
  check('the main menu rows are tappable', main.length >= 5, String(main.length));
  const mq = 844 / m.bufferW;
  const practice = main[1];
  await mob.touchscreen.tap(practice.cx * mq, practice.cy * mq);
  await mob.waitForTimeout(150);
  check('one tap moves the cursor', (await mstate()).index === 1, JSON.stringify(await mstate()));
  await mob.touchscreen.tap(practice.cx * mq, practice.cy * mq);
  await mob.waitForTimeout(250);
  check('a second tap takes the row', (await mstate()).screen === 'car', JSON.stringify(await mstate()));

  check('no errors on the phone', mobErrors.length === 0, mobErrors.join(' | '));
  await phone.close();
}

console.log('\nlap records');
await quitToMenu();
await page.evaluate(() => window.__game.clearRecords && window.__game.clearRecords());
await page.evaluate(() => window.__game.clearCampaign());
await moveTo(MAIN.practice);
await press('Enter');                       // PRACTICE -> car
await press('Enter');                       // car -> circuit
await press('Enter');                       // circuit -> conditions
await press('Enter');                       // conditions -> on track
await page.waitForTimeout(250);
check('practice is running for the record', (await state()).mode === 'race', JSON.stringify(await state()));
await page.evaluate(() => window.__game.releaseStart());
await page.evaluate(() => window.__game.autopilot(120));
await page.waitForTimeout(300);
const recState = await state();
const recs = await page.evaluate(() => window.__game.recordsDebug());
check('a lap sets a record', recs.length >= 1, JSON.stringify(recs));
check('the record is on this circuit', recs.every((r) => r.trackId && r.seconds > 5), JSON.stringify(recs));
check('the HUD knows the record', recState.record > 0, JSON.stringify({ record: recState.record }));
check(
  'the record matches the best lap of the session',
  Math.abs(recState.record - recs[0].seconds) < 0.001,
  `${recState.record} vs ${recs[0].seconds}`,
);
const mapOn = await state();
check('the circuit map is on by default', mapOn.showMap === true);
await page.keyboard.press('m');
await page.waitForTimeout(120);
check('M puts the map away', (await state()).showMap === false);
const mapBox = await page.evaluate(() => window.__game.mapDebug());
check('a hidden map takes no room', mapBox === null || mapBox.w === 0, JSON.stringify(mapBox));
await page.keyboard.press('m');
await page.waitForTimeout(120);
const shown = await page.evaluate(() => window.__game.mapDebug());
check('M brings it back inside the screen', shown && shown.x >= 0 && shown.y >= 0, JSON.stringify(shown));
await quitToMenu();

console.log('\na season can be picked back up');
await page.evaluate(() => window.__game.clearCampaign());
await moveTo(MAIN.competition);
await press('Enter');                       // COMPETITION -> car
await press('Enter');                       // car -> calendar
check('a clean calendar offers one button', (await state()).resumeRows === 1, JSON.stringify(await state()));
await press('Enter');
await page.waitForTimeout(250);
await page.evaluate(() => window.__game.releaseStart());
await page.evaluate(() => window.__game.simulateRace(700));
await page.waitForTimeout(400);
for (let guard = 0; guard < 6 && (await state()).screen !== 'standings'; guard++) {
  await press('Enter');
  await page.waitForTimeout(200);
}
await press('Escape');                      // leave the season part-way through
await page.waitForTimeout(300);
const parked = await state();
check('leaving a season saves it', parked.savedKind === 'season', JSON.stringify(parked));
check('the save knows the next round', parked.savedStep === 2, String(parked.savedStep));
await quitToMenu();
await moveTo(MAIN.competition);
await press('Enter');
await press('Enter');
const briefing = await state();
check('the calendar now offers to continue', briefing.resumeRows === 2, JSON.stringify(briefing));
await press('Enter');                       // CONTINUE
await page.waitForTimeout(350);
const resumed = await state();
check('the season picks up at round two', resumed.mode === 'race' && resumed.seasonRound === 2, JSON.stringify(resumed));
check('the points carried over', resumed.playerPoints > 0, String(resumed.playerPoints));
await quitToMenu();
await page.evaluate(() => window.__game.clearCampaign());
check('the save can be thrown away', !(await state()).savedKind, JSON.stringify((await state()).savedKind));

console.log('\nthe three steering controls, upright and sideways');
{
  const steerPhone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const sp = await steerPhone.newPage();
  const spErrors = [];
  sp.on('pageerror', (e) => spErrors.push(String(e.message)));
  await sp.goto(URL, { waitUntil: 'networkidle' });
  await sp.waitForTimeout(400);
  const sstate = () => sp.evaluate(() => window.__game.menuState());
  const slayout = () => sp.evaluate(() => window.__game.touchLayout());
  const setMode = (mode) => sp.evaluate((m) => window.__game.setSteering(m, 2), mode);

  for (const [name, vw, vh] of [['upright', 390, 844], ['sideways', 844, 390]]) {
    await sp.setViewportSize({ width: vw, height: vh });
    await sp.waitForTimeout(350);
    await sp.evaluate(() => {
      window.__game.forceTouch(true);
      window.__game.clearCampaign();
    });
    const m = await sstate();
    for (const mode of ['stick', 'wheel', 'arrows']) {
      await setMode(mode);
      await sp.waitForTimeout(120);
      const l = await slayout();
      if (mode === 'wheel') {
        check(
          `${name}: the wheel is on screen`,
          l.wheelX - l.wheelR >= 0 && l.wheelY + l.wheelR <= m.bufferH && l.wheelY - l.wheelR >= 0,
          JSON.stringify({ x: l.wheelX, y: l.wheelY, r: l.wheelR, buffer: `${m.bufferW}x${m.bufferH}` }),
        );
        check(
          `${name}: the wheel clears the pedals`,
          l.wheelX + l.wheelR < l.brakeLeft,
          `${l.wheelX + l.wheelR} vs ${l.brakeLeft}`,
        );
        check(
          `${name}: the wheel is big enough for a thumb`,
          l.wheelR >= 20,
          String(l.wheelR),
        );
      } else if (mode === 'arrows') {
        check(
          `${name}: both arrows are on screen`,
          l.arrowLeft >= 0 && l.arrowRight <= m.bufferW && l.arrowY + l.arrowH / 2 <= m.bufferH,
          JSON.stringify({ left: l.arrowLeft, right: l.arrowRight, y: l.arrowY, buffer: `${m.bufferW}x${m.bufferH}` }),
        );
        check(
          `${name}: the arrows clear the pedals`,
          l.arrowRight < l.brakeLeft,
          `${l.arrowRight} vs ${l.brakeLeft}`,
        );
        check(
          `${name}: an arrow is big enough to hit`,
          l.arrowW >= 24 && l.arrowH >= 28,
          `${l.arrowW}x${l.arrowH}`,
        );
      }
    }

    // Now drive with each of them, on the real controls.
    for (let guard = 0; guard < 8 && (await sstate()).mode !== 'race'; guard++) {
      const s = await sstate();
      if (s.mode === 'menu' && s.screen === 'main') {
        for (let i = 0; i < 6 && (await sstate()).index !== 0; i++) await sp.keyboard.press('ArrowUp');
      }
      await sp.keyboard.press('Enter');
      await sp.waitForTimeout(90);
    }
    await sp.evaluate(() => {
      window.__game.forceTouch(true);
      window.__game.releaseStart();
    });
    await sp.waitForTimeout(200);
    const buffer = await sstate();
    const q = vw / buffer.bufferW;
    check(`${name}: a race is running for the controls`, buffer.mode === 'race', JSON.stringify({ mode: buffer.mode, screen: buffer.screen }));

    await setMode('wheel');
    let l = await slayout();
    // Take hold of the top of the rim: grabbing it must not turn it.
    await sp.mouse.move(l.wheelX * q, (l.wheelY - l.wheelR * 0.8) * q);
    await sp.mouse.down();
    await sp.waitForTimeout(120);
    check(`${name}: taking hold of the rim does not turn the wheel`, Math.abs((await sstate()).wheelTurn) < 0.05, String((await sstate()).wheelTurn));
    // Now drag it round a quarter turn to the right.
    await sp.mouse.move((l.wheelX + l.wheelR * 0.8) * q, l.wheelY * q, { steps: 8 });
    await sp.waitForTimeout(150);
    const turned = await sstate();
    check(`${name}: turning the rim asks for lock`, turned.touchSteer > 0.4, JSON.stringify({ turn: turned.wheelTurn, steer: turned.touchSteer }));
    await sp.mouse.up();
    await sp.waitForTimeout(500);
    const centred = await sstate();
    check(`${name}: a released wheel centres itself`, centred.wheelTurn === 0 && centred.touchSteer === 0, JSON.stringify({ turn: centred.wheelTurn, steer: centred.touchSteer }));

    await setMode('arrows');
    l = await slayout();
    // Held with the mouse, the way the pedals are held above: a press that
    // stays down is what winds the lock on.
    await sp.mouse.move(l.arrowRX * q, l.arrowY * q);
    await sp.mouse.down();
    await sp.waitForTimeout(500);
    const wound = await sstate();
    check(
      `${name}: holding an arrow winds the lock on`,
      wound.touchSteer > 0.6,
      JSON.stringify({ steer: wound.touchSteer, mode: wound.mode, steerMode: wound.steerMode, touch: wound.touch, at: [l.arrowRX, l.arrowY] }),
    );
    await sp.mouse.up();
    await sp.waitForTimeout(400);
    check(`${name}: letting go comes back to straight`, Math.abs((await sstate()).touchSteer) < 0.001, String((await sstate()).touchSteer));

    await sp.keyboard.press('Escape');
    await sp.waitForTimeout(150);
    for (let guard = 0; guard < 8; guard++) {
      const s = await sstate();
      if (s.mode === 'menu' && s.screen === 'main') break;
      if (s.screen === 'pause') {
        for (let i = 0; i < 4 && (await sstate()).index !== 1; i++) await sp.keyboard.press('ArrowDown');
        await sp.keyboard.press('Enter');
      } else await sp.keyboard.press('Escape');
      await sp.waitForTimeout(120);
    }
  }
  check('no errors from the steering controls', spErrors.length === 0, spErrors.join(' | '));
  await steerPhone.close();
}

console.log('\ngamepad');
{
  const padPage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const padErrors = [];
  padPage.on('pageerror', (e) => padErrors.push(String(e.message)));
  // A pad the browser never had: the production path reads navigator.getGamepads.
  await padPage.addInitScript(() => {
    const pad = {
      index: 0,
      id: 'test pad',
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })),
    };
    window.__pad = pad;
    navigator.getGamepads = () => [pad];
  });
  await padPage.goto(URL, { waitUntil: 'networkidle' });
  await padPage.waitForTimeout(400);
  const pstate = () => padPage.evaluate(() => window.__game.menuState());
  const hold = (index, on) =>
    padPage.evaluate(
      ([i, down]) => {
        window.__pad.buttons[i] = { pressed: down, value: down ? 1 : 0, touched: down };
      },
      [index, on],
    );
  const tapPad = async (index) => {
    await hold(index, true);
    await padPage.waitForTimeout(120);
    await hold(index, false);
    await padPage.waitForTimeout(120);
  };
  await padPage.evaluate(() => window.__game.clearCampaign());
  check('a pad is seen', (await padPage.evaluate(() => window.__game.padDebug())).connected === true);
  check('an untouched pad changes nothing', (await pstate()).gamepad === false);
  await tapPad(13);                          // d-pad down
  check('the d-pad moves the cursor', (await pstate()).index === 1, JSON.stringify(await pstate()));
  check('using it switches the hints to the pad', (await pstate()).gamepad === true);
  await tapPad(12);                          // d-pad up
  check('the d-pad goes back up', (await pstate()).index === 0);
  await tapPad(0);                           // A
  check('A takes the row', (await pstate()).screen === 'car', JSON.stringify(await pstate()));
  await tapPad(1);                           // B
  check('B goes back', (await pstate()).screen === 'main', JSON.stringify(await pstate()));
  // Car, circuit, conditions, the setup tab, then the flag: all on the pad.
  for (let guard = 0; guard < 8 && (await pstate()).mode !== 'race'; guard++) {
    await tapPad(0);
    await padPage.waitForTimeout(80);
  }
  await padPage.waitForTimeout(300);
  check('a race can be started on the pad alone', (await pstate()).mode === 'race', JSON.stringify(await pstate()));
  await padPage.evaluate(() => window.__game.releaseStart());
  await padPage.waitForTimeout(200);
  await hold(7, true);                       // right trigger
  await padPage.evaluate(() => { window.__pad.axes[0] = 0.9; });
  await padPage.waitForTimeout(900);
  const driven = await padPage.evaluate(() => window.__game.carsDebug());
  const me = driven.find((c) => c.isPlayer);
  check('the trigger drives the car', me.speed > 20, String(me.speed));
  check('the stick turns it', Math.abs(me.heading) > 0.001, String(me.heading));
  const padState = await padPage.evaluate(() => window.__game.padDebug());
  check('the pad reports what it is doing', padState.throttle === 1 && padState.steer > 0.5, JSON.stringify(padState));
  await hold(7, false);
  await padPage.evaluate(() => { window.__pad.axes[0] = 0; });
  await tapPad(9);                           // start
  check('Start pauses the race', (await pstate()).mode === 'paused', JSON.stringify(await pstate()));
  await padPage.keyboard.press('ArrowDown');
  await padPage.waitForTimeout(150);
  check('a key press hands the hints back to the keyboard', (await pstate()).gamepad === false);
  check('no errors with a pad plugged in', padErrors.length === 0, padErrors.join(' | '));
  await padPage.close();
}

console.log('\nerrors');
check('no console or network errors', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(failures === 0 ? '\nbrowser smoke test passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
