# Requirements: SAL Distribuição — Refatoração Visual

**Defined:** 2026-06-09
**Core Value:** Todas as funcionalidades existentes devem continuar funcionando exatamente como antes — a refatoração é puramente visual e de organização de código.

## v1 Requirements

### Setup (CONFIG)

- [ ] **CONFIG-01**: Instalar shadcn/ui + Tailwind CSS v4 + @tailwindcss/vite
- [ ] **CONFIG-02**: Configurar vite.config.ts com alias `@/` para src/
- [ ] **CONFIG-03**: Criar components.json e src/lib/utils.ts (cn helper)
- [ ] **CONFIG-04**: Configurar tema OKLCH (light/dark) com CSS variables
- [ ] **CONFIG-05**: Configurar `@custom-variant dark` para data-theme
- [ ] **CONFIG-06**: Proteger tiles do Leaflet do Preflight do Tailwind

### Componentes Shadcn (COMP)

- [ ] **COMP-01**: Instalar e configurar Button, Input, Card, Badge, Skeleton
- [ ] **COMP-02**: Instalar e configurar Dialog, AlertDialog, Sheet, Drawer
- [ ] **COMP-03**: Instalar e configurar Table, DataTable, Select, Checkbox, Switch
- [ ] **COMP-04**: Instalar e configurar Form, Label, Textarea, Tabs, Accordion
- [ ] **COMP-05**: Instalar e configurar Tooltip, Popover, DropdownMenu, NavigationMenu
- [ ] **COMP-06**: Instalar e configurar Sonner (toast), Spinner, Avatar, Separator

### Feature-Sliced Architecture (ARCH)

- [ ] **ARCH-01**: Criar estrutura base: shared/ui/, shared/lib/, shared/types/
- [ ] **ARCH-02**: Criar pasta entities/ com domínios: auth, farms, pastures, lots, supplements, transfers
- [ ] **ARCH-03**: Criar features/ para cada módulo: dashboard, transfers, pastures, herd, field, auth, supplements, users, approvals
- [ ] **ARCH-04**: Configurar importações barrel (index.ts) em cada pasta
- [ ] **ARCH-05**: Mover componentes existentes para estrutura feature-first

### Refatoração de Páginas (PAGE)

- [ ] **PAGE-01**: Refatorar Dashboard para shadcn + Tailwind
- [ ] **PAGE-02**: Refatorar Transferências (wizard multi-etapa) para shadcn
- [ ] **PAGE-03**: Refatorar Pastos para shadcn
- [ ] **PAGE-04**: Refatorar Herd/Lotes para shadcn
- [ ] **PAGE-05**: Refatorar Field/FieldMode para shadcn
- [ ] **PAGE-06**: Refatorar Auth (login, registro) para shadcn
- [ ] **PAGE-07**: Refatorar Supplements para shadcn
- [ ] **PAGE-08**: Refatorar Users/Admin para shadcn
- [ ] **PAGE-09**: Refatorar Approvals para shadcn
- [ ] **PAGE-10**: Refatorar Relatórios/Export para shadcn
- [ ] **PAGE-11**: Refatorar Configurações/Perfil para shadcn
- [ ] **PAGE-12**: Refatorar todas as páginas restantes para shadcn

### Layout e Navegação (LAYT)

- [ ] **LAYT-01**: Refatorar Sidebar com componentes shadcn Sidebar
- [ ] **LAYT-02**: Criar BottomNav mobile customizado com shadcn
- [ ] **LAYT-03**: Refatorar layout principal (App.tsx) com shadcn
- [ ] **LAYT-04**: Manter responsividade mobile (BottomNav + Sidebar)

### Tema e Estilo (THME)

- [ ] **THME-01**: Migrar tema claro/escuro para CSS variables OKLCH do shadcn
- [ ] **THME-02**: Remover todas as 3146 linhas de CSS customizado (index.css)
- [ ] **THME-03**: Remover App.css
- [ ] **THME-04**: Validar dark mode funciona corretamente

### Integrações (INTG)

- [ ] **INTG-01**: Manter Leaflet maps funcionando com Tailwind (proteger do Preflight)
- [ ] **INTG-02**: Manter PWA/service worker funcionando (excluir public/ do escaneamento)
- [ ] **INTG-03**: Manter exportação PDF/Excel funcionando
- [ ] **INTG-04**: Manter offline-first/sync funcionando
- [ ] **INTG-05**: Manter auth Supabase funcionando

### Componentes Customizados (CUST)

- [ ] **CUST-01**: Reescrever componentes com dangerouslySetInnerHTML usando Tailwind
- [ ] **CUST-02**: Criar SyncStatus indicator com classes Tailwind
- [ ] **CUST-03**: Criar OfflineBanner com classes Tailwind
- [ ] **CUST-04**: Criar ErrorBoundary estilizado com shadcn
- [ ] **CUST-05**: Criar Loading/Spinner pages com shadcn

## v2 Requirements

### Melhorias

- **IMPR-01**: Adicionar animações de transição entre páginas
- **IMPR-02**: Melhorar acessibilidade (keyboard nav, focus management)
- **IMPR-03**: Adicionar loading skeletons nas páginas
- **IMPR-04**: Criar sistema de design tokens consistente

## Out of Scope

| Feature | Reason |
|---------|--------|
| Alterar lógica de negócio | Refatoração é puramente visual |
| Mudar autenticação | Auth Supabase não pode ser alterada |
| Alterar fluxo offline/sync | Funcionalidade crítica não pode quebrar |
| Mudar rotas | Navegação existente deve permanecer |
| Alterar integrações Supabase | RPC, Realtime não podem ser alterados |
| Adicionar funcionalidades | Escopo é refatoração, não novidades |
| Trocar framework | Manter React + Vite + TypeScript |
| Alterar testes existentes | Testes devem continuar passando |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| CONFIG-01 | Phase 1 | Pending |
| CONFIG-02 | Phase 1 | Pending |
| CONFIG-03 | Phase 1 | Pending |
| CONFIG-04 | Phase 1 | Pending |
| CONFIG-05 | Phase 1 | Pending |
| CONFIG-06 | Phase 1 | Pending |
| COMP-01 | Phase 2 | Pending |
| COMP-02 | Phase 2 | Pending |
| COMP-03 | Phase 2 | Pending |
| COMP-04 | Phase 2 | Pending |
| COMP-05 | Phase 2 | Pending |
| COMP-06 | Phase 2 | Pending |
| ARCH-01 | Phase 3 | Pending |
| ARCH-02 | Phase 3 | Pending |
| ARCH-03 | Phase 3 | Pending |
| ARCH-04 | Phase 3 | Pending |
| ARCH-05 | Phase 3 | Pending |
| PAGE-01 | Phase 4 | Pending |
| PAGE-02 | Phase 5 | Pending |
| PAGE-03 | Phase 6 | Pending |
| PAGE-04 | Phase 7 | Pending |
| PAGE-05 | Phase 8 | Pending |
| PAGE-06 | Phase 9 | Pending |
| PAGE-07 | Phase 10 | Pending |
| PAGE-08 | Phase 11 | Pending |
| PAGE-09 | Phase 12 | Pending |
| PAGE-10 | Phase 13 | Pending |
| PAGE-11 | Phase 14 | Pending |
| PAGE-12 | Phase 15 | Pending |
| LAYT-01 | Phase 16 | Pending |
| LAYT-02 | Phase 16 | Pending |
| LAYT-03 | Phase 16 | Pending |
| LAYT-04 | Phase 16 | Pending |
| THME-01 | Phase 17 | Pending |
| THME-02 | Phase 17 | Pending |
| THME-03 | Phase 17 | Pending |
| THME-04 | Phase 17 | Pending |
| INTG-01 | Phase 18 | Pending |
| INTG-02 | Phase 18 | Pending |
| INTG-03 | Phase 18 | Pending |
| INTG-04 | Phase 18 | Pending |
| INTG-05 | Phase 18 | Pending |
| CUST-01 | Phase 19 | Pending |
| CUST-02 | Phase 19 | Pending |
| CUST-03 | Phase 19 | Pending |
| CUST-04 | Phase 19 | Pending |
| CUST-05 | Phase 19 | Pending |

**Coverage:**
- v1 requirements: 45 total
- Mapped to phases: 45
- Unmapped: 0 ✓

---
*Requirements defined: 2026-06-09*
*Last updated: 2026-06-09 after initial definition*
