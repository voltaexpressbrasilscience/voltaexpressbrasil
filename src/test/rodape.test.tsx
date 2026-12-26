/*
 * rodape.test.tsx — o rodapé muda conforme a pessoa entrou ou não, e os contatos vêm de uma fonte só.
 * Visitante: Entrar e Criar conta grátis. Logado: Meu painel, sem Criar conta.
 * Redes, e-mail, WhatsApp, site e Hub vêm de privacidade.ts e links.ts; os externos abrem em aba nova com noopener.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CONTATO, REDES } from "@/lib/privacidade";
import { LINKS } from "@/lib/links";

const auth = vi.hoisted(() => ({ estado: { user: null as unknown } }));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => auth.estado,
}));

import Footer from "@/components/Footer";

const abrir = () =>
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>,
  );

const plataforma = () => within(screen.getByRole("navigation", { name: "Plataforma" }));

describe("rodapé", () => {
  beforeEach(() => {
    auth.estado = { user: null };
  });

  it("visitante vê Entrar e Criar conta grátis", () => {
    abrir();
    expect(plataforma().getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/login");
    expect(plataforma().getByRole("link", { name: "Criar conta grátis" })).toHaveAttribute("href", "/cadastro");
    expect(plataforma().queryByRole("link", { name: "Meu painel" })).not.toBeInTheDocument();
  });

  it("logado vê Meu painel e não vê Criar conta", () => {
    auth.estado = { user: { id: "u1" } };
    abrir();
    expect(plataforma().getByRole("link", { name: "Meu painel" })).toHaveAttribute("href", "/painel");
    expect(plataforma().queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
    expect(plataforma().queryByRole("link", { name: /Criar conta/ })).not.toBeInTheDocument();
  });

  it("cada rede oficial tem um link com nome e abre em aba nova", () => {
    abrir();
    const redes = within(screen.getByRole("list", { name: "Redes sociais" })).getAllByRole("link");
    expect(redes).toHaveLength(REDES.length);
    REDES.forEach((r, i) => {
      expect(redes[i]).toHaveAttribute("href", r.url);
      expect(redes[i]).toHaveAccessibleName(`${r.nome} da Volta Express Brasil`);
      expect(redes[i]).toHaveAttribute("target", "_blank");
      expect(redes[i].getAttribute("rel")).toContain("noopener");
      expect(redes[i].querySelector("svg")).not.toBeNull();
    });
  });

  it("contatos, site e Hub vêm da fonte única", () => {
    abrir();
    expect(screen.getByRole("link", { name: CONTATO.email })).toHaveAttribute("href", `mailto:${CONTATO.email}`);
    expect(screen.getByRole("link", { name: new RegExp(`WhatsApp ${CONTATO.whatsappTexto.replace(/[()]/g, "\\$&")}`) }))
      .toHaveAttribute("href", `https://wa.me/${CONTATO.whatsapp}`);
    const eco = within(screen.getByRole("navigation", { name: "Ecossistema Volta Express" }));
    expect(eco.getByRole("link", { name: /Site Volta Express Brasil/ })).toHaveAttribute("href", LINKS.landing);
    expect(eco.getByRole("link", { name: /Hub/ })).toHaveAttribute("href", LINKS.hub);
    for (const a of document.querySelectorAll('footer a[target="_blank"]')) {
      expect(a.getAttribute("rel"), a.getAttribute("href") ?? "").toContain("noopener");
    }
  });

  it("Privacidade e Termos aparecem no menu e na linha final", () => {
    abrir();
    expect(screen.getAllByRole("link", { name: /Privacidade/ }).map((a) => a.getAttribute("href"))).toEqual(["/privacidade", "/privacidade"]);
    expect(screen.getAllByRole("link", { name: /Termos/ }).map((a) => a.getAttribute("href"))).toEqual(["/termos", "/termos"]);
  });
});

/* Fim de rodape.test.tsx */
