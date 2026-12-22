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

/* Botão de largura total usado no card e no detalhe do anúncio. */
const BotaoInteresse = ({ anuncio, size = "sm" }: { anuncio: AnuncioCompleto; size?: "sm" | "default" }) => {
  const { user } = useAuth();
  const { contatar, carregando } = useInteresse(anuncio);
  // Numa lista, cada botão diz de qual anúncio é (leitor de tela). O nome começa igual ao texto da tela.
  const rota = `, de ${local(anuncio.origem_cidade, anuncio.origem_estado)} para ${local(anuncio.destino_cidade, anuncio.destino_estado)}`;

  if (!user) {
    return (
      <Button asChild variant="outline" size={size} className="w-full gap-2" onClick={(e) => e.stopPropagation()}>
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
      className="w-full gap-2 bg-whatsapp text-white hover:bg-whatsapp-hover"
      disabled={carregando}
      aria-label={`Tenho interesse · WhatsApp${rota}`}
      onClick={(e) => {
        e.stopPropagation();
        contatar();
      }}
    >
      {carregando ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
      Tenho interesse · WhatsApp
    </Button>
  );
};

export default BotaoInteresse;

/* Fim de BotaoInteresse.tsx */
