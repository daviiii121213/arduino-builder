// Gera src/wasm-pkg/wasm-b64.ts com o núcleo WebAssembly comprimido (gzip) em base64.
// A versão web descompacta no navegador (DecompressionStream): arquivo menor, abertura mais rápida.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const raw = readFileSync("src/wasm-pkg/plu_wasm_bg.wasm");
const gz = gzipSync(raw, { level: 9 });
const b64 = gz.toString("base64");
writeFileSync("src/wasm-pkg/wasm-b64.ts", `// Gerado por scripts/embed-wasm.mjs — não editar.\nexport const WASM_GZ_B64 = "${b64}";\n`);
console.log(`núcleo: ${(raw.length / 1e6).toFixed(2)} MB → gzip ${(gz.length / 1e6).toFixed(2)} MB`);
