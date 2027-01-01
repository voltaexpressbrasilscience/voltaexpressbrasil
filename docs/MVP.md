# MVP · Plataforma Volta Express

**Nível:** N3 (Produto) · **Resumo:** 0 de 12 critérios atendidos por completo · **Finalizado:** não
**Atualizado:** 01/01/2027 ("Atende" exige comando, data e resultado, já na `main`; parte das branches abaixo está no PR 1, ainda não aceito, e nada está publicado)

## Problema e público
Caminhões e caminhonetes voltam vazios depois de uma entrega, e quem tem carga não encontra quem já vai passar pela rota. A plataforma liga a volta vazia à carga certa, no sentido certo da rota. Público: caminhoneiro autônomo, dono de caminhonete e pequeno embarcador.

## Hipótese
Acreditamos que **mostrar ao caminhoneiro as cargas no sentido da sua volta, com uma nota e os motivos**, fará **o primeiro contato acontecer no mesmo dia da publicação**. Saberemos quando **[meta a definir pelo responsável: % de anúncios com 1 interesse em 24 h e precisão nos 5 primeiros]**, medidos pelos eventos de busca e posição.

## Fora do MVP
- Pagamento do frete pela plataforma, CIOT e documentos fiscais: são do contratante.
- Carga perigosa e carga viva.
- Avaliação entre as partes.
- Chat interno: a conversa segue fora da plataforma depois que o contato é liberado.
- Rastreio da entrega.
- Verificação de identidade: hoje só a conferência do formato do documento.
- Várias cargas numa mesma viagem.
- Aplicativo nativo.
- Previsão de demanda e preço com aprendizado de máquina.

## Os 12 critérios
| # | Critério | Situação | Evidência hoje |
|---|---|---|---|
| C1 | Problema e público claros | Parcial | a seção acima está escrita; falta entrar na `main` |
| C2 | Hipótese com meta | Não atende | a meta ainda não foi definida pelo responsável |
| C3 | Fluxo principal completo (e2e no CI) | Parcial | o CI roda o fluxo num navegador, com o banco simulado (`npm run e2e`): em 30/12, no PR 1, 144 testes de navegador passaram; o caminho da carga publicada ao WhatsApp também passa sem navegador (branch `fluxo-completo`); faltam o PR entrar na `main` e o fluxo com o banco de verdade |
| C4 | Escopo enxuto | Parcial | a seção "Fora do MVP" acima, ainda a aprovar |
| C5 | Medição de uso | Não atende | proposta de SQL para medir a busca e a posição (branch `p22-medicao`), ainda não aplicada no banco |
| C6 | Falhas tratadas | Parcial | erro da busca com aviso e "Tentar de novo" (branch `erro-na-busca`); redefinição de senha (branch `reset-senha`); a home esconde a vitrine quando a busca falha, com teste (branch `testes-telas-publicas`); Painel, Perfil, Matching e "Anunciar a volta" avisam o erro de carga ou de busca, com "Tentar de novo" onde cabe, e cada um tem teste que falha sem a correção (branches `painel-erro`, `perfil-erro`, `matching-erro` e `volta-erro`); aviso com saída quando uma tela ou o mapa não abre (branch `tela-que-nao-abre`) e quando "Sair" ou a saída depois da senha nova falha sem rede (branch `sair-sem-rede`); salvar o perfil e mudar o anúncio avisam quando o banco responde sem erro, mas não grava nada (branch `salvar-confere`); falta conferir no ar |
| C7 | Desempenho (LCP ≤ 2,5 s no ar) | Parcial | imagens leves e pacote inicial menor (branches `desempenho-*`); teto do pacote inicial no CI, 128 KB de JS e 14 KB de CSS em gzip, hoje 121,1 e 13,2 com tudo junto, pela saída de `scripts/teto-pacote.mjs` em 31/12 (branch `teto-pacote`); na home, a foto e o texto da abertura vêm prontos no `index.html` (branch `primeira-tela-da-home`): em celular lento simulado neste computador, a foto aparece em 0,99 s, e antes em 3,38 s, mas os botões ficam prontos de 0,1 a 0,2 s depois; a troca da fonte quase não move a página (branch `fonte-sem-pulo`): CLS de 0,295 para 0,001 na home, a 768 px, medido só local; proposta de índices (`docs/sql/propostas/p10-indices-match.sql`, branch `propostas-sql`, não testada em banco); não medido no ar |
| C8 | Acessibilidade básica | Parcial | rótulos, erros nos campos, contraste e alvos de toque (branches `acessibilidade-*`); axe WCAG 2.2 AA sem violações nas 8 rotas públicas, no computador e no celular, medido local em 08/12 (branch `acessibilidade-axe`); telas com login sem falha no axe, medido local em 21/12 (branch `axe-telas-logadas`); varredura local de 24/12 em 15 telas, a 320 e 390 px, sem rolagem de lado; alvos de toque maiores e um título principal por tela (branches `toque-e-largura`, `toque-nas-telas` e `ajustes-do-toque`); o axe roda no CI e passou no PR 1 em 30/12; com a letra a 150% e a 200%, o cartão do anúncio aparece inteiro nas larguras do teste, de 320 a 1280 px (31/12, `e2e/cartao-letra-grande.spec.mjs`, só local); falta a conferência em aparelho e com leitor de tela; em 26/12, o item em foco não fica mais atrás do cabeçalho e o menu do celular segura o foco (branch `foco-e-menu`); axe e teclado conferidos no navegador em 13 telas (pasta `e2e/`) |
| C9 | Segurança e conformidade | Parcial | sem segredo no código; cabeçalhos (branch `seguranca-cabecalhos`); um teste lê as regras de acesso das migrações (branch `teste-regras-de-acesso`); falta a revisão de RLS no banco e a revisão jurídica. Melhoria futura: o Dependabot, que abre PRs de atualização sozinho |
| C10 | Entrega confiável | Parcial | CI de qualidade (branch `ci-qualidade`); falta proteger a `main` e o deploy no Netlify |
| C11 | Testes dos fluxos críticos | Parcial | regras de frete e match, listas das telas × ANTT (branch `testes-catalogos`), versões da política e dos termos (branch `testes-privacidade`) e todas as telas públicas com o banco simulado (branch `testes-telas-publicas`); Oportunidades com busca, filtros e ordem (branch `buscar-filtros`), Cadastro com as barreiras e os dados enviados ao banco (branch `cadastro-teste-v2`), "Tenho interesse" com WhatsApp, sem telefone e erro (branch `interesse-teste`), Login e Esqueci a senha do envio à resposta (branch `testes-entrada`) e a publicação de anúncio de veículo e de carga (branch `criar-anuncio-envio`); telas logadas fechadas para visitante (branch `rotas-protegidas`), cabeçalho de visitante e de logado (branch `cabecalho-teste`) e o campo de cidade com sugestões do IBGE (branch `cidade-autocomplete`), o rodapé com redes e contatos da fonte única (branch `rodape-teste`) e o detalhe do anúncio com distância, referência e mapa (branch `detalhe-anuncio`), o mapa das oportunidades com o Google simulado (branch `mapa-oportunidades`) e as peças do anúncio: score, motivos e anunciante (branch `pecas-anuncio`) e o mapa do trajeto com o Google simulado (branch `mapa-rota`); no CI do PR 1, em 30/12, 463 testes de unidade e 144 de navegador passaram; as branches de depois do PR têm mais testes, ainda só locais |
| C12 | Documentação honesta | Parcial | README revisto (branch `readme`) e este MVP.md; falta publicar |

As branches citadas têm o prefixo `feature/2026-12-xx-`. Elas sobem ao GitHub só com a autorização do responsável.
