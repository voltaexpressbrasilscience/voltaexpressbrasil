import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import config from "../../tailwind.config";

// C7: a letra de reserva ocupa o mesmo espaço da Poppins. Sem isso, o texto muda de tamanho quando a fonte chega
// e empurra a página. Só lê os arquivos: nos testes não há rede para a Poppins.
it("a letra de reserva tem a largura da Poppins", () => {
  const css = readFileSync("src/index.css", "utf8");
  const reservas = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]);
  const nomes = [...new Set(reservas.map((r) => r.match(/font-family:\s*("[^"]+")/)![1]))];

  expect(reservas, "normal, médio, negrito do Windows e do iPhone, negrito do Android").toHaveLength(4);
  for (const r of reservas) {
    expect(r, "vem do aparelho, sem baixar nada").toMatch(/src:\s*local\(/);
    expect(r).not.toContain("url(");
    for (const medida of ["size-adjust", "ascent-override", "descent-override", "line-gap-override"]) expect(r).toContain(`${medida}:`);
  }
  // Logo depois da Poppins e antes das letras do sistema: fora dessa ordem, ela não é usada.
  const familias = config.theme.extend.fontFamily;
  for (const lista of [familias.heading, familias.body]) expect(lista.slice(0, 1 + nomes.length)).toEqual(["Poppins", ...nomes]);
});
