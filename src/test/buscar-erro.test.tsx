/*
 * buscar-erro.test.tsx — P-06: erro na busca não aparece como "nenhum anúncio".
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const buscarAnuncios = vi.fn();

vi.mock("@/lib/anuncio-service", () => ({
  buscarAnuncios: () => buscarAnuncios(),
}));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

import BuscarPage from "@/pages/Buscar";

const renderizar = () =>
  render(
    <MemoryRouter>
      <BuscarPage />
    </MemoryRouter>,
  );

describe("Oportunidades: erro na busca", () => {
  beforeEach(() => {
    buscarAnuncios.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("mostra o aviso de erro e não a lista vazia", async () => {
    buscarAnuncios.mockRejectedValue(new Error("Failed to fetch"));
    renderizar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Não conseguimos carregar os anúncios");
    expect(screen.queryByText("Nenhum anúncio encontrado")).toBeNull();
  });

  it("\"Tentar de novo\" busca outra vez e mostra o vazio de verdade", async () => {
    buscarAnuncios.mockRejectedValueOnce(new Error("Failed to fetch")).mockResolvedValueOnce([]);
    renderizar();

    fireEvent.click(await screen.findByRole("button", { name: /tentar de novo/i }));

    expect(await screen.findByText("Nenhum anúncio encontrado")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(buscarAnuncios).toHaveBeenCalledTimes(2);
  });

  it("sem erro e sem anúncios, mostra o vazio", async () => {
    buscarAnuncios.mockResolvedValue([]);
    renderizar();

    expect(await screen.findByText("Nenhum anúncio encontrado")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
