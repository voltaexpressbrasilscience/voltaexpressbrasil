/*
 * frete-eixos.test.ts — campo "eixos" do veículo (src/lib/frete/eixos.ts).
 */
import { describe, expect, it } from "vitest";
import { campoEixos, EIXOS_PADRAO, validarEixos } from "@/lib/frete/eixos";
import { piso } from "@/lib/frete/piso";

describe("campoEixos", () => {
  it("cada tipo gera o padrão do mapa", () => {
    for (const [t, e] of Object.entries(EIXOS_PADRAO)) expect(campoEixos(t).valor).toBe(e);
  });
  it("Carreta e Carreta estendida pedem confirmação; os outros não", () => {
    expect(campoEixos("Carreta").pedirConfirmacao).toBe(true);
    expect(campoEixos("Carreta").opcoes).toEqual([5, 6]);
    expect(campoEixos("Carreta estendida").pedirConfirmacao).toBe(true);
    expect(campoEixos("Truck").pedirConfirmacao).toBe(false);
  });
  it("tipo fora do mapa: campo vazio, todas as opções", () => {
    const c = campoEixos("Caminhonete");
    expect(c.valor).toBeNull();
    expect(c.opcoes).toHaveLength(7);
  });
});

describe("validarEixos", () => {
  it("Carreta sem confirmar não salva; confirmada salva", () => {
    expect(validarEixos("Carreta", 5)).toMatch(/Confirme/);
    expect(validarEixos("Carreta", 6, true)).toBeNull();
  });
  it("recusa valores inválidos", () => {
    expect(validarEixos("Truck", null)).toMatch(/Informe/);
    expect(validarEixos("Truck", 8)).toMatch(/inválido/);
    expect(validarEixos("Truck", 2.5)).toMatch(/inválido/);
  });
  it("todo eixo válido tem piso na Tabela A", () => {
    const b = { tipoCarga: "carga_geral", km: 400, dataISO: "2026-11-24" };
    for (const eixos of [2, 3, 4, 5, 6, 7, 9]) expect(piso({ ...b, eixos })).not.toBeNull();
  });
  it("mudar de 5 para 6 eixos muda o piso", () => {
    const b = { tipoCarga: "carga_geral", km: 400, dataISO: "2026-11-24" };
    expect(piso({ ...b, eixos: 5 })?.valor).toBe(3388.92);
    expect(piso({ ...b, eixos: 6 })?.valor).toBe(3685.81);
  });
});
