/*
 * Edge Function route-cities (antiga): nenhuma tela a chama. Se um dia for publicada, não mostra a chave,
 * a mensagem do Google nem a posição. Deno, Google e Supabase simulados; nada sai para a rede.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";


const RAIZ = resolve(__dirname, "../..");
const CHAVE = "chave-secreta-do-google";
const SEGREDO = "mensagem interna do Google";
const ROTA = {
  status: "OK",
  routes: [{ overview_polyline: { points: "_p~iF~ps|U" }, legs: [{ start_address: "Juiz de Fora - MG, Brasil", end_address: "São Paulo - SP, Brasil", distance: { value: 480000 } }] }],
};
const POSICAO = /38\.5|120\.2/; // o ponto da rota acima

let atender: (req: Request) => Promise<Response>;
let google: (url: string) => unknown;
let login: () => Response;
let registro: string[];

const pedir = async () => {
  const r = await atender(new Request("https://funcao.exemplo/route-cities", {
    method: "POST",
    headers: { authorization: "Bearer token", origin: "https://voltaexpress.com.br" },
    body: JSON.stringify({ origin: "Juiz de Fora, MG", destination: "São Paulo, SP" }),
  }));
  return { status: r.status, cors: r.headers.get("access-control-allow-origin"), texto: await r.text() };
};
const semSegredo = (texto: string) => {
  const tudo = texto + registro.join(" ");
  expect(tudo).not.toContain(CHAVE);
  expect(tudo).not.toContain(SEGREDO);
  expect(tudo).not.toMatch(POSICAO);
};

beforeEach(async () => {
  registro = [];
  google = (url) => (url.includes("/geocode/") ? { status: "ZERO_RESULTS", error_message: SEGREDO } : ROTA);
  login = () => new Response(JSON.stringify({ id: "pessoa-1" }));
  for (const m of ["log", "error"] as const) vi.spyOn(console, m).mockImplementation((...a) => void registro.push(a.map(String).join(" ")));
  const ambiente: Record<string, string> = { SUPABASE_URL: "https://banco.exemplo", SUPABASE_ANON_KEY: "publica", GOOGLE_MAPS_API_KEY: CHAVE };
  vi.stubGlobal("Deno", { env: { get: (n: string) => ambiente[n] }, serve: (f: typeof atender) => { atender = f; } });
  vi.stubGlobal("fetch", async (url: string) => (url.includes("/auth/v1/user") ? login() : new Response(JSON.stringify(google(url)))));
  vi.resetModules();
  const arquivo = join(RAIZ, "supabase/functions/route-cities/index.ts");
  await import(/* @vite-ignore */ arquivo);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("devolve as cidades da rota, e o registro não leva a posição nem a mensagem do Google", async () => {
  const r = await pedir();
  expect(JSON.parse(r.texto)).toEqual({ cities: [{ cidade: "Juiz de Fora", estado: "MG" }, { cidade: "São Paulo", estado: "SP" }] });
  expect(registro.length).toBeGreaterThan(0);
  semSegredo(r.texto);
});

it("se o Google recusa, a resposta leva só o código do motivo", async () => {
  google = () => ({ status: "REQUEST_DENIED", error_message: SEGREDO });
  const r = await pedir();
  expect(JSON.parse(r.texto)).toEqual({ cities: [], error: "Não foi possível achar as cidades da rota", status: "REQUEST_DENIED" });
  semSegredo(r.texto);
});

it.each([
  ["o Google na rota", () => { google = (url) => { throw new TypeError(`error sending request for url (${url})`); }; }, 500],
  ["o Google nas cidades", () => { google = (url) => { if (url.includes("/geocode/")) throw new TypeError(`error sending request for url (${url})`); return ROTA; }; }, 200],
  ["o login", () => { login = () => { throw new TypeError(`error sending request (${CHAVE})`); }; }, 500],
])("se a rede falha em %s, o site lê a resposta e nada vaza", async (_nome, quebrar, status) => {
  quebrar();
  const r = await pedir();
  expect(r.status).toBe(status);
  expect(r.cors).toBe("https://voltaexpress.com.br");
  semSegredo(r.texto);
});

it("nenhuma tela chama a route-cities", () => {
  const arquivos = (readdirSync(join(RAIZ, "src"), { recursive: true }) as string[]).filter((a) => /\.tsx?$/.test(a) && !/[\\/]?test[\\/]/.test(a));
  expect(arquivos.length).toBeGreaterThan(50);
  expect(arquivos.filter((a) => readFileSync(join(RAIZ, "src", a), "utf8").includes("route-cities"))).toEqual([]);
});
