// Os pontos em que a pessoa ficava sem saída na simulação de 28/12/2026: e-mail por confirmar, link vencido, senha curta,
// distância que não veio e mapa que não abre.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { simular, novoEstado, entrar } from "./banco.mjs";

test.use({ reducedMotion: "reduce" });
const cabecalhos = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const EMAIL = "um.endereco.bem.comprido.para.caber.no.celular@teste.local";

async function responder(context, caminho, status, corpo) {
  const pedidos = [];
  await context.route((u) => u.port === "54321" && u.pathname === caminho, (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 200, headers: cabecalhos });
    pedidos.push(r.request().postDataJSON());
    return r.fulfill({ status, headers: cabecalhos, json: corpo });
  });
  return pedidos;
}
const semFalhas = async (page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};

for (const width of [320, 375, 1280]) {
  test(`cadastro a ${width} px: manda abrir o e-mail, pede outro, e o login também ajuda`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    await simular(context, novoEstado());
    await responder(context, "/auth/v1/signup", 200, { id: "x", email: EMAIL, identities: [] });
    await responder(context, "/auth/v1/token", 400, { code: "email_not_confirmed", msg: "Email not confirmed" });
    const reenvios = await responder(context, "/auth/v1/resend", 200, {});

    await page.clock.install();
    await page.goto("/cadastro?perfil=caminhao");
    await page.locator("#nome").fill("Pessoa Teste");
    await page.locator("#cpf").fill("529.982.247-25");
    await page.locator("#email").fill(EMAIL);
    await page.locator("#telefone").fill("(32) 98888-7777");
    await page.locator("#senha").fill("abc1234");
    await page.locator("#aceite").click();
    const criar = page.getByRole("button", { name: "Criar minha conta" });
    await criar.click();
    expect(await page.locator("#senha").evaluate((el) => el.validity.tooShort)).toBe(true); // 7 letras não passam

    await page.locator("#senha").fill("senha-boa-123");
    await criar.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Confirme seu e-mail");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    await semFalhas(page);
    await expect(page.getByText(/^Dá para pedir outro em \d+ s\.$/)).toBeVisible();
    await expect(page.getByText(/valem os dados e a senha da primeira vez/)).toBeVisible();
    await page.clock.fastForward(61_000);
    await page.getByRole("button", { name: "Enviar o e-mail de novo" }).click();
    await expect(page.getByText(/^Pedido feito/)).toBeVisible();

    await page.getByRole("link", { name: "Entre", exact: true }).click();
    await page.locator("#login-email").fill(EMAIL);
    await page.locator("#login-senha").fill("senha-boa-123");
    await page.locator("form").getByRole("button", { name: /^entrar$/i }).click();
    await page.getByRole("button", { name: "Enviar o e-mail de novo" }).click();
    await expect(page.getByText(/^Pedido feito/)).toBeVisible();
    await semFalhas(page);
    expect(reenvios.map((r) => `${r.type} ${r.email}`)).toEqual(Array(2).fill(`signup ${EMAIL}`));
  });
}

test("dados recusados pelo servidor: texto neutro, com saída, a 320 e 375 px", async ({ page, context }) => {
  await simular(context, novoEstado());
  await responder(context, "/auth/v1/signup", 500, { code: "unexpected_failure", msg: "Database error saving new user" });
  await page.goto("/cadastro?perfil=caminhao");
  await page.locator("#nome").fill("Pessoa Teste");
  await page.locator("#cpf").fill("529.982.247-25");
  await page.locator("#email").fill(EMAIL);
  await page.locator("#telefone").fill("(32) 98888-7777");
  await page.locator("#senha").fill("senha-boa-123");
  await page.locator("#aceite").click();
  await page.getByRole("button", { name: "Criar minha conta" }).click();
  await expect(page.getByRole("alert")).toHaveText("Não foi possível criar a conta. Confira os dados. Se você já tem conta, entre ou recupere a senha.");
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 800 });
    await semFalhas(page);
  }
  await page.getByRole("alert").getByRole("link", { name: "entre" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("link de confirmação vencido: leva ao login e explica", async ({ page, context }) => {
  await simular(context, novoEstado());
  await page.goto("/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
  await expect(page.getByText(/^O link do e-mail venceu ou já foi usado/)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await semFalhas(page);
});

test("sem a distância: a tela diz, aceita os km e avisa do piso", async ({ page, context }) => {
  const est = novoEstado();
  await simular(context, est); // a função da distância responde 503
  await entrar(page);
  await page.goto("/criar-anuncio?volta=ida-1");
  await expect(page.getByText(/^Não achamos a distância/)).toBeVisible();
  await page.getByLabel("Distância da viagem em km (opcional)").fill("480");
  await page.getByLabel("Valor (R$)").fill("100");
  await expect(page.locator("#aviso-piso p")).toContainText(/abaixo do piso mínimo da ANTT.*3\.046,36/);
  await semFalhas(page);
  await page.getByRole("button", { name: "Publicar anúncio" }).click();
  await expect.poll(() => est.chamadas.find((c) => c.rota.endsWith("/rpc/vt_criar_anuncio"))?.dados?.p?.valor).toBe(100);
  const { p } = est.chamadas.find((c) => c.rota.endsWith("/rpc/vt_criar_anuncio")).dados;
  expect(p.distancia_km ?? null).toBeNull(); // o número digitado não vira rota
});

test("sem o mapa: aponta a lista, sem texto técnico", async ({ page, context }) => {
  await simular(context, novoEstado());
  await entrar(page);
  await page.goto("/buscar");
  await page.getByRole("button", { name: /^(ver )?(no )?mapa$/i }).or(page.getByRole("tab", { name: /mapa/i })).first().click();
  await expect(page.getByText("O mapa não está disponível agora")).toBeVisible({ timeout: 15_000 });
  expect(await page.locator("main").innerText()).not.toMatch(/VITE_/);
  await semFalhas(page);
  await page.getByRole("button", { name: "Ver a lista" }).click();
  await expect(page.getByRole("button", { name: "Lista", exact: true })).toBeFocused();
  await expect(page.getByText("O mapa não está disponível agora")).toHaveCount(0);
});

for (const width of [320, 375, 1280]) {
  test(`conta sem CPF a ${width} px: o painel leva ao Perfil, e o CPF de outra conta tem saída`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    const est = novoEstado();
    est.semCpf = true;
    await simular(context, est);
    await entrar(page);
    await page.goto("/criar-anuncio");
    await expect(page.getByText(/^Falta o CPF na sua conta/)).toBeVisible();
    await page.goto("/painel");
    await semFalhas(page);
    await page.getByRole("link", { name: "Veja no seu perfil" }).click();
    await context.route((u) => u.port === "54321" && u.pathname === "/rest/v1/vt_usuario", (r) => {
      if (r.request().method() !== "PATCH") return r.fallback();
      if ("documento" in r.request().postDataJSON()) return r.fulfill({ status: 409, headers: cabecalhos, json: { code: "23505", message: 'duplicate key value violates unique constraint "vt_usuario_documento_key"' } });
      return r.fulfill({ status: 200, headers: cabecalhos, json: [{ user_id: "x" }] }); // o resto, sem o CPF, é salvo
    });
    const campo = page.getByLabel(/CPF do responsável/);
    await campo.fill("529.982.247-25");
    await page.getByRole("button", { name: "Salvar Alterações" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Os outros dados foram" })).toBeInViewport();
    await expect(campo).toBeFocused();
    await semFalhas(page);
  });
}
