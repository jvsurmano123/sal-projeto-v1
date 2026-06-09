---
plan: 04-02
phase: 04-arquitetura-feature-sliced-layout
status: complete
completed: 2026-06-09
---

# Resumo: 04-02 — Migrar Sidebar para shadcn

## O que foi construído

Migrada a Sidebar existente para usar componentes shadcn/ui e sub-componentes modulares:

- **Componente shadcn Sidebar instalado** — `src/components/ui/sidebar.tsx` com SidebarProvider, Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, etc.
- **Sub-componentes criados em `src/features/layout/components/`:**
  - `SidebarHeader.tsx` — Logo + Button toggle para colapsar
  - `SidebarNav.tsx` — Links de navegação com NavLink, Badge shadcn para aprovações pendentes
  - `SidebarThemeToggle.tsx` — Toggle de tema com Switch shadcn
  - `SidebarFooter.tsx` — Avatar shadcn + info do usuário + Button logout
- **Sidebar.tsx refatorada** — Removeu-se TODO o CSS inline (~30 ocorrências de `style={{}}`), substituído por classes Tailwind e componentes shadcn

## Tarefas executadas

1. Instalar componente Sidebar do shadcn/ui via CLI
2. Criar 4 sub-componentes modulares em features/layout/components/
3. Refatorar Sidebar.tsx para usar shadcn + sub-componentes

## Verificação

- `grep -c "style={{" src/components/Sidebar.tsx` = 0 (zero estilos inline)
- `npx tsc --noEmit` passou sem erros
- Sidebar importa de `./ui/sidebar` (shadcn) e `../features/layout` (sub-componentes)
- Badge, Switch e Avatar do shadcn estão em uso nos sub-componentes
- Lógica de pendingApprovals, Realtime subscription e handleLogout preservada intacta

## Self-Check

✓ All tasks executed
✓ Zero inline styles remaining
✓ Build passes without errors
✓ Navigation and roles logic preserved
