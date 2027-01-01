/*
 * link-sem-botao-dentro.test.tsx — link com cara de botão é um elemento só (C8, WCAG 4.1.2).
 * Com <button> dentro de <a>, o Tab para 2 vezes no mesmo item, e o leitor de tela anuncia "link" e "botão".
 * O certo é <Button asChild><Link/></Button>.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const conta = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: conta.user, signOut: () => {} }) }));

import Header from "@/components/Header";

const ANINHADOS = "a a, a button, button a, button button, a [tabindex], button [tabindex]";

beforeEach(() => { conta.user = null; });

it.each([
  ["sem login", null, ["Início", "Oportunidades", "Match de frete", "Anunciar", "Entrar", "Criar conta"]],
  ["com login", { id: "u1" }, ["Início", "Oportunidades", "Match de frete", "Anunciar", "Meu painel", "Perfil"]],
])("menu %s: cada item é um link só, com o menu aberto e no computador", (_, user, nomes) => {
  conta.user = user;
  const { container } = render(<MemoryRouter><Header /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  expect([...container.querySelectorAll(ANINHADOS)].map((e) => e.textContent)).toEqual([]);
  const menu = container.querySelector<HTMLElement>("header > div:last-child nav")!;
  expect(within(menu).getAllByRole("link").map((e) => e.textContent)).toEqual(nomes);
});

it("menu do celular: tocar num item fecha o menu", () => {
  const { container } = render(<MemoryRouter><Header /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  fireEvent.click(within(container.querySelector<HTMLElement>("header > div:last-child nav")!).getByRole("link", { name: "Entrar" }));
  expect(screen.getByRole("button", { name: "Abrir menu" })).toBeInTheDocument();
});

it("nenhuma tela põe <Button> ou <button> logo dentro de um link", () => {
  const telas = (readdirSync("src", { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx") && !f.includes(".test."));
  expect(telas.length).toBeGreaterThan(30);
  // O "=>" dos onClick não fecha a tag do link.
  const achados = telas.flatMap((f) => [...readFileSync(join("src", f), "utf8").matchAll(/<(?:Link|NavLink|a)\b(?:=>|[^>])*>\s*<(?:Button|button)\b/g)].map((m) => `${f}: ${m[0].replace(/\s+/g, " ")}`));
  expect(achados).toEqual([]);
});

it("menu: o leitor de tela sabe qual é a página atual, no computador e no celular", () => {
  const { container } = render(<MemoryRouter initialEntries={["/buscar"]}><Header /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  const atuais = [...container.querySelectorAll("nav")].map((n) => [...n.querySelectorAll("[aria-current]")].map((e) => `${e.tagName} ${e.textContent} ${e.getAttribute("aria-current")}`));
  expect(atuais).toEqual([["A Oportunidades page"], ["A Oportunidades page"]]);
});

it("menu: em /perfil, o item Perfil fica marcado na tela e para o leitor de tela; fora dele, não", () => {
  conta.user = { id: "u1" };
  const perfis = (rota: string) => {
    const { container, unmount } = render(<MemoryRouter initialEntries={[rota]}><Header /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
    const achados = [...container.querySelectorAll('a[href="/perfil"]')].map((e) => [e.getAttribute("aria-current"), e.classList.contains("bg-primary")]);
    unmount();
    return achados;
  };
  expect(perfis("/perfil")).toEqual([["page", true], ["page", true]]);
  expect(perfis("/buscar")).toEqual([[null, false], [null, false]]);
});
