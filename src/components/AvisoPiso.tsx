/*
 * AvisoPiso.tsx — avisa quando o valor digitado fica abaixo do piso mínimo da ANTT.
 * Quando o tipo de caminhão pode ter mais de um número de eixos, mostra o piso de cada um: a tela não sabe qual vale.
 * Só avisa: não impede a publicação. Espera uma pausa na digitação, para não acusar o "3" de quem escreve 3500,
 * e some na hora em que o valor é corrigido. A região fica sempre na página para o leitor de tela anunciar as duas mudanças.
 */
import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { formatarReais } from "@/lib/formatos";
import type { PisoPorEixos } from "@/lib/frete/referencia";

export const PAUSA_MS = 800;

interface AvisoPisoProps {
  id: string;
  valor: string; // o que está no campo
  pisos: PisoPorEixos[]; // do menor para o maior; vazio = sem rota ou sem coeficiente: não opina
}

export default function AvisoPiso({ id, valor, pisos }: AvisoPisoProps) {
  const numero = Number(valor);
  const menor = pisos[0];
  const maior = pisos[pisos.length - 1];
  const preenchido = maior != null && valor.trim() !== "" && numero > 0;
  const abaixo = preenchido && numero < maior.valor;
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
            {menor === maior
              ? `Este valor está abaixo do piso mínimo da ANTT para esta viagem (${formatarReais(maior.valor)}). O cálculo usa um caminhão de ${maior.eixos} eixos; ${maior.eixos === 2 ? "com mais eixos, o piso é maior" : "com outro número de eixos, o piso muda"}. Para seguir a tabela, informe pelo menos esse valor.`
              : numero < menor.valor
                ? `Este valor está abaixo do piso mínimo da ANTT para esta viagem: ${formatarReais(menor.valor)} com ${menor.eixos} eixos e ${formatarReais(maior.valor)} com ${maior.eixos}. Informe pelo menos o piso do seu número de eixos, contando os suspensos.`
                : `Com ${maior.eixos} eixos, este valor está abaixo do piso mínimo da ANTT para esta viagem: informe pelo menos ${formatarReais(maior.valor)}. Com ${menor.eixos} eixos, o piso é ${formatarReais(menor.valor)}. Conte todos os eixos, mesmo os suspensos.`}
          </span>
        </p>
      )}
      {fase !== "nada" && preenchido && !abaixo && <span className="sr-only">O valor não está mais abaixo desse piso.</span>}
    </div>
  );
}
