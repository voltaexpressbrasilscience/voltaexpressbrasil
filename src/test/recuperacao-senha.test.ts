/*
 * recuperacao-senha.test.ts — link de recuperação e endereço do site nos e-mails.
 */
import { describe, expect, it } from "vitest";
import { erroNoLink, estadoInicial, textoDoErro } from "@/lib/recuperacao-senha";
import { SITE_URL_PADRAO, siteUrl, urlDoSite } from "@/lib/site-url";

const VENCIDO = "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";

describe("erroNoLink", () => {
  it("link vencido: lê o error_code do hash", () => {
    expect(erroNoLink(VENCIDO)).toEqual({ codigo: "otp_expired", descricao: "Email link is invalid or has expired" });
  });
  it("também lê o erro na query (?error=...)", () => {
    expect(erroNoLink("", "?error=access_denied")?.codigo).toBe("access_denied");
  });
  it("link válido (#access_token=...&type=recovery): sem erro", () => {
    expect(erroNoLink("#access_token=x&type=recovery")).toBeNull();
    expect(erroNoLink("")).toBeNull();
  });
});

describe("estadoInicial", () => {
  it("link vencido: inválido, mesmo com sessão", () => {
    expect(estadoInicial({ hash: VENCIDO, temSessao: true })).toBe("invalido");
  });
  it("sessão de recuperação válida: pronto", () => {
    expect(estadoInicial({ hash: "", temSessao: true })).toBe("pronto");
  });
  it("sem sessão e sem erro (aberto direto): inválido", () => {
    expect(estadoInicial({ hash: "", temSessao: false })).toBe("invalido");
  });
  it("texto: vencido x inválido", () => {
    expect(textoDoErro({ codigo: "otp_expired", descricao: null })).toMatch(/venceu/);
    expect(textoDoErro(null)).toMatch(/inválido/);
  });
});

describe("site-url", () => {
  it("sem VITE_SITE_URL: domínio oficial", () => {
    expect(siteUrl("")).toBe(SITE_URL_PADRAO);
    expect(urlDoSite("/reset-password", "")).toBe("https://voltaexpress.com.br/reset-password");
  });
  it("com VITE_SITE_URL: usa o valor, sem barra no fim", () => {
    expect(urlDoSite("reset-password", "http://localhost:8080/")).toBe("http://localhost:8080/reset-password");
  });
  it("valor inválido (sem http ou com caminho): domínio oficial", () => {
    expect(siteUrl("voltaexpress.lovable.app")).toBe(SITE_URL_PADRAO);
    expect(siteUrl("https://x.com/app")).toBe(SITE_URL_PADRAO);
  });
});
