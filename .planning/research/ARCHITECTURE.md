# Arquitetura: Integração de Correções de Design na Estrutura Feature-First

**Domínio:** PWA de gestão pecuária (React 19 + shadcn/ui + Tailwind CSS v4)
**Pesquisado:** 2026-06-12
**Confiança:** ALTA (código-fonte analisado diretamente, DESIGN.md como fonte de verdade, docs oficiais shadcn/Tailwind v4)
**Contexto:** Milestone v1.1 — Design & Layout Fix após migração para shadcn/ui + Tailwind CSS v4

---

## Resumo Executivo

O SAL Distribuição possui uma arquitetura feature-first estabelecida (13 features em `src/features/`, 30 componentes shadcn/ui em `src/components/ui/`, páginas thin em `src/pages/`). A migração para shadcn/ui + Tailwind v4 foi concluída no v1.0, mas o design ficou quebrado: tokens CSS inconsistentes com o DESIGN.md, classes Tailwind genéricas em vez de Wibify, inline styles residuais, e componentes shadcn sem customização visual adequada.

A correção de design **não exige reestruturação arquitetural**. A arquitetura feature-first já está correta — o problema é puramente de **styling integration**: os tokens CSS no `index.css` não refletem o Wibify, os componentes shadcn/ui base (`button.tsx`, `card.tsx`, `badge.tsx`) usam classes genéricas em vez de Wibify, e componentes de feature usam inline styles ou classes hardcoded inconsistentes.

A abordagem recomendada é uma **correção em camadas bottom-up**: (1) corrigir tokens CSS globais, (2) customizar componentes shadcn/ui base, (3) criar componentes Wibify shared, (4) corrigir componentes de feature por feature, (5) corrigir layout global. Esta ordem garante que cada camada superior herda correções da inferior sem retrabalho.

---

## Sistema Atual — Visão Geral

```
┌─────────────────────────────────────────────────────────────────────┐
│                         APP LAYER (App.tsx)                          │
│  ThemeProvider → BrowserRouter → Routes → AppLayout                  │
├─────────────────────────────────────────────────────────────────────┤
│                       LAYOUT LAYER                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │
│  │   Sidebar    │  │ MobileHeader │  │  BottomNav   │               │
│  │ (features/   │  │ (features/   │  │ (components/ │               │
│  │  layout/)    │  │  layout/)    │  │  BottomNav)  │               │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘               │
├─────────┴──────────────────┴──────────────────┴─────────────────────┤
│                       PAGES LAYER (src/pages/)                       │
│  17 páginas thin → delegam para features                            │
├─────────────────────────────────────────────────────────────────────┤
│                    FEATURES LAYER (src/features/)                    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│  │dashboard │ │ pastures │ │transfers │ │   herd   │ │  field   │ │
│  │ 8 comps  │ │ 9 comps  │ │12 comps  │ │ 6 comps  │ │ 7 comps  │ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘ │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│  │ reports  │ │  users   │ │settings  │ │  auth    │ │approvals │ │
│  │ 6 comps  │ │ 6 comps  │ │ 3 comps  │ │ 3 comps  │ │ 1 comp   │ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘ │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                           │
│  │  layout  │ │supplements│ │transfer- │                           │
│  │ 6 comps  │ │ 3 comps  │ │ history  │                           │
│  └──────────┘ └──────────┘ └──────────┘                           │
├─────────────────────────────────────────────────────────────────────┤
│                   SHARED UI LAYER (components/ui/)                   │
│  30 componentes shadcn/ui: button, card, badge, input, dialog,      │
│  table, tabs, select, sidebar, sheet, skeleton, etc.                │
├─────────────────────────────────────────────────────────────────────┤
│                   CSS TOKENS LAYER (index.css)                       │
│  @theme inline → :root (light) → .dark → @layer base               │
│  OKLCH color tokens + Tailwind v4 theme mapping                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Diagnóstico: Onde o Design Está Quebrado

### Camada 1: CSS Tokens (`src/index.css`)

| Problema | Localização | DESIGN.md Espera | Atual |
|----------|-------------|-------------------|-------|
| Light theme desnecessário | `:root` (linhas 65-106) | Dark-only (DESIGN.md §2: "no light theme variant") | Light theme completo com valores `#ffffff` |
| Border usa OKLCH sólido | `.dark --border` (linha 131) | `#ffffff29` (white ~16% alpha) | `oklch(0.269 0 0)` — cor sólida, sem transparência |
| Input usa OKLCH sólido | `.dark --input` (linha 132) | `#ffffff14` (white ~8% alpha) | `oklch(0.20 0 0)` — cor sólida |
| Sidebar tokens não-Wibify | `.dark --sidebar*` (linhas 141-148) | Valores Wibify warm-dark | Valores HSL genéricos convertidos para OKLCH |
| Falta token `--text-soft` | Não definido | `#c8c7c2` para badges, texto secundário | Não existe |
| Falta token `--text-faint` | Não definido | `#7a7a76` para labels de-emphasized | Não existe |
| Falta tokens de glass | Não definidos | `backdrop-filter: blur(24px) saturate(140%)` | Não existe |
| Falta `--shadow-*` tokens | Não definidos | Inset highlights + offset shadows | Não existe |

### Camada 2: Componentes shadcn/ui Base (`src/components/ui/`)

| Componente | Problema | DESIGN.md Espera | Atual |
|------------|----------|-------------------|-------|
| `button.tsx` | Radius `rounded-md` | `9999px` (pill) para primary/secondary | `rounded-md` (6px) |
| `button.tsx` | Sem glass treatment | Inset white highlight + offset dark shadow | `shadow-xs` genérico |
| `button.tsx` | Sem font-feature-settings | `"ss01", "ss02"` em todo texto | Herda do body (OK) |
| `card.tsx` | Radius `rounded-xl` | `24px` (rounded-xl no tema) | `rounded-xl` (12px no Tailwind default, não no tema) |
| `card.tsx` | Shadow genérico | `inset 0 1px #ffffff0a, 0 24px 48px -32px #000c` | `shadow-sm` genérico |
| `card.tsx` | Sem glass border | Border transparent white ~4% | `border` (usa `--border` token) |
| `badge.tsx` | Radius e cor genéricos | `9999px`, bg `#1c1a16`, text `#c8c7c2` | Varia por variante |
| `input.tsx` | Radius genérico | `0px` (flat) | Default shadcn |
| `sidebar.tsx` | Tokens não-Wibify | Warm dark com glass treatment | Tokens shadcn genéricos |

### Camada 3: Componentes de Feature

| Feature | Problema | Exemplo |
|---------|----------|---------|
| `dashboard/StatCards.tsx` | Cores hardcoded `bg-[#080706]`, `text-[#c9e265]` | Deveria usar `bg-background`, `text-signal` |
| `dashboard/DashboardPage.tsx` | Badge com `bg-green-500/10` em vez de Wibify | Deveria usar tokens Wibify |
| `layout/AppLayout.tsx` | Inline styles no offline banner, loading | Deveria usar Tailwind classes |
| `layout/MobileHeader.tsx` | Sem glass treatment | DESIGN.md exige glass nav com backdrop-blur |
| `BottomNav.tsx` | Classes hardcoded, sem Wibify tokens | `border-t bg-background` genérico |
| `Sidebar.tsx` | Sem glass treatment, tokens genéricos | DESIGN.md exige warm dark glass |
| Múltiplos | `rounded-xl` inconsistente | Alguns usam 12px, outros 24px, outros 16px |

### Camada 4: Layout Global

| Componente | Problema | Impacto |
|------------|----------|---------|
| `AppLayout.tsx` | Main content `p-4 md:p-6` genérico | Não segue spacing Wibify (xl=24px, 2xl=32px) |
| `AppLayout.tsx` | Offline banner com inline styles | Quebra consistência Tailwind |
| `MobileHeader.tsx` | Header sem glass effect | DESIGN.md §4: glass nav com backdrop-blur |
| `BottomNav.tsx` | BottomNav sem Wibify styling | Itens com `text-[10px]` hardcoded |

---

## Estratégia de Correção: Abordagem em Camadas Bottom-Up

### Por que Bottom-Up

```
CSS Tokens (index.css)
    ↓  todas as camadas dependem destes tokens
shadcn/ui Base (components/ui/*.tsx)
    ↓  features importam estes componentes
Wibify Shared Components (components/wibify/)
    ↓  componentes de marca reutilizáveis
Feature Components (features/*/components/)
    ↓  cada feature usa shared + ui
Layout Global (features/layout/, BottomNav, Sidebar)
    ↓  layout usa tudo acima
Pages (pages/*.tsx)
    →  thin wrappers, correção mínima
```

Corrigir de cima para baixo (pages → features → ui) causaria retrabalho: cada feature corrigida teria que ser re-corrigida quando os tokens base mudassem. Bottom-up garante que cada camada herda correções da anterior.

---

## Ordem de Build (5 Fases)

### Fase 1: Foundation — CSS Tokens & Theme

**O que modificar:** `src/index.css`
**Arquivos novos:** Nenhum
**Dependências:** Nenhuma (é a base)

#### 1.1 Remover light theme (DESIGN.md: dark-only)

O DESIGN.md §2 diz explicitamente: "The entire site is a dark-mode surface. There is no light theme variant — the `:root` and `.dark` selectors share the same values."

Ação: Unificar `:root` e `.dark` em um único bloco com valores Wibify dark.

#### 1.2 Corrigir border/input para alpha

```css
/* ANTES (sólido) */
--border: oklch(0.269 0 0);
--input: oklch(0.20 0 0);

/* DEPOIS (alpha — glass effect) */
--border: oklch(1 0 0 / 16%);    /* #ffffff29 */
--input: oklch(1 0 0 / 8%);      /* #ffffff14 */
```

#### 1.3 Adicionar tokens Wibify faltantes

```css
/* Text hierarchy (DESIGN.md §2) */
--text-soft: oklch(0.82 0.005 93);     /* #c8c7c2 */
--text-faint: oklch(0.52 0.005 93);    /* #7a7a76 */

/* Glass tokens (DESIGN.md §4, §6) */
--glass-bg: oklch(0.06 0.003 264 / 60%);  /* rgba(10,10,11,0.6) */
--glass-blur: blur(24px) saturate(140%);

/* Shadow tokens (DESIGN.md §6) */
--shadow-card: inset 0 1px oklch(1 0 0 / 4%), 0 24px 48px -32px oklch(0 0 0 / 80%);
--shadow-nav: inset 0 1px oklch(1 0 0 / 8%), inset 0 -1px oklch(0 0 0 / 40%), 0 32px 48px -24px oklch(0 0 0 / 60%);
--shadow-elevated: inset 0 1px oklch(1 0 0 / 6%), 0 40px 80px -24px oklch(0 0 0 / 70%);

/* Sidebar Wibify (DESIGN.md §2) */
--sidebar: oklch(0.08 0.005 60);          /* #13110e */
--sidebar-foreground: oklch(0.985 0.002 106); /* #fafafa */
--sidebar-accent: oklch(0.12 0.009 71);   /* #1c1a16 */
--sidebar-border: oklch(1 0 0 / 16%);     /* transparent white */
```

#### 1.4 Adicionar tokens ao `@theme inline`

Mapear novos tokens CSS para Tailwind utilities:

```css
@theme inline {
  /* ... existentes ... */
  --color-text-soft: var(--text-soft);
  --color-text-faint: var(--text-faint);
  --color-signal: var(--signal);
  --color-signal-foreground: var(--signal-foreground);
}
```

**Impacto:** Todas as 13 features e 30 componentes ui herdam os tokens corrigidos automaticamente.

---

### Fase 2: shadcn/ui Base — Customização Wibify

**O que modificar:** 6 componentes em `src/components/ui/`
**Arquivos novos:** Nenhum
**Dependências:** Fase 1 (tokens CSS)

#### 2.1 `button.tsx` — Pill radius + Wibify variants

| Variante shadcn | Mapeamento Wibify | Radius | Notas |
|-----------------|-------------------|--------|-------|
| `default` | button-primary | `rounded-pill` (9999px) | bg `#18181a`, shadow glass |
| `outline` | button-secondary | `rounded-pill` (9999px) | border `#3a3a3a`, transparent bg |
| `ghost` | button-ghost | `rounded-none` (0px) | text `#9a9994`, padding mínimo |
| `destructive` | manter | `rounded-pill` | cor `#f9423d` |
| `secondary` | manter | `rounded-pill` | bg `#1c1a16` |
| `link` | manter | N/A | text `#c9e265` (signal) |

#### 2.2 `card.tsx` — Wibify card surface

```tsx
// ANTES
"flex flex-col gap-6 rounded-xl border bg-card py-6 text-card-foreground shadow-sm"

// DEPOIS (Wibify §4)
"flex flex-col gap-6 rounded-[24px] border bg-card py-6 text-card-foreground shadow-[var(--shadow-card)]"
```

#### 2.3 `badge.tsx` — Wibify badge

```tsx
// Wibify §4: bg #1c1a16, text #c8c7c2, radius 9999px, font 0.74rem weight 600
default: "rounded-pill bg-secondary text-text-soft border-transparent ..."
```

#### 2.4 `input.tsx` — Flat (0px radius)

```tsx
// Wibify §4: radius 0px, border transparent white, focus ring #c1e64d
"rounded-none border bg-transparent ... focus-visible:border-ring"
```

#### 2.5 `sidebar.tsx` — Wibify sidebar tokens

Customizar para usar tokens Wibify warm-dark em vez de valores genéricos.

#### 2.6 `dialog.tsx`, `sheet.tsx`, `popover.tsx` — Glass treatment

Adicionar `backdrop-filter: blur(24px) saturate(140%)` e bg translúcido.

**Impacto:** Todos os ~66 componentes de feature que usam estes primitivos herdam a customização Wibify automaticamente.

---

### Fase 3: Wibify Shared Components

**O que criar:** 3-5 componentes novos em `src/components/wibify/` (ou `src/components/common/`)
**Arquivos novos:** Sim
**Dependências:** Fase 1 + Fase 2

#### Componentes Novos

| Componente | Propósito | DESIGN.md Ref |
|------------|-----------|---------------|
| `GlassSurface.tsx` | Wrapper com glass treatment reutilizável | §4, §6 |
| `PageHeader.tsx` | Header padrão de página (title + subtitle + actions) | §3, §5 |
| `SignalBadge.tsx` | Badge com signal lime dot/glow | §4 |
| `StatCard.tsx` | Card de métrica padrão Wibify | §4 |
| `SectionNumber.tsx` | Decoração `[01]`, `[02]` estilo magazine | §4 |

#### `GlassSurface.tsx`

```tsx
interface GlassSurfaceProps {
  level?: 'ambient' | 'standard' | 'elevated';
  className?: string;
  children: React.ReactNode;
}

// Mapeia para DESIGN.md §6 depth levels
const shadows = {
  ambient: 'var(--shadow-card)',
  standard: 'var(--shadow-nav)',
  elevated: 'var(--shadow-elevated)',
};
```

#### `PageHeader.tsx`

```tsx
// Substitui .page-header, .page-title, .page-subtitle do index.css
// com componentes React tipados e responsivos
interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}
```

**Impacto:** Features passam a usar componentes Wibify em vez de construir styling ad-hoc.

---

### Fase 4: Feature Components — Correção por Feature

**O que modificar:** ~66 componentes em 13 features
**Arquivos novos:** Nenhum (apenas modificações)
**Dependências:** Fase 1 + 2 + 3

#### Ordem de Correção por Feature

| Ordem | Feature | Componentes | Complexidade | Rationale |
|-------|---------|-------------|--------------|-----------|
| 1 | `auth/` | 3 (LoginForm, SignupForm, AuthLayout) | Baixa | Isolada, sem dependências cruzadas, valida o padrão |
| 2 | `dashboard/` | 8 (DashboardPage, StatCards, QuickActions, etc.) | Média | Mais visível, alto impacto visual |
| 3 | `layout/` | 6 (AppLayout, SidebarNav, MobileHeader, etc.) | Alta | Layout global, afeta todas as páginas |
| 4 | `pastures/` | 9 (PasturesPage, PastureCard, PastureMap, etc.) | Alta | Maior feature, inclui mapa Leaflet |
| 5 | `transfers/` | 12 (TransferWizard, steps, modals, etc.) | Alta | Wizard multi-etapa complexo |
| 6 | `herd/` | 6 (HerdPage, LotCard, LotForm, etc.) | Média | CRUD com formulários |
| 7 | `field/` | 7 (FieldModePage, FulfillmentForm, etc.) | Alta | Modo offline, UI específica |
| 8 | `reports/` | 6 (ReportsPage, DistributionTable, etc.) | Média | Tabelas e filtros |
| 9 | `settings/` | 3 (SettingsPage, ProfileInfo, FarmSettingsForm) | Baixa | Formulários simples |
| 10 | `supplements/` | 3 (SupplementsPage, SupplementCard, SupplementForm) | Baixa | CRUD simples |
| 11 | `users/` | 6 (UsersPage, TeamCard, TeamTable, etc.) | Média | Tabelas e convites |
| 12 | `approvals/` | 1 (ApprovalsPage) | Baixa | Página simples |
| 13 | `transfer-history/` | 2 (TransferHistoryPage, TransferCard) | Baixa | Lista simples |

#### Padrão de Correção por Componente

Para cada componente de feature, a correção segue este checklist:

1. **Substituir cores hardcoded** → tokens CSS
   ```tsx
   // ANTES
   className="bg-[#080706] text-[#c9e265]"
   // DEPOIS
   className="bg-background text-signal"
   ```

2. **Substituir inline styles** → Tailwind classes
   ```tsx
   // ANTES
   style={{ background: 'var(--accent-brown)', padding: '6px 16px' }}
   // DEPOIS
   className="bg-accent px-4 py-1.5"
   ```

3. **Corrigir border-radius** → escala Wibify
   ```tsx
   // ANTES (inconsistente)
   className="rounded-lg"  // 8px? 12px? 16px?
   // DEPOIS (explícito)
   className="rounded-xl"  // 24px (card) ou rounded-pill (9999px)
   ```

4. **Aplicar glass treatment** onde aplicável
   ```tsx
   // Cards elevados, nav, modals
   className="bg-card/60 backdrop-blur-[24px] backdrop-saturate-[140%] shadow-[var(--shadow-card)]"
   ```

5. **Corrigir tipografia** → DESIGN.md §3
   ```tsx
   // ANTES
   className="text-2xl font-bold"
   // DEPOIS (Wibify: weight 800 para headlines, tracking -0.03em)
   className="text-2xl font-extrabold tracking-[-0.03em]"
   ```

---

### Fase 5: Layout Global & Responsividade

**O que modificar:** `AppLayout.tsx`, `BottomNav.tsx`, `Sidebar.tsx`, `MobileHeader.tsx`
**Arquivos novos:** Nenhum
**Dependências:** Fases 1-4

#### 5.1 AppLayout

- Remover inline styles do offline banner → Tailwind classes
- Corrigir padding do main content → `p-6 md:p-8 lg:p-10` (Wibify "very-roomy")
- Adicionar `pb-20` correto para BottomNav mobile

#### 5.2 Sidebar

- Aplicar glass treatment ao container
- Corrigir tokens para Wibify warm-dark
- Nav items com hover signal color

#### 5.3 BottomNav

- Redesenhar para Wibify: glass bottom bar
- Corrigir touch targets (mínimo 40px)
- Active state com signal lime

#### 5.4 MobileHeader

- Glass header com `backdrop-filter: blur(24px) saturate(140%)`
- Background translúcido `rgba(10,10,11,0.6)`

#### 5.5 Responsividade

| Breakpoint | Largura | Ações |
|------------|--------|-------|
| Default | < 640px | Single column, BottomNav visível, Sidebar hidden |
| sm | 640px | Grid 2 col disponível |
| md | 768px | Sidebar visível, BottomNav hidden, padding aumenta |
| lg | 1024px | Full layout, max-width containers |
| xl | 1280px | Padding generoso, grids expandidos |

---

## Componentes: Novos vs Modificados

### Arquivos Novos

| Arquivo | Localização | Propósito |
|---------|-------------|-----------|
| `GlassSurface.tsx` | `src/components/wibify/` ou `src/components/common/` | Wrapper glass reutilizável |
| `PageHeader.tsx` | `src/components/wibify/` ou `src/components/common/` | Header padrão Wibify |
| `SignalBadge.tsx` | `src/components/wibify/` ou `src/components/common/` | Badge com signal dot |
| `StatCard.tsx` | `src/components/wibify/` ou `src/components/common/` | Card de métrica Wibify |
| `index.ts` | `src/components/wibify/` | API pública dos componentes Wibify |

### Arquivos Modificados (por camada)

#### CSS (1 arquivo)
- `src/index.css` — tokens Wibify, remover light theme, adicionar glass/shadow tokens

#### shadcn/ui Base (6 arquivos)
- `src/components/ui/button.tsx` — pill radius, Wibify variants
- `src/components/ui/card.tsx` — 24px radius, glass shadow
- `src/components/ui/badge.tsx` — Wibify badge styling
- `src/components/ui/input.tsx` — flat (0px radius)
- `src/components/ui/sidebar.tsx` — Wibify sidebar tokens
- `src/components/ui/dialog.tsx` — glass treatment

#### Layout (6 arquivos)
- `src/features/layout/components/AppLayout.tsx` — remover inline styles, padding Wibify
- `src/features/layout/components/MobileHeader.tsx` — glass header
- `src/features/layout/components/SidebarNav.tsx` — Wibify nav items
- `src/features/layout/components/SidebarHeader.tsx` — Wibify brand
- `src/features/layout/components/SidebarFooter.tsx` — Wibify styling
- `src/features/layout/components/SidebarThemeToggle.tsx` — styling

#### Componentes Globais (2 arquivos)
- `src/components/Sidebar.tsx` — Wibify wrapper
- `src/components/BottomNav.tsx` — Wibify bottom nav

#### Feature Components (~66 arquivos)
Todos os componentes listados na Fase 4 — modificações de styling apenas, sem alterar lógica.

#### Páginas (17 arquivos)
Correções mínimas — a maioria das páginas são thin wrappers que delegam para features.

---

## Pontos de Integração

### Onde Correções Tocam a Arquitetura

| Ponto de Integração | Tipo de Mudança | Risco |
|---------------------|-----------------|-------|
| `index.css` → todos os componentes | CSS tokens | **Baixo** — aditivo, não quebra imports |
| `components/ui/button.tsx` → 66+ feature components | Variant classes | **Médio** — features que usam `variant="default"` herdam novo styling |
| `components/ui/card.tsx` → 30+ feature components | Default classes | **Médio** — radius/shadow muda visualmente |
| `AppLayout.tsx` → todas as páginas | Layout structure | **Alto** — mudança no padding afeta todas as páginas |
| `BottomNav.tsx` → mobile navigation | Navigation | **Médio** — touch targets e active states |
| `Sidebar.tsx` → desktop navigation | Navigation | **Médio** — collapsible behavior + styling |

### Dependências Cruzadas a Monitorar

```
index.css tokens
    ↓
button.tsx ← usado por TODAS as features
card.tsx ← usado por 80% das features
badge.tsx ← usado por dashboard, transfers, approvals
input.tsx ← usado por forms (auth, transfers, supplements, users, settings)
sidebar.tsx ← usado por Sidebar.tsx → AppLayout.tsx
    ↓
AppLayout.tsx ← wrapper de TODAS as páginas autenticadas
BottomNav.tsx ← mobile nav para todas as páginas
```

### Arquivos que NÃO Devem Ser Modificados

| Arquivo | Razão |
|---------|-------|
| `src/services/*.ts` | Lógica de negócio — escopo fora do design fix |
| `src/hooks/*.ts` | Lógica de hooks — escopo fora |
| `src/lib/*.ts` | Infraestrutura (Supabase, offline) — escopo fora |
| `src/entities/*` | Modelos de domínio — escopo fora |
| `src/types/*` | Tipos TypeScript — escopo fora |
| `src/utils/*` | Funções utilitárias — escopo fora |
| `src/contexts/*` | Context providers — escopo fora |
| `vite.config.ts` | Build config — escopo fora |
| `components.json` | shadcn config — escopo fora |

---

## Padrões Arquiteturais para Design Fix

### Pattern 1: Token-First Styling

**O quê:** Toda cor, espaçamento, radius e shadow vem de CSS tokens — nunca hardcoded.
**Quando:** Sempre. Sem exceção.
**Exemplo:**
```tsx
// ❌ ERRADO — hardcoded
className="bg-[#080706] text-[#c9e265] rounded-[24px]"

// ✅ CORRETO — tokens
className="bg-background text-signal rounded-xl"
```

### Pattern 2: shadcn/ui como Base, Wibify como Customização

**O quê:** Componentes shadcn/ui são customizados via CSS tokens + className overrides, não forkados.
**Quando:** Sempre que um componente shadcn existe.
**Trade-off:** Se a customização for muito extensa, considerar criar um wrapper Wibify em vez de override className por className.
**Exemplo:**
```tsx
// ✅ CORRETO — usa shadcn com Wibify tokens via CSS
<Card className="shadow-[var(--shadow-card)]">
  <CardHeader>...</CardHeader>
</Card>

// ❌ ERRADO — fork do componente
<div className="my-custom-card">...</div>
```

### Pattern 3: Glass Surface Composition

**O quê:** Superfícies elevadas usam composição de glass tokens.
**Quando:** Cards, nav, modals, popovers, dropdowns.
**Exemplo:**
```tsx
// Glass surface = translucent bg + backdrop-blur + inset highlight + offset shadow
<div className="bg-card/60 backdrop-blur-[24px] backdrop-saturate-[140%] 
                shadow-[inset_0_1px_oklch(1_0_0/4%),0_24px_48px_-32px_oklch(0_0_0/80%)]
                rounded-[24px] border border-border">
```

### Pattern 4: Weight-Modulated Typography

**O quê:** Hierarquia tipográfica via weight, não via size. DESIGN.md §3.
**Quando:** Todo texto.
**Exemplo:**
```tsx
// Headline: weight 800, tracking -0.03em
<h1 className="text-2xl font-extrabold tracking-[-0.03em]">Título</h1>

// Subhead: weight 600
<h2 className="text-lg font-semibold tracking-[-0.025em]">Subtítulo</h2>

// Body: weight 400
<p className="text-base font-normal">Texto</p>

// Button: weight 500
<Button className="font-medium tracking-[-0.02em]">Ação</Button>
```

---

## Anti-Patterns a Evitar

### Anti-Pattern 1: CSS Custom em Features

**O que fazem:** Adicionar `<style>` ou CSS modules dentro de features.
**Por que é errado:** DESIGN.md exige Tailwind utilities. CSS custom quebra consistência.
**Fazer em vez disso:** Usar Tailwind classes + CSS tokens do `index.css`.

### Anti-Pattern 2: Cores Hardcoded

**O que fazem:** `bg-[#080706]`, `text-[#c9e265]`, `border-[#3a3a3a]`
**Por que é errado:** Se o token mudar, precisa caçar todas as ocorrências.
**Fazer em vez disso:** `bg-background`, `text-signal`, `border-border`

### Anti-Pattern 3: Inline Styles

**O que fazem:** `style={{ background: 'var(--primary-dark)', padding: '6px' }}`
**Por que é errado:** Não responsivo, não usa Tailwind, difícil de manter.
**Fazer em vez disso:** `className="bg-primary-dark px-4 py-1.5"`

### Anti-Pattern 4: Corrigir Lógica de Negócio

**O que fazem:** "Já que estou aqui, vou melhorar esse hook..."
**Por que é errado:** Escopo do milestone é visual apenas. Mudar lógica introduz bugs.
**Fazer em vez disso:** Corrigir APENAS styling. Se encontrar bug de lógica, documentar para próximo milestone.

### Anti-Pattern 5: Corrigir Tudo de Uma Vez

**O que fazem:** Tentar corrigir todas as 13 features simultaneamente.
**Por que é errado:** Impossível validar, alto risco de regressão.
**Fazer em vez disso:** Corrigir uma feature por vez, validar visualmente, seguir para próxima.

---

## Considerações de Escala

| Escala | Ajuste Arquitetural |
|--------|---------------------|
| 13 features atuais | Correção bottom-up viável em ~5 fases |
| +5 features futuras | Wibify shared components previnem drift de design |
| Design system update | Se Wibify mudar, só `index.css` + `components/ui/` precisam atualizar |

### Prioridades de Correção

1. **Primeiro gargalo:** CSS tokens — sem tokens corretos, nenhum componente renderiza Wibify
2. **Segundo gargalo:** `button.tsx` e `card.tsx` — são os componentes mais usados, corrigi-los impacta 80% das features
3. **Terceiro gargalo:** `AppLayout.tsx` — define o layout de todas as páginas autenticadas

---

## Fontes

- **DESIGN.md** (Wibify Design System) — ALTA confiança — fonte de verdade do projeto
- **shadcn/ui docs** (ui.shadcn.com) — ALTA confiança — documentação oficial via Context7
- **Tailwind CSS v4 docs** (tailwindcss.com) — ALTA confiança — documentação oficial via Context7
- **Código-fonte do projeto** — ALTA confiança — análise direta de todos os arquivos relevantes
- **`.planning/PROJECT.md`** — ALTA confiança — contexto do milestone v1.1

---

*Pesquisa de arquitetura: Integração de Design Fix com Feature-First Architecture*
*Pesquisado: 2026-06-12*
*Milestone: v1.1 Design & Layout Fix*
