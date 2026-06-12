# SAL Distribuição — Design & Layout Fix

## What This Is

Aplicativo de gestão de distribuição de suplementos em fazendas (PWA offline-first) com React 19, TypeScript, Vite e Supabase. Após a refatoração visual para shadcn/ui + Tailwind CSS v4, o design ficou quebrado — layouts desformatados, responsividade inconsistente, classes incorretas e tema não aplicado corretamente. Este milestone foca em corrigir todos os problemas visuais seguindo o DESIGN.md (Wibify) como fonte de verdade.

## Core Value

Todas as páginas devem estar visualmente corretas, responsivas e seguindo o DESIGN.md — layout profissional, classes Tailwind consistentes, tema aplicado corretamente, e todas as funcionalidades preservadas.

## Current Milestone: v1.1 Design & Layout Fix

**Goal:** Corrigir o design/layout quebrado de todas as páginas, aplicando corretamente o DESIGN.md (Wibify) para um app profissional e responsivo.

**Target features:**
- Corrigir layout desformatado de todas as páginas (cards, espaçamentos, fontes, quebras)
- Corrigir responsividade (mobile, tablet, desktop) — Sidebar, BottomNav, grids
- Corrigir tema/visual (dark mode consistente, cores DESIGN.md, aparência profissional)
- Corrigir funcionalidades quebradas após a refatoração visual

## Requirements

### Validated

- ✓ App funcional com React 19 + TypeScript + Vite — v1.0
- ✓ PWA offline-first com Workbox — v1.0
- ✓ Autenticação Supabase com perfis e roles — v1.0
- ✓ Sincronização offline (distribuições e transferências) — v1.0
- ✓ Dashboard com métricas e gráficos — v1.0
- ✓ Gestão de pastos com bloqueio e mapas Leaflet — v1.0
- ✓ Sistema de transferências com wizard multi-etapa — v1.0
- ✓ Exportação PDF/Excel — v1.0
- ✓ Tema claro/escuro — v1.0
- ✓ Navegação mobile (BottomNav + Sidebar) — v1.0
- ✓ shadcn/ui instalado e configurado — v1.0
- ✓ Tailwind CSS v4 configurado — v1.0
- ✓ Estrutura feature-first implementada — v1.0
- ✓ Tema OKLCH implementado — v1.0
- ✓ CSS customizado removido — v1.0

### Active

- [ ] Corrigir layout de todas as páginas seguindo DESIGN.md
- [ ] Corrigir responsividade em todas as páginas (mobile/tablet/desktop)
- [ ] Corrigir tema dark mode consistente com DESIGN.md
- [ ] Corrigir funcionalidades quebradas após refatoração
- [ ] Aplicar tokens de cor do DESIGN.md em todos os componentes
- [ ] Corrigir Sidebar/BottomNav para layout correto
- [ ] Corrigir espaçamentos, fontes e border-radius conforme DESIGN.md

### Out of Scope

- Alterar lógica de negócio (services, hooks, utils) — refatoração é visual apenas
- Mudar autenticação ou perfil de usuários — funcionalidade preservada
- Alterar fluxo offline/sync — funcionalidade preservada
- Adicionar novas funcionalidades — foco em corrigir o que existe
- Mudar infraestrutura (Vite, PWA, Workbox) — stack preservada

## Context

- **Stack:** React 19 + TypeScript + Vite 8 + Supabase + Workbox (PWA)
- **UI:** shadcn/ui + Tailwind CSS v4 (instalado no milestone v1.0)
- **Design System:** DESIGN.md (Wibify) — fonte de verdade para cores, fontes, espaçamentos, componentes
- **Problema atual:** Após migração para shadcn/Tailwind, páginas ficaram com layout quebrado, classes incorretas, responsividade inconsistente
- **Estrutura:** feature-first (features/, entities/, shared/)
- **Lint:** ~180 erros pré-existentes (dívida técnica)
- **Testes:** Vitest + Playwright (infra quebrada, 17/18 falhas)
- **Temas:** Apenas dark mode (conforme DESIGN.md — sistema é dark-only)

## Constraints

- **DESIGN.md como fonte de verdade** — todas as decisões visuais seguem o Wibify design system
- **Dark mode only** — DESIGN.md especifica sistema exclusivamente dark (#080706 background)
- **Zero quebra de funcionalidade** — correção é visual apenas, lógica preservada
- **Tailwind CSS v4** — usar utility classes, não CSS custom
- **shadcn/ui** — componentes base, customizados via DESIGN.md tokens
- **Responsividade** — mobile-first, breakpoints sm/md/lg/xl

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| DESIGN.md como fonte de verdade | Sistema de design consistente, profissional | — Pending |
| Dark mode only | DESIGN.md especifica sistema exclusivamente dark | — Pending |
| Correção página por página | Reduz risco, permite validação incremental | — Pending |
| Preservar estrutura feature-first | Organização estabelecida no v1.0 | — Pending |
| Tailwind utilities sobre CSS custom | Consistência com Tailwind v4 | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-06-12 after milestone v1.1 started*
