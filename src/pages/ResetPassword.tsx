import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, CheckCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { toast } from "sonner";
import Header from "@/components/Header";
import logo from "@/assets/logo-volta-express.webp";
import { supabase } from "@/integrations/supabase/client";
import { mensagemErro } from "@/lib/erros";
import { comLimite } from "@/lib/limite-de-espera";
import { SENHA_MINIMA } from "@/lib/senha";
import { erroNoLink, estadoInicial, textoDoErro, type EstadoRecuperacao } from "@/lib/recuperacao-senha";

/* C8: o sinal é só para quem vê; a palavra diz o mesmo a quem ouve. */
const Requisito = ({ ok, children }: { ok: boolean; children: string }) => (
  <li className={ok ? "text-success-texto" : ""}>
    <span aria-hidden="true">{ok ? "✓" : "○"}</span> {children}
    <span className="sr-only">: {ok ? "atendido" : "falta"}</span>
  </li>
);

const ResetPassword = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [estado, setEstado] = useState<EstadoRecuperacao>("verificando");
  // Lido na abertura: o cliente do Supabase pode limpar o hash depois.
  const [link] = useState(() => ({ hash: window.location.hash, busca: window.location.search }));
  const erroLink = erroNoLink(link.hash, link.busca);
  // A senha de um pedido que ficou sem resposta: ela pode ter sido trocada mesmo assim.
  const semResposta = useRef<string | null>(null);
  const naTela = useRef(true);

  useEffect(() => {
    naTela.current = true;
    return () => { naTela.current = false; };
  }, []);

  useEffect(() => {
    let ativo = true;
    // O evento pode chegar antes ou depois do getSession(); qualquer um dos dois abre a tela.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && ativo) setEstado("pronto");
    });
    supabase.auth.getSession().then(({ data }) => {
      if (!ativo) return;
      const inicial = estadoInicial({ hash: link.hash, busca: link.busca, temSessao: !!data.session });
      setEstado((atual) => (atual === "pronto" && inicial !== "invalido" ? atual : inicial));
    });
    return () => {
      ativo = false;
      subscription.unsubscribe();
    };
  }, [link]);

  const getPasswordStrength = (pw: string) => {
    let score = 0;
    if (pw.length >= SENHA_MINIMA) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 1) return { label: "Fraca", color: "bg-destructive", width: "25%" };
    if (score === 2) return { label: "Média", color: "bg-yellow-500", width: "50%" };
    if (score === 3) return { label: "Boa", color: "bg-blue-500", width: "75%" };
    return { label: "Forte", color: "bg-green-500", width: "100%" };
  };

  const strength = getPasswordStrength(password);
  const passwordsMatch = password === confirmPassword;
  const isValid = password.length >= SENHA_MINIMA && passwordsMatch;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;

    setLoading(true);
    const resposta = await comLimite(supabase.auth.updateUser({ password }).catch((error: unknown) => ({ error })));

    if (resposta === "demorou") {
      semResposta.current = password;
      setLoading(false);
      toast.error("O servidor não respondeu", {
        description: "A senha pode já ter sido trocada. Use o botão \"Redefinir senha\" para conferir.",
        duration: 8000,
      });
      return;
    }

    // Se o pedido sem resposta tinha dado certo, o servidor diz agora que a senha é igual à atual: já está trocada.
    const codigo = (resposta.error as { code?: string } | null)?.code;
    const jaTrocada = semResposta.current === password && codigo === "same_password";
    // O servidor respondeu: não é preciso guardar a senha. Numa queda de rede (sem código), a dúvida continua.
    if (!resposta.error || codigo) semResposta.current = null;
    if (resposta.error && !jaTrocada) {
      setLoading(false);
      toast.error("Não foi possível redefinir a senha", { description: mensagemErro(resposta.error) });
      return;
    }

    // C6: a senha nova já vale. Se a saída falhar ou não responder, a tela diz isso em vez de levar ao login.
    const saida = await comLimite(supabase.auth.signOut().catch((error: unknown) => ({ error })));
    setLoading(false);
    if (saida === "demorou" || saida.error) {
      toast.warning("Senha trocada, mas a conta pode seguir aberta", {
        description: saida === "demorou"
          ? "Não deu para confirmar a saída da conta. Ela pode continuar aberta neste e em outros aparelhos. Use \"Sair\" no menu do alto da página para encerrar em todos."
          : "Você continua com a conta aberta neste aparelho, e talvez em outros. Use \"Sair\" no menu do alto da página para encerrar em todos.",
        duration: Infinity, // aviso de segurança: fica até a pessoa fechar
        action: { label: "Entendi", onClick: () => {} },
        actionButtonStyle: { height: 44, padding: "0 12px" },
      });
      if (naTela.current) navigate("/");
      return;
    }
    toast.success("Senha redefinida com sucesso!", {
      description: "Você será redirecionado para o login.",
    });
    setTimeout(() => { if (naTela.current) navigate("/login"); }, 2000);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 items-center justify-center bg-muted/30 py-12">
        <Card className="w-full max-w-md border-border shadow-elevated">
          <CardHeader className="items-center pb-2">
            <img src={logo} alt="VoltaExpress" className="mb-4 h-14 w-auto" />
            <h1 className="text-2xl font-semibold leading-none tracking-tight">Redefinir senha</h1>
            <p className="text-sm text-muted-foreground">Crie uma nova senha para sua conta</p>
          </CardHeader>
          <CardContent>
            {estado === "verificando" && (
              <p className="text-center text-sm text-muted-foreground" role="status">
                Conferindo o link...
              </p>
            )}
            {estado === "invalido" && (
              <div className="space-y-4" data-testid="link-invalido">
                <p className="flex items-start gap-2 text-sm text-destructive" role="alert">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Link vencido ou inválido. {textoDoErro(erroLink)} Peça um novo link para criar a senha.</span>
                </p>
                <Button asChild className="w-full bg-accent text-accent-foreground hover:bg-accent-hover">
                  <Link to="/esqueci-senha">Pedir novo link</Link>
                </Button>
              </div>
            )}
            {estado === "pronto" && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="nova-senha">Nova Senha</Label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="nova-senha"
                    type="password"
                    autoComplete="new-password"
                    aria-describedby={password ? "requisitos-da-senha" : "regra-da-senha"}
                    placeholder={`Mínimo ${SENHA_MINIMA} caracteres`}
                    className="pl-10"
                    required
                    minLength={SENHA_MINIMA}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                {password.length === 0 && (
                  <p id="regra-da-senha" className="mt-2 text-xs text-muted-foreground">
                    Use {SENHA_MINIMA} caracteres ou mais. Letra maiúscula, número e caractere especial deixam a senha mais forte.
                  </p>
                )}
                {password.length > 0 && (
                  <div id="requisitos-da-senha" className="mt-2 space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full transition-all ${strength.color}`}
                          style={{ width: strength.width }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground"><span className="sr-only">Força da senha: </span>{strength.label}</span>
                    </div>
                    <ul className="space-y-0.5 text-xs text-muted-foreground">
                      <Requisito ok={password.length >= SENHA_MINIMA}>{`Mínimo ${SENHA_MINIMA} caracteres`}</Requisito>
                      <Requisito ok={/[A-Z]/.test(password)}>Letra maiúscula</Requisito>
                      <Requisito ok={/[0-9]/.test(password)}>Número</Requisito>
                      <Requisito ok={/[^A-Za-z0-9]/.test(password)}>Caractere especial</Requisito>
                    </ul>
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor="confirmar-senha">Confirmar Nova Senha</Label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirmar-senha"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repita a nova senha"
                    className="pl-10"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <div aria-live="polite">
                {confirmPassword.length > 0 && !passwordsMatch && (
                  <p className="mt-1 text-xs text-destructive">As senhas não coincidem</p>
                )}
                {confirmPassword.length > 0 && passwordsMatch && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-success-texto">
                    <CheckCircle className="h-3 w-3" aria-hidden="true" /> Senhas coincidem
                  </p>
                )}
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading || !isValid}
                className="w-full gap-2 bg-accent text-accent-foreground hover:bg-accent-hover"
              >
                {loading ? "Redefinindo..." : "Redefinir senha"}
              </Button>
            </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default ResetPassword;
