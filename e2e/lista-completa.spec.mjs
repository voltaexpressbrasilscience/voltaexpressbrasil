// Oportunidades com 201 anúncios: os filtros valem para todos, e a lista aparece em partes, com o total.
import { test, expect } from "@playwright/test";
import { entrar, novoEstado, simular } from "./banco.mjs";

const abrir = async (page, context, total) => {
  const est = novoEstado();
  const [base] = est.anuncios;
  // O nº 0 é o mais antigo e o único que sai de São Paulo.
  est.anuncios = Array.from({ length: total }, (_, i) => ({
    ...base,
    id: `a-${String((i * 7919) % 100003).padStart(6, "0")}`,
    origem_id: i ? "jf" : "sp",
    destino_id: i ? "sp" : "jf",
    valor_sugerido: 1000 + i,
    created_at: new Date(Date.UTC(2026, 10, 1) + i * 60000).toISOString(),
  }));
  await simular(context, est);
  await entrar(page);
  await page.goto("/buscar");
  await expect(page.getByText(`${total} anúncios encontrados`)).toBeVisible();
};

for (const width of [320, 375, 1280]) {
  test(`201 anúncios em ${width} px: Ver mais, total e foco`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    await abrir(page, context, 201);
    const itens = page.locator("main ul.grid > li");
    await expect(itens).toHaveCount(24);
    await expect(page.getByText("Mostrando 24 de 201 anúncios")).toBeVisible();
    const botao = page.getByRole("button", { name: "Ver mais 24 anúncios" });
    expect((await botao.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await botao.focus();
    await page.keyboard.press("Enter");
    await expect(itens).toHaveCount(48);
    await expect(itens.nth(24)).toBeFocused();
    for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Ver mais 24 anúncios" }).click();
    await page.getByRole("button", { name: "Ver mais 9 anúncios" }).click();
    await expect(itens).toHaveCount(201);
    await expect(itens.nth(192)).toBeFocused();
    await expect(page.getByRole("button", { name: /^Ver mais/ })).toHaveCount(0);
    await expect(page.getByText("Mostrando 201 de 201 anúncios")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("o anúncio mais antigo aparece no filtro e na ordem, e outra ordem volta ao começo", async ({ page, context }) => {
  await abrir(page, context, 201);
  const itens = page.locator("main ul.grid > li");
  await page.getByRole("button", { name: "Ver mais 24 anúncios" }).click();
  await expect(itens).toHaveCount(48);
  await page.getByRole("combobox", { name: "Ordenar por" }).click();
  await page.getByRole("option", { name: "Mais antigos" }).click();
  await expect(itens).toHaveCount(24);
  await expect(itens.first()).toContainText("1.000");
  await page.getByRole("combobox", { name: /origem/i }).click();
  await page.getByRole("option", { name: "SP", exact: true }).click();
  await expect(page.getByText("1 anúncio encontrado")).toBeVisible();
  await expect(itens).toHaveCount(1);
  await expect(page.getByText(/^Mostrando/)).toHaveCount(0);
});

test("até 24 anúncios, nada muda: sem botão e sem contagem embaixo", async ({ page, context }) => {
  await abrir(page, context, 24);
  await expect(page.locator("main ul.grid > li")).toHaveCount(24);
  await expect(page.getByRole("button", { name: /^Ver mais/ })).toHaveCount(0);
  await expect(page.getByText(/^Mostrando/)).toHaveCount(0);
});

test("faltando 1, o botão diz no singular, e o contorno do foco aparece inteiro", async ({ page, context }) => {
  await abrir(page, context, 25);
  await page.getByRole("button", { name: "Ver mais 1 anúncio", exact: true }).focus();
  await page.keyboard.press("Enter");
  const novo = page.locator("main ul.grid > li").nth(24);
  await expect(novo).toBeFocused();
  const contorno = await novo.evaluate((el) => {
    const s = getComputedStyle(el);
    const cortam = [];
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflow !== "visible") cortam.push(p.className);
    return { estilo: s.outlineStyle, cortam };
  });
  expect(contorno.estilo).not.toBe("none");
  expect(contorno.cortam).toEqual([]);
});
