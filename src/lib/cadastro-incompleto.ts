/*
 * cadastro-incompleto.ts — a pessoa abriu o link do e-mail, mas ainda não terminou o cadastro (v3.4).
 * true: falta terminar. false: completo. null: não deu para saber (sem rede, por exemplo); ninguém é barrado por isso,
 * porque o banco recusa o anúncio e o contato de quem não terminou.
 */
import { supabase } from "@/integrations/supabase/client";

export async function cadastroIncompleto(userId: string): Promise<boolean | null> {
  try {
    const { data, error } = await supabase.from("vt_usuario").select("cadastro_completo_em").eq("user_id", userId).maybeSingle();
    return error || !data ? null : data.cadastro_completo_em === null;
  } catch {
    return null;
  }
}
