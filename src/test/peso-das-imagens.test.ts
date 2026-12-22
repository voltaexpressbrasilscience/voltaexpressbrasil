/*
 * P-09 (C7): limite de peso das imagens. O logo aparece com 56 px de altura e a foto da home
 * fica sob um degradê de 90%; arquivos maiores só atrasam o carregamento no celular.
 */
import { describe, it, expect } from "vitest";
import { statSync } from "node:fs";
import { resolve } from "node:path";

const kb = (arquivo: string) => statSync(resolve(__dirname, "../assets", arquivo)).size / 1024;

describe("peso das imagens", () => {
  it("o logo tem até 20 KB", () => expect(kb("logo-volta-express.webp")).toBeLessThanOrEqual(20));
  it("a foto da home tem até 150 KB", () => expect(kb("hero-bg.webp")).toBeLessThanOrEqual(150));
  it("a foto da home no celular tem até 45 KB", () => expect(kb("hero-bg-celular.webp")).toBeLessThanOrEqual(45));
});
