# supabase/functions

As Edge Functions da Central Máxima (Deno). Cada função fica numa pasta própria e usa os casos de uso de `@central/aplicacao`; os adaptadores do servidor ficam em `_compartilhado/adaptadores/` e são ligados só por `_compartilhado/composicao.ts` (ADR 0010, ENG-214).

Hoje não há nenhuma função. A pasta já existe para o passo `arquitetura` do CI (`pnpm arquitetura`) conferir as fronteiras daqui desde o início.

## O que pode e o que não pode importar

- Pode: `@central/aplicacao`, `@central/contratos` e `@central/dominio`.
- Não pode: o legado `src/`; e uma função não importa `_compartilhado/adaptadores/` direto, só a composição (regra `function-usa-composicao`).
