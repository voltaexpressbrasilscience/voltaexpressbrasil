/*
 * foco-do-detalhe.test.tsx — C8: ao fechar o detalhe do anúncio, o foco volta ao cartão que o abriu,
 * e quem usa teclado não perde o lugar na lista.
 */
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/geo-service", () => ({ buscarRotaAnuncio: async () => null }));
vi.mock("@/lib/rota-service", () => ({ calcularRota: async () => null }));
vi.mock("@/lib/config-service", async (original) => ({
  ...(await original<typeof import("@/lib/config-service")>()),
  useValorReferenciaKm: () => 6.5,
}));
vi.mock("@/components/RouteMap", () => ({ default: () => null }));

import AnuncioCard from "@/components/AnuncioCard";
import type { AnuncioCompleto } from "@/lib/anuncio-service";

const anuncio = (id: string, destino: string) =>
  ({
    id, tipo_anuncio: "C", origem_cidade: "São Paulo", origem_estado: "SP", destino_cidade: destino, destino_estado: "MG",
    tipo_veiculo: null, tipo_carroceria: null, refrigerado: false, descricao_mercadoria: "Café", valor_sugerido: null, distancia_km: 480,
    data_inicio: "2026-12-22", data_fim: "2026-12-24", nome_usuario: "Empresa Teste", telefone: "", created_at: "2026-12-01T10:00:00Z",
  }) as AnuncioCompleto;

it("fechar o detalhe com Esc devolve o foco ao cartão que o abriu, não ao primeiro", async () => {
  render(
    <MemoryRouter>
      <AnuncioCard anuncio={anuncio("c1", "Juiz de Fora")} />
      <AnuncioCard anuncio={anuncio("c2", "Barbacena")} />
    </MemoryRouter>,
  );
  const segundo = screen.getByRole("button", { name: /Barbacena/ });
  segundo.focus();
  fireEvent.click(segundo);
  const dialogo = await screen.findByRole("dialog");
  await waitFor(() => expect(dialogo.contains(document.activeElement)).toBe(true));
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(segundo).toHaveFocus());
});
