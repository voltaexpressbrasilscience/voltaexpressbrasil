/*
 * criar-anuncio-envio.test.tsx — Publicar anúncio com o banco simulado: as duas barreiras
 * antes do envio (datas e peso/volume da carga), o que vai para o serviço, o convite para
 * "Anunciar a volta", a ida ao Painel e o erro do banco.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { estado, sessao, banco } = vi.hoisted(() => {
  // O Switch do Radix mede o tamanho com ResizeObserver; o jsdom não tem.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const estado = {
    perfil: "C" as string,
    veiculo: [] as unknown[][],
    carga: [] as unknown[][],
    falhar: false,
    erros: [] as string[],
    sucessos: [] as { titulo: string; opcoes: { action?: { label: string } } }[],
  };
  const consulta: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "in"]) consulta[m] = () => consulta;
  consulta.maybeSingle = async () => ({ data: { tipo_usuario: estado.perfil }, error: null });
  consulta.single = async () => ({ data: null, error: null });
  consulta.then = (ok: (v: unknown) => unknown) => ok({ data: null, error: null });
  return {
    estado,
    sessao: { user: { id: "u1" }, signOut: () => {} },
    banco: { from: () => consulta },
  };
});

vi.mock("@/lib/anuncio-service", async (original) => ({
  ...(await original<typeof import("@/lib/anuncio-service")>()),
  criarAnuncioVeiculo: async (...args: unknown[]) => {
    estado.veiculo.push(args);
    if (estado.falhar) throw new Error("Failed to fetch");
    return "v-novo";
  },
  criarAnuncioCarga: async (...args: unknown[]) => {
    estado.carga.push(args);
  },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: banco }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/CidadeAutocomplete", () => ({ default: () => null }));
vi.mock("sonner", () => ({
  toast: {
    info: () => {},
    error: (t: string) => estado.erros.push(t),
    success: (titulo: string, opcoes: { action?: { label: string } }) => estado.sucessos.push({ titulo, opcoes }),
  },
}));

import CriarAnuncio from "@/pages/CriarAnuncio";

const abrir = () =>
  render(
    <MemoryRouter initialEntries={["/criar-anuncio"]}>
      <Routes>
        <Route path="/criar-anuncio" element={<CriarAnuncio />} />
        <Route path="/painel" element={<p>painel</p>} />
      </Routes>
    </MemoryRouter>,
  );

const campo = (rotulo: string, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const datas = (inicio: string, fim: string) => {
  campo("Data início", inicio);
  campo("Data fim", fim);
};
const publicar = () => fireEvent.submit(screen.getByLabelText("Data início").closest("form")!);

describe("Publicar anúncio com o banco simulado", () => {
  beforeEach(() => {
    estado.perfil = "C";
    estado.veiculo = [];
    estado.carga = [];
    estado.falhar = false;
    estado.erros = [];
    estado.sucessos = [];
  });

  it("data fim antes da data início não chega ao banco", () => {
    abrir();
    datas("2027-01-10", "2027-01-05");
    publicar();
    expect(estado.erros).toEqual(["A data fim deve ser igual ou posterior à data início."]);
    expect(estado.veiculo).toHaveLength(0);
  });

  it("carga sem peso ou volume não chega ao banco", async () => {
    estado.perfil = "E";
    abrir();
    await screen.findByLabelText("Peso (kg)");
    datas("2027-01-10", "2027-01-12");
    campo("Peso (kg)", "18000");
    publicar();
    expect(estado.erros).toEqual(["Informe o peso e o volume da carga."]);
    expect(estado.carga).toHaveLength(0);
  });

  it("veículo: envia os números convertidos, convida para a volta e leva ao Painel", async () => {
    abrir();
    campo("Placa", "ABC1D23");
    campo("Capacidade (kg)", "28000");
    datas("2027-01-10", "2027-01-12");
    publicar();

    expect(await screen.findByText("painel", {}, { timeout: 3000 })).toBeInTheDocument();
    const [[usuario, dados]] = estado.veiculo as [string, Record<string, unknown>][];
    expect(usuario).toBe("u1");
    expect(dados).toMatchObject({ placa: "ABC1D23", capacidadePeso: 28000, capacidadeVolume: undefined, dataInicio: "2027-01-10", rota: null });
    expect(estado.sucessos[0].titulo).toBe("Anúncio publicado!");
    expect(estado.sucessos[0].opcoes.action?.label).toBe("Anunciar a volta");
  });

  it("carga completa vai para o serviço de carga, sem convite de volta", async () => {
    estado.perfil = "E";
    abrir();
    await screen.findByLabelText("Peso (kg)");
    campo("Descrição da mercadoria", "Paletes de teste");
    campo("Peso (kg)", "18000");
    campo("Volume (m³)", "70");
    datas("2027-01-10", "2027-01-12");
    publicar();

    await waitFor(() => expect(estado.sucessos).toHaveLength(1));
    expect(estado.carga[0][1]).toMatchObject({ descricao: "Paletes de teste", peso: 18000, volume: 70 });
    expect(estado.sucessos[0].opcoes.action).toBeUndefined();
    expect(estado.veiculo).toHaveLength(0);
  });

  it("erro do banco avisa, libera o botão e fica na tela", async () => {
    estado.falhar = true;
    abrir();
    datas("2027-01-10", "2027-01-12");
    publicar();

    await waitFor(() => expect(estado.erros).toEqual(["Não foi possível publicar o anúncio"]));
    expect(screen.getByRole("button", { name: /publicar/i })).toBeEnabled();
    expect(screen.queryByText("painel")).toBeNull();
  });
});
