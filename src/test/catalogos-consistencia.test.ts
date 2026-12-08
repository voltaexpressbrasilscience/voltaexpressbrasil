/*
 * As listas das telas (catalogos.ts) batem com as regras do frete (eixos e categoria da ANTT).
 * Se alguém incluir um tipo de veículo ou de carga nas telas sem ligá-lo à regra, o piso some em silêncio.
 */
import { describe, it, expect } from "vitest";
import { tiposVeiculo, tiposCarroceria, categoriasCarga } from "@/lib/catalogos";
import { EIXOS_PADRAO, EIXOS_VALIDOS, VARIACOES } from "@/lib/frete/eixos";
import { CATEGORIA_ANTT, tipoAntt } from "@/lib/frete/categorias";
import { TABELA_A_SUROC_22_2026 } from "@/lib/frete/tabela-a-suroc-22-2026";

const tiposDaTabela = Object.keys(TABELA_A_SUROC_22_2026.tipos);

describe("catálogo de veículos × eixos", () => {
  it.each(tiposVeiculo)("%s tem um número de eixos padrão válido", (tipo) => {
    expect(EIXOS_VALIDOS).toContain(EIXOS_PADRAO[tipo]);
  });

  it("as variações só citam tipos do catálogo e eixos válidos", () => {
    for (const [tipo, opcoes] of Object.entries(VARIACOES)) {
      expect(tiposVeiculo).toContain(tipo);
      for (const e of opcoes) expect(EIXOS_VALIDOS).toContain(e);
      expect(opcoes[0]).toBe(EIXOS_PADRAO[tipo]); // a 1ª opção oferecida é o padrão
    }
  });

  it("a tabela da ANTT tem coluna para todo eixo válido", () => {
    expect([...TABELA_A_SUROC_22_2026.eixos].sort()).toEqual([...EIXOS_VALIDOS].sort());
  });
});

describe("catálogo de cargas × categoria da ANTT", () => {
  it.each(categoriasCarga)("%s está no mapa de categorias", (categoria) => {
    expect(categoria in CATEGORIA_ANTT).toBe(true);
  });

  it.each(categoriasCarga)("%s, com qualquer carroceria, cai num tipo que existe na tabela", (categoria) => {
    for (const carroceria of tiposCarroceria) {
      const tipo = tipoAntt(categoria, carroceria);
      expect(tipo, `${categoria} + ${carroceria}`).not.toBeNull();
      expect(tiposDaTabela).toContain(tipo);
    }
  });

  it("o mapa não tem categoria que as telas não oferecem", () => {
    expect(Object.keys(CATEGORIA_ANTT).sort()).toEqual([...categoriasCarga].sort());
  });
});
