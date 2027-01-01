/*
 * P-08 (P37/P38): os tokens de cor têm contraste mínimo e os botões e campos têm 44 px no celular.
 * Lê o src/index.css de verdade, então uma troca de cor que quebre o contraste falha aqui.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buttonVariants } from "@/components/ui/button";

const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");
const bloco = (seletor: string) => css.slice(css.indexOf(seletor), css.indexOf("}", css.indexOf(seletor)));
const token = (b: string, nome: string): [number, number, number] => {
  const m = b.match(new RegExp(`--${nome}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`));
  if (!m) throw new Error(`token --${nome} não achado`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};

type Rgb = [number, number, number];
const rgb = ([h, s, l]: [number, number, number]): Rgb => {
  const S = s / 100, L = l / 100, a = S * Math.min(L, 1 - L);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)].map((x) => x * 255) as Rgb;
};
const sobre = (c: Rgb, fundo: Rgb, alfa: number): Rgb => c.map((v, i) => v * alfa + fundo[i] * (1 - alfa)) as Rgb;
const lum = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: Rgb, b: Rgb) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe.each([
  ["claro", ":root"],
  ["escuro", ".dark"],
])("tema %s", (_nome, seletor) => {
  const b = bloco(seletor);
  const t = (n: string) => rgb(token(b, n));

  it("a borda do campo (--input) tem pelo menos 3:1 com o fundo e o cartão", () => {
    expect(contraste(t("input"), t("background"))).toBeGreaterThanOrEqual(3);
    expect(contraste(t("input"), t("card"))).toBeGreaterThanOrEqual(3);
  });

  it("o texto dos selos verde e laranja tem pelo menos 4,5:1", () => {
    expect(contraste(t("success-texto"), sobre(t("success"), t("card"), 0.15))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(t("accent-texto"), sobre(t("accent"), t("card"), 0.1))).toBeGreaterThanOrEqual(4.5);
  });

  it("o laranja como texto (valor do anúncio, links) tem pelo menos 4,5:1 com o cartão e o fundo", () => {
    expect(contraste(t("accent-texto"), t("card"))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(t("accent-texto"), t("background"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("alvos de toque no celular (P38)", () => {
  it("o select e o input-otp também têm 44 px no celular", () => {
    for (const f of ["select", "input-otp"]) {
      expect(readFileSync(resolve(__dirname, `../components/ui/${f}.tsx`), "utf8")).toContain("max-md:h-11");
    }
  });

  it.each(["default", "sm", "icon"] as const)("o botão %s tem 44 px abaixo de 768 px", (size) => {
    expect(buttonVariants({ size })).toContain("max-md:h-11");
  });
});
