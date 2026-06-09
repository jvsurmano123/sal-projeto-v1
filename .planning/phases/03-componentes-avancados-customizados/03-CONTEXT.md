# Phase 3: Componentes Avançados + Customizados - Context

**Gathered:** 2026-06-09
**Status:** Ready for planning

<domain>
## Phase Boundary

Instalar componentes avançados shadcn (Table, Select, Tabs, Accordion, Tooltip, Popover, DropdownMenu, NavigationMenu, Sonner, Avatar, Separator) e reescrever componentes customizados (SyncStatus, OfflineBanner, ErrorBoundary) com classes Tailwind. Substituir sistema de Toast existente pelo Sonner. Migrar CSS embutido de 6 componentes com dangerouslySetInnerHTML para classes Tailwind.

</domain>

<decisions>
## Implementation Decisions

### Instalação de componentes
- **D-01:** Instalar todos os 14 componentes de uma vez com `npx shadcn@latest add` — table, select, checkbox, switch, tabs, accordion, tooltip, popover, dropdown-menu, navigation-menu, sonner, avatar, separator

### Migração do Toast
- **D-02:** Substituir completamente o sistema de Toast atual (Toast.tsx + useToast.tsx) pelo Sonner — remover arquivos antigos, migrar todas as chamadas em ~10 arquivos

### Componentes customizados
- **D-03:** Reescrever SyncStatus, OfflineBanner e ErrorBoundary in-place — substituir inline styles por classes Tailwind, manter todos os imports existentes

### Componentes com dangerouslySetInnerHTML
- **D-04:** Extrair CSS dos 6 componentes (PastoSelector, TransferApprovals, PastoCard, QuantityInput, AllocationModal, ApprovalsPage) e converter para classes Tailwind equivalentes — remover completamente o dangerouslySetInnerHTML

### the agent's Discretion
- Configuração exata das variáveis CSS do shadcn para novos componentes
- Ordem de migração dos 6 componentes com dangerouslySetInnerHTML
- Estrutura da página de teste /dev/components para validar novos componentes

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `DESIGN.md` — Design system Wibify: cores, tipografia, componentes, spacing, elevation

### Configuração shadcn
- `components.json` — Configuração shadcn (aliases, style: new-york, baseColor: neutral)

### Fases Anteriores
- `.planning/phases/01-infraestrutura-base/01-CONTEXT.md` — Decisões da Fase 1 (tema OKLCH, alias @/, proteção Leaflet)
- `.planning/phases/02-componentes-shadcn-base/02-CONTEXT.md` — Decisões da Fase 2 (componentes base, personalização do tema)

### Componentes a migrar
- `src/components/SyncStatus.tsx` — Indicador de status de sincronização (inline styles → Tailwind)
- `src/components/ErrorBoundary.tsx` — Boundary de erros React (classe)
- `src/components/OfflineFallback.tsx` — Fallback para erros de chunk offline
- `src/components/Toast.tsx` — Sistema de toast atual (será removido, substituído por Sonner)
- `src/hooks/useToast.tsx` — Hook de toast atual (será removido)

### Componentes com dangerouslySetInnerHTML
- `src/components/transfers/PastoSelector.tsx`
- `src/components/transfers/TransferApprovals.tsx`
- `src/components/transfers/PastoCard.tsx`
- `src/components/transfers/QuantityInput.tsx`
- `src/components/transfers/AllocationModal.tsx`
- `src/pages/ApprovalsPage.tsx`

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/components/ui/` — 9 componentes shadcn base já instalados (button, card, input, badge, skeleton, dialog, alert-dialog, sheet, drawer)
- `src/lib/utils.ts` — Helper `cn()` já existe para combinar classes Tailwind
- `src/components/SyncStatus.tsx` — Componente funcional com lógica de sync que precisa de novo visual
- `src/components/ErrorBoundary.tsx` — Componente de classe React que delega para OfflineFallback

### Established Patterns
- Tema via `data-theme="dark"` no HTML (Fase 1)
- CSS custom properties em `src/index.css` (será migrado)
- Inline styles pesados no SyncStatus — precisa de migração para Tailwind
- dangerouslySetInnerHTML usado em 6 componentes para CSS embutido

### Integration Points
- `src/components/ui/` — Novos componentes shadcn serão adicionados aqui
- `src/App.tsx` — Usa ToastProvider e ErrorBoundary — precisa de atualização quando Toast for substituído
- `src/hooks/useToast.tsx` — Referenciado em ~10 páginas — todas as chamadas precisam ser migradas para Sonner

</code_context>

<specifics>
## Specific Ideas

- "Quero usar o DESIGN.md como fonte de verdade para tema do novo dashboard"
- "Devemos configurar o tailwind de maneira a usar classes e ficar facil mudar cores e etc e para que fique padrao para todo o sistema"

</specifics>

<deferred>
## Deferred Ideas

- Refatoração de páginas para usar componentes shadcn (Fase 5+)
- Remoção de CSS customizado global (Fase 8)
- Feature-sliced architecture (Fase 4)
- Migração dos 6 componentes dangerouslySetInnerHTML para feature-sliced (Fase 4+)

</deferred>

---

*Phase: 03-componentes-avancados-customizados*
*Context gathered: 2026-06-09*
