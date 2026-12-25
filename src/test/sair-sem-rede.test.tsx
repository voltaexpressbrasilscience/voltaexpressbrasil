/*
 * C6: sem rede, o Supabase devolve erro no signOut e mantém a sessão. A tela tem de avisar que a conta continua aberta.
 * E, em "Anunciar a volta", a falha de rede não pode passar por anúncio que não existe.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const falso = vi.hoisted(() => ({
  erroAoSair: null as null | { message: string },
  resposta: { data: null, error: null } as { data: unknown; error: null | { message: string } },
  avisos: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { error: falso.avisos } }));
vi.mock("@/integrations/supabase/client", () => {
  const session = { user: { id: "u1" } };
  const consulta: Record<string, unknown> = {};
  for (const m of ["select", "eq"]) consulta[m] = () => consulta;
  consulta.maybeSingle = async () => falso.resposta;
  return {
    supabase: {
      from: () => consulta,
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
        getSession: async () => ({ data: { session } }),
        signOut: vi.fn(async () => ({ error: falso.erroAoSair })),
      },
    },
  };
});

import Header from "@/components/Header";
import { AuthProvider } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { carregarBaseVolta } from "@/lib/anuncio-service";

const sair = async () => {
  render(<MemoryRouter><AuthProvider><Header /></AuthProvider></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: "Sair" }));
  await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalledTimes(1));
};

beforeEach(() => {
  vi.clearAllMocks();
  falso.erroAoSair = null;
  falso.resposta = { data: null, error: null };
});

describe("Sair", () => {
  it("sem rede, avisa que a conta continua aberta", async () => {
    falso.erroAoSair = { message: "Failed to fetch" };
    await sair();
    await waitFor(() => expect(falso.avisos).toHaveBeenCalledWith("Você ainda não saiu da conta", {
      id: "sair",
      description: "Sem conexão com o servidor. Confira a internet e tente de novo.",
    }));
  });

  it("quando dá certo, não mostra aviso", async () => {
    await sair();
    await Promise.resolve();
    expect(falso.avisos).not.toHaveBeenCalled();
  });
});

describe("Anunciar a volta: o serviço separa falha de rede de anúncio que não existe", () => {
  it("falha de rede vira erro", async () => {
    falso.resposta = { data: null, error: { message: "Failed to fetch" } };
    await expect(carregarBaseVolta("a1")).rejects.toMatchObject({ message: "Failed to fetch" });
  });

  it("anúncio que não existe devolve vazio", async () => {
    await expect(carregarBaseVolta("a1")).resolves.toBeNull();
  });
});
