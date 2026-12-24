/**
 * Frame cost: how long one update plus one render actually takes, per weather,
 * in a real browser.
 *
 *   npm run dev                    # in another shell
 *   node test/perf.mjs
 *
 * The game draws into a small buffer and scales it up, so the work per frame
 * barely grows with the window — what does grow is the weather: rain draws a
 * streak per drop, and night punches a headlight gradient per car. This test
 * puts a number on both and fails if a frame goes over budget, so an effect
 * that quietly triples in cost cannot reach a phone unnoticed.
 */
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const URL = process.env.GAME_URL ?? 'http://localhost:5173/';
const BINARY = process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium';
const launchOptions = {
  args: ['--no-sandbox'],
  ...(BINARY && existsSync(BINARY) ? { executablePath: BINARY } : {}),
};
/** A frame has 16.6ms at 60fps; this leaves room for a phone that is slower. */
const BUDGET_MS = Number(process.env.FRAME_BUDGET_MS ?? 11);
const FRAMES = Number(process.env.FRAMES ?? 150);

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
await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);

const state = () => page.evaluate(() => window.__game.menuState());
const press = async (key, times = 1) => {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(40);
  }
};
const moveTo = async (want) => {
  for (let guard = 0; guard < 14; guard++) {
    if ((await state()).index === want) return;
    await press('ArrowDown');
  }
};
const quitToMenu = async () => {
  for (let guard = 0; guard < 14; guard++) {
    const s = await state();
    if (s.mode === 'menu' && s.screen === 'main') return;
    if (s.mode === 'race' || s.mode === 'standings' || s.mode === 'bracket') await press('Escape');
    else if (s.screen === 'pause') { await moveTo(1); await press('Enter'); }
    else await press('Escape');
  }
};

/** Starts a race on the chosen weather with the full grid, lights out. */
const race = async (weatherIndex) => {
  await quitToMenu();
  await moveTo(0);
  await press('Enter', 2);          // car -> track
  await press('Enter');             // track -> weather
  for (let i = 0; i < weatherIndex; i++) await press('ArrowDown');
  await press('Enter', 2);          // weather -> setup -> go
  await page.evaluate(() => window.__game.releaseStart());
  await page.waitForTimeout(600);
};

const SIZES = [
  ['desktop 1920x1080', 1920, 1080],
  ['phone 390x844', 390, 844],
];
const WEATHERS = [
  ['sunny', 0],
  ['rain', 1],
  ['night', 2],
  // The tournament final's condition: night and rain at once, the heaviest
  // frame the game can draw. It is never on the picker, so it is forced on.
  ['storm', 2, 'storm'],
];

const table = [];
for (const [sizeName, vw, vh] of SIZES) {
  await page.setViewportSize({ width: vw, height: vh });
  await page.waitForTimeout(250);
  console.log(`\n${sizeName}`);
  for (const [name, index, force] of WEATHERS) {
    await race(index);
    if (force) await page.evaluate((id) => window.__game.forceWeather(id), force);
    // One throwaway run so the first-frame caches (sprites, track bitmaps) are
    // warm and what is measured is a steady frame.
    await page.evaluate((frames) => window.__game.benchFrames(frames), 30);
    const r = await page.evaluate((frames) => window.__game.benchFrames(frames), FRAMES);
    table.push({ size: sizeName, weather: name, ...r });
    console.log(
      `  ${name.padEnd(6)} ${r.bufferW}x${r.bufferH}  frame ${r.perFrame.toFixed(2)}ms` +
        `  (update ${(r.updateMs / r.frames).toFixed(2)}  render ${(r.renderMs / r.frames).toFixed(2)})`,
    );
    check(`${name} stays inside ${BUDGET_MS}ms`, r.perFrame <= BUDGET_MS, `${r.perFrame.toFixed(2)}ms`);
  }
}
await quitToMenu();

console.log('\nerrors');
check('no page errors', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(failures === 0 ? '\nframe cost within budget' : `\n${failures} frame cost problem(s)`);
process.exit(failures === 0 ? 0 : 1);
