/*
 * cabecalho-tablet.test.tsx — o cabeçalho não pode alargar a página num tablet em pé (768 a 1023 px).
 * O jsdom não mede largura (isso é do e2e); aqui se confere que o menu aberto só entra em 1024 px (lg)
 * e que o botão do menu cobre exatamente as larguras abaixo disso.
 */
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" }, signOut: () => {} }) }));

import Header from "@/components/Header";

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
