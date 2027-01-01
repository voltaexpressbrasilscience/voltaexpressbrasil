import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, ArrowLeft, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Header from "@/components/Header";
import logo from "@/assets/logo-volta-express.webp";
import { supabase } from "@/integrations/supabase/client";
import { mensagemErro } from "@/lib/erros";
import { urlDoSite } from "@/lib/site-url";

const EsqueciSenha = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [erro, setErro] = useState("");
  const confirmacaoRef = useRef<HTMLDivElement>(null);

  // R19: depois do envio, o foco vai à confirmação; sem isso ele cai no body e o leitor pode ficar em silêncio.
  useEffect(() => {
    if (sent) confirmacaoRef.current?.focus();
  }, [sent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErro("");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: urlDoSite("/reset-password"),
    });
    setLoading(false);
    if (error) {
      // O erro fica embaixo do campo, ligado a ele (P35).
      setErro(mensagemErro(error));
      document.getElementById("esqueci-email")?.focus();
    } else {
      setSent(true);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 items-center justify-center bg-muted/30 py-12">
        <Card className="w-full max-w-md border-border shadow-elevated">
          <CardHeader className="items-center pb-2">
            <img src={logo} alt="VoltaExpress" className="mb-4 h-14 w-auto" />
            <h1 className="text-2xl font-semibold leading-none tracking-tight">Recuperar senha</h1>
            <p className="text-sm text-muted-foreground">
              Informe seu e-mail para receber o link de recuperação
            </p>
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="space-y-4">
                <Alert ref={confirmacaoRef} tabIndex={-1} role="status" className="border-green-300 bg-green-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <CheckCircle className="h-4 w-4 text-green-600" aria-hidden="true" />
                  <AlertDescription className="text-green-800">
                    E-mail enviado com sucesso! Verifique sua caixa de entrada (e a pasta de spam) para redefinir sua senha.
                  </AlertDescription>
                </Alert>
                {/* Link com cara de botão, sem <button> dentro de <a> (P38). */}
                <Button asChild variant="outline" className="mt-2 min-h-11 w-full gap-2">
                  <Link to="/login">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Voltar para o login
                  </Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="esqueci-email">E-mail</Label>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      id="esqueci-email"
                      type="email"
                      autoComplete="email"
                      aria-invalid={erro ? true : undefined}
                      aria-describedby={erro ? "esqueci-erro" : undefined}
                      placeholder="seu@email.com"
                      className="pl-10"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  {erro && (
                    <p id="esqueci-erro" role="alert" className="mt-1 text-sm font-medium text-destructive">
                      Não foi possível enviar o e-mail. {erro}
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full gap-2 bg-accent text-accent-foreground hover:bg-accent-hover"
                >
                  {loading ? "Enviando..." : "Enviar link de recuperação"}
                </Button>
                <Link to="/login" className="block py-3 text-center text-sm text-muted-foreground hover:underline">
                  <ArrowLeft className="mr-1 inline h-3 w-3" />
                  Voltar para o login
                </Link>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default EsqueciSenha;
