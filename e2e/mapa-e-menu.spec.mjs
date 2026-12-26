// Match no celular: "ver no mapa" leva ao mapa. Tablet em pé: o menu do cabeçalho abre e cabe. Os dois sem falha no axe.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { simular, novoEstado, entrar } from "./banco.mjs";

test.use({ reducedMotion: "reduce" });
const semFalhas = async (page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};
test.beforeEach(async ({ context, page }) => {
  await simular(context, novoEstado());
  await entrar(page);
});

for (const width of [320, 375, 768]) {
  test(`match a ${width} px: a explicação da nota fica à vista e leva ao mapa`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/matching");
    await page.locator("#m-carroceria").click();
    await page.getByRole("option", { name: "Baú", exact: true }).click();
    for (const [lado, cidade, uf] of [["origem", "São Paulo", "SP"], ["destino", "Juiz de Fora", "MG"]]) {
      await page.locator(`#m-${lado}-cidade`).fill(cidade);
      await page.locator(`#m-${lado}-uf`).click();
      await page.getByRole("option", { name: uf, exact: true }).click();
    }
    await page.getByRole("button", { name: "Encontrar cargas" }).click();
    const titulo = page.getByRole("heading", { name: /^1 resultado/ });
    await expect(titulo).toBeFocused();
    const linha = titulo.locator("xpath=following-sibling::p[1]");
    await expect(linha).toContainText("notas estimadas");
    await expect(linha).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.waitForLoadState("networkidle");
    await semFalhas(page);
    await page.getByRole("button", { name: "ver no mapa" }).click();
    const mapa = page.getByRole("region", { name: "Mapa da busca" });
    await expect(mapa).toBeFocused();
    const topo = await mapa.evaluate((e) => [e.getBoundingClientRect().top, document.querySelector("header.sticky").getBoundingClientRect().bottom]);
    expect(topo[0]).toBeGreaterThanOrEqual(topo[1]);
    expect(topo[0]).toBeLessThan(300);
  });
}
test("tablet em pé (768 px): o menu abre, cabe e leva ao painel", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/buscar");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await semFalhas(page);
  await page.getByRole("banner").getByRole("link", { name: "Meu painel" }).click();
  await page.waitForURL(/\/painel/);
  await expect(page.getByRole("button", { name: "Abrir menu" })).toBeVisible();
});
