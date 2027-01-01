// Match no celular: a página não rola para o lado e, depois da busca, o 1º cartão aparece livre do aviso.
import { test, expect } from "@playwright/test";
import { simular, novoEstado, entrar } from "./banco.mjs";

test.use({ reducedMotion: "reduce" });
const sobra = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** O centro do elemento está na tela, sem o aviso nem o cabeçalho por cima? */
const livre = (alvo) => alvo.evaluate((el) => {
  const r = el.getBoundingClientRect();
  const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return r.top >= 0 && r.bottom <= innerHeight && !!topo && !topo.closest("[data-sonner-toast], header");
});
const buscar = async (page) => {
  await page.goto("/matching");
  await page.locator("#m-carroceria").click();
  await page.getByRole("option", { name: "Baú", exact: true }).click();
  await page.getByRole("button", { name: "Encontrar cargas" }).click();
};

test.beforeEach(async ({ context, page }) => {
  await simular(context, novoEstado());
  await entrar(page);
});

for (const width of [320, 375, 412]) {
  test(`match a ${width} px: sem rolagem lateral e com o resultado à vista`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await buscar(page);
    const titulo = page.getByRole("heading", { name: /^1 resultado/ });
    await expect(titulo).toBeVisible();
    await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
    await page.waitForTimeout(500); // o aviso termina de subir; ele fica 4 s, então mede-se antes de esperar o foco
    expect.soft(await sobra(page), "aba do caminhão").toBe(0);
    expect.soft(await livre(titulo), "título à vista, fora do cabeçalho").toBe(true);
    expect.soft(await livre(page.getByText("Carga disponível").first()), "topo do cartão livre do aviso").toBe(true);
    await expect.soft(titulo).toBeFocused();
    await page.getByRole("tab", { name: "Encontrar caminhão" }).click();
    await expect(page.locator("#e-categoria")).toBeVisible();
    expect(await sobra(page), "aba da carga").toBe(0);
  });
}
test("match no computador: a busca não leva o foco nem rola a tela", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/matching");
  await page.locator("#m-carroceria").click();
  await page.getByRole("option", { name: "Baú", exact: true }).click();
  const botao = page.getByRole("button", { name: "Encontrar cargas" });
  await botao.scrollIntoViewIfNeeded();
  const antes = await page.evaluate(() => scrollY);
  await botao.click();
  await expect(page.getByRole("heading", { name: /^1 resultado/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^1 resultado/ })).not.toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(antes);
});
