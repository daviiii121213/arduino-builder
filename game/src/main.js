// Entry point.

import { Game } from './game.js';
import { BootScene } from './scenes/boot.js';
import * as race from './sim/race.js';
import * as world from './world.js';
import * as parts from './data/parts.js';
import * as vehicles from './data/vehicles.js';
import * as profile from './career/profile.js';
import * as worldRender from './render/world.js';

function fail(what, detail) {
  if (typeof window.__fail === 'function') window.__fail(what, detail);
  else console.error(what, detail);
}

try {
  const canvas = document.getElementById('screen');
  if (!canvas) throw new Error('No canvas on the page.');
  const game = new Game(canvas);
  window.__game = game;
  // A handle on the modules, so the project's own test harness can reach
  // the simulation without a second copy of it being bundled in.
  window.__mods = { ...race, ...world, ...worldRender, parts, vehicles, profile };
  window.__started = true;
  game.start(new BootScene());
  canvas.focus?.();
} catch (err) {
  fail('The game could not start in this browser.', `${err?.message ?? err}\n${err?.stack ?? ''}`);
}
