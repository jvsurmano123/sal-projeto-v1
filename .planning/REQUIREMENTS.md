# Requirements: SAL Distribuição — v1.1 Design & Layout Fix

**Defined:** 2026-06-12
**Core Value:** Todas as páginas visualmente corretas, responsivas e seguindo o DESIGN.md (Wibify) — layout profissional, classes Tailwind consistentes, tema aplicado corretamente.

## v1.0 Completed (Reference)

See MILESTONES.md for full v1.0 completion history. All CONFIG, COMP, ARCH, PAGE, LAYT, THME, INTG, CUST requirements from v1.0 are validated.

## v1.1 Requirements

### Foundation — CSS Tokens, Fontes & Theme

- [ ] **FONT-01**: Fontes Switzer, Instrument Serif e JetBrains Mono instaladas (woff2 self-hosted), @font-face configurado, font-feature-settings "ss01" "ss02" aplicado globalmente (incluindo portals Radix)
- [ ] **TOKEN-01**: CSS tokens unificados com DESIGN.md — dark-only (:root = .dark), border alpha (transparent white ~16%), tokens faltantes adicionados (--text-soft #c8c7c2, --text-faint #7a7a76, glass shadows), cores arbitrárias eliminadas
- [ ] **THEME-01**: Dark mode forçado (toggle removido do ThemeContext e BottomNav), index.html corrigido (background #080706, theme-color Wibify), next-themes removido

### shadcn/ui Base — Customização Wibify

- [ ] **COMP-01**: Card com radius 24px, shadow glass (inset 0 1px #ffffff0a + 0 24px 48px -32px #000c), hover com lime glow border (0 0 0 1px #c9e26524)
- [ ] **COMP-02**: Button pill (9999px radius), primary com bg #18181a + text #fafafa, secondary outlined (border #3a3a3a), ghost flat (0px radius, text #9a9994)
- [ ] **COMP-03**: Input flat (0px radius), border alpha (#ffffff14), focus ring #c1e64d, font Switzer 0.7rem weight 400
- [ ] **COMP-04**: Badge pill (9999px, bg #1c1a16, text #c8c7c2), SignalBadge variant com lime glow shadow (0 0 8px #c9e265b3)

### Layout Global + Componentes Shared

- [ ] **SHARED-01**: Componentes Wibify reutilizáveis criados — GlassSurface (backdrop-blur + saturate + glass shadow), PageHeader (weight 800 + tracking -0.05em), StatCard (glass card + signal accent) com barrel exports
- [ ] **LAYOUT-01**: Sidebar com glass treatment Wibify (bg #0a0a0b/60%, backdrop-blur(24px) saturate(140%)), responsiva, colapsável, sem toggle de tema
- [ ] **LAYOUT-02**: BottomNav mobile com glass treatment Wibify, responsiva, sem toggle de tema, touch targets 40px+
- [ ] **LAYOUT-03**: AppLayout com background #080706, padding responsivo (xl:24px desktop, sm:8px mobile), mobile/desktop layouts funcionais

### Feature Pages — Auth

- [ ] **FEAT-01**: Auth pages (Login, Signup) com Wibify — background #080706, flat inputs, pill buttons, glass card, sem cores arbitrárias ou inline styles

### Feature Pages — Dashboard

- [ ] **FEAT-02**: Dashboard com Wibify stat cards (glass card + signal accent), skeleton loading, gráficos com cores Wibify, delivery schedule corrigido

### Feature Pages — FieldMode

- [ ] **FEAT-03**: FieldMode com Wibify — RetiroSelector, LotSelector, formulários com flat inputs, RadioGroup Wibify, route progress, retroactive panel

### Feature Pages — Transferências

- [ ] **FEAT-04**: Transferências wizard multi-etapa com Wibify — stepper visual Tailwind, radio cards custom, PastoSelector, QuantityInput, ReviewStep, todos com tokens Wibify

### Feature Pages — Pastos

- [ ] **FEAT-05**: Pastos com Wibify — Leaflet protegido do Preflight, tabs Wibify, pasture cards (glass 24px), detail dialog, filters, import page

### Feature Pages — Herd/Lotes

- [ ] **FEAT-06**: Herd/Lotes com Wibify — stat cards, Table Wibify, lot filters, DatePicker Wibify (Calendar + Popover), bulk form, lot form, ~90 inline styles convertidos

### Feature Pages — Páginas Restantes

- [ ] **FEAT-07**: Reports, Settings, Supplements, Users, Approvals com Wibify — tables, cards, forms, dialogs todos seguindo DESIGN.md, zero cores arbitrárias

### Polish & Diferenciadores

- [ ] **POL-01**: Hover lime glow nos cards (hover:shadow + #c9e26524 border), tracking negativo em headlines (-0.05em display, -0.03em section, -0.025em subheading), clamp() fluid typography para display sizes
- [ ] **POL-02**: ::selection lime (#c9e265 bg + #18181a text), scrollbar Wibify (track #080706, thumb #1c1a16), focus ring correto (color-mix in oklab, ring 50% transparent)
- [ ] **POL-03**: Validação final — build/lint/typecheck passando, smoke test manual em todas as 16+ páginas (dark mode, responsividade mobile/desktop, funcionalidades offline/sync/auth)

## Future Requirements

### Deferred to v1.2+

- **SHINY-01**: Shiny CTA animation completa (conic gradient rotation + pseudo-elements + keyframes)
- **SERIF-01**: Instrument Serif italic usage em headings (editorial emphasis moments within Switzer)
- **A11Y-01**: Auditoria completa de acessibilidade (WCAG 2.1 AA)
- **PERF-01**: Otimização de bundle size e code splitting
- **TEST-01**: Infraestrutura Vitest corrigida + testes de componentes Wibify

## Out of Scope

| Feature | Reason |
|---------|--------|
| Light mode | DESIGN.md é exclusivamente dark — light mode quebra a identidade visual Wibify |
| Alterar lógica de negócio | Milestone é visual apenas — services, hooks, utils permanecem intocados |
| Novas funcionalidades | Foco em corrigir o que existe, não adicionar |
| Mudar stack (Vite, PWA, Supabase) | Stack preservada do v1.0 |
| Shiny CTA animation completa | Complexidade alta (pseudo-elements + keyframes), deferir para polish future |
| Auditoria de acessibilidade completa | Escopo além da correção visual |
| Corrigir infra de testes | Dívida técnica herdada, não relacionada ao design |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| FONT-01 | Phase 9 | Pending |
| TOKEN-01 | Phase 9 | Pending |
| THEME-01 | Phase 9 | Pending |
| COMP-01 | Phase 10 | Pending |
| COMP-02 | Phase 10 | Pending |
| COMP-03 | Phase 10 | Pending |
| COMP-04 | Phase 10 | Pending |
| SHARED-01 | Phase 11 | Pending |
| LAYOUT-01 | Phase 11 | Pending |
| LAYOUT-02 | Phase 11 | Pending |
| LAYOUT-03 | Phase 11 | Pending |
| FEAT-01 | Phase 12 | Pending |
| FEAT-02 | Phase 12 | Pending |
| FEAT-03 | Phase 13 | Pending |
| FEAT-04 | Phase 13 | Pending |
| FEAT-05 | Phase 14 | Pending |
| FEAT-06 | Phase 14 | Pending |
| FEAT-07 | Phase 15 | Pending |
| POL-01 | Phase 16 | Pending |
| POL-02 | Phase 16 | Pending |
| POL-03 | Phase 16 | Pending |

**Coverage:**
- v1.1 requirements: 21 total
- Mapped to phases: 21
- Unmapped: 0 ✓

---
*Requirements defined: 2026-06-12*
*Last updated: 2026-06-12 after initial definition*
