/*
 * frete-referencia.test.ts — a referência da plataforma nunca fica abaixo do piso (src/lib/frete/referencia.ts).
 */
import { describe, expect, it } from "vitest";
import { referenciaComPiso } from "@/lib/frete/referencia";

const d = "2026-11-24";

describe("referenciaComPiso", () => {
  it("Carreta (5 eixos), 400 km, R$ 6,50/km: sobe de 2.600 para o piso arredondado (3.390)", () => {
    const r = referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Carreta", km: 400, valorKm: 6.5, dataISO: d });
    expect(r).toEqual({ valor: 3390, piso: 3388.92, eixos: 5, subiuParaPiso: true });
  });
  it("VUC (2 eixos), 400 km: a referência (2.600) já está acima do piso e fica igual", () => {
    const r = referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "VUC", km: 400, valorKm: 6.5, dataISO: d });
    expect(r).toEqual({ valor: 2600, piso: 2081.36, eixos: 2, subiuParaPiso: false });
  });
  it("Bitruck (4 eixos): abaixo do piso até ~1.012 km, acima depois", () => {
    expect(referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Bitruck", km: 400, valorKm: 6.5, dataISO: d }).subiuParaPiso).toBe(true);
    expect(referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Bitruck", km: 1100, valorKm: 6.5, dataISO: d }).subiuParaPiso).toBe(false);
  });
  it("carga refrigerada sem eixos: usa o piso de 2 eixos como mínimo", () => {
    // 250 km × 4,8234 + 520,07 = 1.725,92 > 250 × 6,50 = 1.625
    const r = referenciaComPiso({ tipoAnuncio: "C", categoria: "Refrigerada", km: 250, valorKm: 6.5, dataISO: d });
    expect(r).toEqual({ valor: 1730, piso: 1725.92, eixos: 2, subiuParaPiso: true });
  });
  it("sem tipo na ANTT (Líquidos sem carroceria) ou tipo de veículo desconhecido: fica a referência", () => {
    expect(referenciaComPiso({ tipoAnuncio: "C", categoria: "Líquidos", km: 400, valorKm: 6.5, dataISO: d }))
      .toEqual({ valor: 2600, piso: null, eixos: 2, subiuParaPiso: false });
    expect(referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Caminhonete", km: 400, valorKm: 6.5, dataISO: d }).valor).toBe(2600);
  });
  it("sem rota: valor 0 (o bloco não aparece)", () => {
    expect(referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Carreta", km: null, valorKm: 6.5, dataISO: d }).valor).toBe(0);
  });
});
