-- Consulta de leitura (não é migration) · não testada em banco · depende da proposta p22-busca-posicao.sql.
-- Métricas da P22. Rodar só com acesso agregado (função SECURITY DEFINER ou service role). Parâmetros: :ini, :fim.

-- 1. Precisão@5 e MRR por versão do algoritmo (contato em até 7 dias da busca)
WITH b AS (
  SELECT id, versao, user_id, criado_em FROM vt_match_busca
  WHERE criado_em >= :ini AND criado_em < :fim AND n_resultados > 0
), c AS (
  SELECT b.id AS busca_id, b.versao, min(e.posicao) AS pos_1o_contato,
         count(*) FILTER (WHERE e.posicao <= 5) AS contatos_top5
  FROM b JOIN vt_match_evento e
    ON e.busca_id = b.id AND e.tipo = 'contato' AND e.criado_em < b.criado_em + interval '7 days'
  GROUP BY b.id, b.versao
)
SELECT b.versao,
       count(*)                                              AS buscas_com_resultado,
       round(coalesce(sum(c.contatos_top5), 0)::numeric / (5 * count(*)), 4) AS precisao_at_5,
       round(avg(coalesce(1.0 / c.pos_1o_contato, 0)), 4)    AS mrr
FROM b LEFT JOIN c ON c.busca_id = b.id
GROUP BY b.versao;

-- 2. CTR por posição (1 a 10): mostra o viés de posição
SELECT x.posicao,
       count(*) FILTER (WHERE x.tipo = 'exibido') AS exibidos,
       count(*) FILTER (WHERE x.tipo = 'contato') AS contatos,
       round(count(*) FILTER (WHERE x.tipo = 'contato')::numeric
             / nullif(count(*) FILTER (WHERE x.tipo = 'exibido'), 0), 4) AS ctr
FROM vt_match_evento x JOIN vt_match_busca b ON b.id = x.busca_id
WHERE b.criado_em >= :ini AND b.criado_em < :fim AND x.posicao <= 10
GROUP BY x.posicao ORDER BY x.posicao;

-- 3. Taxa de busca vazia por modo (sinal de falta de oferta)
SELECT modo, count(*) AS buscas,
       round(avg((n_resultados = 0)::int), 4) AS taxa_vazia
FROM vt_match_busca WHERE criado_em >= :ini AND criado_em < :fim
GROUP BY modo;

-- 4. Tempo até o contato (mediana, em minutos)
SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM e.criado_em - b.criado_em) / 60)
       AS mediana_min_ate_contato
FROM vt_match_busca b JOIN vt_match_evento e ON e.busca_id = b.id AND e.tipo = 'contato'
WHERE b.criado_em >= :ini AND b.criado_em < :fim;
