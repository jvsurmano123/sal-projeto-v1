# Paisagem de Funcionalidades — Design & Layout Fix

**Domínio:** Correção de design/layout em app React + Tailwind v4 + shadcn/ui
**Pesquisado:** 2026-06-12
**Contexto:** SAL Distribuição — PWA de gestão de distribuição de suplementos em fazendas. Após migração para shadcn/ui + Tailwind CSS v4 (milestone v1.0), o design ficou quebrado. Este documento cobre o que é necessário para o milestone v1.1 (correção visual).

---

## Table Stakes

Correções obrigatórias. Sem elas, o app continua visualmente quebrado e não segue o DESIGN.md (Wibify).

| Feature | Por que é obrigatório | Complexidade | Notas |
|---------|----------------------|--------------|-------|
| **Tokens CSS alinhados ao DESIGN.md** | Os tokens atuais (`index.css`) divergem do DESIGN.md — borders são sólidas (`oklch(0.269 0 0)`) em vez de transparent-white-alpha (`#ffffff29` ≈ 16% opacity), sidebar tokens usam azul (`oklch(0.53 0.21 264)`) em vez de warm-dark, light mode existe mas DESIGN.md §2 é dark-only | Média | Reescrita completa de `:root` e `.dark` em `index.css`. Igualar `:root` = `.dark` (dark-only). |
| **Card radius 24px** | `card.tsx` usa `rounded-xl` (12px) mas DESIGN.md §4 especifica `24px` para cards — é o raio mais visível do app | Baixa | Alterar `rounded-xl` → `rounded-[24px]` ou mapear `--radius-xl: 24px` no @theme |
| **Button pill (9999px)** | `button.tsx` usa `rounded-md` (8px) mas DESIGN.md §4 especifica `9999px` para CTAs primários e secundários — botões são o elemento mais clicado | Baixa | Alterar CVA: `default`/`secondary` = `rounded-full` (pill), `ghost` = `rounded-none` |
| **Input flat (0px)** | `input.tsx` usa radius padrão mas DESIGN.md §4 especifica `0px` — contraste intencional com pill CTAs e rounded cards | Baixa | `rounded-none` em todos os inputs |
| **Glass treatment em superfícies elevadas** | DESIGN.md §6 especifica `backdrop-filter: blur(24px) saturate(140%)` + inset white highlights — é a assinatura visual do Wibify. Sem isso, superfícies parecem flat/opacas em vez de glass | Média | Aplicar em nav, cards em hover, modais, dropdowns. Classes: `backdrop-blur-[24px] backdrop-saturate-[140%]` + shadow custom |
| **Border transparente (alpha)** | DESIGN.md §2 especifica borders como `#ffffff` em 8-18% alpha, não cores sólidas — é o que cria o efeito glass nas superfícies dark | Média | `--border: oklch(1 0 0 / 16%)` em vez de `oklch(0.269 0 0)`. `--input: oklch(1 0 0 / 8%)` |
| **Dark mode exclusivo** | DESIGN.md §2: "The entire site is a dark-mode surface. There is no light theme variant" — `:root` e `.dark` devem ter os mesmos valores. Atualmente existem dois sets de tokens diferentes | Baixa | Remover light mode variables ou igualar `:root` = `.dark`. Forçar classe `dark` no `<html>` |
| **Responsividade mobile-first** | 17+ páginas com layouts quebrados em mobile — Sidebar visível em mobile (não deveria), BottomNav overflow em telas pequenas, grids sem breakpoints | Alta | Revisar cada página com breakpoints sm(640)/md(768)/lg(1024)/xl(1280). BottomNav visível só < md, Sidebar visível só ≥ md |
| **Sidebar/BottomNav layout correto** | AppLayout.tsx tem inline styles (offline banner, loading), Sidebar tokens incorretos (azul em vez de warm-dark), BottomNav com overflow | Alta | Sidebar: `--sidebar: oklch(0.05 0.004 63)` (#080706). BottomNav: max 5 itens visíveis. AppLayout: converter inline → Tailwind |
| **Typography Switzer + ss01/ss02** | DESIGN.md §3: OpenType features `"ss01", "ss02"` são "non-negotiable" — sem elas, Switzer perde a identidade. Atualmente aplicado só no `body` via `font-feature-settings` | Baixa | Verificar se componentes com `font-family` custom respeitam. Garantir que `font-display` e `font-body` herdam as features |
| **Espaçamentos consistentes** | DESIGN.md §5 define escala xs(4px)→3xl(48px). Páginas usam espaçamentos arbitrários (`p-4`, `p-6`, `gap-2`, `gap-4` sem padrão) | Média | Padronizar: container = `p-4 md:p-6`, card = `p-6 md:p-8` (≈2rem), section gap = `gap-6 md:gap-8` |
| **Correção de inline styles** | AppLayout.tsx tem 3 blocos de inline styles (offline banner, loading, container) — violam Tailwind utility-first e PROJECT.md constraint | Baixa | Converter para classes Tailwind. Offline banner: `fixed top-0 inset-x-0 z-[9999] bg-[#b38053] text-white text-center py-1.5 px-4` |
| **Shadow system correto** | DESIGN.md §6: inset white highlight (`inset 0 1px #ffffff0a`) + offset dark shadow (`0 24px 48px -32px #000c`). Cards atuais usam `shadow-sm` padrão (sem inset highlight, sem glass effect) | Média | Custom shadow no @theme ou inline: `shadow-[inset_0_1px_#ffffff0a,0_24px_48px_-32px_#000c]` |
| **Signal color (#c9e265) como único accent** | DESIGN.md §2: "single-accent strategy" — lime-chartreuse é a única cor cromática. Atualmente `--accent` no dark mode está como warm cream (#e8e2d3) em vez de signal | Baixa | `--accent` = cream para superfícies secundárias, `--signal` para brand moments (links, badges, focus). Não confundir os dois |
| **Background #080706 (warm near-black)** | DESIGN.md §7: "Don't use pure black #000000" — Wibify usa warm near-black `#080706` com undertones vermelhos. Atualmente `--background` no dark mode está correto (`oklch(0.05 0.004 63)`) mas precisa ser verificado em todas as superfícies | Baixa | Auditar: nenhum `bg-black`, `bg-[#000]`, ou `bg-gray-900` no código. Sempre `bg-background` |

## Differentiators

Correções que elevam o app de "funcional" para "profissional e polido". Não são obrigatórias para o MVP, mas fazem diferença visual significativa.

| Feature | Proposta de valor | Complexidade | Notas |
|---------|-------------------|--------------|-------|
| **Hover states com lime glow** | DESIGN.md §4: cards em hover ganham `0 0 0 1px #c9e26524` (lime-tinted border glow) + background deepens to `#141416d1` — feedback visual premium | Média | `hover:shadow-[0_0_0_1px_rgba(201,226,101,0.14)]` + `hover:bg-[#141416d1]` nos cards |
| **Shiny CTA animation** | DESIGN.md §4: botão primário tem gradient animation no hover — conic gradient rotaciona na borda criando shimmer effect | Alta | Requer `::before`/`::after` pseudo-elements com `@keyframes`. Pode ser simplificado ou deferido |
| **Brand mark pulse** | DESIGN.md §4: dot lime de 8px com `::before` pseudo-element pulsando (pulse 2.4s, opacity 0.35, 3px inset ring) — identidade visual Wibify | Média | Animação CSS custom. Aplicar no logo/dot do SidebarHeader |
| **Nav glass pill** | DESIGN.md §4: nav header com `backdrop-filter: blur(24px) saturate(140%)`, radius 9999px, shadow complexo — efeito frosted glass | Média | MobileHeader e SidebarHeader devem usar este tratamento glass |
| **Instrument Serif italic para emphasis** | DESIGN.md §3: Instrument Serif italic dentro de headings Switzer cria "two-voice" effect — sofisticação editorial | Baixa | Usar `<em className="font-serif italic">` dentro de headings. Nunca como heading font standalone |
| **Weight-modulated hierarchy** | DESIGN.md §3: hierarchy via weight (800=display, 700=section, 600=subhead, 500=button, 400=body) não via size — tipografia mais sofisticada | Baixa | Auditar headings: `font-extrabold` (800) para display, `font-bold` (700) para section, `font-semibold` (600) para subheads |
| **Tracking negativo em display sizes** | DESIGN.md §3: `-0.05em` a `-0.03em` em headlines — Switzer precisa de tightening em tamanhos grandes para não parecer genérico | Baixa | `tracking-[-0.05em]` para display hero, `tracking-[-0.03em]` para section headings |
| **clamp() para fluid typography** | DESIGN.md §3: headings usam `clamp()` para escalar continuamente entre mobile e desktop sem breakpoint jumps | Média | `text-[clamp(2.5rem,9vw,7rem)]` para hero, `text-[clamp(2.15rem,11vw,3.25rem)]` para section headings |
| **Selection styling** | DESIGN.md §2: `::selection` com signal lime background e accent-deep text — detalhe polido | Baixa | `::selection { background: var(--signal); color: var(--signal-foreground); }` em `@layer base` |
| **Page transition animations** | `index.css` já tem `fadeIn` animation e `.reveal` class — estender para page transitions suaves entre rotas | Baixa | Aplicar `.reveal` em page containers. Já existe infra, só falta uso consistente |

## Anti-Features

O que explicitamente NÃO fazer ao corrigir o design. Violações aqui quebram o DESIGN.md ou o PROJECT.md.

| Anti-Feature | Por que evitar | O que fazer em vez disso |
|--------------|---------------|-------------------------|
| **Adicionar light mode** | DESIGN.md §2: "There is no light theme variant" — sistema é exclusivamente dark. Light mode quebra a glass depth illusion. PROJECT.md: "Dark mode only" | Manter `:root` = `.dark` com mesmos valores. Forçar `dark` class no `<html>`. Remover light mode variables do `index.css` |
| **Usar pure black (#000000)** | DESIGN.md §7: "Don't use pure black" — Wibify usa warm near-black `#080706` com undertones vermelhos. Pure black parece frio e sem vida | Usar `bg-background` (sempre `oklch(0.05 0.004 63)`). Auditar e remover qualquer `bg-black` ou `bg-[#000]` |
| **Segundo accent color** | DESIGN.md §7: "Don't add a second accent color" — single lime `#c9e265` é toda a estratégia cromática. Adicionar azul, roxo ou laranja dilui a marca | Usar warm grayscale para tudo exceto signal moments. `--signal` aparece como link hover, badge glow, ou brand mark dot — nunca como background fill |
| **Borders opacas** | DESIGN.md §7: "Don't use opaque borders" — glass aesthetic depende de transparent-white borders (`#ffffff` em 8-18% alpha). Borders opacas parecem sólidas/paper | `border-white/16` ou `border-[#ffffff29]`. Nunca `border-gray-600` ou similar |
| **Border-radius em inputs** | DESIGN.md §7: "Don't set border-radius on inputs" — inputs são intencionalmente flat (0px) para contrastar com pill CTAs e rounded cards | `rounded-none` em todos os inputs. O contraste flat-input/pill-button/rounded-card é intencional |
| **Instrument Serif como heading font** | DESIGN.md §7: "Don't use Instrument Serif as a heading font" — existe só para italic emphasis dentro de Switzer headings. É spice font, não workhorse | Usar `<em className="font-serif italic">` dentro de headings Switzer. Nunca `<h1 className="font-serif">` |
| **Weight 400 para headlines** | DESIGN.md §7: "Don't use weight 400 for headlines" — 400-weight Switzer em display sizes lê como body text, não brand voice | Weight 800 (`font-extrabold`) para display, 700 (`font-bold`) para section headings. Weight modulates hierarchy |
| **Positive tracking em display** | DESIGN.md §7: "Don't use positive letter-spacing at display sizes" — Wibify tracks tight at scale. Positive tracking lê como genérico | `tracking-[-0.05em]` a `tracking-[-0.03em]` em display sizes. Nunca `tracking-wide` em headlines |
| **Light gray backgrounds** | DESIGN.md §7: "Don't use light gray backgrounds (#f5f5f5, #fafafa)" — design system é exclusivamente dark-mode. Light surfaces quebram glass depth | Sempre partir de `#080706` como foundation. Cards usam `#13110e` (elevated warm dark) |
| **CSS custom em vez de Tailwind utilities** | PROJECT.md constraint: "Tailwind utilities sobre CSS custom". `index.css` tem `.page-header`, `.page-title`, `.page-subtitle` que são CSS custom | Converter para utility classes ou `@apply`. Manter só `@theme`, `@layer base`, e animações custom |
| **Mudar lógica de negócio** | PROJECT.md out of scope: "Alterar lógica de negócio (services, hooks, utils) — refatoração é visual apenas" | Focar exclusivamente em classes, tokens, layout, espaçamento. Não tocar em services, hooks, utils, types |
| **Over-engineering com CSS-in-JS** | Stack já tem Tailwind v4 + shadcn/ui — adicionar styled-components, emotion ou vanilla-extract é redundante e aumenta bundle | Usar Tailwind utilities + CSS variables. shadcn/ui components já são customizáveis via className prop |
| **Instalar novos componentes shadcn** | Milestone v1.1 é correção visual, não adição de funcionalidades. shadcn/ui já está instalado (v1.0) | Customizar componentes existentes via className. Não `npx shadcn add` novos componentes |

## Feature Dependencies

```
Tokens CSS corrigidos (index.css) → TODOS os componentes
  ├── Border alpha → Glass treatment (glass depende de borders transparentes)
  ├── Radius tokens → Card (24px) / Button (pill) / Input (0px)
  ├── Dark mode tokens → Sidebar/BottomNav (warm-dark em vez de azul)
  └── Signal color → Brand moments (links, badges, focus rings)

Dark mode exclusivo → Sidebar/BottomNav tokens
  └── Sidebar tokens → Sidebar component (cores incorretas sem tokens corretos)

Responsividade → Cada página individualmente (não existe "fix global")
  └── AppLayout (shell) → Sidebar/BottomNav visibility (hidden/shown por breakpoint)

Typography (Switzer + ss01/ss02) → Todos os componentes de texto
  └── Weight hierarchy → Headings (800=display, 700=section, 600=subhead, 500=button, 400=body)

Shadow system → Cards, Nav, Modals, Dropdowns
  └── Inset highlights → Glass effect (inset white é o que faz superfície parecer vidro)

AppLayout correto → Todas as páginas (é o shell que contém tudo)
  └── Inline styles removidos → Tailwind consistency
```

## MVP Recommendation

### Prioridade máxima (correção visual básica — sem isso, app está quebrado):

1. **Tokens CSS alinhados ao DESIGN.md** — fundação de tudo. Sem tokens corretos, nenhum componente renderiza corretamente. Reescrever `:root` e `.dark` em `index.css`.
2. **Dark mode exclusivo** — remover light mode, igualar `:root` = `.dark`. Forçar `dark` class no `<html>`.
3. **Card radius 24px + Button pill + Input flat** — os 3 componentes mais visíveis do app. Alterar `card.tsx`, `button.tsx`, `input.tsx`.
4. **Border alpha (transparent white)** — sem isso, o efeito glass não funciona. `--border: oklch(1 0 0 / 16%)`.
5. **Responsividade Sidebar/BottomNav** — AppLayout é o shell de todas as páginas. Sidebar hidden < md, BottomNav hidden ≥ md.

### Prioridade alta (correção visual completa):

6. **Glass treatment em superfícies elevadas** — backdrop-blur + saturate + inset highlights em nav, cards hover, modais.
7. **Shadow system correto** — inset white highlight + offset dark shadow em cards e containers.
8. **Espaçamentos consistentes** — padronizar padding/gap em todas as páginas seguindo DESIGN.md §5.
9. **Correção de inline styles** — converter AppLayout.tsx inline styles para Tailwind utilities.
10. **Typography weight hierarchy** — auditar e corrigir weights em headings (800/700/600/500/400).

### Prioridade média (polish visual):

11. **Hover states com lime glow** — feedback visual premium em cards.
12. **Tracking negativo em display** — tightening tipográfico em headlines.
13. **clamp() para fluid typography** — headlines que escalam sem breakpoint jumps.
14. **Selection styling** — `::selection` com signal lime.
15. **Page transition animations** — aplicar `.reveal` consistentemente.

### Defer (complexidade alta, valor incremental — pode ir para milestone futuro):

- **Shiny CTA animation**: Requer pseudo-elements e keyframes complexos. Botão primário funciona sem a animação.
- **Brand mark pulse**: Detalhe visual. O dot lime estático já comunica a marca.
- **Nav glass pill completo**: O tratamento glass é complexo (múltiplas shadows + backdrop-filter). Nav funcional sem o polish completo.

## Páginas a Corrigir (17 páginas)

| Página | Componente principal | Prioridade | Notas específicas |
|--------|---------------------|------------|-------------------|
| Dashboard | `DashboardPage.tsx` + `StatCards.tsx` + `QuickActions.tsx` + `OperationalInsights.tsx` | **Alta** | Página mais acessada. StatCards precisam de glass treatment e radius 24px. |
| Field Mode | `FieldMode.tsx` | **Alta** | Interface de campo — precisa ser legível em sunlight (contrast alto). Cards e botões grandes. |
| Transferências | `TransferPage.tsx` + `TransferWizard.tsx` | **Alta** | Wizard multi-etapa — steps precisam de layout consistente. Cards e formulários. |
| Pastos (lista) | `PasturesPage.tsx` + `PastureList.tsx` + `PastureCard.tsx` | **Alta** | Grid de cards com filtros — responsividade crítica (1 col mobile, 2+ col desktop). |
| Login | `LoginForm.tsx` + `AuthLayout.tsx` | **Alta** | Primeira impressão — precisa estar polido. Inputs flat, button pill, card glass. |
| Signup | `SignupForm.tsx` + `AuthLayout.tsx` | **Alta** | Mesma razão que Login. Compartilha AuthLayout. |
| Herd (rebanho) | `HerdPage.tsx` + `LotCard.tsx` + `StatCards.tsx` + `LotFilters.tsx` | **Alta** | Cards de lotes + filtros + stat cards. Muitos componentes na mesma página. |
| Pastos (cadastro) | `PastureCadastroPage.tsx` | **Média** | Formulário — inputs flat, labels corretos, espaçamentos consistentes. |
| Pastos (retiros) | `PastureRetirosPage.tsx` | **Média** | Lista de retiros para transferências. Cards e botões. |
| Pastos (mapa) | `PastureMap.tsx` | **Média** | Leaflet map — proteção CSS já existe (`leaflet-protection.css`). Verificar integração. |
| Reports | `ReportsPage.tsx` + `DistributionTable.tsx` + `ExportPanel.tsx` | **Média** | Tabelas + filtros + export panel. Table component precisa de borders corretas. |
| Approvals | `ApprovalsPage.tsx` | **Média** | Lista de aprovações pendentes. Cards e badges. |
| Distribution History | `DistributionHistory.tsx` | **Média** | Histórico de distribuições — tabela/filtros. Responsividade de tabelas. |
| Transfer History | `TransferHistory.tsx` + `TransferCard.tsx` | **Média** | Histórico de transferências. Cards responsivos. |
| Users | `Users.tsx` | **Baixa** | Gestão de usuários — tabela simples. Poucos componentes. |
| Supplements | `Supplements.tsx` | **Baixa** | Catálogo de suplementos. Interface simples. |
| Pastos (importação) | `PastureImportacaoPage.tsx` | **Baixa** | Upload de arquivo — interface simples. Poucos componentes. |

## Componentes shadcn/ui a Auditar e Corrigir

| Componente | Arquivo | Problema provável | Correção |
|------------|---------|-------------------|----------|
| `button.tsx` | `components/ui/button.tsx` | `rounded-md` em vez de `rounded-full` para primary/secondary | Alterar CVA: `default`/`secondary`/`outline` → `rounded-full`, `ghost` → `rounded-none` |
| `card.tsx` | `components/ui/card.tsx` | `rounded-xl` (12px) em vez de 24px, `shadow-sm` em vez de glass shadow | `rounded-[24px]` + `shadow-[inset_0_1px_#ffffff0a,0_24px_48px_-32px_#000c]` |
| `input.tsx` | `components/ui/input.tsx` | Radius padrão em vez de `rounded-none` | `rounded-none` em todas as variantes |
| `badge.tsx` | `components/ui/badge.tsx` | Radius e cores podem não seguir DESIGN.md (badge-default: `#1c1a16` bg, `#c8c7c2` text, pill) | Auditar cores e radius contra DESIGN.md §4 |
| `sidebar.tsx` | `components/ui/sidebar.tsx` | Tokens de sidebar incorretos (azul em vez de warm-dark) | Corrigir tokens em `index.css`: `--sidebar: oklch(0.05 0.004 63)` |
| `dialog.tsx` | `components/ui/dialog.tsx` | Pode precisar de glass treatment (backdrop-blur + inset highlights) | Adicionar glass treatment ao DialogContent |
| `sheet.tsx` | `components/ui/sheet.tsx` | Pode precisar de glass treatment | Adicionar glass treatment ao SheetContent |
| `dropdown-menu.tsx` | `components/ui/dropdown-menu.tsx` | Pode precisar de glass treatment | Adicionar glass treatment ao DropdownMenuContent |
| `select.tsx` | `components/ui/select.tsx` | Radius e border podem não seguir DESIGN.md | Auditar radius (flat) e border (alpha) |
| `table.tsx` | `components/ui/table.tsx` | Borders e espaçamentos podem não seguir DESIGN.md | Auditar borders (alpha) e padding |
| `popover.tsx` | `components/ui/popover.tsx` | Pode precisar de glass treatment | Adicionar glass treatment ao PopoverContent |
| `tabs.tsx` | `components/ui/tabs.tsx` | Pode não seguir DESIGN.md tokens | Auditar cores e radius |

## Fontes

- **DESIGN.md** (Wibify design system) — fonte de verdade para todas as decisões visuais. **HIGH confidence**.
- **PROJECT.md** — contexto do projeto, constraints, out of scope. **HIGH confidence**.
- **Tailwind CSS v4 docs** (Context7: `/tailwindlabs/tailwindcss.com`) — @theme directive, CSS variables, responsive breakpoints. **HIGH confidence**.
- **shadcn/ui docs** (Context7: `/shadcn-ui/ui`) — theming com CSS variables, component customization pattern. **HIGH confidence**.
- **Código fonte** — análise direta de `index.css`, `card.tsx`, `button.tsx`, `input.tsx`, `AppLayout.tsx`, `Sidebar.tsx`, `BottomNav.tsx`, `DashboardPage.tsx`. **HIGH confidence**.

---

## Confiança por Área

| Área | Confiança | Razão |
|------|-----------|-------|
| Table stakes | **HIGH** | Baseado em DESIGN.md (fonte de verdade) + análise direta do código. Divergências são objetivas e mensuráveis (radius values, color tokens, border styles). |
| Differentiators | **MEDIUM** | Baseado em DESIGN.md §4 (componentes) e §6 (depth). Alguns requerem CSS custom complexo (shiny CTA animation). Valor é subjetivo. |
| Anti-features | **HIGH** | DESIGN.md §7 (Do's and Don'ts) é explícito e inequívoco. PROJECT.md constraints reforçam. |
| Dependencies | **HIGH** | Análise direta do código mostra dependências claras (tokens → components → pages). Arquitetura feature-first facilita rastreamento. |
| MVP priority | **MEDIUM** | Priorização baseada em impacto visual e complexidade estimada. Pode ser ajustada pelo orchestrator conforme necessidade do product owner. |
| Páginas a corrigir | **HIGH** | Lista completa baseada em glob de `src/pages/` e `src/features/*/components/`. Prioridades baseadas em frequência de uso e complexidade visual. |
