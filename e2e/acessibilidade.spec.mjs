// C8: axe WCAG 2.2 AA em todas as telas; o teclado não perde de vista o item em foco; o menu do celular segura o foco.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { simular, novoEstado, entrar } from "./banco.mjs";

const PUBLICAS = ["/", "/login", "/cadastro", "/completar-cadastro", "/esqueci-senha", "/reset-password", "/privacidade", "/termos", "/rota-que-nao-existe"];
const COM_LOGIN = ["/buscar", "/criar-anuncio", "/matching", "/painel", "/perfil"];

test.use({ reducedMotion: "reduce" });
test.beforeEach(({ context }) => simular(context, novoEstado()));

const abrir = async (page, rota) => {
  if (COM_LOGIN.includes(rota)) await entrar(page);
  await page.goto(rota);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
};
const semViolacoes = async (page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};

for (const rota of [...PUBLICAS, ...COM_LOGIN]) {
  test(`axe em ${rota}`, async ({ page }) => {
    await abrir(page, rota);
    await semViolacoes(page);
    // O axe não acusa <button> dentro de <a>: cada item tem de ser uma parada só do Tab.
    const menu = page.getByRole("button", { name: "Abrir menu" });
    if (await menu.isVisible()) await menu.click();
    expect(await page.locator("a a, a button, button a, button button, a [tabindex], button [tabindex]").allTextContents()).toEqual([]);
  });

  test(`Shift+Tab: o cabeçalho não cobre o item em foco em ${rota}`, async ({ page }) => {
    await abrir(page, rota);
    await page.locator("a[href]:visible").last().focus();
    const cobertos = [];
    let paradas = 0;
    for (; paradas < 150; paradas++) {
      const item = await page.evaluate(() => {
        const e = document.activeElement, topo = document.querySelector("header");
        if (e === document.body || topo?.contains(e)) return null;
        const px = topo ? topo.getBoundingClientRect().bottom - e.getBoundingClientRect().top : 0;
        // Mais alto que a tela não cabe de jeito nenhum; e até 4 px é a animação de entrada do cartão.
        return { px: e.offsetHeight > innerHeight - topo?.offsetHeight ? 0 : px, nome: (e.textContent.trim() || e.id).slice(0, 40) };
      });
      if (!item) break;
      if (item.px > 4) cobertos.push(`"${item.nome}": ${Math.round(item.px)} px`);
      await page.keyboard.press("Shift+Tab");
    }
    expect(cobertos).toEqual([]);
    // As 2 telas curtas têm só o link do cabeçalho ou um botão.
    if (!["/reset-password", "/rota-que-nao-existe"].includes(rota)) expect(paradas).toBeGreaterThan(1);
  });
}

test("axe no Match com resultado e no detalhe aberto", async ({ page }) => {
  await abrir(page, "/matching");
  await page.locator("#m-carroceria").click();
  await page.getByRole("option", { name: "Baú", exact: true }).click();
  await page.getByRole("button", { name: "Encontrar cargas" }).click();
  await expect(page.getByRole("button", { name: /abrir detalhes/i })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await semViolacoes(page);
  await page.getByRole("button", { name: /abrir detalhes/i }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await semViolacoes(page);
});

for (const conta of [false, true]) {
  test(`menu do celular ${conta ? "com" : "sem"} conta: segura o foco, fecha com Esc e ao tocar fora`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    if (conta) await entrar(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const botao = page.getByRole("button", { name: /^(Abrir|Fechar) menu$/ });
    const noCabecalho = () => page.evaluate(() => !!document.activeElement.closest("header"));
    await botao.click();
    await expect(botao).toHaveAttribute("aria-expanded", "true"); // o próprio toque que abre não fecha
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      expect(await noCabecalho(), `Tab ${i + 1}`).toBe(true);
    }
    await botao.focus();
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("banner").getByRole(conta ? "button" : "link", { name: conta ? "Sair" : "Criar conta" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(botao).toHaveAttribute("aria-expanded", "false");
    await expect(botao).toBeFocused();
    await botao.click();
    await page.mouse.click(4, 690);
    await expect(botao).toHaveAttribute("aria-expanded", "false");
  });
}

test("menu no celular deitado: o último item é alcançado", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await entrar(page);
  await page.getByRole("button", { name: "Abrir menu" }).click();
  const sair = page.getByRole("banner").getByRole("button", { name: "Sair" });
  await sair.scrollIntoViewIfNeeded();
  await expect(sair).toBeInViewport({ ratio: 1 });
});

for (const width of [320, 375]) {
  test(`letra larga (Verdana) a ${width} px: nenhuma tela rola de lado`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 800 });
    await entrar(page);
    const rolam = [];
    for (const rota of [...PUBLICAS, ...COM_LOGIN]) {
      await page.goto(rota);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await page.addStyleTag({ content: '*, *::before, *::after { font-family: Verdana, "DejaVu Sans", sans-serif !important }' });
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (sobra > 0) rolam.push(`${rota}: ${sobra} px`);
    }
    expect(rolam).toEqual([]);
  });
}

test("menu do celular aberto: o fundo fica parado (inert) e volta ao fechar ou ao alargar a tela", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const botao = page.getByRole("button", { name: /^(Abrir|Fechar) menu$/ });
  const parados = () => page.evaluate(() => ["main", "footer"].map((s) => !!document.querySelector(s).closest("[inert]")));
  await botao.click();
  expect(await parados()).toEqual([true, true]);
  await page.keyboard.press("Escape");
  expect(await parados()).toEqual([false, false]);
  await botao.click();
  await page.setViewportSize({ width: 1280, height: 700 });
  await expect.poll(parados).toEqual([false, false]);
  await page.setViewportSize({ width: 375, height: 700 });
  await expect(botao).toHaveAttribute("aria-expanded", "false");
});

// Estes textos só aparecem depois de digitar ou de buscar; o axe da tela recém-aberta não os vê.
test("axe na troca de senha com os requisitos à vista", async ({ page }) => {
  await abrir(page, "/buscar");
  await page.goto("/reset-password");
  const [nova, repetir] = [page.getByLabel("Nova Senha", { exact: true }), page.getByLabel("Confirmar Nova Senha")];
  await expect(nova).toHaveAccessibleDescription(/^Use 8 caracteres ou mais/);
  await semViolacoes(page);
  for (const [senha, outra, aviso] of [["abcdefg1", "outra", "As senhas não coincidem"], ["Exemplo#2026", "Exemplo#2026", "Senhas coincidem"]]) {
    await nova.fill(senha);
    await repetir.fill(outra);
    await expect(page.getByText(aviso)).toBeVisible();
    await semViolacoes(page);
  }
});

test("axe em Oportunidades sem nenhum anúncio", async ({ page, context }) => {
  await simular(context, { ...novoEstado(), anuncios: [] });
  await abrir(page, "/buscar");
  await expect(page.getByText("Tente ajustar os filtros")).toBeVisible();
  await semViolacoes(page);
});
