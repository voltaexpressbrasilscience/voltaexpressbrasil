import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogIn, Mail, Lock, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { toast } from "sonner";
import ReenviarConfirmacao from "@/components/ReenviarConfirmacao";
import Header from "@/components/Header";
import logo from "@/assets/logo-volta-express.webp";
import { supabase } from "@/integrations/supabase/client";
import { faltaConfirmarEmail, mensagemErro } from "@/lib/erros";

const LoginPage = () => {
  const navigate = useNavigate();
  const linkVencido = (useLocation().state as { linkVencido?: boolean } | null)?.linkVencido === true;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState("");
  // O e-mail da tentativa recusada por falta de confirmação: o reenvio vai para ele, mesmo que o campo mude.
  const [emailSemConfirmar, setEmailSemConfirmar] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErro("");
    setEmailSemConfirmar("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      // O erro fica embaixo do formulário e o foco volta ao e-mail (P35).
      setErro(mensagemErro(error));
      if (faltaConfirmarEmail(error)) setEmailSemConfirmar(email);
      emailRef.current?.focus();
    } else {
      toast.success("Login realizado com sucesso!");
      navigate("/");
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 items-center justify-center bg-muted/30 py-12">
        <Card className="w-full max-w-md border-border shadow-elevated">
          <CardHeader className="items-center pb-2">
            <img src={logo} alt="VoltaExpress" className="mb-4 h-14 w-auto" />
            <h1 className="text-2xl font-semibold leading-none tracking-tight">Entrar na plataforma</h1>
            <p className="text-sm text-muted-foreground">Acesse sua conta VoltaExpress</p>
          </CardHeader>
          <CardContent>
            {linkVencido && (
              <p role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                O link do e-mail venceu ou já foi usado. Se você já criou a senha, entre por aqui. Se não,{" "}
                <Link to="/cadastro" className="inline-flex min-h-6 items-center font-medium underline underline-offset-2">peça outro link</Link>.
              </p>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="login-email">E-mail</Label>
                <div className="relative mt-1">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    ref={emailRef}
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="seu@email.com"
                    className="pl-10"
                    required
                    value={email}
                    aria-invalid={erro ? true : undefined}
                    aria-describedby={erro ? "login-erro" : undefined}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-senha">Senha</Label>
                  <Link to="/esqueci-senha" className="inline-flex min-h-6 items-center text-xs max-md:min-h-11 text-accent-texto hover:underline">
                    Esqueci minha senha
                  </Link>
                </div>
                <div className="relative mt-1">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="login-senha"
                    type={mostrarSenha ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="pl-10 pr-12"
                    required
                    value={password}
                    aria-invalid={erro ? true : undefined}
                    aria-describedby={erro ? "login-erro" : undefined}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                    onClick={() => setMostrarSenha((v) => !v)}
                  >
                    {mostrarSenha ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>
              {erro && (
                <p id="login-erro" role="alert" className="text-sm font-medium text-destructive">
                  Não foi possível entrar. {erro}
                </p>
              )}
              <Button type="submit" disabled={loading} className="w-full gap-2 bg-accent text-accent-foreground hover:bg-accent-hover">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {loading ? "Entrando..." : "Entrar"}
              </Button>
            </form>
            {emailSemConfirmar && (
              <div className="mt-4">
                <ReenviarConfirmacao email={emailSemConfirmar} />
              </div>
            )}
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Não tem conta?{" "}
              <Link to="/cadastro" className="font-medium text-accent-texto hover:underline">
                Cadastre-se
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default LoginPage;
