import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import config from "../../tailwind.config";

// C7: a letra de reserva ocupa o mesmo espaço da Poppins. Sem isso, o texto muda de tamanho quando a fonte chega
// e empurra a página. Só lê os arquivos: nos testes não há rede para a Poppins.
// Os valores foram medidos com a Poppins de verdade. Para mudar um deles, meça de novo o pulo das páginas e atualize aqui.
const MEDIDAS = { "Poppins reserva 400": 111.9, "Poppins reserva 500": 113.5, "Poppins reserva 600 700": 107.1, "Poppins reserva 2 600 700": 113.8 };

it("a letra de reserva tem a largura da Poppins", () => {
  const css = readFileSync("src/index.css", "utf8");
  const reservas = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]);
  const nomes = [...new Set(reservas.map((r) => r.match(/font-family:\s*("[^"]+")/)![1]))];

  const valor = (r: string, nome: string) => Number(r.match(new RegExp(`${nome}:\\s*([\\d.]+)%`))?.[1]);
  const chave = (r: string) => `${r.match(/font-family:\s*"([^"]+)"/)?.[1]} ${r.match(/font-weight:\s*([\d ]+)/)?.[1]}`;
  expect(Object.fromEntries(reservas.map((r) => [chave(r), valor(r, "size-adjust")]))).toEqual(MEDIDAS);
  for (const r of reservas) {
    expect(r, "vem do aparelho, sem baixar nada").toMatch(/src:\s*local\(/);
    expect(r).not.toContain("url(");
    // A altura da linha da Poppins (105, 35 e 10% do tamanho da letra) não muda com o ajuste da largura.
    for (const [medida, poppins] of [["ascent-override", 105], ["descent-override", 35], ["line-gap-override", 10]] as const) {
      expect(Math.abs((valor(r, medida) * valor(r, "size-adjust")) / 100 - poppins), `${medida} em ${r}`).toBeLessThan(0.2);
    }
  }
  // Logo depois da Poppins e antes das letras do sistema: fora dessa ordem, ela não é usada.
  const familias = config.theme.extend.fontFamily;
  for (const lista of [familias.heading, familias.body]) expect(lista.slice(0, 1 + nomes.length)).toEqual(["Poppins", ...nomes]);
});
