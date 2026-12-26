/*
 * referencia.ts — a "Referência da plataforma" (km × R$/km) nunca fica abaixo do piso da ANTT.
 * Caminhão (V): eixos padrão do tipo de veículo e carga geral (o anúncio de caminhão não diz a carga).
 * Carga (C): tipo da categoria; sem eixos informados, usa o menor piso entre os eixos (2 eixos),
 * que é o mínimo legal para qualquer veículo.
 */
import { tipoAntt } from "./categorias";
import { EIXOS_PADRAO, VARIACOES } from "./eixos";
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
  subiuParaPiso: boolean;
}

export interface PisoPorEixos {
  eixos: number;
  valor: number;
}

const acima10 = (v: number) => Math.ceil(v / 10) * 10;

const tipoCargaDe = (e: EntradaReferencia) =>
  e.tipoAnuncio === "V" ? "carga_geral" : e.categoria ? tipoAntt(e.categoria, e.carroceria ?? null) : null;

export function referenciaComPiso(e: EntradaReferencia): Referencia {
  if (!(typeof e.km === "number" && e.km > 0)) return { valor: 0, piso: null, subiuParaPiso: false };
  const base = Math.round(e.km * e.valorKm);
  const eixos = e.eixos ?? (e.tipoAnuncio === "V" ? (EIXOS_PADRAO[e.tipoVeiculo ?? ""] ?? null) : 2);
  const p = piso({ tipoCarga: tipoCargaDe(e), eixos, km: e.km, dataISO: e.dataISO });
  if (!p || base >= p.valor) return { valor: base, piso: p?.valor ?? null, subiuParaPiso: false };
  return { valor: acima10(p.valor), piso: p.valor, subiuParaPiso: true };
}

/*
 * Os pisos possíveis desta viagem, do menor para o maior. O piso conta todos os eixos do conjunto, mesmo os suspensos
 * (Res. ANTT 5.867/2020, art. 1º, § 1º), e a tela não pergunta quantos são: a carreta pode ter 5 ou 6.
 */
export function pisosPossiveis(e: EntradaReferencia): PisoPorEixos[] {
  const tipo = e.tipoVeiculo ?? "";
  const opcoes = e.eixos != null ? [e.eixos] : e.tipoAnuncio === "C" ? [2] : (VARIACOES[tipo] ?? [EIXOS_PADRAO[tipo]]);
  return opcoes
    .flatMap((eixos) => {
      const p = piso({ tipoCarga: tipoCargaDe(e), eixos: eixos ?? null, km: e.km, dataISO: e.dataISO });
      return p ? [{ eixos, valor: p.valor }] : [];
    })
    .sort((a, b) => a.valor - b.valor);
}
