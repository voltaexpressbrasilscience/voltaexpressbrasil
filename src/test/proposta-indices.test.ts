/*
 * P-10 (C7): a proposta de índices do match é segura de rodar.
 * Só cria índice (IF NOT EXISTS), não apaga nem altera dado, e não está em supabase/migrations.
 */
import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const arquivo = resolve(__dirname, "../../docs/sql/propostas/p10-indices-match.sql");
const sql = readFileSync(arquivo, "utf8");
const semComentarios = sql
  .split(/\r?\n/)
  .filter((linha) => !linha.trim().startsWith("--"))
  .join("\n");

describe("proposta de índices do match", () => {
  it.each([
    "idx_vt_carroceria_veiculo",
    "idx_vt_anuncio_veiculo_tipo_inicio",
    "idx_vt_anuncio_origem",
    "idx_vt_anuncio_destino",
    "idx_vt_anuncio_mercadoria",
  ])("cria %s só se ainda não existe", (indice) => {
    expect(semComentarios).toContain(`CREATE INDEX IF NOT EXISTS ${indice}`);
  });

  it("não apaga nem altera nada fora dos comentários", () => {
    expect(semComentarios).not.toMatch(/\b(DROP|DELETE|UPDATE|INSERT|ALTER|TRUNCATE|GRANT|REVOKE)\b/i);
  });

  it("é proposta: não está entre as migrações", () => {
    const migracoes = resolve(__dirname, "../../supabase/migrations");
    expect(existsSync(migracoes)).toBe(true);
    for (const nome of readdirSync(migracoes)) {
      expect(readFileSync(resolve(migracoes, nome), "utf8")).not.toContain("idx_vt_anuncio_veiculo_tipo_inicio");
    }
  });
});
