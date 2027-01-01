/*
 * Cadastro.tsx — criação de conta, primeiro passo: só o e-mail (v3.4).
 * O link do e-mail abre /completar-cadastro, onde a pessoa cria a senha e informa os dados.
 * A persona pode vir da URL: /cadastro?perfil=caminhao ou /cadastro?perfil=carga.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import EmailContato from "@/components/EmailContato";
import ReenviarConfirmacao from "@/components/ReenviarConfirmacao";
import Header from "@/components/Header";
import logo from "@/assets/logo-volta-express.webp";
import { mensagemErro } from "@/lib/erros";
import { guardarPersona, pedirLink } from "@/lib/link-do-cadastro";
import { personaDoSlug } from "@/lib/personas";

const CadastroPage = () => {
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const [enviado, setEnviado] = useState(false);
  const tituloRef = useRef<HTMLHeadingElement>(null);

  const jaEnviouRef = useRef(false);

  // O formulário sai da tela: o foco vai ao título novo, para o leitor de tela anunciar a mudança.
  // Em "Corrija", o formulário volta e o botão some: o foco vai ao campo do e-mail. Na primeira abertura, não mexe no foco.
  useEffect(() => {
    if (enviado) {
      jaEnviouRef.current = true;
      tituloRef.current?.focus();
    } else if (jaEnviouRef.current) document.getElementById("email")?.focus();
  }, [enviado]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setLoading(true);
    guardarPersona(personaDoSlug(params.get("perfil")));
    const { error } = await pedirLink(email);
    setLoading(false);
    if (error) {
      setErro(mensagemErro(error));
      document.getElementById("email")?.focus();
      return;
    }
    window.scrollTo(0, 0);
    setEnviado(true);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="conteudo" className="flex flex-1 items-center justify-center bg-muted/30 px-4 py-10">
        <Card className="w-full max-w-md border-border shadow-elevated">
          <CardHeader className="items-center pb-2 text-center">
            <img src={logo} alt="Volta Express Brasil" className="mb-4 h-14 w-auto" />
            <h1 ref={tituloRef} tabIndex={-1} className="text-2xl font-semibold leading-none tracking-tight focus:outline-none">
              {enviado ? "Abra seu e-mail" : "Criar conta"}
            </h1>
            {!enviado && <p className="text-sm text-muted-foreground">Cadastro gratuito. Comece pelo e-mail: enviamos um link para você continuar.</p>}
          </CardHeader>
          {enviado ? (
            <CardContent className="space-y-5">
              <p>
                Enviamos um link para <strong className="[overflow-wrap:anywhere]">{email}</strong>. Abra o link para criar a senha e terminar o cadastro. Se você já tem conta, ele entra nela.
              </p>
              <p className="text-sm text-muted-foreground">Não chegou em alguns minutos? Veja a pasta de spam ou peça outro.</p>
              <ReenviarConfirmacao email={email} acabouDeSair />
              <p className="text-sm text-muted-foreground">
                O e-mail acima está errado?{" "}
                <button type="button" onClick={() => setEnviado(false)} className="inline-flex min-h-6 items-center font-medium text-primary underline underline-offset-2">
                  Corrija
                </button>
                . Precisa de ajuda? Escreva para <EmailContato />.
              </p>
            </CardContent>
          ) : (
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <Label htmlFor="email">E-mail</Label>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="seu@email.com"
                      className="pl-10"
                      required
                      value={email}
                      aria-invalid={erro ? true : undefined}
                      aria-describedby={erro ? "email-erro email-dica" : "email-dica"}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  {erro && (
                    <p id="email-erro" role="alert" className="mt-1 text-sm font-medium text-destructive">
                      Não foi possível enviar o link. {erro}
                    </p>
                  )}
                  <p id="email-dica" className="mt-1 text-xs text-muted-foreground">
                    Usamos o e-mail para criar a conta. Veja a{" "}
                    <Link to="/privacidade" target="_blank" rel="noopener" className="inline-flex min-h-6 items-center font-medium text-primary underline underline-offset-2">
                      Política de Privacidade
                    </Link>
                    .
                  </p>
                </div>
                <Button type="submit" disabled={loading} className="min-h-11 w-full gap-2 bg-accent text-accent-foreground hover:bg-accent-hover">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {loading ? "Enviando..." : "Receber o link"}
                </Button>
              </form>
              <p className="mt-6 text-center text-sm text-muted-foreground">
                Já tem conta?{" "}
                <Link to="/login" className="font-medium text-primary hover:underline">
                  Entrar
                </Link>
              </p>
            </CardContent>
          )}
        </Card>
      </main>
    </div>
  );
};

export default CadastroPage;
