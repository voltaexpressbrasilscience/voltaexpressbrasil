// Largura e toque medidos no navegador: a 320 e a 390 px, nenhuma tela rola de lado, nada clicável sai da tela
// e todo alvo tem pelo menos 24 px (WCAG 2.2). Link no meio de uma frase fica de fora, como na norma.
import { test, expect } from "@playwright/test";
import { simular, novoEstado, entrar } from "./banco.mjs";

const TELAS = {
  "sem login": ["/", "/login", "/cadastro", "/completar-cadastro", "/esqueci-senha", "/reset-password", "/termos", "/privacidade", "/nao-existe"],
  "com login": ["/", "/buscar", "/criar-anuncio", "/matching", "/painel", "/perfil"],
};

const medir = () => {
  const falhas = [], tela = document.documentElement;
  if (tela.scrollWidth > tela.clientWidth) falhas.push(`rola ${tela.scrollWidth - tela.clientWidth} px de lado`);
  for (const e of document.querySelectorAll("a, button, input, select, summary, [role=button]")) {
    const r = e.getBoundingClientRect(), estilo = getComputedStyle(e);
    if (r.width < 3 || r.height < 3 || estilo.visibility === "hidden" || estilo.opacity === "0") continue;
    const nome = `"${(e.textContent.trim() || e.getAttribute("aria-label") || e.id).slice(0, 40)}"`;
    if (r.right > tela.clientWidth + 1) falhas.push(`${nome} sai ${Math.round(r.right - tela.clientWidth)} px da tela`);
    const naFrase = estilo.display === "inline" && [...e.parentElement.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2);
    const antes = getComputedStyle(e, "::before"); // a caixa de aceite cresce por ele
    const extra = antes.position === "absolute" && antes.content !== "none" ? -2 * parseFloat(antes.top) || 0 : 0;
    if (!naFrase && Math.min(r.width, r.height) + extra < 24) falhas.push(`${nome} tem ${Math.round(r.width)} x ${Math.round(r.height)} px`);
  }
  return falhas;
};

// A área de toque da caixa de aceite não pode cobrir o link que está ao lado dela.
const linksCobertos = () => [...document.querySelectorAll("[role=checkbox]")].flatMap((c) => [...document.querySelectorAll(`label[for="${c.id}"] a`)]).flatMap((a) =>
  [...a.getClientRects()].flatMap((_, i) => {
    a.scrollIntoView({ block: "center" });
    const r = a.getClientRects()[i];
    return a.contains(document.elementFromPoint(r.left + 1, (r.top + r.bottom) / 2)) ? [] : [`o começo de "${a.textContent}" está coberto`];
  }));
// O pior caso do título: selos e nota que chegam até a borda.
const tituloSobOX = () => {
  const janela = document.querySelector("[role=dialog]"), titulo = janela.querySelector("h2");
  titulo.insertAdjacentHTML("beforeend", '<span style="flex: 1 1 100%">Refrigerado · Frete de retorno · nota 88 de 100, de ponta a ponta</span>');
  titulo.prepend(titulo.lastElementChild);
  const x = [...janela.querySelectorAll("button")].find((b) => /^(Fechar|Close)$/.test(b.textContent.trim())).getBoundingClientRect();
  return [...titulo.children].map((e) => e.getBoundingClientRect()).some((r) => r.right > x.left && r.left < x.right && r.top < x.bottom && r.bottom > x.top) ? ["o título passa por baixo do X"] : [];
};

for (const width of [320, 390]) {
  for (const [quem, telas] of Object.entries(TELAS)) {
    test(`largura e toque ${quem} a ${width} px`, async ({ context, page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 800 });
      await simular(context, { ...novoEstado(), semAceite: true }); // o Perfil mostra as 2 caixas de aceite
      if (quem === "com login") await entrar(page);
      const falhas = [];
      for (const tela of telas) {
        await page.goto(tela);
        await expect(page.locator("h1").first()).toBeVisible();
        await page.waitForLoadState("networkidle");
        falhas.push(...(await page.evaluate(medir)).map((f) => `${tela}: ${f}`), ...(await page.evaluate(linksCobertos)).map((f) => `${tela}: ${f}`));
      }
      if (quem === "com login") {
        await page.goto("/buscar");
        await page.getByRole("button", { name: /abrir detalhes/ }).first().click();
        await expect(page.getByRole("dialog")).toBeVisible();
        falhas.push(...(await page.evaluate(medir)).map((f) => `detalhe: ${f}`), ...(await page.evaluate(tituloSobOX)).map((f) => `detalhe: ${f}`));
      }
      expect(falhas).toEqual([]);
    });
  }
}
