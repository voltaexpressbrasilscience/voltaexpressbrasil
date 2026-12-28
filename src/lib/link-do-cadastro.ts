/*
 * link-do-cadastro.ts — o cadastro começa por um link no e-mail, sem senha (v3.4).
 * O pedido apaga a senha de uma conta ainda não confirmada: se um estranho cadastrou o e-mail antes, a senha dele deixa de valer.
 * O Supabase responde igual para e-mail novo e para quem já tem conta.
 */
import { supabase } from "@/integrations/supabase/client";
import type { CodigoPersona } from "@/lib/personas";
import { urlDoSite } from "@/lib/site-url";

/** O endereço precisa estar em Redirect URLs, no painel do Supabase. */
export const ROTA_COMPLETAR = "/completar-cadastro";

export const pedirLink = (email: string) =>
  supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: urlDoSite(ROTA_COMPLETAR) } });

/* "Tenho caminhão" ou "Tenho carga", escolhido no site antes do e-mail. Em outro aparelho, a pessoa escolhe de novo. */
const CHAVE = "veb:perfil-do-cadastro";
export function guardarPersona(persona: CodigoPersona | "") {
  try {
    if (persona) localStorage.setItem(CHAVE, persona);
  } catch {
    // sem espaço ou bloqueado: a tela pergunta
  }
}
export function personaGuardada(): CodigoPersona | "" {
  try {
    const p = localStorage.getItem(CHAVE);
    return p === "C" || p === "E" ? p : "";
  } catch {
    return "";
  }
}
