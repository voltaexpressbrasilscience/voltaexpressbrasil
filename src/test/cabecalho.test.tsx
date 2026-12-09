/*
 * cabecalho.test.tsx — o cabeçalho muda conforme a pessoa entrou ou não.
 * Visitante: Entrar e Criar conta, sem "Meu painel". Logado: Meu painel, Perfil e Sair (chama o signOut).
 * Celular: o botão do menu diz se está aberto, e o menu fecha ao escolher um link.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({
  estado: { user: null as unknown, signOut: (() => Promise.resolve()) as () => Promise<void> },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => auth.estado,
}));

import Header from "@/components/Header";

const abrir = (rota = "/") =>
  render(
    <MemoryRouter initialEntries={[rota]}>
      <Header />
    </MemoryRouter>,
  );

const menuPrincipal = () => screen.getByRole("navigation", { name: "Principal" });

describe("cabeçalho", () => {
  beforeEach(() => {
    auth.estado = { user: null, signOut: vi.fn(() => Promise.resolve()) };
  });

  it("visitante vê Entrar e Criar conta, e não vê o painel", () => {
    abrir();
    expect(screen.getByRole("link", { name: /Entrar/ })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /Criar conta/ })).toHaveAttribute("href", "/cadastro");
    expect(within(menuPrincipal()).queryByText("Meu painel")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sair/ })).not.toBeInTheDocument();
  });

  it("logado vê Meu painel e Perfil, e Sair chama o signOut", () => {
    auth.estado = { user: { id: "u1" }, signOut: vi.fn(() => Promise.resolve()) };
    abrir();
    expect(within(menuPrincipal()).getByRole("link", { name: /Meu painel/ })).toHaveAttribute("href", "/painel");
    expect(screen.getByRole("link", { name: /Perfil/ })).toHaveAttribute("href", "/perfil");
    expect(screen.queryByRole("link", { name: /Entrar/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Sair/ }));
    expect(auth.estado.signOut).toHaveBeenCalledTimes(1);
  });

  it("marca a página atual no menu", () => {
    abrir("/buscar");
    const atual = within(menuPrincipal()).getByRole("button", { name: /Oportunidades/ });
    const outra = within(menuPrincipal()).getByRole("button", { name: /Início/ });
    expect(atual.className).not.toBe(outra.className);
  });

  it("no celular, o menu abre, diz que abriu e fecha ao escolher um link", () => {
    abrir();
    const botao = screen.getByRole("button", { name: "Abrir menu" });
    expect(botao).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(botao);
    const fechar = screen.getByRole("button", { name: "Fechar menu" });
    expect(fechar).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("link", { name: /Oportunidades/ })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("link", { name: /Oportunidades/ })[1]);
    expect(screen.getByRole("button", { name: "Abrir menu" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getAllByRole("link", { name: /Oportunidades/ })).toHaveLength(1);
  });
});

/* Fim de cabecalho.test.tsx */
