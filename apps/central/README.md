# apps/central

O PWA da Central Máxima (React + Vite, D-703), num app novo e separado do legado em `src/` (manual, seção 18, ponto 6). Aqui ficam as telas por funcionalidade (`src/funcionalidades/`), a composição que liga os adaptadores às portas (`src/app/composicao.ts`) e os adaptadores de plataforma (`src/plataforma/`).

Hoje o app só tem a estrutura (`src/index.ts` sem regra). O Vite, as cascas e as telas entram nas próximas tarefas, atrás da flag de cada bloco (ENG-017).

## Decisões

D-700, D-703 · ADR 0005, ADR 0010 (seções 1 e 4) · ENG-010, ENG-012, ENG-013, ENG-210, ENG-214. Telas: nenhuma ainda.

## O que pode e o que não pode importar

- Pode: `@central/dominio`, `@central/aplicacao`, `@central/contratos` e `@central/ui`, sempre pelo `index.ts` de cada pacote.
- Não pode: o legado `src/` (e o legado não importa a Central), nem um caminho interno de outro pacote ou de outra funcionalidade.
- Supabase e banco local só em `src/plataforma/`; adaptadores ligados só em `src/app/composicao.ts`.

## Testes

Testes de componente em Vitest e e2e/offline em Playwright (`tests/`), quando as telas entrarem. A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum ainda. Meta de cobertura quando houver código: 70% das linhas novas (manual, seção 18, ponto 9).
