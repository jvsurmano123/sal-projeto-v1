# @central/aplicacao

Camada de **aplicação** da Central Máxima: um caso de uso por ação de negócio (`entrarNaCentral`, `lancarDistribuicao`…), as portas que eles precisam (`Autenticador`, `Relogio`, `GeradorDeId`…) e as versões em memória dessas portas para teste. O caso de uso orquestra e não calcula: a regra fica no domínio.

## O que já existe

| Arquivo                                                              | O que é                                                                                                                                                                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/autorizacao/portas.ts`                                          | Portas do acesso: `Autenticador` (entrar com e-mail, ler a sessão, sair, observar o fim da sessão), `LeitorDePapeisNaEquipeMaxima` (D-715, D-832), `SegundoFator` e `ConfiancaNoAparelho` (D-740)             |
| `src/autorizacao/casos-de-uso/entrarNaCentral.ts`                    | `entrarNaCentral`: entra com o e-mail e a senha do app atual e decide o acesso pelo domínio (`decidirAcessoACentral`, D-910)                                                                                  |
| `src/autorizacao/casos-de-uso/verificarAcessoACentral.ts`            | `verificarAcessoACentral`: antes de abrir uma página, diz se há sessão, se ela expirou, se falta o segundo fator da equipe Máxima (T-004) e se o acesso é liberado ou pelo app atual (T-009)                  |
| `src/testes/emMemoria.ts`                                            | `criarAutenticadorEmMemoria` (com `expirarSessao`), `criarLeitorDePapeisEmMemoria` e as versões em memória das portas do PAN e do `Relogio`, exportados em `@central/aplicacao/testes`                        |
| `src/compartilhado/portas.ts`                                        | `Relogio`: a hora atual chega só por porta (ENG-216)                                                                                                                                                          |
| `src/nutricao/portas.ts`                                             | Portas do PAN: `RepositorioDoPan`, `LeitorDeNutricao` (suplementos, embalagens, fórmulas vigentes, custos), `LeitorDoRebanhoAtual`, `LeitorDePadroesVigentes`                                                 |
| `src/nutricao/casos-de-uso/criarRascunhoDoPan.ts`                    | PAN do ano em branco com as cabeças do rebanho atual nos 12 meses (D-300, P-01); um PAN por fazenda e ano (D-345)                                                                                             |
| `src/nutricao/casos-de-uso/preencherComUsoAtual.ts`                  | Preenche as células vazias com o suplemento que os lotes usam hoje e o consumo de referência; desligado até o OK do dono e só no primeiro PAN (P-02)                                                          |
| `src/nutricao/casos-de-uso/editarCelulaDoPan.ts`                     | Suplemento + g/cab/dia ou "sem suplementação"; sem consumo informado, vem o consumo de referência (D-304, R-01)                                                                                               |
| `src/nutricao/casos-de-uso/editarCabecasPlanejadas.ts`               | Cabeças planejadas por categoria × mês (P-01)                                                                                                                                                                 |
| `src/nutricao/casos-de-uso/resumoDoPan.ts`                           | kg, sacos e custo por mês e no ano e a diferença para a versão anterior (R-07, R-11)                                                                                                                          |
| `src/nutricao/casos-de-uso/publicarPan.ts`                           | Publica a versão N + 1 no dia da fazenda, recusa sem R-09 e congela R$/kg e peso do saco (R-08, D-722)                                                                                                        |
| `src/testes/cenarioDoPan.ts`                                         | Cenário do exemplo da spec 0006 (Fazenda Teste, PAN 2027) para os testes do PAN                                                                                                                               |
| `src/autorizacao/casos-de-uso/confirmarSegundoFator.ts`              | `confirmarSegundoFator`: confere o código do app autenticador e, se pedido, confia no aparelho por 30 dias (D-740, T-004)                                                                                     |
| `src/autorizacao/casos-de-uso/configurarSegundoFator.ts`             | `confirmarConfiguracaoDoSegundoFator`: o primeiro código liga o app autenticador e devolve os 8 códigos de reserva, mostrados uma vez                                                                         |
| `src/autorizacao/casos-de-uso/usarCodigoDeReserva.ts`                | `usarCodigoDeReserva`: sem o celular, um código de reserva desliga o app perdido para ligar outro                                                                                                             |
| `src/autorizacao/casos-de-uso/codigoErrado.ts`                       | Conta os códigos errados seguidos; no 5º, encerra a sessão e pede novo login                                                                                                                                  |
| `src/testes/segundoFatorEmMemoria.ts`                                | `criarSegundoFatorEmMemoria`, `criarConfiancaEmMemoria` e `criarRelogioEmMemoria`, exportados em `@central/aplicacao/testes`                                                                                  |
| `src/nutricao/portas.ts`                                             | Portas do PAN: `RepositorioDoPan`, `LeitorDeNutricao` (suplementos, embalagens, fórmulas vigentes, custos), `LeitorDoRebanhoAtual`, `LeitorDePadroesVigentes`                                                 |
| `src/compartilhado/portas.ts` (`Leitura`)                            | `Leitura<T>`: a promessa de `Resultado` com `FalhaDeConexao` que toda porta de leitura devolve                                                                                                                |
| `src/padroes/portas.ts`                                              | Portas dos padrões Máxima: `RepositorioDoPadraoDeManejo` (documento versionado único da Máxima) e `RepositorioDeAjustesDaFazenda` (ajuste local com justificativa, autor e hora, `AjusteDaFazendaRegistrado`) |
| `src/padroes/casos-de-uso/editarPadraoDeManejo.ts`                   | Só a diretoria técnica edita o padrão de manejo em rascunho; a versão publicada não muda (D-046, D-047)                                                                                                       |
| `src/padroes/casos-de-uso/publicarPadrao.ts`                         | Só a diretoria técnica publica: gera a versão N + 1 no dia da Máxima; curva de ganho que não soma 100% não publica (D-046, D-047, D-915)                                                                      |
| `src/padroes/casos-de-uso/ajustarPadraoDaFazenda.ts`                 | Ajuste local da fazenda (OF, consumo, mês de início das águas) só pelo consultor da carteira, com justificativa obrigatória, autor e hora; um ajuste novo substitui o anterior (D-048, D-916)                 |
| `src/padroes/casos-de-uso/consultarPadraoDeManejoDaFazenda.ts`       | Padrão vigente com o ajuste da fazenda aplicado e a versão usada: o que a lotação e o balanço vivos usam; a versão nova vale na hora e o plano publicado guarda a que usou (D-047, D-722)                     |
| `src/testes/padroesEmMemoria.ts` e `src/testes/cenarioDosPadroes.ts` | Versões em memória das portas dos padrões e o cenário dos testes (padrão do núcleo da spec 0005)                                                                                                              |

Os casos de uso seguem o molde da ADR 0010, seção 8.

## Decisões

D-700, D-703, D-715, D-740, D-832, D-910 · PAN: D-078, D-300 a D-304, D-345, D-722, spec 0006 · Padrões Máxima: D-046, D-047, D-048, D-912, D-915, D-916, D-918, spec 0005 (seção 4) · ADR 0010 (seções 1, 2, 4 e 8) · ENG-010, ENG-210 a ENG-218. Não cobre telas.

## O que pode e o que não pode importar

- Pode: `@central/dominio`, pelo `index.ts`.
- Não pode: `@central/contratos`, `@central/ui`, `apps/*`, `supabase/*`, `zod`, `react`, `@supabase/*`, `dexie`, framework de injeção de dependência, nem `Date.now()` ou `crypto.randomUUID` (a hora e os ids vêm das portas, ENG-216).
- Quem usa a aplicação importa só de `@central/aplicacao` (e as versões em memória de `@central/aplicacao/testes`, só em teste).
- Imports relativos sempre com `.ts` (`./compartilhado/datas.ts`): o edge-runtime das Edge Functions não aceita sem extensão e o `deno check` do CI recusa. Para converter: `pnpm extensoes:ts`.

## Testes

Cada caso de uso tem o seu `.test.ts` ao lado, com as portas em memória de `src/testes/` e a decisão no nome do `describe`. Rode com `pnpm test:aplicacao` (também no job `verify` do CI). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
