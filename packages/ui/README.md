# @central/ui

Design system da Central Máxima: componentes visuais genéricos aprovados no Paper (botão, campo, tabela, cartão de indicador…) e o catálogo deles no Storybook, com todos os estados. Sem dados, sem rede e sem regra de negócio.

Hoje o pacote só tem a estrutura (`src/index.ts` sem componente). Cada componente só entra com a prancheta aprovada no Paper (ENG-004) e os tokens semânticos do `DESIGN.md`.

## Decisões

D-700, D-703, D-744 · ADR 0010 (seção 4) · ENG-010, ENG-012, ENG-056, ENG-058, ENG-166. Telas: nenhuma ainda.

## O que pode e o que não pode importar

- Pode: arquivos do próprio pacote e as bibliotecas visuais (React, Radix, lucide), quando o primeiro componente entrar, com versão exata (ENG-206).
- Não pode: `@central/dominio`, `@central/aplicacao`, `@central/contratos`, `@supabase/*`, `apps/*`, nem o legado `src/`.
- Quem usa a UI importa só de `@central/ui`.

## Testes

Cada componente terá teste dos estados (Vitest + Testing Library) e axe no Storybook (ENG-053, ENG-059). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
