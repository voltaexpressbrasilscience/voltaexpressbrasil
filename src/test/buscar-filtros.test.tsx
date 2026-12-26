/*
 * buscar-filtros.test.tsx — Oportunidades com anúncios simulados: busca por texto, filtros e ordem.
 * O serviço de anúncios é simulado; o Select do Radix vira um <select> nativo no teste.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { createContext, useContext, type ReactNode } from "react";

const { servico } = vi.hoisted(() => {
  // O Switch do Radix mede o tamanho com ResizeObserver; o jsdom não tem.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  return { servico: { lista: [] as unknown[] } };
});

vi.mock("@/lib/anuncio-service", () => ({ buscarAnuncios: async () => servico.lista }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/AnuncioCard", () => ({
  default: ({ anuncio }: { anuncio: { id: string } }) => <article aria-label={`anúncio ${anuncio.id}`} />,
}));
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

import BuscarPage from "@/pages/Buscar";

const anuncio = (id: string, extra: Record<string, unknown>) => ({
  id,
  tipo_anuncio: "V",
  origem_cidade: "Campinas",
  origem_estado: "SP",
  destino_cidade: "Curitiba",
  destino_estado: "PR",
  tipo_veiculo: null,
  tipo_carroceria: null,
  refrigerado: false,
  descricao_mercadoria: null,
  valor_sugerido: null,
  data_inicio: "2026-12-10",
  data_fim: "2026-12-12",
  nome_usuario: "Transportes Teste",
  telefone: "",
  created_at: "2026-12-01T10:00:00Z",
  ...extra,
});

const LISTA = [
  anuncio("a1", { valor_sugerido: 3000, created_at: "2026-12-01T10:00:00Z" }),
  anuncio("a2", { tipo_anuncio: "C", destino_cidade: "Recife", destino_estado: "PE", valor_sugerido: 1000, refrigerado: true, created_at: "2026-12-03T10:00:00Z" }),
  anuncio("a3", { origem_cidade: "Goiânia", origem_estado: "GO", valor_sugerido: 2000, created_at: "2026-12-02T10:00:00Z" }),
];

const ids = () => screen.queryAllByRole("article").map((a) => a.getAttribute("aria-label")?.replace("anúncio ", ""));

const selectCom = (opcao: string) =>
  screen.getAllByRole("combobox", { name: "opções" }).find((s) => within(s).queryByRole("option", { name: opcao }))!;

const abrir = async () => {
  servico.lista = LISTA;
  render(
    <MemoryRouter>
      <BuscarPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText("3 anúncios encontrados")).toBeInTheDocument();
};

describe("Oportunidades: filtros e ordem com anúncios simulados", () => {
  it("abre com os mais recentes primeiro", async () => {
    await abrir();
    expect(ids()).toEqual(["a2", "a3", "a1"]);
  });

  it("busca por cidade sem diferenciar maiúsculas", async () => {
    await abrir();
    fireEvent.change(screen.getByPlaceholderText("Buscar por cidade ou nome..."), { target: { value: "RECIFE" } });
    expect(screen.getByText("1 anúncio encontrado")).toBeInTheDocument();
    expect(ids()).toEqual(["a2"]);
  });

  it("ordena pelo menor e pelo maior preço", async () => {
    await abrir();
    fireEvent.change(selectCom("Menor preço"), { target: { value: "preco_asc" } });
    expect(ids()).toEqual(["a2", "a3", "a1"]);
    fireEvent.change(selectCom("Maior preço"), { target: { value: "preco_desc" } });
    expect(ids()).toEqual(["a1", "a3", "a2"]);
  });

  it("filtra por tipo de anúncio e por refrigerado", async () => {
    await abrir();
    fireEvent.change(selectCom("Veículo Disponível"), { target: { value: "V" } });
    expect(ids()).toEqual(["a3", "a1"]);
    fireEvent.change(selectCom("Veículo Disponível"), { target: { value: "all" } });
    fireEvent.click(screen.getByRole("switch"));
    expect(ids()).toEqual(["a2"]);
  });

  it("filtro sem resultado mostra o vazio, e Limpar volta a lista toda", async () => {
    await abrir();
    fireEvent.change(screen.getByPlaceholderText("Buscar por cidade ou nome..."), { target: { value: "Manaus" } });
    expect(screen.getByText("Nenhum anúncio encontrado")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Buscar por cidade ou nome..."), { target: { value: "" } });
    fireEvent.change(selectCom("Carga Disponível"), { target: { value: "C" } });
    expect(ids()).toEqual(["a2"]);
    fireEvent.click(screen.getByRole("button", { name: /limpar/i }));
    expect(ids()).toHaveLength(3);
  });
});
