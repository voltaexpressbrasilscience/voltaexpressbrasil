// Oportunidades: a linha da ordenação não alarga a coluna; as margens ficam iguais dos dois lados.
import { test, expect } from "@playwright/test";
import { entrar, novoEstado, simular } from "./banco.mjs";

test("de 320 a 1280 px, os cartões e a ordenação ficam dentro das margens", async ({ page, context }) => {
  const est = novoEstado();
  const [base] = est.anuncios;
  est.anuncios = Array.from({ length: 201 }, (_, i) => ({ ...base, id: `a-${1000 + i}` }));
  await simular(context, est);
  await entrar(page);
  await page.goto("/buscar");
  await expect(page.getByText("201 anúncios encontrados")).toBeVisible();
  for (const width of [320, 340, 360, 375, 414, 640, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const m = await page.evaluate(() => {
      const caixa = document.querySelector("main .container");
      const s = getComputedStyle(caixa);
      const b = caixa.getBoundingClientRect();
      const direita = (el) => Math.round(el.getBoundingClientRect().right);
      return {
        limite: Math.round(b.right - parseFloat(s.paddingRight)),
        cartao: direita(document.querySelector("main ul.grid")),
        ordem: direita(document.querySelector('[aria-label="Ordenar por"]')),
        filtros: direita(document.querySelector("aside")),
        icone: (() => {
          const campo = document.querySelector('[aria-label="Ordenar por"]');
          const i = campo.previousElementSibling.getBoundingClientRect();
          const c = campo.getBoundingClientRect();
          return { distancia: Math.round(c.left - i.right), mesmaLinha: i.top >= c.top && i.bottom <= c.bottom };
        })(),
      };
    });
    expect(m.icone, `${width} px: o ícone fica junto do campo`).toEqual({ distancia: 8, mesmaLinha: true });
    expect(Math.max(m.cartao, m.ordem, m.filtros), `${width} px: ${JSON.stringify(m)}`).toBeLessThanOrEqual(m.limite);
  }
});

test("um conteúdo largo não alarga a coluna dos anúncios", async ({ page, context }) => {
  await simular(context, novoEstado());
  await entrar(page);
  await page.goto("/buscar");
  await expect(page.getByText("1 anúncio encontrado")).toBeVisible();
  for (const width of [320, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    const [antes, depois] = await page.evaluate(() => {
      const coluna = document.querySelector("main ul.grid").parentElement;
      const antes = coluna.getBoundingClientRect().width;
      const largo = document.createElement("div");
      largo.style.width = "1500px";
      coluna.append(largo);
      const depois = coluna.getBoundingClientRect().width;
      largo.remove();
      return [antes, depois];
    });
    expect(depois, `${width} px`).toBe(antes);
  }
});
