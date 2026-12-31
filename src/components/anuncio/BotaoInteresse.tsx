/*
 * BotaoInteresse.tsx — botão de contato do anúncio.
 * Logado: "Tenho interesse" (registra e abre o WhatsApp). Visitante: leva ao login.
 */
import { Link } from "react-router-dom";
import { LogIn, Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useInteresse } from "@/hooks/use-interesse";
import type { AnuncioCompleto } from "@/lib/anuncio-service";

/* "Betim/MG"; só a cidade se o estado não veio. */
const local = (cidade: string, estado?: string) => (estado?.trim() ? `${cidade}/${estado.trim()}` : cidade);

/* Em celular estreito, ou com a letra aumentada, o texto quebra a linha em vez de alargar a página. */
/* De 640 a 767 px, os cartões ficam lado a lado e estreitos: folga menor, e o texto cabe em 1 linha. */
const quebraALinha = "sm:max-md:gap-1.5 sm:max-md:px-2 h-auto whitespace-normal py-1.5 max-md:h-auto max-md:min-h-11";

/* Botão de largura total usado no card e no detalhe do anúncio. */
const BotaoInteresse = ({ anuncio, size = "sm" }: { anuncio: AnuncioCompleto; size?: "sm" | "default" }) => {
  const { user } = useAuth();
  const { contatar, carregando } = useInteresse(anuncio);
  const classe = `w-full gap-2 ${size === "sm" ? "min-h-9 px-[min(0.75rem,12px)]" : "min-h-10"} ${quebraALinha}`;
  // Numa lista, cada botão diz de qual anúncio é (leitor de tela). O nome começa igual ao texto da tela.
  const rota = `, de ${local(anuncio.origem_cidade, anuncio.origem_estado)} para ${local(anuncio.destino_cidade, anuncio.destino_estado)}`;

  if (!user) {
    return (
      <Button asChild variant="outline" size={size} className={classe} onClick={(e) => e.stopPropagation()}>
        <Link to="/login" aria-label={`Entre para falar com o anunciante${rota}`}>
          <LogIn className="h-4 w-4" />
          Entre para falar com o anunciante
        </Link>
      </Button>
    );
  }

  return (
    <Button
      size={size}
      className={`${classe} bg-whatsapp text-white hover:bg-whatsapp-hover`}
      disabled={carregando}
      aria-label={`Tenho interesse · WhatsApp${rota}`}
      onClick={(e) => {
        e.stopPropagation();
        contatar();
      }}
    >
      {carregando ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
      {"Tenho interesse\u00a0· WhatsApp" /* espaço fixo: o "·" não fica sozinho numa linha */}
    </Button>
  );
};

export default BotaoInteresse;

/* Fim de BotaoInteresse.tsx */
