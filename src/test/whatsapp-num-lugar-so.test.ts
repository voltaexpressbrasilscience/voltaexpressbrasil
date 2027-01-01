/*
 * O WhatsApp da empresa mora num lugar só: WHATSAPP, em src/lib/privacidade.ts.
 * Se alguém trocar lá e sobrar o número antigo em outro ponto do site, este teste diz onde.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTATO } from "@/lib/privacidade";

const FONTE = "/src/lib/privacidade.ts";
const EXEMPLO = "5532988887777"; // o exemplo dos campos do cadastro e do perfil: não é de ninguém da empresa
const site = import.meta.glob(["/src/**/*.{ts,tsx,css}", "!/src/test/**", "/public/*.{js,txt,webmanifest}"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
// A demonstração usa o WhatsApp da empresa em todos os anunciantes fictícios.
const extras = Object.fromEntries(["index.html", "docs/sql/02-popular-demo.sql"].map((f) => [`/${f}`, readFileSync(f, "utf8")]));

/** Números de celular do texto, sempre com o 55: link, escrito com pontuação ou só dígitos. */
export function celulares(texto: string): string[] {
  const achados = texto.match(/(?<![\w.,-])(?:\+?55\s?)?\(?[1-9]\d\)?\s?9\d{4}[-\s]?\d{4}(?![\w.,]*\d)/g) ?? [];
  return achados.map((n) => n.replace(/\D/g, "")).map((n) => (n.length === 13 ? n : `55${n}`));
}

const sobras = (arquivos: Record<string, string>, certo: string) =>
  Object.entries(arquivos).filter(([arq]) => arq !== FONTE).flatMap(([arq, texto]) => celulares(texto).filter((n) => n !== EXEMPLO && n !== certo).map((n) => `${arq}: ${n}`));

describe("WhatsApp da empresa num lugar só", () => {
  it("a fonte tem um celular com 55 e DDD, e o texto da tela sai dele", () => {
    expect(CONTATO.whatsapp).toMatch(/^55[1-9]\d9\d{8}$/);
    expect(CONTATO.whatsappTexto).toMatch(/^\(\d{2}\) 9\d{4}-\d{4}$/);
    expect(`55${CONTATO.whatsappTexto.replace(/\D/g, "")}`).toBe(CONTATO.whatsapp);
    expect(celulares(site[FONTE])).toEqual([CONTATO.whatsapp]);
  });

  it("nenhum outro ponto do site tem um número diferente", () => {
    expect(Object.keys(site).length).toBeGreaterThan(50);
    expect(sobras({ ...site, ...extras }, CONTATO.whatsapp)).toEqual([]);
  });

  it("no código do site, o número só está escrito na fonte", () => {
    const repetido = Object.entries(site).filter(([arq, t]) => arq !== FONTE && celulares(t).includes(CONTATO.whatsapp)).map(([arq]) => arq);
    expect(repetido).toEqual([]);
  });

  it("o próprio teste acusa: número antigo em link, por extenso ou só em dígitos", () => {
    for (const t of ["https://wa.me/5511900000000", "Fale no (11) 90000-0000.", "'telefone', '11900000000'", "+55 11 90000-0000"]) expect(sobras({ "/x": t }, CONTATO.whatsapp), t).toEqual(["/x: 5511900000000"]);
  });
});
