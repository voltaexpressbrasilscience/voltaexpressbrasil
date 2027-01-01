/*
 * P-09 (C7): limite de peso das imagens. O logo aparece com 56 px de altura e o desenho da home
 * fica sob um degradê de 90%; arquivos maiores só atrasam o carregamento no celular.
 */
import { describe, it, expect } from "vitest";
import { statSync } from "node:fs";
import { resolve } from "node:path";

const kb = (arquivo: string) => statSync(resolve(__dirname, "../assets", arquivo)).size / 1024;

describe("peso das imagens", () => {
  it("o logo tem até 20 KB", () => expect(kb("logo-volta-express.webp")).toBeLessThanOrEqual(20));
  it("o desenho da home tem até 4 KB", () => expect(kb("desenho-topo.svg")).toBeLessThanOrEqual(4));
  it("o desenho da home no celular tem até 4 KB", () => expect(kb("desenho-topo-celular.svg")).toBeLessThanOrEqual(4));
});
