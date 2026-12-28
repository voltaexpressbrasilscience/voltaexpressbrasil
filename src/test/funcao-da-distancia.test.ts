/*
 * Edge Function route-distance: roda o arquivo de verdade, com Deno, Google e Supabase simulados.
 * Nada sai para a rede. O que só o Supabase prova (publicação, segredos, tempo) fica de fora.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolve } from "node:path";

const CHAVE_GOOGLE = "chave-secreta-do-google";
const CHAVE_SERVICO = "chave-secreta-de-servico";
const SITE = "https://voltaexpress.com.br";
const TESTE = "https://teste.exemplo.app";
const CORPO = { origin: "Juiz de Fora, MG, Brasil", destination: "São  Paulo, SP, Brasil" };
const DO_GOOGLE = {
  status: "OK",
  routes: [{
    overview_polyline: { points: "abc" },
    legs: [{ distance: { value: 480040, text: "480 km" }, duration: { text: "7 horas" }, start_location: { lat: -21.7, lng: -43.3 }, end_location: { lat: -23.5, lng: -46.6 } }],
  }],
};

type Chamada = { url: string; init?: RequestInit };
let atender: (req: Request) => Promise<Response>;
let chamadas: Chamada[];
let ambiente: Record<string, string | undefined>;
let google: () => unknown;
let login: () => Response;
let cache: () => Response;

const json = (dados: unknown, status = 200) => new Response(JSON.stringify(dados), { status });
const pedir = (corpo: unknown = CORPO, cabecalhos: Record<string, string> = {}, method = "POST") =>
  atender(new Request("https://funcao.exemplo/route-distance", {
    method,
    headers: { authorization: "Bearer token-da-pessoa", origin: SITE, ...cabecalhos },
    body: method === "POST" ? JSON.stringify(corpo) : undefined,
  }));
const para = (trecho: string) => chamadas.filter((c) => c.url.includes(trecho));

/* Carrega a função do zero: o limite por minuto vive na memória dela. */
const carregar = async () => {
  vi.resetModules();
  const arquivo = resolve(__dirname, "../..", "supabase/functions/route-distance/index.ts");
  await import(/* @vite-ignore */ arquivo);
};

beforeEach(async () => {
  chamadas = [];
  ambiente = { SUPABASE_URL: "https://banco.exemplo", SUPABASE_ANON_KEY: "publica", SUPABASE_SERVICE_ROLE_KEY: CHAVE_SERVICO, GOOGLE_MAPS_API_KEY: CHAVE_GOOGLE };
  google = () => DO_GOOGLE;
  login = () => json({ id: "pessoa-1" });
  cache = () => json([]);
  vi.stubGlobal("Deno", { env: { get: (nome: string) => ambiente[nome] }, serve: (f: typeof atender) => { atender = f; } });
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    chamadas.push({ url: String(url), init });
    if (url.includes("/auth/v1/user")) return login();
    if (url.includes("/vt_rota_cache")) return init?.method === "POST" ? new Response(null, { status: 201 }) : cache();
    if (url.startsWith("https://maps.googleapis.com/")) return json(google());
    throw new Error(`chamada inesperada: ${url}`);
  });
  await carregar();
});
afterEach(() => void vi.unstubAllGlobals());

describe("route-distance", () => {
  it("quem entrou recebe a rota, e ela fica guardada", async () => {
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(r.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(await r.json()).toEqual({
      distanceKm: 480, distanceText: "480 km", durationText: "7 horas", overviewPolyline: "abc",
      startLocation: { lat: -21.7, lng: -43.3 }, endLocation: { lat: -23.5, lng: -46.6 }, suggestedValue: 3120.26, cache: false,
    });
    const gravacao = para("/vt_rota_cache").find((c) => c.init?.method === "POST")!;
    expect(JSON.parse(String(gravacao.init!.body))).toMatchObject({ chave: "juiz de fora, mg, brasil|sao paulo, sp, brasil", distancia_km: 480, polyline: "abc" });
  });

  it("a mesma rota, já guardada, não chama o Google de novo", async () => {
    cache = () => json([{ distancia_km: "480", duracao_texto: "7 horas", polyline: "abc", origem_lat: "-21.7", origem_lng: "-43.3", destino_lat: "-23.5", destino_lng: "-46.6" }]);
    expect(await (await pedir()).json()).toMatchObject({ distanceKm: 480, startLocation: { lat: -21.7, lng: -43.3 }, cache: true });
    expect(para("maps.googleapis.com")).toHaveLength(0);
  });

  it("sem a tabela guardada ou sem a chave de serviço, a rota sai do mesmo jeito", async () => {
    cache = () => json({ message: "não existe" }, 404);
    expect((await pedir()).status).toBe(200);
    ambiente.SUPABASE_SERVICE_ROLE_KEY = undefined;
    expect((await pedir()).status).toBe(200);
  });

  it.each([
    ["sem login", () => pedir(CORPO, { authorization: "" }), 401],
    ["login vencido", () => { login = () => json({}, 401); return pedir(); }, 401],
    ["outro site", () => pedir(CORPO, { origin: "https://outro.exemplo" }), 403],
    ["outro método", () => pedir(null, {}, "GET"), 405],
    ["sem destino", () => pedir({ origin: "Juiz de Fora" }), 400],
    ["texto longo demais", () => pedir({ origin: "a".repeat(201), destination: "b" }), 400],
  ])("%s: recusa sem gastar o Google", async (_nome, chamar, status) => {
    expect((await chamar()).status).toBe(status);
    expect(para("maps.googleapis.com")).toHaveLength(0);
  });

  it("a 31ª chamada da mesma pessoa em 1 minuto é recusada; outra pessoa segue", async () => {
    for (let i = 0; i < 30; i++) expect((await pedir()).status).toBe(200);
    expect((await pedir()).status).toBe(429);
    login = () => json({ id: "pessoa-2" });
    expect((await pedir()).status).toBe(200);
  });

  it("o endereço de teste só entra se estiver em ALLOWED_ORIGINS", async () => {
    expect((await pedir(CORPO, { origin: TESTE })).status).toBe(403);
    ambiente.ALLOWED_ORIGINS = `${SITE}, ${TESTE}`;
    const r = await pedir(CORPO, { origin: TESTE });
    expect(r.status).toBe(200);
    expect(r.headers.get("access-control-allow-origin")).toBe(TESTE);
  });

  it("rota que o Google não acha: 404, e nada é guardado", async () => {
    google = () => ({ status: "ZERO_RESULTS", routes: [] });
    expect((await pedir()).status).toBe(404);
    expect(para("/vt_rota_cache").filter((c) => c.init?.method === "POST")).toHaveLength(0);
  });

  // Em algumas versões do Deno, o texto do erro traz o endereço inteiro da chamada, com a chave dentro.
  it.each(["maps.googleapis.com", "/auth/v1/user"])("se a rede falha em %s, responde 500 legível pelo site e sem mostrar chave", async (onde) => {
    const normal = globalThis.fetch;
    const registro = [vi.spyOn(console, "error").mockImplementation(() => {}), vi.spyOn(console, "log").mockImplementation(() => {})];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.includes(onde)) throw new TypeError(`error sending request for url (${url}&prova=${CHAVE_GOOGLE})`);
      return normal(url, init);
    });
    const r = await pedir();
    expect(r.status).toBe(500);
    expect(r.headers.get("access-control-allow-origin")).toBe(SITE);
    const tudo = (await r.text()) + JSON.stringify(registro.flatMap((s) => s.mock.calls.map((c) => c.map(String))));
    expect(tudo).not.toContain(CHAVE_GOOGLE);
    registro.forEach((s) => s.mockRestore());
  });
});
