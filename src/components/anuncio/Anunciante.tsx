/*
 * Anunciante.tsx — identificação do anunciante com foto (ou iniciais) e selo de perfil completo.
 */
import { BadgeCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { iniciais } from "@/lib/formatos";

/* Avatar + nome; o selo aparece quando o anunciante tem foto de perfil. */
/* `inteiro`: na janela de detalhes, o nome quebra em vez de terminar em reticências; é com quem a pessoa vai falar. */
/* Caixa estreita para o tamanho da letra (celular com letra a 200%): o nome desce para baixo da foto, inteiro.
   Quem usa a peça marca a caixa de fora com [container-type:inline-size]. */
const NOME_EMBAIXO = "[@container(max-width:9rem)]:order-last [@container(max-width:9rem)]:basis-full [@container(max-width:9rem)]:whitespace-normal [@container(max-width:9rem)]:[overflow-wrap:anywhere]";

const Anunciante = ({ nome, fotoUrl, inteiro = false }: { nome: string; fotoUrl?: string | null; inteiro?: boolean }) => (
  <div className="flex min-w-0 items-center gap-2 [@container(max-width:9rem)]:flex-wrap">
    <Avatar className="h-8 w-8">
      {fotoUrl && <AvatarImage src={fotoUrl} alt="" />}
      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{iniciais(nome)}</AvatarFallback>
    </Avatar>
    <span className={`${inteiro ? "min-w-0 [overflow-wrap:anywhere]" : "truncate"} ${NOME_EMBAIXO} text-sm font-medium text-foreground`}>{nome}</span>
    {fotoUrl && <BadgeCheck className="h-4 w-4 shrink-0 text-success" role="img" aria-label="Perfil completo" />}
  </div>
);

export default Anunciante;

/* Fim de Anunciante.tsx */
