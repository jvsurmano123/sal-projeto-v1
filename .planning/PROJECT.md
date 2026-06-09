# SAL Distribuição — Refatoração Visual

## What This Is

Refatoração visual completa do aplicativo SAL Distribuição (gestão de distribuição de suplementos em fazendas) para usar shadcn/ui + Tailwind CSS v4. O objetivo é modernizar o visual seguindo boas práticas de frontend, sem alterar nenhuma funcionalidade existente. O app é uma PWA offline-first com React 19, TypeScript 6, Vite 8 e Supabase.

## Core Value

Todas as funcionalidades existentes devem continuar funcionando exatamente como antes — offline-first, sincronização, auth, rotas, mapas, relatórios. A refatoração é puramente visual e de organização de código.

## Requirements

### Validated

- ✓ App funcional com React 19 + TypeScript 6 + Vite 8 — existing
- ✓ PWA offline-first com Workbox — existing
- ✓ Autenticação Supabase com perfis e roles — existing
- ✓ Sincronização offline (distribuições e transferências) — existing
- ✓ Dashboard com métricas e gráficos — existing
- ✓ Gestão de pastos com bloqueio e mapas Leaflet — existing
- ✓ Sistema de transferências com wizard multi-etapa — existing
- ✓ Exportação PDF/Excel — existing
- ✓ Tema claro/escuro — existing
- ✓ Navegação mobile (BottomNav + Sidebar) — existing

### Active

- [ ] Instalar e configurar shadcn/ui + Tailwind CSS v4
- [ ] Substituir todos os componentes UI por equivalentes shadcn (Button, Input, Card, Dialog, Table, Select, etc.)
- [ ] Refatorar todas as páginas para usar componentes shadcn
- [ ] Remover todo CSS customizado (index.css, App.css)
- [ ] Reorganizar estrutura de pastas por feature
- [ ] Manter todas as funcionalidades intactas (offline, sync, auth, rotas, mapas, relatórios)
- [ ] Manter tema claro/escuro funcional com shadcn
- [ ] Manter responsividade mobile (BottomNav + Sidebar)

### Out of Scope

- Alterar lógica de negócio (services, hooks, utils)
- Mudar autenticação ou perfil de usuários
- Alterar fluxo offline/sync
- Mudar rotas ou navegação
- Alterar integrações Supabase (RPC, Realtime)
- Adicionar novas funcionalidades
- Mudar infraestrutura (Vite, PWA, Workbox)

## Context

- **Stack atual:** React 19 + TypeScript 6 + Vite 8 + Supabase + Workbox (PWA)
- **CSS atual:** 3146 linhas de CSS customizado em index.css + App.css
- **Componentes:** Mix de componentes customizados com CSS próprio
- **Organização atual:** components/, pages/, hooks/, services/, contexts/, utils/, lib/, types/
- **Tema:** CSS custom properties para claro/escuro com detecção de SO
- **Mobile:** BottomNav + Sidebar responsiva, PWA instalável
- **Testes:** Vitest + Playwright (E2E) + @testing-library/react

## Constraints

- **Tech Stack**: Manter React 19 + TypeScript 6 + Vite 8 + Supabase — não trocar framework
- **Funcionalidade**: Zero quebra de funcionalidade existente — refatoração é puramente visual
- **Performance**: App deve manter tempo de carregamento e performance offline
- **Compatibilidade**: Manter compatibilidade com PWA (service worker, cache, manifest)
- **Acessibilidade**: Seguir padrões de acessibilidade do shadcn (aria labels, keyboard nav)

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| shadcn/ui como base de componentes |生态系统 rico, acessível, Tailwind-native, sem bundle desnecessário | — Pending |
| Tailwind CSS v4 | Versão mais recente, melhor performance, CSS-first config | — Pending |
| Organização por feature | Facilita manutenção e localização de código relacionado | — Pending |
| Remover CSS customizado | shadcn+Tailwind substitui todo o CSS manual, reduz manutenção | — Pending |
| Fase a fase | Reduz risco, permite validação incremental | — Pending |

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
*Last updated: 2026-06-09 after initialization*
