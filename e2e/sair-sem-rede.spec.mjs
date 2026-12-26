// "Sair" sem rede (C6): 2 toques mostram 1 aviso e a sessão continua; com a rede de volta, sai.
import { test, expect } from "@playwright/test";
import { simular, novoEstado, entrar } from "./banco.mjs";

for (const [tela, viewport] of [["celular", { width: 390, height: 800 }], ["computador", { width: 1280, height: 800 }]]) {
  test(`Sair sem rede, ${tela}`, async ({ context, page }) => {
    await page.setViewportSize(viewport);
    await simular(context, novoEstado());
    await entrar(page);
    // Espera a tela inicial: um clique no menu durante a troca de tela se perde.
    await expect(page.getByRole("heading", { level: 1, name: /voltaria vazio/ })).toBeVisible();
    const sair = async () => {
      if (tela === "celular") await page.getByRole("button", { name: "Abrir menu" }).click();
      await page.getByRole("button", { name: "Sair" }).click();
    };

    const saida = /\/auth\/v1\/logout/;
    let cortados = 0;
    await context.route(saida, (r) => { cortados++; return r.abort("internetdisconnected"); });
    await sair();
    await sair();
    await expect.poll(() => cortados).toBe(2);
    await page.waitForTimeout(500); // tempo para um 2º aviso aparecer, se houvesse
    await expect(page.getByText("Você ainda não saiu da conta")).toHaveCount(1);
    await expect(page.getByText(/Sem conexão com o servidor/)).toHaveCount(1);

    await page.goto("/painel");
    await expect(page).toHaveURL(/painel/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await context.unroute(saida);
    await sair();
    await expect(page).toHaveURL(/login/);
    await page.goto("/painel"); // a sessão foi apagada de verdade: a tela com login não abre mais
    await expect(page).toHaveURL(/login/);
  });
}
