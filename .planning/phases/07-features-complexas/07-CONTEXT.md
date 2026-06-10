# Phase 7: Features Complexas - Context

**Gathered:** 2026-06-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Migrar Dashboard (513 linhas), Transferências — wizard multi-etapa com 17 componentes (~2697 linhas), Pastos — mapas Leaflet (888 linhas + 3 páginas auxiliares), TransferHistory (614 linhas) e DeliverySchedule (326 linhas) para padrão feature-first com shadcn/ui + Tailwind CSS. Decomposição granular em sub-componentes. Zero CSS customizado inline — tudo com classes Tailwind. Funcionalidade existente preservada (offline-first, sync, Leaflet, exportação PDF, aprovações).

</domain>

<decisions>
## Implementation Decisions

### Dashboard (features/dashboard/)
- **D-01:** Decomposição granular — DashboardPage como thin wrapper com componentes separados: StatCards, QuickActions, OperationalInsights, FarmOnboarding, DeliveryReportModal
- **D-02:** Skeleton shadcn para loading state — estrutura espelhada ao layout real (cards, seções, texto animado) substituindo o Activity icon com pulse atual
- **D-03:** Dialog shadcn para modal de DeliverySchedule — substitui div modal-overlay customizada com overlay, close button, scroll interno
- **D-04:** DeliverySchedule.tsx (326 linhas) movido para features/dashboard/components/ — é chamado exclusivamente pelo modal do Dashboard

### Transferências (features/transfers/)
- **D-05:** Feature-first completo — 17 componentes reorganizados em features/transfers/components/ (TransferWizard, steps/*, modals/*), hooks/ (useTransferWizard), services/ (transferService)
- **D-06:** Stepper visual custom com Tailwind — manter design visual atual (nós, conectores, ícones MapPin/ClipboardCheck) usando classes Tailwind em vez de CSS classes custom (transfer-flow-node, transfer-flow-connector)
- **D-07:** TransferApprovals (241 linhas) movido para features/transfers/components/ — relacionado ao domínio de transferências, usado pelo Dashboard e ApprovalsPage
- **D-08:** Tailwind puro + lógica intacta para PastoSelector (151 linhas), PastoCard (78 linhas), QuantityInput (139 linhas), AllocationModal (158 linhas) — converter inline styles para classes Tailwind, manter toda lógica de negócio
- **D-09:** TransferHistory como feature separada (features/transfer-history/) — é página de listagem/histórico, não parte do wizard

### Pastos + Leaflet (features/pastures/)
- **D-10:** Feature-first completo — Pastures.tsx (888 linhas) decomposto em features/pastures/components/ (PasturesPage, PastureMap, PastureCard, PastureList, PastureFilters, PastureDetail)
- **D-11:** Sub-páginas dentro de features/pastures/ — PastureCadastroPage (171 linhas), PastureRetirosPage (231 linhas), PastureImportacaoPage (606 linhas) como sub-componentes da feature pastures
- **D-12:** PastureMap com Card + Badge + Dialog shadcn — UI shadcn ao redor do mapa Leaflet (Card com header/nome do pasto, Badge para status, Dialog para detalhes do pasto)
- **D-13:** Tabs shadcn para sub-navegação — substitui PasturesSubNav customizado para navegação entre Mapa, Cadastro, Retiros, Importação

### Transferência de páginas para feature-first
- **D-14:** src/pages/Dashboard.tsx torna-se thin wrapper importando de features/dashboard/
- **D-15:** src/pages/TransferPage.tsx torna-se thin wrapper importando de features/transfers/
- **D-16:** src/pages/Pastures.tsx, PastureCadastroPage.tsx, PastureRetirosPage.tsx, PastureImportacaoPage.tsx tornam-se thin wrappers importando de features/pastures/
- **D-17:** src/pages/TransferHistory.tsx torna-se thin wrapper importando de features/transfer-history/

### CSS inline vs Tailwind
- **D-18:** Tailwind puro — zero inline styles. Valores dinâmicos usam arbitrary values do Tailwind com template literals
- **D-19:** CSS classes custom (card, stat-card, page-container, transfer-page, transfer-flow-*) substituídas por classes Tailwind semânticas
- **D-20:** CSS variables (var(--bg-primary), var(--text-primary), var(--primary-neon)) substituídas por classes Tailwind semânticas (bg-background, text-foreground) e arbitrary values para cores da marca (bg-[#080706], text-[#c9e265])

### Ordem dos plans
- **D-21:** 07-01: Dashboard + DeliverySchedule → 07-02: Transferências (wizard) → 07-03: Pastos (Leaflet) + páginas restantes + TransferHistory

### Excluído do escopo
- **D-22:** DevComponents.tsx (página /dev/components) não será migrada — é página de validação visual de desenvolvimento, zero prioridade

### the agent's Discretion
- Decomposição exata dos sub-componentes dentro de cada feature
- Estrutura de colunas das DataTables (quais colunas, ordenação padrão)
- Implementação específica da responsividade DataTable desktop / cards mobile
- Arbitrary values exatos para cores dinâmicas
- Layout exato das Tabs de sub-navegação dos pastos

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `DESIGN.md` — Fonte de verdade para design do sistema (cores, tipografia, componentes, tokens)

### Requirements
- `.planning/REQUIREMENTS.md` §PAGE-01 — Refatorar Dashboard para shadcn + Tailwind
- `.planning/REQUIREMENTS.md` §PAGE-02 — Refatorar Transferências (wizard multi-etapa) para shadcn
- `.planning/REQUIREMENTS.md` §PAGE-03 — Refatorar Pastos para shadcn
- `.planning/REQUIREMENTS.md` §PAGE-12 — Refatorar todas as páginas restantes para shadcn
- `.planning/REQUIREMENTS.md` §ARCH-01 a ARCH-05 — Estrutura feature-first, barrel exports

### Código existente — Dashboard
- `src/pages/Dashboard.tsx` — Dashboard atual (513 linhas, inline styles)
- `src/components/DeliverySchedule.tsx` — Escala de distribuição (326 linhas)

### Código existente — Transferências
- `src/pages/TransferPage.tsx` — Página do wizard (113 linhas, CSS classes custom)
- `src/components/transfers/TransferWizard.tsx` — Wizard principal (317 linhas, useReducer)
- `src/components/transfers/steps/DestinationStep.tsx` — Etapa destino (552 linhas — maior componente)
- `src/components/transfers/steps/OriginStep.tsx` — Etapa origem (73 linhas)
- `src/components/transfers/steps/ReviewStep.tsx` — Etapa revisão (125 linhas)
- `src/components/transfers/AllocationModal.tsx` — Modal de alocação (158 linhas)
- `src/components/transfers/PastoSelector.tsx` — Seletor de pastos (151 linhas)
- `src/components/transfers/PastoCard.tsx` — Card de pasto (78 linhas)
- `src/components/transfers/QuantityInput.tsx` — Input de quantidade (139 linhas)
- `src/components/transfers/TransferApprovals.tsx` — Aprovações (241 linhas)
- `src/components/transfers/TransferSummary.tsx` — Resumo (186 linhas)
- `src/components/transfers/TransferResult.tsx` — Resultado (134 linhas)
- `src/components/transfers/PendingSyncModal.tsx` — Modal sync pendente (218 linhas)
- `src/pages/TransferHistory.tsx` — Histórico (614 linhas)
- `src/hooks/useTransferWizard.ts` — Máquina de estados (220 linhas)
- `src/services/transferService.ts` — Service de transferências (310 linhas)

### Código existente — Pastos
- `src/pages/Pastures.tsx` — Página de pastos (888 linhas — segunda maior)
- `src/pages/PasturesLayout.tsx` — Layout wrapper com sub-nav (17 linhas)
- `src/pages/PastureCadastroPage.tsx` — Cadastro de pastos (171 linhas)
- `src/pages/PastureRetirosPage.tsx` — Gestão de retiros (231 linhas)
- `src/pages/PastureImportacaoPage.tsx` — Importação KML (606 linhas)
- `src/components/PastureMap.tsx` — Mapa Leaflet (185 linhas)

### Componentes shadcn disponíveis
- **31 componentes** em `src/components/ui/` — todos necessários já instalados (Button, Card, Dialog, Skeleton, Badge, Tabs, Table, etc.)

### Convenções
- `.planning/codebase/CONVENTIONS.md` — Padrões de nomenclatura, organização, styling
- `.planning/codebase/STRUCTURE.md` — Estrutura atual do codebase

### Contexto anterior
- `.planning/phases/05-features-simples/05-CONTEXT.md` — Padrões de feature-first, DataTable, AlertDialog
- `.planning/phases/06-features-medias/06-CONTEXT.md` — Decomposição granular, react-hook-form, Combobox, DatePicker

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **31 componentes shadcn/ui** em `src/components/ui/` — Button, Card, Input, Label, Table, DataTable, Select, Dialog, AlertDialog, Badge, Switch, Tabs, Popover, Tooltip, Skeleton, Separator, Calendar, Command, Combobox, RadioGroup, etc.
- **useOfflineData hook** — hook de dados offline-first usado pelo Dashboard (5 chamadas)
- **usePullToRefresh hook** — pull-to-refresh para mobile
- **useTransferWizard hook** — máquina de estados do wizard (useReducer com 4 fases)
- **transferService** — CRUD de transferências com aprovações e realtime
- **pastoService** — operações de pastos com cache offline
- **DeliverySchedule component** — escala de distribuição (326 linhas)
- **OfflineIndicator, SyncStatusIndicator** — indicadores de status offline

### Established Patterns
- **Feature-first structure:** `features/{name}/components/`, `hooks/`, `services/`, `index.ts`
- **Componentes: `React.FC<Props>`** — interface Props acima do componente
- **Services: `export const ServiceName = { ... }`** — padrão objeto literal
- **Hooks: `export function useHookName()`** — named export com padrão `{ state, actions, computed }`
- **Thin wrappers em src/pages/** — páginas importam de features/ e apenas passam props
- **Barrel exports (index.ts)** em cada feature e sub-pasta
- **DataTable @tanstack/react-table** para desktop + cards mobile
- **AlertDialog** para confirmações destrutivas
- **Tailwind arbitrary values** para cores da marca: bg-[#080706], text-[#c9e265]

### Integration Points
- **App.tsx** — rotas e layout principal (Sidebar + BottomNav + Routes)
- **features/layout/** — SidebarNav (menu items), SidebarFooter (perfil + logout)
- **src/types/index.ts** — barrel de tipos de domínio
- **src/lib/supabase.ts** — cliente Supabase
- **features/{name}/index.ts** — barrel exports (vazios para dashboard, transfers, pastures)
- **Leaflet + react-leaflet** — mapas GeoJSON (protegido do Preflight pela Fase 1)

</code_context>

<specifics>
## Specific Ideas

- Skeleton shadcn espelhando o layout do Dashboard para loading state — cards, seções, texto animado
- Dialog shadcn para modal de relatório — substitui modal-overlay customizado
- Stepper custom com Tailwind mantendo nós, conectores e ícones (MapPin, ClipboardCheck) do design atual
- Tabs shadcn para sub-navegação de pastos (Mapa, Cadastro, Retiros, Importação)
- Card + Badge + Dialog shadcn ao redor do mapa Leaflet para informações do pasto
- Tailwind arbitrary values para cores da marca: bg-[#080706], text-[#c9e265], bg-[#c9e265]

</specifics>

<deferred>
## Deferred Ideas

- DevComponents.tsx (página /dev/components) — não migrar, é página de validação visual de desenvolvimento

</deferred>

---

*Phase: 07-features-complexas*
*Context gathered: 2026-06-10*
