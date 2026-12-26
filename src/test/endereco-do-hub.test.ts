import { describe, expect, it } from "vitest";
import { LINKS } from "@/lib/links";

/* O Hub antigo sai do ar: os 3 links do rodapé e da home precisam levar ao Hub novo. */
describe("endereço do Hub", () => {
  it("os 3 links usam o Hub novo", () => {
    for (const url of [LINKS.hub, LINKS.hubPesquisa, LINKS.hubExplicacoes]) {
      expect(url.startsWith("https://voltaexpressbrasilscience.github.io/voltaexpressbrasilhub/")).toBe(true);
    }
  });
  it("Pesquisa e Explicações levam à seção certa", () => {
    expect(new URL(LINKS.hubPesquisa).hash).toBe("#/pesquisa");
    expect(new URL(LINKS.hubExplicacoes).hash).toBe("#/explicacoes");
  });
});
