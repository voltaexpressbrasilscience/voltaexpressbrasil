/*
 * frete-referencia.test.ts — a referência da plataforma nunca fica abaixo do piso (src/lib/frete/referencia.ts).
 */
import { describe, expect, it } from "vitest";
import { pisosPossiveis, referenciaComPiso } from "@/lib/frete/referencia";

const d = "2026-11-24";

describe("referenciaComPiso", () => {
  it("Carreta (5 eixos), 400 km, R$ 6,50/km: sobe de 2.600 para o piso arredondado (3.390)", () => {
    const r = referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Carreta", km: 400, valorKm: 6.5, dataISO: d });
    expect(r).toEqual({ valor: 3390, piso: 3388.92, subiuParaPiso: true });
  });
  it("VUC (2 eixos), 400 km: a referência (2.600) já está acima do piso e fica igual", () => {
    const r = referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "VUC", km: 400, valorKm: 6.5, dataISO: d });
    expect(r).toEqual({ valor: 2600, piso: 2081.36, subiuParaPiso: false });
  });
  it("Bitruck (4 eixos): abaixo do piso até ~1.012 km, acima depois", () => {
    expect(referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Bitruck", km: 400, valorKm: 6.5, dataISO: d }).subiuParaPiso).toBe(true);
    expect(referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Bitruck", km: 1100, valorKm: 6.5, dataISO: d }).subiuParaPiso).toBe(false);
  });
  it("carga refrigerada sem eixos: usa o piso de 2 eixos como mínimo", () => {
    // 250 km × 4,8234 + 520,07 = 1.725,92 > 250 × 6,50 = 1.625
    const r = referenciaComPiso({ tipoAnuncio: "C", categoria: "Refrigerada", km: 250, valorKm: 6.5, dataISO: d });
    expect(r).toEqual({ valor: 1730, piso: 1725.92, subiuParaPiso: true });
  });
  it("sem tipo na ANTT (Líquidos sem carroceria) ou tipo de veículo desconhecido: fica a referência", () => {
    expect(referenciaComPiso({ tipoAnuncio: "C", categoria: "Líquidos", km: 400, valorKm: 6.5, dataISO: d }))
      .toEqual({ valor: 2600, piso: null, subiuParaPiso: false });
    expect(referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Caminhonete", km: 400, valorKm: 6.5, dataISO: d }).valor).toBe(2600);
  });
  it("sem rota: valor 0 (o bloco não aparece)", () => {
    expect(referenciaComPiso({ tipoAnuncio: "V", tipoVeiculo: "Carreta", km: null, valorKm: 6.5, dataISO: d }).valor).toBe(0);
  });
});

describe("pisosPossiveis", () => {
  const v = (tipoVeiculo: string, km: number | null = 400) =>
    pisosPossiveis({ tipoAnuncio: "V", tipoVeiculo, km, valorKm: 6.5, dataISO: d });
  it("carreta comum e estendida: os pisos de 5 e de 6 eixos, do menor para o maior", () => {
    const dois = [{ eixos: 5, valor: 3388.92 }, { eixos: 6, valor: 3685.81 }];
    expect(v("Carreta")).toEqual(dois);
    expect(v("Carreta estendida")).toEqual(dois);
  });
  it("os outros tipos têm um só; sem rota ou tipo desconhecido, nenhum", () => {
    expect(v("VUC")).toEqual([{ eixos: 2, valor: 2081.36 }]);
    expect(v("Carreta", null)).toEqual([]);
    expect(v("Caminhonete")).toEqual([]);
  });
  it("na carga, o de 2 eixos; Líquidos sem carroceria, nenhum", () => {
    const c = (categoria: string) => pisosPossiveis({ tipoAnuncio: "C", categoria, km: 250, valorKm: 6.5, dataISO: d });
    expect(c("Refrigerada")).toEqual([{ eixos: 2, valor: 1725.92 }]);
    expect(c("Líquidos")).toEqual([]);
  });
});
