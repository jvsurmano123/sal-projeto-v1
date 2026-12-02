# @central/aplicacao

Camada de **aplicação** da Central Máxima: um caso de uso por ação de negócio (`entrarNaCentral`, `lancarDistribuicao`…), as portas que eles precisam (`Autenticador`, `Relogio`, `GeradorDeId`…) e as versões em memória dessas portas para teste. O caso de uso orquestra e não calcula: a regra fica no domínio.

## O que já existe

| Arquivo                                                                    | O que é                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/autorizacao/portas.ts`                                                | Portas do acesso: `Autenticador` (entrar com e-mail, ler a sessão, sair, observar o fim da sessão) e `LeitorDePapeisNaEquipeMaxima` (D-715, D-832)                                                                                                                                                                                      |
| `src/autorizacao/casos-de-uso/entrarNaCentral.ts`                          | `entrarNaCentral`: entra com o e-mail e a senha do app atual e decide o acesso pelo domínio (`decidirAcessoACentral`, D-910)                                                                                                                                                                                                            |
| `src/autorizacao/casos-de-uso/verificarAcessoACentral.ts`                  | `verificarAcessoACentral`: antes de abrir uma página, diz se há sessão, se ela expirou e se o acesso é liberado ou pelo app atual (T-009)                                                                                                                                                                                               |
| `src/testes/emMemoria.ts`                                                  | `criarAutenticadorEmMemoria` (com `expirarSessao`) e `criarLeitorDePapeisEmMemoria`, exportados em `@central/aplicacao/testes`                                                                                                                                                                                                          |
| `src/compartilhado/portas.ts`                                              | `Relogio`: a hora atual só vem daqui (ENG-216)                                                                                                                                                                                                                                                                                          |
| `src/documento-versionado/portas.ts`                                       | `RepositorioDeDocumentos<C>`: busca e guarda o documento versionado de uma fazenda (D-724)                                                                                                                                                                                                                                              |
| `src/pastagem/portas.ts`                                                   | `LeitorDePastagem` (pastos, parâmetros dos pastos e vedações) e `LeitorDePadroes` (padrões vigentes com versão, metas e o ajuste local da fazenda)                                                                                                                                                                                      |
| `src/rebanho/portas.ts`                                                    | `LeitorDeRebanho`: lotes ativos com local e composição (categoria, cabeças e peso)                                                                                                                                                                                                                                                      |
| `src/pastagem/casos-de-uso/consultarLotacao.ts`                            | `consultarLotacao(fazenda, data, época)`: por pasto, por retiro e na fazenda, suporte nas águas e na seca, carga, relação, faixa, saldo em cabeças, UA/ha e "≈ estimado"; indicadores de pastos dentro do suporte e de lotes no tamanho (CD-16, CD-20, D-310, D-911, D-912, D-917). Sem data, o dia vem do `Relogio` no fuso da fazenda |
| `src/pastagem/casos-de-uso/salvarRecomendacaoDaLotacao.ts`                 | Salva em rascunho a recomendação do consultor (geral e por pasto) com a lotação calculada e as versões de padrão (D-099, D-722)                                                                                                                                                                                                         |
| `src/pastagem/casos-de-uso/publicarLotacao.ts`                             | Publica o rascunho como nova versão, vigente no dia da fazenda dado pelo `Relogio`, recusando recomendação geral vazia (D-099, D-724)                                                                                                                                                                                                   |
| `src/pastagem/lerLotacao.ts`, `lotacaoConsultada.ts`, `pastosDaLotacao.ts` | Leitura pelas portas e montagem da lotação só com funções do domínio (`lotacaoDoPasto`, `cargaSuporteDaFazenda`, `gadoDoLote`…)                                                                                                                                                                                                         |
| `src/testes/fazendaExemplo.ts`                                             | Fazenda Exemplo da planilha em memória (36 pastos, 7 lotes, padrões v4/v2/v1), usada nos testes da lotação                                                                                                                                                                                                                              |
| `src/testes/contratos.ts`                                                  | `verificarContratoDeRepositorioDeDocumentos`: suíte de contrato da porta, para a versão em memória e os adaptadores reais (ENG-223)                                                                                                                                                                                                     |

Os casos de uso seguem o molde da ADR 0010, seção 8. A lotação usa camadas completas pelo critério (a) de ENG-217: tem regra de cálculo, e roda na tela e no servidor.

## Decisões

D-099, D-310, D-700, D-703, D-715, D-722, D-724, D-832, D-910, D-911, D-912, D-917 · ADR 0010 (seções 1, 2, 4 e 8) · ENG-010, ENG-210 a ENG-218. Não cobre telas.

## O que pode e o que não pode importar

- Pode: `@central/dominio`, pelo `index.ts`.
- Não pode: `@central/contratos`, `@central/ui`, `apps/*`, `supabase/*`, `zod`, `react`, `@supabase/*`, `dexie`, framework de injeção de dependência, nem `Date.now()` ou `crypto.randomUUID` (a hora e os ids vêm das portas, ENG-216).
- Quem usa a aplicação importa só de `@central/aplicacao` (e as versões em memória de `@central/aplicacao/testes`, só em teste).
- Imports relativos sempre com `.ts` (`./compartilhado/datas.ts`): o edge-runtime das Edge Functions não aceita sem extensão e o `deno check` do CI recusa. Para converter: `pnpm extensoes:ts`.

## Testes

Cada caso de uso tem o seu `.test.ts` ao lado, com as portas em memória de `src/testes/` e a decisão no nome do `describe`. Rode com `pnpm test:aplicacao` (também no job `verify` do CI). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
