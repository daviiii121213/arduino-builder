// Compila a versão PWA em dist-pwa/ (para GitHub Pages).
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
execSync("node scripts/embed-wasm.mjs && npx vite build --config vite.pwa.config.ts", { stdio: "inherit" });
const html = readFileSync("dist-pwa/index.html", "utf8").replace(
  "<!--PWA-LINKS-->",
  '<link rel="manifest" href="./manifest.webmanifest" />\n    <link rel="apple-touch-icon" href="./apple-touch-icon.png" />',
);
writeFileSync("dist-pwa/index.html", html);
const sw = readFileSync("dist-pwa/sw.js", "utf8").replace("__BUILD__", Date.now().toString(36));
writeFileSync("dist-pwa/sw.js", sw);
writeFileSync("dist-pwa/.nojekyll", "");
console.log("PWA pronto em dist-pwa/");
