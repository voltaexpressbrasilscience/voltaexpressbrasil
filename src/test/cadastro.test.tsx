/*
 * cadastro.test.tsx — criar conta com o banco simulado (v3.4): o primeiro passo só manda o e-mail; o segundo, aberto pelo link,
 * grava a senha e depois os dados. Também: quem não terminou é levado à tela que falta, e quem entrou com senha precisa do link.
 * O CPF do teste é calculado aqui a partir de uma base fictícia; não é de ninguém.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { VERSAO_POLITICA, VERSAO_TERMOS } from "@/lib/privacidade";

const { banco, sessao, avisos } = vi.hoisted(() => {
  // O Checkbox do Radix mede o tamanho com ResizeObserver; o jsdom não tem.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  return {
    banco: {
      links: [] as unknown[],
      respostaLink: { error: null } as { error: unknown },
      ordem: [] as [string, Record<string, unknown>][],
      senha: { error: null } as { error: unknown },
      completar: { data: "ok", error: null } as { data: unknown; error: unknown },
      perfil: { data: { cadastro_completo_em: null }, error: null } as { data: { cadastro_completo_em: string | null } | null; error: unknown },
      consultas: 0,
      formas: [{ method: "otp", timestamp: 1 }],
    },
    sessao: { user: null as { id: string; email: string } | null, loading: false },
    avisos: [] as string[],
  };
});

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithOtp: async (dados: unknown) => {
        banco.links.push(dados);
        return banco.respostaLink;
      },
      updateUser: async (dados: Record<string, unknown>) => {
        banco.ordem.push(["senha", dados]);
        return banco.senha;
      },
      mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentAuthenticationMethods: banco.formas }, error: null }) },
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => { banco.consultas++; return banco.perfil; } }) }) }),
    rpc: async (nome: string, dados: Record<string, unknown>) => {
      banco.ordem.push([nome, dados]);
      return banco.completar;
    },
  },
}));
vi.mock("sonner", () => ({ toast: { error: () => {}, success: (t: string) => avisos.push(t) } }));
vi.mock("@/components/Header", () => ({ default: () => null }));

import CadastroIncompleto from "@/components/CadastroIncompleto";
import CadastroPage from "@/pages/Cadastro";
import CompletarCadastro from "@/pages/CompletarCadastro";

/* Dígitos verificadores no padrão da Receita, para montar um CPF válido de teste. */
function cpfDeTeste(base: string) {
  const dv = (s: string) => {
    const soma = s.split("").reduce((t, n, i) => t + Number(n) * (s.length + 1 - i), 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(base);
  return `${base}${d1}${dv(base + d1)}`;
}
const CPF = cpfDeTeste("123456789");
/* Mesmo CPF com o último dígito trocado: o verificador não fecha. */
/* Domínio reservado para exemplos (RFC 2606), montado em partes. */
const EMAIL = ["teste", "example.com"].join("@");
const CPF_ERRADO = CPF.slice(0, 10) + ((Number(CPF[10]) + 1) % 10);
/* Celular fictício montado em partes, com o +55 na frente: o cadastro grava sem o código do país. */
const WHATSAPP = ["+55", "(32)", "9" + "8".repeat(4), "7".repeat(4)].join(" ");


const abrir = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <CadastroIncompleto />
      <Link to="/painel">ir ao painel</Link>
      <Routes>
        <Route path="/cadastro" element={<CadastroPage />} />
        <Route path="/completar-cadastro" element={<CompletarCadastro />} />
        <Route path="/" element={<p>home</p>} />
        <Route path="/painel" element={<p>painel</p>} />
        <Route path="/termos" element={<p>termos</p>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  localStorage.clear();
  Object.assign(banco, {
    links: [], ordem: [], consultas: 0, respostaLink: { error: null }, senha: { error: null }, completar: { data: "ok", error: null },
    perfil: { data: { cadastro_completo_em: null }, error: null }, formas: [{ method: "otp", timestamp: 1 }],
  });
  Object.assign(sessao, { user: null, loading: false });
  avisos.length = 0;
});

describe("primeiro passo: só o e-mail", () => {
  const pedir = () => {
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: EMAIL } });
    fireEvent.submit(screen.getByRole("button", { name: "Receber o link" }).closest("form")!);
  };

  it("manda só o e-mail, com o endereço da tela seguinte, e diz para abrir o e-mail", async () => {
    abrir("/cadastro?perfil=carga");
    expect(screen.queryByLabelText("Senha")).toBeNull();
    pedir();
    const titulo = await screen.findByRole("heading", { name: "Abra seu e-mail" });
    expect(titulo).toHaveFocus();
    expect(screen.getByText(EMAIL)).toBeInTheDocument();
    expect(banco.links).toEqual([{ email: EMAIL, options: { shouldCreateUser: true, emailRedirectTo: expect.stringMatching(/^https?:.*\/completar-cadastro$/) } }]);
    fireEvent.click(screen.getByRole("button", { name: "Corrija" }));
    expect(screen.getByLabelText("E-mail")).toHaveFocus();
    expect(screen.getByLabelText("E-mail")).toHaveValue(EMAIL);
  });

  it("o e-mail não chegou: pede outro, e diz quando o servidor recusa", async () => {
    abrir("/cadastro");
    pedir();
    const botao = await screen.findByRole("button", { name: "Enviar o e-mail de novo" });
    expect(botao).toHaveAccessibleDescription(/^Dá para pedir outro em \d+ s\.$/);
    fireEvent.click(botao); // ainda na espera: não pede
    expect(banco.links).toHaveLength(1);
    const relogio = vi.spyOn(Date, "now");
    const passarUmMinuto = async () => {
      relogio.mockReturnValue(Date.now() + 61_000);
      await waitFor(() => expect(botao).toHaveAttribute("aria-disabled", "false"), { timeout: 3000 });
    };
    await passarUmMinuto();
    await act(async () => { fireEvent.click(botao); });
    expect(await screen.findByText(/^Pedido feito/)).toBeInTheDocument();
    expect(banco.links).toHaveLength(2);

    expect(botao).toHaveAttribute("aria-disabled", "true"); // nova espera
    await passarUmMinuto();
    banco.respostaLink = { error: { message: "For security purposes, you can only request this after 50 seconds." } };
    fireEvent.click(botao);
    expect(await screen.findByText(/Não foi possível enviar\. Muitas tentativas/)).toBeInTheDocument();
    relogio.mockRestore();
  });

  it("erro no pedido: embaixo do campo, com o foco nele", async () => {
    banco.respostaLink = { error: { message: "Failed to fetch" } };
    abrir("/cadastro");
    pedir();
    expect(await screen.findByRole("alert")).toHaveTextContent(/^Não foi possível enviar o link\. Sem conexão/);
    expect(screen.getByLabelText("E-mail")).toHaveFocus();
  });
});

describe("segundo passo: terminar o cadastro", () => {
  beforeEach(() => {
    sessao.user = { id: "u1", email: EMAIL };
  });
  const preencher = async ({ cpf = CPF, aceitar = true, persona = true } = {}) => {
    fireEvent.change(await screen.findByLabelText("Nome completo do responsável"), { target: { value: "  Pessoa Teste " } });
    if (persona) fireEvent.click(screen.getByRole("radio", { name: /tenho carga/i }));
    fireEvent.change(screen.getByLabelText("CPF"), { target: { value: cpf } });
    fireEvent.change(screen.getByLabelText("WhatsApp com DDD"), { target: { value: WHATSAPP } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "senha-de-teste" } });
    if (aceitar) fireEvent.click(screen.getByRole("checkbox"));
  };
  const enviar = () => fireEvent.submit(screen.getByRole("button", { name: /criar minha conta/i }).closest("form")!);
  /* Erro embaixo do campo (P35): o texto do <p id="campo-erro">, ou null se o campo está certo. */
  const erroDo = (campo: string) => document.getElementById(`${campo}-erro`)?.textContent ?? null;

  it("sem persona, com CPF errado ou sem o aceite, nada vai ao banco", async () => {
    abrir("/completar-cadastro");
    await preencher({ cpf: CPF_ERRADO, aceitar: false, persona: false });
    enviar();
    expect(erroDo("persona")).toBe("Escolha se você tem caminhão ou tem carga.");
    expect(erroDo("cpf")).toBe("CPF inválido. Confira os 11 números.");
    expect(erroDo("aceite")).toMatch(/aceite os Termos de Uso e a Política de Privacidade/);
    expect(banco.ordem).toEqual([]);
    expect(screen.getByLabelText("Senha")).toHaveAttribute("minlength", "8");
    expect(screen.getByLabelText("Senha")).toHaveAccessibleDescription("Use 8 caracteres ou mais.");
  });

  it("a persona escolhida no site já vem marcada", async () => {
    localStorage.setItem("veb:perfil-do-cadastro", "C");
    abrir("/completar-cadastro");
    expect(await screen.findByRole("radio", { name: /tenho caminhão/i })).toHaveAttribute("aria-checked", "true");
  });

  it("grava a senha primeiro e depois os dados, só com números e com as versões aceitas", async () => {
    abrir("/completar-cadastro");
    await preencher({ cpf: `${CPF.slice(0, 3)}.${CPF.slice(3, 6)}.${CPF.slice(6, 9)}-${CPF.slice(9)}` });
    banco.perfil = { data: { cadastro_completo_em: "2026-12-28T00:00:00Z" }, error: null };
    enviar();
    expect(await screen.findByText("home")).toBeInTheDocument();
    expect(avisos).toEqual(["Conta criada!"]);
    expect(banco.ordem).toEqual([
      ["senha", { password: "senha-de-teste" }],
      ["vt_completar_cadastro", {
        p_nome: "Pessoa Teste", p_tipo: "E", p_telefone: WHATSAPP.replace(/\D/g, "").slice(2), p_cpf: CPF, p_cnpj: "",
        p_versao_politica: VERSAO_POLITICA, p_versao_termos: VERSAO_TERMOS,
      }],
    ]);
  });

  it("CPF de outra conta: explica no campo, e a segunda tentativa aceita a senha já gravada", async () => {
    abrir("/completar-cadastro");
    await preencher();
    banco.completar = { data: "cpf_em_uso", error: null };
    enviar();
    await waitFor(() => expect(erroDo("cpf")).toMatch(/^Este CPF já está em outra conta\. Confira os números\. Se o CPF é seu, escreva para .+@/));
    expect(screen.getByLabelText("CPF")).toHaveFocus();
    await waitFor(() => expect(screen.getByRole("button", { name: "Criar minha conta" })).toBeEnabled());

    banco.senha = { error: { code: "same_password", message: "New password should be different from the old password." } };
    banco.completar = { data: "ok", error: null };
    banco.perfil = { data: { cadastro_completo_em: "2026-12-28T00:00:00Z" }, error: null };
    enviar();
    expect(await screen.findByText("home")).toBeInTheDocument();
  });

  it.each([
    ["limite", "cpf", /^Muitas tentativas com CPF hoje/],
    ["cpf_invalido", "cpf", /^CPF inválido/],
  ])("resposta %s aparece no campo", async (data, campo, texto) => {
    banco.completar = { data, error: null };
    abrir("/completar-cadastro");
    await preencher();
    enviar();
    await waitFor(() => expect(erroDo(campo)).toMatch(texto));
  });

  it.each([
    [{ senha: { error: { code: "weak_password", message: "Password is known to be weak and easy to guess" } } }, /fácil de adivinhar/, 1],
    [{ completar: { data: "dados_invalidos", error: null } }, /formato inválido/, 2],
    [{ completar: { data: "sem_perfil", error: null } }, /Peça outro link/, 2],
    [{ completar: { data: null, error: { message: "Failed to fetch" } } }, /Sem conexão/, 2],
  ])("o servidor recusou (%#): diz o motivo e libera o botão", async (resposta, texto, pedidos) => {
    Object.assign(banco, resposta);
    abrir("/completar-cadastro");
    await preencher();
    enviar();
    expect(await screen.findByRole("alert")).toHaveTextContent(texto);
    expect(banco.ordem).toHaveLength(pedidos);
    expect(avisos).toEqual([]);
    await waitFor(() => expect(screen.getByRole("button", { name: "Criar minha conta" })).toBeEnabled());
  });

  it("quem entrou com senha, sem ter terminado, precisa do link do e-mail", async () => {
    banco.formas = [{ method: "password", timestamp: 1 }];
    abrir("/completar-cadastro");
    expect(await screen.findByRole("heading", { name: "Abra o link do e-mail" })).toBeInTheDocument();
    expect(screen.queryByLabelText("CPF")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Enviar o e-mail de novo" }));
    expect(await screen.findByText(/^Pedido feito/)).toBeInTheDocument();
    expect(banco.links).toEqual([expect.objectContaining({ email: EMAIL })]);
  });

  it.each([
    { completar: { data: "abra_o_link", error: null } },
    { senha: { error: { code: "reauthentication_needed", message: "Password update requires reauthentication" } } },
  ])("se o servidor pedir o link, a tela mostra o pedido (%#)", async (resposta) => {
    Object.assign(banco, resposta);
    abrir("/completar-cadastro");
    await preencher();
    enviar();
    const titulo = await screen.findByRole("heading", { name: "Abra o link do e-mail" });
    expect(titulo).toHaveFocus();
  });

  it("sem sessão, aponta para pedir outro link", () => {
    sessao.user = null;
    abrir("/completar-cadastro");
    expect(screen.getByRole("link", { name: "Pedir outro link" })).toHaveAttribute("href", "/cadastro");
  });

  it("cadastro já completo: vai para o início", async () => {
    banco.perfil = { data: { cadastro_completo_em: "2026-12-28T00:00:00Z" }, error: null };
    abrir("/completar-cadastro");
    expect(await screen.findByText("home")).toBeInTheDocument();
  });
});

describe("quem não terminou o cadastro", () => {
  beforeEach(() => {
    sessao.user = { id: "u1", email: EMAIL };
  });

  it.each(["/", "/painel", "/cadastro"])("de %s, vai para a tela que falta", async (url) => {
    abrir(url);
    expect(await screen.findByRole("heading", { name: "Termine seu cadastro" })).toBeInTheDocument();
  });

  it("os Termos continuam abertos para ler", async () => {
    abrir("/termos");
    await act(async () => {});
    expect(screen.getByText("termos")).toBeInTheDocument();
    expect(banco.consultas).toBe(0);
  });

  it("sem resposta do banco, ninguém é barrado; completo, pergunta uma vez só", async () => {
    banco.perfil = { data: null, error: { message: "Failed to fetch" } };
    const { unmount } = abrir("/");
    await waitFor(() => expect(banco.consultas).toBe(1));
    expect(screen.getByText("home")).toBeInTheDocument();
    unmount();

    banco.perfil = { data: { cadastro_completo_em: "2026-12-28T00:00:00Z" }, error: null };
    abrir("/");
    await waitFor(() => expect(banco.consultas).toBe(2));
    await act(async () => {});
    fireEvent.click(screen.getByRole("link", { name: "ir ao painel" }));
    expect(screen.getByText("painel")).toBeInTheDocument();
    expect(banco.consultas).toBe(2);
  });
});
