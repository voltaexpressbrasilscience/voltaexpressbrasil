/*
 * cadastro.test.tsx — Criar conta com o banco simulado: as três barreiras antes do envio,
 * o que vai para o signUp (só números, versões da Política e dos Termos) e o erro do banco.
 * O CPF do teste é calculado aqui a partir de uma base fictícia; não é de ninguém.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { VERSAO_POLITICA, VERSAO_TERMOS } from "@/lib/privacidade";

const { banco, avisos } = vi.hoisted(() => {
  // O Checkbox do Radix mede o tamanho com ResizeObserver; o jsdom não tem.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const banco = {
    chamadas: [] as unknown[],
    reenvios: [] as unknown[],
    resposta: { error: null } as { error: unknown; data?: { session: unknown } },
    respostaReenvio: { error: null } as { error: unknown },
  };
  const avisos = { erros: [] as string[], sucessos: [] as string[] };
  return { banco, avisos };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signUp: async (dados: unknown) => {
        banco.chamadas.push(dados);
        return banco.resposta;
      },
      resend: async (dados: unknown) => {
        banco.reenvios.push(dados);
        return banco.respostaReenvio;
      },
    },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    error: (t: string) => avisos.erros.push(t),
    success: (t: string) => avisos.sucessos.push(t),
  },
}));
vi.mock("@/components/Header", () => ({ default: () => null }));

import { CONFIRA_OS_DADOS } from "@/lib/erros";
import CadastroPage from "@/pages/Cadastro";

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

const abrir = (url = "/cadastro") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/cadastro" element={<CadastroPage />} />
        <Route path="/" element={<p>home</p>} />
        <Route path="/login" element={<p>tela de login</p>} />
      </Routes>
    </MemoryRouter>,
  );

const preencher = ({ cpf = CPF, aceitar = true } = {}) => {
  fireEvent.change(screen.getByLabelText("Nome completo do responsável"), { target: { value: "  Pessoa Teste " } });
  fireEvent.change(screen.getByLabelText("CPF"), { target: { value: cpf } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: EMAIL } });
  fireEvent.change(screen.getByLabelText("WhatsApp com DDD"), { target: { value: WHATSAPP } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "senha-de-teste" } });
  if (aceitar) fireEvent.click(screen.getByRole("checkbox"));
};

const enviar = () => fireEvent.submit(screen.getByRole("button", { name: /criar minha conta/i }).closest("form")!);

/* Erro embaixo do campo (P35): o texto do <p id="campo-erro">, ou null se o campo está certo. */
const erroDo = (campo: string) => document.getElementById(`${campo}-erro`)?.textContent ?? null;

describe("Cadastro com o banco simulado", () => {
  beforeEach(() => {
    vi.stubGlobal("scrollTo", () => {});
    banco.chamadas = [];
    banco.reenvios = [];
    banco.resposta = { error: null };
    banco.respostaReenvio = { error: null };
    avisos.erros = [];
    avisos.sucessos = [];
  });

  it("sem escolher a persona, avisa e não chama o banco", () => {
    abrir();
    preencher();
    enviar();
    expect(erroDo("persona")).toBe("Escolha se você tem caminhão ou tem carga.");
    expect(banco.chamadas).toHaveLength(0);
  });

  it("persona vinda da URL já fica marcada", () => {
    abrir("/cadastro?perfil=carga");
    expect(screen.getByRole("radio", { name: /tenho carga/i })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: /tenho caminhão/i })).toHaveAttribute("aria-checked", "false");
  });

  it("CPF inválido ou sem o aceite não chegam ao banco", () => {
    abrir("/cadastro?perfil=caminhao");
    preencher({ cpf: CPF_ERRADO });
    enviar();
    expect(erroDo("cpf")).toBe("CPF inválido. Confira os 11 números.");
    expect(screen.getByLabelText("CPF")).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(screen.getByLabelText("CPF"), { target: { value: CPF } });
    fireEvent.click(screen.getByRole("checkbox"));
    enviar();
    expect(erroDo("cpf")).toBeNull();
    expect(erroDo("aceite")).toMatch(/aceite os Termos de Uso e a Política de Privacidade/);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("envia só números, a persona e as versões aceitas, e manda abrir o e-mail", async () => {
    abrir("/cadastro?perfil=caminhao");
    preencher({ cpf: `${CPF.slice(0, 3)}.${CPF.slice(3, 6)}.${CPF.slice(6, 9)}-${CPF.slice(9)}` });
    enviar();

    const titulo = await screen.findByRole("heading", { name: "Confirme seu e-mail" });
    expect(titulo).toHaveFocus();
    expect(screen.getByText(EMAIL)).toBeInTheDocument();
    expect(avisos.sucessos).toEqual([]); // ainda não dá para entrar: nada de "Conta criada"
    expect(screen.getByRole("link", { name: "recupere a senha" })).toHaveAttribute("href", "/esqueci-senha");
    // o servidor ignora os dados e a senha do segundo cadastro: a tela diz isso a todos, sem dizer se a conta existe
    expect(screen.getByText(/valem os dados e a senha da primeira vez/)).toBeInTheDocument();
    const [chamada] = banco.chamadas as { email: string; options: { data: Record<string, string> } }[];
    expect(chamada.email).toBe(EMAIL);
    expect(chamada.options.data).toMatchObject({
      nome: "Pessoa Teste",
      tipo_usuario: "C",
      documento: CPF,
      cnpj: "",
      telefone: WHATSAPP.replace(/\D/g, "").slice(2),
      aceite_privacidade: "true",
      versao_politica: VERSAO_POLITICA,
      versao_termos: VERSAO_TERMOS,
    });
  });

  it("o e-mail não chegou: pede outro, e diz quando o servidor recusa", async () => {
    abrir("/cadastro?perfil=caminhao");
    preencher();
    enviar();
    const botao = await screen.findByRole("button", { name: "Enviar o e-mail de novo" });
    expect(botao).toHaveAccessibleDescription(/^Dá para pedir outro em \d+ s\.$/);
    fireEvent.click(botao); // ainda na espera: não pede
    expect(banco.reenvios).toEqual([]);
    const relogio = vi.spyOn(Date, "now");
    const passarUmMinuto = async () => {
      relogio.mockReturnValue(Date.now() + 61_000);
      await waitFor(() => expect(botao).toHaveAttribute("aria-disabled", "false"), { timeout: 3000 });
    };
    await passarUmMinuto();
    await act(async () => { fireEvent.click(botao); });
    expect(await screen.findByText(/^Pedido feito/)).toBeInTheDocument();
    expect(banco.reenvios).toEqual([{ type: "signup", email: EMAIL, options: { emailRedirectTo: expect.stringMatching(/^https?:.*\/$/) } }]);

    expect(botao).toHaveAttribute("aria-disabled", "true"); // nova espera
    await passarUmMinuto();
    banco.respostaReenvio = { error: { message: "For security purposes, you can only request this after 50 seconds." } };
    fireEvent.click(botao);
    expect(await screen.findByText(/Não foi possível enviar\. Muitas tentativas/)).toBeInTheDocument();
    relogio.mockRestore();
  });

  it("com a confirmação desligada, a conta já abre", async () => {
    banco.resposta = { error: null, data: { session: {} } };
    abrir("/cadastro?perfil=caminhao");
    preencher();
    enviar();
    expect(await screen.findByText("home")).toBeInTheDocument();
    expect(avisos.sucessos).toEqual(["Conta criada!"]);
  });

  it("pede 8 caracteres", () => {
    abrir("/cadastro?perfil=caminhao");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("minlength", "8");
    expect(screen.getByLabelText("Senha")).toHaveAccessibleDescription("Use 8 caracteres ou mais.");
  });

  it.each([
    "Database error saving new user",
    "User already registered",
    'duplicate key value violates unique constraint "vt_usuario_documento_key"',
  ])("CPF ou e-mail repetido (%s): o mesmo texto, sem dizer que já tem conta", async (message) => {
    banco.resposta = { error: { message } };
    abrir("/cadastro?perfil=caminhao");
    preencher();
    enviar();
    expect((await screen.findByRole("alert")).textContent).toBe(`Não foi possível criar a conta. ${CONFIRA_OS_DADOS}`);
    expect(CONFIRA_OS_DADOS).not.toMatch(/CPF|e-mail|já está/);
    expect(screen.getByRole("link", { name: "entre" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "recupere a senha" })).toHaveAttribute("href", "/esqueci-senha");
  });

  it("erro do banco avisa e libera o botão de novo", async () => {
    banco.resposta = { error: new Error("User already registered") };
    abrir("/cadastro?perfil=carga");
    preencher();
    enviar();

    expect(await screen.findByRole("alert")).toHaveTextContent(/^Não foi possível criar a conta\./);
    expect(screen.getByRole("button", { name: /criar minha conta/i })).toBeEnabled();
    expect(avisos.sucessos).toHaveLength(0);
    expect(screen.queryByText("tela de login")).toBeNull();
  });
});
