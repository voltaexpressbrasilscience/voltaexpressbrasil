// C8: cada tela com o seu nome na aba. C6: sem resposta do servidor, a troca de senha não prende o botão.
import { test, expect } from "@playwright/test";
import { simular, novoEstado, entrar } from "./banco.mjs";

test("o título da aba muda em cada tela", async ({ context, page }) => {
  await simular(context, novoEstado());
  const publicas = { "/": /^Volta Express \| Frete de retorno/, "/login": "Entrar", "/cadastro": "Criar conta", "/esqueci-senha": "Recuperar senha", "/privacidade": "Política de Privacidade", "/termos": "Termos de Uso", "/nao-existe": "Página não encontrada" };
  const comLogin = { "/buscar": "Oportunidades", "/criar-anuncio": "Criar anúncio", "/matching": "Match de frete", "/painel": "Meu painel", "/perfil": "Meu perfil" };
  const conferir = async (telas) => {
    for (const [caminho, nome] of Object.entries(telas)) {
      await page.goto(caminho);
      await expect(page).toHaveTitle(typeof nome === "string" ? `${nome} | Volta Express` : nome);
    }
  };
  await conferir(publicas);
  await page.goto("/painel"); // sem conta, a tela com login leva a Entrar, e o título acompanha
  await expect(page).toHaveTitle("Entrar | Volta Express");
  await entrar(page);
  await expect(page).toHaveTitle(publicas["/"]); // trocou de tela sem recarregar
  await conferir(comLogin);
});

test("troca de senha sem resposta: avisa em 10 segundos e não pede a senha de novo", async ({ context, page }) => {
  await simular(context, novoEstado());
  await entrar(page);
  await expect(page.getByRole("heading", { level: 1, name: /voltaria vazio/ })).toBeVisible();
  let trocas = 0;
  await context.route(/\/auth\/v1\/user/, async (r) => {
    if (r.request().method() !== "PUT") return r.fallback();
    if (++trocas === 1) { await new Promise((ok) => setTimeout(ok, 13_000)); return r.abort().catch(() => {}); }
    return r.fulfill({ status: 422, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ code: 422, error_code: "same_password", msg: "New password should be different from the old password." }) });
  });
  await context.route(/\/auth\/v1\/logout/, () => {}); // nunca responde

  await page.goto("/reset-password");
  await page.getByPlaceholder("Mínimo 8 caracteres").fill("Exemplo#2026");
  await page.getByPlaceholder("Repita a nova senha").fill("Exemplo#2026");
  await page.getByRole("button", { name: "Redefinir senha" }).click();
  await expect(page.getByRole("button", { name: "Redefinindo..." })).toBeDisabled();
  await expect(page.getByText("O servidor não respondeu")).toBeVisible({ timeout: 12_000 });
  await page.getByRole("button", { name: "Redefinir senha" }).click();
  await expect(page.getByText("Senha redefinida com sucesso!")).toBeVisible({ timeout: 25_000 });
  await expect(page).toHaveURL(/\/$/);
  expect(trocas).toBe(2);
});
