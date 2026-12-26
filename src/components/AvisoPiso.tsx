/*
 * AvisoPiso.tsx — avisa quando o valor digitado fica abaixo do piso mínimo da ANTT.
 * Só avisa: não impede a publicação. Espera uma pausa na digitação, para não acusar o "3" de quem escreve 3500,
 * e some na hora em que o valor é corrigido. A região fica sempre na página para o leitor de tela anunciar as duas mudanças.
 */
import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { formatarReais } from "@/lib/formatos";

export const PAUSA_MS = 800;

interface AvisoPisoProps {
  id: string;
  valor: string; // o que está no campo
  piso: number | null; // null = sem rota ou sem coeficiente: não opina
  eixos: number | null; // os usados na conta
}

export default function AvisoPiso({ id, valor, piso, eixos }: AvisoPisoProps) {
  const numero = Number(valor);
  const preenchido = piso != null && valor.trim() !== "" && numero > 0;
  const abaixo = preenchido && numero < piso;
  const [fase, setFase] = useState<"nada" | "abaixo" | "corrigido">("nada");

  useEffect(() => {
    if (!preenchido) return setFase("nada");
    if (!abaixo) return setFase((f) => (f === "nada" ? "nada" : "corrigido"));
    const pausa = setTimeout(() => setFase("abaixo"), PAUSA_MS);
    return () => clearTimeout(pausa);
  }, [valor, preenchido, abaixo]);

  return (
    <div id={id} role="status">
      {fase === "abaixo" && abaixo && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Este valor está abaixo do piso mínimo da ANTT para esta viagem ({formatarReais(piso)}).{" "}
            {eixos != null && `O cálculo usa um caminhão de ${eixos} eixos; ${eixos === 2 ? "com mais eixos, o piso é maior" : "com outro número de eixos, o piso muda"}. `}
            Para seguir a tabela, informe pelo menos esse valor.
          </span>
        </p>
      )}
      {fase !== "nada" && preenchido && !abaixo && <span className="sr-only">O valor não está mais abaixo desse piso.</span>}
    </div>
  );
}
