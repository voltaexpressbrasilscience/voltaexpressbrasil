/*
 * Perfil (C6): se o carregamento falha, não mostra o formulário vazio (salvar apagaria os dados);
 * avisa e tenta de novo. Banco simulado.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const { banco, sessao } = vi.hoisted(() => {
  const banco = { falhar: true, consultas: 0 };
  const linha = {
    nome: "Maria Teste",
    telefone: "32999990000",
    tipo_usuario: "MOTORISTA",
    documento: "00000000000",
    cnpj: null,
    aceite_privacidade_em: "2026-10-28T00:00:00Z",
    foto_url: null,
    foto_veiculo_url: null,
    aceite_termos_em: "2026-11-09T00:00:00Z",
  };
  const consulta = {
    select: () => consulta,
    eq: () => consulta,
    single: async () => {
      banco.consultas++;
      return banco.falhar ? { data: null, error: { message: "Failed to fetch" } } : { data: linha, error: null };
    },
  };
  return {
    banco: Object.assign(banco, { cliente: { from: () => consulta } }),
    sessao: { user: { id: "u1" }, signOut: () => {} },
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: banco.cliente }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: () => {}, error: () => {} } }));

import PerfilPage from "@/pages/Perfil";

describe("Perfil: erro de carga", () => {
  beforeEach(() => {
    banco.falhar = true;
    banco.consultas = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("não mostra o formulário vazio; avisa e carrega ao tentar de novo", async () => {
    render(
      <MemoryRouter>
        <PerfilPage />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar o seu perfil.");
    expect(screen.queryByRole("heading", { name: "Meu Perfil" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Salvar/ })).not.toBeInTheDocument();

    banco.falhar = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByRole("heading", { name: "Meu Perfil" })).toBeInTheDocument();
    expect(screen.getByDisplayValue("Maria Teste")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
