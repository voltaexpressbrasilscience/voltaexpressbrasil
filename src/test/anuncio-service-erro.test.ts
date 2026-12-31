/*
 * anuncio-service-erro.test.ts — falha nas tabelas auxiliares vira erro da busca (P-06).
 * Sem cidade, veículo ou anunciante, o card fica vazio e engana: buscarAnuncios precisa rejeitar,
 * para a tela mostrar o aviso com "Tentar de novo" em vez de uma lista com cards vazios.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

type Resposta = { data: unknown; error: unknown };

const banco = vi.hoisted(() => ({
  respostas: {} as Record<string, { data: unknown; error: unknown }>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = (tabela: string) => {
    const r = () => banco.respostas[tabela] ?? { data: [], error: null };
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "gte", "gt", "order", "limit", "in"]) q[m] = () => q;
    q.then = (ok: (v: Resposta) => unknown, falhou?: (e: unknown) => unknown) => Promise.resolve(r()).then(ok, falhou);
    return q;
  };
  return {
    supabase: {
      from: (tabela: string) => consulta(tabela),
      rpc: (nome: string) => Promise.resolve(banco.respostas[nome] ?? { data: [], error: null }),
    },
  };
});

import { buscarAnuncios } from "@/lib/anuncio-service";

const ANUNCIO = {
  id: "a1",
  tipo_anuncio: "V",
  origem_id: "l1",
  destino_id: "l2",
  veiculo_id: "v1",
  mercadoria_id: null,
  user_id: "u1",
  status: "ATIVO",
  data_disponivel_inicio: "2026-12-10",
  data_disponivel_fim: "2026-12-20",
  created_at: "2026-12-01T12:00:00Z",
};

const tudoCerto = () => {
  banco.respostas = {
    vt_anuncio: { data: [ANUNCIO], error: null },
    vt_localizacao: {
      data: [
        { id: "l1", cidade: "Juiz de Fora", estado: "MG" },
        { id: "l2", cidade: "São Paulo", estado: "SP" },
      ],
      error: null,
    },
    vt_veiculo: { data: [{ id: "v1", tipo_veiculo: "Carreta" }], error: null },
    vt_carroceria: { data: [], error: null },
    vt_anunciantes: { data: [{ user_id: "u1", nome: "Transportes Serra" }], error: null },
  };
};

describe("buscarAnuncios com falha nas tabelas auxiliares", () => {
  beforeEach(tudoCerto);

  it("com tudo certo, devolve o anúncio com a cidade preenchida", async () => {
    const [a] = await buscarAnuncios();
    expect(a.origem_cidade).toBe("Juiz de Fora");
    expect(a.destino_cidade).toBe("São Paulo");
  });

  it.each([
    ["vt_localizacao", "cidades"],
    ["vt_veiculo", "veículos"],
    ["vt_carroceria", "carrocerias"],
    ["vt_anunciantes", "anunciantes"],
  ])("erro em %s (%s) rejeita a busca, sem card vazio", async (tabela) => {
    const erro = new Error(`falha em ${tabela}`);
    banco.respostas[tabela] = { data: null, error: erro };
    await expect(buscarAnuncios()).rejects.toBe(erro);
  });

  it("erro na tabela principal também rejeita", async () => {
    const erro = new Error("falha em vt_anuncio");
    banco.respostas.vt_anuncio = { data: null, error: erro };
    await expect(buscarAnuncios()).rejects.toBe(erro);
  });
});

/* Fim de anuncio-service-erro.test.ts */
