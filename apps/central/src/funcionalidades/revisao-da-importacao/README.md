# Funcionalidade · revisao-da-importacao

O consultor resolve o que a importação do app atual não conseguiu casar: lotes sem categoria e pastos sem forrageira do catálogo, sempre com o valor do app atual ao lado. Tarefa #354, épico #306.

## Telas e pranchetas (Paper, página 06 · Cliente · Pastagem)

| Arquivo                                                                     | Prancheta                                                            | O que mostra                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `telas/TelaRevisaoDaImportacao.tsx` (`/fazendas/:id/revisao-da-importacao`) | T-285 · Revisão da importação · PC · núcleo (diário `nucleo-311.md`) | Progresso de lotes com categoria e de pastos com forrageira; tabela dos lotes (app atual · categoria · sexo · situação) e dos pastos (app atual · forrageira · situação); "Só os que faltam"; "Concluir revisão · faltam N" bloqueado até zerar e, com tudo revisado, o botão "Concluir revisão" que registra a conclusão pela Edge Function `concluir-revisao-importacao` e vira o selo "Revisão concluída · Nome, dd/mm" (D-830); aviso dos lotes em pasto que não existe na Central |
| `telas/PendenciasDaImportacao.tsx` (cabeçalho da página da fazenda)         | T-285 (contador da página da fazenda)                                | "Revisão da importação · faltam N itens" com o link "Revisar"; some quando a revisão zera                                                                                                                                                                                                                                                                                                                                                                                              |

## Regras

- Escolher a categoria chama `corrigirCategoriaDoLote` (D-906, D-830); escolher a forrageira chama `ajustarParametrosDoPasto` com a AEE do app atual e sem ajuste local (D-913). Gravou, o item sai do que falta.
- O sexo só filtra a lista de categorias: a categoria já diz o sexo, e o comando grava só a categoria.
- Pasto sem AEE no app atual não deixa escolher a forrageira: a AEE se ajusta no cadastro do pasto (T-231), sem inventar número (D-043).
- Lote em pasto que não existe na Central aparece como aviso e não entra na conta do que falta (mesma regra da lotação, #401).
- Só quem corrige a categoria do lote (consultor da carteira, `autorizar`) vê a revisão (D-714).
- Estados: carregando (esqueleto), vazio ("Nada para revisar"), sem sinal, erro do servidor e sem permissão (ENG-059).

## Caminho (ENG-217)

Camadas completas: `consultarRevisaoDaImportacao` em `@central/aplicacao` lê o relatório da importação pela porta `LeitorDaRevisaoDaImportacao` (as tabelas `migracao.revisao_*`, #324). Enquanto a leitura real (#341) e as Edge Functions (#342/#343) não existem, a composição liga a Fazenda Exemplo em memória (`criarImportacaoDaFazendaExemploEmMemoria`), atrás da flag `VITE_FLAG_NUCLEO`; a troca é uma linha em `src/app/composicao.ts`.

## Testes

- `telas/TelaRevisaoDaImportacao.test.tsx`: cada critério da #354 e os cinco estados, com as portas em memória.
