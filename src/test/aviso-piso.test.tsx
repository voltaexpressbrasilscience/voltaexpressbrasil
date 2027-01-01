/*
 * aviso-piso.test.tsx — valor abaixo do piso da ANTT: a peça e a tela de anúncio com a rota simulada.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const { estado, sessao, banco } = vi.hoisted(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const consulta: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "in"]) consulta[m] = () => consulta;
  consulta.maybeSingle = async () => ({ data: null, error: null });
  consulta.then = (ok: (v: unknown) => unknown) => ok({ data: null, error: null });
  return {
    estado: { rota: true, tipo: "Truck", valorKm: 6.5, enviados: [] as Record<string, unknown>[] },
    sessao: { user: { id: "u1" }, signOut: () => {} },
    banco: { from: () => consulta },
  };
});

vi.mock("@/lib/anuncio-service", async (original) => ({
  ...(await original<typeof import("@/lib/anuncio-service")>()),
  carregarBaseVolta: async () => ({
    placa: "ABC1D23", tipoVeiculo: estado.tipo, capacidadePeso: 14000, capacidadeVolume: 45, tipoCarroceria: "Baú", refrigerado: false,
    origemCidade: "São Paulo", origemEstado: "SP", destinoCidade: "Juiz de Fora", destinoEstado: "MG",
    dataInicio: "2027-01-10", dataFim: "2027-01-12",
  }),
  criarAnuncioVeiculo: async (_: string, dados: Record<string, unknown>) => {
    estado.enviados.push(dados);
    return "v-novo";
  },
}));
vi.mock("@/lib/config-service", async (original) => ({
  ...(await original<typeof import("@/lib/config-service")>()),
  useValorReferenciaKm: () => estado.valorKm,
}));
vi.mock("@/lib/rota-service", () => ({
  calcularRota: async () =>
    estado.rota
      ? { distanciaKm: 480, duracaoTexto: "7 h", polyline: "", origem: { lat: -23.5, lng: -46.6 }, destino: { lat: -21.7, lng: -43.3 }, valorSugerido: 0 }
      : null,
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => sessao }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: banco }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/CidadeAutocomplete", () => ({ default: () => null }));

import AvisoPiso, { PAUSA_MS } from "@/components/AvisoPiso";
import CriarAnuncio from "@/pages/CriarAnuncio";

const TEXTO = /abaixo do piso mínimo da ANTT/;

describe("AvisoPiso", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const passar = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const peca = (valor: string, eixos = 5) => <AvisoPiso id="a" valor={valor} pisos={[{ eixos, valor: 1000 }]} />;

  it.each([
    ["abaixo do piso", "999.99", 1000, true],
    ["igual ao piso", "1000", 1000, false],
    ["acima do piso", "1200", 1000, false],
    ["campo vazio (a combinar)", "", 1000, false],
    ["zero", "0", 1000, false],
    ["negativo", "-5", 1000, false],
    ["sem piso calculado", "10", null, false],
  ])("%s", (_nome, valor, piso, avisa) => {
    render(<AvisoPiso id="a" valor={valor} pisos={piso == null ? [] : [{ eixos: 5, valor: piso }]} />);
    passar(PAUSA_MS);
    expect(Boolean(screen.queryByText(TEXTO))).toBe(avisa);
  });

  it("diz com quantos eixos fez a conta", () => {
    render(peca("10", 2));
    passar(PAUSA_MS);
    expect(screen.getByRole("status")).toHaveTextContent("caminhão de 2 eixos; com mais eixos, o piso é maior.");
  });

  it("acima de 2 eixos, o piso pode subir ou descer", () => {
    render(peca("10", 6)); // carreta estendida: 6 ou 5
    passar(PAUSA_MS);
    expect(screen.getByRole("status")).toHaveTextContent("caminhão de 6 eixos; com outro número de eixos, o piso muda.");
  });

  it.each([
    ["999", /para esta viagem: R\$\s1\.000,00 com 5 eixos e R\$\s1\.200,00 com 6\./],
    ["1000", /^Com 6 eixos, este valor está abaixo .*Com 5 eixos, o piso é R\$\s1\.000,00\./],
    ["1199.99", /^Com 6 eixos/],
    ["1200", null],
  ])("carreta de 5 ou 6 eixos, valor %s", (valor, texto) => {
    render(<AvisoPiso id="a" valor={valor} pisos={[{ eixos: 5, valor: 1000 }, { eixos: 6, valor: 1200 }]} />);
    passar(PAUSA_MS);
    const regiao = screen.getByRole("status");
    if (texto) expect(regiao).toHaveTextContent(texto);
    else expect(regiao).toBeEmptyDOMElement();
  });

  it("não avisa no meio da digitação de um valor certo", () => {
    const { rerender } = render(peca("3"));
    for (const v of ["35", "350", "3500"]) {
      passar(PAUSA_MS - 1);
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      rerender(peca(v));
    }
    passar(PAUSA_MS * 2);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("ao corrigir, some na hora e o leitor de tela fica sabendo; ao apagar, silencia", () => {
    const { rerender } = render(peca("900"));
    passar(PAUSA_MS);
    expect(screen.getByText(TEXTO)).toBeInTheDocument();
    rerender(peca("1200"));
    expect(screen.queryByText(TEXTO)).toBeNull();
    expect(screen.getByText("O valor não está mais abaixo desse piso.")).toHaveClass("sr-only");
    rerender(peca("3")); // volta a digitar: espera a pausa de novo
    expect(screen.queryByText(TEXTO)).toBeNull();
    passar(PAUSA_MS);
    expect(screen.getByText(TEXTO)).toBeInTheDocument();
    rerender(peca(""));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});

// Relógio falso: a tela espera a rota e a pausa da digitação sem gastar tempo de verdade.
describe("Publicar anúncio abaixo do piso", () => {
  beforeEach(() => {
    estado.rota = true;
    estado.tipo = "Truck";
    estado.valorKm = 6.5;
    estado.enviados = [];
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });
  afterEach(() => void vi.useRealTimers());
  const passar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const abrir = async () => {
    render(<MemoryRouter initialEntries={["/criar-anuncio?volta=ida-1"]}><CriarAnuncio /></MemoryRouter>);
    await passar(0); // a viagem de ida preenche o formulário
    await passar(1000); // e a rota é calculada
  };

  it("avisa ao digitar, some ao corrigir e não impede a publicação", async () => {
    await abrir();
    const valor = screen.getByLabelText("Valor (R$)");
    fireEvent.change(valor, { target: { value: "100" } });
    await passar(PAUSA_MS);
    expect(screen.getByText(TEXTO)).toBeInTheDocument();
    expect(valor).toHaveAccessibleDescription(TEXTO);
    expect(screen.getByText(TEXTO)).toHaveTextContent("caminhão de 3 eixos"); // Truck

    fireEvent.click(screen.getByRole("button", { name: /^Usar/ }));
    expect(screen.queryByText(TEXTO)).toBeNull();

    fireEvent.change(valor, { target: { value: "100" } });
    fireEvent.submit(valor.closest("form")!);
    await passar(0);
    expect(estado.enviados[0]).toMatchObject({ valorSugerido: 100 });
  });

  // 480 km, carga geral: 5 eixos R$ 3.935,19; 6 eixos R$ 4.288,59.
  it.each(["Carreta", "Carreta estendida"])("%s: entre os pisos de 5 e de 6 eixos, avisa dos dois; ao escolher os eixos, usa só o dele", async (tipo) => {
    estado.tipo = tipo;
    await abrir();
    const usar5 = screen.getByRole("button", { name: /^5 eixos · R\$\s3\.940,00$/ });
    const valor = screen.getByLabelText("Valor (R$)");
    fireEvent.change(valor, { target: { value: "4000" } });
    await passar(PAUSA_MS);
    expect(screen.getByText(TEXTO)).toHaveTextContent(/^Com 6 eixos, este valor.*4\.288,59.*3\.935,19/);

    fireEvent.click(usar5); // a sugestão da tela não pode ser contrariada pelo aviso da tela
    expect(valor).toHaveValue(3940);
    expect(usar5).toHaveAttribute("aria-pressed", "true");
    await passar(PAUSA_MS + 200);
    expect(screen.queryByText(TEXTO)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^6 eixos · R\$\s4\.290,00$/ }));
    expect(valor).toHaveValue(4290);
    expect(usar5).toHaveAttribute("aria-pressed", "false");
    fireEvent.change(valor, { target: { value: "4000" } });
    await passar(PAUSA_MS);
    expect(screen.getByText(TEXTO)).toHaveTextContent("caminhão de 6 eixos");
  });

  it("carreta com a referência acima dos dois pisos: um valor só, sem perguntar os eixos", async () => {
    estado.tipo = "Carreta";
    estado.valorKm = 10;
    await abrir();
    expect(screen.getByRole("button", { name: /^Usar R\$\s4\.800,00$/ })).toBeInTheDocument();
    expect(screen.queryByText(/Quantos eixos/)).toBeNull();
  });

  it("sem rota calculada, não opina", async () => {
    estado.rota = false;
    await abrir();
    expect(screen.getByLabelText("Data início")).toHaveValue("2027-01-10");
    fireEvent.change(screen.getByLabelText("Valor (R$)"), { target: { value: "100" } });
    await passar(PAUSA_MS + 200);
    expect(screen.queryByText(TEXTO)).toBeNull();
  });
});
