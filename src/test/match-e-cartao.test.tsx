/*
 * match-e-cartao.test.tsx — leitura do Match e do cartão do anúncio:
 * ordem dos títulos, nome próprio de cada "Tenho interesse", mapa reserva e rodapé do cartão em tela estreita.
 */
import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AnuncioCompleto } from "@/lib/anuncio-service";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" }, session: null, loading: false, signOut: () => {} }) }));
vi.stubEnv("VITE_GOOGLE_MAPS_BROWSER_KEY", ""); // sem chave: mapa reserva
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

/*
 * Os 2 primeiros testes carregam a tela com import() dentro deles, e esse tempo conta no limite. Medido em 22/12/2026:
 * 0,4 s com o computador livre e até 8,2 s com 6 suítes ao mesmo tempo; desenhar e conferir, juntos, até 3 s.
 * Por isso 15 s só aqui: o limite geral continua em 5 s, para acusar um teste que fique lento de verdade.
 */
const CARREGAR_A_TELA = 15000;

const anuncio = (id: string, origem: string, destino: string) => ({
  id, tipo_anuncio: "C", origem_cidade: origem, origem_estado: "SP", destino_cidade: destino, destino_estado: "MG",
  refrigerado: false, valor_sugerido: 3500, data_inicio: "2026-12-23", data_fim: "2026-12-26", nome_usuario: "Empresa Teste", telefone: "",
}) as AnuncioCompleto;

it("numa lista, cada Tenho interesse tem o seu nome e começa pelo texto à vista", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T12:00:00") });
  const { default: AnuncioCard } = await import("@/components/AnuncioCard");
  render(<MemoryRouter>{[anuncio("a", "Campinas", "Juiz de Fora"), anuncio("b", "Santos", "Betim")].map((a) => <AnuncioCard key={a.id} anuncio={a} />)}</MemoryRouter>);
  expect(screen.getAllByText("Tenho interesse · WhatsApp").map((b) => b.getAttribute("aria-label"))).toEqual([
    "Tenho interesse · WhatsApp, de Campinas/SP para Juiz de Fora/MG",
    "Tenho interesse · WhatsApp, de Santos/SP para Betim/MG",
  ]);
  const valor = screen.getAllByText("Valor")[0].parentElement!;
  expect(valor.parentElement).toHaveClass("flex-wrap"); // a largura de verdade é medida no navegador
  expect(valor.previousElementSibling).toHaveClass("basis-48", "flex-1", "min-w-0");
  const data = screen.getAllByText("23/12/2026 – 26/12/2026")[0];
  expect(data).toHaveClass("min-w-0"); // com a letra aumentada a data quebra; em 1 linha com a letra normal, medido em e2e/cartao-letra-grande
  expect(data.parentElement).toHaveClass("flex-wrap"); // o prazo desce inteiro para a linha de baixo
  expect(data.nextElementSibling!.textContent).toMatch(/^Vence/); // sem " · " solto no começo da linha
  vi.useRealTimers();
}, CARREGAR_A_TELA);

it("Match: do título da página aos formulários, sem pular nível", async () => {
  const { default: Matching } = await import("@/pages/Matching");
  render(<MemoryRouter><Matching /></MemoryRouter>);
  const principal = screen.getByRole("heading", { level: 1, name: "Match de frete" }).closest("main") ?? document.body;
  const niveis = [...principal.querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
  expect(niveis.length).toBeGreaterThan(1);
  niveis.forEach((n, i) => expect(n).toBeLessThanOrEqual((niveis[i - 1] ?? 0) + 1));
  expect(screen.getByRole("heading", { level: 2, name: "Meu caminhão e minha rota" })).toBeInTheDocument();
}, CARREGAR_A_TELA);

it("mapa reserva: diz quantos resultados há, sem dizer de que lado a lista está", async () => {
  const { default: RouteMap } = await import("@/components/RouteMap");
  render(<RouteMap origemCidade="Campinas" origemEstado="SP" destinoCidade="Betim" destinoEstado="MG" pontos={[{}, {}] as never} />);
  expect(screen.getByText("2 resultado(s) na lista")).toBeInTheDocument();
});
