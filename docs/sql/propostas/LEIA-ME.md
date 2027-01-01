# Propostas de schema

Nome: `p<NN>-<assunto>.sql`, com o número do item do plano. Os arquivos numerados em `docs/sql/` (00 a 07) são roteiros de uso; as propostas ficam só aqui, para não haver dois números iguais.

SQL que ainda **não** é migration: espera o ok do responsável. Nenhum arquivo daqui foi testado em banco.

| Arquivo | O que faz | Depois do ok |
|---|---|---|
| `p22-busca-posicao.sql` | Cria `vt_match_busca` e grava `busca_id` e `posicao` em `vt_match_evento` e no contato (`vt_registrar_interesse`, parâmetros novos opcionais) | Vira migration, regenera `types.ts` e o front passa a enviar a busca e a posição |
| `p10-indices-match.sql` | Índices de apoio ao match: `vt_carroceria(veiculo_id)`, `vt_anuncio(veiculo_id, tipo_anuncio, data_disponivel_inicio)` e as 3 FKs de `vt_anuncio` (origem, destino, mercadoria). Só `CREATE INDEX IF NOT EXISTS`, com EXPLAIN antes e depois e como desfazer | Rodar o EXPLAIN no dev antes e depois; se melhorar, vira migration |

Decisões em aberto da P22: a retenção de `vt_match_busca` (proposta: 180 dias). As métricas estão em `../07-metricas-p22.sql`.
