-- P-10 · Proposta de índices para o match — Volta Express
-- NÃO TESTADO EM BANCO (escrito e revisado só por leitura das migrações).
-- PROPOSTA: este arquivo NÃO é uma migração e não roda sozinho. Só o responsável aplica, primeiro no dev.
-- Quando aprovado, o bloco 2 vira uma migração em supabase/migrations com a data do dia.
-- Rode no SQL Editor, um bloco por vez. Nenhum bloco devolve dado pessoal: só planos de consulta e nomes de índices.
--
-- Por que estes índices: o Postgres não cria índice para chave estrangeira sozinho.
-- O match (vt_match_veiculos e vt_match_cargas, migração m3_match_v3) faz 2 buscas por chave sem índice:
--   a) a carroceria de cada veículo:  LEFT JOIN LATERAL (... FROM vt_carroceria c WHERE c.veiculo_id = v.id LIMIT 1)
--      (a política de RLS de vt_carroceria também filtra por veiculo_id);
--   b) a viagem anterior do mesmo veículo (o "retorno"):
--      WHERE i.veiculo_id = a.veiculo_id AND i.tipo_anuncio = 'V' AND i.data_disponivel_inicio <= ...
-- Sem índice, as duas leem a tabela inteira a cada anúncio do resultado. Com volume, isso cresce ao quadrado.
--
-- Já existem (não repetir): vt_anuncio(status), (tipo_anuncio), (user_id), GIST(rota),
-- (tipo_anuncio, data_disponivel_fim) WHERE status = 'ATIVO'; vt_localizacao GIST(ponto).
--
-- Fora desta proposta: o corredor segmentado (coluna de rota simplificada para o pré-filtro).
-- Ele muda a função do match e precisa dos 11 casos do bloco 3 da demonstração rodando num banco de verdade.

-- 1. ANTES: plano das 2 buscas (rode e guarde o resultado para comparar com o bloco 4)
EXPLAIN (ANALYZE, BUFFERS)
SELECT c.tipo_carroceria
FROM vt_veiculo v
LEFT JOIN LATERAL (
  SELECT c.tipo_carroceria FROM vt_carroceria c WHERE c.veiculo_id = v.id LIMIT 1
) c ON true;

EXPLAIN (ANALYZE, BUFFERS)
SELECT a.id
FROM vt_anuncio a
WHERE a.tipo_anuncio = 'V' AND a.status = 'ATIVO'
  AND EXISTS (
    SELECT 1 FROM vt_anuncio i
    WHERE i.veiculo_id = a.veiculo_id
      AND i.id <> a.id
      AND i.tipo_anuncio = 'V'
      AND i.data_disponivel_inicio <= a.data_disponivel_inicio
  );

-- 2. Os índices (IF NOT EXISTS: rodar de novo não faz nada)
-- As tabelas hoje são pequenas: a trava de escrita da criação dura menos de 1 segundo. [A CONFIRMAR no dev]
CREATE INDEX IF NOT EXISTS idx_vt_carroceria_veiculo
  ON public.vt_carroceria (veiculo_id);

CREATE INDEX IF NOT EXISTS idx_vt_anuncio_veiculo_tipo_inicio
  ON public.vt_anuncio (veiculo_id, tipo_anuncio, data_disponivel_inicio);

-- Chaves estrangeiras de vt_anuncio sem índice: deixam rápido apagar uma localização ou mercadoria
-- (o Postgres confere se algum anúncio aponta para ela) e as telas que filtram por elas.
CREATE INDEX IF NOT EXISTS idx_vt_anuncio_origem    ON public.vt_anuncio (origem_id);
CREATE INDEX IF NOT EXISTS idx_vt_anuncio_destino   ON public.vt_anuncio (destino_id);
CREATE INDEX IF NOT EXISTS idx_vt_anuncio_mercadoria ON public.vt_anuncio (mercadoria_id);

-- 3. Conferir (esperado: as 5 linhas)
SELECT indexname, tablename
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN ('idx_vt_carroceria_veiculo', 'idx_vt_anuncio_veiculo_tipo_inicio',
                    'idx_vt_anuncio_origem', 'idx_vt_anuncio_destino', 'idx_vt_anuncio_mercadoria')
ORDER BY indexname;

-- 4. DEPOIS: rode de novo as 2 consultas do bloco 1 e compare.
-- Esperado: "Index Scan" ou "Index Only Scan" com idx_vt_carroceria_veiculo e idx_vt_anuncio_veiculo_tipo_inicio.
-- Com poucos dados, o Postgres pode preferir ler a tabela inteira mesmo com o índice. Isso é normal.
-- A meta do plano (p95 ≤ 150 ms com 10 mil anúncios fictícios) se mede no dev, com os dados da demonstração.

-- 5. Desfazer, se algo der errado (cada linha apaga só o índice; nenhum dado se perde)
-- DROP INDEX IF EXISTS public.idx_vt_carroceria_veiculo;
-- DROP INDEX IF EXISTS public.idx_vt_anuncio_veiculo_tipo_inicio;
-- DROP INDEX IF EXISTS public.idx_vt_anuncio_origem;
-- DROP INDEX IF EXISTS public.idx_vt_anuncio_destino;
-- DROP INDEX IF EXISTS public.idx_vt_anuncio_mercadoria;
