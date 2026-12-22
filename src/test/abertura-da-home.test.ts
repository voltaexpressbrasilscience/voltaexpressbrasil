/* C7: a foto da home começa a baixar junto com a tela, no tamanho certo, e só para quem entra pela home. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { adiantarHome, FOTO_DA_HOME } from "@/lib/abertura-da-home";

const ler = (arquivo: string) => readFileSync(resolve(__dirname, "..", arquivo), "utf8");
const tela = (celular: boolean) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: celular && q === FOTO_DA_HOME.mediaCelular }));

describe("abertura da home", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("no celular, adianta a tela e a foto menor", () => {
    tela(true);
    const pedidas: string[] = [];
    vi.stubGlobal("Image", class { set src(endereco: string) { pedidas.push(endereco); } });
    const carregar = vi.fn(() => Promise.resolve());
    expect(adiantarHome("/", carregar)).toBe(FOTO_DA_HOME.celular);
    expect(carregar).toHaveBeenCalledTimes(1);
    expect(pedidas).toEqual([FOTO_DA_HOME.celular]);
  });

  it("no computador, adianta a foto grande", () => {
    tela(false);
    expect(adiantarHome("/", () => Promise.resolve())).toBe(FOTO_DA_HOME.grande);
    expect(FOTO_DA_HOME.grande).not.toBe(FOTO_DA_HOME.celular);
  });

  it.each(["/login", "/cadastro", "/buscar"])("em %s, não baixa nada a mais", (caminho) => {
    tela(true);
    const carregar = vi.fn(() => Promise.resolve());
    expect(adiantarHome(caminho, carregar)).toBeNull();
    expect(carregar).not.toHaveBeenCalled();
  });

  it("uma falha ao adiantar não vira erro solto na página", async () => {
    tela(true);
    const falha = Promise.reject(new Error("sem rede"));
    const pegar = vi.spyOn(falha, "catch");
    adiantarHome("/", () => falha);
    expect(pegar).toHaveBeenCalledTimes(1);
  });

  it("a entrada do site adianta antes de montar, e a home usa as mesmas fotos", () => {
    const entrada = ler("main.tsx");
    expect(entrada.indexOf("adiantarHome(window.location.pathname")).toBeGreaterThan(-1);
    expect(entrada.indexOf("adiantarHome(window.location.pathname")).toBeLessThan(entrada.indexOf("createRoot(document"));
    const home = ler("pages/Index.tsx");
    expect(home).toContain("<source media={FOTO_DA_HOME.mediaCelular} srcSet={FOTO_DA_HOME.celular}");
    expect(home).toContain("src={FOTO_DA_HOME.grande}");
  });
});
