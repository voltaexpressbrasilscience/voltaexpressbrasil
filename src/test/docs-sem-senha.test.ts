import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Os roteiros são públicos: nenhum traz senha. Cada pessoa cria a sua, só para o ambiente local.
const linhas = (nome: string) => readFileSync(`docs/${nome}.md`, "utf8").split(/\r?\n/);
const vazio = (v: string) => /^`?\(retirada\)`?$/.test(v.trim());

/** Senhas escritas numa coluna "Senha", numa linha "| Senha | … |" ou logo depois de "Senha:". */
function senhas(texto: string[]) {
  const achadas: string[] = [];
  let coluna = -1;
  let depoisDoRotulo = false;
  for (const linha of texto) {
    const celulas = linha.trim().startsWith("|") ? linha.trim().split("|").slice(1, -1).map((c) => c.trim()) : null;
    if (!celulas) coluna = -1;
    else if (/^senha$/i.test(celulas[0])) achadas.push(celulas[1]);
    else if (celulas.some((c) => /^senha$/i.test(c))) coluna = celulas.findIndex((c) => /^senha$/i.test(c));
    else if (coluna >= 0 && !/^:?-+:?$/.test(celulas[0])) achadas.push(celulas[coluna]);

    if (/^\W*senha\W*$/i.test(linha) && !celulas) depoisDoRotulo = true;
    else if (depoisDoRotulo && linha.trim() && !linha.trim().startsWith("```")) {
      achadas.push(linha.trim());
      depoisDoRotulo = false;
    }
  }
  return achadas;
}

describe("roteiros de demonstração sem senha", () => {
  it("o leitor acha senha nos 3 formatos", () => {
    expect(senhas(["| Nome | Senha |", "|---|---|", "| Ana | abc |", "", "| Senha | def |", "", "Senha:", "", "```text", "ghi", "```"])).toEqual(["abc", "def", "ghi"]);
  });

  it.each([["DEMONSTRACAO", 4], ["DEMONSTRACAO-2", 8]])("%s: os campos de senha estão vazios", (nome, campos) => {
    const achadas = senhas(linhas(nome));
    expect(achadas.length).toBe(campos); // só números: um valor não pode sair no log
    expect(achadas.filter((s) => !vazio(s)).length).toBe(0);
  });

  it.each(["DEMONSTRACAO", "DEMONSTRACAO-2", "DEMONSTRACAO-V3"])("%s: pede que cada pessoa crie a própria senha", (nome) => {
    expect(/cada pessoa cria a própria senha/i.test(linhas(nome).join("\n"))).toBe(true); // sem mostrar o texto
  });
});
