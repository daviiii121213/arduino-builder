/**
 * Draws character-map sprites big, so art can be judged pixel by pixel before
 * it goes into the game. The sprite builder and palette come from the game's
 * own modules, so what you see is what the game will draw.
 *
 *   npm run dev            # the draft is rendered against the dev server
 *   node test/preview-art.mjs <draft.json> <out.png>
 *
 * The draft file is { zoom, cars: [{ name, map: [...rows], palette }] }.
 */
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const BIN = '/opt/pw-browsers/chromium';
const draft = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const out = process.argv[3];
const browser = await chromium.launch({ args: ['--no-sandbox'], ...(existsSync(BIN) ? { executablePath: BIN } : {}) });
const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
const data = await page.evaluate(async (draft) => {
  const pixel = await import('/src/pixel.ts');
  const z = draft.zoom ?? 6;
  const gap = 14;
  const sprites = draft.cars.map((c) => pixel.spriteFromMap(c.map, c.palette));
  const w = sprites.reduce((s, sp) => s + sp.width * z + gap, gap);
  const h = Math.max(...sprites.map((s) => s.height)) * z + 46;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  // Half grass, half asphalt, so edges are judged against both.
  g.fillStyle = '#35512f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a3a3f'; g.fillRect(0, h / 2, w, h / 2);
  let x = gap;
  sprites.forEach((sp, i) => {
    g.drawImage(sp, x, 20, sp.width * z, sp.height * z);
    x += sp.width * z + gap;
  });
  return cv.toDataURL('image/png');
}, draft);
writeFileSync(out, Buffer.from(data.slice(22), 'base64'));
await browser.close();
console.log('wrote', out, draft.cars.map((c) => `${c.map[0].length}x${c.map.length}`).join(' '));
