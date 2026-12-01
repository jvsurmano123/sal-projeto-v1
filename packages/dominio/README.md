# @central/dominio

Camada de **domínio** da Central Máxima: entidades, objetos de valor, eventos e a aplicação deles na foto atual, cálculos, validações de regra, autorização e datas do dia da fazenda. É código puro, que roda igual no celular offline, nas Edge Functions (Deno) e nos testes.

As pastas de contexto (`autorizacao`, `rebanho`, `nutricao`…) nascem com a primeira regra de cada uma, sempre com o teste primeiro (ENG-101). Hoje existe só `compartilhado`.

## O que já existe

| Arquivo                            | O que é                                                                                                                                                                                  | Sai no `index.ts`?           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `src/compartilhado/resultado.ts`   | `Resultado<T, E>`, `sucesso`, `falha`: erro de regra é valor, não exceção (ENG-024)                                                                                                      | sim                          |
| `src/compartilhado/marca.ts`       | `Marca` e `marcar`: só as construtoras do domínio marcam um valor, **depois** de validar (ENG-037)                                                                                       | **não**                      |
| `src/compartilhado/erroInterno.ts` | `ErroInterno`: a única exceção, para defeito de programação (ENG-024)                                                                                                                    | sim                          |
| `src/compartilhado/ids.ts`         | `IdDeEvento` (uuid v7, minúsculo) e `paraIdDeEvento` (ENG-020, ADR 0007)                                                                                                                 | sim                          |
| `src/compartilhado/datas.ts`       | Módulo único de datas (D-710, D-730, ENG-026): `Instante`, `DiaDaFazenda`, `Fuso`, `paraInstante`, `criarDiaDaFazenda`, `criarFuso`, `paraDiaDaFazenda`, `ehDepoisDe`, `contarDiasEntre` | sim                          |
| `src/testes/index.ts`              | Fábricas de teste: `diaDeTeste`, `instanteDeTeste`, `fusoDeTeste`, `idDeEventoDeTeste`                                                                                                   | em `@central/dominio/testes` |

Regras do módulo de datas:

- `Instante` é o instante técnico em milissegundos UTC (registro, sincronização). Valor fora do intervalo dos anos 1000 a 9999, fração de milissegundo ou `NaN` é defeito de programação e lança `ErroInterno`.
- `DiaDaFazenda` é o texto `AAAA-MM-DD`, sem hora. `paraDiaDaFazenda(instante, fuso)` usa **o fuso da fazenda**, nunca o do aparelho: 28/11/2026 23:30 em `America/Cuiaba` é dia 28/11 mesmo com o aparelho em UTC.
- `Fuso` é um nome IANA conhecido (`America/Cuiaba`, `UTC`). Sigla (`BRT`) e deslocamento fixo (`-04:00`) são recusados.
- A conversão usa o `Intl` do JavaScript, sem biblioteca externa (ENG-011).

## Decisões

D-700, D-703, D-710, D-730 · ADR 0006, ADR 0007, ADR 0010 (seções 1, 4 e 8) · ENG-010, ENG-011, ENG-020 a ENG-026, ENG-037, ENG-092, ENG-101, ENG-210, ENG-219, ENG-220. Não cobre telas.

## O que pode e o que não pode importar

- Pode: só arquivos do próprio pacote. Os testes (`*.test.ts`) e o `vitest.config.ts` podem importar também o `vitest`.
- Não pode: nenhum outro pacote, `react`, `@supabase/*`, `dexie`, `zod`, `node:*`, `Deno`, `window`, `document`, `localStorage`, `fetch`, `indexedDB` nem `Date.now()`.
- O `package.json` não tem `dependencies` (ENG-011).
- Quem usa o domínio importa só de `@central/dominio` (o `index.ts`), nunca de um caminho interno (ENG-014). As fábricas de teste ficam em `@central/dominio/testes`, só para testes.

## Testes

Vitest, com a decisão no nome do `describe` (`describe('D-730 · …', …)`). Rodam com `pnpm test:dominio` (passo do CI), que exige cobertura ≥ 90% de linhas, ramos, funções e comandos (D-734, ENG-100; limites em `packages/dominio/vitest.config.ts`). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
