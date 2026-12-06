/*
 * frete-sugerido.test.ts — valor sugerido, avisos e categorias (src/lib/frete/).
 */
import { describe, expect, it } from "vitest";
import { avisos, sugerido } from "@/lib/frete/sugerido";
import { CATEGORIA_ANTT, sugeridoAnuncio, tipoAntt } from "@/lib/frete/categorias";

const base = { tipoCarga: "carga_geral", eixos: 5, km: 400, dataISO: "2026-11-24" };
const faixa = (p25: number, p10 = 6) => ({ p10, p25, p75: p25 + 1.5, p90: p25 + 3, n: 30 });

describe("sugerido", () => {
  it("sem faixa: sugere o piso arredondado (3.390)", () => {
    const s = sugerido(base);
    expect(s.valor).toBe(3390);
    expect(s.blocoPiso?.valor).toBe(3388.92);
    expect(s.blocoMercado).toBeNull();
  });
  it("p25 = 9/km: o mercado vence (3.600)", () => {
    expect(sugerido({ ...base, faixa: faixa(9) }).valor).toBe(3600);
  });
  it("p25 = 7/km: o piso vence (3.390)", () => {
    expect(sugerido({ ...base, faixa: faixa(7) }).valor).toBe(3390);
  });
  it("sem coeficiente, com faixa: sem bloco do piso, 3.600", () => {
    const s = sugerido({ ...base, tipoCarga: "conteinerizada", eixos: 2, faixa: faixa(9) });
    expect(s.blocoPiso).toBeNull();
    expect(s.valor).toBe(3600);
  });
  it("sem coeficiente e sem faixa: campo vazio com a dica", () => {
    const s = sugerido({ ...base, tipoCarga: "conteinerizada", eixos: 2 });
    expect(s.valor).toBeNull();
    expect(s.dica).toMatch(/Informe/);
  });
  it("data antes da 1ª tabela: sem piso", () => {
    const s = sugerido({ ...base, dataISO: "2026-09-01" });
    expect(s.blocoPiso).toBeNull();
    expect(s.valor).toBeNull();
  });
  it("troca para um eixo sem coeficiente: some o piso, usa a faixa ou fica vazio", () => {
    expect(sugerido({ ...base, eixos: 8 }).blocoPiso).toBeNull();
    expect(sugerido({ ...base, eixos: 8, faixa: faixa(9) }).valor).toBe(3600);
    expect(sugerido({ ...base, eixos: 8 }).valor).toBeNull();
  });
  it("grava piso, versão e sugerido", () => {
    expect(sugerido(base).gravar).toEqual({ piso: 3388.92, versaoTabela: "SUROC-22/2026", sugerido: 3390 });
  });
});

describe("avisos", () => {
  it("sem valor: nenhum aviso", () => {
    expect(avisos({ valor: null, km: 400 })).toEqual([]);
  });
  it("abaixo do piso: aviso, sem bloquear", () => {
    const a = avisos({ valor: 3000, km: 400, piso: 3388.92 });
    expect(a.map((x) => x.tipo)).toEqual(["abaixo_piso"]);
    expect(a[0].texto).toMatch(/3388\.92/);
  });
  it("muito abaixo do comum: aviso de piso + antigolpe", () => {
    const a = avisos({ valor: 2000, km: 400, piso: 3388.92, faixa: faixa(9, 6) });
    expect(a.map((x) => x.tipo)).toEqual(["abaixo_piso", "antigolpe"]);
  });
  it("acima do p90: aviso acima do comum", () => {
    expect(avisos({ valor: 6000, km: 400, faixa: faixa(9) })[0].tipo).toBe("acima_comum");
  });
});

describe("categorias", () => {
  it("carga perigosa fica fora do MVP: nenhuma categoria chega a um tipo perigosa_*", () => {
    const tipos = [...Object.keys(CATEGORIA_ANTT).map((c) => tipoAntt(c)), ...["Tanque", "Baú", null].map((k) => tipoAntt("Líquidos", k))];
    expect(tipos.some((t) => t?.startsWith("perigosa_"))).toBe(false);
  });
  it("as 7 categorias da plataforma estão no mapa", () => {
    expect(Object.keys(CATEGORIA_ANTT)).toHaveLength(7);
  });
  it("Carga seca, 5 eixos, 400 km: sugere 3.390", () => {
    expect(sugeridoAnuncio({ categoria: "Carga seca", eixos: 5, km: 400, dataISO: base.dataISO }).valor).toBe(3390);
  });
  it("Refrigerada, 3 eixos, 250 km: piso 2.164,75 → sugere 2.170", () => {
    const s = sugeridoAnuncio({ categoria: "Refrigerada", eixos: 3, km: 250, dataISO: base.dataISO });
    expect(s.blocoPiso?.valor).toBe(2164.75);
    expect(s.valor).toBe(2170);
  });
  it("Líquidos depende da carroceria", () => {
    expect(tipoAntt("Líquidos")).toBeNull();
    expect(tipoAntt("Líquidos", "Tanque")).toBe("granel_liquido");
    expect(tipoAntt("Líquidos", "Baú")).toBe("carga_geral");
  });
  it("Veículos, 6 eixos, 500 km: piso de neogranel 4.439,28", () => {
    expect(sugeridoAnuncio({ categoria: "Veículos", eixos: 6, km: 500, dataISO: base.dataISO }).blocoPiso?.valor).toBe(4439.28);
  });
  it("categoria desconhecida: campo vazio com a dica", () => {
    const s = sugeridoAnuncio({ categoria: "Outra", eixos: 5, km: 400, dataISO: base.dataISO });
    expect(s.valor).toBeNull();
    expect(s.dica).toMatch(/Informe/);
  });
});
