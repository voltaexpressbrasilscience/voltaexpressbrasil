/*
 * P-09 (C7): o App (pacote inicial) não traz o que nenhuma tela usa.
 * Toaster do Radix: os avisos usam o Sonner. Tooltip: só o ui/sidebar usa, e ele traz o próprio provider.
 * framer-motion: só a home usa, e o MotionConfig fica nela.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const app = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");

describe("pacote inicial enxuto", () => {
  it.each(["@/components/ui/toaster", "@/components/ui/tooltip", "framer-motion"])("o App não importa %s", (modulo) => {
    expect(app).not.toContain(`from "${modulo}"`);
  });
});

/* Cada tela de src/pages entra no App só por lazy(): um import direto puxaria a tela para o pacote inicial. */
describe("telas sob demanda", () => {
  const codigo = app.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const telas = readdirSync(resolve(__dirname, "../pages"))
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => f.replace(/\.tsx$/, ""));

  it("acha as telas", () => {
    expect(telas.length).toBeGreaterThanOrEqual(13);
  });

  it.each(telas)("%s entra por lazy() e nunca por import direto", (tela) => {
    expect(codigo).toContain(`lazy(() => import("./pages/${tela}"))`);
    expect(codigo).not.toMatch(new RegExp(String.raw`import\s+\w+\s+from\s+["'](\./|@/)pages/${tela}["']`));
  });
});
