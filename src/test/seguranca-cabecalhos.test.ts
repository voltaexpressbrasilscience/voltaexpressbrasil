/*
 * P-11 (C9): cabeçalhos de segurança no Netlify (public/_headers) e Dependabot ligado.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const cabecalhos = readFileSync(resolve(__dirname, "../../public/_headers"), "utf8");
const dependabot = readFileSync(resolve(__dirname, "../../.github/dependabot.yml"), "utf8");
const csp = cabecalhos.match(/Content-Security-Policy-Report-Only: (.+)/)?.[1] ?? "";

describe("cabeçalhos de segurança", () => {
  it.each([
    "X-Content-Type-Options: nosniff",
    "Referrer-Policy: strict-origin-when-cross-origin",
    "X-Frame-Options: DENY",
  ])("todas as páginas mandam %s", (linha) => {
    expect(cabecalhos).toContain(linha);
  });

  it("a CSP libera o Supabase, o Google Maps e as fontes, e nada de eval", () => {
    expect(csp).toContain("connect-src 'self' https://*.supabase.co wss://*.supabase.co");
    expect(csp).toContain("https://maps.googleapis.com");
    expect(csp).toContain("https://fonts.gstatic.com");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("o Dependabot olha o npm e as actions", () => {
    expect(dependabot).toContain("package-ecosystem: npm");
    expect(dependabot).toContain("package-ecosystem: github-actions");
  });
});
