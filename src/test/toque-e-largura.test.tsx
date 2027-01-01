import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";

const sessao = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: sessao.user }) }));

import BotaoInteresse from "@/components/anuncio/BotaoInteresse";
import Footer from "@/components/Footer";
import type { ComponentProps } from "react";

const anuncio = { origem_cidade: "Juiz de Fora", destino_cidade: "São Paulo" } as ComponentProps<typeof BotaoInteresse>["anuncio"];

// C8: a 320 px, o texto numa linha só deixava a página inicial mais larga que a tela.
it.each([[null, "link"], [{ id: "u1" }, "button"]] as const)("o botão do anúncio quebra a linha em tela estreita (%o)", (user, papel) => {
  sessao.user = user;
  render(<MemoryRouter><BotaoInteresse anuncio={anuncio} /></MemoryRouter>);
  const classes = screen.getByRole(papel).className.split(" ");
  expect(classes).toEqual(expect.arrayContaining(["whitespace-normal", "h-auto", "max-md:h-auto", "max-md:min-h-11"]));
  expect(classes).not.toContain("whitespace-nowrap");
  expect(classes).not.toContain("max-md:h-11"); // altura fixa cortaria a segunda linha
});

it("o e-mail do rodapé só quebra antes do @", () => {
  render(<MemoryRouter><Footer /></MemoryRouter>);
  const email = screen.getByRole("link", { name: /^[^\s@]+@[^\s@]+$/ }).querySelector("span:last-child")!;
  expect(email.innerHTML).toMatch(/^[^@<]+<wbr>@[^<]+$/);
  expect(email).not.toHaveClass("break-all");
});

it("os links do fim do rodapé têm altura para o dedo no celular", () => {
  render(<MemoryRouter><Footer /></MemoryRouter>);
  for (const name of ["Privacidade", "Termos"]) expect(screen.getByRole("link", { name })).toHaveClass("min-h-6", "max-md:min-h-11");
});
