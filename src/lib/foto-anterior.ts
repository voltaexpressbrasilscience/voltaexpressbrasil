/*
 * foto-anterior.ts — apaga a foto que acabou de ser trocada no Perfil.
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

/** Chame só depois que o link novo estiver gravado. Uma falha aqui não desfaz a troca: a foto antiga apenas sobra. */
export async function apagarFotoAnterior(urlAnterior: string | null, caminhoNovo: string, userId: string, tipo: TipoFoto): Promise<void> {
  const anterior = caminhoDaFoto(urlAnterior, userId, tipo);
  if (!anterior || anterior === caminhoNovo) return;
  try {
    const { error } = await supabase.storage.from(PASTA_FOTOS).remove([anterior]);
    if (error) console.error("A foto anterior não foi apagada:", error.message);
  } catch {
    console.error("A foto anterior não foi apagada: sem resposta do servidor.");
  }
}

/* Fim de foto-anterior.ts */
