// Os pontos em que a pessoa ficava sem saída na simulação de 28/12/2026: e-mail por confirmar, link vencido, senha curta,
// distância que não veio e mapa que não abre.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { simular, novoEstado, entrar, linkDoEmail } from "./banco.mjs";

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
  test(`cadastro a ${width} px: só o e-mail, e o link abre a tela que termina`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    const est = novoEstado();
    est.incompleto = true;
    est.respostas = ["cpf_em_uso"];
    await simular(context, est);
    const h1 = page.getByRole("heading", { level: 1 });
    const pedidos = () => est.chamadas.filter((c) => c.rota === "/auth/v1/otp");

    await page.clock.install();
    await page.goto("/cadastro?perfil=caminhao");
    await expect(page.locator("#email")).toBeVisible();
    await semFalhas(page);
    await page.locator("#email").fill(EMAIL);
    await page.getByRole("button", { name: "Receber o link" }).click();
    await expect(h1).toHaveText("Abra seu e-mail");
    await expect(h1).toBeFocused();
    await expect(h1).toBeInViewport();
    await semFalhas(page);
    await expect(page.getByText(/^Dá para pedir outro em \d+ s\.$/)).toBeVisible();
    await page.clock.fastForward(61_000);
    await page.getByRole("button", { name: "Enviar o e-mail de novo" }).click();
    await expect(page.getByText(/^Pedido feito/)).toBeVisible();
    expect(pedidos().map((c) => c.dados.email)).toEqual([EMAIL, EMAIL]);
    expect(JSON.stringify(pedidos())).not.toMatch(/password|documento/);

    // O link do e-mail
    await page.goto(linkDoEmail());
    await expect(h1).toHaveText("Termine seu cadastro");
    await expect(page.getByRole("radio", { name: /Tenho caminhão/ })).toHaveAttribute("aria-checked", "true");
    await semFalhas(page);
    await page.locator("#nome").fill("Pessoa Teste");
    await page.locator("#cpf").fill("529.982.247-25");
    await page.locator("#telefone").fill("(32) 98888-7777");
    await page.locator("#senha").pressSequentially("abc1234");
    await page.locator("#aceite").click();
    const criar = page.getByRole("button", { name: "Criar minha conta" });
    await criar.click();
    expect(await page.locator("#senha").evaluate((el) => el.validity.tooShort)).toBe(true); // 7 letras não passam
    await page.locator("#senha").fill("senha-boa-123");
    await criar.click();
    await expect(page.locator("#cpf-erro")).toContainText("Este CPF já está em outra conta");
    await expect(page.locator("#cpf")).toBeFocused();
    await expect(page.locator("#cpf-erro")).toBeInViewport();
    await semFalhas(page);
    await criar.click();
    await expect(page).toHaveURL(/:5514\/$/);
    const ordem = est.chamadas.filter((c) => (c.rota === "/auth/v1/user" && c.metodo === "PUT") || c.rota.endsWith("/vt_completar_cadastro")).map((c) => c.rota.split("/").pop());
    expect(ordem).toEqual(["user", "vt_completar_cadastro", "user", "vt_completar_cadastro"]); // a senha antes dos dados

    // Completa, a conta anda pelas telas sem voltar ao cadastro.
    await page.goto("/painel");
    await expect(h1).toHaveText(/Meu painel/i);
  });
}

test("parou no meio: de qualquer tela, volta para a que falta; os Termos abrem", async ({ page, context }) => {
  const est = novoEstado();
  est.incompleto = true;
  await simular(context, est);
  const h1 = page.getByRole("heading", { level: 1 });
  await page.goto(linkDoEmail());
  await expect(h1).toHaveText("Termine seu cadastro");
  for (const rota of ["/", "/painel", "/criar-anuncio", "/perfil"]) {
    await page.goto(rota);
    await expect(h1, rota).toHaveText("Termine seu cadastro");
  }
  await page.goto("/termos");
  await expect(h1).toHaveText(/Termos/);
  // "Esqueci a senha" cai na mesma tela, que já cria a senha
  await page.goto(linkDoEmail("/reset-password").replace("type=signup", "type=recovery"));
  await expect(h1).toHaveText("Termine seu cadastro");
});

test("sem o link, a tela de terminar explica, a 320 e 1280 px", async ({ page, context }) => {
  await simular(context, novoEstado());
  await page.goto("/completar-cadastro");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Abra o link do e-mail");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await semFalhas(page);
  }
  await page.getByRole("link", { name: "Pedir outro link" }).click();
  await expect(page).toHaveURL(/\/cadastro$/);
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
