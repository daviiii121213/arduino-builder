import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Versão web instalável (PWA): HTML único + manifesto, ícones e service worker.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: "./",
  publicDir: "pwa-public",
  define: { "import.meta.env.VITE_WEB_DEMO": JSON.stringify("1"), "import.meta.env.VITE_PWA": JSON.stringify("1") },
  build: { target: "es2021", outDir: "dist-pwa", assetsInlineLimit: 100000000 },
});
