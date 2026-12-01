# @central/dominio

Camada de **domínio** da Central Máxima: entidades, objetos de valor, eventos e a aplicação deles na foto atual, cálculos, validações de regra, autorização e datas do dia da fazenda. É código puro, que roda igual no celular offline, nas Edge Functions (Deno) e nos testes.

As pastas de contexto (`autorizacao`, `rebanho`, `nutricao`…) nascem com a primeira regra de cada uma, sempre com o teste primeiro (ENG-101). Hoje existem `compartilhado`, `pastagem` e `rebanho`.

## O que já existe

| Arquivo                              | O que é                                                                                                                                                                                  | Sai no `index.ts`?           |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `src/compartilhado/resultado.ts`     | `Resultado<T, E>`, `sucesso`, `falha`: erro de regra é valor, não exceção (ENG-024)                                                                                                      | sim                          |
| `src/compartilhado/marca.ts`         | `Marca` e `marcar`: só as construtoras do domínio marcam um valor, **depois** de validar (ENG-037)                                                                                       | **não**                      |
| `src/compartilhado/erroInterno.ts`   | `ErroInterno`: a única exceção, para defeito de programação (ENG-024)                                                                                                                    | sim                          |
| `src/compartilhado/ids.ts`           | `IdDeEvento` (uuid v7, minúsculo) e `paraIdDeEvento` (ENG-020, ADR 0007)                                                                                                                 | sim                          |
| `src/compartilhado/datas.ts`         | Módulo único de datas (D-710, D-730, ENG-026): `Instante`, `DiaDaFazenda`, `Fuso`, `paraInstante`, `criarDiaDaFazenda`, `criarFuso`, `paraDiaDaFazenda`, `ehDepoisDe`, `contarDiasEntre` | sim                          |
| `src/compartilhado/numeroMarcado.ts` | Regras de faixa (`ehFracao`, `ehNaoNegativo`, `ehPositivo`, `ehInteiroNaoNegativo`) e `criarNumeroMarcado`, usados pelas construtoras de número abaixo                                   | **não**                      |
| `src/compartilhado/fracao.ts`        | `Fracao` e `criarFracao`: de 0 a 1 (AEE, produção efetiva, OF, consumo % PV)                                                                                                             | sim                          |
| `src/compartilhado/hectares.ts`      | `Hectares` e `criarHectares`: maior que zero                                                                                                                                             | sim                          |
| `src/compartilhado/cabecas.ts`       | `Cabecas` e `criarCabecas`: inteiro maior ou igual a zero                                                                                                                                | sim                          |
| `src/compartilhado/dias.ts`          | `Dias` e `criarDias`: inteiro maior ou igual a zero                                                                                                                                      | sim                          |
| `src/pastagem/kgMsPorHa.ts`          | `KgMsPorHa` e `criarKgMsPorHa`: kg de matéria seca por hectare, maior ou igual a zero                                                                                                    | sim                          |
| `src/pastagem/kgPvPorHa.ts`          | `KgPvPorHa` e `criarKgPvPorHa`: kg de peso vivo por hectare de área efetiva, maior ou igual a zero                                                                                       | sim                          |
| `src/pastagem/uaPorHectare.ts`       | `UaPorHectare`, `criarUaPorHectare` e `paraUaPorHectare` (kg PV/ha ÷ 450, D-140)                                                                                                         | sim                          |
| `src/pastagem/epoca.ts`              | `Epoca` (`aguas` ou `seca`) e `criarEpoca` (D-911)                                                                                                                                       | sim                          |
| `src/rebanho/pesoMedio.ts`           | `PesoMedio` (quilos > 0 e origem `pesagem` ou `estimado`), `criarPesoMedio` e `origemDaConta` (D-043, D-140)                                                                             | sim                          |
| `src/rebanho/arrobas.ts`             | `arrobasDePesoVivo(cabecas, pesoMedio)`: @ por cabeça e do lote, com 30 kg por arroba (D-915)                                                                                            | sim                          |
| `src/testes/index.ts`                | Fábricas de teste: `diaDeTeste`, `instanteDeTeste`, `fusoDeTeste`, `idDeEventoDeTeste`, `cabecasDeTeste`, `kgPvPorHaDeTeste`, `pesoMedioDeTeste`                                         | em `@central/dominio/testes` |

Regras do módulo de datas:

- `Instante` é o instante técnico em milissegundos UTC (registro, sincronização). Valor fora do intervalo dos anos 1000 a 9999, fração de milissegundo ou `NaN` é defeito de programação e lança `ErroInterno`.
- `DiaDaFazenda` é o texto `AAAA-MM-DD`, sem hora. `paraDiaDaFazenda(instante, fuso)` usa **o fuso da fazenda**, nunca o do aparelho: 28/11/2026 23:30 em `America/Cuiaba` é dia 28/11 mesmo com o aparelho em UTC.
- `Fuso` é um nome IANA conhecido (`America/Cuiaba`, `UTC`). Sigla (`BRT`) e deslocamento fixo (`-04:00`) são recusados.
- A conversão usa o `Intl` do JavaScript, sem biblioteca externa (ENG-011).

Regras dos objetos de valor de pastagem e rebanho (spec 0005, seção 7.1):

- Toda construtora recusa `NaN` e infinito com `Resultado` de erro (código em snake_case com o valor informado), nunca com exceção.
- `paraUaPorHectare` divide por `KG_POR_UA = 450` (D-140): 448,92 kg PV/ha = 0,998 UA/ha (CD-15).
- `arrobasDePesoVivo` divide por `QUILOS_DE_PESO_VIVO_POR_ARROBA = 30` (D-915), e não pelos 30,42 da planilha: 111 cab × 240 kg = 888 @ e 8 @/cab (CD-25).
- Peso médio zero é recusado: sem pesagem não há número (D-043). Quem não tem pesagem usa um peso `estimado` e o resultado sai estimado: `origemDaConta` devolve `estimado` se qualquer peso da conta for estimado, e `arrobasDePesoVivo` carrega a origem do peso.

## Decisões

D-043, D-140, D-700, D-703, D-710, D-730, D-911, D-915 · spec 0005 (seção 7.1) · ADR 0006, ADR 0007, ADR 0010 (seções 1, 4 e 8) · ENG-010, ENG-011, ENG-020 a ENG-026, ENG-037, ENG-092, ENG-101, ENG-210, ENG-219, ENG-220, ENG-228. Não cobre telas.

## O que pode e o que não pode importar

- Pode: só arquivos do próprio pacote. Os testes (`*.test.ts`) e o `vitest.config.ts` podem importar também o `vitest`.
- Não pode: nenhum outro pacote, `react`, `@supabase/*`, `dexie`, `zod`, `node:*`, `Deno`, `window`, `document`, `localStorage`, `fetch`, `indexedDB` nem `Date.now()`.
- O `package.json` não tem `dependencies` (ENG-011).
- Quem usa o domínio importa só de `@central/dominio` (o `index.ts`), nunca de um caminho interno (ENG-014). As fábricas de teste ficam em `@central/dominio/testes`, só para testes.

## Testes

Vitest, com a decisão no nome do `describe` (`describe('D-730 · …', …)`). Rodam com `pnpm test:dominio` (passo do CI), que exige cobertura ≥ 90% de linhas, ramos, funções e comandos (D-734, ENG-100; limites em `packages/dominio/vitest.config.ts`). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
