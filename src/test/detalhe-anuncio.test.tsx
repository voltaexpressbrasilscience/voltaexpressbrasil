/*
 * detalhe-anuncio.test.tsx — o detalhe do anúncio (AnuncioDetailDialog).
 * Usa a distância gravada e só pede a rota quando o anúncio é antigo (Match v2).
 * O mapa espera a rota gravada (v3, M1) e a referência usa o valor por km do tipo de veículo (v3, Q6).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AnuncioCompleto } from "@/lib/anuncio-service";
import { formatarKg, formatarReais } from "@/lib/formatos";

const mocks = vi.hoisted(() => ({
  calcularRota: vi.fn(),
  buscarRotaAnuncio: vi.fn(),
  valorKm: vi.fn(() => 5),
}));

vi.mock("@/lib/rota-service", () => ({ calcularRota: mocks.calcularRota }));
vi.mock("@/lib/geo-service", async (original) => ({
  ...(await original<typeof import("@/lib/geo-service")>()),
  buscarRotaAnuncio: mocks.buscarRotaAnuncio,
}));
vi.mock("@/lib/config-service", async (original) => ({
  ...(await original<typeof import("@/lib/config-service")>()),
  useValorReferenciaKm: mocks.valorKm,
}));
vi.mock("@/components/RouteMap", () => ({
  default: (p: { polyline: string | null; distanceKm?: number }) => (
    <p data-testid="mapa">{`rota=${p.polyline ?? "nenhuma"} km=${p.distanceKm ?? "?"}`}</p>
  ),
}));
vi.mock("@/components/anuncio/BotaoInteresse", () => ({ default: () => <button type="button">Tenho interesse</button> }));

import AnuncioDetailDialog from "@/components/AnuncioDetailDialog";

const BASE: AnuncioCompleto = {
  id: "a1",
  tipo_anuncio: "V",
  origem_cidade: "Juiz de Fora",
  origem_estado: "MG",
  destino_cidade: "São Paulo",
  destino_estado: "SP",
  tipo_veiculo: "Carreta",
  tipo_carroceria: "Baú",
  refrigerado: true,
  descricao_mercadoria: null,
  valor_sugerido: 3000,
  data_inicio: "2026-10-06",
  data_fim: "2026-10-10",
  nome_usuario: "Transportes Serra",
  telefone: "",
  created_at: "2026-09-28T12:00:00Z",
  capacidade_peso_kg: 28000,
  distancia_km: 500,
};

const valorAo = (rotulo: RegExp) => screen.getByText(rotulo).nextElementSibling?.textContent;

const abrir = (anuncio: AnuncioCompleto | null, open = true) =>
  render(
    <MemoryRouter>
      <AnuncioDetailDialog anuncio={anuncio} open={open} onOpenChange={() => {}} />
    </MemoryRouter>,
  );

describe("detalhe do anúncio", () => {
  beforeEach(() => {
    mocks.calcularRota.mockReset();
    mocks.buscarRotaAnuncio.mockReset();
    mocks.buscarRotaAnuncio.mockResolvedValue("rota-gravada");
    mocks.valorKm.mockClear();
  });

  it("veículo com distância gravada: não pede rota, mostra km, referência e o mapa com a rota gravada", async () => {
    abrir(BASE);
    expect(screen.getByRole("dialog")).toHaveAccessibleName(/Veículo disponível/);
    expect(screen.getByText("Refrigerado")).toBeInTheDocument();
    expect(screen.getByText(`Capacidade ${formatarKg(28000)}`)).toBeInTheDocument();
    expect(screen.getByText("500 km")).toBeInTheDocument();
    expect(valorAo(/Valor anunciado/)).toBe(formatarReais(3000));
    expect(valorAo(/Referência da plataforma/)).toBe(formatarReais(2500));
    expect(mocks.valorKm).toHaveBeenCalledWith("Carreta");
    expect(mocks.calcularRota).not.toHaveBeenCalled();
    expect(mocks.buscarRotaAnuncio).toHaveBeenCalledWith("a1");
    expect(await screen.findByTestId("mapa")).toHaveTextContent("rota=rota-gravada km=500");
  });

  it("enquanto a rota gravada não chega, o mapa espera", () => {
    mocks.buscarRotaAnuncio.mockReturnValue(new Promise(() => {}));
    abrir(BASE);
    expect(screen.queryByTestId("mapa")).not.toBeInTheDocument();
  });

  it("carga antiga sem distância: pede a rota e usa a distância dela", async () => {
    mocks.calcularRota.mockResolvedValue({ distanciaKm: 1234 });
    mocks.buscarRotaAnuncio.mockResolvedValue(null);
    abrir({ ...BASE, tipo_anuncio: "C", refrigerado: false, distancia_km: null, peso_kg: 9000, capacidade_peso_kg: null });
    expect(screen.getByRole("dialog")).toHaveAccessibleName(/Carga disponível/);
    expect(screen.getByText(`Peso ${formatarKg(9000)}`)).toBeInTheDocument();
    expect(mocks.calcularRota).toHaveBeenCalledWith({ cidade: "Juiz de Fora", uf: "MG" }, { cidade: "São Paulo", uf: "SP" });
    expect(await screen.findByText(`${(1234).toLocaleString("pt-BR")} km`)).toBeInTheDocument();
    expect(valorAo(/Referência da plataforma/)).toBe(formatarReais(6170));
    expect(await screen.findByTestId("mapa")).toHaveTextContent("rota=nenhuma km=1234");
  });

  it("sem distância e sem rota: não inventa km nem referência", async () => {
    mocks.calcularRota.mockResolvedValue(null);
    abrir({ ...BASE, distancia_km: null, valor_sugerido: null });
    await waitFor(() => expect(mocks.calcularRota).toHaveBeenCalled());
    expect(await screen.findByTestId("mapa")).toHaveTextContent("km=?");
    expect(screen.queryByText(/ km$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Referência da plataforma/)).not.toBeInTheDocument();
  });

  it("fechado ou sem anúncio, não consulta nada", () => {
    abrir(BASE, false);
    abrir(null);
    expect(mocks.buscarRotaAnuncio).not.toHaveBeenCalled();
    expect(mocks.calcularRota).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

/* Fim de detalhe-anuncio.test.tsx */
