# Roadmap: SAL Distribuição — Refatoração Visual

## Overview

Migração incremental de CSS customizado para shadcn/ui + Tailwind CSS v4 em 8 fases. Cada fase valida um conjunto de funcionalidades antes de avançar, garantindo que todas as 16 páginas, 30+ componentes e funcionalidades críticas (offline-first, sync, auth, mapas, relatórios) continuem funcionando. A abordagem é puramente visual — zero quebra de funcionalidade.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Infraestrutura Base** - Configurar shadcn/ui + Tailwind v4, resolver armadilhas críticas (dark mode, SW loop, Leaflet)
- [x] **Phase 2: Componentes Shadcn Base** - Instalar e configurar primitivos essenciais (Button, Input, Card, Dialog, Sheet)
- [x] **Phase 3: Componentes Avançados + Customizados** - Componentes avançados (Table, Select, Tabs) e componentes customizados (SyncStatus, OfflineBanner)
- [x] **Phase 4: Arquitetura Feature-Sliced + Layout** - Criar estrutura feature-first, mover Sidebar/BottomNav, configurar barrel exports
- [x] **Phase 5: Features Simples** - Migrar Auth, Supplements, Users, Approvals para padrão feature-first
- [x] **Phase 6: Features Médias** - Migrar Herd/Lotes, Field/FieldMode, Relatórios, Configurações
- [x] **Phase 7: Features Complexas** - Migrar Dashboard, Transferências (wizard), Pastos (Leaflet), páginas restantes
- [ ] **Phase 8: Tema + Consolidação** - Migrar tema OKLCH, remover 3146 linhas CSS, validar integrações (PWA, offline, sync)

## Phase Details

### Phase 1: Infraestrutura Base
**Goal**: shadcn/ui + Tailwind v4 funcionando sem quebrar dark mode, service worker ou mapas Leaflet
**Depends on**: Nothing (first phase)
**Requirements**: CONFIG-01, CONFIG-02, CONFIG-03, CONFIG-04, CONFIG-05, CONFIG-06
**Success Criteria** (what must be TRUE):
  1. `npx shadcn@latest init` completa sem erros e `src/lib/utils.ts` existe com helper `cn()`
  2. Tema claro/escuro alterna corretamente via `data-theme` (detecção de SO preservada)
  3. Service Worker não entra em loop infinito (fontes apontadas para `src/`, não `public/`)
  4. Mapas Leaflet renderizam sem distorções de CSS (tiles carregam, zoom funciona)
  5. `vite dev` inicia limpo com plugin Tailwind ANTES de React no vite.config.ts
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — Instalar shadcn/ui + Tailwind v4 + @tailwindcss/vite e configurar vite.config.ts
- [x] 01-02-PLAN.md — Configurar tema OKLCH (light/dark) com @custom-variant dark para data-theme
- [x] 01-03-PLAN.md — Proteger tiles do Leaflet do Preflight e limitar @source a src/

### Phase 2: Componentes Shadcn Base
**Goal**: Componentes primitivos shadcn disponíveis e funcionais para uso em todas as features
**Depends on**: Phase 1
**Requirements**: COMP-01, COMP-02
**Success Criteria** (what must be TRUE):
  1. `npx shadcn@latest add button card input badge skeleton` completa e componentes importam em App.tsx
  2. `npx shadcn@latest add dialog alert-dialog sheet drawer` completa e Dialog abre/fecha
  3. Todos os componentes renderizam em tema claro E escuro
  4. Nenhum componente shadcn quebra funcionalidade existente (navegação, rotas, autenticação)
**Plans**: 2 plans

Plans:
- [x] 02-01-PLAN.md — Instalar 9 componentes shadcn base via CLI + verificar build
- [x] 02-02-PLAN.md — Criar rota /dev/components para validação visual nos dois temas

### Phase 3: Componentes Avançados + Customizados
**Goal**: Componentes avançados shadcn e componentes customizados (SyncStatus, OfflineBanner, ErrorBoundary) funcionais
**Depends on**: Phase 2
**Requirements**: COMP-03, COMP-04, COMP-05, COMP-06, CUST-01, CUST-02, CUST-03, CUST-04, CUST-05
**Success Criteria** (what must be TRUE):
  1. Table renderiza dados de transferências; Select/Checkbox/Switch funcionam em formulários
  2. Tabs e Accordion alternam conteúdo; Tooltip/Popover aparecem no hover/click
  3. Sonner exibe toasts de notificação; Spinner/Separator renderizam em loading states
  4. SyncStatus mostra status da sincronização offline com classes Tailwind
  5. OfflineBanner exibe aviso quando offline; ErrorBoundary mostra erro estilizado
**Plans**: 3 plans

Plans:
- [x] 03-01-PLAN.md — Instalar 14 componentes shadcn avançados via CLI (Table, Select, Tabs, Tooltip, Sonner, etc.)
- [x] 03-02-PLAN.md — Substituir Toast pelo Sonner + reescrever SyncStatus, OfflineFallback com Tailwind
- [x] 03-03-PLAN.md — Migrar 6 componentes dangerouslySetInnerHTML para Tailwind + remover Toast.tsx/useToast.tsx

### Phase 4: Arquitetura Feature-Sliced + Layout
**Goal**: Estrutura feature-first organizada, layouts (Sidebar + BottomNav) migrados para shadcn, barrel exports configurados
**Depends on**: Phase 3
**Requirements**: ARCH-01, ARCH-02, ARCH-03, ARCH-04, ARCH-05, LAYT-01, LAYT-02, LAYT-03, LAYT-04
**Success Criteria** (what must be TRUE):
  1. Pastas `shared/ui/`, `entities/`, `features/` existem com estrutura correta
  2. Sidebar usa componentes shadcn (colapsável, com Badge para sync)
  3. BottomNav mobile usa primitivas shadcn (Button ghost + Badge)
  4. Layout principal (App.tsx) usa shadcn para container e responsividade
  5. Barrel exports (index.ts) em cada pasta permitem importações limpas
**Plans**: TBD

Plans:
- [x] 04-01: Criar estrutura base (shared/, entities/, features/) e configurar barrel exports
- [x] 04-02: Migrar Sidebar para shadcn com Badge, Switch e SyncStatus
- [x] 04-03: Criar BottomNav mobile com shadcn e migrar layout principal

### Phase 5: Features Simples
**Goal**: Auth, Supplements, Users e Approvals migradas para padrão feature-first com shadcn
**Depends on**: Phase 4
**Requirements**: PAGE-06, PAGE-07, PAGE-08, PAGE-09
**Success Criteria** (what must be TRUE):
  1. Login/Registro usam shadcn Input, Button, Card — sem CSS customizado
  2. Página de Supplements renderiza com Table shadcn e Card
  3. Página de Users/Admin usa Select, Switch, Badge do shadcn
  4. Página de Approvals usa Dialog, AlertDialog para confirmações
  5. Todas as 4 features mantêm funcionalidade (auth, dados, permissões)
**Plans**: TBD

Plans:
- [x] 05-01: Migrar Auth (login, registro) para shadcn + estrutura features/auth/
- [x] 05-02: Migrar Supplements para shadcn + estrutura features/supplements/
- [x] 05-03: Migrar Users/Admin e Approvals para shadcn

### Phase 6: Features Médias
**Goal**: Herd/Lotes, Field/FieldMode, Relatórios e Configurações migrados para shadcn
**Depends on**: Phase 5
**Requirements**: PAGE-04, PAGE-05, PAGE-10, PAGE-11
**Success Criteria** (what must be TRUE):
  1. Herd/Lotes usa Table shadcn com Badge para status de lotes
  2. Field/FieldMode mantém funcionalidade offline-first com shadcn UI
  3. Relatórios/Export usa Button, Card para geração de PDF/Excel
  4. Configurações/Perfil usa Form, Select, Switch do shadcn
  5. Nenhuma funcionalidade quebrada (offline, sync, exportação)
**Plans:** 3 plans

Plans:
- [x] 06-01-PLAN.md — Instalar Command/Calendar/RadioGroup + migrar Herd/Lotes para feature-first
- [x] 06-02-PLAN.md — Migrar FieldMode para feature-first com lógica offline-first
- [x] 06-03-PLAN.md — Migrar DistributionHistory/Relatórios + extrair Settings do Dashboard

### Phase 7: Features Complexas
**Goal**: Dashboard, Transferências (wizard multi-etapa), Pastos (Leaflet) e páginas restantes migrados para shadcn
**Depends on**: Phase 6
**Requirements**: PAGE-01, PAGE-02, PAGE-03, PAGE-12
**Success Criteria** (what must be TRUE):
  1. Dashboard renderiza métricas e gráficos com Card, Skeleton do shadcn
  2. Wizard de Transferências funciona multi-etapa com Stepper shadcn
  3. Pastos exibem mapas Leaflet com UI shadcn (Card, Badge, Dialog)
  4. 6 componentes com `dangerouslySetInnerHTML` migrados para classes Tailwind
  5. Páginas restantes (16/16) usam shadcn — zero CSS customizado visível
**Plans:** 3 plans

Plans:
- [x] 07-01-PLAN.md — Migrar Dashboard + DeliverySchedule para feature-first com Skeleton, Dialog shadcn
- [x] 07-02-PLAN.md — Migrar Transferências (wizard multi-etapa) com Stepper Tailwind, RadioGroup shadcn
- [x] 07-03-PLAN.md — Migrar Pastos (Leaflet) + sub-páginas com Tabs shadcn + TransferHistory

### Phase 8: Tema + Consolidação
**Goal**: Tema OKLCH funcionando perfeitamente, 3146 linhas CSS removidas, todas as integrações validadas
**Depends on**: Phase 7
**Requirements**: THME-01, THME-02, THME-03, THME-04, INTG-01, INTG-02, INTG-03, INTG-04, INTG-05
**Success Criteria** (what must be TRUE):
  1. Tema claro/escuro usa variáveis OKLCH do shadcn — alternância funciona em todas as 16 páginas
  2. `index.css` (3146 linhas) e `App.css` removidos — app usa apenas Tailwind
  3. Dark mode funciona corretamente (detecção de SO preservada)
  4. PWA instalável (Service Worker ativo, cache funcionando)
  5. Leaflet, PDF/Excel, offline-first/sync e auth Supabase funcionando normalmente
**Plans**: 3 plans

Plans:
- [x] 08-01-PLAN.md — Converter tema hex→OKLCH, unificar dark mode em .dark, migrar applyTheme para classList.toggle
- [ ] 08-02-PLAN.md — Deletar App.css, extrair proteções Leaflet para shared/styles/, atualizar main.tsx
- [ ] 08-03-PLAN.md — Validar build/lint/typecheck + smoke manual (Leaflet, PWA, PDF/Excel, auth)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Infraestrutura Base | 3/3 | Complete | 2026-06-09 |
| 2. Componentes Shadcn Base | 2/2 | Complete | 2026-06-09 |
| 3. Componentes Avançados + Customizados | 3/3 | Complete | 2026-06-09 |
| 4. Arquitetura Feature-Sliced + Layout | 3/3 | Complete | 2026-06-09 |
| 5. Features Simples | 3/3 | Complete | 2026-06-09 |
| 6. Features Médias | 3/3 | Complete | 2026-06-10 |
| 7. Features Complexas | 3/3 | Complete | 2026-06-10 |
| 8. Tema + Consolidação | 1/3 | In Progress | 2026-06-11 |
