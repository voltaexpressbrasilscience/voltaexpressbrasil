/*
 * Matching (C6): se a busca falha, a tela avisa e não mantém o resultado da busca anterior.
 * Banco e serviço de match simulados; o Select do Radix vira um <select> nativo no teste.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { createContext, useContext, type ReactNode } from "react";
import { tiposCarroceria } from "@/lib/catalogos";

const { match, sessao, banco } = vi.hoisted(() => {
  // O Switch do Radix mede o tamanho com ResizeObserver; o jsdom não tem.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const vazio = { data: null, error: null };
  const consulta: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "in"]) consulta[m] = () => consulta;
  consulta.maybeSingle = async () => vazio;
  consulta.single = async () => vazio;
  consulta.then = (ok: (v: unknown) => unknown) => ok(vazio);
  return {
  banco: { from: () => consulta },
  match: { resposta: (): Promise<unknown> => Promise.resolve(null) },
  sessao: { user: { id: "u1" }, signOut: () => {} },
  };
});

vi.mock("@/lib/matching-service", async (original) => ({
  ...(await original<typeof import("@/lib/matching-service")>()),
  buscarCargasCompativeis: () => match.resposta(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: banco }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/CidadeAutocomplete", () => ({ default: () => null }));
vi.mock("@/components/AnuncioCard", () => ({ default: ({ anuncio }: { anuncio: { id: string } }) => <p>card {anuncio.id}</p> }));
vi.mock("sonner", () => ({ toast: { success: () => {}, error: () => {}, info: () => {} } }));
vi.mock("@/components/ui/select", () => {
  const Ctx = createContext<(v: string) => void>(() => {});
  return {
    Select: ({ onValueChange, children }: { onValueChange: (v: string) => void; children: ReactNode }) => (
      <Ctx.Provider value={onValueChange}>{children}</Ctx.Provider>
    ),
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: ReactNode }) => {
      const mudar = useContext(Ctx);
      return (
        <select aria-label="opções" defaultValue="" onChange={(e) => mudar(e.target.value)}>
          <option value="" />
          {children}
        </select>
      );
    },
    SelectItem: ({ value, children }: { value: string; children: ReactNode }) => <option value={value}>{children}</option>,
  };
});

import MatchingPage from "@/pages/Matching";

describe("Matching: erro na busca", () => {
  it("troca o resultado anterior por um aviso de erro", async () => {
    render(
      <MemoryRouter>
        <MatchingPage />
      </MemoryRouter>,
    );
    const carroceria = screen
      .getAllByRole("combobox", { name: "opções" })
      .find((s) => within(s).queryByRole("option", { name: tiposCarroceria[0] }))!;
    fireEvent.change(carroceria, { target: { value: tiposCarroceria[0] } });
    const formulario = carroceria.closest("form")!;

    match.resposta = () => Promise.resolve({ anuncios: [{ id: "x1" }], rota: null, modo: "cidade" });
    fireEvent.submit(formulario);
    expect(await screen.findByText("card x1")).toBeInTheDocument();

    match.resposta = () => Promise.reject(new Error("Failed to fetch"));
    fireEvent.submit(formulario);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível buscar agora");
    expect(screen.queryByText("card x1")).not.toBeInTheDocument();
  });
});
