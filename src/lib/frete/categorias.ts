/*
 * categorias.ts — categoria de carga do anúncio (catalogos.ts) → tipo de carga da Tabela A da ANTT.
 * null = sem correspondência segura: o piso não opina.
 */
import { sugerido, type Faixa, type Sugerido } from "./sugerido";

export const CATEGORIA_ANTT: Record<string, string | null> = {
  "Carga seca": "carga_geral",
  Refrigerada: "frigorificada",
  "Granel sólido": "granel_solido",
  Líquidos: null, // resolvido pela carroceria em tipoAntt()
  "Máquinas e volumes grandes": "carga_geral", // a confirmar: pode ser neogranel em lote homogêneo
  Veículos: "neogranel", // a confirmar: lote homogêneo sem embalagem
  Mudança: "carga_geral",
};

// "Líquidos": Tanque → granel líquido; outra carroceria → carga geral; sem carroceria → não opina.
export function tipoAntt(categoria: string, carroceria: string | null = null): string | null {
  if (categoria === "Líquidos") {
    if (carroceria === "Tanque") return "granel_liquido";
    return carroceria ? "carga_geral" : null;
  }
  return CATEGORIA_ANTT[categoria] ?? null;
}

export function sugeridoAnuncio({
  categoria,
  carroceria = null,
  eixos,
  km,
  dataISO,
  faixa = null,
}: {
  categoria: string;
  carroceria?: string | null;
  eixos: number | null;
  km: number | null | undefined;
  dataISO: string;
  faixa?: Faixa | null;
}): Sugerido {
  return sugerido({ tipoCarga: tipoAntt(categoria, carroceria), eixos, km, dataISO, faixa });
}
