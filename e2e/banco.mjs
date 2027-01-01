// Banco simulado para o e2e e o axe das telas com login. Nada sai do localhost: o resto da rede é cortado.
export const EMAIL = "motorista@teste.local";
export const SENHA = "senha-de-teste";
const APP = "http://localhost:5514";
const dia = (n) => { const d = new Date(Date.now() + n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: EMAIL, app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = () => Math.floor(Date.now() / 1000) + 3600;
const sessao = () => ({ access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp: exp(), role: "authenticated" })}.assinaturafalsa1`, token_type: "bearer", expires_in: 3600, expires_at: exp(), refresh_token: "falso", user });

export const novoEstado = () => ({
  chamadas: [], cortadas: [],
  anuncios: [{ id: "ida-1", tipo_anuncio: "V", valor_sugerido: 3000, data_disponivel_inicio: dia(1), data_disponivel_fim: dia(2), created_at: "2026-12-01T00:00:00Z", veiculo_id: "v1", mercadoria_id: null, origem_id: "jf", destino_id: "sp", user_id: user.id, status: "ATIVO", distancia_km: 480 }],
});
const carga = () => ({ anuncio_id: "carga-1", origem_cidade: "São Paulo", origem_estado: "SP", destino_cidade: "Juiz de Fora", destino_estado: "MG", exige_refrigeracao: false, descricao_mercadoria: "Café em sacas", valor_sugerido: 3500, data_inicio: dia(2), data_fim: dia(5), nome_usuario: "Empresa Teste", created_at: "2026-12-01T00:00:00Z", foto_url: null, categoria_carga: "Carga seca", peso_kg: 9000, volume_m3: 30, score: 88, motivos: ["No sentido da sua volta"], desvio_km: 4, modo: "cidade", raio_km: null, km_coleta: 4, desvio_estrada_km: null, origem_lat: -23.55, origem_lng: -46.63, destino_lat: -21.76, destino_lng: -43.35 });

export async function simular(context, est) {
  const tabelas = {
    vt_usuario: () => [{ user_id: user.id, nome: "Motorista Teste", tipo_usuario: "C", telefone: "32999990000", email: EMAIL, foto_url: null, foto_veiculo_url: null, documento: est.incompleto ? null : "52998224725", cadastro_completo_em: est.incompleto ? null : "2026-01-01T00:00:00Z", cnpj: null, aceite_privacidade_em: est.semAceite ? null : "2026-01-01T00:00:00Z", aceite_termos_em: est.semAceite ? null : "2026-01-01T00:00:00Z" }],
    vt_localizacao: () => [{ id: "jf", cidade: "Juiz de Fora", estado: "MG", latitude: -21.76, longitude: -43.35 }, { id: "sp", cidade: "São Paulo", estado: "SP", latitude: -23.55, longitude: -46.63 }],
    vt_veiculo: () => [{ id: "v1", placa: "ABC1D23", tipo_veiculo: "Truck", capacidade_peso_kg: 14000, capacidade_volume_m3: 45 }],
    vt_carroceria: () => [{ veiculo_id: "v1", tipo_carroceria: "Baú", refrigerado: false }],
    vt_anuncio: () => est.anuncios,
  };
  const funcoes = {
    vt_completar_cadastro: () => {
      const resposta = est.respostas?.shift() ?? "ok";
      if (resposta === "ok") est.incompleto = false;
      return resposta;
    },
    vt_criar_anuncio: ({ p }) => {
      est.anuncios.unshift({ ...est.anuncios[0], id: "volta-1", origem_id: p.origem_cidade === "São Paulo" ? "sp" : "jf", destino_id: p.destino_cidade === "São Paulo" ? "sp" : "jf", data_disponivel_inicio: p.data_inicio, data_disponivel_fim: p.data_fim });
      return "volta-1";
    },
    vt_match_cargas: () => [carga()],
    vt_registrar_interesse: () => "32988887777",
    vt_anunciantes: () => [{ user_id: user.id, nome: "Motorista Teste", foto_url: null }],
    vt_meu_painel: () => ({ anuncios_ativos: est.anuncios.length, km_anunciados: 480, interesses_recebidos_30d: 2, interesses_enviados_30d: 1, exibicoes_30d: 12, fretes_fechados_30d: 0 }),
    vt_buscar_municipios: () => [], vt_rota_anuncio: () => null,
  };
  await context.route(/.*/, async (r) => {
    const q = r.request(); const u = new URL(q.url());
    if (u.origin === APP || u.protocol === "data:" || u.protocol === "blob:") return r.continue();
    if (u.hostname === "api.whatsapp.com") return r.fulfill({ contentType: "text/html", body: "<title>WhatsApp simulado</title>" });
    if (u.origin !== "http://localhost:54321") { est.cortadas.push(u.hostname); return r.abort(); }
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (q.method() === "OPTIONS") return r.fulfill({ status: 200, headers });
    const json = (corpo, status = 200) => r.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(corpo) });
    let dados = null; try { dados = q.postDataJSON(); } catch { /* sem corpo */ }
    est.chamadas.push({ metodo: q.method(), rota: u.pathname, dados });
    if (u.pathname === "/auth/v1/token") return dados?.email === EMAIL && dados?.password === SENHA ? json(sessao()) : json({ code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
    if (u.pathname === "/auth/v1/otp") return json({});
    if (u.pathname.startsWith("/auth/v1/user")) return json(user);
    if (u.pathname.startsWith("/functions/")) return json({ error: "sem chave" }, 503);
    const fn = u.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/)?.[1];
    if (fn) return fn in funcoes ? json(funcoes[fn](dados ?? {})) : json({ code: "PGRST202", message: "sem função" }, 404);
    if (q.method() !== "GET") return r.fulfill({ status: 201, headers });
    let linhas = (tabelas[u.pathname.replace("/rest/v1/", "")] ?? (() => []))();
    const id = u.searchParams.get("id"); if (id?.startsWith("eq.")) linhas = linhas.filter((l) => l.id === id.slice(3));
    // Como no Supabase: depois de um id, em ordem e até o limite pedido.
    const depois = u.searchParams.get("id"); if (depois?.startsWith("gt.")) linhas = linhas.filter((l) => l.id > depois.slice(3));
    const ordem = u.searchParams.get("order"); if (ordem === "id.asc") linhas = [...linhas].sort((a, b) => (a.id < b.id ? -1 : 1));
    if (ordem === "created_at.desc") linhas = [...linhas].sort((a, b) => b.created_at.localeCompare(a.created_at));
    const limite = Number(u.searchParams.get("limit")); if (limite) linhas = linhas.slice(0, limite);
    return json((q.headers().accept ?? "").includes("vnd.pgrst.object") ? linhas[0] ?? null : linhas);
  });
}
/** O endereço que o link do e-mail abre, com a sessão no hash, como o Supabase manda. */
export const linkDoEmail = (rota = "/completar-cadastro") => {
  const s = sessao();
  return `${rota}#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=3600&refresh_token=falso&token_type=bearer&type=signup`;
};
export async function entrar(page) {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(EMAIL);
  await page.locator('input[type="password"]').fill(SENHA);
  await page.locator("form").getByRole("button", { name: /^entrar$/i }).click();
  await page.waitForURL(/\/$/);
  // O endereço muda antes da tela: espera o login sair, para ninguém clicar no menu dele.
  await page.locator('input[type="password"]').waitFor({ state: "detached" });
}
