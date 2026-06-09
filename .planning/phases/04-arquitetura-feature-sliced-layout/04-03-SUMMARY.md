---
plan: 04-03
phase: 04-arquitetura-feature-sliced-layout
status: complete
completed: 2026-06-09
---

# Resumo: 04-03 — Migrar BottomNav e refatorar App.tsx

## O que foi construído

Migrada a BottomNav mobile e refatorado o layout principal do App.tsx:

- **BottomNav refatorada** — CSS inline removido (0 ocorrências de `style={{}}`). Usa Button variant="ghost" para itens de navegação, Badge variant="destructive" para contadores, Separator orientation="vertical" para dividir seções.
- **MobileHeader criada** — `src/features/layout/components/MobileHeader.tsx` com Logo, Menu button (shadcn Button ghost) e SyncStatusIndicator.
- **AppLayout criada** — `src/features/layout/components/AppLayout.tsx` orquestra Sidebar (desktop), MobileHeader, BottomNav (mobile), overlay mobile e main content com responsividade.
- **App.tsx refatorado** — Layout inline substituído por `<AppLayout profile={profile}>`. Toda a lógica de auth, offline sync, service worker, PWA, rotas e fetchProfile preservada intacta.

## Tarefas executadas

1. Refatorar BottomNav.tsx com shadcn Button ghost + Badge + Separator
2. Criar MobileHeader.tsx em features/layout/components/
3. Criar AppLayout.tsx em features/layout/components/
4. Atualizar features/layout/index.ts com exports dos novos componentes
5. Refatorar App.tsx para usar AppLayout como wrapper visual

## Verificação

- `grep -c "style={{" src/components/BottomNav.tsx` = 0
- BottomNav importa Button, Badge, Separator de `./ui/*`
- App.tsx importa AppLayout de `./features/layout`
- AppLayout existe com Sidebar + MobileHeader + BottomNav + Main
- MobileHeader existe com Logo + Menu button + SyncStatus
- `npx tsc --noEmit` passou sem erros
- Todas as rotas mantidas idênticas ao original
- Lógica de auth, offline, sync, PWA preservada

## Self-Check

✓ All tasks executed
✓ Zero inline styles in BottomNav
✓ Build passes without errors
✓ All routes preserved
✓ Auth, offline, sync, PWA logic intact
