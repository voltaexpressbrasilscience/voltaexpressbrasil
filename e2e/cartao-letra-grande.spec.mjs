// C8: com a letra aumentada, nenhuma palavra se parte e nada do cartão fica cortado na borda (data, valor, etiquetas e botão), em Oportunidades e no Match.
import { test, expect } from "@playwright/test";
import { entrar, novoEstado, simular } from "./banco.mjs";

/** Textos que passam da área útil do cartão; ele esconde a sobra. Também conta as linhas da data. */
const medir = (cartao) => cartao.evaluate((el) => {
  const caixa = el.querySelector(".gap-4"), folga = parseFloat(getComputedStyle(caixa).paddingRight);
  const limite = caixa.getBoundingClientRect().right - folga + 0.5, fora = [], partidas = [], faixa = document.createRange();
  const textos = document.createTreeWalker(caixa, NodeFilter.SHOW_TEXT);
  let vistos = 0;
  while (textos.nextNode()) {
    const no = textos.currentNode;
    if (!no.data.trim() || no.parentElement.closest(".sr-only, .truncate")) continue; // o nome tem teste próprio
    vistos++;
    faixa.selectNodeContents(no);
    if ([...faixa.getClientRects()].some((r) => r.right > limite)) fora.push(no.data.trim());
    for (const palavra of no.data.matchAll(/\S+/g)) {
      faixa.setStart(no, palavra.index);
      faixa.setEnd(no, palavra.index + palavra[0].length);
      if (new Set([...faixa.getClientRects()].map((r) => Math.round(r.top))).size > 1) partidas.push(palavra[0]);
    }
  }
  const data = [...caixa.querySelectorAll("span")].find((s) => /^\d\d\/\d\d\/\d{4} – /.test(s.textContent));
  faixa.selectNodeContents(data);
  const nome = caixa.querySelector("span.text-sm.font-medium");
  const icone = data.parentElement.querySelector("svg").getBoundingClientRect();
  faixa.selectNodeContents([...data.childNodes].find((n) => n.nodeType === Node.TEXT_NODE)); // só o texto: o ícone pode estar dentro do trecho
  const linha1 = faixa.getClientRects()[0], meio = (r) => r.top + r.height / 2;
  const iconeNaLinha = Math.abs(meio(icone) - meio(linha1)) < linha1.height / 2 && icone.right <= linha1.left + 1;
  const botao = [...caixa.querySelectorAll("button")].find((b) => b.textContent.includes("·")), no = botao && [...botao.childNodes].find((n) => n.data?.includes("·"));
  const topo = (i) => { faixa.setStart(no, i); faixa.setEnd(no, i + 1); return Math.round(faixa.getBoundingClientRect().top); };
  const pontoSozinho = !!no && topo(no.data.indexOf("·")) !== topo(no.data.indexOf("·") - 2);
  return { iconeNaLinha, pontoSozinho, fora, partidas, vistos, linhasDaData: new Set([...faixa.getClientRects()].map((r) => Math.round(r.top))).size, lugarDoNome: nome.parentElement.clientWidth };
});
const letraDaTela = (page, letra) => page.addStyleTag({ content: `* { transition: none !important; animation: none !important } html { font-size: ${letra}% !important }` });

test.beforeEach(async ({ context, page, isMobile }) => {
  test.skip(isMobile, "as larguras são as mesmas nos 2 projetos");
  await simular(context, novoEstado());
  await entrar(page);
});

for (const letra of [100, 150, 200]) {
  test(`cartão inteiro com a letra a ${letra}%`, async ({ page }) => {
    await page.goto("/buscar");
    const daLista = page.locator("main ul.grid > li").first();
    await expect(daLista.getByText("Valor", { exact: true })).toBeVisible();
    await letraDaTela(page, letra);
    const conferir = async (cartao, onde, larguras) => {
      for (const width of larguras) {
        await page.setViewportSize({ width, height: 900 });
        const { iconeNaLinha, pontoSozinho, fora, partidas, vistos, linhasDaData, lugarDoNome } = await medir(cartao);
        expect(vistos, `textos medidos ${onde}`).toBeGreaterThan(6);
        expect(fora, `cortado ${onde} a ${width} px`).toEqual([]);
        expect(iconeNaLinha, `ícone do calendário na linha da data ${onde} a ${width} px`).toBe(true);
        expect(pontoSozinho, `"·" do botão separado de "interesse" ${onde} a ${width} px`).toBe(false);
        expect(partidas, `palavra partida ${onde} a ${width} px`).toEqual([]);
        if (letra === 100) {
          expect(linhasDaData, `linhas da data ${onde} a ${width} px`).toBe(1);
          expect(lugarDoNome, `lugar da foto, do nome e do selo ${onde} a ${width} px`).toBeGreaterThanOrEqual(192);
        }
      }
    };
    await conferir(daLista, "em Oportunidades", [320, 360, 392, 408, 424, 640, 728, 776, 1024, 1280]);

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/matching");
    await page.locator("#m-carroceria").click();
    await page.getByRole("option", { name: "Baú", exact: true }).click();
    await page.getByRole("button", { name: "Encontrar cargas" }).click();
    const nota = page.getByRole("img", { name: /Compatibilidade 88 de 100/ });
    await expect(nota).toBeVisible();
    await letraDaTela(page, letra);
    await conferir(page.locator("main .shadow-card", { has: nota }).last(), "no Match", [320, 340, 345, 350, 360, 375, 640, 680, 768, 1024, 1100, 1280]);
  });
}
