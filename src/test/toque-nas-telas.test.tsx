import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import NotFound from "@/pages/NotFound";
import Privacidade from "@/pages/Privacidade";
import Termos from "@/pages/Termos";

// C8: o alvo de toque tem pelo menos 24 px (WCAG 2.2) e 44 px nos botões no celular. O jsdom não mede; confere as classes.
describe("toque nas telas", () => {
  it.each([
    ["janela", <Dialog open><DialogContent><DialogTitle>t</DialogTitle><DialogDescription>d</DialogDescription></DialogContent></Dialog>],
    ["painel lateral", <Sheet open><SheetContent><SheetTitle>t</SheetTitle><SheetDescription>d</SheetDescription></SheetContent></Sheet>],
  ])("o X da %s fala português e cabe o dedo", (_, tela) => {
    render(tela);
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveClass("h-10", "w-10", "max-md:h-11", "max-md:w-11");
    expect(screen.queryByRole("button", { name: /close/i })).toBeNull();
  });

  it("a caixa de aceite tem área de toque maior que o quadrinho", () => {
    render(<Checkbox aria-label="aceite" />);
    expect(screen.getByRole("checkbox")).toHaveClass("relative", "before:absolute", "before:-inset-y-3.5", "before:-left-3.5", "before:-right-2");
  });

  it.each([["Termos", Termos], ["Privacidade", Privacidade]])("os links do sumário de %s têm altura para o toque", (_, Pagina) => {
    const { container } = render(<MemoryRouter><Pagina /></MemoryRouter>);
    const links = [...container.querySelectorAll('main nav a[href^="#"], main li > a[href^="#"]')];
    expect(links.length).toBeGreaterThan(5);
    for (const a of links) expect(a).toHaveClass("inline-flex", "min-h-8");
    expect(screen.getByRole("link", { name: "Voltar ao cadastro" })).toHaveClass("min-h-11");
  });

  it("o link da página que não existe tem altura para o toque", () => {
    render(<MemoryRouter><NotFound /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Voltar para o início" })).toHaveClass("min-h-11");
  });
});
