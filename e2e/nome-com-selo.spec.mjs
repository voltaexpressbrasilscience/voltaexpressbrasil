// Anunciante com foto e selo de perfil completo: o nome aparece no cartão e na janela, também com a letra a 200% no celular.
import { test, expect } from "@playwright/test";
import { entrar, novoEstado, simular } from "./banco.mjs";

const DONO = "11111111-1111-4111-8111-111111111111";
const NOME = "Transportadora Irmãos Albuquerque de Vasconcelos e Filhos";
const FOTO = "http://localhost:54321/storage/v1/object/public/foto.png";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

const medir = (peca) => peca.evaluate((el) => {
  const selo = el.querySelector('[aria-label="Perfil completo"]');
  const linha = selo.parentElement, nome = linha.querySelector("span.text-sm"), foto = linha.firstElementChild;
  const [l, n, s, f] = [linha, nome, selo, foto].map((e) => e.getBoundingClientRect());
  const letra = parseFloat(getComputedStyle(nome).fontSize);
  return { letrasPorLinha: Math.floor(n.width / letra), seloFora: s.right > l.right + 0.5, cortado: nome.scrollWidth > nome.clientWidth, aoLado: Math.abs(n.top + n.height / 2 - f.top - f.height / 2) < 2 };
});

for (const [width, letra] of [[320, 100], [375, 100], [1024, 100], [320, 200], [375, 200]]) {
  test(`nome com o selo a ${width} px, letra a ${letra}%`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    await simular(context, novoEstado());
    await context.route(/rpc\/vt_anunciantes/, (r) => (r.request().method() === "OPTIONS" ? r.fulfill({ status: 200, headers }) : r.fulfill({ headers, json: [{ user_id: DONO, nome: NOME, foto_url: FOTO }] })));
    await context.route(/foto\.png/, (r) => r.fulfill({ headers, contentType: "image/png", body: PNG }));
    await entrar(page);
    await page.goto("/buscar");
    await page.addStyleTag({ content: `* { transition: none !important; animation: none !important } html { font-size: ${letra}% !important }` });
    const cartao = page.locator("main ul.grid > li").filter({ hasText: NOME }).first();
    await expect(cartao.getByLabel("Perfil completo")).toBeVisible();
    const noCartao = await medir(cartao);
    expect(noCartao.letrasPorLinha, "largura do nome no cartão, em letras").toBeGreaterThanOrEqual(letra === 200 ? 3 : 10);
    expect(noCartao.seloFora, "selo fora da linha no cartão").toBe(false);
    expect(noCartao.aoLado, "com a letra normal, o nome fica ao lado da foto").toBe(letra === 100);
    if (letra === 200) expect(noCartao.cortado, "nome cortado no cartão").toBe(false);
    await cartao.getByRole("button", { name: /abrir detalhes/ }).click();
    const janela = page.getByRole("dialog");
    await expect(janela.getByLabel("Perfil completo")).toBeVisible();
    const naJanela = await medir(janela);
    expect(naJanela.cortado, "nome cortado na janela").toBe(false);
    expect(naJanela.seloFora, "selo fora da linha na janela").toBe(false);
    await page.keyboard.press("Escape");
    await cartao.getByLabel("Perfil completo").evaluate((e) => e.scrollIntoView({ block: "center" }));
  });
}
