/*
 * Painel com o banco simulado (C6, C11): indicadores, lista vazia, pausar, encerrar e o erro de carga.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AnuncioCompleto, PainelUsuario } from "@/lib/anuncio-service";

const { servico, sessao } = vi.hoisted(() => ({
  // O mesmo objeto a cada render: um user novo dispararia a carga de novo, sem fim.
  sessao: { user: { id: "u1" }, signOut: () => {} },
  servico: {
    painel: (): Promise<unknown> => Promise.resolve(null),
    anuncios: (): Promise<unknown[]> => Promise.resolve([]),
    alterados: [] as Array<[string, string]>,
    encerrados: [] as Array<[string, boolean]>,
  },
}));

vi.mock("@/lib/anuncio-service", async (original) => ({
  ...(await original<typeof import("@/lib/anuncio-service")>()),
  carregarPainel: () => servico.painel(),
  buscarMeusAnuncios: () => servico.anuncios(),
  alterarStatusAnuncio: async (id: string, status: string) => {
    servico.alterados.push([id, status]);
  },
  encerrarAnuncio: async (id: string, fechado: boolean) => {
    servico.encerrados.push([id, fechado]);
    return { registrouFechado: fechado };
  },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: () => {}, error: () => {} } }));

import PainelPage from "@/pages/Painel";

const PAINEL: PainelUsuario = {
  anuncios_ativos: 2,
  km_anunciados: 1234,
  interesses_recebidos_30d: 5,
  interesses_enviados_30d: 3,
  exibicoes_30d: 40,
  fretes_fechados_30d: 1,
};

const ANUNCIO = {
  id: "a1",
  tipo_anuncio: "V",
  status: "ATIVO",
  origem_cidade: "Juiz de Fora",
  origem_estado: "MG",
  destino_cidade: "São Paulo",
  destino_estado: "SP",
  tipo_veiculo: "Truck",
  tipo_carroceria: "Baú",
  data_inicio: "2099-01-01",
  data_fim: "2099-01-10",
  valor_sugerido: null,
  distancia_km: 500,
} as unknown as AnuncioCompleto;

const abrir = () =>
  render(
    <MemoryRouter>
      <PainelPage />
    </MemoryRouter>,
  );

describe("Painel", () => {
  beforeEach(() => {
    servico.painel = () => Promise.resolve(PAINEL);
    servico.anuncios = () => Promise.resolve([]);
    servico.alterados = [];
    servico.encerrados = [];
  });

  it("mostra os 5 indicadores e a lista vazia", async () => {
    abrir();
    expect(await screen.findByText("Anúncios ativos")).toBeInTheDocument();
    expect(screen.getByText("Fretes fechados")).toBeInTheDocument();
    expect(screen.getByText("40")).toBeInTheDocument();
    expect(screen.getByText("Você ainda não publicou anúncios.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("pausa um anúncio ativo", async () => {
    servico.anuncios = () => Promise.resolve([ANUNCIO]);
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: /Pausar/ }));
    await waitFor(() => expect(servico.alterados).toEqual([["a1", "PAUSADO"]]));
  });

  it("encerra perguntando se o frete foi fechado", async () => {
    servico.anuncios = () => Promise.resolve([ANUNCIO]);
    abrir();
    expect(await screen.findByRole("link", { name: "Anunciar a volta de São Paulo para Juiz de Fora" })).toHaveAttribute(
      "href",
      "/criar-anuncio?volta=a1",
    );
    fireEvent.click(screen.getByRole("button", { name: /Encerrar/ }));
    const dialogo = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: /Sim, fechamos o frete/ }));
    await waitFor(() => expect(servico.encerrados).toEqual([["a1", true]]));
  });

  it("se o carregamento falha, avisa (não diz que a lista está vazia) e tenta de novo", async () => {
    servico.painel = () => Promise.reject(new Error("Failed to fetch"));
    abrir();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar o painel.");
    expect(screen.queryByText("Você ainda não publicou anúncios.")).not.toBeInTheDocument();
    servico.painel = () => Promise.resolve(PAINEL);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("Anúncios ativos")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
