// C8: de 600 a 1279 px, o telefone, o e-mail e os links do rodapé e o botão do cartão ficam em 1 linha.
import { test, expect } from "@playwright/test";
import { simular, novoEstado, entrar } from "./banco.mjs";

const linhas = (e) => {
  const nos = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), topos = [];
  for (let n; (n = nos.nextNode()); ) {
    const r = document.createRange(); r.selectNodeContents(n);
    for (const c of r.getClientRects()) if (c.width > 1 && !topos.some((t) => Math.abs(t - c.top) < c.height * 0.6)) topos.push(c.top);
  }
  return topos.length;
};
const LARGURAS = [600, 640, 700, 767, 768, 800, 900, 1000, 1023, 1024, 1134, 1135, 1217, 1223, 1279, 1280];

test("rodapé: telefone, e-mail e links em 1 linha", async ({ context, page, isMobile }) => {
  test.skip(isMobile, "as larguras são as mesmas nos 2 projetos");
  await simular(context, novoEstado());
  await page.goto("/");
  const rodape = page.locator("footer");
  const links = rodape.locator("a:not([aria-label*='da Volta Express Brasil'])");
  await expect(links.first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of LARGURAS) {
    await page.setViewportSize({ width, height: 900 });
    for (const link of await links.all()) expect(await link.evaluate(linhas), `"${await link.innerText()}" a ${width} px`).toBe(1);
  }
  // Com letra larga, uma linha pode quebrar, mas nunca no meio do número do telefone, nem com a página rolando de lado.
  await rodape.evaluate((r) => { r.style.fontFamily = 'Verdana, "DejaVu Sans", sans-serif'; });
  for (const width of [320, ...LARGURAS]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await rodape.locator("a[href*='wa.me'] .whitespace-nowrap").evaluate(linhas), `telefone a ${width} px, com letra larga`).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `rolagem a ${width} px`).toBe(0);
  }
});

test("cartão: o botão Tenho interesse em 1 linha", async ({ context, page, isMobile }) => {
  test.skip(isMobile, "as larguras são as mesmas nos 2 projetos");
  await simular(context, novoEstado());
  await entrar(page);
  await page.goto("/buscar");
  const botao = page.getByRole("button", { name: /^Tenho interesse/ }).first();
  await expect(botao).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [600, 640, 650, 700, 767, 768, 800, 900, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await botao.evaluate(linhas), `botão a ${width} px`).toBe(1);
  }
});
