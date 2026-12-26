// Tablet em pé: o visitante vê o "Criar conta" no cabeçalho, sem abrir o menu. Esc fecha o menu recolhido.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { simular, novoEstado, entrar } from "./banco.mjs";

test.use({ reducedMotion: "reduce" });
test.beforeEach(async ({ context }) => { await simular(context, novoEstado()); });
const semFalhas = async (page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};

for (const [width, aVista] of [[375, false], [767, false], [768, true], [820, true], [1023, true], [1024, true], [1280, true]]) {
  test(`visitante a ${width} px: Criar conta ${aVista ? "à vista" : "só no menu"}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/buscar");
    const link = page.getByRole("banner").getByRole("link", { name: "Criar conta" });
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(link).toHaveCount(aVista ? 1 : 0);
    if (!aVista) return;
    await expect(link).toBeInViewport({ ratio: 1 });
    expect((await link.boundingBox()).height).toBe(width < 1024 ? 44 : 36);
    await page.waitForLoadState("networkidle");
    await semFalhas(page);
    await link.click();
    await page.waitForURL(/\/cadastro$/);
  });
}

test("com login, a 768 px: sem Criar conta", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await entrar(page);
  await expect(page.getByRole("button", { name: "Abrir menu" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Criar conta" })).toHaveCount(0);
});

for (const width of [375, 768]) {
  test(`a ${width} px, Esc fecha o menu e o foco volta ao botão`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/buscar");
    await page.getByRole("button", { name: "Abrir menu" }).press("Enter");
    await expect(page.getByRole("button", { name: "Fechar menu" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Fechar menu" })).not.toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Abrir menu" })).toBeFocused();
    await expect(page.getByRole("banner").getByRole("link", { name: "Entrar" })).toHaveCount(0);
  });
}
