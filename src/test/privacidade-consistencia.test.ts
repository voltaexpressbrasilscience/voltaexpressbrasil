/*
 * Coerência das constantes de privacidade, termos, contato e links.
 * O cadastro grava VERSAO_POLITICA e VERSAO_TERMOS (prova do aceite, LGPD); a página mostra o texto.
 * Se um mudar sem o outro, a prova e a página contam datas diferentes.
 */
import { describe, expect, it } from "vitest";
import { CONTATO, REDES, VERSAO_POLITICA, VERSAO_POLITICA_TEXTO, VERSAO_TERMOS, VERSAO_TERMOS_TEXTO } from "@/lib/privacidade";
import { LINKS } from "@/lib/links";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function textoDaData(iso: string): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}

describe("versões da política e dos termos", () => {
  it.each([
    ["política", VERSAO_POLITICA, VERSAO_POLITICA_TEXTO],
    ["termos", VERSAO_TERMOS, VERSAO_TERMOS_TEXTO],
  ])("%s: data ISO válida e igual ao texto da página", (_nome, iso, texto) => {
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const d = new Date(`${iso}T00:00:00Z`);
    expect(d.toISOString().slice(0, 10)).toBe(iso);
    expect(texto).toBe(textoDaData(iso));
  });
});

describe("contato", () => {
  it("o WhatsApp do link e o do texto são o mesmo número", () => {
    expect(CONTATO.whatsapp).toMatch(/^55\d{10,11}$/);
    expect(`55${CONTATO.whatsappTexto.replace(/\D/g, "")}`).toBe(CONTATO.whatsapp);
  });

  it("o e-mail tem formato de e-mail", () => {
    expect(CONTATO.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  });
});

describe("redes e links", () => {
  it("as redes usam https e não se repetem", () => {
    const urls = REDES.map((r) => r.url);
    for (const u of urls) expect(new URL(u).protocol).toBe("https:");
    expect(new Set(urls).size).toBe(urls.length);
    expect(new Set(REDES.map((r) => r.nome)).size).toBe(REDES.length);
  });

  it("os links do ecossistema usam https e as âncoras do Hub ficam sob o Hub", () => {
    for (const u of Object.values(LINKS)) expect(new URL(u).protocol).toBe("https:");
    expect(LINKS.hubPesquisa.startsWith(LINKS.hub)).toBe(true);
    expect(LINKS.hubExplicacoes.startsWith(LINKS.hub)).toBe(true);
  });
});
