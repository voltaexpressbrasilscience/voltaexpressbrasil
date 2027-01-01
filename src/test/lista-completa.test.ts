/*
 * lista-completa.test.ts — a busca traz todos os anúncios ativos, e não só os 200 mais novos.
 * O banco simulado respeita filtro por id, ordem e limite, e anota o tamanho de cada pedido.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Linha = Record<string, unknown> & { id: string; created_at: string };

const banco = vi.hoisted(() => ({
  anuncios: [] as Linha[],
  pedidos: [] as { tabela: string; codigos: number }[],
  falhaNoPedido: 0,
  falhaNasCidades: 0,
  teto: Infinity,
  aoPedir: (_n: number) => {},
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = (tabela: string) => {
    let depois = "";
    let coluna = "";
    let desc = false;
    let limite = Infinity;
    let codigos: string[] = [];
    const responder = () => {
      banco.pedidos.push({ tabela, codigos: codigos.length });
      const cidades = banco.pedidos.filter((p) => p.tabela === "vt_localizacao").length;
      if (tabela === "vt_localizacao" && cidades === banco.falhaNasCidades) return { data: null, error: new Error("cidades caíram") };
      if (tabela === "vt_localizacao") return { data: codigos.map((id) => ({ id, cidade: `Cidade ${id}`, estado: "MG" })), error: null };
      if (tabela !== "vt_anuncio") return { data: [], error: null };
      const n = banco.pedidos.filter((p) => p.tabela === "vt_anuncio").length;
      if (n === banco.falhaNoPedido) return { data: null, error: new Error("caiu no meio") };
      const linhas = banco.anuncios
        .filter((a) => a.id > depois)
        .sort((a, b) => (String(a[coluna]) < String(b[coluna]) ? -1 : 1) * (desc ? -1 : 1))
        .slice(0, Math.min(limite, banco.teto));
      banco.aoPedir(n);
      return { data: linhas, error: null };
    };
    const q = {
      select: () => q,
      eq: () => q,
      gte: () => q,
      gt: (_c: string, v: string) => ((depois = v), q),
      in: (_c: string, v: string[]) => ((codigos = v), q),
      order: (c: string, o?: { ascending: boolean }) => ((coluna = c), (desc = o?.ascending === false), q),
      limit: (n: number) => ((limite = n), q),
      then: (ok: (v: unknown) => unknown, falhou?: (e: unknown) => unknown) => Promise.resolve(responder()).then(ok, falhou),
    };
    return q;
  };
  return { supabase: { from: consulta, rpc: () => Promise.resolve({ data: [], error: null }) } };
});

import { buscarAnuncios } from "@/lib/anuncio-service";

/* O anúncio 0 é o mais antigo; o id não segue a data, como nos ids sorteados do banco. */
const criar = (i: number): Linha => ({
  id: String((i * 7919) % 100003).padStart(6, "0"),
  tipo_anuncio: "C",
  origem_id: `o${i}`,
  destino_id: `d${i}`,
  veiculo_id: null,
  mercadoria_id: null,
  user_id: "u1",
  status: "ATIVO",
  created_at: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString(),
});

beforeEach(() => {
  banco.pedidos = [];
  banco.falhaNoPedido = 0;
  banco.falhaNasCidades = 0;
  banco.teto = Infinity;
  banco.aoPedir = () => {};
});

const pedidosDe = (tabela: string) => banco.pedidos.filter((p) => p.tabela === tabela);

describe("buscarAnuncios sem limite", () => {
  it.each([0, 1, 199, 200, 201, 450])("com %i anúncios, traz todos, uma vez cada um, com a cidade", async (total) => {
    banco.anuncios = Array.from({ length: total }, (_, i) => criar(i));
    const lista = await buscarAnuncios();
    expect(new Set(lista.map((a) => a.id)).size).toBe(total);
    expect(lista).toHaveLength(total);
    expect(lista.every((a) => a.origem_cidade.startsWith("Cidade o") && a.destino_cidade.startsWith("Cidade d"))).toBe(true);
  });

  it("nenhum pedido leva mais de 200 códigos no endereço", async () => {
    banco.anuncios = Array.from({ length: 450 }, (_, i) => criar(i));
    await buscarAnuncios();
    expect(Math.max(...pedidosDe("vt_localizacao").map((p) => p.codigos))).toBe(200);
  });

  it("anúncio que sai no meio da busca não faz outro sumir", async () => {
    banco.anuncios = Array.from({ length: 401 }, (_, i) => criar(i));
    const ordenados = banco.anuncios.map((a) => a.id).sort();
    banco.aoPedir = (n) => {
      if (n === 1) banco.anuncios = banco.anuncios.filter((a) => a.id !== ordenados[0]);
    };
    const ids = new Set((await buscarAnuncios()).map((a) => a.id));
    expect(ordenados.slice(1).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("se o servidor entregar menos por vez do que foi pedido, ainda traz todos", async () => {
    banco.teto = 50;
    banco.anuncios = Array.from({ length: 201 }, (_, i) => criar(i));
    expect(await buscarAnuncios()).toHaveLength(201);
  });

  it("se as cidades de um bloco falharem, a busca falha: não some com esse bloco", async () => {
    banco.anuncios = Array.from({ length: 201 }, (_, i) => criar(i));
    banco.falhaNasCidades = 2;
    await expect(buscarAnuncios()).rejects.toThrow("cidades caíram");
  });

  it("se uma parte falhar, a busca falha: não mostra lista pela metade", async () => {
    banco.anuncios = Array.from({ length: 401 }, (_, i) => criar(i));
    banco.falhaNoPedido = 2;
    await expect(buscarAnuncios()).rejects.toThrow("caiu no meio");
  });
});

describe("buscarAnuncios com limite (home)", () => {
  it("pede só os mais novos, num pedido só", async () => {
    banco.anuncios = Array.from({ length: 201 }, (_, i) => criar(i));
    const lista = await buscarAnuncios(3);
    expect(lista.map((a) => a.id)).toEqual([200, 199, 198].map((i) => criar(i).id));
    expect(pedidosDe("vt_anuncio")).toHaveLength(1);
  });
});

/* Fim de lista-completa.test.ts */
