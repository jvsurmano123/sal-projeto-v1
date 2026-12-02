# @central/aplicacao

Camada de **aplicação** da Central Máxima: um caso de uso por ação de negócio (`entrarNaCentral`, `lancarDistribuicao`…), as portas que eles precisam (`Autenticador`, `Relogio`, `GeradorDeId`…) e as versões em memória dessas portas para teste. O caso de uso orquestra e não calcula: a regra fica no domínio.

## O que já existe

| Arquivo                                                   | O que é                                                                                                                                                                                           |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/autorizacao/portas.ts`                               | Portas do acesso: `Autenticador` (entrar com e-mail, ler a sessão, sair, observar o fim da sessão), `LeitorDePapeisNaEquipeMaxima` (D-715, D-832), `SegundoFator` e `ConfiancaNoAparelho` (D-740) |
| `src/autorizacao/casos-de-uso/entrarNaCentral.ts`         | `entrarNaCentral`: entra com o e-mail e a senha do app atual e decide o acesso pelo domínio (`decidirAcessoACentral`, D-910)                                                                      |
| `src/autorizacao/casos-de-uso/verificarAcessoACentral.ts` | `verificarAcessoACentral`: antes de abrir uma página, diz se há sessão, se ela expirou, se falta o segundo fator da equipe Máxima (T-004) e se o acesso é liberado ou pelo app atual (T-009)      |
| `src/compartilhado/portas.ts`                             | `Relogio`: a hora atual (ENG-216)                                                                                                                                                                 |
| `src/autorizacao/casos-de-uso/confirmarSegundoFator.ts`   | `confirmarSegundoFator`: confere o código do app autenticador e, se pedido, confia no aparelho por 30 dias (D-740, T-004)                                                                         |
| `src/autorizacao/casos-de-uso/configurarSegundoFator.ts`  | `confirmarConfiguracaoDoSegundoFator`: o primeiro código liga o app autenticador e devolve os 8 códigos de reserva, mostrados uma vez                                                             |
| `src/autorizacao/casos-de-uso/usarCodigoDeReserva.ts`     | `usarCodigoDeReserva`: sem o celular, um código de reserva desliga o app perdido para ligar outro                                                                                                 |
| `src/autorizacao/casos-de-uso/codigoErrado.ts`            | Conta os códigos errados seguidos; no 5º, encerra a sessão e pede novo login                                                                                                                      |
| `src/testes/segundoFatorEmMemoria.ts`                     | `criarSegundoFatorEmMemoria`, `criarConfiancaEmMemoria` e `criarRelogioFixo`, exportados em `@central/aplicacao/testes`                                                                           |
| `src/testes/emMemoria.ts`                                 | `criarAutenticadorEmMemoria` (com `expirarSessao`) e `criarLeitorDePapeisEmMemoria`, exportados em `@central/aplicacao/testes`                                                                    |

Os casos de uso seguem o molde da ADR 0010, seção 8.

## Decisões

D-700, D-703, D-715, D-740, D-832, D-910 · ADR 0010 (seções 1, 2, 4 e 8) · ENG-010, ENG-210 a ENG-218. Não cobre telas.

## O que pode e o que não pode importar

- Pode: `@central/dominio`, pelo `index.ts`.
- Não pode: `@central/contratos`, `@central/ui`, `apps/*`, `supabase/*`, `zod`, `react`, `@supabase/*`, `dexie`, framework de injeção de dependência, nem `Date.now()` ou `crypto.randomUUID` (a hora e os ids vêm das portas, ENG-216).
- Quem usa a aplicação importa só de `@central/aplicacao` (e as versões em memória de `@central/aplicacao/testes`, só em teste).
- Imports relativos sempre com `.ts` (`./compartilhado/datas.ts`): o edge-runtime das Edge Functions não aceita sem extensão e o `deno check` do CI recusa. Para converter: `pnpm extensoes:ts`.

## Testes

Cada caso de uso tem o seu `.test.ts` ao lado, com as portas em memória de `src/testes/` e a decisão no nome do `describe`. Rode com `pnpm test:aplicacao` (também no job `verify` do CI). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
