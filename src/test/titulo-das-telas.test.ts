import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// C8: quem usa leitor de tela pula de título em título. O título do cartão é um h3, então Entrar, Criar conta e as
// 2 telas de senha ficavam sem o título principal (h1).
it.each(readdirSync("src/pages").filter((f) => f.endsWith(".tsx")))("%s tem 1 título principal", (arquivo) => {
  const codigo = readFileSync(`src/pages/${arquivo}`, "utf8");
  expect(codigo.match(/<h1[\s>]/g) ?? [], arquivo).toHaveLength(1);
});
