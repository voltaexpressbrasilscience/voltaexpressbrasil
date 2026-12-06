/*
 * eixos.ts — campo "eixos" do veículo: padrão por tipo (catalogos.ts) e validação ao salvar.
 * Os eixos válidos são os que a Tabela A do piso cobre.
 */
export const EIXOS_PADRAO: Record<string, number> = {
  VUC: 2,
  "3/4": 2,
  Toco: 2,
  Truck: 3,
  Bitruck: 4,
  Carreta: 5,
  "Carreta estendida": 6,
};

// Tipos com mais de uma composição comum: o dono confirma.
export const VARIACOES: Record<string, number[]> = {
  Carreta: [5, 6],
  "Carreta estendida": [6, 5],
};

export const EIXOS_VALIDOS = [2, 3, 4, 5, 6, 7, 9];

export interface CampoEixos {
  valor: number | null;
  pedirConfirmacao: boolean;
  opcoes: number[];
}

// Estado inicial do campo ao escolher o tipo.
export function campoEixos(tipo: string): CampoEixos {
  const padrao = EIXOS_PADRAO[tipo] ?? null;
  return {
    valor: padrao,
    pedirConfirmacao: tipo in VARIACOES,
    opcoes: VARIACOES[tipo] ?? (padrao ? [padrao] : EIXOS_VALIDOS),
  };
}

// Validação ao salvar: null = ok; senão, a mensagem.
export function validarEixos(tipo: string, eixos: number | null, confirmado = false): string | null {
  if (eixos == null) return "Informe quantos eixos o veículo tem.";
  if (!Number.isInteger(eixos) || !EIXOS_VALIDOS.includes(eixos)) return "Número de eixos inválido.";
  if (tipo in VARIACOES && !confirmado) return `Confirme os eixos da ${tipo}: ${VARIACOES[tipo].join(" ou ")}.`;
  return null;
}
