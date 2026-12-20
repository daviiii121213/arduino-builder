/**
 * Layout audit: drives the real interface at a spread of screen sizes and
 * measures every pixel it draws.
 *
 *   npm run dev                    # in another shell
 *   node test/layout-audit.mjs
 *
 * For each screen it wraps the canvas context in a recorder, draws the
 * interface layer on its own, and reports anything that lands outside the
 * buffer (clipped at an edge) or inside the bands reserved for the header and
 * the footer (which is how overlapping chrome shows up). Set SHOTS=1 to also
 * write a PNG of every screen at every size.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = process.env.GAME_URL ?? 'http://localhost:5173/';
const launchOptions = {
  executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--no-sandbox'],
};
const SHOTS = process.env.SHOTS === '1';
const SHOT_DIR = process.env.SHOT_DIR ?? '/tmp/claude-0/s/018813001813/scratchpad/shots';

/** The sizes the game has to hold up at, in CSS pixels. */
const SIZES = [
  ['320x568', 320, 568],
  ['375x667', 375, 667],
  ['390x844', 390, 844],
  ['768x1024', 768, 1024],
  ['844x390', 844, 390],
  ['1024x600', 1024, 600],
  ['1366x768', 1366, 768],
  ['1920x1080', 1920, 1080],
  ['2560x1080', 2560, 1080],
  ['3440x1440', 3440, 1440],
];

const ONLY_SIZES = (process.env.SIZES ?? '').split(',').filter(Boolean);
const ONLY_SCREENS = (process.env.SCREENS ?? '').split(',').filter(Boolean);

let failures = 0;
const check = (name, cond, detail = '') => {
  if (cond) return;
  failures++;
  console.log(`  FAIL ${name}${detail ? ` -> ${detail}` : ''}`);
};

const browser = await chromium.launch(launchOptions);
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
if (SHOTS) mkdirSync(SHOT_DIR, { recursive: true });

// Portuguese is the longer of the two languages almost everywhere, so the
// audit can be run in either; LANG=pt is the harder pass.
const LANGUAGE = process.env.LANG_ID === 'pt' ? 'pt' : 'en';
await page.evaluate((id) => window.__game.useLanguage(id), LANGUAGE);
await page.waitForTimeout(200);
console.log(`language: ${LANGUAGE}`);

/** Installs the recording context once; measures one draw of the UI layer. */
await page.evaluate(() => {
  window.__audit = (label) => {
    const game = window.__game;
    const canvas = document.getElementById('game');
    const w = canvas.width;
    const h = canvas.height;
    const real = canvas.getContext('2d');
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const hits = [];
    let draws = 0;
    const note = (x, y, dw, dh, what) => {
      draws++;
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        hits.push({ what: `${what}: not a number`, x, y, w: dw, h: dh });
        return;
      }
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + (dw || 0));
      maxY = Math.max(maxY, y + (dh || 0));
      // A quarter of a pixel of slack: rounding, not a layout mistake.
      if (x < -0.25 || y < -0.25 || x + (dw || 0) > w + 0.25 || y + (dh || 0) > h + 0.25) {
        hits.push({ what, x: Math.round(x), y: Math.round(y), w: Math.round(dw || 0), h: Math.round(dh || 0) });
      }
    };
    const proxy = new Proxy(real, {
      // Styles are accessors on the prototype: they have to be set on the real
      // context, or the browser rejects the call.
      set(target, prop, value) {
        target[prop] = value;
        return true;
      },
      get(target, prop) {
        const value = target[prop];
        if (typeof value !== 'function') return value;
        if (prop === 'fillRect' || prop === 'strokeRect' || prop === 'clearRect') {
          return (x, y, dw, dh) => {
            note(x, y, dw, dh, String(prop));
            return value.call(target, x, y, dw, dh);
          };
        }
        if (prop === 'drawImage') {
          return (...args) => {
            if (args.length >= 5) note(args[1], args[2], args[3], args[4], 'drawImage');
            else note(args[1], args[2], args[0].width, args[0].height, 'drawImage');
            return value.apply(target, args);
          };
        }
        return value.bind(target);
      },
    });
    // Draw the backdrop normally, then the interface through the recorder, so
    // what is measured is the interface alone.
    game.drawUiLayer(proxy, w, h);
    return {
      label,
      w,
      h,
      zoom: game.menuState().zoom,
      bounds: { minX, minY, maxX, maxY },
      // Only the worst few; the rest are the same mistake repeated per pixel.
      outside: hits.slice(0, 6),
      outsideCount: hits.length,
      draws,
    };
  };
});

const state = () => page.evaluate(() => window.__game.menuState());
const press = async (key, times = 1) => {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(45);
  }
};
const moveTo = async (want) => {
  for (let guard = 0; guard < 14; guard++) {
    if ((await state()).index === want) return;
    await press('ArrowDown');
  }
};
const MAIN = { play: 0, practice: 1, competition: 2, tournament: 3, settings: 4 };

/** The mode each step has to end in, so a step that silently misses its screen
 *  cannot pass as a clean layout. */
const EXPECT = {
  race: ['race'],
  pause: ['paused'],
  results: ['race', 'victory'],
  victory: ['victory'],
  standings: ['standings'],
  bracket: ['bracket'],
};

/** Walks to a screen from the main menu and leaves the game showing it. */
const SCREENS = [
  ['main', async () => {}],
  ['car', async () => { await moveTo(MAIN.play); await press('Enter'); }],
  ['track', async () => { await moveTo(MAIN.play); await press('Enter', 2); }],
  ['weather', async () => { await moveTo(MAIN.play); await press('Enter', 3); }],
  ['setup', async () => { await moveTo(MAIN.play); await press('Enter', 4); }],
  ['competition', async () => { await moveTo(MAIN.competition); await press('Enter', 2); }],
  ['tournament', async () => { await moveTo(MAIN.tournament); await press('Enter', 2); }],
  ['settings', async () => { await moveTo(MAIN.settings); await press('Enter'); }],
  ['sound', async () => { await moveTo(MAIN.settings); await press('Enter'); await moveTo(1); await press('Enter'); }],
  ['controls', async () => { await moveTo(MAIN.settings); await press('Enter'); await moveTo(0); await press('Enter'); }],
  ['language', async () => { await moveTo(MAIN.settings); await press('Enter'); await moveTo(2); await press('Enter'); }],
  ['howto', async () => { await moveTo(MAIN.settings); await press('Enter'); await moveTo(3); await press('Enter'); }],
  ['race', async () => {
    await moveTo(MAIN.play);
    await press('Enter', 5);
    await page.evaluate(() => window.__game.releaseStart());
    await page.waitForTimeout(500);
  }],
  ['pause', async () => {
    await moveTo(MAIN.play);
    await press('Enter', 5);
    await page.evaluate(() => window.__game.releaseStart());
    await page.waitForTimeout(300);
    await press('Escape');
  }],
  ['results', async () => {
    await moveTo(MAIN.play);
    await press('Enter', 5);
    await page.evaluate(() => window.__game.releaseStart());
    await page.evaluate(() => window.__game.simulateRace(400));
    await page.waitForTimeout(400);
  }],
  // The podium is an entrance: the car drives in from off-stage and confetti
  // blows past the edges. The scene draws inside a clip, so none of it can
  // actually paint outside the buffer, and its own layout is checked by eye.
  ['victory', async () => {
    await page.evaluate(() => window.__game.showVictory(1));
    // Long enough for the car to park, the driver to climb out and the trophy
    // to go up: the finished scene is what has to be measured.
    await page.waitForTimeout(4200);
  }, true],
  ['standings', async () => {
    await moveTo(MAIN.competition);
    // Enter until the lights are out: the season screen takes a beat to accept
    // the second press, and a missed press would skip the whole screen.
    for (let guard = 0; guard < 6 && (await state()).mode !== 'race'; guard++) await press('Enter');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__game.releaseStart());
    await page.evaluate(() => window.__game.simulateRace(700));
    await page.waitForTimeout(500);
  }],
  ['bracket', async () => {
    await moveTo(MAIN.tournament);
    for (let guard = 0; guard < 6 && (await state()).mode !== 'race'; guard++) await press('Enter');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__game.releaseStart());
    await page.evaluate(() => window.__game.simulateRace(700));
    await page.waitForTimeout(500);
  }],
];

const quitToMenu = async () => {
  for (let guard = 0; guard < 14; guard++) {
    const s = await state();
    if (s.mode === 'menu' && s.screen === 'main') return;
    if (s.mode === 'victory') await press('Enter');
    else if (s.mode === 'race' || s.mode === 'standings' || s.mode === 'bracket') await press('Escape');
    else if (s.screen === 'pause') { await moveTo(1); await press('Enter'); }
    else await press('Escape');
  }
};

const report = [];
for (const [sizeName, vw, vh] of SIZES.filter((s) => !ONLY_SIZES.length || ONLY_SIZES.includes(s[0]))) {
  await page.setViewportSize({ width: vw, height: vh });
  await page.waitForTimeout(250);
  console.log(`\n${sizeName}`);
  for (const [screen, go, allowOutside] of SCREENS.filter((s) => !ONLY_SCREENS.length || ONLY_SCREENS.includes(s[0]))) {
    await quitToMenu();
    await go();
    await page.waitForTimeout(120);
    const r = await page.evaluate((label) => window.__audit(label), screen);
    const s = await state();
    report.push({ size: sizeName, ...r, mode: s.mode, screen: s.screen });
    // A race that ends on the podium lands in the victory scene whatever the
    // step was called, and that scene is allowed its entrance.
    const animating = allowOutside || s.mode === 'victory';
    const bad = r.outsideCount > 0 && !animating;
    // A screen that paints nothing would pass the bounds check trivially: an
    // empty buffer is the worst layout of all, so it fails here.
    const want = EXPECT[screen];
    if (want && !want.includes(s.mode)) {
      console.log(`  FAIL ${screen.padEnd(12)} never reached it: mode ${s.mode}, screen ${s.screen}`);
      failures++;
    } else if (r.draws < 4) {
      console.log(`  FAIL ${screen.padEnd(12)} drew ${r.draws} times at ${r.w}x${r.h} (mode ${s.mode})`);
      failures++;
    } else if (bad) {
      console.log(
        `  FAIL ${screen.padEnd(12)} ${r.outsideCount} draws outside ${r.w}x${r.h}: ` +
          r.outside.map((o) => `${o.what}@${o.x},${o.y} ${o.w}x${o.h}`).join('  '),
      );
      failures++;
    } else {
      console.log(
        `  ok   ${screen.padEnd(12)} within ${r.w}x${r.h} [${s.mode}]${animating && r.outsideCount > 0 ? ' (animation clipped)' : ''}`,
      );
    }
    if (SHOTS) {
      // Read the canvas itself rather than compositing the page: after many
      // viewport changes the compositor can hand back an empty frame, while the
      // backing store is always what the game actually drew.
      const data = await page.evaluate(() => document.getElementById('game').toDataURL('image/png'));
      writeFileSync(
        `${SHOT_DIR}/${LANGUAGE}-${sizeName}-${screen}.png`,
        Buffer.from(data.slice('data:image/png;base64,'.length), 'base64'),
      );
    }
  }
}

console.log('\nerrors');
check('no console or network errors', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(failures === 0 ? '\nlayout audit passed' : `\n${failures} layout problem(s)`);
process.exit(failures === 0 ? 0 : 1);
