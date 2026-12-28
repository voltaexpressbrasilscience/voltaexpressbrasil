/*
 * Salvar o perfil e mudar o anúncio (C6, C11): o que vai ao banco, as barreiras e a resposta sem erro que não gravou nada.
 * Banco simulado. Os números de documento são inventados, só com o dígito verificador certo.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

type Resposta = { data: unknown; error: { message: string } | null };

const { banco, sessao, avisos } = vi.hoisted(() => {
  const banco = {
    linha: {} as Record<string, unknown>,
    resposta: { data: null, error: null } as Resposta,
    recusaCpf: false, // o CPF é de outra conta
    gravacoes: [] as Array<{ tabela: string; dados: Record<string, unknown>; filtro: [string, string]; colunas: string }>,
    from: (tabela: string) => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: banco.linha, error: null }), maybeSingle: async () => ({ data: banco.linha, error: null }) }) }),
      update: (dados: Record<string, unknown>) => ({
        eq: (coluna: string, valor: string) => ({
          select: async (colunas: string) => {
            banco.gravacoes.push({ tabela, dados, filtro: [coluna, valor], colunas });
            if (banco.recusaCpf && "documento" in dados) return { data: null, error: { message: 'duplicate key value violates unique constraint "vt_usuario_documento_key"' } };
            return banco.resposta;
          },
        }),
      }),
    }),
  };
  return {
    banco,
    sessao: { user: { id: "u1" }, signOut: () => {} },
    avisos: [] as Array<[string, string, string | undefined]>,
  };
});

const ANUNCIO = {
  id: "a1", tipo_anuncio: "V", status: "ATIVO", origem_cidade: "Juiz de Fora", origem_estado: "MG", destino_cidade: "São Paulo", destino_estado: "SP",
  tipo_veiculo: "Truck", tipo_carroceria: "Baú", data_inicio: "2099-01-01", data_fim: "2099-01-10", valor_sugerido: null, distancia_km: 500,
};
// Só a leitura do painel é simulada; pausar passa pelo serviço de verdade.
vi.mock("@/lib/anuncio-service", async (original) => ({
  ...(await original<typeof import("@/lib/anuncio-service")>()),
  carregarPainel: async () => null,
  buscarMeusAnuncios: async () => [ANUNCIO],
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: banco.from } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("sonner", () => {
  const anotar = (tipo: string) => (titulo: string, opcoes?: { description?: string }) => avisos.push([tipo, titulo, opcoes?.description]);
  return { toast: { success: anotar("certo"), error: anotar("erro") } };
});

import PainelPage from "@/pages/Painel";
import PerfilPage from "@/pages/Perfil";
import { alterarStatusAnuncio } from "@/lib/anuncio-service";
import { NADA_GRAVADO } from "@/lib/erros";
import { VERSAO_POLITICA, VERSAO_TERMOS } from "@/lib/privacidade";

const CPF = "52998224725";
const CNPJ = "11222333000181";

beforeEach(() => {
  banco.linha = {
    nome: "Maria Teste", telefone: "32999990000", tipo_usuario: "MOTORISTA", documento: CPF, cnpj: null,
    aceite_privacidade_em: "2026-10-28T12:00:00Z", aceite_termos_em: "2026-11-09T12:00:00Z", foto_url: null, foto_veiculo_url: null,
  };
  banco.resposta = { data: [{ user_id: "u1" }], error: null };
  banco.recusaCpf = false;
  banco.gravacoes = [];
  avisos.length = 0;
});

const abrir = async () => {
  render(<MemoryRouter><PerfilPage /></MemoryRouter>);
  return screen.findByRole("button", { name: "Salvar Alterações" });
};
const escrever = (rotulo: RegExp, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });

describe("Perfil: salvar", () => {
  it("grava só telefone e CNPJ, em números, na linha da própria pessoa", async () => {
    const salvar = await abrir();
    escrever(/WhatsApp com DDD/, "+55 (32) 98888-7777");
    escrever(/CNPJ/, "11.222.333/0001-81");
    fireEvent.click(salvar);
    await waitFor(() => expect(avisos).toEqual([["certo", "Perfil atualizado!", undefined]]));
    expect(banco.gravacoes).toEqual([
      { tabela: "vt_usuario", dados: { telefone: "32988887777", cnpj: CNPJ }, filtro: ["user_id", "u1"], colunas: "user_id" },
    ]);
  });

  it("sem erro, mas sem nenhuma linha gravada, avisa em vez de dizer que salvou", async () => {
    banco.resposta = { data: [], error: null };
    fireEvent.click(await abrir());
    await waitFor(() => expect(avisos).toEqual([["erro", "Não foi possível salvar", NADA_GRAVADO]]));
    expect(await screen.findByRole("button", { name: "Salvar Alterações" })).toBeEnabled();
  });

  it("com erro do banco, mostra o motivo em português", async () => {
    banco.resposta = { data: null, error: { message: "Failed to fetch" } };
    fireEvent.click(await abrir());
    await waitFor(() => expect(avisos).toHaveLength(1));
    expect(avisos[0][2]).toMatch(/^Sem conexão com o servidor/);
  });

  it.each([
    [/WhatsApp com DDD/, "3233334444", /^WhatsApp inválido/],
    [/CNPJ/, "11222333000180", /^CNPJ inválido/],
  ])("dado errado em %s não chega ao banco", async (rotulo, valor, aviso) => {
    const salvar = await abrir();
    escrever(rotulo, valor);
    fireEvent.click(salvar);
    expect(avisos[0][1]).toMatch(aviso);
    expect(banco.gravacoes).toEqual([]);
  });

  it("conta antiga, só com CNPJ: sem o CPF salva o resto e lembra dele; com o CPF, grava os aceites marcados", async () => {
    Object.assign(banco.linha, { documento: CNPJ, aceite_privacidade_em: null, aceite_termos_em: null });
    const salvar = await abrir();
    fireEvent.click(salvar);
    await waitFor(() => expect(avisos).toEqual([["certo", "Perfil atualizado!", "Ainda falta o CPF do responsável."]]));
    expect(Object.keys(banco.gravacoes[0].dados).sort()).toEqual(["cnpj", "telefone"]);
    banco.gravacoes = [];

    escrever(/CPF do responsável/, "529.982.247-2");
    fireEvent.click(salvar);
    expect(avisos[1][1]).toMatch(/^CPF inválido/);
    expect(banco.gravacoes).toEqual([]);

    escrever(/CPF do responsável/, "529.982.247-25");
    for (const caixa of screen.getAllByRole("checkbox")) fireEvent.click(caixa);
    fireEvent.click(salvar);
    await waitFor(() => expect(banco.gravacoes).toHaveLength(1));
    expect(banco.gravacoes[0].dados).toMatchObject({ documento: CPF, versao_politica: VERSAO_POLITICA, versao_termos: VERSAO_TERMOS });
    expect(await screen.findByDisplayValue("***.982.247-**")).toBeInTheDocument();
  });

  it("conta sem CPF: com o CPF de outra conta, salva o WhatsApp, explica o que faltou e deixa corrigir", async () => {
    banco.linha.documento = null;
    const salvar = await abrir();
    const campo = screen.getByLabelText(/CPF do responsável/);
    expect(campo).toHaveAccessibleDescription("Sua conta está sem CPF: o do cadastro já estava em outra. Informe o de quem responde por ela.");

    banco.recusaCpf = true;
    escrever(/WhatsApp com DDD/, "(32) 98888-7777");
    escrever(/CPF do responsável/, CPF);
    fireEvent.click(salvar);
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent(/^O CPF não foi salvo: ele já está em outra conta\. Os outros dados foram\. Confira os números\. Se o CPF é seu, escreva para .+@/);
    expect(campo).toHaveFocus();
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(avisos).toEqual([]);
    expect(banco.gravacoes.map((g) => g.dados)).toEqual([{ telefone: "32988887777", cnpj: null, documento: CPF }, { telefone: "32988887777", cnpj: null }]);

    // se o resto também falhar, não diz que salvou
    banco.resposta = { data: null, error: { message: "Failed to fetch" } };
    fireEvent.click(salvar);
    await waitFor(() => expect(avisos).toHaveLength(1));
    expect(avisos[0][1]).toBe("Não foi possível salvar");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    banco.resposta = { data: [{ user_id: "u1" }], error: null };
    banco.recusaCpf = false;
    escrever(/CPF do responsável/, "111.444.777-35");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(salvar);
    expect(await screen.findByDisplayValue("***.444.777-**")).toBeInTheDocument();
  });

  it("sem marcar o aceite, não grava aceite nenhum", async () => {
    Object.assign(banco.linha, { aceite_privacidade_em: null, aceite_termos_em: null });
    fireEvent.click(await abrir());
    await waitFor(() => expect(banco.gravacoes).toHaveLength(1));
    expect(Object.keys(banco.gravacoes[0].dados).sort()).toEqual(["cnpj", "telefone"]);
  });
});

describe("Mudar a situação do anúncio", () => {
  it("grava no anúncio certo", async () => {
    banco.resposta = { data: [{ id: "a1" }], error: null };
    await expect(alterarStatusAnuncio("a1", "PAUSADO")).resolves.toBeUndefined();
    expect(banco.gravacoes).toEqual([{ tabela: "vt_anuncio", dados: { status: "PAUSADO" }, filtro: ["id", "a1"], colunas: "id" }]);
  });

  it("no Painel, a pessoa lê o motivo, e não o aviso genérico", async () => {
    banco.resposta = { data: [], error: null };
    render(<MemoryRouter><PainelPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: /Pausar/ }));
    await waitFor(() => expect(avisos).toEqual([["erro", "Não foi possível alterar o anúncio", NADA_GRAVADO]]));
  });

  it.each([[null, true], [CPF, false], [CNPJ, false]])("no Painel, com CPF %s, o aviso aparece: %s", async (documento, aparece) => {
    banco.linha.documento = documento;
    render(<MemoryRouter><PainelPage /></MemoryRouter>);
    await screen.findByRole("button", { name: /Pausar/ });
    await waitFor(() => expect(screen.queryAllByRole("link", { name: "Veja no seu perfil" })).toHaveLength(aparece ? 1 : 0));
  });

  it("se nenhuma linha mudou, falha em vez de dizer que deu certo", async () => {
    banco.resposta = { data: [], error: null };
    await expect(alterarStatusAnuncio("a1", "ATIVO")).rejects.toThrow(NADA_GRAVADO);
  });
});
