/*
 * ValorSugeridoCampo.tsx — passo do valor no anúncio de carga: valor sugerido, piso da ANTT,
 * faixa comum na distância e avisos ao digitar. Nenhum aviso bloqueia a publicação.
 * Só apresentação: quem usa passa o estado e grava `gravar` junto com o anúncio.
 */
import { useEffect, useMemo } from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatarReais } from "@/lib/formatos";
import { sugeridoAnuncio } from "@/lib/frete/categorias";
import { tabelaVigente } from "@/lib/frete/piso";
import { avisos as calcularAvisos, type Faixa, type Sugerido } from "@/lib/frete/sugerido";

export interface ValorSugeridoCampoProps {
  categoria: string;
  carroceria?: string | null;
  eixos: number | null;
  km: number | null;
  dataISO: string;
  faixa?: Faixa | null;
  valor: string; // o que está no campo, como no CriarAnuncio
  onValorChange: (valor: string) => void;
  onCalculado?: (gravar: Sugerido["gravar"]) => void;
}

const dataBR = (iso: string) => iso.split("-").reverse().join("/");

export default function ValorSugeridoCampo({
  categoria,
  carroceria = null,
  eixos,
  km,
  dataISO,
  faixa = null,
  valor,
  onValorChange,
  onCalculado,
}: ValorSugeridoCampoProps) {
  const s = useMemo(
    () => sugeridoAnuncio({ categoria, carroceria, eixos, km, dataISO, faixa }),
    [categoria, carroceria, eixos, km, dataISO, faixa],
  );

  // Pré-preenche só quando o campo está vazio: nunca apaga o que a pessoa digitou.
  useEffect(() => {
    if (valor === "" && s.valor != null) onValorChange(String(s.valor));
    onCalculado?.(s.gravar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.valor, s.gravar.piso, s.gravar.versaoTabela]);

  const numero = valor === "" ? null : Number(valor);
  const lista = calcularAvisos({ valor: numero, km, piso: s.blocoPiso?.valor ?? null, faixa });
  const descricao = [km ? `${km} km` : null, categoria.toLowerCase(), eixos ? `${eixos} eixos` : null]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="valor">Quanto você paga por esta viagem?</Label>
        <Input
          id="valor"
          type="number"
          min={0}
          inputMode="decimal"
          className="mt-1"
          value={valor}
          placeholder={s.valor == null ? "Informe o valor" : undefined}
          aria-describedby="valor-dica"
          onChange={(e) => onValorChange(e.target.value)}
        />
        <p id="valor-dica" className="mt-1 text-sm text-muted-foreground">
          {s.valor != null ? `Valor sugerido para ${descricao}` : s.dica}
        </p>
      </div>

      {s.blocoPiso && (
        <div className="rounded-lg border p-4" data-testid="bloco-piso">
          <p className="font-semibold">Piso mínimo da ANTT: {formatarReais(s.blocoPiso.valor)}</p>
          <p className="text-sm text-muted-foreground">
            Tabela {s.blocoPiso.versao}, em vigor desde {dataBR(tabelaVigente(dataISO)?.vigenteDesde ?? "")}
          </p>
        </div>
      )}

      {s.blocoMercado && (
        <div className="rounded-lg border p-4" data-testid="bloco-mercado">
          <p className="font-semibold">
            Comum nesta distância: {formatarReais(s.blocoMercado.de)} a {formatarReais(s.blocoMercado.ate)}
          </p>
          <p className="text-sm text-muted-foreground">Com base em {s.blocoMercado.n} ofertas observadas</p>
        </div>
      )}

      {lista.map((a) => (
        <Alert key={a.tipo} role="status" className={a.tipo === "acima_comum" ? "" : "border-amber-300 bg-amber-50"}>
          {a.tipo === "antigolpe" ? (
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          )}
          <AlertDescription>{a.texto}</AlertDescription>
        </Alert>
      ))}

      <p className="text-sm text-muted-foreground">O CIOT, o pagamento e o vale-pedágio são de quem contrata o frete.</p>
    </div>
  );
}
