import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    testTimeout: 15_000, // com a máquina cheia, as telas grandes passam dos 5 s do padrão
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Valores falsos só para os testes: o cliente do Supabase exige URL e chave ao ser importado.
    // Nenhum teste fala com o Supabase de verdade.
    env: {
      VITE_SUPABASE_URL: "http://localhost:54321",
      VITE_SUPABASE_PUBLISHABLE_KEY: "chave-falsa-de-teste",
      VITE_SITE_URL: "http://localhost:8080",
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
