/*
 * mapa-rota.test.tsx — o mapa do trajeto (RouteMap), com o Google simulado.
 * Sem chave: cartão com o trajeto e o link do Google Maps. Com a rota gravada (v3, M1): desenha sem pedir
 * outra rota paga. Anúncio antigo: pede a rota e mostra "Calculando" até a resposta. Resultados (M2): coleta
 * e entrega com a cor da nota e a faixa de busca. "Perto de mim" (M5): círculo do raio, sem pedir rota.
 */
import { useEffect, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";

const g = vi.hoisted(() => ({
  carregou: vi.fn(),
  rota: vi.fn(),
  responder: null as null | ((r: unknown, s: string) => void),
}));

vi.mock("@react-google-maps/api", () => ({
  useJsApiLoader: () => {
    g.carregou();
    return { isLoaded: true };
  },
  GoogleMap: ({ children, onLoad }: { children: ReactNode; onLoad?: (m: unknown) => void }) => {
    useEffect(() => {
      onLoad?.({ fitBounds: () => {}, getZoom: () => 5 });
    }, [onLoad]);
    return <div data-testid="mapa">{children}</div>;
  },
  Marker: ({ title, icon, label }: { title: string; icon?: { fillColor: string; strokeColor: string }; label?: { text: string } }) => (
    <span data-testid="marcador" data-cor={icon?.strokeColor} data-cheio={icon ? String(icon.fillColor === icon.strokeColor) : undefined}>
      {title}
      {label ? ` [${label.text}]` : ""}
    </span>
  ),
  Polyline: ({ options }: { options: { strokeOpacity: number } }) => <i data-testid="linha" data-opacidade={options.strokeOpacity} />,
  Circle: ({ radius }: { radius: number }) => <i data-testid="circulo" data-raio={radius} />,
  DirectionsRenderer: () => <i data-testid="rota-calculada" />,
}));

vi.mock("@/lib/geo", async (original) => ({
  ...(await original<typeof import("@/lib/geo")>()),
  decodificarPolyline: (codigo: string) =>
    codigo === "rota-gravada"
      ? [{ lat: -21.76, lng: -43.35 }, { lat: -22.5, lng: -45 }, { lat: -23.55, lng: -46.63 }]
      : [],
}));

const TRAJETO = { origemCidade: "Juiz de Fora", origemEstado: "MG ", destinoCidade: "São Paulo", destinoEstado: "SP" };

const carregarComChave = async (chave: string) => {
  vi.stubEnv("VITE_GOOGLE_MAPS_BROWSER_KEY", chave);
  vi.resetModules();
  return (await import("@/components/RouteMap")).default;
};

const titulos = () => screen.queryAllByTestId("marcador").map((m) => m.textContent);

describe("mapa do trajeto", () => {
  beforeEach(() => {
    g.carregou.mockClear();
    g.rota.mockReset();
    g.rota.mockImplementation((_pedido: unknown, cb: (r: unknown, s: string) => void) => {
      g.responder = cb;
    });
    vi.stubGlobal("google", {
      maps: {
        SymbolPath: { CIRCLE: 0 },
        LatLngBounds: class {},
        TravelMode: { DRIVING: "DRIVING" },
        DirectionsStatus: { OK: "OK" },
        DirectionsService: class {
          route = g.rota;
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sem chave: cartão com o trajeto, os km e o link do Google Maps, sem carregar o Google", async () => {
    const RouteMap = await carregarComChave("");
    render(<RouteMap {...TRAJETO} distanceKm={510} />);
    expect(screen.getByText(/^Juiz de Fora\/MG/)).toHaveTextContent("Juiz de Fora/MG →para São Paulo/SP");
    expect(screen.getByText("→")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText(`${(510).toLocaleString("pt-BR")} km de trajeto`)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Ver trajeto no Google Maps/ });
    const url = new URL(link.getAttribute("href")!);
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
    expect(url.searchParams.get("origin")).toBe("Juiz de Fora, MG, Brasil");
    expect(url.searchParams.get("destination")).toBe("São Paulo, SP, Brasil");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(g.carregou).not.toHaveBeenCalled();
  });

  it("com a rota gravada: desenha A e B e não pede outra rota ao Google", async () => {
    const RouteMap = await carregarComChave("chave-de-teste");
    render(<RouteMap {...TRAJETO} polyline="rota-gravada" />);
    expect(titulos()).toEqual(["Origem: Juiz de Fora [A]", "Destino: São Paulo [B]"]);
    expect(screen.getAllByTestId("linha")).toHaveLength(1);
    expect(g.rota).not.toHaveBeenCalled();
    expect(screen.queryByText("Calculando melhor trajeto...")).not.toBeInTheDocument();
  });

  it("anúncio antigo: pede a rota, mostra Calculando e desenha quando chega", async () => {
    const RouteMap = await carregarComChave("chave-de-teste");
    render(<RouteMap {...TRAJETO} polyline={null} />);
    expect(g.rota).toHaveBeenCalledTimes(1);
    expect(g.rota.mock.calls[0][0]).toMatchObject({
      origin: "Juiz de Fora, MG, Brasil",
      destination: "São Paulo, SP, Brasil",
      travelMode: "DRIVING",
    });
    expect(screen.getByText("Calculando melhor trajeto...")).toBeInTheDocument();
    act(() => g.responder?.({ routes: [] }, "OK"));
    expect(screen.queryByText("Calculando melhor trajeto...")).not.toBeInTheDocument();
    expect(screen.getByTestId("rota-calculada")).toBeInTheDocument();
  });

  it("resultados do match: coleta cheia e entrega vazada na cor da nota, com a faixa de busca", async () => {
    const RouteMap = await carregarComChave("chave-de-teste");
    render(
      <RouteMap
        {...TRAJETO}
        polyline="rota-gravada"
        raioKm={30}
        pontos={[
          { id: "p1", coleta: { lat: -22, lng: -44 }, entrega: { lat: -23, lng: -46 }, score: 90, rotulo: "Carga A" },
          { id: "p2", coleta: { lat: -22.2, lng: -44.5 }, score: 40, rotulo: "Carga B" },
        ]}
      />,
    );
    const marcas = screen.getAllByTestId("marcador");
    const coletaA = marcas.find((m) => m.textContent === "Coleta: Carga A [90]")!;
    const entregaA = marcas.find((m) => m.textContent === "Entrega: Carga A")!;
    const coletaB = marcas.find((m) => m.textContent === "Coleta: Carga B [40]")!;
    expect(coletaA.dataset.cheio).toBe("true");
    expect(entregaA.dataset.cheio).toBe("false");
    expect(entregaA.dataset.cor).toBe(coletaA.dataset.cor);
    expect(coletaB.dataset.cor).not.toBe(coletaA.dataset.cor);
    expect(titulos().filter((t) => t?.startsWith("Entrega"))).toHaveLength(1);
    expect(screen.getByText("Faixa de busca: 30 km da rota")).toBeInTheDocument();
    expect(screen.getAllByTestId("linha").length).toBe(3);
  });

  it("perto de mim: círculo do raio e posição, sem pedir rota", async () => {
    const RouteMap = await carregarComChave("chave-de-teste");
    render(<RouteMap origemCidade="" origemEstado="" destinoCidade="" destinoEstado="" centro={{ lat: -21.76, lng: -43.35 }} raioKm={50} />);
    expect(screen.getByTestId("circulo")).toHaveAttribute("data-raio", "50000");
    expect(titulos()).toEqual(["Você está aqui"]);
    expect(g.rota).not.toHaveBeenCalled();
  });
});

/* Fim de mapa-rota.test.tsx */
