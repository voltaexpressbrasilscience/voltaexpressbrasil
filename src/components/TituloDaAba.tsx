import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { tituloDaTela } from "@/lib/titulos";

/*
 * Troca o título da aba a cada tela, sem recarregar. Fica antes do LimiteDaTela em App.tsx: o aviso de tela que não abriu
 * guarda o título que encontra e o devolve depois, então o da tela nova precisa já estar no lugar.
 */
const TituloDaAba = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = tituloDaTela(pathname);
  }, [pathname]);
  return null;
};

export default TituloDaAba;
