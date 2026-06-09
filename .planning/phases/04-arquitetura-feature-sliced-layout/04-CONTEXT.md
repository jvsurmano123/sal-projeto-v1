# Phase 4: Arquitetura Feature-Sliced + Layout - Context

**Gathered:** 2026-06-09
**Status:** Ready for planning

<domain>
## Phase Boundary

Criar estrutura feature-first organizada (shared/, entities/, features/), migrar Sidebar e BottomNav para componentes shadcn, configurar barrel exports para importações limpas. Foco em organização de código e layout — sem alterar funcionalidade.

</domain>

<decisions>
## Implementation Decisions

### Estrutura Feature-Sliced
- **D-01:** Entities mapeadas por domínios do banco Supabase: auth, farms, pastures, lots, supplements, transfers
- **D-02:** Cada pasta entity com types/ e service layer dedicados
- **D-03:** 1 feature por página — cada página existente vira 1 feature: dashboard, auth, supplements, users, approvals, herd, field, transfers, pastures, reports, settings
- **D-04:** Estrutura base: `shared/ui/`, `shared/lib/`, `shared/types/` + `entities/{domain}/` + `features/{page}/`

### Migração Sidebar
- **D-05:** Usar componente Sidebar nativo do shadcn/ui (já tem suporte a colapsável, grupos, badges)
- **D-06:** Decompor em sub-componentes: SidebarNav (links), SidebarHeader (logo+theme), SidebarFooter (sync+logout) — cada parte em arquivo separado
- **D-07:** Badge para indicar sync pendente e aprovações (recurso existente do shadcn)

### Migração BottomNav
- **D-08:** Usar shadcn Button variant ghost para itens de navegação
- **D-09:** Badge do shadcn para contadores (sync pendente, aprovações)
- **D-10:** Separator para dividir seções do menu

### Barrel Exports
- **D-11:** Re-exportar tudo em cada index.ts — importação limpa: `import { Button } from '@shared/ui'`
- **D-12:** Barrel exports em shared/, entities/ e features/

### the agent's Discretion
- Exata decomposição dos sub-componentes da Sidebar
- Ordem de implementação dos arquivos
- Detalhes de responsividade do layout principal

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Arquitetura Feature-Sliced
- `.planning/REQUIREMENTS.md` §ARCH-01 a ARCH-05 — Requisitos de estrutura feature-first, barrel exports
- `.planning/REQUIREMENTS.md` §LAYT-01 a LAYT-04 — Requisitos de layout e navegação

### Componentes Shadcn
- `.planning/codebase/STRUCTURE.md` — Estrutura atual do codebase, mapeamento de componentes
- `.planning/codebase/ARCHITECTURE.md` — Arquitetura em camadas, fluxo de dados

### Design System
- `DESIGN.md` — Fonte de verdade para design, tokens, cores, tipografia

### Convenções
- `.planning/codebase/CONVENTIONS.md` — Padrões de nomenclatura, organização de imports, padrões de componentes

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **24 componentes shadcn/ui** já instalados em `src/components/ui/` — Button, Badge, Card, Dialog, Sheet, Separator, etc.
- **SyncStatus.tsx** — indicador de sync já migrado para Tailwind (Fase 3)
- **OfflineBanner.tsx** — banner offline já migrado para Tailwind (Fase 3)
- **ErrorBoundary.tsx** — boundary de erros já funcional

### Established Patterns
- **Componentes usam `React.FC<Props>`** — interface Props definida acima do componente
- **Services usam export const ServiceName = { ... }** — padrão objeto literal
- **Hooks usam export function useHookName()** — named export
- **Lazy loading** — páginas secundárias usam React.lazy, core pages são importadas diretamente
- **CSS variables** — `var(--bg-primary)`, `var(--text-primary)` para tema

### Integration Points
- **App.tsx** — root com auth + rotas + layout (Sidebar + BottomNav + Routes)
- **ThemeContext.tsx** — provider de tema usado por Sidebar e BottomNav
- **src/types/index.ts** — barrel de tipos de domínio (223 linhas)

</code_context>

<specifics>
## Specific Ideas

- Sidebar shadcn nativa com grupos de navegação e badge para sync
- BottomNav mobile funcional e bonito com shadcn primitives
- Barrel exports para importações limpas em todo o projeto

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 04-arquitetura-feature-sliced-layout*
*Context gathered: 2026-06-09*
