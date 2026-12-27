/* C6: espera no máximo `ms` pela resposta. Sem ela, devolve "demorou", e a tela não fica presa. O pedido em si não é cancelado. */
export const ESPERA_MS = 10_000;

export function comLimite<T>(pedido: Promise<T>, ms = ESPERA_MS): Promise<T | "demorou"> {
  let relogio: ReturnType<typeof setTimeout>;
  const limite = new Promise<"demorou">((pronto) => { relogio = setTimeout(() => pronto("demorou"), ms); });
  return Promise.race([pedido, limite]).finally(() => clearTimeout(relogio));
}
