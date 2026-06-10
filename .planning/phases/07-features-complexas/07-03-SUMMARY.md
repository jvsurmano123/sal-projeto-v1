---
phase: 07-features-complexas
plan: 03
subsystem: ui
tags: [react, pastures, leaflet, transfer-history, shadcn, tailwind, tabs, dialog, feature-first]

# Dependency graph
requires:
  - phase: 07-features-complexas
    plan: 02
    provides: padrões feature-first, TransferStepper, shadcn components
provides:
  - Pastos feature-first com 11 arquivos (hooks, components, barrel exports)
  - usePastures hook com 5 useOfflineData calls + derived data
  - PastureMap com Card + Badge + Dialog shadcn ao redor do mapa Leaflet
  - PasturesPage com Tabs shadcn (Mapa, Cadastro, Retiros, Importação)
  - 3 sub-páginas migradas (Cadastro, Retiros, Importação) com shadcn
  - Transfer History feature-first com 4 arquivos (hook, components, barrel)
  - TransferHistoryPage com AlertDialog para exclusão e reversão
  - 5 thin wrappers em src/pages/ (8 linhas cada)
affects: []

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Tabs shadcn para sub-navegação de pastos (Mapa, Cadastro, Retiros, Importação)"
    - "Card + Badge + Dialog shadcn ao redor do mapa Leaflet"
    - "Bulk actions com AlertDialog para exclusão em massa"
    - "TransferCard com expansão inline e status badges"
    - "Skeleton shadcn para loading states"

key-files:
  created:
    - src/features/pastures/hooks/usePastures.ts
    - src/features/pastures/components/PasturesPage.tsx
    - src/features/pastures/components/PastureMap.tsx
    - src/features/pastures/components/PastureCard.tsx
    - src/features/pastures/components/PastureList.tsx
    - src/features/pastures/components/PastureFilters.tsx
    - src/features/pastures/components/PastureDetail.tsx
    - src/features/pastures/components/PastureCadastroPage.tsx
    - src/features/pastures/components/PastureRetirosPage.tsx
    - src/features/pastures/components/PastureImportacaoPage.tsx
    - src/features/transfer-history/hooks/useTransferHistory.ts
    - src/features/transfer-history/components/TransferHistoryPage.tsx
    - src/features/transfer-history/components/TransferCard.tsx
    - src/features/transfer-history/index.ts
  modified:
    - src/features/pastures/index.ts
    - src/pages/Pastures.tsx
    - src/pages/PastureCadastroPage.tsx
    - src/pages/PastureRetirosPage.tsx
    - src/pages/PastureImportacaoPage.tsx
    - src/pages/TransferHistory.tsx

key-decisions:
  - "Tabs shadcn substitui PasturesSubNav + PasturesLayout para sub-navegação"
  - "PastureMap mantém Leaflet (MapContainer, TileLayer, GeoJSON) — protegido do Preflight pela Fase 1"
  - "PastureMap usa Dialog shadcn para detalhes do pasto ao clicar"
  - "PastureDetail usa Dialog + AlertDialog shadcn para edição/exclusão"
  - "Bulk delete com AlertDialog shadcn substitui window.confirm()"
  - "TransferHistory usa dois AlertDialogs: um para exclusão, outro para reversão"
  - "Leaflet GeoJSON styles são API do Leaflet (não CSS inline) — aceitos como obrigatórios"

patterns-established:
  - "Tabs shadcn para sub-navegação de páginas com múltiplas sub-páginas"
  - "Card shadcn como container do mapa Leaflet com header e badge"

requirements-completed: [PAGE-03, PAGE-12, ARCH-03, ARCH-04]

# Metrics
duration: 19min
completed: 2026-06-10
---

# Phase 7 Plan 03: Pastos (Leaflet) + TransferHistory Summary

**Pastos feature-first com 11 arquivos: usePastures hook (5 useOfflineData calls), PastureMap com Card+Dialog shadcn, Tabs shadcn para sub-navegação, 3 sub-páginas migradas. Transfer History com 4 arquivos: TransferHistoryPage com AlertDialog para exclusão/reversão. 5 thin wrappers com 8 linhas cada.**

## Performance

- **Duration:** 19 min
- **Started:** 2026-06-10T02:48:26Z
- **Completed:** 2026-06-10T03:08:08Z
- **Tasks:** 4
- **Files modified:** 20 (14 created + 6 modified)

## Accomplishments

- Pastures.tsx (888 linhas) decomposto em 11 arquivos feature-first + thin wrapper de 8 linhas
- usePastures hook com 5 useOfflineData calls (retiros, pastures, lots, supplements, reservoirs) + derived data (pasturesBaseForList, pasturesDisplayedInList)
- PastureMap migrado de src/components/ para features/pastures/components/ com Card shadcn ao redor do mapa Leaflet
- Dialog shadcn para detalhes do pasto ao clicar no mapa
- PasturesPage com Tabs shadcn para sub-navegação (Mapa, Cadastro, Retiros, Importação) substituindo PasturesLayout + PasturesSubNav
- PastureCard com Card + Checkbox + Badge shadcn
- PastureList com lista de PastureCard + empty states com Link para importação/cadastro
- PastureFilters com Select + Input shadcn para busca e filtro de retiro
- PastureDetail com Dialog + AlertDialog shadcn para edição/exclusão de pasto
- PastureCadastroPage (171 linhas) migrada com Card + Input + Select + Button shadcn
- PastureRetirosPage (231 linhas) migrada com Card + AlertDialog shadcn para exclusão
- PastureImportacaoPage (606 linhas) migrada com Card + Dialog + Select shadcn para importação KML
- TransferHistory.tsx (614 linhas) decomposto em 4 arquivos feature-first + thin wrapper de 8 linhas
- useTransferHistory hook com listagem via TransferService
- TransferCard com Card + Badge + Button shadcn e expansão inline
- TransferHistoryPage (224 linhas) com Skeleton loading, AlertDialog para exclusão e reversão
- 5 thin wrappers em src/pages/ com 8 linhas cada (eram 888, 171, 231, 606, 614)
- Zero inline styles em todos os arquivos — tudo Tailwind com cores da marca (bg-[#080706], text-[#c9e265])
- Bulk actions com AlertDialog shadcn substituindo window.confirm()

## Task Commits

Each task was committed atomically:

1. **Task 1: Hook usePastures + 4 componentes de listagem** - `fd26b62` (feat)
2. **Task 2: PastureMap migrado + PasturesPage com Tabs shadcn** - `0e437f6` (feat)
3. **Task 3: 3 sub-páginas migradas + 4 thin wrappers** - `bfd739f` (feat)
4. **Task 4: Feature transfer-history completa** - `6aec2cc` (feat)

## Files Created/Modified

- `src/features/pastures/hooks/usePastures.ts` — Hook com 5 useOfflineData calls + derived data (153 linhas)
- `src/features/pastures/components/PasturesPage.tsx` — Página principal com Tabs shadcn (641 linhas)
- `src/features/pastures/components/PastureMap.tsx` — Mapa Leaflet com Card + Dialog shadcn (255 linhas)
- `src/features/pastures/components/PastureCard.tsx` — Card de pasto com Checkbox + Badge (113 linhas)
- `src/features/pastures/components/PastureList.tsx` — Lista de PastureCard com empty states (95 linhas)
- `src/features/pastures/components/PastureFilters.tsx` — Filtros com Select + Input shadcn (68 linhas)
- `src/features/pastures/components/PastureDetail.tsx` — Dialog de edição com AlertDialog para exclusão (285 linhas)
- `src/features/pastures/components/PastureCadastroPage.tsx` — Cadastro manual com Card + Input + Select (163 linhas)
- `src/features/pastures/components/PastureRetirosPage.tsx` — Gestão de retiros com Card + AlertDialog (215 linhas)
- `src/features/pastures/components/PastureImportacaoPage.tsx` — Importação KML com Card + Dialog (479 linhas)
- `src/features/pastures/index.ts` — Barrel exports (6 exports)
- `src/features/transfer-history/hooks/useTransferHistory.ts` — Hook com listagem via TransferService (33 linhas)
- `src/features/transfer-history/components/TransferHistoryPage.tsx` — Página com Skeleton + AlertDialog (224 linhas)
- `src/features/transfer-history/components/TransferCard.tsx` — Card com expansão + status badges (268 linhas)
- `src/features/transfer-history/index.ts` — Barrel exports (2 exports)
- `src/pages/Pastures.tsx` — Thin wrapper de 8 linhas (era 888)
- `src/pages/PastureCadastroPage.tsx` — Thin wrapper de 8 linhas (era 171)
- `src/pages/PastureRetirosPage.tsx` — Thin wrapper de 8 linhas (era 231)
- `src/pages/PastureImportacaoPage.tsx` — Thin wrapper de 8 linhas (era 606)
- `src/pages/TransferHistory.tsx` — Thin wrapper de 8 linhas (era 614)

## Decisions Made

- **Tabs shadcn para sub-navegação**: Substitui PasturesLayout + PasturesSubNav customizado — 4 tabs (Mapa, Cadastro, Retiros, Importação)
- **PastureMap com Card shadcn**: Card ao redor do mapa Leaflet com header (título + badge), mantém todo o comportamento Leaflet intacto
- **Dialog shadcn para detalhes do pasto**: Ao clicar no polígono do mapa, abre Dialog com informações do pasto
- **PastureDetail com Dialog + AlertDialog**: Dialog para edição completa (nome, retiro, capacidade, lote, cochos) + AlertDialog para confirmação de exclusão
- **Bulk delete com AlertDialog**: Substitui window.confirm() por AlertDialog shadcn para exclusão em massa de pastos
- **TransferHistory com dois AlertDialogs**: Um para exclusão (admin) e outro para reversão (admin)
- **Leaflet GeoJSON styles**: São parte da API do Leaflet (não CSS inline) — obrigatórios para renderizar polígonos no mapa

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Removidos imports não utilizados (CardContent, CardHeader, CardTitle, Badge)**
- **Found during:** Task 1 (PastureDetail)
- **Issue:** Imports de CardContent, CardHeader, CardTitle e Badge declarados mas não usados
- **Fix:** Removidos imports não utilizados
- **Files modified:** PastureDetail.tsx

**2. [Rule 1 - Bug] Removidos imports não utilizados (Link, Plus, Layers, MapIcon, X)**
- **Found during:** Task 2 (PasturesPage, PastureImportacaoPage)
- **Issue:** Imports de Link, Plus, Layers, MapIcon e X declarados mas não usados
- **Fix:** Removidos imports não utilizados
- **Files modified:** PasturesPage.tsx, PastureImportacaoPage.tsx

**3. [Rule 1 - Bug] Removido getStatusColor não utilizado**
- **Found during:** Task 4 (TransferCard)
- **Issue:** Função getStatusColor declarada mas não usada (substituída por getStatusVariant com Badge)
- **Fix:** Removida função não utilizada
- **Files modified:** TransferCard.tsx

**4. [Rule 1 - Bug] Removidos imports não utilizados (CardContent, CardHeader, CardTitle)**
- **Found during:** Task 4 (TransferHistoryPage)
- **Issue:** Imports de CardContent, CardHeader e CardTitle declarados mas não usados
- **Fix:** Removidos imports, mantido apenas Card
- **Files modified:** TransferHistoryPage.tsx

---

**Total deviations:** 4 auto-fixes (all unused imports/functions)
**Impact on plan:** All auto-fixes necessary for clean compilation. No scope creep.

## Issues Encountered

- **Vite build PWA size limit**: Erro pré-existente do vite-plugin-pwa (bundle excede limite de 2 MiB para precache). O build gera output em dist/ corretamente — o erro é apenas no step de service worker precaching. Não relacionado às mudanças deste plan.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Pastos feature-first completo e funcional com 11 arquivos
- Transfer History feature-first completo com 4 arquivos
- 5 thin wrappers em src/pages/ (8 linhas cada)
- Phase 7 (Features Complexas) agora tem 3/3 plans completos
- Zero inline styles em todos os componentes migrados
- Padrões estabelecidos para futuras features

---
*Phase: 07-features-complexas*
*Completed: 2026-06-10*

## Self-Check: PASSED

- All 20 files exist (14 created + 6 modified)
- All 4 task commits found in git log (fd26b62, 0e437f6, bfd739f, 6aec2cc)
- TypeScript compiles without errors (npx tsc --noEmit)
- Zero inline styles in features/pastures/ and features/transfer-history/ (excluindo Leaflet GeoJSON API styles)
- Thin wrappers: 5 páginas com 8 linhas cada (eram 888, 171, 231, 606, 614)
- Build output exists in dist/
- usePastures: 153 lines (min 100 ✓)
- PastureMap: 255 lines (min 180 ✓)
- PasturesPage: 641 lines (min 120 ✓)
- TransferHistoryPage: 224 lines (min 150 ✓)
- Tabs shadcn: 4 TabsTrigger (Mapa, Cadastro, Retiros, Importação) ✓
- Leaflet: MapContainer, TileLayer, GeoJSON presentes ✓
- Dialog shadcn: PastureMap + PastureDetail ✓
- AlertDialog shadcn: PastureDetail + TransferHistoryPage + PastureRetirosPage ✓
