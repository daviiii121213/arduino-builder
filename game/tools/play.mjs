import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack||'').split('\n').slice(1,5).join('\n')));
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
const state = await p.evaluate(() => ({
  started: window.__started, scene: window.__game?.stack?.map(s=>s.id).join('>'),
  stack: window.__game?.stack?.map(s => s.id),
}));
console.log('after boot:', JSON.stringify(state));
async function key(k, times = 1, wait = 160) {
  for (let i = 0; i < times; i++) { await p.keyboard.press(k); await p.waitForTimeout(wait); }
}
async function shot(name) { await p.screenshot({ path: `/tmp/claude-0/s/108850081537/scratchpad/${name}.png` }); }
await shot('01-menu');
// NEW CAREER -> name -> slot -> difficulty -> confirm
await key('Enter'); await p.waitForTimeout(600);
console.log('newgame:', await p.evaluate(() => window.__game?.stack?.map(s=>s.id).join('>')));
await p.keyboard.type('CLAUDE'); await p.waitForTimeout(300);
await shot('02-name');
await key('Enter'); await p.waitForTimeout(400); await shot('03-slot');
await key('Enter'); await p.waitForTimeout(400); await shot('04-difficulty');
await key('KeyS'); await p.waitForTimeout(300); await shot('05-difficulty-hard');
await key('Enter'); await p.waitForTimeout(400); await shot('06-confirm');
await key('Enter'); await p.waitForTimeout(1500);
console.log('after create:', await p.evaluate(() => window.__game?.stack?.map(s=>s.id).join('>')));
await shot('07-story');
// skip the story
await p.keyboard.down('Escape'); await p.waitForTimeout(1600); await p.keyboard.up('Escape');
await p.waitForTimeout(1500);
console.log('after story:', await p.evaluate(() => window.__game?.stack?.map(s=>s.id).join('>')));
await shot('08-hub');
console.log('errors:', errs.slice(0, 12).join('\n'));
await b.close();
