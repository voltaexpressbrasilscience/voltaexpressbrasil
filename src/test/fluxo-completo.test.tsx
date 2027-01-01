/*
 * fluxo-completo.test.tsx — o caminho principal da plataforma, do começo ao fim, com o App de verdade (C3 e C11 do MVP).
 * 1. A empresa entra e publica a carga; o caminhoneiro entra, acha essa carga no Match e abre o WhatsApp de quem publicou.
 * 2. Quem chega sem conta pede o link, termina o cadastro, sai, entra com a senha criada, anuncia a ida e, pelo Painel, anuncia a volta do mesmo caminhão.
 * Nenhuma tela, serviço ou rota é trocada: só a rede é simulada, por um banco de memória que guarda o que as telas enviam.
 * O que não está aqui: a conta do match (é SQL, roda no banco), o mapa do Google e a aparência (isso pede navegador).
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "@/App";
import { supabase } from "@/integrations/supabase/client";

const EMPRESA = { id: "11111111-1111-4111-8111-111111111111", email: "empresa@teste.local", tipo: "E", nome: "Empresa Teste", telefone: ["32", "98888", "7777"].join("") };
const MOTORISTA = { id: "22222222-2222-4222-8222-222222222222", email: "motorista@teste.local", tipo: "C", nome: "Motorista Teste", telefone: ["32", "97777", "6666"].join("") };
let CONTAS = [EMPRESA, MOTORISTA];
const SENHA = "senha-de-teste";

const dia = (n: number) => {
  const d = new Date(Date.now() + n * 864e5);
  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
};

type Dados = Record<string, unknown>;
interface Publicado extends Dados { id: string; dono: string; status: string }

/* ---------- banco de memória ---------- */
let publicados: Publicado[] = [];
let interesses: { anuncio: unknown; score: unknown; de: string }[] = [];
let foraDoBanco: string[] = [];
let cadastros: Dados[] = [];
const pedidosDeLink: Dados[] = [];

const base64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const usuario = (c: typeof EMPRESA) => ({ id: c.id, aud: "authenticated", role: "authenticated", email: c.email, app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
const sessao = (c: typeof EMPRESA) => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: `${base64({ alg: "HS256", typ: "JWT" })}.${base64({ sub: c.id, exp, role: "authenticated" })}.assinaturafalsa1`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "falso", user: usuario(c) };
};
/** Quem fez o pedido, pelo token: é assim que o banco de verdade sabe. */
const quemPede = (h: Headers) => {
  try {
    const corpo = JSON.parse(atob(h.get("authorization")!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return CONTAS.find((c) => c.id === corpo.sub);
  } catch {
    return undefined;
  }
};

const TABELAS: Record<string, (eu?: typeof EMPRESA) => Dados[]> = {
  vt_usuario: () => CONTAS.map((c) => ({ user_id: c.id, nome: c.nome, tipo_usuario: c.tipo, email: c.email, telefone: c.telefone, cadastro_completo_em: (c as { incompleta?: boolean }).incompleta ? null : "2026-01-01T00:00:00Z" })),
  vt_anuncio: () => publicados.map((p) => ({
    id: p.id, tipo_anuncio: p.tipo, valor_sugerido: p.valor, data_disponivel_inicio: p.data_inicio, data_disponivel_fim: p.data_fim, created_at: "2026-12-01T00:00:00Z",
    veiculo_id: p.tipo === "V" ? `v-${p.placa}` : null, mercadoria_id: p.tipo === "C" ? `m-${p.id}` : null, origem_id: `o-${p.id}`, destino_id: `d-${p.id}`, user_id: p.dono, status: p.status, distancia_km: null,
  })),
  vt_localizacao: () => publicados.flatMap((p) => [
    { id: `o-${p.id}`, cidade: p.origem_cidade, estado: p.origem_uf, latitude: null, longitude: null },
    { id: `d-${p.id}`, cidade: p.destino_cidade, estado: p.destino_uf, latitude: null, longitude: null },
  ]),
  vt_veiculo: () => publicados.filter((p) => p.tipo === "V").map((p) => ({ id: `v-${p.placa}`, placa: p.placa, tipo_veiculo: p.tipo_veiculo, capacidade_peso_kg: p.capacidade_kg, capacidade_volume_m3: p.capacidade_m3 })),
  vt_carroceria: () => publicados.filter((p) => p.tipo === "V").map((p) => ({ veiculo_id: `v-${p.placa}`, tipo_carroceria: p.tipo_carroceria, refrigerado: p.refrigerado })),
  vt_mercadoria: () => publicados.filter((p) => p.tipo === "C").map((p) => ({ id: `m-${p.id}`, descricao: p.descricao, categoria_carga: p.categoria_carga, exige_refrigeracao: p.exige_refrigeracao, peso_kg: p.peso_kg, volume_m3: p.volume_m3 })),
};

const FUNCOES: Record<string, (p: Dados, eu: typeof EMPRESA) => unknown> = {
  vt_completar_cadastro: (p, eu) => {
    cadastros.push(p);
    Object.assign(eu, { nome: p.p_nome, tipo: p.p_tipo, telefone: p.p_telefone, incompleta: false });
    return "ok";
  },
  vt_criar_anuncio: ({ p }, eu) => {
    const id = `anuncio-${publicados.length + 1}`;
    publicados.push({ ...(p as Dados), id, dono: eu.id, status: "ATIVO" });
    return id;
  },
  // Só o que este teste precisa: carga de outra pessoa, na mesma origem e destino. A regra de verdade é o SQL do banco.
  vt_match_cargas: ({ p }, eu) => {
    const busca = p as Dados;
    return publicados
      .filter((c) => c.tipo === "C" && c.dono !== eu.id && c.origem_cidade === busca.origem_cidade && c.destino_cidade === busca.destino_cidade)
      .map((c) => ({
        anuncio_id: c.id, origem_cidade: c.origem_cidade, origem_estado: c.origem_uf, destino_cidade: c.destino_cidade, destino_estado: c.destino_uf,
        exige_refrigeracao: c.exige_refrigeracao, descricao_mercadoria: c.descricao, valor_sugerido: c.valor, data_inicio: c.data_inicio, data_fim: c.data_fim,
        nome_usuario: CONTAS.find((x) => x.id === c.dono)!.nome, created_at: "2026-12-01T00:00:00Z", foto_url: null, categoria_carga: c.categoria_carga,
        peso_kg: c.peso_kg, volume_m3: c.volume_m3, score: 88, motivos: ["No sentido da sua volta"], modo: "cidade",
      }));
  },
  vt_registrar_interesse: (p, eu) => {
    interesses.push({ anuncio: p.p_anuncio, score: p.p_score, de: eu.id });
    return CONTAS.find((c) => c.id === publicados.find((a) => a.id === p.p_anuncio)?.dono)?.telefone;
  },
  vt_anunciantes: () => CONTAS.map((c) => ({ user_id: c.id, nome: c.nome, foto_url: null })),
  vt_meu_painel: (_, eu) => ({ anuncios_ativos: publicados.filter((p) => p.dono === eu.id).length, km_anunciados: 0, interesses_recebidos_30d: 0, interesses_enviados_30d: 0, exibicoes_30d: 0, fretes_fechados_30d: 0 }),
  vt_buscar_municipios: () => [],
};

const responder = (corpo: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });

async function rede(entrada: RequestInfo | URL, opcoes: RequestInit = {}): Promise<Response> {
  const url = new URL(entrada instanceof Request ? entrada.url : String(entrada));
  if (url.origin !== "http://localhost:54321") {
    foraDoBanco.push(url.host);
    throw new TypeError("Failed to fetch");
  }
  const cabecalhos = new Headers(opcoes.headers);
  const dados = typeof opcoes.body === "string" ? (JSON.parse(opcoes.body) as Dados) : {};
  const eu = quemPede(cabecalhos);
  if (url.pathname === "/auth/v1/token") {
    const conta = CONTAS.find((c) => c.email === dados.email);
    return conta && dados.password === ((conta as { senha?: string }).senha ?? SENHA) ? responder(sessao(conta)) : responder({ code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
  }
  if (url.pathname === "/auth/v1/otp") {
    pedidosDeLink.push(dados);
    return responder({});
  }
  if (url.pathname === "/auth/v1/user" && eu) {
    if (opcoes.method === "PUT") Object.assign(eu, { senha: dados.password });
    return responder(usuario(eu));
  }
  if (url.pathname === "/auth/v1/logout") return responder(null, 204);
  if (url.pathname.startsWith("/functions/")) return responder({ error: "sem chave" }, 503); // sem Google: o app segue pelas cidades
  const funcao = url.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/)?.[1];
  if (funcao) {
    if (!eu) return responder({ code: "42501", message: "permission denied" }, 401);
    return funcao in FUNCOES ? responder(FUNCOES[funcao](dados, eu)) : responder({ code: "PGRST202", message: "Could not find the function" }, 404);
  }
  let linhas = TABELAS[url.pathname.replace("/rest/v1/", "")]?.(eu) ?? [];
  for (const [coluna, valor] of url.searchParams) if (valor.startsWith("eq.")) linhas = linhas.filter((l) => String(l[coluna]) === valor.slice(3));
  return responder((cabecalhos.get("accept") ?? "").includes("vnd.pgrst.object") ? (linhas[0] ?? null) : linhas);
}

/* ---------- mãos da pessoa ---------- */
const campo = (rotulo: string | RegExp, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
/** Abre a lista pelo teclado e escolhe a opção, como na tela. */
const escolher = async (rotulo: string | RegExp, opcao: string) => {
  fireEvent.keyDown(screen.getByRole("combobox", { name: rotulo }), { key: "Enter" });
  const item = await screen.findByRole("option", { name: opcao });
  act(() => item.focus());
  fireEvent.keyDown(item, { key: "Enter" });
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
};
const titulo = (nome: string | RegExp) => screen.findByRole("heading", { level: 1, name: nome }, { timeout: 8000 });
/** Pelo link do menu, sem recarregar a página. */
const irPeloMenu = (nome: string | RegExp) => fireEvent.click(within(screen.getAllByRole("navigation")[0]).getByRole("link", { name: nome }));
const entrar = async (conta: typeof EMPRESA, senha = SENHA) => {
  await titulo("Entrar na plataforma");
  campo("E-mail", conta.email);
  campo("Senha", senha);
  fireEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /^entrar$/i }));
};

let whatsapp: { location: { href: string }; close: () => void };

describe("caminho principal: da carga publicada ao contato", () => {
  beforeAll(() => {
    // O jsdom não tem estes recursos do navegador, que as listas e chaves da tela usam.
    globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
    globalThis.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } } as unknown as typeof IntersectionObserver;
    Element.prototype.scrollIntoView ??= () => {};
    Element.prototype.hasPointerCapture ??= () => false;
    window.scrollTo = () => {};
    vi.stubGlobal("fetch", rede);
  });
  beforeEach(() => {
    publicados = [];
    interesses = [];
    foraDoBanco = [];
    cadastros = [];
    CONTAS = [EMPRESA, MOTORISTA];
    localStorage.clear();
    whatsapp = { location: { href: "" }, close: () => {} };
    vi.spyOn(window, "open").mockImplementation(() => whatsapp as unknown as Window);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  afterAll(() => vi.unstubAllGlobals());

  it("a empresa publica a carga, e o caminhoneiro a encontra e abre o contato", async () => {
    // Visitante não publica: vai para o login. Senha errada avisa e não entra.
    window.history.pushState({}, "", "/criar-anuncio");
    render(<App />);
    await entrar(EMPRESA, "errada");
    expect(await screen.findByRole("alert")).toHaveTextContent(/e-mail ou senha/i);
    await entrar(EMPRESA);
    await waitFor(() => expect(window.location.pathname).toBe("/"), { timeout: 8000 });

    // Publica a carga; a aba já abre em "Tenho carga" pelo perfil.
    await waitFor(() => irPeloMenu(/anunciar/i), { timeout: 8000 });
    await titulo("Criar anúncio");
    await screen.findByLabelText("Descrição da mercadoria");
    campo("Descrição da mercadoria", "Café em sacas");
    await escolher("Categoria da carga", "Carga seca");
    campo("Peso (kg)", "9000");
    campo("Volume (m³)", "30");
    campo("Cidade de origem", "São Paulo");
    await escolher("UF de origem", "SP");
    campo("Cidade de destino", "Juiz de Fora");
    await escolher("UF de destino", "MG");
    campo("Data início", dia(2));
    campo("Data fim", dia(5));
    campo("Valor (R$)", "3500");
    fireEvent.click(screen.getByRole("button", { name: "Publicar anúncio" }));

    // O Painel mostra o que foi gravado.
    await titulo("Meu painel");
    expect(await screen.findByText(/Café em sacas/, {}, { timeout: 8000 })).toHaveTextContent(/3\.500/);
    expect(publicados).toHaveLength(1);
    expect(publicados[0]).toMatchObject({ dono: EMPRESA.id, tipo: "C", categoria_carga: "Carga seca", peso_kg: 9000, volume_m3: 30, origem_uf: "SP", destino_uf: "MG" });

    // Troca de conta: ao sair, a tela protegida fecha.
    fireEvent.click(screen.getAllByRole("button", { name: "Sair" })[0]);
    await entrar(MOTORISTA);
    await waitFor(() => expect(window.location.pathname).toBe("/"), { timeout: 8000 });

    // O caminhoneiro procura carga para a volta e acha a da empresa.
    await waitFor(() => irPeloMenu(/match/i), { timeout: 8000 });
    await titulo("Match de frete");
    await escolher("Tipo de carroceria", "Baú");
    campo("Cidade de origem", "São Paulo");
    campo("Cidade de destino", "Juiz de Fora");
    fireEvent.click(screen.getByRole("button", { name: "Encontrar cargas" }));
    expect(await screen.findByText(/1 resultado/, {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getAllByText(/Café em sacas/).length).toBeGreaterThan(0);

    // "Tenho interesse" registra quem pediu e abre o WhatsApp de quem publicou.
    fireEvent.click(screen.getByRole("button", { name: /^Tenho interesse/ }));
    await waitFor(() => expect(whatsapp.location.href).toContain(`phone=55${EMPRESA.telefone}`));
    expect(decodeURIComponent(whatsapp.location.href)).toContain("São Paulo → Juiz de Fora");
    expect(interesses).toEqual([{ anuncio: "anuncio-1", score: 88, de: MOTORISTA.id }]);
    expect(foraDoBanco).toEqual([]);
  }, 60000);

  it("quem chega sem conta se cadastra, anuncia a ida e, pelo Painel, anuncia a volta", async () => {
    // O link da landing já traz a persona marcada.
    window.history.pushState({}, "", "/cadastro?perfil=caminhao");
    render(<App />);
    const nova = { id: "33333333-3333-4333-8333-333333333333", email: "nova@teste.local", tipo: "C", nome: "Usuário", telefone: "", incompleta: true };
    await screen.findByLabelText("E-mail", {}, { timeout: 8000 });
    campo("E-mail", nova.email);
    fireEvent.click(screen.getByRole("button", { name: "Receber o link" }));
    await titulo("Abra seu e-mail");
    expect(pedidosDeLink).toEqual([expect.objectContaining({ email: nova.email, create_user: true })]);
    expect(JSON.stringify(pedidosDeLink)).not.toMatch(/password|documento/);

    // O link do e-mail abre a sessão. De qualquer tela, a pessoa cai na que falta.
    CONTAS.push(nova);
    const { access_token, refresh_token } = sessao(nova);
    await act(async () => { await supabase.auth.setSession({ access_token, refresh_token }); });
    await titulo("Termine seu cadastro");
    expect(window.location.pathname).toBe("/completar-cadastro");
    expect(await screen.findByRole("radio", { name: /tenho caminhão/i })).toBeChecked(); // veio do link da landing
    campo("Nome completo do responsável", "Pessoa Nova");
    campo("CPF", "529.982.247-25");
    campo("WhatsApp com DDD", ["32", "96666", "5555"].join(""));
    campo("Senha", "senha-criada-agora");
    const criar = () => fireEvent.click(screen.getByRole("button", { name: "Criar minha conta" }));
    // Sem o aceite, nada vai ao banco.
    criar();
    expect(await screen.findByText(/aceite os Termos de Uso e a Política de Privacidade\.$/)).toBeInTheDocument();
    expect(cadastros).toEqual([]);
    fireEvent.click(screen.getByRole("checkbox"));
    criar();
    await waitFor(() => expect(window.location.pathname).toBe("/"), { timeout: 8000 });
    expect(cadastros).toEqual([expect.objectContaining({ p_tipo: "C", p_cpf: "52998224725", p_versao_politica: expect.any(String), p_versao_termos: expect.any(String) })]);

    // Sai e entra com a senha que acabou de criar.
    await act(async () => { await supabase.auth.signOut(); });
    expect((await supabase.auth.signInWithPassword({ email: nova.email, password: SENHA })).error).not.toBeNull();
    await act(async () => { await supabase.auth.signInWithPassword({ email: nova.email, password: "senha-criada-agora" }); });

    // A ida: Juiz de Fora para São Paulo.
    await waitFor(() => irPeloMenu(/anunciar/i), { timeout: 8000 });
    await titulo("Criar anúncio");
    campo("Placa", "ABC1D23");
    await escolher("Tipo de veículo", "Truck");
    campo("Capacidade (kg)", "14000");
    campo("Volume (m³)", "45");
    await escolher("Tipo de carroceria", "Baú");
    campo("Cidade de origem", "Juiz de Fora");
    await escolher("UF de origem", "MG");
    campo("Cidade de destino", "São Paulo");
    await escolher("UF de destino", "SP");
    campo("Data início", dia(3));
    campo("Data fim", dia(5));
    fireEvent.click(screen.getByRole("button", { name: "Publicar anúncio" }));

    // A volta: o Painel leva ao formulário já preenchido, com o trajeto invertido e a data depois da ida.
    await titulo("Meu painel");
    fireEvent.click(await screen.findByRole("link", { name: "Anunciar a volta de São Paulo para Juiz de Fora" }, { timeout: 8000 }));
    await titulo("Criar anúncio");
    await waitFor(() => expect(screen.getByLabelText("Placa")).toHaveValue("ABC1D23"));
    expect(screen.getByLabelText("Cidade de origem")).toHaveValue("São Paulo");
    expect(screen.getByLabelText("Cidade de destino")).toHaveValue("Juiz de Fora");
    expect(screen.getByLabelText("Data início")).toHaveValue(dia(5));
    fireEvent.click(screen.getByRole("button", { name: "Publicar anúncio" }));

    await titulo("Meu painel");
    expect(await screen.findAllByRole("link", { name: /^Anunciar a volta de/ }, { timeout: 8000 })).toHaveLength(2);
    const [ida, volta] = publicados;
    const caminhao = { placa: "ABC1D23", tipo_veiculo: "Truck", tipo_carroceria: "Baú", capacidade_kg: 14000, capacidade_m3: 45, dono: ida.dono };
    expect(ida).toMatchObject({ ...caminhao, origem_uf: "MG", destino_uf: "SP" });
    expect(volta).toMatchObject({ ...caminhao, origem_cidade: "São Paulo", origem_uf: "SP", destino_cidade: "Juiz de Fora", destino_uf: "MG", data_inicio: dia(5), data_fim: dia(7) });
    expect(foraDoBanco).toEqual([]);
  }, 60000);
});

/* Fim de fluxo-completo.test.tsx */
