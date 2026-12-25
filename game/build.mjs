// Bundles the game into one self-contained HTML file.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const minify = !process.argv.includes('--dev');
const result = await build({
  entryPoints: ['game/src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify,
  write: false,
  legalComments: 'none',
});
const js = result.outputFiles[0].text;
const shell = readFileSync('game/shell.html', 'utf8');
const html = shell.replace('/*__GAME__*/', () => js);
mkdirSync('game/dist', { recursive: true });
writeFileSync('game/dist/index.html', html);
const kb = (html.length / 1024).toFixed(0);
console.log(`built game/dist/index.html  (${kb} KB, js ${(js.length / 1024).toFixed(0)} KB)`);
