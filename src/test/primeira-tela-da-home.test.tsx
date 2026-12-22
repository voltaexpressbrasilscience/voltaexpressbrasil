/*
 * C7: a abertura da home vem pronta no index.html e aparece antes do código da plataforma.
 * O texto existe em 2 lugares (index.html e Index.tsx). Este teste não deixa os 2 se separarem.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import Index from "@/pages/Index"; // aqui em cima, o tempo de carregar a tela não conta no limite de cada teste

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, session: null, loading: false, signOut: vi.fn() }), AuthProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/lib/anuncio-service", () => ({ buscarAnuncios: () => Promise.resolve([]) }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/AnuncioCard", () => ({ default: () => null }));

const raiz = (arquivo: string) => readFileSync(resolve(__dirname, "../..", arquivo), "utf8");
const pagina = new DOMParser().parseFromString(raiz("index.html"), "text/html");
const modelo = () => pagina.querySelector<HTMLTemplateElement>("template#abertura")!;
const texto = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, " ").trim();

/* Põe a página como o navegador a recebe e roda o /abertura.js nela. */
const abrir = (caminho: string, conteudoDaRaiz = "") => {
  window.history.replaceState(null, "", caminho);
  document.body.innerHTML = `<template id="abertura">${modelo().innerHTML}</template><div id="root">${conteudoDaRaiz}</div>`;
  new Function(raiz("public/abertura.js"))();
  return document.getElementById("root")!;
};

describe("primeira tela da home", () => {
  beforeEach(() => vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} }));
  afterEach(() => { vi.useRealTimers(); cleanup(); vi.unstubAllGlobals(); document.body.innerHTML = ""; window.history.replaceState(null, "", "/"); });

  it("na página inicial, a abertura aparece sem esperar a plataforma", () => {
    expect(texto(abrir("/").querySelector("h1"))).toBe("O caminhão que voltaria vazio leva a sua carga.");
  });

  it.each(["/login", "/cadastro", "/reset-password", "/buscar"])("em %s, nada aparece e a foto não é pedida", (caminho) => {
    expect(abrir(caminho).childNodes).toHaveLength(0);
  });

  it("se a plataforma já montou a tela, a abertura não entra por cima", () => {
    expect(abrir("/", "<p>tela pronta</p>").innerHTML).toBe("<p>tela pronta</p>");
  });

  it("se a plataforma não vier em 10 s, avisa e deixa tentar de novo", () => {
    vi.useFakeTimers();
    const naRaiz = abrir("/");
    expect(naRaiz.firstElementChild?.getAttribute("aria-busy")).toBe("true");
    vi.advanceTimersByTime(9900);
    expect(naRaiz.querySelector("[role=alert], button")).toBeNull();
    vi.advanceTimersByTime(200);
    expect(texto(naRaiz.querySelector("[role=alert]"))).toBe("A página não terminou de abrir.");
    expect(naRaiz.querySelector("[aria-busy]")).toBeNull();
    const botao = naRaiz.querySelector("button")!;
    expect(texto(botao)).toBe("Tentar de novo");
    expect(botao.className).toContain("min-h-12");
    expect(raiz("public/abertura.js")).toContain("location.reload()");
    // O Tailwind só gera as classes que aparecem em src/.
    const codigo = ["pages/Index.tsx", "components/LimiteDeErro.tsx"].map((f) => raiz(`src/${f}`)).join(" ");
    for (const c of [...naRaiz.querySelectorAll("[role=alert], button")].flatMap((e) => [...e.classList])) expect(codigo.split(/[\s"`]+/)).toContain(c);
  });

  it("se a tela montou antes dos 10 s, o aviso não aparece", () => {
    vi.useFakeTimers();
    const naRaiz = abrir("/");
    const primeira = naRaiz.firstElementChild!;
    naRaiz.innerHTML = modelo().innerHTML; // o que o React põe enquanto a tela da home baixa
    vi.advanceTimersByTime(20000);
    expect(primeira.querySelector("[role=alert]")).toBeNull();
    expect(naRaiz.querySelector("[role=alert], button")).toBeNull();
  });

  it("a abertura tem os mesmos textos e as mesmas medidas da home", async () => {
    const { container } = render(<MemoryRouter><Index /></MemoryRouter>);
    const home = container.querySelector("section")!, abertura = modelo().content.querySelector("section")!;
    const partes = (s: Element) => ["h1", "h1 span", "h1 ~ p", "p", "img", "picture source"].map((q) => s.querySelector(q)).concat([s, s.querySelector("h1")!.parentElement, s.querySelector("h1")!.parentElement!.parentElement]);
    const deHome = partes(home), deAbertura = partes(abertura);
    deHome.forEach((e, i) => {
      expect(e).toBeTruthy();
      expect(deAbertura[i]?.className).toBe(e?.className);
      for (const a of ["width", "height", "media", "alt"]) expect(deAbertura[i]?.getAttribute(a)).toBe(e?.getAttribute(a) ?? null);
    });
    for (const i of [0, 1, 2, 3]) expect(texto(deAbertura[i])).toBe(texto(deHome[i]));
    // O lugar dos botões guarda a mesma altura: 2 botões de 48 px, no mesmo arranjo.
    const botoes = home.querySelector("a")!.parentElement!, lugar = abertura.querySelector("h1")!.parentElement!.lastElementChild!;
    expect(lugar.className).toBe(botoes.className);
    expect(lugar.children).toHaveLength(botoes.children.length);
    for (const b of [...lugar.children, ...botoes.children]) expect(b.className).toContain("min-h-12");
  });

  it("a foto da abertura é a mesma que a home usa: com outra, o celular baixaria 2", () => {
    const importada = (nome: string) => raiz("src/lib/abertura-da-home.ts").match(new RegExp(`import ${nome} from "@/(assets/[^"]+)"`))?.[1];
    const foto = modelo().content.querySelector("img")!;
    expect(importada("fotoGrande")).toBeTruthy();
    expect(importada("fotoCelular")).toBeTruthy();
    expect(foto.getAttribute("src")).toBe(`/src/${importada("fotoGrande")}`);
    expect(modelo().content.querySelector("source")!.getAttribute("srcset")).toBe(`/src/${importada("fotoCelular")}`);
    expect(foto.getAttribute("fetchpriority")).toBe("high");
  });

  it("a faixa de cima guarda a altura do cabeçalho: sem isso, a página pularia na troca", () => {
    const faixa = modelo().content.querySelector("main")!.previousElementSibling!;
    expect(raiz("src/components/Header.tsx")).toMatch(/<header className="[^"]*\bborder-b\b[^"]*">\s*<div className="[^"]*\bh-16\b/);
    expect([...faixa.classList]).toContain("border-b");
    expect(faixa.firstElementChild?.className).toBe("h-16");
  });

  it("o texto da abertura da home não entra apagado: ele já estava na tela", async () => {
    const { container } = render(<MemoryRouter><Index /></MemoryRouter>);
    for (let e: Element | null = container.querySelector("h1"); e; e = e.parentElement) expect((e as HTMLElement).style.opacity).toBe("");
  });

  it("enquanto a tela da home baixa, a abertura continua; nas outras, o indicador", async () => {
    vi.doMock("@/pages/Index", () => new Promise(() => {}));
    vi.doMock("@/pages/Login", () => new Promise(() => {}));
    vi.resetModules();
    const { default: App } = await import("@/App");
    const molde = document.body.appendChild(document.createElement("template"));
    molde.id = "abertura"; molde.innerHTML = modelo().innerHTML;
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("O caminhão que voltaria vazio");
    expect(screen.queryByRole("status", { name: "Carregando" })).toBeNull();
    cleanup();
    window.history.replaceState(null, "", "/login");
    render(<App />);
    expect(screen.getByRole("status", { name: "Carregando" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    vi.doUnmock("@/pages/Index"); vi.doUnmock("@/pages/Login");
  }, 20000); // carrega o App inteiro de novo; em máquina ocupada, passa dos 5 s

  it("o index.html não tem script embutido, e o /abertura.js não segura a página", () => {
    const scripts = [...pagina.querySelectorAll("script")];
    expect(scripts.every((s) => s.src && !s.textContent?.trim())).toBe(true);
    expect(scripts.find((s) => s.getAttribute("src") === "/abertura.js")?.hasAttribute("async")).toBe(true);
  });
});
