/*
 * C6: o que fazer quando um arquivo do site não baixa.
 * Depois de uma publicação, uma aba aberta antes pede um arquivo que não existe mais; recarregar resolve.
 * Sem rede, recarregar só pioraria: a pessoa cairia na tela de erro do navegador.
 */
const CHAVE = "veb:recarregou-em";
const INTERVALO_MS = 10 * 60 * 1000;

/* As mensagens do Chrome, do Firefox e do Safari, e a do CSS que o Vite carrega junto. */
export const arquivoNaoBaixou = (erro: unknown): boolean =>
  /dynamically imported module|importing a module script failed|unable to preload css/i.test(erro instanceof Error ? erro.message : String(erro));

/* O site responde? Só então vale recarregar. */
export async function siteResponde(): Promise<boolean> {
  // AbortSignal.timeout faria o mesmo, mas não existe no Safari anterior ao 16.
  const parar = new AbortController();
  const relogio = setTimeout(() => parar.abort(), 8000);
  try {
    const r = await fetch("/", { method: "HEAD", cache: "no-store", signal: parar.signal });
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(relogio);
  }
}

/*
 * No máximo 1 recarga sozinha a cada 10 minutos, na mesma aba. A marca é gravada antes de recarregar:
 * se não der para gravar, não recarrega, porque não haveria como impedir a repetição.
 * O link de senha nova só vale uma vez, então essa tela nunca recarrega sozinha.
 */
export function reservarRecarga(caminho: string, agora = Date.now()): boolean {
  if (/^\/reset-password\/*$/i.test(caminho)) return false; // o roteador aceita maiúsculas e a barra no fim
  try {
    const ultima = Number(sessionStorage.getItem(CHAVE) ?? 0);
    if (ultima && agora - ultima < INTERVALO_MS) return false;
    sessionStorage.setItem(CHAVE, String(agora));
    return sessionStorage.getItem(CHAVE) === String(agora);
  } catch {
    return false;
  }
}

export const pagina = { recarregar: () => window.location.reload() };
