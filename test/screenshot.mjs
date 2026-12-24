/**
 * Takes one screenshot of the running game, after a scripted run of key
 * presses, so a change can be looked at rather than guessed at.
 *
 *   node test/screenshot.mjs <width> <height> <out.png> [steps]
 *
 * Steps are comma separated: a key name (Enter, ArrowDown, Escape), `touch`
 * to bring the on-screen pads up, `release` to drop the start lights, or
 * `wait<ms>` to hold still.
 */
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const BIN='/opt/pw-browsers/chromium';
const [w,h,out,steps] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4], process.argv[5] ?? ''];
const browser = await chromium.launch({args:['--no-sandbox'], ...(existsSync(BIN)?{executablePath:BIN}:{})});
const page = await browser.newPage({ viewport:{width:w,height:h}, deviceScaleFactor:2 });
page.on('pageerror',e=>console.log('ERR',e.message));
await page.goto('http://localhost:5173/', {waitUntil:'networkidle'});
await page.waitForTimeout(600);
for (const s of steps.split(',').filter(Boolean)) {
  if (s.startsWith('wait')) { await page.waitForTimeout(Number(s.slice(4))); continue; }
  if (s === 'release') { await page.evaluate(() => window.__game.releaseStart()); continue; }
  if (s === 'touch') { await page.evaluate(() => window.__game.forceTouch(true)); continue; }
  await page.keyboard.press(s);
  await page.waitForTimeout(160);
}
await page.waitForTimeout(400);
await page.screenshot({ path: out });
await browser.close();
console.log('wrote', out);
