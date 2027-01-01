// Cabeçalho: de 768 a 1100 px, nenhuma tela rola para o lado, com e sem login.
import { test, expect } from "@playwright/test";
import { simular, novoEstado, entrar } from "./banco.mjs";

const LARGURAS = [768, 769, 780, 799, 800, 801, 820, 834, 853, 900, 960, 1000, 1023, 1024, 1025, 1060, 1100];
const TELAS = { "sem login": ["/", "/buscar", "/login"], "com login": ["/", "/buscar", "/criar-anuncio", "/matching", "/painel", "/perfil"] };

for (const [quem, telas] of Object.entries(TELAS)) {
  // A fonte do site vem da internet e aqui é cortada; a Verdana, mais larga, serve de pior caso.
  for (const fonte of ["padrão", "Verdana"]) {
    test(`cabeçalho ${quem}, fonte ${fonte}: cabe de 768 a 1100 px`, async ({ context, page }) => {
      test.slow(); // 6 telas em 17 larguras
      await simular(context, novoEstado());
      if (quem === "com login") await entrar(page);
      const falhas = [];
      for (const tela of telas) {
        await page.goto(tela);
        await expect(page.locator("header.sticky")).toBeVisible();
        await expect(page.locator("main, form").first()).toBeVisible();
        if (fonte !== "padrão") await page.addStyleTag({ content: `* { font-family: ${fonte}, sans-serif !important; }` });
        for (const width of LARGURAS) {
          await page.setViewportSize({ width, height: 900 });
          const px = await page.evaluate(() => {
            const d = document.documentElement;
            const caixas = [...document.querySelectorAll("header.sticky > div:first-child > *")].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
            const colados = caixas.some((r, i) => i && r.left < caixas[i - 1].right - 0.5);
            const vaza = [...document.querySelectorAll("header.sticky a, header.sticky button")].some((e) => { const p = e.parentElement.getBoundingClientRect(); const r = e.getBoundingClientRect(); return r.width && r.right > p.right + 0.5; });
            return { sobra: d.scrollWidth - d.clientWidth, colados, vaza };
          });
          if (px.sobra || px.colados || px.vaza) falhas.push(`${tela} ${width}: ${px.sobra} px${px.colados ? " sobreposto" : ""}${px.vaza ? " vaza" : ""}`);
        }
      }
      expect(falhas).toEqual([]);
    });
  }
}

for (const quem of ["sem login", "com login"]) {
  test(`cabeçalho ${quem}: com a página rolada, o Tab dentro dele não move a página`, async ({ context, page }) => {
    await simular(context, novoEstado());
    if (quem === "com login") await entrar(page);
    await page.goto("/");
    // A tela é carregada depois do cabeçalho e, ao abrir, vai ao topo: insiste até a rolagem ficar.
    await expect.poll(() => page.evaluate(() => { const y = scrollY; window.scrollTo({ top: 1200, behavior: "instant" }); return y; })).toBeGreaterThan(500);
    const menu = page.getByRole("button", { name: "Abrir menu" });
    if (await menu.isVisible()) await menu.click();
    else await page.locator("header.sticky a:visible").first().focus({ preventScroll: true });
    const antes = await page.evaluate(() => scrollY);
    const paradas = [];
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("Tab");
      const p = await page.evaluate(() => (document.activeElement.closest("header.sticky") ? { y: scrollY, nome: document.activeElement.textContent.trim() } : null));
      if (!p) break;
      paradas.push(p);
    }
    expect(paradas.length).toBeGreaterThan(1);
    expect(paradas.filter((p) => p.y !== antes)).toEqual([]);
  });
}
