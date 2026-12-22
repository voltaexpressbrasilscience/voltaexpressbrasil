/*
 * cabecalho-tablet.test.tsx — o cabeçalho não pode alargar a página num tablet em pé (768 a 1023 px).
 * O jsdom não mede largura (isso é do e2e); aqui se confere que o menu aberto só entra em 1024 px (lg)
 * e que o botão do menu cobre exatamente as larguras abaixo disso.
 */
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: auth.user, signOut: () => {} }) }));

import Header from "@/components/Header";

beforeEach(() => { auth.user = { id: "u1" }; });

it("menu aberto a partir de 1024 px; abaixo disso, o botão do menu", () => {
  render(<MemoryRouter><Header /></MemoryRouter>);
  const menu = screen.getByRole("navigation", { name: "Principal" });
  const conta = screen.getByRole("button", { name: "Sair" }).parentElement!;
  const botao = screen.getByRole("button", { name: "Abrir menu" });
  for (const bloco of [menu, conta]) expect(bloco).toHaveClass("hidden", "lg:flex");
  expect(botao).toHaveClass("lg:hidden");
  fireEvent.click(botao);
  const aberto = screen.getAllByRole("button", { name: "Sair" })[1].closest("div")!;
  expect(aberto).toHaveClass("lg:hidden");
  // Nenhuma sobra do corte antigo (768 px): menu e botão apareceriam juntos, ou nenhum dos dois.
  expect(document.querySelector("header")!.innerHTML).not.toMatch(/[" ]md:(flex|hidden)/);
});

it("tablet em pé: o visitante vê o Criar conta ao lado do botão do menu; no celular e com login, não", () => {
  auth.user = null;
  const { unmount } = render(<MemoryRouter><Header /></MemoryRouter>);
  const link = screen.getByRole("link", { name: "Criar conta" }); // um só, do tablet ao computador
  expect(link).toHaveAttribute("href", "/cadastro");
  expect(link).toHaveClass("hidden", "md:inline-flex", "h-11", "lg:h-9");
  expect(link.closest(".hidden.lg\\:flex")).toBeNull(); // fora do bloco que só abre em 1024 px
  expect(link.nextElementSibling).toBe(screen.getByRole("button", { name: "Abrir menu" }));
  // Com o menu aberto, o do menu só aparece no celular: nunca há 2 à vista.
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  const doMenu = screen.getAllByRole("link", { name: "Criar conta" }).filter((l) => l !== link);
  expect(doMenu).toHaveLength(1);
  expect(doMenu[0]).toHaveClass("md:hidden");
  expect(doMenu[0]).toHaveAttribute("href", "/cadastro");
  unmount();
  auth.user = { id: "u1" };
  render(<MemoryRouter><Header /></MemoryRouter>);
  expect(screen.queryByRole("link", { name: "Criar conta" })).toBeNull();
});

it("Esc fecha o menu recolhido e devolve o foco ao botão; fechado, não rouba o foco", () => {
  render(<MemoryRouter><Header /></MemoryRouter>);
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(document.body).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  const perfil = screen.getAllByRole("button", { name: "Perfil" })[1];
  perfil.focus();
  fireEvent.keyDown(perfil, { key: "a" });
  expect(screen.getByRole("button", { name: "Fechar menu" })).toBeInTheDocument();
  fireEvent.keyDown(perfil, { key: "Escape" });
  expect(perfil).not.toBeInTheDocument();
  const botao = screen.getByRole("button", { name: "Abrir menu" });
  expect(botao).toHaveFocus();
  expect(botao).toHaveAttribute("aria-expanded", "false");
});

it("Esc já tratado por algo dentro do menu não fecha o menu", () => {
  render(<MemoryRouter><Header /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  const perfil = screen.getAllByRole("button", { name: "Perfil" })[1];
  perfil.addEventListener("keydown", (e) => e.preventDefault());
  fireEvent.keyDown(perfil, { key: "Escape" });
  expect(screen.getByRole("button", { name: "Fechar menu" })).toBeInTheDocument();
});
