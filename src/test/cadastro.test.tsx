/*
 * cadastro.test.tsx — Criar conta com o banco simulado: as três barreiras antes do envio,
 * o que vai para o signUp (só números, versões da Política e dos Termos) e o erro do banco.
 * O CPF do teste é calculado aqui a partir de uma base fictícia; não é de ninguém.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
    resposta: { error: null as unknown },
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
    banco.chamadas = [];
    banco.resposta = { error: null };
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

  it("envia só números, a persona e as versões aceitas, e leva para o login", async () => {
    abrir("/cadastro?perfil=caminhao");
    preencher({ cpf: `${CPF.slice(0, 3)}.${CPF.slice(3, 6)}.${CPF.slice(6, 9)}-${CPF.slice(9)}` });
    enviar();

    expect(await screen.findByText("tela de login", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(avisos.sucessos).toEqual(["Conta criada!"]);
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
