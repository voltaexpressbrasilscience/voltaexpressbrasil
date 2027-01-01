// C3: o fluxo principal de ponta a ponta. Entrar, anunciar a volta, achar a carga e abrir o WhatsApp.
import { test, expect } from "@playwright/test";
import { simular, novoEstado, entrar } from "./banco.mjs";

test.use({ reducedMotion: "reduce" });

test("entrar, anunciar a volta, achar a carga e ter interesse", async ({ page, context }) => {
  const est = novoEstado();
  await simular(context, est);
  const chamada = (nome) => est.chamadas.filter((c) => c.rota.endsWith(`/rpc/${nome}`));

  await page.goto("/matching"); // sem login, a tela leva ao login
  await page.waitForURL(/\/login/);
  await entrar(page);

  await page.goto("/criar-anuncio?volta=ida-1");
  await expect(page.locator("#origem-cidade")).toHaveValue("São Paulo");
  await expect(page.locator("#destino-cidade")).toHaveValue("Juiz de Fora");
  await page.getByRole("button", { name: /publicar/i }).click();
  await page.waitForURL(/\/painel/);
  expect(chamada("vt_criar_anuncio")).toHaveLength(1);
  expect(chamada("vt_criar_anuncio")[0].dados.p).toMatchObject({ tipo: "V", placa: "ABC1D23", origem_cidade: "São Paulo", origem_uf: "SP", destino_cidade: "Juiz de Fora", destino_uf: "MG" });
  await expect(page.locator("main")).toContainText(/São Paulo\/SP[\s\S]*Juiz de Fora\/MG/);

  await page.goto("/matching");
  await page.locator("#m-carroceria").click();
  await page.getByRole("option", { name: "Baú", exact: true }).click();
  await page.locator("#m-origem-cidade").fill("São Paulo");
  await page.locator("#m-destino-cidade").fill("Juiz de Fora");
  await page.getByRole("button", { name: "Encontrar cargas" }).click();
  await expect(page.getByRole("button", { name: /Carga de São Paulo\/SP para Juiz de Fora\/MG/ })).toBeVisible();
  await expect(page.getByLabel(/Compatibilidade 88 de 100/)).toBeVisible();
  expect(chamada("vt_match_cargas")[0].dados.p).toMatchObject({ tipo_carroceria: "Baú", origem_cidade: "São Paulo", destino_cidade: "Juiz de Fora" });

  const [janela] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: /tenho interesse/i }).click()]);
  await janela.waitForURL(/api\.whatsapp\.com\/send\?phone=5532988887777/);
  expect(chamada("vt_registrar_interesse")[0].dados).toEqual({ p_anuncio: "carga-1", p_score: 88 });
});
