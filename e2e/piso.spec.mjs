// Aviso de valor abaixo do piso da ANTT ao criar o anúncio, com a rota simulada de 480 km (carga geral, Portaria SUROC 22/2026):
// 3 eixos R$ 3.046,36; 5 eixos R$ 3.935,19; 6 eixos R$ 4.288,59.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { simular, novoEstado, entrar } from "./banco.mjs";

test.use({ reducedMotion: "reduce" });
const PAUSA = 800; // a de AvisoPiso.tsx
const cabecalhos = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

async function abrir(page, context, tipo, est = novoEstado()) {
  await simular(context, est);
  await context.route(/\/functions\/v1\/route-distance/, (r) => r.fulfill({ headers: cabecalhos, json: {
    distanceKm: 480, durationText: "7 h", overviewPolyline: "_p~iF~ps|U_ulLnnqC",
    startLocation: { lat: -23.55, lng: -46.63 }, endLocation: { lat: -21.76, lng: -43.35 },
  } }));
  await context.route(/\/rest\/v1\/vt_veiculo/, (r) => {
    if (r.request().method() !== "GET") return r.fallback();
    const v = { id: "v1", placa: "ABC1D23", tipo_veiculo: tipo, capacidade_peso_kg: 14000, capacidade_volume_m3: 45 };
    return r.fulfill({ headers: cabecalhos, json: (r.request().headers().accept ?? "").includes("vnd.pgrst.object") ? v : [v] });
  });
  await entrar(page);
  await page.goto("/criar-anuncio?volta=ida-1");
  await expect(page.getByRole("button", { name: /^(Usar|5 eixos)/ })).toBeVisible();
  return { valor: page.getByLabel("Valor (R$)"), regiao: page.locator("#aviso-piso"), caixa: page.locator("#aviso-piso p") };
}
const semFalhas = async (page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
};

test("digitar um valor certo não acusa nada no caminho; abaixo do piso avisa e deixa publicar", async ({ page, context }) => {
  const est = novoEstado();
  const { valor, regiao, caixa } = await abrir(page, context, "Truck", est);
  await regiao.evaluate((el) => { window.vistos = []; new MutationObserver(() => window.vistos.push(el.textContent)).observe(el, { childList: true, subtree: true, characterData: true }); });
  await valor.pressSequentially("3500", { delay: 100 });
  await page.waitForTimeout(PAUSA + 400);
  expect(await page.evaluate(() => window.vistos)).toEqual([]);

  await valor.fill("1000");
  await expect(caixa).toContainText(/abaixo do piso mínimo da ANTT.*3\.046,36.*3 eixos/);
  await page.getByRole("button", { name: "Publicar anúncio" }).click();
  await expect.poll(() => est.chamadas.find((c) => c.rota.endsWith("/rpc/vt_criar_anuncio"))?.dados?.p?.valor).toBe(1000);
});

for (const width of [320, 375, 390, 1280]) {
  test(`carreta a ${width} px: escolher 5 ou 6 eixos, e o aviso segue a escolha`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    const { valor, caixa } = await abrir(page, context, "Carreta");
    await valor.fill("4000");
    await expect(caixa).toContainText(/^Com 6 eixos.*4\.288,59.*3\.935,19/);
    await semFalhas(page);

    const cinco = page.getByRole("button", { name: /^5 eixos/ });
    const quadro = await page.getByRole("group", { name: /Quantos eixos/ }).boundingBox();
    const botao = await cinco.boundingBox();
    expect(botao.height).toBeGreaterThanOrEqual(44);
    expect(botao.x + botao.width).toBeLessThanOrEqual(quadro.x + quadro.width - 16);

    await cinco.click();
    await expect(valor).toHaveValue("3940");
    await expect(cinco).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(PAUSA + 400);
    await expect(caixa).toHaveCount(0);

    // O escolhido não muda de cor com o mouse em cima.
    const cor = () => cinco.evaluate((el) => `${getComputedStyle(el).backgroundColor} ${getComputedStyle(el).color}`);
    await page.mouse.move(1, 1);
    await page.waitForTimeout(300);
    const parado = await cor();
    await semFalhas(page);
    await cinco.hover();
    await page.waitForTimeout(300);
    expect(await cor()).toBe(parado);
  });
}
