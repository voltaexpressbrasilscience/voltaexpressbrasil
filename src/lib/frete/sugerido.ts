/*
 * sugerido.ts — valor sugerido no anúncio de carga e avisos ao digitar.
 * valor = max(piso, p25 × km), arredondado para cima a cada R$ 10.
 * faixa: percentis do R$/km praticado na distância, ou null quando não há dados.
 */
import { piso as calcPiso, TABELAS, type VersaoTabela } from "./piso";

export interface Faixa {
  p10: number;
  p25: number;
  p75: number;
  p90: number;
  n: number;
}

export interface EntradaSugerido {
  tipoCarga: string | null;
  eixos: number | null;
  km: number | null | undefined;
  dataISO: string;
  faixa?: Faixa | null;
}

export interface Sugerido {
  valor: number | null;
  dica: string | null;
  blocoPiso: { valor: number; versao: string } | null;
  blocoMercado: { de: number; ate: number; n: number } | null;
  gravar: { piso: number | null; versaoTabela: string | null; sugerido: number | null };
}

export const PASSO = 10;
const acima = (v: number) => Math.ceil(v / PASSO) * PASSO;
const kmValido = (km: number | null | undefined): km is number => typeof km === "number" && km > 0;

export function sugerido(
  { tipoCarga, eixos, km, dataISO, faixa = null }: EntradaSugerido,
  tabelas: VersaoTabela[] = TABELAS,
): Sugerido {
  const p = calcPiso({ tipoCarga, eixos, km, dataISO }, tabelas);
  const mercado = faixa && kmValido(km) ? faixa.p25 * km : null;
  let valor: number | null = null;
  if (p && mercado != null) valor = acima(Math.max(p.valor, mercado));
  else if (p) valor = acima(p.valor);
  else if (mercado != null) valor = acima(mercado);
  return {
    valor,
    dica: valor == null ? "Informe quanto você paga pela viagem" : null,
    blocoPiso: p ? { valor: p.valor, versao: p.versao } : null,
    blocoMercado:
      mercado != null && kmValido(km) ? { de: acima(faixa.p25 * km), ate: acima(faixa.p75 * km), n: faixa.n } : null,
    gravar: { piso: p?.valor ?? null, versaoTabela: p?.versao ?? null, sugerido: valor },
  };
}

export type Aviso = { tipo: "abaixo_piso" | "antigolpe" | "acima_comum"; texto: string };

// Nenhum aviso bloqueia a publicação.
export function avisos({
  valor,
  km,
  piso = null,
  faixa = null,
}: {
  valor: number | null;
  km: number | null | undefined;
  piso?: number | null;
  faixa?: Faixa | null;
}): Aviso[] {
  const lista: Aviso[] = [];
  if (valor == null || !kmValido(km)) return lista;
  if (piso != null && valor < piso) {
    lista.push({
      tipo: "abaixo_piso",
      texto: `Este valor está abaixo do piso mínimo da ANTT para a viagem (R$ ${piso.toFixed(2)}). Revise antes de publicar.`,
    });
  }
  if (faixa && valor / km < faixa.p10) {
    lista.push({ tipo: "antigolpe", texto: "Valor muito abaixo do comum. Desconfie de quem pedir pagamento adiantado." });
  } else if (faixa && valor / km > faixa.p90) {
    lista.push({ tipo: "acima_comum", texto: "Valor acima do comum nesta distância." });
  }
  return lista;
}
