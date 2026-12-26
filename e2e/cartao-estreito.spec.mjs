// Cartão do anúncio: em tela estreita, o nome do anunciante aparece inteiro e a data ocupa no máximo 2 linhas.
import { test, expect } from "@playwright/test";
import { simular, novoEstado, entrar } from "./banco.mjs";

for (const width of [320, 360, 375, 412, 640, 768, 1024, 1280]) {
  test(`cartão a ${width} px`, async ({ context, page }) => {
    await simular(context, novoEstado());
    await entrar(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/buscar");
    const medir = () => page.evaluate(() => {
      const valor = [...document.querySelectorAll("p")].find((p) => p.textContent === "Valor").parentElement;
      const rodape = valor.parentElement; const bloco = valor.previousElementSibling;
      const nome = bloco.querySelector("span.truncate"); const data = bloco.querySelector("p");
      const linhas = new Set([...data.querySelectorAll("span")].flatMap((e) => [...e.getClientRects()]).map((r) => Math.round(r.top))).size; // só o texto, sem o ícone
      return { corte: nome.scrollWidth - nome.clientWidth, linhas, altura: Math.round(rodape.getBoundingClientRect().height), sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    await expect(page.getByText("Valor", { exact: true }).first()).toBeVisible();
    const m = await medir();
    expect(m.corte).toBeLessThanOrEqual(0);
    expect(m.linhas).toBeLessThanOrEqual(2);
    expect(m.sobra).toBeLessThanOrEqual(0);
  });
}
