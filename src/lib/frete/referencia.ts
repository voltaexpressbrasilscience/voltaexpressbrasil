/*
 * referencia.ts — a "Referência da plataforma" (km × R$/km) nunca fica abaixo do piso da ANTT.
 * Caminhão (V): eixos padrão do tipo de veículo e carga geral (o anúncio de caminhão não diz a carga).
 * Carga (C): tipo da categoria; sem eixos informados, usa o menor piso entre os eixos (2 eixos),
 * que é o mínimo legal para qualquer veículo.
 */
import { tipoAntt } from "./categorias";
import { EIXOS_PADRAO } from "./eixos";
import { piso } from "./piso";

export interface EntradaReferencia {
  tipoAnuncio: "V" | "C";
  km: number | null | undefined;
  valorKm: number;
  dataISO: string;
  tipoVeiculo?: string | null;
  categoria?: string | null;
  carroceria?: string | null;
  eixos?: number | null;
}

export interface Referencia {
  valor: number; // 0 = sem rota: não mostra
  piso: number | null;
  eixos: number | null; // os usados na conta do piso
  subiuParaPiso: boolean;
}

const acima10 = (v: number) => Math.ceil(v / 10) * 10;

export function referenciaComPiso(e: EntradaReferencia): Referencia {
  if (!(typeof e.km === "number" && e.km > 0)) return { valor: 0, piso: null, eixos: null, subiuParaPiso: false };
  const base = Math.round(e.km * e.valorKm);
  const tipoCarga = e.tipoAnuncio === "V" ? "carga_geral" : e.categoria ? tipoAntt(e.categoria, e.carroceria ?? null) : null;
  const eixos = e.eixos ?? (e.tipoAnuncio === "V" ? (EIXOS_PADRAO[e.tipoVeiculo ?? ""] ?? null) : 2);
  const p = piso({ tipoCarga, eixos, km: e.km, dataISO: e.dataISO });
  if (!p || base >= p.valor) return { valor: base, piso: p?.valor ?? null, eixos, subiuParaPiso: false };
  return { valor: acima10(p.valor), piso: p.valor, eixos, subiuParaPiso: true };
}
