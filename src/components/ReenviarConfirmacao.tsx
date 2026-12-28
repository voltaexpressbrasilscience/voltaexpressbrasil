/*
 * ReenviarConfirmacao.tsx — pede outro e-mail de confirmação da conta.
 * Usado no fim do cadastro e no login de quem ainda não confirmou.
 * Espera 1 minuto entre os pedidos, como o Supabase. O botão continua com o foco e com o mesmo nome
 * enquanto espera: a contagem fica fora dele, para o leitor de tela não repetir o botão a cada segundo.
 */
import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { mensagemErro } from "@/lib/erros";
import { urlDoSite } from "@/lib/site-url";

export const ESPERA_S = 60;

interface Props {
  email: string;
  /** O primeiro e-mail acabou de sair: a espera já começa contando. */
  acabouDeSair?: boolean;
}

const ReenviarConfirmacao = ({ email, acabouDeSair = false }: Props) => {
  const [liberaEm, setLiberaEm] = useState(() => (acabouDeSair ? Date.now() + ESPERA_S * 1000 : 0));
  const [agora, setAgora] = useState(() => Date.now());
  const faltam = Math.max(0, Math.ceil((liberaEm - agora) / 1000));
  const [enviando, setEnviando] = useState(false);
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    if (faltam === 0) return;
    const relogio = setTimeout(() => setAgora(Date.now()), 1000);
    return () => clearTimeout(relogio);
  }, [faltam, agora]);

  const comecarEspera = () => {
    setAgora(Date.now());
    setLiberaEm(Date.now() + ESPERA_S * 1000);
  };

  const reenviar = async () => {
    if (enviando || faltam > 0) return;
    setEnviando(true);
    setResposta(null);
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: urlDoSite("/") } });
    setEnviando(false);
    if (!error || /security purposes|rate limit|too many requests/i.test(error.message)) comecarEspera();
    setResposta(
      error
        ? { ok: false, texto: `Não foi possível enviar. ${mensagemErro(error)}` }
        : { ok: true, texto: "Pedido feito. Veja a caixa de entrada e a pasta de spam. Vale o link do e-mail mais novo." },
    );
  };

  return (
    <div>
      <Button type="button" variant="outline" aria-disabled={enviando || faltam > 0} aria-describedby={faltam > 0 ? "espera-do-reenvio" : undefined} onClick={reenviar} className="min-h-11 w-full gap-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-70">
        <Mail className="h-4 w-4" aria-hidden="true" />
        {enviando ? "Enviando..." : "Enviar o e-mail de novo"}
      </Button>
      {faltam > 0 && <p id="espera-do-reenvio" className="mt-1 text-center text-sm text-muted-foreground">Dá para pedir outro em {faltam} s.</p>}
      <div role="status">
        {resposta && (
          <p className={`mt-2 text-sm font-medium ${resposta.ok ? "text-foreground" : "text-destructive"}`}>{resposta.texto}</p>
        )}
      </div>
    </div>
  );
};

export default ReenviarConfirmacao;
