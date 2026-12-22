/* C6: uma tela que não baixa mostra um aviso com saída, recarrega sozinha no máximo 1 vez, e o mapa não derruba a tela. */
import { lazy, Suspense, useState, type ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor as esperar } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { LimiteDaTela, LimiteDoMapa } from "@/components/LimiteDeErro";
import { arquivoNaoBaixou, pagina, reservarRecarga } from "@/lib/recarga";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, session: null, loading: false, signOut: vi.fn() }) }));

const NAO_BAIXOU = "Failed to fetch dynamically imported module: /assets/Painel-abc.js";
const quebra = (mensagem: string) => lazy(() => Promise.reject(new TypeError(mensagem)));
const abrir = (tela: ReactNode, caminho = "/painel") =>
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <Link to="/termos">Sair daqui</Link>
      <LimiteDaTela>
        <Suspense fallback={<p>Carregando a tela</p>}>
          <Routes>
            <Route path="/termos" element={<h1>Termos</h1>} />
            <Route path="*" element={tela} />
          </Routes>
        </Suspense>
      </LimiteDaTela>
    </MemoryRouter>,
  );
const TITULO = "Não foi possível abrir esta tela";
// Em máquina ocupada, 1 s de espera é pouco.
const waitFor = <T,>(conferir: () => T) => esperar(conferir, { timeout: 3000 });
const avisou = async () => {
  const aviso = await screen.findByRole("heading", { name: TITULO }, { timeout: 3000 });
  // O título e o foco mudam num efeito, logo depois de o aviso aparecer. O act roda o que o React já deixou pendente,
  // sem dar folga: se um deles atrasar de verdade, o teste acusa.
  await act(async () => {});
  expect(document.title).toBe(`${TITULO} | Volta Express`);
  expect(aviso).toHaveFocus();
  return aviso;
};
const rede = (responde: boolean) => vi.stubGlobal("fetch", vi.fn(() => (responde ? Promise.resolve({ ok: true }) : Promise.reject(new TypeError("Failed to fetch")))));

let recarregar: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  sessionStorage.clear();
  recarregar = vi.spyOn(pagina, "recarregar").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined); // o React registra o erro que o teste provoca
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("tela que não abre", () => {
  it("caminho normal: a tela aparece, sem aviso, sem pedido a mais e sem recarregar", async () => {
    rede(true);
    abrir(<h1>Painel</h1>);
    expect(screen.getByRole("heading", { name: "Painel" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: TITULO })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(recarregar).not.toHaveBeenCalled();
  });

  it("depois de uma publicação: recarrega sozinha 1 vez; se falhar de novo, avisa em vez de repetir", async () => {
    rede(true);
    const Tela = quebra(NAO_BAIXOU);
    const { unmount } = abrir(<Tela />);
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("heading", { name: TITULO })).toBeNull();
    unmount(); // a página recarregou
    const DeNovo = quebra(NAO_BAIXOU);
    abrir(<DeNovo />);
    expect(await avisou()).toBeInTheDocument();
    expect(recarregar).toHaveBeenCalledTimes(1);
  });

  // 15 s só neste: ele espera o cabeçalho carregar. Medido em 22/12/2026: 0,2 s livre e até 4,9 s com 6 suítes ao mesmo tempo.
  it("sem internet: não recarrega sozinha; avisa, com foco, cabeçalho e as 2 saídas", async () => {
    rede(false);
    const Tela = quebra(NAO_BAIXOU);
    abrir(<Tela />);
    const aviso = await avisou();
    expect(aviso).toHaveFocus();
    expect(aviso).toHaveAccessibleDescription("Pode ter sido uma falha de internet ou uma atualização do site.");
    expect(screen.queryByRole("alert")).toBeNull(); // com o foco, o leitor de tela falaria 2 vezes
    const explicacao = document.getElementById("tela-nao-abriu");
    expect(explicacao).toHaveAttribute("aria-live", "polite");
    expect(recarregar).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Ir para a página inicial" })).toHaveAttribute("href", "/");
    expect(await screen.findByRole("button", { name: /menu/i }, { timeout: 10000 })).toBeInTheDocument(); // o cabeçalho de verdade, que baixa à parte
    expect(aviso).toHaveFocus(); // o cabeçalho que chega não tira o foco do aviso
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(explicacao).toHaveTextContent("Ainda sem resposta. Confira a sua internet"));
    expect(recarregar).not.toHaveBeenCalled();
    rede(true);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
  }, 15000);

  it("um erro da própria tela avisa logo, sem recarregar sozinha", async () => {
    rede(true);
    const Tela = () => { throw new Error("x is not a function"); };
    abrir(<Tela />);
    expect(await avisou()).toHaveFocus();
    expect(fetch).not.toHaveBeenCalled();
    expect(recarregar).not.toHaveBeenCalled();
  });

  it("ir para outra tela tira o aviso, e o título da aba volta", async () => {
    document.title = "Volta Express";
    rede(false);
    const Tela = quebra(NAO_BAIXOU);
    abrir(<Tela />);
    await avisou();
    expect(document.title).toBe("Não foi possível abrir esta tela | Volta Express");
    act(() => fireEvent.click(screen.getByRole("link", { name: "Sair daqui" })));
    expect(screen.getByRole("heading", { name: "Termos" })).toBeInTheDocument();
    expect(document.title).toBe("Volta Express");
    expect(screen.queryByRole("heading", { name: TITULO })).toBeNull();
  });

  it("sair enquanto confere a rede não recarrega a tela nova", async () => {
    let responder: (r: unknown) => void = () => undefined;
    vi.stubGlobal("fetch", vi.fn(() => new Promise((ok) => { responder = ok; })));
    const Tela = quebra(NAO_BAIXOU);
    abrir(<Tela />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    act(() => fireEvent.click(screen.getByRole("link", { name: "Sair daqui" })));
    await act(async () => responder({ ok: true }));
    expect(recarregar).not.toHaveBeenCalled();
  });
});

describe("mapa que não abre", () => {
  it("avisa no lugar do mapa, e o que a pessoa preencheu continua", async () => {
    rede(true);
    const Mapa = quebra(NAO_BAIXOU);
    const Busca = () => {
      const [ver, setVer] = useState(false);
      return (<><input aria-label="Origem" /><button onClick={() => setVer(true)}>Ver mapa</button>{ver && <LimiteDoMapa><Suspense fallback={null}><Mapa /></Suspense></LimiteDoMapa>}</>);
    };
    abrir(<Busca />);
    fireEvent.change(screen.getByLabelText("Origem"), { target: { value: "Juiz de Fora" } });
    fireEvent.click(screen.getByRole("button", { name: "Ver mapa" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("O mapa não abriu.");
    expect(screen.getByLabelText("Origem")).toHaveValue("Juiz de Fora");
    expect(recarregar).not.toHaveBeenCalled();
  });

  it("todo carregamento sob demanda do app está dentro de um limite", () => {
    const ler = (f: string) => readFileSync(resolve(__dirname, "..", f), "utf8");
    for (const f of ["pages/Buscar.tsx", "pages/Matching.tsx", "components/AnuncioDetailDialog.tsx"]) {
      expect(ler(f).match(/<Suspense/g)).toHaveLength(1);
      expect(ler(f)).toMatch(/<LimiteDoMapa><Suspense[\s\S]*<\/Suspense><\/LimiteDoMapa>/);
    }
    expect(ler("App.tsx")).toMatch(/<LimiteDaTela>\s*<Suspense[\s\S]*<\/Suspense>\s*<\/LimiteDaTela>/);
  });
});

describe("recarga sozinha", () => {
  it("no máximo 1 a cada 10 minutos", () => {
    const t = 1_800_000_000_000;
    expect(reservarRecarga("/painel", t)).toBe(true);
    expect(reservarRecarga("/painel", t + 1000)).toBe(false);
    expect(reservarRecarga("/matching", t + 9 * 60_000)).toBe(false);
    expect(reservarRecarga("/painel", t + 11 * 60_000)).toBe(true);
  });

  it("nunca na senha nova, nem se o navegador não guarda a marca", () => {
    for (const c of ["/reset-password", "/reset-password/", "/Reset-Password"]) expect(reservarRecarga(c)).toBe(false);
    const esquece = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => undefined);
    expect(reservarRecarga("/painel")).toBe(false);
    esquece.mockRestore();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("bloqueado"); });
    expect(reservarRecarga("/painel")).toBe(false);
  });

  it("reconhece a mensagem de cada navegador, e não um erro comum", () => {
    for (const m of [NAO_BAIXOU, "error loading dynamically imported module: x", "Importing a module script failed.", "Unable to preload CSS for /assets/x.css"]) expect(arquivoNaoBaixou(new TypeError(m))).toBe(true);
    for (const e of [new TypeError("Failed to fetch"), new Error("x is undefined"), null]) expect(arquivoNaoBaixou(e)).toBe(false);
  });
});
