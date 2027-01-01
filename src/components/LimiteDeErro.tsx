/*
 * LimiteDeErro.tsx (C6): sem ele, uma tela que não baixa ou que quebra deixa a página inteira em branco.
 * LimiteDaTela envolve as rotas: mantém o cabeçalho, avisa e, se for só um arquivo que mudou de nome, recarrega 1 vez.
 * LimiteDoMapa envolve só o mapa: a tela em volta, com o que a pessoa preencheu, continua como está.
 * Este arquivo entra no pacote inicial. Por isso o cabeçalho vem sob demanda (quem já abriu alguma tela o tem na memória)
 * e os botões não usam o ui/button: juntos, somavam 12 KB ao primeiro carregamento de todo mundo.
 */
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { arquivoNaoBaixou, pagina, reservarRecarga, siteResponde } from "@/lib/recarga";

class Limite extends Component<{ caminho?: string; aviso: (erro: unknown) => ReactNode; children: ReactNode }, { erro: unknown; falhou: boolean }> {
  state = { erro: null as unknown, falhou: false };

  static getDerivedStateFromError(erro: unknown) {
    return { erro, falhou: true };
  }

  // Quem sai pelo menu para outra tela não fica preso no aviso.
  componentDidUpdate(antes: { caminho?: string }) {
    if (this.state.falhou && antes.caminho !== this.props.caminho) this.setState({ erro: null, falhou: false });
  }

  render() {
    return this.state.falhou ? this.props.aviso(this.state.erro) : this.props.children;
  }
}

const Header = lazy(() => import("@/components/Header"));

/* Enquanto o cabeçalho não vem, ou se ele também não baixar: ao menos a marca e o caminho para a página inicial. */
const CabecalhoSimples = () => (
  <header className="border-b border-border bg-card">
    <div className="container flex h-16 items-center">
      <a href="/" className="text-lg font-bold text-primary">Volta Express</a>
    </div>
  </header>
);

const BOTAO = "inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

const TelaNaoAbriu = ({ erro, caminho }: { erro: unknown; caminho: string }) => {
  const [fase, setFase] = useState<"vendo" | "aviso" | "tentando" | "sem-resposta">(arquivoNaoBaixou(erro) ? "vendo" : "aviso");
  const aviso = useRef<HTMLHeadingElement>(null);

  // A pessoa já saiu da tela anterior por conta própria: aqui não há formulário aberto para perder.
  useEffect(() => {
    if (fase !== "vendo") return;
    let ativo = true;
    siteResponde().then((responde) => {
      if (!ativo) return;
      if (responde && reservarRecarga(caminho)) pagina.recarregar();
      else setFase("aviso");
    });
    return () => { ativo = false; };
  }, [fase, caminho]);

  useEffect(() => {
    if (fase === "aviso") aviso.current?.focus();
  }, [fase]);

  // O título da aba também avisa, e volta ao que era quando a pessoa sai do aviso.
  const avisando = fase !== "vendo";
  useEffect(() => {
    if (!avisando) return;
    const antes = document.title;
    document.title = "Não foi possível abrir esta tela | Volta Express";
    return () => { document.title = antes; };
  }, [avisando]);

  const tentar = async () => {
    setFase("tentando");
    if (await siteResponde()) pagina.recarregar();
    else setFase("sem-resposta");
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Limite aviso={() => <CabecalhoSimples />}>
        <Suspense fallback={<CabecalhoSimples />}>
          <Header />
        </Suspense>
      </Limite>
      <main id="conteudo" className="flex flex-1 items-center justify-center bg-muted/30 px-4 py-12">
        {fase === "vendo" ? (
          <div role="status" aria-label="Carregando" className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
        ) : (
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 text-center">
            {/* O foco no título já faz o leitor de tela falar o aviso, com a explicação; role="alert" junto falaria 2 vezes. */}
            <h1 ref={aviso} tabIndex={-1} aria-describedby="tela-nao-abriu" className="mb-2 text-xl font-bold text-foreground focus:outline-none">Não foi possível abrir esta tela</h1>
            <p id="tela-nao-abriu" aria-live="polite" className="mb-6 text-muted-foreground">
              {fase === "sem-resposta" ? "Ainda sem resposta. Confira a sua internet e tente de novo em instantes." : "Pode ter sido uma falha de internet ou uma atualização do site."}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              {/* aria-disabled, e não disabled: o botão desligado perderia o foco do teclado. */}
              <button type="button" className={`${BOTAO} bg-primary text-primary-foreground hover:bg-primary-hover`} onClick={fase === "tentando" ? undefined : tentar} aria-disabled={fase === "tentando"}>
                {fase === "tentando" ? "Tentando…" : "Tentar de novo"}
              </button>
              <a href="/" className={`${BOTAO} border border-input bg-background text-foreground hover:bg-muted`}>Ir para a página inicial</a>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export const LimiteDaTela = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  return (
    <Limite caminho={pathname} aviso={(erro) => <TelaNaoAbriu key={pathname} erro={erro} caminho={pathname} />}>
      {children}
    </Limite>
  );
};

export const LimiteDoMapa = ({ children }: { children: ReactNode }) => (
  <Limite
    aviso={() => (
      <div role="alert" className="flex h-full min-h-40 w-full items-center justify-center bg-muted p-6 text-center text-sm text-muted-foreground">
        <p>O mapa não abriu. O resto da tela continua funcionando. Para tentar o mapa de novo, recarregue a página.</p>
      </div>
    )}
  >
    {children}
  </Limite>
);
