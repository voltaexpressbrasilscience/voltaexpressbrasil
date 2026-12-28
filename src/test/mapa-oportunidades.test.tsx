/*
 * mapa-oportunidades.test.tsx — o mapa das oportunidades (Match v3, M6), com o Google simulado.
 * Sem chave: aviso e nada carregado. Carregando: espera. Carregado: um ponto por anúncio com coordenadas,
 * azul para caminhão e laranja para carga, o mapa enquadra os pontos, os sem coordenadas são contados
 * e o clique abre o detalhe.
 */
import { useEffect, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import type { AnuncioCompleto } from "@/lib/anuncio-service";

const g = vi.hoisted(() => ({
  carregado: true,
  erro: undefined as Error | undefined,
  carregou: vi.fn(),
  enquadrou: vi.fn(),
  verLista: vi.fn(),
}));

vi.mock("@react-google-maps/api", () => ({
  useJsApiLoader: () => {
    g.carregou();
    return { isLoaded: g.carregado, loadError: g.erro };
  },
  GoogleMap: ({ children, onLoad }: { children: ReactNode; onLoad?: (m: unknown) => void }) => {
    useEffect(() => {
      onLoad?.({ fitBounds: g.enquadrou });
    }, [onLoad]);
    return <div data-testid="mapa">{children}</div>;
  },
  MarkerClusterer: ({ children }: { children: (c: unknown) => ReactNode }) => <>{children({})}</>,
  Marker: ({ title, icon, onClick }: { title: string; icon: { fillColor: string }; onClick: () => void }) => (
    <button type="button" data-cor={icon.fillColor} onClick={onClick}>{title}</button>
  ),
}));

vi.mock("@/components/AnuncioDetailDialog", () => ({
  default: ({ anuncio, open }: { anuncio: AnuncioCompleto | null; open: boolean }) =>
    open ? <p role="dialog">detalhe de {anuncio?.id}</p> : null,
}));

const anuncio = (id: string, tipo: "V" | "C", lat: number | null, lng: number | null): AnuncioCompleto => ({
  id,
  tipo_anuncio: tipo,
  origem_cidade: tipo === "V" ? "Juiz de Fora" : "Campinas",
  origem_estado: tipo === "V" ? "MG " : "SP",
  destino_cidade: "Curitiba",
  destino_estado: "PR",
  tipo_veiculo: null,
  tipo_carroceria: null,
  refrigerado: false,
  descricao_mercadoria: null,
  valor_sugerido: null,
  data_inicio: "2026-10-06",
  data_fim: "2026-10-10",
  nome_usuario: "Anunciante",
  telefone: "",
  created_at: "2026-09-28T12:00:00Z",
  origem_lat: lat,
  origem_lng: lng,
});

const LISTA = [anuncio("v1", "V", -21.76, -43.35), anuncio("c1", "C", -22.9, -47.06), anuncio("c2", "C", null, null)];

const carregarComChave = async (chave: string) => {
  vi.stubEnv("VITE_GOOGLE_MAPS_BROWSER_KEY", chave);
  vi.resetModules();
  return (await import("@/components/MapaOportunidades")).default;
};

describe("mapa das oportunidades", () => {
  beforeEach(() => {
    g.carregado = true;
    g.erro = undefined;
    g.carregou.mockClear();
    g.enquadrou.mockClear();
    vi.stubGlobal("google", {
      maps: {
        SymbolPath: { CIRCLE: 0 },
        LatLngBounds: class {
          constructor(public sw: unknown, public ne: unknown) {}
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sem chave, mostra o aviso e não carrega o Google", async () => {
    const Mapa = await carregarComChave("");
    render(<Mapa anuncios={LISTA} onVerLista={g.verLista} />);
    expect(screen.getByRole("status")).toHaveTextContent("O mapa não está disponível agora");
    expect(document.body.textContent).not.toMatch(/VITE_|chave/);
    fireEvent.click(screen.getByRole("button", { name: "Ver a lista" }));
    expect(g.verLista).toHaveBeenCalledTimes(1);
    expect(g.carregou).not.toHaveBeenCalled();
    expect(screen.queryByTestId("mapa")).not.toBeInTheDocument();
  });

  it("enquanto o Google carrega, o mapa espera", async () => {
    g.carregado = false;
    const Mapa = await carregarComChave("chave-de-teste");
    render(<Mapa anuncios={LISTA} onVerLista={g.verLista} />);
    expect(g.carregou).toHaveBeenCalled();
    expect(screen.queryByTestId("mapa")).not.toBeInTheDocument();
  });

  it.each(["o script não veio", "o Google recusou a chave", "o Google demorou"])("%s: manda para a lista em vez de girar sem fim", async (caso) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      g.carregado = caso === "o Google recusou a chave";
      const Mapa = await carregarComChave("chave-de-teste");
      if (caso === "o script não veio") g.erro = new Error("sem rede");
      render(<Mapa anuncios={LISTA} onVerLista={g.verLista} />);
      if (caso === "o Google recusou a chave") {
        expect(screen.getByTestId("mapa")).toBeInTheDocument();
        act(() => (window as unknown as { gm_authFailure: () => void }).gm_authFailure());
      }
      if (caso === "o Google demorou") {
        act(() => { vi.advanceTimersByTime(9_900); });
        expect(screen.queryByRole("status")).toBeNull();
        act(() => { vi.advanceTimersByTime(200); });
      }
      expect(screen.getByRole("status")).toHaveTextContent(/não está disponível agora.*estão na lista/);
      expect(screen.queryByTestId("mapa")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("um ponto por anúncio com coordenadas, com a cor do tipo, e conta os sem coordenadas", async () => {
    const Mapa = await carregarComChave("chave-de-teste");
    render(<Mapa anuncios={LISTA} onVerLista={g.verLista} />);
    const pontos = screen.getAllByRole("button");
    expect(pontos.map((b) => b.textContent)).toEqual([
      "Caminhão: Juiz de Fora/MG para Curitiba/PR",
      "Carga: Campinas/SP para Curitiba/PR",
    ]);
    expect(pontos[0].dataset.cor).not.toBe(pontos[1].dataset.cor);
    expect(screen.getByText("1 anúncio(s) sem coordenadas aparecem só na lista.")).toBeInTheDocument();
    expect(g.enquadrou).toHaveBeenCalledTimes(1);
    const [limites] = g.enquadrou.mock.calls[0] as [{ sw: { lat: number; lng: number }; ne: { lat: number; lng: number } }];
    expect(limites.sw).toEqual({ lat: -22.9, lng: -47.06 });
    expect(limites.ne).toEqual({ lat: -21.76, lng: -43.35 });
  });

  it("todos com coordenadas: sem aviso de anúncio fora do mapa", async () => {
    const Mapa = await carregarComChave("chave-de-teste");
    render(<Mapa anuncios={LISTA.slice(0, 2)} onVerLista={g.verLista} />);
    expect(screen.queryByText(/sem coordenadas/)).not.toBeInTheDocument();
  });

  it("clicar no ponto abre o detalhe daquele anúncio", async () => {
    const Mapa = await carregarComChave("chave-de-teste");
    render(<Mapa anuncios={LISTA} onVerLista={g.verLista} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Carga:/ }));
    expect(screen.getByRole("dialog")).toHaveTextContent("detalhe de c1");
  });
});

/* Fim de mapa-oportunidades.test.tsx */
