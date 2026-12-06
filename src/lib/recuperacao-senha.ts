/*
 * recuperacao-senha.ts — decide se a tela de nova senha pode abrir.
 * O Supabase devolve o erro do link no hash (#error=...&error_code=otp_expired&...).
 * Com o link válido, o cliente cria a sessão de recuperação e emite PASSWORD_RECOVERY.
 */
export type EstadoRecuperacao = "verificando" | "pronto" | "invalido";

export interface ErroDoLink {
  codigo: string;
  descricao: string | null;
}

export function erroNoLink(hash: string, busca = ""): ErroDoLink | null {
  for (const parte of [hash.replace(/^#/, ""), busca.replace(/^\?/, "")]) {
    const p = new URLSearchParams(parte);
    const codigo = p.get("error_code") ?? p.get("error");
    if (codigo) return { codigo, descricao: p.get("error_description") };
  }
  return null;
}

// Erro no link: inválido, mesmo com sessão aberta. Sem erro: vale a sessão.
export function estadoInicial({ hash, busca = "", temSessao }: { hash: string; busca?: string; temSessao: boolean }): EstadoRecuperacao {
  if (erroNoLink(hash, busca)) return "invalido";
  return temSessao ? "pronto" : "invalido";
}

export function textoDoErro(erro: ErroDoLink | null): string {
  if (erro?.codigo === "otp_expired") return "Este link venceu. Os links de recuperação valem por pouco tempo.";
  return "Este link é inválido ou já foi usado.";
}
