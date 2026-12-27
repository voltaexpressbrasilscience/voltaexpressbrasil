/* C8: cada tela com o seu nome na aba do navegador. As rotas saem do App.tsx, então rota nova sem título falha aqui. */
import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import TituloDaAba from "@/components/TituloDaAba";
import { LimiteDaTela } from "@/components/LimiteDeErro";
import { TITULO_NAO_ENCONTRADA, TITULOS, tituloDaTela } from "@/lib/titulos";

const rotas = [...readFileSync("src/App.tsx", "utf8").matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]).filter((r) => r !== "*");

describe("título da aba", () => {
  it("toda rota do App.tsx tem título, e nenhum sobra", () => {
    expect(rotas.length).toBeGreaterThan(10);
    expect(Object.keys(TITULOS).sort()).toEqual([...rotas].sort());
  });

  it("nenhum título se repete", () => {
    const todos = [...rotas.map(tituloDaTela), TITULO_NAO_ENCONTRADA];
    expect(new Set(todos).size).toBe(todos.length);
  });

  it("o da página inicial é o mesmo do index.html", () => {
    expect(readFileSync("index.html", "utf8")).toContain(`<title>${TITULOS["/"]}</title>`);
  });

  it("aceita maiúsculas e barra no fim, e endereço que não existe tem título próprio", () => {
    expect(tituloDaTela("/Buscar/")).toBe(TITULOS["/buscar"]);
    expect(tituloDaTela("/nada")).toBe(TITULO_NAO_ENCONTRADA);
  });

  it("muda ao trocar de tela, sem recarregar", () => {
    render(<MemoryRouter initialEntries={["/login"]}><TituloDaAba /><Link to="/cadastro">ir</Link></MemoryRouter>);
    expect(document.title).toBe("Entrar | Volta Express");
    fireEvent.click(screen.getByRole("link", { name: "ir" }));
    expect(document.title).toBe("Criar conta | Volta Express");
  });

  it("depois do aviso de tela que não abriu, vale o título da tela nova", async () => {
    const calado = console.error;
    console.error = () => {};
    const Quebra = () => { if (window.location.hash !== "#ok") throw new Error("quebrou"); return <p>abriu</p>; };
    render(<MemoryRouter initialEntries={["/buscar"]}><TituloDaAba /><Link to="/painel">ir</Link><LimiteDaTela><Quebra /></LimiteDaTela></MemoryRouter>);
    expect(document.title).toBe("Não foi possível abrir esta tela | Volta Express");
    window.location.hash = "#ok";
    fireEvent.click(screen.getByRole("link", { name: "ir" }));
    expect(await screen.findByText("abriu")).toBeInTheDocument();
    expect(document.title).toBe("Meu painel | Volta Express");
    window.location.hash = "";
    console.error = calado;
  });
});
