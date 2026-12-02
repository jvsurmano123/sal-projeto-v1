# @central/contratos

Formato de tudo o que **entra** pelas bordas da Central Máxima: esquemas Zod dos comandos das Edge Functions, dos payloads de evento (por `payload_versao`) e da API pública `/v1`, mais os tipos gerados do banco (`banco.gerado.ts`, por `supabase gen types`). Só formato, nunca regra de negócio.

Hoje o `src/index.ts` só expõe o tipo `Database` dos tipos gerados (usado pelo cliente do Supabase em `apps/central/src/plataforma/`). Os tipos do schema `central` ficam em `src/banco.gerado.ts`; esse arquivo nunca é editado à mão: `pnpm banco:tipos` o regenera do banco local e o job `banco` do CI falha se ele não bater com as migrations (`pnpm banco:tipos:conferir`, ENG-076). Ele fica fora do verificador de comentários e do ESLint por configuração (ENG-124). Ver `docs/supabase-local.md`.

## Decisões

D-700, D-703, D-731, D-742 · ADR 0010 (seção 4) · ENG-010, ENG-012, ENG-025, ENG-076. Não cobre telas.

## O que pode e o que não pode importar

- Pode: `@central/dominio` e `zod` (quando o primeiro esquema entrar, com versão exata, ENG-206).
- Não pode: `@central/aplicacao`, `@central/ui`, `apps/*`, `supabase/functions/*`, `react`.
- Quem usa os contratos importa só de `@central/contratos`.

## Testes

Cada esquema terá teste de entrada válida e inválida por versão (ENG-093, ENG-103). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
