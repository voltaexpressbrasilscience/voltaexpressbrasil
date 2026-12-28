/*
 * Cadastro.tsx — criação de conta.
 * v3: persona "Tenho caminhão" / "Tenho carga" (mesmos nomes da landing); CPF sempre obrigatório,
 * CNPJ opcional; aceite obrigatório da Política de Privacidade, gravado com data e versão.
 * v3.2: CPF, CNPJ e WhatsApp validados (src/lib/documentos.ts); o aceite inclui os Termos de Uso.
 * Com a confirmação de e-mail ligada no Supabase, o fim do cadastro manda abrir o e-mail e deixa pedir outro.
 * A persona pode vir da URL: /cadastro?perfil=caminhao ou /cadastro?perfil=carga.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { UserPlus, Mail, Lock, User, Phone, FileText, Building2, Truck, Package, Eye, EyeOff } from "lucide-react";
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
import { supabase } from "@/integrations/supabase/client";
import { urlDoSite } from "@/lib/site-url";
import { CONFIRA_OS_DADOS, mensagemErro } from "@/lib/erros";
import { SENHA_MINIMA } from "@/lib/senha";
import { PERSONAS, personaDoSlug, type CodigoPersona } from "@/lib/personas";
import { VERSAO_POLITICA, VERSAO_TERMOS } from "@/lib/privacidade";
import { erroDocumentos, soDigitos, whatsappParaGravar } from "@/lib/documentos";

type Campo = "persona" | "cpf" | "cnpj" | "telefone" | "aceite";
// Ordem do formulário: o foco vai ao primeiro campo com erro.
const ORDEM: Campo[] = ["persona", "cpf", "cnpj", "telefone", "aceite"];
const ALVO: Record<Campo, string> = { persona: "persona-C", cpf: "cpf", cnpj: "cnpj", telefone: "telefone", aceite: "aceite" };

/* Mensagem de erro embaixo do campo, lida pelo leitor de tela junto com o campo (P35). */
const ErroCampo = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? (
    <p id={id} className="mt-1 text-sm font-medium text-destructive">
      {texto}
    </p>
  ) : null;

const CadastroPage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [tipoUsuario, setTipoUsuario] = useState<CodigoPersona | "">(personaDoSlug(params.get("perfil")));
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [password, setPassword] = useState("");
  const [aceite, setAceite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({});
  const [erroGeral, setErroGeral] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const tituloRef = useRef<HTMLHeadingElement>(null);

  // O formulário sai da tela: o foco vai ao título novo, para o leitor de tela anunciar a mudança.
  useEffect(() => {
    if (confirmar) tituloRef.current?.focus();
  }, [confirmar]);

  const marcar = (campo: Campo, extra?: string) => ({
    "aria-invalid": erros[campo] ? true : undefined,
    "aria-describedby": [erros[campo] ? `${campo}-erro` : null, extra].filter(Boolean).join(" ") || undefined,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroGeral("");
    const novos: Partial<Record<Campo, string>> = {};
    if (!tipoUsuario) novos.persona = "Escolha se você tem caminhão ou tem carga.";
    const eCpf = erroDocumentos({ cpf });
    if (eCpf) novos.cpf = eCpf;
    const eCnpj = erroDocumentos({ cnpj });
    if (eCnpj) novos.cnpj = eCnpj;
    const eTel = erroDocumentos({ whatsapp: telefone });
    if (eTel) novos.telefone = eTel;
    if (!aceite) novos.aceite = "Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.";
    setErros(novos);
    const primeiro = ORDEM.find((c) => novos[c]);
    if (primeiro) {
      document.getElementById(ALVO[primeiro])?.focus();
      return;
    }
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: urlDoSite("/"),
        data: {
          nome: nome.trim(),
          tipo_usuario: tipoUsuario,
          documento: soDigitos(cpf),
          cnpj: soDigitos(cnpj),
          telefone: whatsappParaGravar(telefone),
          aceite_privacidade: "true",
          versao_politica: VERSAO_POLITICA,
          // Fica nos metadados da conta (auth.users) até existir coluna própria em vt_usuario.
          versao_termos: VERSAO_TERMOS,
        },
      },
    });

    setLoading(false);
    if (error) {
      setErroGeral(mensagemErro(error));
      return;
    }

    // O perfil (vt_usuario) é criado pelo gatilho handle_new_user no banco.
    // Sem sessão, o Supabase espera a confirmação do e-mail. Ele responde igual quando o e-mail já tem conta.
    if (!data?.session) {
      window.scrollTo(0, 0);
      setConfirmar(true);
      return;
    }
    toast.success("Conta criada!");
    navigate("/");
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="conteudo" className="flex flex-1 items-center justify-center bg-muted/30 px-4 py-10">
        <Card className="w-full max-w-lg border-border shadow-elevated">
          <CardHeader className="items-center pb-2 text-center">
            <img src={logo} alt="Volta Express Brasil" className="mb-4 h-14 w-auto" />
            <h1 ref={tituloRef} tabIndex={-1} className="text-2xl font-semibold leading-none tracking-tight focus:outline-none">
              {confirmar ? "Confirme seu e-mail" : "Criar conta"}
            </h1>
            {!confirmar && <p className="text-sm text-muted-foreground">Cadastro gratuito. Depois dele, você já pode anunciar.</p>}
          </CardHeader>
          {confirmar ? (
          <CardContent className="space-y-5">
            <p>
              Falta um passo. Abra o e-mail que enviamos para <strong className="[overflow-wrap:anywhere]">{email}</strong> e use o link do e-mail para ativar a conta.
            </p>
            <p className="text-sm text-muted-foreground">Não chegou em alguns minutos? Veja a pasta de spam ou peça outro.</p>
            <ReenviarConfirmacao email={email} acabouDeSair />
            <p className="text-sm text-muted-foreground">
              Já tinha feito o cadastro com este e-mail, mesmo sem confirmar? Então valem os dados e a senha da primeira vez.{" "}
              <Link to="/login" className="inline-flex min-h-6 items-center font-medium text-primary underline underline-offset-2">Entre</Link> ou{" "}
              <Link to="/esqueci-senha" className="inline-flex min-h-6 items-center font-medium text-primary underline underline-offset-2">recupere a senha</Link>.
            </p>
            <p className="text-sm text-muted-foreground">O e-mail acima ou os dados da primeira vez estão errados? Escreva para <EmailContato />.</p>
          </CardContent>
          ) : (
          <CardContent>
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
                  <ErroCampo id="cpf-erro" texto={erros.cpf} />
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
                <Label htmlFor="email">E-mail</Label>
                <div className="relative mt-1">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="email" type="email" autoComplete="email" placeholder="seu@email.com" className="pl-10" required value={email} onChange={(e) => setEmail(e.target.value)} />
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
                  Não foi possível criar a conta.{" "}
                  {erroGeral === CONFIRA_OS_DADOS ? (
                    <>
                      Confira os dados. Se você já tem conta,{" "}
                      <Link to="/login" className="underline underline-offset-2">entre</Link> ou{" "}
                      <Link to="/esqueci-senha" className="underline underline-offset-2">recupere a senha</Link>.
                    </>
                  ) : (
                    erroGeral
                  )}
                </p>
              )}

              <Button type="submit" disabled={loading} className="min-h-11 w-full gap-2 bg-accent text-accent-foreground hover:bg-accent-hover">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {loading ? "Criando sua conta..." : "Criar minha conta"}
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
