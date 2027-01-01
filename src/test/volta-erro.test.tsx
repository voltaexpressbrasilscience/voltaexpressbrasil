/*
 * "Anunciar a volta" (C6): se o anúncio de ida não carrega por falha de rede, a tela avisa.
 * Antes a promessa rejeitada ficava sem tratamento e o formulário ficava em branco, em silêncio.
 */
import { describe, it, expect, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const { estado, sessao, banco } = vi.hoisted(() => {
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
    estado: { erros: [] as string[] },
    sessao: { user: { id: "u1" }, signOut: () => {} },
    banco: { from: () => consulta },
  };
});

vi.mock("@/lib/anuncio-service", async (original) => ({
  ...(await original<typeof import("@/lib/anuncio-service")>()),
  carregarBaseVolta: () => Promise.reject(new Error("Failed to fetch")),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: banco }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/CidadeAutocomplete", () => ({ default: () => null }));
vi.mock("sonner", () => ({
  toast: { success: () => {}, info: () => {}, error: (msg: string) => estado.erros.push(msg) },
}));

import CriarAnuncio from "@/pages/CriarAnuncio";

describe("Anunciar a volta: falha ao carregar a ida", () => {
  it("avisa que não conseguiu carregar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <MemoryRouter initialEntries={["/criar-anuncio?volta=a1"]}>
        <CriarAnuncio />
      </MemoryRouter>,
    );
    await waitFor(() => expect(estado.erros).toContain("Não foi possível carregar o anúncio de ida."));
  });
});
