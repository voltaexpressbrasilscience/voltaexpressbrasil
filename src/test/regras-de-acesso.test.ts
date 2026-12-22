/*
 * regras-de-acesso.test.ts — lê supabase/migrations na ordem e aponta regra de acesso aberta demais.
 * NÃO PROVA O BANCO: é leitura de texto. O banco pode ter recebido algo fora das migrações, e só um teste nele mostra
 * as permissões de verdade. Por isso este arquivo é apoio do critério C9, e não a prova dele.
 * Na dúvida, reprova: comando de forma não reconhecida vira problema, em vez de passar calado.
 */
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface Comando { texto: string; semTextos: string; corpos: string[] }
interface Politica { nome: string; tabela: string; acao: string; papeis: string[]; usando?: string; checando?: string }
interface Funcao { args: string; privilegio: boolean; caminhoFixo: boolean; gatilho: boolean; abertaA: Set<string> }

// ---------- Exceções, cada uma com o motivo ----------
const TABELA_SEM_POLITICA = ["vt_rota_cache"]; // cache de rotas, de uso interno
/** Funções com privilégio que o visitante pode chamar, ou que não são chamadas por pessoas. */
const FUNCAO_ABERTA: Record<string, string> = {
  vt_buscar_municipios: "autocompletar da cidade, usado pelo visitante antes do login; só lê nomes de município",
  vt_rota_anuncio: "trajeto do anúncio ativo no mapa, que o visitante também vê",
  expire_anuncios: "rotina do agendamento",
};
/** Listas comuns, sem dono: qualquer pessoa logada inclui. Alterar e apagar continuam fora. */
const CATALOGO = ["vt_localizacao", "vt_mercadoria"];
/** Só o dono lê. */
const LEITURA_DO_DONO = ["vt_usuario", "vt_match_evento", "vt_ocorrencia"];
/** Lidas por quem está logado, nunca por visitante. */
const LEITURA_LOGADA = ["vt_veiculo", "vt_carroceria"];
/** A condição de dono de cada tabela. As que não estão aqui usam a coluna user_id. */
const DONO: Record<string, string> = {
  vt_carroceria: "exists (select 1 from vt_veiculo v where v.id = veiculo_id and v.user_id = auth.uid())",
  "storage.objects": "auth.uid()::text = (storage.foldername(name))[1]",
};
const DONO_PADRAO = ["auth.uid() = user_id", "user_id = auth.uid()"];

// ---------- Leitura do SQL ----------
/** Separa os comandos sem se perder em ";" dentro de texto, de corpo de função ou de comentário. */
function comandos(sql: string): Comando[] {
  const lista: Comando[] = [];
  let atual: Comando = { texto: "", semTextos: "", corpos: [] };
  const fecha = () => {
    const limpa = (s: string) => s.replace(/\s+/g, " ").trim();
    if (limpa(atual.texto)) lista.push({ ...atual, texto: limpa(atual.texto), semTextos: limpa(atual.semTextos) });
    atual = { texto: "", semTextos: "", corpos: [] };
  };
  for (const [t] of sql.matchAll(/--[^\n]*|\/\*[\s\S]*?\*\/|\$(\w*)\$[\s\S]*?\$\1\$|'(?:[^']|'')*'|"(?:[^"]|"")*"|;|[^;'"$/-]+|[\s\S]/g)) {
    if (t === ";") fecha();
    else if (t.startsWith("--") || t.startsWith("/*")) {
      atual.texto += " ";
      atual.semTextos += " ";
    } else if (/^\$\w*\$[\s\S]/.test(t) || (t.startsWith("'") && t.length > 1)) {
      atual.corpos.push(t);
      atual.texto += t.startsWith("'") ? t : "''";
      atual.semTextos += "''";
    } else {
      atual.texto += t;
      atual.semTextos += t;
    }
  }
  fecha();
  return lista;
}

const ID = String.raw`(?:"[^"]+"|\w+)`;
const NOME = String.raw`(${ID}(?:\.${ID})?)`;
const re = (s: string) => new RegExp(s.replace(/NOME/g, NOME).replace(/ID/g, ID), "i");
/** Nome como o Postgres o entende: sem aspas vira minúscula; o esquema public é o padrão. */
const nome = (s: string) => (s.match(new RegExp(ID, "g")) ?? []).map((p) => (p.startsWith('"') ? p.slice(1, -1) : p.toLowerCase())).join(".").replace(/^public\./, "");
const papeisDe = (s: string) => s.toLowerCase().replace(/"/g, "").split(",").map((p) => p.trim());

/** O que está dentro do parêntese que abre em `inicio`. */
function parentese(s: string, inicio: number) {
  let nivel = 0;
  for (let i = inicio; i < s.length; i++) {
    if (s[i] === "(") nivel++;
    else if (s[i] === ")" && --nivel === 0) return s.slice(inicio + 1, i);
  }
  return s.slice(inicio + 1);
}
const condicao = (s: string, palavra: string) => {
  const m = s.match(new RegExp(`(?:^| )${palavra} ?\\(`, "i"));
  return m ? parentese(s, m.index! + m[0].length - 1) : undefined;
};

/** Aplica as migrações em memória, comando a comando, e devolve o que sobra no fim. */
function estadoFinal(sql: string) {
  const tabelas = new Map<string, boolean>(); // nome -> RLS ligado
  const politicas = new Map<string, Politica>();
  const funcoes = new Map<string, Funcao>();
  const naoReconhecidos: string[] = [];

  for (const { texto, semTextos, corpos } of comandos(sql)) {
    const duvida = () => naoReconhecidos.push(`forma não reconhecida: ${semTextos.slice(0, 90)}`);
    let m: RegExpMatchArray | null;
    // Regra de acesso montada dentro de função, de bloco DO ou de texto: esta leitura não sabe o resultado.
    if (corpos.some((c) => /\b(?:CREATE|ALTER|DROP) POLICY\b|ROW LEVEL SECURITY|\bGRANT\b|\bREVOKE\b|SECURITY DEFINER/i.test(c))) duvida();

    if ((m = semTextos.match(re("^CREATE TABLE (?:IF NOT EXISTS )?NOME")))) {
      if (!tabelas.has(nome(m[1]))) tabelas.set(nome(m[1]), false);
    } else if ((m = semTextos.match(re("^DROP TABLE (?:IF EXISTS )?NOME(?: CASCADE| RESTRICT)?$")))) {
      const tabela = nome(m[1]);
      tabelas.delete(tabela);
      for (const [chave, p] of politicas) if (p.tabela === tabela) politicas.delete(chave);
    } else if ((m = semTextos.match(re("^ALTER TABLE (?:IF EXISTS )?(?:ONLY )?NOME (.*)$")))) {
      const rls = [...m[2].matchAll(/\b(ENABLE|DISABLE) ROW LEVEL SECURITY/gi)];
      if (rls.length) tabelas.set(nome(m[1]), rls.every((r) => r[1].toUpperCase() === "ENABLE"));
      else if (!/^(?:ADD|DROP|ALTER) (?:COLUMN|CONSTRAINT)\b/i.test(m[2])) duvida();
    } else if ((m = texto.match(re("^CREATE POLICY (ID) ON NOME(.*)$")))) {
      const [resto, tabela] = [m[3], nome(m[2])];
      if (/^ AS RESTRICTIVE/i.test(resto)) duvida();
      politicas.set(`${tabela}/${nome(m[1])}`, {
        nome: nome(m[1]),
        tabela,
        acao: resto.match(/^(?: AS \w+)? FOR (\w+)/i)?.[1].toUpperCase() ?? "ALL",
        papeis: papeisDe(resto.match(/^(?: AS \w+)?(?: FOR \w+)? TO (.+?)(?= USING| WITH CHECK|$)/i)?.[1] ?? "public"),
        usando: condicao(resto, "USING"),
        checando: condicao(resto, "WITH CHECK"),
      });
    } else if ((m = texto.match(re("^ALTER POLICY (ID) ON NOME(.*)$")))) {
      const p = politicas.get(`${nome(m[2])}/${nome(m[1])}`);
      if (!p || /^ RENAME /i.test(m[3])) duvida();
      else {
        const papeis = m[3].match(/^ TO (.+?)(?= USING| WITH CHECK|$)/i)?.[1];
        if (papeis) p.papeis = papeisDe(papeis);
        p.usando = condicao(m[3], "USING") ?? p.usando;
        p.checando = condicao(m[3], "WITH CHECK") ?? p.checando;
      }
    } else if ((m = texto.match(re("^DROP POLICY (?:IF EXISTS )?(ID) ON NOME(?: CASCADE| RESTRICT)?$")))) politicas.delete(`${nome(m[2])}/${nome(m[1])}`);
    else if ((m = semTextos.match(re("^CREATE (OR REPLACE )?FUNCTION NOME ?(?=\\()")))) {
      const f = nome(m[2]);
      const args = parentese(semTextos, m[0].length).toLowerCase().replace(/ (?:default|=) [^,]+/g, "");
      const antes = funcoes.get(f);
      if (antes && antes.args !== args) duvida(); // duas versões com o mesmo nome: a permissão é de cada uma
      funcoes.set(f, {
        args,
        privilegio: /SECURITY DEFINER/i.test(semTextos),
        caminhoFixo: /SET search_path/i.test(semTextos),
        gatilho: /RETURNS TRIGGER/i.test(semTextos),
        // OR REPLACE mantém as permissões. Função nova nasce aberta, e no Supabase também a anon, à parte de PUBLIC.
        abertaA: antes && m[1] ? antes.abertaA : new Set(["public", "anon"]),
      });
    } else if ((m = semTextos.match(re("^ALTER FUNCTION NOME(?: ?\\([^)]*\\))? (.*)$")))) {
      const f = funcoes.get(nome(m[1]));
      const acao = m[2].match(/^(?:EXTERNAL )?SECURITY (DEFINER|INVOKER)$/i)?.[1];
      if (f && acao) f.privilegio = acao.toUpperCase() === "DEFINER";
      else if (f && /^SET search_path\b/i.test(m[2])) f.caminhoFixo = true;
      else duvida();
    } else if ((m = semTextos.match(re("^DROP FUNCTION (?:IF EXISTS )?NOME(?: ?\\([^)]*\\))?(?: CASCADE| RESTRICT)?$")))) funcoes.delete(nome(m[1]));
    else if ((m = semTextos.match(re("^(GRANT|REVOKE) (?:ALL|ALL PRIVILEGES|EXECUTE) ON FUNCTION NOME(?: ?\\([^)]*\\))? (?:TO|FROM) ([\\w, \"]+)$")))) {
      const f = funcoes.get(nome(m[2]));
      const papeis = papeisDe(m[3]);
      if (!f || papeis.some((p) => !["public", "anon", "authenticated", "service_role"].includes(p))) duvida();
      else for (const p of papeis.filter((x) => x === "public" || x === "anon")) f.abertaA[m[1].toUpperCase() === "GRANT" ? "add" : "delete"](p);
    } else if ((m = semTextos.match(re("^(?:GRANT|REVOKE) [\\w, ]+ ON (?:TABLE )?NOME (?:TO|FROM) [\\w, \"]+$")))) {
      if (!tabelas.has(nome(m[1]))) duvida(); // em tabela, quem decide é o RLS, que já é conferido
    } else if (!/^(?:INSERT INTO|UPDATE|COMMENT ON|CREATE (?:UNIQUE )?INDEX|DROP INDEX|CREATE TRIGGER|DROP TRIGGER|CREATE EXTENSION|DO|SELECT cron\.)\b/i.test(semTextos)) duvida();
  }
  return { tabelas, politicas: [...politicas.values()], funcoes, naoReconhecidos };
}

// ---------- Regras ----------
/** Partes da condição ligadas por AND. Com OR no nível de cima, devolve nada: uma ponta aberta abre tudo. */
function partesObrigatorias(condicaoSql: string): string[] {
  const s = condicaoSql.toLowerCase().replace(/\bpublic\./g, "").replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();
  const partes = [""];
  let nivel = 0;
  for (const t of s.match(/'(?:[^']|'')*'|\w+|[\s\S]/g) ?? []) {
    if (t === "(") nivel++;
    else if (t === ")") nivel--;
    if (nivel === 0 && t === "or") return [];
    if (nivel === 0 && t === "and") partes.push("");
    else partes[partes.length - 1] += t;
  }
  return partes.map((p) => p.trim());
}
function soDoDono(p: Politica): boolean {
  const aceitas = DONO[p.tabela] ? [DONO[p.tabela]] : DONO_PADRAO;
  const condicoes = [p.usando, p.checando].filter((c): c is string => c !== undefined);
  return condicoes.length > 0 && condicoes.every((c) => partesObrigatorias(c).some((parte) => aceitas.includes(parte)));
}

/** Tudo o que está aberto demais ou que a leitura não entendeu. Lista vazia: nada encontrado. */
function problemas(sql: string): string[] {
  const { tabelas, politicas, funcoes, naoReconhecidos } = estadoFinal(sql);
  const achados = [...naoReconhecidos];
  for (const [t, ligado] of tabelas) {
    if (!ligado) achados.push(`tabela sem RLS: ${t}`);
    if (!politicas.some((p) => p.tabela === t) && !TABELA_SEM_POLITICA.includes(t)) achados.push(`tabela sem política: ${t}`);
  }
  for (const p of politicas) {
    const onde = `${p.tabela}, "${p.nome}"`;
    const inclusaoNoCatalogo = CATALOGO.includes(p.tabela) && p.acao === "INSERT" && partesObrigatorias(p.checando ?? "").includes("auth.uid() is not null");
    if (p.acao !== "SELECT" && !soDoDono(p) && !inclusaoNoCatalogo) achados.push(`escrita sem dono: ${onde}`);
    if (!["SELECT", "ALL"].includes(p.acao) || soDoDono(p)) continue;
    if (LEITURA_DO_DONO.includes(p.tabela)) achados.push(`leitura além do dono: ${onde}`);
    if (LEITURA_LOGADA.includes(p.tabela) && p.papeis.join() !== "authenticated") achados.push(`leitura aberta a visitante: ${onde}`);
  }
  for (const [n, f] of funcoes) {
    if (!f.privilegio) continue;
    if (!f.caminhoFixo) achados.push(`função sem search_path fixo: ${n}`);
    if (f.abertaA.size && !f.gatilho && !(n in FUNCAO_ABERTA)) achados.push(`função aberta a ${[...f.abertaA].join(" e ")}: ${n}`);
  }
  return achados;
}

const PASTA = resolve(__dirname, "../../supabase/migrations");
const MIGRACOES = readdirSync(PASTA).filter((a) => a.endsWith(".sql")).sort().map((a) => readFileSync(resolve(PASTA, a), "utf8")).join("\n;\n");

describe("leitura das regras de acesso nas migrações (não prova o banco)", () => {
  it("achou as tabelas, as políticas e as funções", () => {
    const { tabelas, politicas, funcoes } = estadoFinal(MIGRACOES);
    expect([...tabelas.keys()]).toEqual(expect.arrayContaining(["vt_usuario", "vt_anuncio", "vt_veiculo", "vt_match_evento"]));
    expect(tabelas.size).toBeGreaterThanOrEqual(14);
    expect(politicas.length).toBeGreaterThanOrEqual(20);
    expect([...funcoes.values()].filter((f) => f.privilegio).length).toBeGreaterThanOrEqual(11);
    expect(politicas.filter((p) => p.tabela === "vt_usuario").map((p) => p.acao).sort()).toEqual(["INSERT", "SELECT", "UPDATE"]);
  });

  it("nas migrações de hoje, nada aberto demais e nada sem reconhecer", () => {
    expect(problemas(MIGRACOES)).toEqual([]);
  });

  it("cada exceção ainda é necessária", () => {
    const { tabelas, politicas, funcoes } = estadoFinal(MIGRACOES);
    for (const f of Object.keys(FUNCAO_ABERTA)) expect(funcoes.get(f)?.abertaA.size, f).toBeGreaterThan(0);
    for (const t of TABELA_SEM_POLITICA) expect(tabelas.has(t) && !politicas.some((p) => p.tabela === t), t).toBe(true);
    for (const t of CATALOGO) expect(politicas.some((p) => p.tabela === t && p.acao === "INSERT" && !soDoDono(p)), t).toBe(true);
  });
});

describe("uma migração insegura a mais reprova", () => {
  const F = "RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ select 1; $$;";
  it.each([
    // Os 7 casos que passavam calados
    ["política com nome sem aspas", "CREATE POLICY qa_aberta ON public.vt_anuncio FOR INSERT WITH CHECK (true);", "escrita sem dono: vt_anuncio"],
    ["ALTER POLICY", 'ALTER POLICY "Users can update own profile" ON public.vt_usuario USING (true);', "escrita sem dono: vt_usuario"],
    ["basta estar logado, numa tabela de dono", 'CREATE POLICY "qa" ON vt_anuncio FOR UPDATE USING (auth.uid() IS NOT NULL);', "escrita sem dono: vt_anuncio"],
    ["ALTER TABLE IF EXISTS", "ALTER TABLE IF EXISTS public.vt_anuncio DISABLE ROW LEVEL SECURITY;", "tabela sem RLS: vt_anuncio"],
    ["GRANT a anon", "GRANT EXECUTE ON FUNCTION public.vt_meu_painel() TO anon;", "função aberta a anon: vt_meu_painel"],
    ["REVOKE só de PUBLIC", `CREATE FUNCTION public.qa() ${F} REVOKE ALL ON FUNCTION public.qa() FROM PUBLIC;`, "função aberta a anon: qa"],
    ["ALTER FUNCTION com privilégio", "CREATE FUNCTION qa() RETURNS void LANGUAGE sql SET search_path = public AS $$ select 1; $$; ALTER FUNCTION qa() SECURITY DEFINER;", "função aberta a public e anon: qa"],
    // Os que já eram pegos
    ["escrita aberta", 'CREATE POLICY "qa" ON vt_anuncio FOR INSERT WITH CHECK (true);', "escrita sem dono: vt_anuncio"],
    ["RLS desligado", "ALTER TABLE vt_anuncio DISABLE ROW LEVEL SECURITY;", "tabela sem RLS: vt_anuncio"],
    ["tabela nova sem RLS", "CREATE TABLE vt_qa (id int);", "tabela sem RLS: vt_qa"],
    ["tabela nova entre aspas, sem RLS", 'CREATE TABLE "public"."vt_qa" (id int);', "tabela sem RLS: vt_qa"],
    ["função nova sem REVOKE", `CREATE FUNCTION qa() ${F}`, "função aberta a public e anon: qa"],
    ["perfil aberto", 'CREATE POLICY "qa" ON vt_usuario FOR SELECT USING (true);', "leitura além do dono: vt_usuario"],
    ["veículo aberto a visitante", 'CREATE POLICY "qa" ON vt_veiculo FOR SELECT TO anon USING (true);', "leitura aberta a visitante: vt_veiculo"],
    ["dono só num comentário", 'CREATE POLICY "qa" ON vt_anuncio FOR INSERT WITH CHECK (true /* auth.uid() = user_id */);', "escrita sem dono: vt_anuncio"],
    // Outros jeitos de abrir
    ["dono OU qualquer coisa", 'CREATE POLICY "qa" ON vt_anuncio FOR UPDATE USING (auth.uid() = user_id OR true);', "escrita sem dono: vt_anuncio"],
    ["dono E algo, OU qualquer coisa", 'CREATE POLICY "qa" ON vt_anuncio FOR UPDATE USING (auth.uid() = user_id AND ativo OR true);', "escrita sem dono: vt_anuncio"],
    ["trocar o dono ao salvar", 'CREATE POLICY "qa" ON vt_anuncio FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (true);', "escrita sem dono: vt_anuncio"],
    ["catálogo com alteração liberada", 'CREATE POLICY "qa" ON vt_localizacao FOR UPDATE USING (auth.uid() IS NOT NULL);', "escrita sem dono: vt_localizacao"],
    ["histórico do Match aberto", 'CREATE POLICY "qa" ON vt_match_evento FOR SELECT TO authenticated USING (true);', "leitura além do dono: vt_match_evento"],
    ["função sem search_path", "CREATE FUNCTION qa() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$ select 1; $$; REVOKE ALL ON FUNCTION qa() FROM PUBLIC, anon;", "função sem search_path fixo: qa"],
    ["ponto e vírgula dentro de corpo entre aspas", "CREATE FUNCTION qa() RETURNS void LANGUAGE sql AS 'select 1; select 2;' SECURITY DEFINER SET search_path = public;", "função aberta a public e anon: qa"],
    // O que a leitura não entende reprova por precaução
    ["visão nova", "CREATE VIEW vt_qa AS SELECT * FROM vt_usuario;", "forma não reconhecida: CREATE VIEW"],
    ["permissão em todas as funções", "GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon;", "forma não reconhecida: GRANT"],
    ["permissão padrão", "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon;", "forma não reconhecida: ALTER DEFAULT"],
    ["política trocada de nome", 'ALTER POLICY "Users can update own profile" ON vt_usuario RENAME TO qa;', "forma não reconhecida: ALTER POLICY"],
    ["regra montada num bloco DO", "DO $$ BEGIN EXECUTE 'ALTER TABLE vt_anuncio DISABLE ROW LEVEL SECURITY'; END $$;", "forma não reconhecida: DO"],
    ["duas funções com o mesmo nome", `CREATE FUNCTION vt_meu_painel(x int) ${F}`, "forma não reconhecida: CREATE FUNCTION"],
  ])("%s", (_, sql, esperado) => {
    expect(problemas(`${MIGRACOES}\n;\n${sql}`).join("\n")).toContain(esperado);
  });

  it.each([
    ["GRANT em tabela: quem decide é o RLS", "GRANT ALL ON vt_usuario TO anon;"],
    ["função fechada dos dois lados", `CREATE FUNCTION qa() ${F} REVOKE ALL ON FUNCTION qa() FROM PUBLIC; REVOKE ALL ON FUNCTION qa() FROM anon;`],
    ["política de dono escrita ao contrário", 'CREATE POLICY qa ON vt_anuncio FOR UPDATE USING (user_id = auth.uid() AND status = \'ATIVO\');'],
  ])("não reprova à toa: %s", (_, sql) => {
    expect(problemas(`${MIGRACOES}\n;\n${sql}`)).toEqual([]);
  });

  it("a ordem conta: o que é refeito ou apagado depois vale", () => {
    const e = estadoFinal(`
      CREATE TABLE public.a (id int); -- ALTER TABLE public.a ENABLE ROW LEVEL SECURITY;
      CREATE TABLE b (id int); ALTER TABLE b ENABLE ROW LEVEL SECURITY; DROP TABLE b;
      CREATE POLICY "x" ON public.a FOR SELECT USING (true); DROP POLICY IF EXISTS "x" ON public.a;
      CREATE FUNCTION public.f() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$ select 1; $$;
      REVOKE ALL ON FUNCTION public.f() FROM PUBLIC, anon; DROP FUNCTION public.f(); CREATE FUNCTION public.f() RETURNS void AS $$ $$;`);
    expect([...e.tabelas]).toEqual([["a", false]]);
    expect(e.politicas).toEqual([]);
    expect([...e.funcoes.get("f")!.abertaA]).toEqual(["public", "anon"]);
  });
});

/* Fim de regras-de-acesso.test.ts */
