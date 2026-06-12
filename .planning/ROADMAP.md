# Roadmap: SAL Distribuição

## Milestones

- ✅ **v1.0 Refatoração Visual** — Phases 1-8 (shipped 2026-06-11)
- 🚧 **v1.1 Design & Layout Fix** — Phases 9-16 (in progress)

## Overview

Correção bottom-up do design/layout quebrado após migração shadcn/ui + Tailwind v4. Em 8 fases (9-16), partimos da fundação (tokens CSS, fontes, dark mode) → componentes base Wibify → layout global → correção feature-por-feature → polish final. Cada camada herda correções da inferior sem retrabalho. DESIGN.md (Wibify) é a fonte de verdade absoluta.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

<details>
<summary>✅ v1.0 Refatoração Visual (Phases 1-8) - SHIPPED 2026-06-11</summary>

### Phase 1: Infraestrutura Base
**Goal**: shadcn/ui + Tailwind v4 funcionando sem quebrar dark mode, service worker ou mapas Leaflet
**Plans**: 3 plans ✅

### Phase 2: Componentes Shadcn Base
**Goal**: Componentes primitivos shadcn disponíveis e funcionais para uso em todas as features
**Plans**: 2 plans ✅

### Phase 3: Componentes Avançados + Customizados
**Goal**: Componentes avançados shadcn e componentes customizados funcionais
**Plans**: 3 plans ✅

### Phase 4: Arquitetura Feature-Sliced + Layout
**Goal**: Estrutura feature-first organizada, layouts migrados para shadcn, barrel exports configurados
**Plans**: 3 plans ✅

### Phase 5: Features Simples
**Goal**: Auth, Supplements, Users e Approvals migradas para padrão feature-first com shadcn
**Plans**: 3 plans ✅

### Phase 6: Features Médias
**Goal**: Herd/Lotes, Field/FieldMode, Relatórios e Configurações migrados para shadcn
**Plans**: 3 plans ✅

### Phase 7: Features Complexas
**Goal**: Dashboard, Transferências (wizard), Pastos (Leaflet) e páginas restantes migrados para shadcn
**Plans**: 3 plans ✅

### Phase 8: Tema + Consolidação
**Goal**: Tema OKLCH funcionando, 3146 linhas CSS removidas, todas as integrações validadas
**Plans**: 3 plans ✅

</details>

### 🚧 v1.1 Design & Layout Fix (In Progress)

**Milestone Goal:** Corrigir o design/layout quebrado de todas as páginas, aplicando corretamente o DESIGN.md (Wibify) para um app profissional e responsivo.

- [ ] **Phase 9: Foundation — CSS Tokens, Fontes & Theme** - Configurar fundação visual Wibify: fontes self-hosted, tokens CSS unificados, dark mode enforced
- [ ] **Phase 10: shadcn/ui Base — Customização Wibify** - Customizar Card, Button, Input, Badge com visual Wibify (radius, shadows, pill/flat shapes)
- [ ] **Phase 11: Layout Global + Componentes Shared** - Sidebar/BottomNav/AppLayout com glass treatment + componentes Wibify reutilizáveis (GlassSurface, PageHeader, StatCard)
- [ ] **Phase 12: Features Auth + Dashboard** - Páginas de autenticação e Dashboard com visual Wibify profissional
- [ ] **Phase 13: Features FieldMode + Transferências** - FieldMode e wizard de Transferências com formulários, seletores e stepper Wibify
- [ ] **Phase 14: Features Pastos + Herd/Lotes** - Pastos (Leaflet protegido) e Herd/Lotes (~90 inline styles convertidos) com Wibify
- [ ] **Phase 15: Features Restantes** - Reports, Settings, Supplements, Users, Approvals — todos com tokens Wibify
- [ ] **Phase 16: Polish & Validação** - Hover lime glow, tracking negativo, clamp() typography, seleção lime, build/lint/smoke test final

## Phase Details

### Phase 9: Foundation — CSS Tokens, Fontes & Theme
**Goal**: O sistema de design Wibify está configurado como fundação — tokens CSS, fontes self-hosted e dark mode exclusivo enforced em todo o app
**Depends on**: Phase 8 (v1.0 complete)
**Requirements**: FONT-01, TOKEN-01, THEME-01
**Success Criteria** (what must be TRUE):
  1. Fontes Switzer, Instrument Serif e JetBrains Mono renderizam corretamente em todas as páginas, incluindo portals Radix (tooltips, dropdowns, dialogs) via `font-feature-settings: "ss01" "ss02"` no selector universal
  2. CSS global (`index.css`) usa exclusivamente tokens do DESIGN.md — `:root` = `.dark` (dark-only), border alpha (`oklch(1 0 0 / 16%)`), tokens `--text-soft`, `--text-faint`, glass shadows presentes
  3. App renderiza exclusivamente em dark mode (background `#080706`) — toggle de tema removido do ThemeContext e BottomNav, `next-themes` removido, `index.html` com theme-color Wibify
  4. Zero cores arbitrárias (`bg-[#hex]`, `text-[#hex]`) no CSS global — todas as cores referenciam tokens semânticos
**Plans**: TBD
**UI hint**: yes

### Phase 10: shadcn/ui Base — Customização Wibify
**Goal**: Os 4 componentes shadcn/ui mais usados (Card, Button, Input, Badge) renderizam com visual Wibify — propagando correções automaticamente para 80%+ das features
**Depends on**: Phase 9
**Requirements**: COMP-01, COMP-02, COMP-03, COMP-04
**Success Criteria** (what must be TRUE):
  1. Cards exibem radius 24px, shadow glass (inset `0 1px #ffffff0a` + offset `0 24px 48px -32px #000c`), e hover com lime glow border (`0 0 0 1px #c9e26524`)
  2. Buttons primary renderizam pill shape (9999px radius, bg `#18181a`, text `#fafafa`), secondary outlined (border `#3a3a3a`), ghost flat (0px radius, text `#9a9994`)
  3. Inputs renderizam flat (0px radius), border alpha (`#ffffff14`), focus ring lime (`#c1e64d`), fonte Switzer 0.7rem weight 400
  4. Badges exibem pill shape (9999px, bg `#1c1a16`, text `#c8c7c2`) com variant SignalBadge apresentando lime glow shadow (`0 0 8px #c9e265b3`)
**Plans**: TBD
**UI hint**: yes

### Phase 11: Layout Global + Componentes Shared
**Goal**: O shell do app (Sidebar, BottomNav, AppLayout) e componentes Wibify reutilizáveis estão funcionais, responsivos e com glass treatment
**Depends on**: Phase 10
**Requirements**: SHARED-01, LAYOUT-01, LAYOUT-02, LAYOUT-03
**Success Criteria** (what must be TRUE):
  1. Componentes Wibify shared (GlassSurface com backdrop-blur + saturate + glass shadow, PageHeader com weight 800 + tracking -0.05em, StatCard com glass card + signal accent) disponíveis via barrel exports
  2. Sidebar exibe glass treatment Wibify (bg `#0a0a0b/60%`, `backdrop-blur(24px) saturate(140%)`), é colapsável, responsiva (hidden < md), sem toggle de tema
  3. BottomNav mobile exibe glass treatment Wibify, responsivo (hidden ≥ md), sem toggle de tema, touch targets ≥ 40px
  4. AppLayout renderiza com background `#080706`, padding responsivo (xl:24px desktop, sm:8px mobile), mobile e desktop layouts funcionais
**Plans**: TBD
**UI hint**: yes

### Phase 12: Features Auth + Dashboard
**Goal**: Páginas de autenticação e Dashboard renderizam com visual Wibify profissional — glass cards, flat inputs, signal accents
**Depends on**: Phase 11
**Requirements**: FEAT-01, FEAT-02
**Success Criteria** (what must be TRUE):
  1. Login e Signup exibem background `#080706`, flat inputs, pill buttons, glass card — zero cores arbitrárias ou inline styles
  2. Dashboard exibe stat cards com glass card + signal accent, skeleton loading funcional durante carregamento
  3. Gráficos do Dashboard usam cores Wibify (signal lime `#c9e265`, text-soft `#c8c7c2`, text-faint `#7a7a76`)
  4. Delivery schedule no Dashboard renderiza corretamente com tokens Wibify e layout consistente
**Plans**: TBD
**UI hint**: yes

### Phase 13: Features FieldMode + Transferências
**Goal**: FieldMode e wizard de Transferências renderizam com Wibify — formulários flat, seletores, stepper visual e radio cards custom
**Depends on**: Phase 11
**Requirements**: FEAT-03, FEAT-04
**Success Criteria** (what must be TRUE):
  1. FieldMode exibe RetiroSelector, LotSelector e formulários com flat inputs e RadioGroup Wibify — route progress e retroactive panel com tokens Wibify
  2. Wizard de Transferências exibe stepper visual em Tailwind (sem CSS custom), radio cards custom com tokens Wibify
  3. PastoSelector, QuantityInput e ReviewStep do wizard renderizam sem cores arbitrárias — todos os inputs flat, todos os buttons pill
  4. Zero inline styles com variáveis CSS antigas nos componentes de FieldMode e Transferências
**Plans**: TBD
**UI hint**: yes

### Phase 14: Features Pastos + Herd/Lotes
**Goal**: Pastos (com mapas Leaflet protegidos) e Herd/Lotes (maior offender de inline styles) renderizam com Wibify
**Depends on**: Phase 11
**Requirements**: FEAT-05, FEAT-06
**Success Criteria** (what must be TRUE):
  1. Pastos exibe mapas Leaflet protegidos do Preflight (tiles intactos, zoom funcional), tabs Wibify, pasture cards com glass 24px radius
  2. Detail dialog, filters e import page de Pastos renderizam com tokens Wibify — zero cores arbitrárias
  3. Herd/Lotes exibe stat cards, Table Wibify, lot filters, DatePicker Wibify (Calendar + Popover) — bulk form e lot form com flat inputs
  4. ~90 inline styles de Herd.tsx convertidos para Tailwind utilities — zero inline styles residuais com variáveis antigas
**Plans**: TBD
**UI hint**: yes

### Phase 15: Features Restantes
**Goal**: Reports, Settings, Supplements, Users e Approvals renderizam com Wibify — tables, cards, forms e dialogs consistentes
**Depends on**: Phase 11
**Requirements**: FEAT-07
**Success Criteria** (what must be TRUE):
  1. Reports exibe tables e cards seguindo DESIGN.md — zero cores arbitrárias, tokens semânticos em todos os elementos
  2. Settings exibe forms e dialogs com tokens Wibify — inputs flat, buttons pill, cards glass
  3. Supplements exibe tables e cards com visual Wibify consistente com as demais páginas
  4. Users e Approvals renderizam tables, cards, forms e dialogs todos seguindo DESIGN.md — zero cores arbitrárias em qualquer uma das 5 features
**Plans**: TBD
**UI hint**: yes

### Phase 16: Polish & Validação
**Goal**: App completo com polish visual Wibify (hover glow, tracking, fluid typography, selection styling) e validação final — build limpo, todas as 16+ páginas funcionais
**Depends on**: Phase 12, Phase 13, Phase 14, Phase 15
**Requirements**: POL-01, POL-02, POL-03
**Success Criteria** (what must be TRUE):
  1. Cards exibem hover lime glow (`hover:shadow` + `#c9e26524` border) ao passar o mouse — feedback visual premium
  2. Headlines exibem tracking negativo (-0.05em display, -0.03em section, -0.025em subheading) com clamp() fluid typography para display sizes
  3. Seleção de texto exibe fundo lime (`#c9e265` bg + `#18181a` text), scrollbar Wibify (track `#080706`, thumb `#1c1a16`), focus ring correto (`color-mix in oklab`, ring 50% transparent)
  4. Build/lint/typecheck passando sem erros novos introduzidos pelo milestone v1.1
  5. Smoke test manual em todas as 16+ páginas OK — dark mode consistente, responsividade mobile/desktop funcional, funcionalidades offline/sync/auth preservadas
**Plans**: TBD
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 9 → 10 → 11 → 12 → 13 → 14 → 15 → 16

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Infraestrutura Base | v1.0 | 3/3 | Complete | 2026-06-09 |
| 2. Componentes Shadcn Base | v1.0 | 2/2 | Complete | 2026-06-09 |
| 3. Componentes Avançados + Customizados | v1.0 | 3/3 | Complete | 2026-06-09 |
| 4. Arquitetura Feature-Sliced + Layout | v1.0 | 3/3 | Complete | 2026-06-09 |
| 5. Features Simples | v1.0 | 3/3 | Complete | 2026-06-09 |
| 6. Features Médias | v1.0 | 3/3 | Complete | 2026-06-10 |
| 7. Features Complexas | v1.0 | 3/3 | Complete | 2026-06-10 |
| 8. Tema + Consolidação | v1.0 | 3/3 | Complete | 2026-06-11 |
| 9. Foundation — CSS Tokens, Fontes & Theme | v1.1 | 0/? | Not started | - |
| 10. shadcn/ui Base — Customização Wibify | v1.1 | 0/? | Not started | - |
| 11. Layout Global + Componentes Shared | v1.1 | 0/? | Not started | - |
| 12. Features Auth + Dashboard | v1.1 | 0/? | Not started | - |
| 13. Features FieldMode + Transferências | v1.1 | 0/? | Not started | - |
| 14. Features Pastos + Herd/Lotes | v1.1 | 0/? | Not started | - |
| 15. Features Restantes | v1.1 | 0/? | Not started | - |
| 16. Polish & Validação | v1.1 | 0/? | Not started | - |
