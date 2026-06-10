---
phase: 06-features-medias
plan: 01
subsystem: herd
tags: [feature-first, shadcn, tailwind, migration, herd, lotes]
dependency_graph:
  requires: []
  provides: [herd-feature, combobox-wrapper, datepicker-wrapper]
  affects: [App.tsx]
tech_stack:
  added: [cmdk, react-day-picker, react-hook-form, zod, @hookform/resolvers]
  patterns: [feature-first, barrel-exports, offline-first, combobox, datepicker]
key_files:
  created:
    - src/features/herd/components/HerdPage.tsx
    - src/features/herd/components/LotCard.tsx
    - src/features/herd/components/LotForm.tsx
    - src/features/herd/components/BulkLotForm.tsx
    - src/features/herd/components/LotFilters.tsx
    - src/features/herd/components/StatCards.tsx
    - src/features/herd/hooks/useHerd.ts
    - src/features/herd/hooks/useLotFilters.ts
    - src/features/herd/services/herdService.ts
    - src/components/ui/command.tsx
    - src/components/ui/calendar.tsx
    - src/components/ui/radio-group.tsx
    - src/components/ui/combobox.tsx
    - src/components/ui/date-picker.tsx
  modified:
    - src/App.tsx
    - package.json
    - src/features/herd/index.ts
decisions:
  - "Combobox shadcn (Command + Popover) substitui dropdown customizado para seleção de pasto"
  - "DatePicker (Calendar + Popover) reutilizável para filtros de data"
  - "AlertDialog shadcn substitui window.confirm() para exclusão de lote"
  - "Zero CSS inline — todas as classes são Tailwind com arbitrary values do DESIGN.md"
  - "Feature herd com barrel exports seguindo padrão supplements/users"
metrics:
  duration: 13m 24s
  completed: 2026-06-10T00:21:09Z
  tasks: 4
  files: 18
---

# Phase 6 Plan 01: Migração Herd/Lotes para Feature-First Summary

Página de Rebanho/Lotes (742 linhas monolíticas) migrada para estrutura feature-first com 6 componentes shadcn + Tailwind CSS, seguindo DESIGN.md como fonte de verdade.

## O que foi feito

### Task 1: Instalar componentes shadcn necessários
- Instalados via CLI: `command.tsx`, `calendar.tsx`, `radio-group.tsx`
- Criados wrappers reutilizáveis: `combobox.tsx` (Command + Popover com busca), `date-picker.tsx` (Calendar + Popover com formatação pt-BR)
- Instaladas dependências: `react-hook-form`, `zod`, `@hookform/resolvers`
- **Commit:** `af23cee`

### Task 2: Criar estrutura feature/herd com hooks e services
- `useHerd`: hook encapsulando 4 `useOfflineData` calls (lots, pastures, supplements, retiros) com contextKey para particionamento de cache offline
- `useLotFilters`: hook com estado de filtros (retiro, data início, data fim) e função `applyFilters`
- `herdService`: operações CRUD (create, update, delete, createBulk) com sanitização de dados
- Barrel exports configurado
- **Commit:** `1d3bd3e`

### Task 3: Criar componentes UI da feature herd
- `StatCards`: 3 cards shadcn (Total Animais, Consumo Médio/Animal, Consumo Total Diário) com ícones lucide
- `LotFilters`: Select para retiro (admin only) + 2 DatePicker para período + botão FILTRAR
- `LotCard`: card individual com AlertDialog para confirmação de exclusão (substitui window.confirm)
- `LotForm`: Dialog com Combobox shadcn para seleção pesquisável de pasto + Select para suplemento
- `BulkLotForm`: Dialog com tabela shadcn editável para criação em massa de lotes
- `HerdPage`: página principal compondo todos os sub-componentes com loading state
- **Zero CSS inline** — todas as classes são Tailwind com arbitrary values do DESIGN.md
- **Commit:** `75ca96d`

### Task 4: Atualizar App.tsx e barrel exports
- Removido import de `src/pages/Herd.tsx`
- Adicionado import de `HerdPage` de `features/herd`
- Rota `/rebanho` atualizada para usar `<HerdPage profile={profile} />`
- Fix: removido `table` do classNames do calendar.tsx (incompatível com react-day-picker v10)
- Build sem erros
- **Commit:** `52e0ed8`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Componentes shadcn instalados em diretório errado**
- **Found during:** Task 1
- **Issue:** shadcn CLI criou arquivos em `@/components/ui/` em vez de `src/components/ui/` (problema de path alias)
- **Fix:** Movidos manualmente para `src/components/ui/` e removido diretório `@/`
- **Files:** command.tsx, calendar.tsx, radio-group.tsx

**2. [Rule 1 - Bug] Calendar classNames incompatível com react-day-picker v10**
- **Found during:** Task 4
- **Issue:** Propriedade `table` não existe no tipo `ClassNames` do react-day-picker v10
- **Fix:** Removida propriedade `table` do classNames no calendar.tsx
- **Files:** src/components/ui/calendar.tsx
- **Commit:** `52e0ed8`

**3. [Rule 1 - Bug] Imports não utilizados**
- **Found during:** Tasks 2, 3
- **Issue:** `useMemo` em useHerd.ts, `Lot` em herdService.ts, `MapPin`/`Pasture`/`Supplement` em LotCard.tsx, `X` em BulkLotForm.tsx
- **Fix:** Removidos imports não utilizados
- **Files:** useHerd.ts, herdService.ts, LotCard.tsx, BulkLotForm.tsx

## Verificação

- ✅ 6 componentes criados (HerdPage, LotCard, LotForm, BulkLotForm, LotFilters, StatCards)
- ✅ 2 hooks criados (useHerd, useLotFilters)
- ✅ 1 service criado (herdService)
- ✅ 3 componentes shadcn instalados (command, calendar, radio-group)
- ✅ 2 wrappers reutilizáveis (combobox, date-picker)
- ✅ Barrel exports configurado
- ✅ App.tsx atualizado
- ✅ Zero CSS inline (grep `style={{` retorna 0)
- ✅ Build sem erros (`npm run build` passa)
- ✅ Todas as cores seguem DESIGN.md (bg-[#080706], text-[#fafafa], accent-[#c9e265], border-[#ffffff29])

## Componentes shadcn utilizados

Card, Dialog, AlertDialog, Select, Badge, Button, Input, Label, Table, Popover, Command, Calendar, Skeleton

## Self-Check: PASSED

- ✅ 15/15 arquivos criados verificados
- ✅ 4/4 commits verificados (af23cee, 1d3bd3e, 75ca96d, 52e0ed8)
- ✅ Build sem erros
- ✅ Zero CSS inline
