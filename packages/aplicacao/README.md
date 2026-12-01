# @central/aplicacao

Camada de **aplicação** da Central Máxima: um caso de uso por ação de negócio (`lancarDistribuicao`, `transferirLote`…), as portas que eles precisam (`Relogio`, `GeradorDeId`, `RepositorioDeEventos`…) e as versões em memória dessas portas para teste. O caso de uso orquestra e não calcula: a regra fica no domínio.

Hoje o pacote só tem a estrutura (`src/index.ts` sem regra). Os casos de uso seguem o molde da ADR 0010, seção 8.

## Decisões

D-700, D-703 · ADR 0010 (seções 1, 2, 4 e 8) · ENG-010, ENG-210 a ENG-218. Não cobre telas.

## O que pode e o que não pode importar

- Pode: `@central/dominio`, pelo `index.ts`.
- Não pode: `@central/contratos`, `@central/ui`, `apps/*`, `supabase/*`, `zod`, `react`, `@supabase/*`, `dexie`, framework de injeção de dependência, nem `Date.now()` ou `crypto.randomUUID` (a hora e os ids vêm das portas, ENG-216).
- Quem usa a aplicação importa só de `@central/aplicacao`.

## Testes

Cada caso de uso tem o seu `.test.ts` ao lado, com as portas em memória de `src/testes/` e a decisão no nome do `describe`. A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
