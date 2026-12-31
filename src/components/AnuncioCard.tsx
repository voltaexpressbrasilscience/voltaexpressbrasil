/*
 * AnuncioCard.tsx — card do anúncio (DS3).
 * Mostra o trajeto, os dados do veículo ou da carga, o anunciante com selo de perfil,
 * o score e o "por que este match" (quando vem do Match v2) e o botão "Tenho interesse".
 * O card inteiro abre o detalhe com o mapa: o trajeto é o botão, e a área de clique dele cobre o card.
 * C8: o card não é mais um botão com outro botão dentro (o leitor de tela não achava o "Tenho interesse").
 */
import { useState } from "react";
import { Truck, Package, MapPin, Calendar, Snowflake, ArrowRight, Weight, Repeat } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AnuncioCompleto } from "@/lib/anuncio-service";
import AnuncioDetailDialog from "./AnuncioDetailDialog";
import ScoreBadge from "./anuncio/ScoreBadge";
import Motivos from "./anuncio/Motivos";
import Anunciante from "./anuncio/Anunciante";
import BotaoInteresse from "./anuncio/BotaoInteresse";
import { formatarData, formatarKg, formatarReais } from "@/lib/formatos";
import { textoValidade } from "@/lib/anuncio-service";

interface AnuncioCardProps {
  anuncio: AnuncioCompleto;
}

/* Texto comprido sem espaço quebra dentro do cartão, em vez de ser cortado na borda. */
const QUEBRA = "min-w-0 [overflow-wrap:anywhere]";

/* Card do anúncio com ações de detalhe e interesse. */
const AnuncioCard = ({ anuncio }: AnuncioCardProps) => {
  const [showDetail, setShowDetail] = useState(false);
  const isVeiculo = anuncio.tipo_anuncio === "V";
  const origemLabel = `${anuncio.origem_cidade}/${anuncio.origem_estado.trim()}`;
  const destinoLabel = `${anuncio.destino_cidade}/${anuncio.destino_estado.trim()}`;
  const pesoOuCapacidade = isVeiculo ? anuncio.capacidade_peso_kg : anuncio.peso_kg;

  return (
    <>
      <Card
        className="group relative flex h-full flex-col overflow-hidden border-border bg-card shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-elevated"
      >
        <CardContent className="flex flex-1 flex-col p-0">
          <div className={`h-1.5 w-full ${isVeiculo ? "bg-primary" : "bg-gradient-accent"}`} />
          {/* A folga não cresce com a letra; em caixa estreita para a letra, a nota desce para baixo da etiqueta. */}
          <div className="flex flex-1 flex-col gap-4 p-[min(1.25rem,20px)] [container-type:inline-size]">
            <div className="flex items-start justify-between gap-2 [@container(max-width:15rem)]:flex-wrap">
              <div className="flex items-center gap-2 [@container(max-width:8rem)]:flex-wrap">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isVeiculo ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"}`}>
                  {isVeiculo ? <Truck className="h-5 w-5" aria-hidden="true" /> : <Package className="h-5 w-5" aria-hidden="true" />}
                </div>
                <Badge variant="outline" className="text-xs font-medium">
                  {isVeiculo ? "Veículo disponível" : "Carga disponível"}
                </Badge>
              </div>
              {typeof anuncio.score === "number" ? (
                <ScoreBadge score={anuncio.score} />
              ) : (
                anuncio.refrigerado && (
                  <Badge className="gap-1 bg-sky-100 text-sky-800 hover:bg-sky-100">
                    <Snowflake className="h-3 w-3" aria-hidden="true" />Refrigerado
                  </Badge>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowDetail(true)}
              className="flex flex-wrap items-center gap-2 text-left text-sm after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
            >
              <span className="sr-only">{isVeiculo ? "Veículo" : "Carga"} de </span>
              <MapPin className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <span className={`font-semibold text-foreground ${QUEBRA}`}>{origemLabel}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" role="img" aria-label="para" />
              <MapPin className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span className={`font-semibold text-foreground ${QUEBRA}`}>{destinoLabel}</span>
              <span className="sr-only">(abrir detalhes)</span>
            </button>

            <div className="flex flex-wrap gap-2">
              {anuncio.tipo_veiculo && <Badge variant="secondary" className={`text-xs ${QUEBRA}`}>{anuncio.tipo_veiculo}</Badge>}
              {anuncio.tipo_carroceria && <Badge variant="secondary" className={`text-xs ${QUEBRA}`}>{anuncio.tipo_carroceria}</Badge>}
              {anuncio.categoria_carga && <Badge variant="secondary" className={`text-xs ${QUEBRA}`}>{anuncio.categoria_carga}</Badge>}
              {anuncio.descricao_mercadoria && <Badge variant="secondary" className={`text-xs ${QUEBRA}`}>{anuncio.descricao_mercadoria}</Badge>}
              {typeof anuncio.score === "number" && anuncio.refrigerado && (
                <Badge className="gap-1 bg-sky-100 text-xs text-sky-800 hover:bg-sky-100">
                  <Snowflake className="h-3 w-3" aria-hidden="true" />Refrigerado
                </Badge>
              )}
              {anuncio.frete_retorno && (
                <Badge className="gap-1 bg-success/15 text-xs text-success-texto hover:bg-success/15">
                  <Repeat className="h-3 w-3" aria-hidden="true" />Frete de retorno
                </Badge>
              )}
              {pesoOuCapacidade != null && (
                <Badge variant="outline" className={`gap-1 text-xs ${QUEBRA}`}>
                  <Weight className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {isVeiculo ? "até " : ""}{formatarKg(pesoOuCapacidade)}
                </Badge>
              )}
            </div>

            <Motivos motivos={anuncio.motivos} />

            {/* Em tela estreita o valor desce para a linha de baixo, em vez de cortar o nome e quebrar a data. */}
            <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-border pt-4">
              <div className="min-w-0 flex-1 basis-48 space-y-1 [container-type:inline-size]">
                <Anunciante nome={anuncio.nome_usuario} fotoUrl={anuncio.foto_url} />
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span className="min-w-0"><Calendar className="mr-2 inline h-3 w-3 align-[-0.125em]" aria-hidden="true" />{formatarData(anuncio.data_inicio)} – {formatarData(anuncio.data_fim)}</span>
                  {textoValidade(anuncio.data_fim) && <span className="min-w-0 font-medium text-foreground">{textoValidade(anuncio.data_fim)}</span>}
                </p>
              </div>
              {anuncio.valor_sugerido != null && (
                <div className="ml-auto max-w-full shrink-0 text-right [overflow-wrap:anywhere]">
                  <p className="text-xs text-muted-foreground">Valor</p>
                  <p className="font-mono text-lg font-bold tabular-nums text-accent-texto">
                    {formatarReais(anuncio.valor_sugerido).replace("\u00a0", " ") /* com a letra aumentada, quebra depois do "R$" */}
                  </p>
                </div>
              )}
            </div>

            {/* O z-10 é o que deixa este botão clicável: a área do trajeto (after:inset-0) cobre o cartão inteiro. */}
            <div className="relative z-10">
              <BotaoInteresse anuncio={anuncio} />
            </div>
          </div>
        </CardContent>
      </Card>

      <AnuncioDetailDialog anuncio={anuncio} open={showDetail} onOpenChange={setShowDetail} />
    </>
  );
};

export default AnuncioCard;

/* Fim de AnuncioCard.tsx */
