// P-09/C7: o que o navegador baixa antes da primeira tela (JS e CSS citados no dist/index.html) não passa do teto.
// Uso: depois do `npm run build`, `node scripts/teto-pacote.mjs`. Falha com código 1 se passar.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

// Teto em KB comprimidos (gzip). Medido em 08/12/2026 depois da P-09 (JS 116,4 KB e CSS 12,0 KB), com uma folga de cerca de 10%.
export const TETO_KB = { js: 128, css: 14 };

const dist = "dist";
const html = readFileSync(join(dist, "index.html"), "utf8");
const arquivos = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(js|css))"/g)].map((m) => ({ caminho: m[1], tipo: m[2] }));

const total = { js: 0, css: 0 };
for (const { caminho, tipo } of arquivos) {
  const kb = gzipSync(readFileSync(join(dist, caminho))).length / 1024;
  total[tipo] += kb;
  console.log(`${kb.toFixed(1).padStart(7)} KB  ${caminho}`);
}

let falhou = false;
for (const tipo of ["js", "css"]) {
  const ok = total[tipo] <= TETO_KB[tipo];
  if (!ok) falhou = true;
  console.log(`${ok ? "ok    " : "PASSOU"} ${tipo}: ${total[tipo].toFixed(1)} KB de ${TETO_KB[tipo]} KB (gzip)`);
}
process.exit(falhou ? 1 : 0);
