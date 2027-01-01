/*
 * piso.ts — piso mínimo do frete da ANTT: piso = km × CCD + CC.
 * A tabela é versionada por vigência: cada anúncio é conferido contra a versão em vigor na data dele.
 * Sem coeficiente para a combinação, o piso não opina (devolve null).
 */
import { TABELA_A_SUROC_22_2026, type TabelaAJson } from "./tabela-a-suroc-22-2026";

export interface Coeficiente {
  ccd: number;
  cc: number;
}

export interface VersaoTabela {
  versao: string;
  vigenteDesde: string;
  fonte: string;
  coef: Record<string, Coeficiente>;
}

export interface EntradaPiso {
  tabela?: string;
  tipoCarga: string | null;
  eixos: number | null;
  km: number | null | undefined;
  dataISO: string;
}

export interface Piso {
  valor: number;
  versao: string;
}

// Converte a tabela no formato "tabela|tipo|eixos" → coeficiente.
export function carregarTabela(t: TabelaAJson): VersaoTabela {
  const coef: Record<string, Coeficiente> = {};
  for (const [tipo, { ccd, cc }] of Object.entries(t.tipos)) {
    if (ccd.length !== t.eixos.length || cc.length !== t.eixos.length) {
      throw new Error(`${tipo}: tabela incompleta`);
    }
    t.eixos.forEach((e, i) => {
      const d = ccd[i];
      const c = cc[i];
      if (d == null || c == null) return; // célula vazia na portaria: o piso não opina
      coef[`${t.tabela}|${tipo}|${e}`] = { ccd: d, cc: c };
    });
  }
  return { versao: t.versao, vigenteDesde: t.vigenteDesde, fonte: t.fonte, coef };
}

export const TABELAS: VersaoTabela[] = [carregarTabela(TABELA_A_SUROC_22_2026)];

export function tabelaVigente(dataISO: string, tabelas: VersaoTabela[] = TABELAS): VersaoTabela | null {
  return (
    [...tabelas]
      .filter((t) => t.vigenteDesde <= dataISO)
      .sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde))[0] ?? null
  );
}

const arred = (v: number) => Math.round(v * 100) / 100;

export function piso(
  { tabela = "A", tipoCarga, eixos, km, dataISO }: EntradaPiso,
  tabelas: VersaoTabela[] = TABELAS,
): Piso | null {
  const t = tabelaVigente(dataISO, tabelas);
  const c = t?.coef[`${tabela}|${tipoCarga}|${eixos}`];
  if (!c || !(typeof km === "number" && km > 0)) return null;
  return { valor: arred(km * c.ccd + c.cc), versao: t.versao };
}

export type AlertaPiso = { tipo: "sem_valor" | "abaixo"; piso: number; versao: string; texto: string };

// O alerta só informa; não bloqueia a publicação.
export function alertaPiso(
  anuncio: EntradaPiso & { valor: number | null },
  tabelas: VersaoTabela[] = TABELAS,
): AlertaPiso | null {
  const p = piso(anuncio, tabelas);
  if (!p) return null;
  if (anuncio.valor == null) {
    return {
      tipo: "sem_valor",
      piso: p.valor,
      versao: p.versao,
      texto: `Informe o valor do frete. O piso mínimo da ANTT para esta viagem é R$ ${p.valor.toFixed(2)}.`,
    };
  }
  if (anuncio.valor < p.valor) {
    return {
      tipo: "abaixo",
      piso: p.valor,
      versao: p.versao,
      texto: `O valor informado (R$ ${anuncio.valor.toFixed(2)}) está abaixo do piso mínimo da ANTT para esta viagem (R$ ${p.valor.toFixed(2)}).`,
    };
  }
  return null;
}
