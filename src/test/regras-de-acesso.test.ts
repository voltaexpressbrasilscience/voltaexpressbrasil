/*
 * regras-de-acesso.test.ts — lê supabase/migrations na ordem e confere o estado final das regras de acesso (C9):
 * toda tabela com RLS, política de escrita ligada à pessoa logada, perfil só para o dono e função com privilégio fechada.
 * É leitura de arquivo: não substitui o teste no banco, que pode ter recebido algo fora das migrações.
 */
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface Politica { tabela: string; acao: string; papeis: string; regra: string }
interface Funcao { cabecalho: string; revogada: boolean }

/** Aplica as migrações em memória, comando a comando, e devolve o que sobra no fim. */
function estadoFinal(sql: string) {
  const tabelas = new Map<string, boolean>(); // nome -> RLS ligado
  const politicas = new Map<string, Politica>();
  const funcoes = new Map<string, Funcao>();
  const limpo = sql
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\n]*/g, " ")
    .replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, "''") // o corpo das funções não interessa aqui
    .replace(/\s+/g, " ");
  for (const comando of limpo.split(";").map((c) => c.trim())) {
    let m: RegExpMatchArray | null;
    if ((m = comando.match(/^CREATE TABLE (?:IF NOT EXISTS )?(?:public\.)?(\w+)/i))) {
      if (!tabelas.has(m[1])) tabelas.set(m[1], false);
    } else if ((m = comando.match(/^DROP TABLE (?:IF EXISTS )?(?:public\.)?(\w+)/i))) tabelas.delete(m[1]);
    else if ((m = comando.match(/^ALTER TABLE (?:ONLY )?(?:public\.)?(\w+) (ENABLE|DISABLE) ROW LEVEL SECURITY/i))) {
      tabelas.set(m[1], m[2].toUpperCase() === "ENABLE");
    } else if ((m = comando.match(/^CREATE POLICY "([^"]+)" ON (?:public\.)?([\w.]+)(.*)$/i))) {
      const resto = m[3];
      politicas.set(`${m[2]}/${m[1]}`, {
        tabela: m[2],
        acao: resto.match(/ FOR (\w+)/i)?.[1].toUpperCase() ?? "ALL",
        papeis: resto.match(/ TO ([\w, ]+?)(?= USING| WITH|$)/i)?.[1] ?? "public",
        regra: resto.slice(resto.search(/ (USING|WITH CHECK) ?\(/i)),
      });
    } else if ((m = comando.match(/^DROP POLICY (?:IF EXISTS )?"([^"]+)" ON (?:public\.)?([\w.]+)/i))) politicas.delete(`${m[2]}/${m[1]}`);
    else if ((m = comando.match(/^CREATE (?:OR REPLACE )?FUNCTION (?:public\.)?(\w+)/i))) {
      // OR REPLACE mantém as permissões; criar de novo depois de um DROP volta ao padrão, aberto a todos.
      funcoes.set(m[1], { cabecalho: comando, revogada: /OR REPLACE/i.test(comando) && !!funcoes.get(m[1])?.revogada });
    } else if ((m = comando.match(/^DROP FUNCTION (?:IF EXISTS )?(?:public\.)?(\w+)/i))) funcoes.delete(m[1]);
    else if ((m = comando.match(/^REVOKE (?:ALL|EXECUTE).* ON FUNCTION (?:public\.)?(\w+).* FROM ([\w, ]+)$/i)) && /\bpublic\b/i.test(m[2])) {
      const f = funcoes.get(m[1]);
      if (f) f.revogada = true;
    }
  }
  return { tabelas, politicas: [...politicas.values()], funcoes };
}

const PASTA = resolve(__dirname, "../../supabase/migrations");
const arquivos = readdirSync(PASTA).filter((a) => a.endsWith(".sql")).sort();
const { tabelas, politicas, funcoes } = estadoFinal(arquivos.map((a) => readFileSync(resolve(PASTA, a), "utf8")).join("\n;\n"));
const privilegiadas = [...funcoes].filter(([, f]) => /SECURITY DEFINER/i.test(f.cabecalho));

describe("regras de acesso nas migrações", () => {
  it("a leitura achou as tabelas, as políticas e as funções", () => {
    expect([...tabelas.keys()]).toEqual(expect.arrayContaining(["vt_usuario", "vt_anuncio", "vt_veiculo", "vt_match_evento"]));
    expect(tabelas.size).toBeGreaterThanOrEqual(14);
    expect(politicas.length).toBeGreaterThanOrEqual(20);
    expect(privilegiadas.length).toBeGreaterThanOrEqual(11);
  });

  it("toda tabela tem o RLS ligado", () => {
    expect([...tabelas].filter(([, ligado]) => !ligado).map(([t]) => t)).toEqual([]);
  });

  it("tabela sem política nenhuma, só a do cache de rotas, que é de uso interno", () => {
    expect([...tabelas.keys()].filter((t) => !politicas.some((p) => p.tabela === t))).toEqual(["vt_rota_cache"]);
  });

  it("toda política de escrita depende da pessoa logada", () => {
    expect(politicas.filter((p) => p.acao !== "SELECT" && !/auth\.uid\(\)/i.test(p.regra))).toEqual([]);
  });

  it("o perfil só é lido e alterado pelo dono", () => {
    const perfil = politicas.filter((p) => p.tabela === "vt_usuario");
    expect(perfil.map((p) => p.acao).sort()).toEqual(["INSERT", "SELECT", "UPDATE"]);
    for (const p of perfil) expect(p.regra).toMatch(/auth\.uid\(\) = user_id/i);
  });

  it("veículo e carroceria não têm leitura aberta a visitante", () => {
    const leitura = politicas.filter((p) => ["vt_veiculo", "vt_carroceria"].includes(p.tabela) && ["SELECT", "ALL"].includes(p.acao));
    expect(leitura.length).toBeGreaterThan(0);
    expect(leitura.filter((p) => p.papeis.trim() !== "authenticated" && !/auth\.uid\(\)/i.test(p.regra))).toEqual([]);
  });

  it("toda função com privilégio fixa o search_path", () => {
    expect(privilegiadas.filter(([, f]) => !/SET search_path/i.test(f.cabecalho)).map(([n]) => n)).toEqual([]);
  });

  it("função com privilégio é fechada ao público; as de gatilho e a do agendamento ficam de fora", () => {
    const FORA = ["expire_anuncios"]; // rotina do agendamento
    const abertas = privilegiadas.filter(([n, f]) => !f.revogada && !/RETURNS TRIGGER/i.test(f.cabecalho) && !FORA.includes(n));
    expect(abertas.map(([n]) => n)).toEqual([]);
  });

  it("o leitor acompanha a ordem: o que é refeito ou apagado depois vale", () => {
    const e = estadoFinal(`
      CREATE TABLE public.a (id int); -- ALTER TABLE public.a ENABLE ROW LEVEL SECURITY;
      CREATE TABLE b (id int); ALTER TABLE b ENABLE ROW LEVEL SECURITY; DROP TABLE b;
      CREATE POLICY "x" ON public.a FOR SELECT USING (true); DROP POLICY IF EXISTS "x" ON public.a;
      CREATE FUNCTION public.f() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$ select 1; $$;
      REVOKE ALL ON FUNCTION public.f() FROM PUBLIC; DROP FUNCTION public.f(); CREATE FUNCTION public.f() RETURNS void AS $$ $$;`);
    expect([...e.tabelas]).toEqual([["a", false]]);
    expect(e.politicas).toEqual([]);
    expect(e.funcoes.get("f")!.revogada).toBe(false);
  });
});

/* Fim de regras-de-acesso.test.ts */
