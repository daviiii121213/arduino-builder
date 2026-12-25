// Entry point.

import { Game } from './game.js';
import { BootScene } from './scenes/boot.js';

function fail(what, detail) {
  if (typeof window.__fail === 'function') window.__fail(what, detail);
  else console.error(what, detail);
}

try {
  const canvas = document.getElementById('screen');
  if (!canvas) throw new Error('No canvas on the page.');
  const game = new Game(canvas);
  window.__game = game;
  window.__started = true;
  game.start(new BootScene());
  canvas.focus?.();
} catch (err) {
  fail('The game could not start in this browser.', `${err?.message ?? err}\n${err?.stack ?? ''}`);
}
