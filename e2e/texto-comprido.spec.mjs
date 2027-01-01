// Cidade, carroceria, carga e nome sem nenhum espaço: o cartão e a janela de detalhes mostram tudo, sem cortar nem rolar de lado.
import { test, expect } from "@playwright/test";
import { entrar, novoEstado, simular } from "./banco.mjs";

const LONGO = "Transportadora".repeat(5);
const DONO = "11111111-1111-4111-8111-111111111111";
const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

/* Cada pedaço de texto da peça que passa da borda dela. */
const vazam = (peca) => peca.evaluate((el) => {
  const limite = el.getBoundingClientRect().right + 0.5;
  const fora = [];
  const textos = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (textos.nextNode()) {
    const faixa = document.createRange();
    faixa.selectNodeContents(textos.currentNode);
    const cortado = textos.currentNode.parentElement.closest(".truncate, .sr-only");
    if (!cortado && [...faixa.getClientRects()].some((r) => r.right > limite)) fora.push(textos.currentNode.data);
  }
  return { fora, rola: el.scrollWidth - el.clientWidth };
});

for (const width of [320, 1024]) {
  test(`texto comprido sem espaço em ${width} px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    const est = novoEstado();
    est.anuncios[0].mercadoria_id = "m1";
    await simular(context, est);
    const troca = (rota, corpo) => context.route(rota, (r) => (r.request().method() === "OPTIONS" ? r.fulfill({ status: 200, headers }) : r.fulfill({ headers, json: corpo })));
    await troca(/rpc\/vt_anunciantes/, [{ user_id: DONO, nome: LONGO, foto_url: null }]);
    await troca(/rest\/v1\/vt_localizacao/, [{ id: "jf", cidade: LONGO, estado: "MG" }, { id: "sp", cidade: LONGO, estado: "SP" }]);
    await troca(/rest\/v1\/vt_carroceria/, [{ veiculo_id: "v1", tipo_carroceria: LONGO, refrigerado: false }]);
    await troca(/rest\/v1\/vt_mercadoria/, [{ id: "m1", descricao: LONGO, categoria_carga: "Carga seca", peso_kg: 1, volume_m3: 1 }]);
    await entrar(page);
    await page.goto("/buscar");
    const cartao = page.locator("main ul.grid > li").first();
    await expect(cartao).toContainText(LONGO);
    expect(await vazam(cartao)).toEqual({ fora: [], rola: 0 });
    await cartao.getByRole("button", { name: /abrir detalhes/ }).click();
    const janela = page.getByRole("dialog");
    await expect(janela).toContainText(LONGO);
    // O nome do anunciante aparece inteiro: nada na janela termina em reticências.
    await expect(janela.locator(".truncate")).toHaveCount(0);
    expect(await vazam(janela)).toEqual({ fora: [], rola: 0 });
  });
}
