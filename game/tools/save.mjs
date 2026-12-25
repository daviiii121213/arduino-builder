import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8099/game/dist/index.html');
await p.waitForTimeout(9000);
console.log(await p.evaluate(async () => {
  const g = window.__game, M = window.__mods;
  const save = await import('./career/save.js').catch(() => null);
  void save;
  const pr = M.profile.newProfile('TEST', 'medium', 1);
  pr.garages.push('g_lockup');
  M.profile.grantCar(pr, 'sable_rs', 'inheritance', 'g_lockup');
  g.profile = pr; g.slot = 1;
  const wrote = g.save(1);
  const raw = localStorage.getItem('vh.save.1');
  const keys = Object.keys(localStorage).filter(k => k.startsWith('vh.'));
  return { wrote, hasRaw: !!raw, rawLen: raw?.length ?? 0, keys };
}));
console.log(await p.evaluate(async () => {
  const mod = window.__saveMod;
  void mod;
  // Read it back through the game's own loader.
  const g = window.__game;
  const before = JSON.stringify(g.profile).length;
  const res = window.__mods.save.loadFromSlot(1);
  return { before, res: { ok: res.ok, error: res.error, repaired: res.repaired }, slots: window.__mods.save.listSlots().map(s => s.slot + ":" + (s.empty ? "empty" : s.corrupt ? "corrupt" : s.name)), recent: window.__mods.save.mostRecentSlot() };
}));
await b.close();
