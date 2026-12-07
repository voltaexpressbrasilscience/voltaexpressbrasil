/*
 * P-09 (C7): o App (pacote inicial) não traz o que nenhuma tela usa.
 * Toaster do Radix: os avisos usam o Sonner. Tooltip: só o ui/sidebar usa, e ele traz o próprio provider.
 * framer-motion: só a home usa, e o MotionConfig fica nela.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const app = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");

describe("pacote inicial enxuto", () => {
  it.each(["@/components/ui/toaster", "@/components/ui/tooltip", "framer-motion"])("o App não importa %s", (modulo) => {
    expect(app).not.toContain(`from "${modulo}"`);
  });
});
