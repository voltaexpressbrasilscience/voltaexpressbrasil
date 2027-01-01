// C12 (documentação honesta): no docs/MVP.md, "Atende" exige a prova já na main, com data e comando. Só lê o arquivo.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const mvp = readFileSync(resolve(process.cwd(), "docs/MVP.md"), "utf8");
const criterios = [...mvp.matchAll(/^\| (C\d+) \| [^|]+ \| ([^|]+) \| ([^|]+) \|\r?$/gm)].map(([, codigo, situacao, prova]) => ({
  codigo,
  situacao,
  prova,
}));

/** O que falta na prova de um critério que diz "Atende". O combinado: já na `main`, a data dd/mm/aaaa e o comando ou a execução entre crases. */
const faltaNaProva = (prova: string) => {
  const falta: string[] = [];
  if (!/já na `main`/.test(prova) || /\b(não|nem|falta\w*)\b[^.;]*`main`/i.test(prova)) falta.push("main");
  if (!/\b\d{2}\/\d{2}\/\d{4}\b/.test(prova)) falta.push("data");
  if (!/`(?!main`)[^`]+`/.test(prova)) falta.push("comando");
  return falta;
};

describe("docs/MVP.md", () => {
  it("tem os 12 critérios, e o resumo bate com a tabela", () => {
    expect(criterios.map((c) => c.codigo)).toEqual(Array.from({ length: 12 }, (_, i) => `C${i + 1}`));
    for (const c of criterios) expect(["Atende", "Parcial", "Não atende"], c.codigo).toContain(c.situacao);
    const resumo = Number(mvp.match(/\*\*Resumo:\*\* (\d+) de 12/)?.[1]);
    expect(resumo).toBe(criterios.filter((c) => c.situacao === "Atende").length);
  });

  it('só diz "Atende" com a prova completa', () => {
    const incompletos = criterios.filter((c) => c.situacao === "Atende").map((c) => ({ codigo: c.codigo, falta: faltaNaProva(c.prova) }));
    expect(incompletos.filter((c) => c.falta.length)).toEqual([]);
  });

  // Hoje nenhum critério diz "Atende": a regra se prova com exemplos.
  it.each([
    ["já na `main`, em 05/01/2027: `npm run e2e`, 144 passaram", []],
    ["já na `main`", ["data", "comando"]],
    ["já na `main`, em 05/01/2027", ["comando"]],
    ["já na `main`: `npm run e2e` passou", ["data"]],
    ["ainda não está já na `main`; em 05/01/2027, `npm run e2e` passou", ["main"]],
    ["em 05/01/2027, `npm run e2e` passou; falta entrar na `main`", ["main"]],
    ["a seção acima", ["main", "data", "comando"]],
  ])("prova %j: falta %j", (prova, falta) => {
    expect(faltaNaProva(prova)).toEqual(falta);
  });
});
