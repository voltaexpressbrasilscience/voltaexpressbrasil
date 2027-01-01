// C12 (documentação honesta): no docs/MVP.md, "Atende" exige a prova já na main. Só lê o arquivo.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const mvp = readFileSync(resolve(process.cwd(), "docs/MVP.md"), "utf8");
const criterios = [...mvp.matchAll(/^\| (C\d+) \| [^|]+ \| ([^|]+) \| ([^|]+) \|\r?$/gm)].map(([, codigo, situacao, prova]) => ({
  codigo,
  situacao,
  prova,
}));

describe("docs/MVP.md", () => {
  it("tem os 12 critérios, e o resumo bate com a tabela", () => {
    expect(criterios.map((c) => c.codigo)).toEqual(Array.from({ length: 12 }, (_, i) => `C${i + 1}`));
    for (const c of criterios) expect(["Atende", "Parcial", "Não atende"], c.codigo).toContain(c.situacao);
    const resumo = Number(mvp.match(/\*\*Resumo:\*\* (\d+) de 12/)?.[1]);
    expect(resumo).toBe(criterios.filter((c) => c.situacao === "Atende").length);
  });

  it('só diz "Atende" quando a prova cita a main', () => {
    const semProva = criterios.filter((c) => c.situacao === "Atende" && !/já na `main`/.test(c.prova));
    expect(semProva.map((c) => c.codigo)).toEqual([]);
  });
});
