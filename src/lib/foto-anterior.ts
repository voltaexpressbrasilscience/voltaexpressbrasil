/*
 * foto-anterior.ts — apaga a foto que sobrou de uma troca no Perfil: a anterior, ou a nova que não foi gravada.
 * Só apaga arquivo da pasta da própria pessoa e do mesmo tipo (perfil ou veículo). Na dúvida, não apaga nada.
 */
import { supabase } from "@/integrations/supabase/client";

export const PASTA_FOTOS = "user-photos";
export type TipoFoto = "perfil" | "veiculo";

/** Caminho do arquivo dentro da pasta, ou null se o link não for de uma foto desse tipo dessa pessoa. */
export function caminhoDaFoto(url: string | null, userId: string, tipo: TipoFoto): string | null {
  const marca = `/storage/v1/object/public/${PASTA_FOTOS}/`;
  try {
    const { pathname } = new URL(url ?? "");
    if (!pathname.startsWith(marca)) return null;
    const partes = decodeURIComponent(pathname.slice(marca.length)).split("/");
    return partes.length === 2 && partes[0] === userId && partes[1].startsWith(`${tipo}-`) ? partes.join("/") : null;
  } catch {
    return null; // link vazio ou malformado
  }
}

/** Chame só depois que o link novo estiver gravado. O anterior tem de ser do mesmo site do novo. */
export async function apagarFotoAnterior(urlAnterior: string | null, urlNova: string, userId: string, tipo: TipoFoto): Promise<void> {
  const anterior = caminhoDaFoto(urlAnterior, userId, tipo);
  const nova = caminhoDaFoto(urlNova, userId, tipo);
  if (!anterior || !nova || anterior === nova || new URL(urlAnterior!).origin !== new URL(urlNova).origin) return;
  await apagar(anterior, "A foto anterior");
}

/**
 * O banco recusou a gravação com certeza? Só então o arquivo novo sobrou. Se a resposta se perdeu no caminho,
 * a gravação pode ter dado certo: a foto pode estar em uso e tem de ficar.
 * Códigos: 22, 23, 42 e P0 são recusas do Postgres; PGRST1 a PGRST3, da API.
 */
export const gravacaoRecusada = (erro: { code?: string } | null) => !erro || /^((22|23|42|P0)[0-9A-Z]{3}|PGRST[1-3]\d\d)$/.test(erro.code ?? "");

/** Apaga a foto que subiu, mas não foi gravada. Chame só se gravacaoRecusada. */
export const descartarFotoNova = (caminho: string) => apagar(caminho, "A foto que não foi gravada");

/* Uma falha aqui não atrapalha a pessoa: o arquivo apenas sobra. */
async function apagar(caminho: string, qual: string) {
  try {
    const { error } = await supabase.storage.from(PASTA_FOTOS).remove([caminho]);
    if (error) console.error(`${qual} não foi apagada:`, error.message);
  } catch {
    console.error(`${qual} não foi apagada: sem resposta do servidor.`);
  }
}

/* Fim de foto-anterior.ts */
