# Propostas de schema

SQL que ainda **não** é migration: espera o ok do responsável. Nenhum arquivo daqui foi testado em banco.

| Arquivo | O que faz | Depois do ok |
|---|---|---|
| `p22-busca-posicao.sql` | Cria `vt_match_busca` e grava `busca_id` e `posicao` em `vt_match_evento` e no contato (`vt_registrar_interesse`, parâmetros novos opcionais) | Vira migration, regenera `types.ts` e o front passa a enviar a busca e a posição |

Decisões em aberto da P22: a retenção de `vt_match_busca` (proposta: 180 dias). As métricas estão em `../07-metricas-p22.sql`.
