/*
 * frete-piso.test.ts — piso mínimo da ANTT e Tabela A (src/lib/frete/piso.ts).
 */
import { describe, expect, it } from "vitest";
import { alertaPiso, carregarTabela, piso, TABELAS, tabelaVigente } from "@/lib/frete/piso";
import { TABELA_A_SUROC_22_2026 } from "@/lib/frete/tabela-a-suroc-22-2026";

const base = { tipoCarga: "carga_geral", eixos: 5, km: 400, dataISO: "2026-11-24" };

describe("piso", () => {
  it("carga geral, 5 eixos, 400 km = R$ 3.388,92", () => {
    expect(piso(base)).toEqual({ valor: 3388.92, versao: "SUROC-22/2026" });
  });
  it("frigorificada, 3 eixos, 250 km = 250 × 6,1659 + 623,27", () => {
    expect(piso({ ...base, tipoCarga: "frigorificada", eixos: 3, km: 250 })?.valor).toBe(2164.75);
  });
  it("granel sólido, 9 eixos, 1.000 km = 9.431,80 + 908,91", () => {
    expect(piso({ ...base, tipoCarga: "granel_solido", eixos: 9, km: 1000 })?.valor).toBe(10340.71);
  });
  it("não opina sem coeficiente: célula vazia, eixo fora da tabela ou sem tipo", () => {
    expect(piso({ ...base, tipoCarga: "conteinerizada", eixos: 2 })).toBeNull();
    expect(piso({ ...base, eixos: 8 })).toBeNull();
    expect(piso({ ...base, tipoCarga: null })).toBeNull();
  });
  it("não opina com km inválido", () => {
    expect(piso({ ...base, km: 0 })).toBeNull();
    expect(piso({ ...base, km: undefined })).toBeNull();
  });
});

describe("vigência", () => {
  it("anúncio antes da 1ª tabela não tem piso", () => {
    expect(tabelaVigente("2026-09-29")).toBeNull();
    expect(piso({ ...base, dataISO: "2026-09-29" })).toBeNull();
  });
  it("com 2 versões, vale a mais recente até a data do anúncio", () => {
    const nova = { versao: "TESTE-01/2027", vigenteDesde: "2027-01-20", fonte: "teste", coef: { "A|carga_geral|5": { ccd: 7, cc: 700 } } };
    const tabs = [...TABELAS, nova];
    expect(piso(base, tabs)?.versao).toBe("SUROC-22/2026");
    expect(piso({ ...base, dataISO: "2027-02-01" }, tabs)?.valor).toBe(3500);
  });
});

describe("alertaPiso", () => {
  it("valor abaixo do piso: alerta com o piso", () => {
    const a = alertaPiso({ ...base, valor: 3000 });
    expect(a?.tipo).toBe("abaixo");
    expect(a?.texto).toMatch(/3388\.92/);
  });
  it("valor igual ou acima do piso: sem alerta", () => {
    expect(alertaPiso({ ...base, valor: 3388.92 })).toBeNull();
    expect(alertaPiso({ ...base, valor: 4000 })).toBeNull();
  });
  it("sem valor: pede o valor", () => {
    expect(alertaPiso({ ...base, valor: null })?.tipo).toBe("sem_valor");
  });
  it("sem coeficiente: não opina", () => {
    expect(alertaPiso({ ...base, tipoCarga: "conteinerizada", eixos: 2, valor: 10 })).toBeNull();
  });
});

describe("Tabela A", () => {
  it("12 tipos: 63 + 6 + 6 + 3 = 78 coeficientes (células vazias ficam de fora)", () => {
    expect(Object.keys(TABELAS[0].coef)).toHaveLength(78);
  });
  it("coeficientes positivos e CC não decresce com os eixos", () => {
    for (const t of Object.values(TABELA_A_SUROC_22_2026.tipos)) {
      const ccd = t.ccd.filter((v): v is number => v != null);
      const cc = t.cc.filter((v): v is number => v != null);
      expect(ccd.every((v) => v > 0) && cc.every((v) => v > 0)).toBe(true);
      expect(cc.every((v, i) => i === 0 || v >= cc[i - 1])).toBe(true);
    }
  });
  it("conteinerizada, 5 eixos, 400 km = 400 × 6,7910 + 647,29", () => {
    expect(piso({ ...base, tipoCarga: "conteinerizada" })?.valor).toBe(3363.69);
  });
  it("granel pressurizada: 9 eixos, 1.000 km = 11.005,36; sem valor com 4 e 7 eixos", () => {
    expect(piso({ ...base, tipoCarga: "granel_pressurizada", eixos: 9, km: 1000 })?.valor).toBe(11005.36);
    expect(piso({ ...base, tipoCarga: "granel_pressurizada", eixos: 4 })).toBeNull();
    expect(piso({ ...base, tipoCarga: "granel_pressurizada", eixos: 7 })).toBeNull();
  });
  it("recusa tabela incompleta", () => {
    const ruim = { ...TABELA_A_SUROC_22_2026, tipos: { carga_geral: { ccd: [1], cc: [1] } } };
    expect(() => carregarTabela(ruim)).toThrow(/incompleta/);
  });
});
