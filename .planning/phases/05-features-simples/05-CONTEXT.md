# Phase 5: Features Simples - Context

**Gathered:** 2026-06-09
**Status:** Ready for planning

<domain>
## Phase Boundary

Migrar Auth (Login + Signup), Supplements, Users e Approvals para padrão feature-first com componentes shadcn/ui + Tailwind CSS. Zero CSS customizado inline — tudo com classes Tailwind. Funcionalidade existente preservada (auth Supabase, offline-first, permissões, convites).

</domain>

<decisions>
## Implementation Decisions

### Estrutura interna das features
- **D-01:** Decomposição completa — cada feature com `components/`, `hooks/`, `services/` dedicados dentro de `features/{name}/`
- **D-02:** Service dedicado por feature — cada feature tem seu próprio service (authService, supplementsService, usersService) com chamadas Supabase
- **D-03:** Hooks compartilhados (useOfflineData, useTheme, etc.) movidos para `shared/hooks/` — features importam de lá
- **D-04:** Barrel exports (index.ts) em cada feature e sub-pasta — importação limpa: `import { LoginForm } from '@features/auth'`

### Confirmações e diálogos
- **D-05:** AlertDialog shadcn para todas as confirmações destrutivas — substituir `window.confirm()` em Supplements (excluir suplemento) e Users (remover membro)
- **D-06:** DropdownMenu inline para seleção de roles na tabela Users — substituir `<select>` nativo, manter edição rápida inline

### Tabela de Users
- **D-07:** DataTable shadcn completo para lista de membros — com sorting e filtering integrado
- **D-08:** Filter integrado ao DataTable — busca por nome/cargo como column filter, elimina Input de busca separado
- **D-09:** Responsivo: tabela DataTable em desktop, cards empilhados em mobile (padrão data-label) — mantém UX mobile atual com implementação shadcn

### CSS inline vs Tailwind
- **D-10:** Tailwind puro — zero inline styles. Valores dinâmicos (ex: cores por role) usam arbitrary values do Tailwind com template literals
- **D-11:** Grafismo decorativo (`grafismo-m`) mantido como classe Tailwind — preserva identidade visual das páginas auth
- **D-12:** Todos os `<style>` blocks locais (Supplements, Users) removidos — substituídos por classes Tailwind

### Auth (Login + Signup)
- **D-13:** Login/Signup usam Card, Input, Button do shadcn — substituir classes `card`, `btn-primary`, `input-field`
- **D-14:** Formulários com Label do shadcn — labels atuais com estilo uppercase/letter-spacing convertidos para Tailwind

### Approvals
- **D-15:** Approvals já usa Tailwind — apenas reorganizar na estrutura feature-first (`features/approvals/`), sem alterações visuais significativas

### the agent's Discretion
- Decomposição exata dos sub-componentes dentro de cada feature
- Estrutura de colunas do DataTable (quais colunas, ordenação padrão)
- Implementação específica da responsividade DataTable desktop / cards mobile
- Arbitrary values exatos para cores dinâmicas de roles

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `DESIGN.md` — Fonte de verdade para design do sistema (cores, tipografia, componentes, tokens)

### Requirements
- `.planning/REQUIREMENTS.md` §PAGE-06 — Refatorar Auth (login, registro) para shadcn
- `.planning/REQUIREMENTS.md` §PAGE-07 — Refatorar Supplements para shadcn
- `.planning/REQUIREMENTS.md` §PAGE-08 — Refatorar Users/Admin para shadcn
- `.planning/REQUIREMENTS.md` §PAGE-09 — Refatorar Approvals para shadcn
- `.planning/REQUIREMENTS.md` §ARCH-01 a ARCH-05 — Estrutura feature-first, barrel exports

### Código existente
- `src/pages/Login.tsx` — Página de login atual (94 linhas)
- `src/pages/Signup.tsx` — Página de cadastro atual (220 linhas)
- `src/pages/Supplements.tsx` — Página de suplementos atual (266 linhas)
- `src/pages/Users.tsx` — Página de usuários atual (582 linhas)
- `src/pages/ApprovalsPage.tsx` — Página de aprovações atual (45 linhas, já Tailwind)
- `src/components/transfers/TransferApprovals.tsx` — Componente reutilizado por Approvals

### Convenções
- `.planning/codebase/CONVENTIONS.md` — Padrões de nomenclatura, organização, styling
- `.planning/codebase/STRUCTURE.md` — Estrutura atual do codebase

### Contexto anterior
- `.planning/phases/04-arquitetura-feature-sliced-layout/04-CONTEXT.md` — Decisões de arquitetura feature-sliced

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **24 componentes shadcn/ui** em `src/components/ui/` — Button, Card, Input, Label, Table, DataTable, Select, DropdownMenu, AlertDialog, Badge, Dialog, Switch, Skeleton, etc.
- **useOfflineData hook** — hook de dados offline-first usado por Supplements e Users
- **Logo component** — usado em Login e Signup
- **TransferApprovals** — componente existente reutilizado por ApprovalsPage

### Established Patterns
- **Componentes: `React.FC<Props>`** — interface Props acima do componente
- **Services: `export const ServiceName = { ... }`** — padrão objeto literal
- **Hooks: `export function useHookName()`** — named export
- **CSS variables: `var(--bg-primary)`, `var(--text-primary)`** — para tema (serão substituídas por Tailwind)
- **Lazy loading** — páginas secundárias usam React.lazy

### Integration Points
- **App.tsx** — rotas e layout principal (Sidebar + BottomNav + Routes)
- **src/types/index.ts** — barrel de tipos de domínio (Profile, Supplement, etc.)
- **src/lib/supabase.ts** — cliente Supabase (usado por todos os services)
- **features/{name}/index.ts** — barrel exports já criados (vazios)

</code_context>

<specifics>
## Specific Ideas

- DataTable shadcn com filter integrado para Users — busca por nome ou cargo diretamente na tabela
- AlertDialog shadcn para confirmações destrutivas — consistente com design system, acessível
- DropdownMenu inline para roles — edição rápida sem popover pesado
- Tailwind arbitrary values para cores dinâmicas de roles (ex: `bg-[${color}20]`)
- Grafismo decorativo mantido nas páginas auth como classe Tailwind

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 05-features-simples*
*Context gathered: 2026-06-09*
