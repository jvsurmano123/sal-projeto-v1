# Resumo da Pesquisa — Design & Layout Fix

**Projeto:** SAL Distribuição (Máxima Agronegócios)
**Domínio:** PWA de gestão de distribuição de suplementos em fazendas — correção visual pós-migração shadcn/ui + Tailwind v4
**Pesquisado:** 2026-06-12
**Confiança:** HIGH (todos os achados verificados com código-fonte e docs oficiais)
**Milestone:** v1.1 Design & Layout Fix

---

## Resumo Executivo

O SAL Distribuição é um PWA offline-first (React 19 + shadcn/ui + Tailwind v4) que passou por uma migração de design system no milestone v1.0, mas o resultado visual ficou quebrado. A pesquisa identificou que **o stack base está correto e não precisa mudar** — os problemas são puramente de **integração de styling**: tokens CSS divergentes do DESIGN.md (Wibify), componentes shadcn/ui sem customização visual, 292+ cores hardcoded, 448+ inline styles residuais, e dark mode não enforced apesar do design ser exclusivamente dark.

A abordagem recomendada é uma **correção em camadas bottom-up** em 5 fases: (1) tokens CSS globais + fontes self-hosted, (2) customização dos componentes shadcn/ui base, (3) criação de componentes Wibify shared + layout global, (4) correção feature-por-feature dos ~66 componentes, e (5) polish e diferenciadores. Esta ordem garante que cada camada superior herda correções da inferior sem retrabalho. O esforço total estimado é de ~90 minutos para a foundation (fase 1) + trabalho manual intensivo nas fases 2-5 para converter cores arbitrárias, inline styles e aplicar o Wibify consistentemente.

Os riscos principais são: (1) tentar corrigir de cima para baixo (pages → features → ui) causaria retrabalho massivo, (2) `Herd.tsx` sozinho concentra ~90+ inline styles e é o maior offender, (3) borders com cor sólida em vez de transparent-white alpha destroem o efeito glass que é a assinatura do Wibify, e (4) o toggle de tema ainda existe e pode quebrar todo o visual se ativado. Nenhum risco requer mudança arquitetural — são todos de execução disciplinada.

---

## Principais Achados

### Stack Recomendado

O stack base está **validado e não precisa de mudanças**. Nenhum pacote novo é necessário. As correções são de configuração, assets e overrides.

**Tecnologias base (não re-pesquisar):**
- **React 19.2 + TypeScript 6 + Vite 8** — framework principal, estável e atualizado
- **shadcn/ui (new-york style)** — biblioteca de componentes, base para customização Wibify
- **Tailwind CSS v4.3** — sistema de styling, suporta `@theme inline` e `font-feature-settings` por font-family
- **Supabase + Workbox (PWA)** — backend e service worker, não afetados pelas correções visuais
- **tw-animate-css** — animações, substituto correto de `tailwindcss-animate`

**Correções stack-level necessárias:**
- **Fontes self-hosted** (Switzer, Instrument Serif, JetBrains Mono) — download de woff2 para `public/fonts/`, sem dependência de CDN (PWA offline-first requer fonts no cache)
- **Remover `next-themes`** — nunca configurado, conflita com ThemeContext custom, `sonner.tsx` precisa de fix
- **Atualizar `lucide-react`** — de ^1.8.0 para 1.18.0 (minor/patch safe)

**O que NÃO adicionar:**
- CSS-in-JS (styled-components, emotion) — Tailwind v4 + CSS variables já resolve tudo
- `@fontsource/switzer` — não existe no npm
- `@tailwindcss/forms` / `@tailwindcss/typography` — shadcn/ui + DESIGN.md têm tipografia própria
- `postcss` / `autoprefixer` — Tailwind v4 usa Lightning CSS nativamente

### Funcionalidades Esperadas

**Obrigatórias (table stakes) — sem elas, o app está visualmente quebrado:**
- Tokens CSS alinhados ao DESIGN.md — fundação de tudo, `:root` = `.dark` (dark-only)
- Card radius 24px + Button pill (9999px) + Input flat (0px) — os 3 componentes mais visíveis
- Border transparent-white alpha (`oklch(1 0 0 / 16%)`) — sem isso, efeito glass não funciona
- Dark mode exclusivo — remover light mode, forçar classe `dark` no `<html>`
- Responsividade Sidebar/BottomNav — Sidebar hidden < md, BottomNav hidden ≥ md
- Glass treatment em superfícies elevadas — `backdrop-blur(24px) saturate(140%)` + inset highlights
- Shadow system correto — inset white highlight + offset dark shadow
- Tipografia Switzer com `font-feature-settings: "ss01", "ss02"` global (inclusive portals)
- Espaçamentos consistentes seguindo escala do DESIGN.md §5
- Conversão de 448+ inline styles para Tailwind utilities
- Background `#080706` (warm near-black) — nunca pure black `#000000`

**Desejáveis (diferenciadores) — elevam de "funcional" para "profissional":**
- Hover states com lime glow nos cards — feedback visual premium
- Tracking negativo em display sizes — tightening tipográfico (`-0.05em` a `-0.03em`)
- clamp() para fluid typography — headlines que escalam sem breakpoint jumps
- Selection styling com signal lime — detalhe polido
- Weight-modulated hierarchy — 800=display, 700=section, 600=subhead, 500=button, 400=body
- Instrument Serif italic para emphasis dentro de headings Switzer

**Deferir (v2+) — complexidade alta, valor incremental:**
- Shiny CTA animation — pseudo-elements e keyframes complexos
- Brand mark pulse — detalhe visual, dot lime estático já comunica
- Nav glass pill completo — tratamento glass complexo, nav funcional sem polish completo

**Anti-features (NÃO fazer):**
- Adicionar light mode — DESIGN.md §2: "There is no light theme variant"
- Usar pure black (#000000) — Wibify usa warm near-black #080706
- Segundo accent color — single lime `#c9e265` é toda a estratégia cromática
- Borders opacas — glass aesthetic depende de transparent-white borders
- Border-radius em inputs — intencionalmente flat (0px)
- Instrument Serif como heading font — é spice font, não workhorse
- Mudar lógica de negócio — escopo é visual apenas

### Abordagem Arquitetural

A arquitetura feature-first existente (13 features, 30 componentes shadcn/ui, 17 páginas thin) **está correta e não precisa de reestruturação**. O problema é exclusivamente de styling integration. A correção segue 5 fases bottom-up.

**Componentes principais e responsabilidades:**
1. **CSS Tokens Layer** (`index.css`) — fundação: tokens Wibify, dark-only, border alpha, glass/shadow tokens, font-feature-settings global
2. **shadcn/ui Base** (`components/ui/`) — 6 componentes a customizar: button (pill), card (24px + glass shadow), badge (Wibify), input (flat), sidebar (warm-dark tokens), dialog/sheet/popover (glass treatment)
3. **Wibify Shared Components** (`components/wibify/`) — 3-5 novos: GlassSurface, PageHeader, SignalBadge, StatCard, SectionNumber
4. **Feature Components** (`features/*/components/`) — ~66 componentes em 13 features, correção de styling apenas (sem lógica)
5. **Layout Global** (AppLayout, Sidebar, BottomNav, MobileHeader) — shell de todas as páginas, responsividade, glass nav

**Padrões-chave a seguir:**
- **Token-first styling** — zero cores hardcoded, tudo via CSS tokens (`bg-background`, `text-signal`, nunca `bg-[#080706]`)
- **shadcn/ui como base, Wibify como customização** — não forkar componentes, customizar via className + tokens
- **Glass surface composition** — translucent bg + backdrop-blur + inset highlight + offset shadow
- **Weight-modulated typography** — hierarquia via peso (800/700/600/500/400), não tamanho

**Arquivos que NÃO devem ser modificados:**
- `src/services/*.ts`, `src/hooks/*.ts`, `src/lib/*.ts` — lógica de negócio
- `src/entities/*`, `src/types/*`, `src/utils/*` — modelos e infraestrutura
- `src/contexts/*` (exceto ThemeContext), `vite.config.ts`, `components.json`

### Armadilhas Críticas

1. **292+ cores arbitrárias (`bg-[#hex]`)** — substituir TODAS por tokens semânticos (`bg-background`, `text-signal`). Sem isso, rebranding é impossível e inconsistências persistem. Detectar: `grep -r 'bg-\[#\|text-\[#\|border-\[#' src/`

2. **shadcn/ui radius padrão vs. DESIGN.md** — cards usam 12px (precisa 24px), botões usam 8px (precisa 9999px pill), inputs usam 8px (precisa 0px flat). Override no `@theme inline` + customização direta nos componentes.

3. **448+ inline styles residuais** — `Herd.tsx` sozinho tem ~90+. Inline styles têm especificidade mais alta que Tailwind, bloqueiam dark mode e responsividade. Converter junto com correção de cada página.

4. **Dark mode não enforced** — `:root` tem variáveis light completas, ThemeContext permite toggle, BottomNav tem botão de tema. Unificar `:root` = `.dark`, remover toggle, forçar classe `dark`.

5. **Borders sólidas em vez de alpha** — `--border: oklch(0.269 0 0)` (sólido) em vez de `oklch(1 0 0 / 16%)` (transparent white). O alpha foi perdido na conversão hex→OKLCH. Sem alpha, efeito glass parece "caixa" em vez de "vidro".

**Armadilhas moderadas adicionais:**
- `font-feature-settings: "ss01", "ss02"` não aplicado em portals (tooltips, dropdowns, dialogs)
- Variáveis CSS antigas ainda referenciadas (`--primary-dark`, `--main-bg`, `--text-primary`)
- Glass effect (backdrop-blur) não implementado em nav e elevated surfaces
- Inset white highlight shadow ausente — a "assinatura" do Wibify
- BottomNav com itens demais para mobile (limitar a 5-6, touch targets ≥ 44px)
- Sidebar tokens com azul em vez de warm-dark + signal lime
- Typography weight hierarchy inconsistente (`font-black` não faz parte do Wibify)
- PWA `theme_color` desatualizado no manifest (`#0A140E` → `#080706`)

---

## Implicações para o Roadmap

Baseado na pesquisa combinada, a estrutura de fases sugerida:

### Fase 1: Foundation — CSS Tokens, Fontes & Theme
**Racional:** É a base de tudo. Sem tokens corretos, nenhum componente renderiza Wibify. Todas as outras fases dependem desta.
**Entrega:** `index.css` completamente reescrito com tokens Wibify, fontes self-hosted instaladas (8 woff2), dark mode enforced, `next-themes` removido, PWA manifest corrigido, `font-feature-settings` global no `*` selector.
**Aborda (FEATURES.md):** Tokens CSS, dark mode exclusivo, border alpha, font-feature-settings global, typography Switzer, shadow system, signal color, background warm near-black.
**Evita (PITFALLS.md):** #1 cores arbitrárias (tokens faltantes), #2 radius mismatch (theme override), #4 dark mode fantasma, #5 borders sólidas, #6 font-feature-settings em portals, #16 @theme inline vs @theme, #18 PWA theme_color.
**Esforço estimado:** ~90 minutos.

### Fase 2: shadcn/ui Base — Customização Wibify
**Racional:** Os 6 componentes shadcn base (button, card, badge, input, sidebar, dialog) são usados por 80%+ das features. Customizá-los aqui impacta automaticamente todos os consumidores.
**Entrega:** button (pill para primary/secondary, flat para ghost), card (24px radius + glass shadow), badge (Wibify styling), input (flat 0px), sidebar (warm-dark tokens + signal lime), dialog/sheet/popover (glass treatment).
**Usa (STACK.md):** Tailwind v4 `@theme inline`, class-variance-authority, CSS variables.
**Implementa (ARCHITECTURE.md):** Camada 2 — shadcn/ui base customização.
**Evita (PITFALLS.md):** #7 Card shadow/padding errado, #8 Button sem pill-shape, #10 Input com rounded-md, #14 Sidebar tokens genéricos.
**Esforço estimado:** ~60 minutos.

### Fase 3: Wibify Shared Components + Layout Global
**Racional:** Criar componentes reutilizáveis Wibify (GlassSurface, PageHeader, etc.) antes de corrigir features evita duplicação. Layout global (AppLayout, Sidebar, BottomNav, MobileHeader) é o shell de todas as páginas e precisa estar correto antes da correção página-por-página.
**Entrega:** 3-5 componentes Wibify shared (GlassSurface, PageHeader, SignalBadge, StatCard, SectionNumber) + AppLayout sem inline styles + Sidebar Wibify + BottomNav glass (5-6 itens, touch targets ≥ 44px) + MobileHeader glass + responsividade breakpoints.
**Aborda (FEATURES.md):** Glass treatment, responsividade mobile-first, Sidebar/BottomNav layout, inline styles correction, espaçamentos consistentes.
**Evita (PITFALLS.md):** #3 inline styles residuais (AppLayout), #11 glass effect ausente, #12 inset highlight ausente, #13 BottomNav overflow, #17 loading screens com inline styles.

### Fase 4: Feature Components — Correção por Feature (13 features, ~66 componentes)
**Racional:** Com a foundation (fases 1-3) pronta, cada feature herda tokens e componentes Wibify. A correção é mecânica: substituir cores hardcoded, converter inline styles, aplicar Wibify patterns.
**Entrega:** Todos os ~66 componentes de feature com styling Wibify consistente, zero cores arbitrárias, zero inline styles com variáveis antigas.
**Ordem recomendada:** auth → dashboard → pastures → transfers → herd → field → reports → settings → supplements → users → approvals → transfer-history.
**Aborda (FEATURES.md):** Todas as 17 páginas corrigidas, 12 componentes shadcn auditados.
**Evita (PITFALLS.md):** #1 cores arbitrárias (substituição massiva), #3 inline styles (conversão), #9 variáveis CSS antigas, #15 typography weight hierarchy.
**Nota:** `Herd.tsx` (~90+ inline styles) e `features/transfers/` (~40+ inline styles) são os maiores offenders — considerar sub-fases dedicadas.

### Fase 5: Polish & Differentiators
**Racional:** Com o app funcional e visualmente correto, aplicar os diferenciadores que elevam de "funcional" para "profissional".
**Entrega:** Hover lime glow, tracking negativo em display, clamp() fluid typography, selection styling, page transitions, CSS utility classes custom migradas para `@utility`.
**Aborda (FEATURES.md):** Differentiators (hover states, tracking, clamp, selection, transitions).
**Evita (PITFALLS.md):** #22 CSS utility classes customizadas, #23 letter-spacing negativo.
**Opcional:** Shiny CTA animation e brand mark pulse podem entrar aqui se houver tempo.

### Racional da Ordem das Fases

- **Bottom-up obrigatório:** Corrigir de cima para baixo (pages → features → ui) causaria retrabalho massivo — cada feature corrigida teria que ser re-corrigida quando os tokens base mudassem.
- **Tokens antes de componentes:** Sem tokens corretos no `@theme inline`, nenhum componente shadcn renderiza com valores Wibify.
- **shadcn/ui base antes de features:** 80% das features importam button/card/input — customizar a base propaga correções automaticamente.
- **Layout global antes de páginas:** AppLayout é o shell de todas as páginas autenticadas — corrigi-lo primeiro garante consistência.
- **Polish por último:** Diferenciadores visuais só fazem sentido quando a base está sólida.
- **Uma feature por vez:** Corrigir todas as 13 features simultaneamente é impossível de validar e alto risco de regressão.

### Research Flags

**Fases que provavelmente precisam de `/gsd-research-phase` durante planning:**
- **Fase 3 (Layout Global):** Responsividade de 17+ páginas com breakpoints diferentes — pode precisar de pesquisa específica sobre padrões de layout para PWA pecuário (uso em campo, sob sol, com luvas).
- **Fase 4 (Transferências + Herd):** Wizard multi-etapa (TransferWizard com 12 componentes) e Herd.tsx (~90+ inline styles) são complexos — podem precisar de pesquisa sobre padrões de wizard com shadcn/ui + Tailwind v4.

**Fases com padrões bem documentados (skip research-phase):**
- **Fase 1 (Foundation):** Tailwind v4 `@theme inline`, `@font-face`, OKLCH com alpha — tudo documentado via Context7.
- **Fase 2 (shadcn/ui Base):** Customização de button/card/input/badge — padrão shadcn bem estabelecido.
- **Fase 5 (Polish):** Hover states, tracking, clamp() — padrões CSS/Tailwind triviais.

---

## Avaliação de Confiança

| Área | Confiança | Notas |
|------|-----------|-------|
| Stack | **HIGH** | Verificado com Context7 (Tailwind v4, shadcn/ui), npm registry, análise direta do código. Todas as versões confirmadas compatíveis. |
| Features | **HIGH** | Baseado em DESIGN.md (fonte de verdade) + análise direta do código. Divergências são objetivas e mensuráveis (radius values, color tokens). Anti-features explícitas no DESIGN.md §7. |
| Architecture | **HIGH** | Código-fonte analisado diretamente. Feature-first architecture estabelecida com 13 features mapeadas, ~66 componentes catalogados, dependências rastreadas. |
| Pitfalls | **HIGH** | 23 armadilhas identificadas via grep no código (292 cores arbitrárias, 448 inline styles). Mapa de impacto por fase validado. Checklists de validação por fase disponíveis. |

**Confiança geral:** HIGH

### Gaps a Resolver

- **Download das fontes woff2:** Switzer não existe no @fontsource nem no Google Fonts — precisa download manual do Fontshare (fontshare.com/fonts/switzer). Verificar disponibilidade e licença OFL durante implementação.
- **Shiny CTA animation:** DESIGN.md §4 descreve gradient animation com conic-gradient rotacionando — implementação exata não foi pesquisada em detalhe. Deferir ou pesquisar durante Fase 5.
- **Leaflet map integration:** `PastureMap.tsx` usa Leaflet — verificar se CSS protection (`leaflet-protection.css`) é suficiente após mudanças de tokens globais.
- **Validação visual cross-browser:** `backdrop-filter` (glass effect) tem suporte variável — testar em Safari iOS (PWA principal use case).
- **Testes visuais:** Não há testes automatizados de UI — validação manual necessária após cada fase em mobile (375px), tablet (768px) e desktop (1280px).

---

## Fontes

### Primárias (HIGH confiança)
- **Context7** `/tailwindlabs/tailwindcss.com` — Tailwind v4 `@theme inline`, `--font-*--font-feature-settings`, `@font-face` placement, `@utility` directive
- **Context7** `/shadcn-ui/ui` — shadcn/ui theming OKLCH, `components.json` v4, CSS variables, component customization
- **DESIGN.md** (Wibify Design System) — fonte de verdade para todas as decisões visuais do projeto
- **PROJECT.md** — contexto do milestone v1.1, constraints, out of scope
- **Análise de código-fonte** — `index.html`, `index.css`, `ThemeContext.tsx`, `App.tsx`, `AppLayout.tsx`, `card.tsx`, `button.tsx`, `input.tsx`, `sonner.tsx`, `BottomNav.tsx`, `Sidebar.tsx` + grep de 292 cores arbitrárias e 448 inline styles

### Secundárias (MEDIUM confiança)
- **npm registry** — disponibilidade: `@fontsource/switzer` (NÃO EXISTE), `@fontsource/instrument-serif@5.2.8`, `next-themes@0.4.6`
- **Fontshare.com** — Switzer disponível gratuitamente (OFL) para self-hosting (webfetch limitado)

### Terciárias (LOW confiança)
- **MDN OKLCH docs** — referência para alpha channel em OKLCH (`oklch(1 0 0 / 16%)`)

---

*Pesquisa completa: 2026-06-12*
*Pronto para roadmap: sim*
