/*
 * pecas-anuncio.test.tsx — as peças do card e do detalhe do anúncio (Match v2).
 * ScoreBadge: faixa e cor pelas bordas 75 e 55, com rótulo para o leitor de tela.
 * Motivos: some sem motivos, lista com nome quando há. Anunciante: iniciais e selo só com foto.
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ScoreBadge from "@/components/anuncio/ScoreBadge";
import Motivos from "@/components/anuncio/Motivos";
import Anunciante from "@/components/anuncio/Anunciante";

const selo = (score: number) => {
  const { unmount } = render(<ScoreBadge score={score} />);
  const el = screen.getByLabelText(new RegExp(`^Compatibilidade ${score} de 100: `));
  const r = { rotulo: el.getAttribute("aria-label")!.split(": ")[1], classe: el.className, texto: el.textContent };
  unmount();
  return r;
};

describe("ScoreBadge", () => {
  it("as bordas 75 e 55 mudam a faixa", () => {
    expect(selo(100).rotulo).toBe("Ótimo encaixe");
    expect(selo(75).rotulo).toBe("Ótimo encaixe");
    expect(selo(74).rotulo).toBe("Bom encaixe");
    expect(selo(55).rotulo).toBe("Bom encaixe");
    expect(selo(54).rotulo).toBe("Encaixe parcial");
    expect(selo(0).rotulo).toBe("Encaixe parcial");
  });

  it("mostra o número e o rótulo, e cada faixa tem a sua cor", () => {
    expect(selo(84).texto).toBe("84Ótimo encaixe");
    const cores = new Set([selo(90).classe, selo(60).classe, selo(30).classe]);
    expect(cores.size).toBe(3);
    expect(selo(90).classe).toContain("text-success");
  });
});

describe("Motivos", () => {
  it("sem motivos, não mostra nada", () => {
    const { container, rerender } = render(<Motivos />);
    expect(container).toBeEmptyDOMElement();
    rerender(<Motivos motivos={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("com motivos, mostra a lista com nome", () => {
    render(<Motivos motivos={["desvio de 0 km", "coleta em 8 dia(s)"]} />);
    const lista = screen.getByRole("list", { name: "Por que este resultado" });
    expect([...lista.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["desvio de 0 km", "coleta em 8 dia(s)"]);
  });
});

describe("Anunciante", () => {
  it("sem foto: iniciais e nome, sem selo de perfil completo", () => {
    render(<Anunciante nome="Laticínios Serra Verde" />);
    expect(screen.getByText("LV")).toBeInTheDocument();
    expect(screen.getByText("Laticínios Serra Verde")).toBeInTheDocument();
    expect(screen.queryByLabelText("Perfil completo")).not.toBeInTheDocument();
  });

  it("com foto: selo de perfil completo", () => {
    render(<Anunciante nome="Transportes Serra" fotoUrl="https://exemplo.invalid/foto.webp" />);
    expect(screen.getByLabelText("Perfil completo")).toBeInTheDocument();
    expect(screen.getByText("TS")).toBeInTheDocument();
  });
});

/* Fim de pecas-anuncio.test.tsx */
