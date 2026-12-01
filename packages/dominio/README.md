# @central/dominio

Camada de **domínio** da Central Máxima: entidades, objetos de valor, eventos e a aplicação deles na foto atual, cálculos, validações de regra, autorização e datas do dia da fazenda. É código puro, que roda igual no celular offline, nas Edge Functions (Deno) e nos testes.

Hoje o pacote só tem a estrutura (`src/index.ts` sem regra). As pastas de contexto (`compartilhado`, `autorizacao`, `rebanho`, `nutricao`…) nascem com a primeira regra de cada uma, sempre com o teste primeiro (ENG-101).

## Decisões

D-700, D-703 · ADR 0006, ADR 0010 (seções 1 e 4) · ENG-010, ENG-011, ENG-210, ENG-219, ENG-220. Não cobre telas.

## O que pode e o que não pode importar

- Pode: só arquivos do próprio pacote.
- Não pode: nenhum outro pacote, `react`, `@supabase/*`, `dexie`, `zod`, `node:*`, `Deno`, `window`, `document`, `localStorage`, `fetch`, `indexedDB` nem `Date.now()`.
- O `package.json` não tem `dependencies` (ENG-011).
- Quem usa o domínio importa só de `@central/dominio` (o `index.ts`), nunca de um caminho interno (ENG-014).

## Testes

Os testes do domínio entram com a primeira regra, em Vitest, com a decisão no nome do `describe` (`describe('D-083 · instrução de cocho', …)`). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum. Meta de cobertura quando houver código: ≥ 90% de linhas e ramos (D-734, ENG-100).
