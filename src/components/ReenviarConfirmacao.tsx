/*
 * ReenviarConfirmacao.tsx — pede outro e-mail de confirmação da conta.
 * Usado no fim do cadastro e no login de quem ainda não confirmou.
 */
import { useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { mensagemErro } from "@/lib/erros";
import { urlDoSite } from "@/lib/site-url";

const ReenviarConfirmacao = ({ email }: { email: string }) => {
  const [enviando, setEnviando] = useState(false);
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);

  const reenviar = async () => {
    setEnviando(true);
    setResposta(null);
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: urlDoSite("/") } });
    setEnviando(false);
    setResposta(
      error
        ? { ok: false, texto: `Não foi possível enviar. ${mensagemErro(error)}` }
        : { ok: true, texto: "Pedido feito. Veja a caixa de entrada e a pasta de spam. Vale o link do e-mail mais novo." },
    );
  };

  return (
    <div>
      <Button type="button" variant="outline" disabled={enviando} onClick={reenviar} className="min-h-11 w-full gap-2">
        <Mail className="h-4 w-4" aria-hidden="true" />
        {enviando ? "Enviando..." : "Enviar o e-mail de novo"}
      </Button>
      <div role="status">
        {resposta && (
          <p className={`mt-2 text-sm font-medium ${resposta.ok ? "text-foreground" : "text-destructive"}`}>{resposta.texto}</p>
        )}
      </div>
    </div>
  );
};

export default ReenviarConfirmacao;
