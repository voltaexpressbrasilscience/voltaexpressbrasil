/*
 * Telas públicas sem banco (C11): a home com e sem anúncios, a Privacidade, os Termos e a 404.
 * O Supabase não é chamado: o serviço de anúncios e o login são simulados.
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AnuncioCompleto } from "@/lib/anuncio-service";
import { CONTATO, VERSAO_POLITICA_TEXTO, VERSAO_TERMOS_TEXTO } from "@/lib/privacidade";

// Qualquer consulta ao banco devolve erro, como se a rede tivesse caído.
const { banco, anuncios } = vi.hoisted(() => {
  const erro = { data: null, error: { message: "sem banco no teste" } };
  const consulta: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "in"]) consulta[m] = () => consulta;
  consulta.maybeSingle = async () => erro;
  consulta.then = (ok: (v: unknown) => unknown) => ok(erro);
  return {
    banco: { from: () => consulta, rpc: async () => erro },
    anuncios: { chamadas: 0, resposta: (): Promise<unknown[]> => Promise.resolve([]) },
  };
});

vi.mock("@/lib/anuncio-service", async (original) => ({
  ...(await original<typeof import("@/lib/anuncio-service")>()),
  buscarAnuncios: () => {
    anuncios.chamadas++;
    return anuncios.resposta();
  },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, signOut: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: banco }));
vi.mock("@/components/Header", () => ({ default: () => null }));

import Index from "@/pages/Index";
import Privacidade from "@/pages/Privacidade";
import Termos from "@/pages/Termos";
import NotFound from "@/pages/NotFound";

beforeAll(() => {
  // O framer-motion usa IntersectionObserver para animar a entrada; o jsdom não tem.
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  }
  Object.assign(window, { IntersectionObserver: IO });
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

const abrir = (tela: JSX.Element, rota = "/") => render(<MemoryRouter initialEntries={[rota]}>{tela}</MemoryRouter>);

const ANUNCIO = {
  id: "c2",
  tipo_anuncio: "C",
  origem_cidade: "Juiz de Fora",
  origem_estado: "MG",
  destino_cidade: "São Paulo",
  destino_estado: "SP",
  tipo_veiculo: null,
  tipo_carroceria: null,
  refrigerado: false,
  descricao_mercadoria: "Leite UHT paletizado",
  valor_sugerido: 3000,
  data_inicio: "2026-10-06",
  data_fim: "2026-10-10",
  nome_usuario: "Laticínios Serra Verde",
  telefone: "",
  created_at: "2026-09-28T12:00:00Z",
  categoria_carga: "Carga seca",
  peso_kg: 9000,
} as unknown as AnuncioCompleto;

describe("home", () => {
  beforeEach(() => {
    anuncios.chamadas = 0;
  });

  it("se a busca falha, a vitrine some e o resto da página fica", async () => {
    anuncios.resposta = () => Promise.reject(new Error("rede"));
    abrir(<Index />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Como funciona" })).toBeInTheDocument();
    await waitFor(() => expect(anuncios.chamadas).toBe(1));
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole("heading", { name: "Anúncios ativos agora" })).not.toBeInTheDocument();
  });

  it("com anúncios, mostra a vitrine e manda o visitante entrar", async () => {
    anuncios.resposta = () => Promise.resolve([ANUNCIO]);
    abrir(<Index />);
    const titulo = await screen.findByRole("heading", { name: "Anúncios ativos agora" });
    const vitrine = titulo.closest("section") as HTMLElement;
    expect(within(vitrine).getByRole("link", { name: /^Entrar/ })).toHaveAttribute("href", "/login");
  });
});

describe("Privacidade", () => {
  it("mostra a versão vigente, o contato e a tabela alcançável pelo teclado", () => {
    abrir(<Privacidade />, "/privacidade");
    expect(screen.getByRole("heading", { level: 1, name: "Política de Privacidade" })).toBeInTheDocument();
    expect(screen.getByText(`Versão de ${VERSAO_POLITICA_TEXTO}.`)).toBeInTheDocument();
    const emails = screen.getAllByRole("link", { name: CONTATO.email });
    expect(emails.length).toBeGreaterThan(0);
    for (const a of emails) expect(a).toHaveAttribute("href", `mailto:${CONTATO.email}`);
    const tabela = screen.getByRole("region", { name: /Tabela das finalidades/ });
    expect(tabela).toHaveAttribute("tabindex", "0");
    expect(tabela.querySelector("table")).not.toBeNull();
  });
});

describe("Termos", () => {
  it("mostra a versão vigente", () => {
    abrir(<Termos />, "/termos");
    expect(screen.getByRole("heading", { level: 1, name: "Termos de Uso" })).toBeInTheDocument();
    expect(screen.getByText(`Versão de ${VERSAO_TERMOS_TEXTO}.`)).toBeInTheDocument();
  });
});

describe("404", () => {
  it("diz que a página não existe e leva de volta ao início", () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    abrir(<NotFound />, "/nao-existe");
    expect(screen.getByRole("heading", { name: "404" })).toBeInTheDocument();
    expect(screen.getByText("Página não encontrada.")).toHaveClass("text-foreground");
    expect(screen.getByRole("link", { name: "Voltar para o início" })).toHaveAttribute("href", "/");
    expect(aviso).toHaveBeenCalledWith("Página não encontrada:", "/nao-existe");
    aviso.mockRestore();
  });
});
