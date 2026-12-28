/*
 * CompletarCadastro.tsx — criação de conta, segundo passo (v3.4). O link do e-mail abre esta tela.
 * Persona "Tenho caminhão" / "Tenho carga"; CPF sempre obrigatório, CNPJ opcional; senha; aceite dos Termos e da Política,
 * gravado com data e versão. O banco confere tudo de novo em vt_completar_cadastro.
 * A senha vai primeiro: trocá-la encerra as outras sessões, inclusive a de um estranho que tenha usado este e-mail antes.
 */
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { UserPlus, Lock, User, Phone, FileText, Building2, Truck, Package, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { toast } from "sonner";
import EmailContato from "@/components/EmailContato";
import ReenviarConfirmacao from "@/components/ReenviarConfirmacao";
import Header from "@/components/Header";
import logo from "@/assets/logo-volta-express.webp";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { cadastroIncompleto } from "@/lib/cadastro-incompleto";
import { mensagemErro } from "@/lib/erros";
import { comLimite } from "@/lib/limite-de-espera";
import { personaGuardada } from "@/lib/link-do-cadastro";
import { SENHA_MINIMA } from "@/lib/senha";
import { PERSONAS, type CodigoPersona } from "@/lib/personas";
import { VERSAO_POLITICA, VERSAO_TERMOS } from "@/lib/privacidade";
import { erroDocumentos, soDigitos, whatsappParaGravar } from "@/lib/documentos";

type Campo = "persona" | "cpf" | "cnpj" | "telefone" | "aceite";
// Ordem do formulário: o foco vai ao primeiro campo com erro.
const ORDEM: Campo[] = ["persona", "cpf", "cnpj", "telefone", "aceite"];
const ALVO: Record<Campo, string> = { persona: "persona-C", cpf: "cpf", cnpj: "cnpj", telefone: "telefone", aceite: "aceite" };
const SEM_RESPOSTA = "O servidor não respondeu. Tente de novo: o que você preencheu continua aqui.";

/* Mensagem de erro embaixo do campo, lida pelo leitor de tela junto com o campo (P35). */
const ErroCampo = ({ id, texto, children }: { id: string; texto?: string; children?: React.ReactNode }) =>
  texto ? (
    <p id={id} className="mt-1 text-sm font-medium text-destructive">
      {texto}
      {children}
    </p>
  ) : null;

/* "link": a sessão foi aberta com senha. Só o link do e-mail prova quem é a dona da conta. */
type Estado = "verificando" | "preencher" | "link" | "pronto";

const CompletarCadastro = () => {
  const navigate = useNavigate();
  const { user, loading: carregandoSessao } = useAuth();
  const userId = user?.id;
  const [estado, setEstado] = useState<Estado>("verificando");
  const [tipoUsuario, setTipoUsuario] = useState<CodigoPersona | "">(personaGuardada);
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [telefone, setTelefone] = useState("");
  const [password, setPassword] = useState("");
  const [aceite, setAceite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({});
  const [cpfEmUso, setCpfEmUso] = useState(false);
  const [erroGeral, setErroGeral] = useState("");
  const tituloRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!userId) return;
    let ativo = true;
    (async () => {
      const [incompleto, forma] = await Promise.all([
        cadastroIncompleto(userId),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => null),
      ]);
      if (!ativo) return;
      const comSenha = forma?.data?.currentAuthenticationMethods.some((m) => (typeof m === "string" ? m : m.method) === "password");
      // Sem resposta do banco (null), mostra o formulário: o envio confere tudo de novo.
      setEstado(incompleto === false ? "pronto" : comSenha ? "link" : "preencher");
    })();
    return () => {
      ativo = false;
    };
  }, [userId]);

  // O formulário saiu da tela depois do envio: o foco vai ao título.
  const pedirOutroLink = () => {
    setEstado("link");
    tituloRef.current?.focus();
  };

  const marcar = (campo: Campo, extra?: string) => ({
    "aria-invalid": erros[campo] ? true : undefined,
    "aria-describedby": [erros[campo] ? `${campo}-erro` : null, extra].filter(Boolean).join(" ") || undefined,
  });

  const mostrarErros = (novos: Partial<Record<Campo, string>>) => {
    setErros(novos);
    const primeiro = ORDEM.find((c) => novos[c]);
    if (primeiro) document.getElementById(ALVO[primeiro])?.focus();
    return !!primeiro;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroGeral("");
    setCpfEmUso(false);
    const novos: Partial<Record<Campo, string>> = {};
    if (!tipoUsuario) novos.persona = "Escolha se você tem caminhão ou tem carga.";
    const eCpf = erroDocumentos({ cpf });
    if (eCpf) novos.cpf = eCpf;
    const eCnpj = erroDocumentos({ cnpj });
    if (eCnpj) novos.cnpj = eCnpj;
    const eTel = erroDocumentos({ whatsapp: telefone });
    if (eTel) novos.telefone = eTel;
    if (!aceite) novos.aceite = "Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.";
    if (mostrarErros(novos)) return;

    setLoading(true);
    try {
      const senha = await comLimite(supabase.auth.updateUser({ password }));
      if (senha === "demorou") return setErroGeral(SEM_RESPOSTA);
      const codigo = (senha.error as { code?: string } | null)?.code;
      if (codigo === "reauthentication_needed") return pedirOutroLink(); // o link foi aberto há mais de um dia
      // "same_password": a senha já foi gravada numa tentativa anterior, e o que falhou veio depois dela.
      if (senha.error && codigo !== "same_password") return setErroGeral(mensagemErro(senha.error));

      const resposta = await comLimite(
        Promise.resolve(
          supabase.rpc("vt_completar_cadastro", {
            p_nome: nome.trim(),
            p_tipo: tipoUsuario,
            p_telefone: whatsappParaGravar(telefone),
            p_cpf: soDigitos(cpf),
            p_cnpj: soDigitos(cnpj),
            p_versao_politica: VERSAO_POLITICA,
            p_versao_termos: VERSAO_TERMOS,
          }),
        ),
      );
      if (resposta === "demorou") return setErroGeral(SEM_RESPOSTA);
      if (resposta.error) return setErroGeral(mensagemErro(resposta.error));
      switch (resposta.data) {
        case "ok":
        case "ja_completo": // o pedido anterior ficou sem resposta, mas tinha dado certo
          toast.success("Conta criada!");
          navigate("/", { replace: true });
          return;
        case "abra_o_link":
          return pedirOutroLink();
        case "cpf_invalido":
          return void mostrarErros({ cpf: "CPF inválido. Confira os 11 números." });
        case "cpf_em_uso":
          setCpfEmUso(true);
          return void mostrarErros({ cpf: "Este CPF já está em outra conta. Confira os números." });
        case "limite":
          return void mostrarErros({ cpf: "Muitas tentativas com CPF hoje. Tente de novo amanhã." });
        case "dados_invalidos":
          return setErroGeral("Algum campo está com formato inválido. Revise os dados e tente de novo.");
        default:
          return setErroGeral("Sua sessão expirou. Peça outro link na página de criar conta.");
      }
    } catch (err) {
      setErroGeral(mensagemErro(err));
    } finally {
      setLoading(false);
    }
  };

  if (estado === "pronto" && user) return <Navigate to="/" replace />;
  const semSessao = !carregandoSessao && !user;
  const titulo = semSessao || estado === "link" ? "Abra o link do e-mail" : "Termine seu cadastro";

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="conteudo" className="flex flex-1 items-center justify-center bg-muted/30 px-4 py-10">
        <Card className="w-full max-w-lg border-border shadow-elevated">
          <CardHeader className="items-center pb-2 text-center">
            <img src={logo} alt="Volta Express Brasil" className="mb-4 h-14 w-auto" />
            <h1 ref={tituloRef} tabIndex={-1} className="text-2xl font-semibold leading-none tracking-tight focus:outline-none">
              {titulo}
            </h1>
            {user && estado === "preencher" && (
              <p className="text-sm text-muted-foreground">
                E-mail confirmado: <strong className="[overflow-wrap:anywhere]">{user.email}</strong>. Depois deste passo, você já pode anunciar.
              </p>
            )}
          </CardHeader>
          <CardContent>
            {semSessao ? (
              <div className="space-y-4">
                <p>Esta página abre pelo link que enviamos ao seu e-mail. Se ele venceu ou já foi usado, peça outro.</p>
                <Button asChild className="min-h-11 w-full bg-accent text-accent-foreground hover:bg-accent-hover">
                  <Link to="/cadastro">Pedir outro link</Link>
                </Button>
                <p className="text-center text-sm text-muted-foreground">
                  Já terminou o cadastro?{" "}
                  <Link to="/login" className="inline-flex min-h-6 items-center font-medium text-primary underline underline-offset-2">Entre</Link>
                </p>
              </div>
            ) : !user || estado === "verificando" ? (
              <p role="status" className="text-center text-sm text-muted-foreground">Conferindo o link...</p>
            ) : estado === "link" ? (
              <div className="space-y-4">
                <p>
                  Falta terminar o cadastro. Para sabermos que o e-mail é seu, peça um link para{" "}
                  <strong className="[overflow-wrap:anywhere]">{user.email}</strong> e continue por ele.
                </p>
                <ReenviarConfirmacao email={user.email ?? ""} />
              </div>
            ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <fieldset>
                <legend className="text-sm font-medium">Como você vai usar a Volta Express?</legend>
                <div className="mt-2 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-required="true" {...marcar("persona")}>
                  {(Object.keys(PERSONAS) as CodigoPersona[]).map((codigo) => {
                    const persona = PERSONAS[codigo];
                    const Icone = codigo === "C" ? Truck : Package;
                    const ativo = tipoUsuario === codigo;
                    return (
                      <button
                        key={codigo}
                        id={`persona-${codigo}`}
                        type="button"
                        role="radio"
                        aria-checked={ativo}
                        aria-describedby={erros.persona ? "persona-erro" : undefined}
                        onClick={() => setTipoUsuario(codigo)}
                        className={`flex min-h-24 flex-col items-start gap-1 rounded-lg border-2 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          ativo ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                        }`}
                      >
                        <span className="flex items-center gap-2 font-semibold text-foreground">
                          <Icone className="h-5 w-5 text-primary" aria-hidden="true" />
                          {persona.titulo}
                        </span>
                        <span className="text-xs text-muted-foreground">{persona.descricao}</span>
                      </button>
                    );
                  })}
                </div>
                <ErroCampo id="persona-erro" texto={erros.persona} />
                <p className="mt-2 text-xs text-muted-foreground">
                  Qualquer conta pode anunciar caminhão ou carga. A escolha só define a tela que abre primeiro.
                </p>
              </fieldset>

              <div>
                <Label htmlFor="nome">Nome completo do responsável</Label>
                <div className="relative mt-1">
                  <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="nome" autoComplete="name" placeholder="João da Silva" className="pl-10" required value={nome} onChange={(e) => setNome(e.target.value)} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="cpf">CPF</Label>
                  <div className="relative mt-1">
                    <FileText className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input id="cpf" inputMode="numeric" placeholder="000.000.000-00" className="pl-10" required value={cpf} onChange={(e) => setCpf(e.target.value)} {...marcar("cpf")} />
                  </div>
                  <ErroCampo id="cpf-erro" texto={erros.cpf}>
                    {cpfEmUso && <> Se o CPF é seu, escreva para <EmailContato />.</>}
                  </ErroCampo>
                </div>
                <div>
                  <Label htmlFor="cnpj">
                    CNPJ <span className="font-normal text-muted-foreground">(se tiver)</span>
                  </Label>
                  <div className="relative mt-1">
                    <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input id="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" className="pl-10" value={cnpj} onChange={(e) => setCnpj(e.target.value)} {...marcar("cnpj")} />
                  </div>
                  <ErroCampo id="cnpj-erro" texto={erros.cnpj} />
                </div>
              </div>

              <div>
                <Label htmlFor="telefone">WhatsApp com DDD</Label>
                <div className="relative mt-1">
                  <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="telefone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(32) 98888-7777" className="pl-10" required value={telefone} onChange={(e) => setTelefone(e.target.value)} {...marcar("telefone", "telefone-dica")} />
                </div>
                <ErroCampo id="telefone-erro" texto={erros.telefone} />
                <p id="telefone-dica" className="mt-1 text-xs text-muted-foreground">Só aparece para quem clicar em "Tenho interesse" no seu anúncio.</p>
              </div>
              <div>
                <Label htmlFor="senha">Senha</Label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="senha" type={mostrarSenha ? "text" : "password"} autoComplete="new-password" placeholder={`Mínimo de ${SENHA_MINIMA} caracteres`} className="pl-10 pr-12" required minLength={SENHA_MINIMA} aria-describedby="senha-dica" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button
                    type="button"
                    className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                    onClick={() => setMostrarSenha((v) => !v)}
                  >
                    {mostrarSenha ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
                <p id="senha-dica" className="mt-1 text-xs text-muted-foreground">Use {SENHA_MINIMA} caracteres ou mais.</p>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
                <Checkbox id="aceite" checked={aceite} onCheckedChange={(v) => setAceite(v === true)} className="mt-0.5" aria-required="true" {...marcar("aceite")} />
                <Label htmlFor="aceite" className="text-sm font-normal leading-snug">
                  Li e aceito os{" "}
                  <Link to="/termos" target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-2">
                    Termos de Uso
                  </Link>{" "}
                  e a{" "}
                  <Link to="/privacidade" target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-2">
                    Política de Privacidade
                  </Link>
                  , que explicam as regras da plataforma e quais dados a Volta Express usa e para quê.
                </Label>
              </div>

              <ErroCampo id="aceite-erro" texto={erros.aceite} />
              {erroGeral && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  Não foi possível terminar o cadastro. {erroGeral}
                </p>
              )}

              <Button type="submit" disabled={loading} className="min-h-11 w-full gap-2 bg-accent text-accent-foreground hover:bg-accent-hover">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {loading ? "Criando sua conta..." : "Criar minha conta"}
              </Button>
            </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default CompletarCadastro;
