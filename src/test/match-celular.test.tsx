/*
 * match-celular.test.tsx — Match no celular: depois da busca, o foco vai ao título do resultado e a tela
 * rola até ele; e as colunas podem encolher, para a página não rolar para o lado.
 * O jsdom não mede largura: a rolagem de verdade é conferida no e2e. Aqui ficam as classes que a evitam.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createContext, useContext, type ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { tiposCarroceria } from "@/lib/catalogos";

const { match, sessao, banco } = vi.hoisted(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const consulta = { select: () => consulta, eq: () => consulta, maybeSingle: async () => ({ data: null, error: null }) };
  return { match: { anuncios: [] as { id: string }[] }, sessao: { user: { id: "u1" }, signOut: () => {} }, banco: { from: () => consulta } };
});

vi.mock("@/lib/matching-service", async (original) => ({
  ...(await original<typeof import("@/lib/matching-service")>()),
  buscarCargasCompativeis: async () => ({ anuncios: match.anuncios, rota: null, modo: "cidade" }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: banco }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/CidadeAutocomplete", () => ({ default: () => null }));
vi.mock("@/components/AnuncioCard", () => ({ default: ({ anuncio }: { anuncio: { id: string } }) => <p>card {anuncio.id}</p> }));
vi.mock("sonner", () => ({ toast: { success: () => {}, error: () => {}, info: () => {} } }));
vi.mock("@/components/ui/select", () => {
  const Ctx = createContext<(v: string) => void>(() => {});
  return {
    Select: ({ onValueChange, children }: { onValueChange: (v: string) => void; children: ReactNode }) => <Ctx.Provider value={onValueChange}>{children}</Ctx.Provider>,
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: ReactNode }) => {
      const mudar = useContext(Ctx);
      return <select aria-label="opções" defaultValue="" onChange={(e) => mudar(e.target.value)}><option value="" />{children}</select>;
    },
    SelectItem: ({ value, children }: { value: string; children: ReactNode }) => <option value={value}>{children}</option>,
  };
});

import MatchingPage from "@/pages/Matching";

const rolar = vi.fn();
const larguraOriginal = window.matchMedia;
/** Simula a largura da janela para as regras (max-width: N px). */
const largura = (px: number) => {
  window.matchMedia = (q: string) => ({ ...larguraOriginal(q), matches: px <= Number(q.match(/max-width:\s*(\d+)px/)?.[1] ?? 0) });
};

const buscar = async (titulo: RegExp) => {
  render(<MemoryRouter><MatchingPage /></MemoryRouter>);
  const carroceria = screen.getAllByRole("combobox", { name: "opções" }).find((s) => within(s).queryByRole("option", { name: tiposCarroceria[0] }))!;
  fireEvent.change(carroceria, { target: { value: tiposCarroceria[0] } });
  fireEvent.submit(carroceria.closest("form")!);
  return screen.findByRole("heading", { name: titulo });
};

beforeEach(() => {
  rolar.mockClear();
  Element.prototype.scrollIntoView = rolar;
});
afterEach(() => {
  window.matchMedia = larguraOriginal;
});

describe("Match no celular", () => {
  it("com resultado, o foco vai ao título e a tela rola até ele", async () => {
    largura(375);
    match.anuncios = [{ id: "x1" }];
    const titulo = await buscar(/^1 resultado/);
    expect(titulo).toHaveFocus();
    expect(rolar.mock.contexts).toEqual([titulo]);
  });

  it("sem resultado, o foco vai ao aviso de que não há nada compatível", async () => {
    largura(375);
    match.anuncios = [];
    const titulo = await buscar(/^Nenhum resultado/);
    expect(titulo).toHaveFocus();
    expect(rolar.mock.contexts).toEqual([titulo]);
  });

  it("no computador, a tela e o foco ficam onde estão", async () => {
    largura(1280);
    match.anuncios = [{ id: "x1" }];
    const titulo = await buscar(/^1 resultado/);
    expect(titulo).not.toHaveFocus();
    expect(rolar).not.toHaveBeenCalled();
  });

  it("as colunas do Match podem encolher (1fr sozinho alargava a página em 84 px a 320 px)", () => {
    const tela = readFileSync(resolve(__dirname, "../pages/Matching.tsx"), "utf8");
    const colunas = [...tela.matchAll(/grid-cols-\[([^\]]+)\]/g)].map((m) => m[1]).filter((c) => c.includes("1fr"));
    expect(colunas.length).toBeGreaterThanOrEqual(3);
    expect(colunas.filter((c) => /(^|_)1fr/.test(c))).toEqual([]);
    // Abaixo de 640 px, o raio e o "Cargas perto de mim" ficam um embaixo do outro: a coluna fixa de 96 px só entra a partir do sm.
    expect(tela).not.toMatch(/(?<!sm:)grid-cols-\[96px_/);
    expect(tela).toContain('<div className="min-w-0">');
    expect(tela).toMatch(/<section aria-live="polite"[^>]*className="min-w-0 /);
  });
});
