// C8: em celular estreito, ou com a letra em 200%, o texto dos botões do alto da página inicial não passa da borda.
import { test, expect } from "@playwright/test";
import { simular, novoEstado } from "./banco.mjs";

for (const letra of [16, 32]) {
  test(`a 320 px, com a letra em ${letra} px, os botões do início cabem inteiros`, async ({ context, page }) => {
    await simular(context, novoEstado());
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/");
    await page.addStyleTag({ content: `html { font-size: ${letra}px !important; }` });
    for (const nome of ["Tenho caminhão · Encontrar carga", "Tenho carga · Encontrar caminhão"]) {
      const botao = page.getByRole("link", { name: nome });
      await expect(botao).toBeVisible();
      const m = await botao.evaluate((b) => ({ sobraX: b.scrollWidth - b.clientWidth, sobraY: b.scrollHeight - b.clientHeight, altura: b.offsetHeight, direita: b.getBoundingClientRect().right }));
      expect(m.sobraX, nome).toBeLessThanOrEqual(0);
      expect(m.sobraY, nome).toBeLessThanOrEqual(0);
      expect(m.altura).toBeGreaterThanOrEqual(48);
      expect(m.direita).toBeLessThanOrEqual(320);
    }
  });
}
