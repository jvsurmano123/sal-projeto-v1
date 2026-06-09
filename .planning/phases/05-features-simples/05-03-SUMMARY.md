---
phase: 05-features-simples
plan: 03
subsystem: ui
tags: [react, tailwind, shadcn, tanstack-table, feature-sliced, users, approvals]

# Dependency graph
requires:
  - phase: 04-arquitetura-feature-sliced-layout
    provides: feature-sliced structure, shadcn components base
  - phase: 05-features-simples (05-01, 05-02)
    provides: auth and supplements feature patterns
provides:
  - features/users/ com estrutura completa (components, hooks, services)
  - features/approvals/ reorganizada em feature-first
  - TeamTable com @tanstack/react-table (sorting, filtering)
  - TeamCard para mobile (cards com data-label pattern)
  - RoleBadge, RetiroManager, InviteSection com shadcn
  - AlertDialog substituindo window.confirm() para remoção
  - DropdownMenu substituindo <select> nativo para roles
affects: [06, 07, 08]

# Tech tracking
tech-stack:
  added: [@tanstack/react-table]
  patterns: [DataTable desktop + cards mobile, thin wrapper pages, feature-first barrel exports]

key-files:
  created:
    - src/features/users/services/usersService.ts
    - src/features/users/hooks/useTeam.ts
    - src/features/users/components/UsersPage.tsx
    - src/features/users/components/TeamTable.tsx
    - src/features/users/components/TeamCard.tsx
    - src/features/users/components/RoleBadge.tsx
    - src/features/users/components/RetiroManager.tsx
    - src/features/users/components/InviteSection.tsx
    - src/features/approvals/components/ApprovalsPage.tsx
  modified:
    - src/features/users/index.ts
    - src/features/approvals/index.ts
    - src/pages/Users.tsx
    - src/pages/ApprovalsPage.tsx
    - package.json

key-decisions:
  - "Viewer role adicionado ao roleLabels/roleColors (existia no type mas não no plano)"
  - "@tanstack/react-table instalado com --legacy-peer-deps (conflito com @dyad-sh/react-vite-component-tagger)"
  - "TeamTable usa Table shadcn diretamente (sem wrapper data-table.tsx)"

patterns-established:
  - "DataTable desktop + cards mobile: hidden lg:block para Table, lg:hidden para Cards"
  - "style prop apenas para valores dinâmicos (cores de role) — resto via Tailwind arbitrary values"

requirements-completed: [PAGE-08, PAGE-09, ARCH-03, ARCH-04, ARCH-05, CUST-04]

# Metrics
duration: 8min
completed: 2026-06-09
---

# Phase 5 Plan 03: Users/Admin + Approvals Summary

**Página de usuários migrada para feature-first com DataTable @tanstack/react-table, DropdownMenu para roles, AlertDialog para remoção — 582 linhas reduzidas para thin wrapper de 13 linhas**

## Performance

- **Duration:** 8 min
- **Started:** 2026-06-09T23:07:22Z
- **Completed:** 2026-06-09T23:15:49Z
- **Tasks:** 5/5 completas
- **Files modified:** 13

## Accomplishments
- Users.tsx reduzida de 582 para 13 linhas — todo CSS inline e <style> block (112 linhas) removidos
- DataTable desktop com @tanstack/react-table (sorting, filtering) + cards mobile (data-label pattern)
- DropdownMenu shadcn substitui <select> nativo para edição de roles
- AlertDialog shadcn substitui window.confirm() para remoção de membro
- Approvals reorganizada em features/approvals/ sem alterações visuais

## Task Commits

Cada task foi cometida atomicamente:

1. **Task 1: Criar estrutura features/users/** - `020210c` (feat)
2. **Task 2: Criar RoleBadge, RetiroManager, InviteSection** - `88f9701` (feat)
3. **Task 3: Criar TeamTable e TeamCard** - `83063bb` (feat)
4. **Task 4: Criar UsersPage e refatorar Users.tsx** - `dc052f3` (feat)
5. **Task 5: Reorganizar Approvals** - `295695a` (feat)

## Files Created/Modified
- `src/features/users/services/usersService.ts` - Service com updateRole, removeMember, addRetiro, removeRetiro
- `src/features/users/hooks/useTeam.ts` - Hook encapsulando useOfflineData para profiles + retiros
- `src/features/users/components/UsersPage.tsx` - Página completa com header, busca, DataTable/cards, invite
- `src/features/users/components/TeamTable.tsx` - DataTable desktop com sorting, filtering, AlertDialog
- `src/features/users/components/TeamCard.tsx` - Cards mobile com DropdownMenu, AlertDialog
- `src/features/users/components/RoleBadge.tsx` - Badge colorido por role (inclui viewer)
- `src/features/users/components/RetiroManager.tsx` - Gerenciamento de vínculos de retiro com DropdownMenu
- `src/features/users/components/InviteSection.tsx` - Seção de convite com botão copiar link
- `src/features/approvals/components/ApprovalsPage.tsx` - Página de aprovações reorganizada em feature
- `src/features/users/index.ts` - Barrel exports com 8 membros
- `src/features/approvals/index.ts` - Barrel exports com ApprovalsPage
- `src/pages/Users.tsx` - Thin wrapper (13 linhas, era 582)
- `src/pages/ApprovalsPage.tsx` - Thin wrapper (13 linhas)

## Decisions Made
- **Viewer role adicionado**: Profile type inclui 'viewer' mas plano não cobria — adicionado ao roleLabels/roleColors para evitar badge indefinido
- **@tanstack/react-table com --legacy-peer-deps**: Conflito de peer dependency com @dyad-sh/react-vite-component-tagger (vite@8 vs vite@^3-6)
- **Sem wrapper data-table.tsx**: TeamTable usa Table/TableBody/TableCell shadcn diretamente com @tanstack/react-table — mais flexível que wrapper genérico

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Adicionado role 'viewer' ao RoleBadge**
- **Found during:** Task 2 (RoleBadge implementation)
- **Issue:** Profile type define role como union incluindo 'viewer', mas plano só listava 5 roles (admin, controller, foreman, cowboy, supplementer)
- **Fix:** Adicionado viewer: 'Visualizador' ao roleLabels e viewer: '#607d8b' ao roleColors
- **Files modified:** src/features/users/components/RoleBadge.tsx
- **Verification:** Build passa, todos os roles do type estão cobertos
- **Committed in:** 88f9701 (Task 2 commit)

**2. [Rule 3 - Blocking] Instalado @tanstack/react-table**
- **Found during:** Task 3 (TeamTable implementation)
- **Issue:** @tanstack/react-table não estava no package.json — dependência bloqueante para TeamTable
- **Fix:** `npm install @tanstack/react-table --legacy-peer-deps`
- **Files modified:** package.json, package-lock.json
- **Verification:** Import funciona, build passa
- **Committed in:** 020210c (Task 1 commit — instalado antecipadamente)

**3. [Rule 1 - Bug] Import type-only para verbatimModuleSyntax**
- **Found during:** Task 3 (TeamTable LSP check)
- **Issue:** ColumnDef, SortingState, ColumnFiltersState importados como valores mas são tipos — TS erro com verbatimModuleSyntax
- **Fix:** Separado em import type { ColumnDef, SortingState, ColumnFiltersState }
- **Files modified:** src/features/users/components/TeamTable.tsx
- **Verification:** LSP error resolvido, build passa
- **Committed in:** 83063bb (Task 3 commit)

---

**Total deviations:** 3 auto-fixed (1 missing critical, 1 blocking, 1 bug)
**Impact on plan:** Todas as correções necessárias para corretude. Sem scope creep.

## Issues Encountered
- Conflito de peer dependency ao instalar @tanstack/react-table (vite@8 vs @dyad-sh/react-vite-component-tagger que exige vite@^3-6) — resolvido com --legacy-peer-deps

## Verification Results
- `style=` count: 3 (apenas RoleBadge, TeamCard, TeamTable — dots de cor dinâmica, aceitável)
- `<style>` count: 0 em todos os arquivos ✅
- `confirm()` count: 0 em todos os arquivos ✅
- `<select>` count: 0 em todos os arquivos ✅
- `npm run build`: Sucesso sem erros ✅
- Users.tsx: 13 linhas (thin wrapper) ✅

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Features users e approvals completamente reorganizadas em feature-first
- Padrão DataTable desktop + cards mobile estabelecido para futuras páginas com dados tabulares
- Próximo: Plan 05-04 (último da fase 5)

---
*Phase: 05-features-simples*
*Completed: 2026-06-09*

## Self-Check: PASSED

- All 13 files found ✅
- All 5 commits found ✅
- Build passes ✅
- Zero <style> blocks ✅
- Zero confirm() calls ✅
- Zero <select> elements ✅
