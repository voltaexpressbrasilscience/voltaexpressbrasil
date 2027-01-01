// Testes no navegador (C3, C8 e C11 do MVP), com o banco simulado em e2e/banco.mjs: nada sai do localhost.
// Uso: npm run build  →  npm run e2e   (o build precisa das 2 variáveis VITE_SUPABASE_* do workflow)
// E2E_CHROMIUM=<caminho> usa um Chromium que já está no computador, em vez do que o Playwright baixa.
import { defineConfig, devices } from "@playwright/test";

const PORTA = 5514; // a mesma do e2e/banco.mjs
const launchOptions = process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM } : {};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3, // com mais, as telas demoram e os testes falham sem defeito
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0, // a 2ª tentativa só separa o instável do quebrado
  failOnFlakyTests: !!process.env.CI, // passar só na 2ª tentativa também reprova
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORTA}`, trace: "retain-on-failure", launchOptions },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --port ${PORTA} --strictPort --host localhost`,
    url: `http://localhost:${PORTA}/`,
    reuseExistingServer: false,
  },
});
