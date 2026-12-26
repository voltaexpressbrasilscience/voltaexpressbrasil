/*
 * foco-e-menu.test.tsx — com o teclado, nada fica escondido atrás do cabeçalho fixo, e o menu recolhido segura o foco (C8).
 * O jsdom não mede a tela: aqui se conferem a regra do CSS e o comportamento do menu. A medida fica no teste de navegador.
 */
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" }, signOut: () => {} }) }));

import Header from "@/components/Header";

const abrir = () => {
  render(<MemoryRouter><Header /><main><button>Fora</button></main></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  return screen.getByRole("button", { name: "Fechar menu" });
};
/** Aperta Tab e diz se o cabeçalho segurou a tecla. */
const tab = (e: Element, shiftKey = false) => {
  const evento = createEvent.keyDown(e, { key: "Tab", shiftKey });
  fireEvent(e, evento);
  return evento.defaultPrevented;
};

it("a rolagem do foco e das âncoras deixa a altura do cabeçalho livre", () => {
  const css = readFileSync("src/index.css", "utf8");
  expect(css).toMatch(/:where\(main, main \*, footer \*\)\s*{\s*scroll-margin-top:\s*5rem/);
  // No html, a folga valeria também para o cabeçalho, e cada Tab no menu faria a página subir.
  expect(css).not.toMatch(/scroll-padding-top:/);
});

it("menu aberto: do último item o Tab volta ao botão, e o Shift+Tab do botão vai ao último", () => {
  const botao = abrir();
  const sair = screen.getAllByRole("button", { name: "Sair" })[1];
  sair.focus();
  expect(tab(sair)).toBe(true);
  expect(botao).toHaveFocus();
  expect(tab(botao, true)).toBe(true);
  expect(sair).toHaveFocus();
});

it("menu aberto: no meio da lista o Tab segue normal, e o foco que escapou volta ao botão", () => {
  const botao = abrir();
  const perfil = screen.getAllByRole("link", { name: "Perfil" })[1];
  perfil.focus();
  expect(tab(perfil)).toBe(false);
  const fora = screen.getByRole("button", { name: "Fora" });
  fora.focus();
  expect(tab(fora)).toBe(true);
  expect(botao).toHaveFocus();
});

it("tocar fora fecha o menu; tocar dentro, não; fechado, o Tab é livre", () => {
  const botao = abrir();
  fireEvent.click(document.querySelector("header")!);
  expect(botao).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(screen.getByRole("main"));
  expect(botao).toHaveAttribute("aria-expanded", "false");
  expect(tab(botao, true)).toBe(false);
});

it("o menu cabe no celular deitado: rola por dentro", () => {
  abrir();
  const menu = screen.getAllByRole("button", { name: "Sair" })[1].closest("div")!;
  expect(menu).toHaveClass("max-h-[calc(100dvh-4rem)]", "overflow-y-auto");
});

it("menu aberto: o resto da tela fica inerte; fechado, volta, e o que já era inerte continua", () => {
  const { container } = render(<MemoryRouter><Header /><main>Conteúdo</main><aside {...{ inert: "" }}>Já parado</aside></MemoryRouter>);
  const inertes = () => [...container.children].filter((e) => e.hasAttribute("inert")).map((e) => e.tagName);
  expect(inertes()).toEqual(["ASIDE"]);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  expect(inertes()).toEqual(["MAIN", "ASIDE"]);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(inertes()).toEqual(["ASIDE"]);
});
