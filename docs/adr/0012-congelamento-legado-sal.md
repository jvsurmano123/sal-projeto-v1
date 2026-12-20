# ADR-0012: Congelamento de escopo do aplicativo legado Sal (`src/`) até a virada da Central

- **Status:** Aceita (Portão 1 aprovado pelo dono em 2026-12-20)
- **Data:** 2026-12-20
- **Autor:** Tech Lead Máxima
- **Issue Linear:** `SAA-38`

## Contexto

A Central Máxima (`apps/central/`, `packages/*`) está em fase de homologação e preparação de virada para as 15 fazendas atualmente operadas no aplicativo legado Sal (`src/`). Dividir esforço de desenvolvimento de novas funcionalidades entre `src/` e `apps/central/` atrasa a virada e aumenta o risco de regressão nas 15 fazendas em uso diário.

## Decisão

O aplicativo legado Sal (`src/`) entra em **congelamento formal de escopo** até o dia D da virada para a Central Máxima.

### O que continua permitido em `src/` (exceções taxativas)
1. **Bug crítico de operação:** erro em produção que impeça lançamento operacional, corrompa saldo/rebanho/estoque ou bloqueie acesso legítimo de fazenda ativa (incluindo as correções pontuais autorizadas em `SAA-39` para `idempotencyKey` em `BirthFormModal`/`DeathFormModal`, `catch {}` silencioso em `AppLayout` e `profile?.farm_id!` em `SupplementsPage`).
2. **Correção de segurança / RLS / vazamento de dados:** qualquer vulnerabilidade de autenticação, permissão ou exposição de dados de fazendas.

### O que está proibido em `src/`
- Novas funcionalidades, novas telas, refatorações cosméticas ou limpeza massiva dos 193 `@typescript-eslint/no-explicit-any` existentes (protegidos por baseline/ratchet na `SAA-21`).

## Processo obrigatório para exceções
- Toda alteração em `src/` é classificada automaticamente como **risco alto** (`areas_sensiveis`), exige aprovação explícita do dono (Portão 1 e Portão 2), branch dedicada `fabrica/<issue>-<slug>`, TDD, QA independente e Revisão cega de Código e Segurança.
- Proibido desligar ou apagar `src/` antes da conclusão da virada e validação pós-virada das 15 fazendas.

## Consequências

- **Positivas:** 100% do foco de evolução fica na Central Máxima (`apps/central` + `packages/*`); risco controlado nas 15 fazendas em produção.
- **Negativas:** solicitações de melhoria de fazendas que ainda usam o Sal são direcionadas ao backlog da Central (com previsão de entrega na virada).
