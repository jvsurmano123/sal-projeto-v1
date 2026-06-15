# Phase 6: Features Médias - Context

**Gathered:** 2026-06-09
**Status:** Ready for planning

<domain>
## Phase Boundary

Migrar Herd/Lotes (742 linhas), FieldMode (981 linhas), DistributionHistory/Relatórios (1425 linhas) e Configurações/Perfil (extraído do Dashboard) para padrão feature-first com componentes shadcn/ui + Tailwind CSS. Decomposição granular em sub-componentes, formulários com react-hook-form + zod, exportação PDF/Excel mantendo bibliotecas atuais. Zero CSS customizado inline — tudo com classes Tailwind. Funcionalidade existente preservada (offline-first, sync, exportação, filtros).

</domain>

<decisions>
## Implementation Decisions

### Decomposição de páginas grandes
- **D-01:** Decomposição granular para todas as 3 páginas — cada modal/seção/etapa vira componente separado
- **D-02:** Herd: componentes LotForm, BulkLotForm, LotTable, LotFilters, LotDetail (feature com 8-12 arquivos)
- **D-03:** FieldMode: cada etapa do fluxo em componente — RetiroSelector, LotSelector, FulfillmentForm, RouteProgress, RetroactivePanel, CacheStatus (feature com 8-10 arquivos)
- **D-04:** DistributionHistory: DistributionTable, DistributionFilters, ExportPanel, DeleteConfirmation, DateRangePicker, DistributionDetail (feature com 8-12 arquivos)

### Estrutura interna das features
- **D-05:** Cada feature com `components/`, `hooks/` dedicados — hooks de UI específicos (useLotFilters, useDistributionExport)
- **D-06:** Services dedicados por feature — herdService, fieldService, reportsService, settingsService
- **D-07:** Barrel exports (index.ts) em cada feature e sub-pasta

### Formulários e inputs complexos
- **D-08:** Instalar Command do shadcn — usar Command + Popover para criar Combobox (dropdown pesquisável para pastos/suplementos no Herd)
- **D-09:** Instalar Calendar do shadcn — usar Calendar + Popover para criar DatePicker reutilizável (filtros de data no Herd e DistributionHistory)
- **D-10:** Instalar react-hook-form + zod — usar Form components do shadcn para formulários de lote (Herd) e cumprimento (FieldMode)
- **D-11:** Instalar RadioGroup do shadcn — para seleção única (cochoQuality: 'good' | 'bad', hasReservoir: boolean no FieldMode)
- **D-12:** Switch do shadcn (já instalado) para campos booleanos simples

### Exportação PDF/Excel
- **D-13:** Manter bibliotecas atuais — jsPDF + jspdf-autotable (PDF), exceljs + file-saver (Excel)
- **D-14:** Organizar em: hook `useDistributionExport` (lógica PDF + Excel) + componente `ExportPanel` (botões shadcn DropdownMenu) + `exportService` (funções de geração)
- **D-15:** Mover utilitário `excelExport.ts` atual para `features/reports/services/exportService.ts`

### Configurações/Perfil (extraído do Dashboard)
- **D-16:** Extrair seções `showSettings` do Dashboard para feature `settings/` separada — cria página `/configuracoes`
- **D-17:** Conteúdo: configurações da fazenda (bag_weight_kg, vehicle_capacity_kg, nome da fazenda) + informações do perfil do usuário (nome, role, avatar)
- **D-18:** UI: página separada com Tabs shadcn — aba "Fazenda" (formulário de configurações) + aba "Perfil" (info do usuário)
- **D-19:** SidebarFooter adiciona link para `/configuracoes` (ícone Settings do lucide-react)
- **D-20:** Dashboard fica mais leve — referências a `showSettings` e `editBagWeight/editVehicleCapacity` movidas para feature settings

### CSS inline vs Tailwind
- **D-21:** Tailwind puro — zero inline styles. Valores dinâmicos usam arbitrary values do Tailwind com template literals
- **D-22:** Todos os `<style>` blocks locais removidos — substituídos por classes Tailwind
- **D-23:** CSS variables (`var(--bg-primary)`, etc.) substituídas por classes Tailwind semânticas (bg-background, text-foreground)

### the agent's Discretion
- Decomposição exata dos sub-componentes dentro de cada feature
- Estrutura de colunas das DataTables (quais colunas, ordenação padrão)
- Implementação específica da responsividade DataTable desktop / cards mobile
- Layout exato das abas de Configurações (Fazenda + Perfil)
- Arbitrary values exatos para cores dinâmicas

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `DESIGN.md` — Fonte de verdade para design do sistema (cores, tipografia, componentes, tokens)

### Requirements
- `.planning/REQUIREMENTS.md` §PAGE-04 — Refatorar Herd/Lotes para shadcn
- `.planning/REQUIREMENTS.md` §PAGE-05 — Refatorar Field/FieldMode para shadcn
- `.planning/REQUIREMENTS.md` §PAGE-10 — Refatorar Relatórios/Export para shadcn
- `.planning/REQUIREMENTS.md` §PAGE-11 — Refatorar Configurações/Perfil para shadcn
- `.planning/REQUIREMENTS.md` §ARCH-01 a ARCH-05 — Estrutura feature-first, barrel exports

### Código existente
- `src/pages/Herd.tsx` — Página de rebanho/lotes atual (742 linhas)
- `src/pages/FieldMode.tsx` — Página de modo campo atual (981 linhas)
- `src/pages/DistributionHistory.tsx` — Página de histórico/relatórios atual (1425 linhas)
- `src/pages/Dashboard.tsx` — Dashboard atual (591 linhas) — extrair seções settings
- `src/utils/excelExport.ts` — Utilitário de exportação Excel atual (ExcelJS + file-saver)
- `src/lib/offlineSync.ts` — Lógica de sync offline-first (usada por FieldMode)
- `src/lib/offlineCache.ts` — Cache offline com chaves de contexto (usada por FieldMode)

### Componentes shadcn a instalar
- **Command** — para Combobox (dropdown pesquisável)
- **Calendar** — para DatePicker (filtros de data)
- **RadioGroup** — para seleção única (cocho quality, etc)
- **react-hook-form + zod** — para formulários com validação
- **@radix-ui/react-label** — para Form labels (se ainda não instalado)

### Convenções
- `.planning/codebase/CONVENTIONS.md` — Padrões de nomenclatura, organização, styling
- `.planning/codebase/STRUCTURE.md` — Estrutura atual do codebase

### Contexto anterior
- `.planning/phases/04-arquitetura-feature-sliced-layout/04-CONTEXT.md` — Decisões de arquitetura feature-sliced
- `.planning/phases/05-features-simples/05-CONTEXT.md` — Padrões de feature-first, DataTable, AlertDialog

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **25 componentes shadcn/ui** em `src/components/ui/` — Button, Card, Input, Label, Table, Select, Dialog, AlertDialog, Badge, Switch, Tabs, Popover, Tooltip, etc.
- **useOfflineData hook** — hook de dados offline-first usado por Herd, FieldMode, DistributionHistory
- **usePullToRefresh hook** — pull-to-refresh para mobile
- **excelExport utility** — utilitário de exportação Excel (ExcelJS + file-saver)
- **offlineSync library** — addPendingDistribution, syncPendingData, getPendingDistributions
- **offlineCache library** — cacheOfflineData, getCachedOfflineData, isDataStale

### Established Patterns
- **Componentes: `React.FC<Props>`** — interface Props acima do componente
- **Services: `export const ServiceName = { ... }`** — padrão objeto literal
- **Hooks: `export function useHookName()`** — named export
- **useOfflineData** — com contextKey para particionamento de cache por role/user
- **Lazy loading** — páginas secundárias usam React.lazy
- **DataTable @tanstack/react-table** — para tabelas complexas (desktop) + cards (mobile)
- **AlertDialog** — para confirmações destrutivas
- **Toast sonner** — para notificações

### Integration Points
- **App.tsx** — rotas e layout principal (Sidebar + BottomNav + Routes)
- **features/layout/** — SidebarNav (menu items), SidebarFooter (perfil + logout)
- **src/types/index.ts** — barrel de tipos de domínio (Profile, Lot, Pasture, DistributionLog, etc.)
- **src/lib/supabase.ts** — cliente Supabase (usado por todos os services)
- **features/{name}/index.ts** — barrel exports já criados (vazios para herd, field, reports, settings)

</code_context>

<specifics>
## Specific Ideas

- Combobox shadcn (Command + Popover) para dropdowns com busca de pastos/suplementos — substituir dropdown customizado do Herd
- DatePicker reutilizável (Calendar + Popover) para filtros de data — usar em Herd e DistributionHistory
- react-hook-form + zod para formulários — validação declarativa, consistente com design system
- Exportação: hook `useDistributionExport` encapsula lógica PDF + Excel, componente `ExportPanel` com DropdownMenu de opções
- Configurações: página `/configuracoes` com Tabs — aba Fazenda (bag_weight, vehicle_capacity, nome) + aba Perfil (nome, role, avatar)
- SidebarFooter adiciona ícone Settings que navega para `/configuracoes`
- Tailwind arbitrary values para cores dinâmicas (ex: `bg-[${color}20]`)

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 06-features-medias*
*Context gathered: 2026-06-09*
