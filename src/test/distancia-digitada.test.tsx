/*
 * distancia-digitada.test.tsx — sem a distância automática, a tela diz isso e aceita os km digitados.
 * Eles servem para a referência e o aviso do piso, e não vão para o banco.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const { estado, sessao, banco, ROTA } = vi.hoisted(() => {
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
  const p = { lat: 0, lng: 0 };
  return {
    estado: { rota: null as unknown, enviados: [] as Record<string, unknown>[] },
    sessao: { user: { id: "u1" }, signOut: () => {} },
    banco: { from: () => consulta },
    ROTA: { distanciaKm: 480, duracaoTexto: "7 h", polyline: "x", origem: p, destino: p, valorSugerido: 0 },
  };
});

vi.mock("@/lib/rota-service", () => ({ calcularRota: async () => estado.rota }));
vi.mock("@/lib/anuncio-service", async (original) => ({
  ...(await original<typeof import("@/lib/anuncio-service")>()),
  carregarBaseVolta: async () => ({
    placa: "ABC1D23", tipoVeiculo: "Truck", capacidadePeso: 14000, capacidadeVolume: 45, tipoCarroceria: "Baú", refrigerado: false,
    origemCidade: "São Paulo", origemEstado: "SP", destinoCidade: "Juiz de Fora", destinoEstado: "MG", dataInicio: "2027-01-10", dataFim: "2027-01-12",
  }),
  criarAnuncioVeiculo: async (_u: string, dados: Record<string, unknown>) => {
    estado.enviados.push(dados);
    return "novo";
  },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: banco }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/CidadeAutocomplete", () => ({
  default: ({ id, value, onTextoChange }: { id: string; value: string; onTextoChange: (v: string) => void }) => (
    <input id={id} value={value} onChange={(e) => onTextoChange(e.target.value)} />
  ),
}));
vi.mock("sonner", () => ({ toast: { success: () => {}, info: () => {}, error: () => {} } }));

import CriarAnuncio from "@/pages/CriarAnuncio";

const KM = "Distância da viagem em km (opcional)";
// A tela espera 1 s antes de procurar a rota, e a máquina do CI pode estar cheia: folga para o teste não cair por tempo.
const ESPERA = { timeout: 10_000 };
const abrir = () =>
  render(
    <MemoryRouter initialEntries={["/criar-anuncio?volta=a1"]}>
      <CriarAnuncio />
    </MemoryRouter>,
  );
const digitar = (rotulo: string, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });

describe("distância digitada", { timeout: 30_000 }, () => {
  beforeEach(() => {
    estado.rota = null;
    estado.enviados = [];
  });

  it("sem rota: avisa, aceita os km, calcula o piso e não grava o número", async () => {
    abrir();
    await screen.findByLabelText(KM, {}, ESPERA);
    expect(screen.getByText(/^Não achamos a distância/)).toBeInTheDocument();
    digitar("Valor (R$)", "100");
    expect(screen.queryByRole("button", { name: /^Usar/ })).toBeNull();
    expect(screen.getByText(/o piso mínimo da ANTT não foi conferido/)).toBeInTheDocument();

    digitar(KM, "480");
    expect(screen.getByText("Conta feita com 480 km, distância informada por quem anuncia.")).toBeInTheDocument();
    expect(screen.queryByText(/não foi conferido/)).toBeNull();
    expect(screen.getByRole("button", { name: /^Usar/ })).toBeInTheDocument();
    // O mesmo piso da rota automática de 480 km, com 3 eixos.
    expect(await screen.findByText(/abaixo do piso mínimo da ANTT.*3\.046,36/, {}, ESPERA)).toBeInTheDocument();

    fireEvent.submit(screen.getByLabelText("Data início").closest("form")!);
    await waitFor(() => expect(estado.enviados).toHaveLength(1), ESPERA);
    expect(estado.enviados[0].rota).toBeNull();
    expect(JSON.stringify(estado.enviados[0])).not.toContain("480");
  });

  it("número fora do possível não vira conta; trocar a cidade apaga o que foi digitado", async () => {
    abrir();
    await screen.findByLabelText(KM, {}, ESPERA);
    for (const errado of ["0", "-5", "99999"]) {
      digitar(KM, errado);
      expect(screen.queryByRole("button", { name: /^Usar/ })).toBeNull();
    }
    digitar(KM, "480");
    fireEvent.change(document.getElementById("destino-cidade")!, { target: { value: "Santos" } });
    expect(screen.queryByLabelText(KM)).toBeNull();
    expect(await screen.findByLabelText(KM, {}, ESPERA)).toHaveValue(null);
  });

  it("com a rota calculada, o campo não aparece", async () => {
    estado.rota = ROTA;
    abrir();
    expect(await screen.findByText(/^Rota calculada: 480 km/, {}, ESPERA)).toBeInTheDocument();
    expect(screen.queryByText(/informada por quem anuncia|não foi conferido/)).toBeNull();
    expect(screen.queryByLabelText(KM)).toBeNull();
  });
});
