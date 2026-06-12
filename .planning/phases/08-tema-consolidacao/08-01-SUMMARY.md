---
phase: 08-tema-consolidacao
plan: 01
subsystem: ui
tags: [oklch, tailwind-v4, css-variables, dark-mode, shadcn, theme]

# Dependency graph
requires:
  - phase: 01-infraestrutura-base
    provides: "Tailwind v4 setup, @custom-variant dark, CSS variables framework, ThemeContext"
  - phase: 05-features-simples
    provides: "Tailwind arbitrary values for brand colors, DESIGN.md color palette"
provides:
  - "Tema OKLCH completo em :root e .dark (68 tokens convertidos de hex para OKLCH)"
  - "Unificação de dark mode: [data-theme='dark'] e .dark HSL consolidados em único bloco .dark OKLCH"
  - "@custom-variant dark migrado para seletor .dark (padrão Tailwind v4/shadcn idiomático)"
  - "applyTheme() migrado de setAttribute('data-theme') para classList.toggle('dark')"
affects: [08-tema-consolidacao, todos-os-features-que-consomem-tema]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "OKLCH como formato canônico para todos os tokens de cor no CSS (padrão shadcn 2025+)"
    - "Tema escuro unificado em bloco .dark único (light em :root, dark em .dark)"
    - "Comentário /* #hex */ ao lado de cada valor OKLCH para referência visual"
    - "classList.toggle como mecanismo idiomático de dark mode (Tailwind v4 standard)"

key-files:
  created: []
  modified:
    - "src/index.css — 72 declarações oklch, 34 tokens light + 34 dark + sidebar OKLCH"
    - "src/lib/theme.ts — applyTheme() usa classList.toggle('dark', theme === 'dark')"

key-decisions:
  - "Bordas transparentes rgba() convertidas para sólido OKLCH (oklch(0.269 0 0) e oklch(0.20 0 0)) seguindo padrão shadcn"
  - "Sidebar HSL hardcoded substituído por OKLCH perceptual (HSL 240° → OKLCH 264°)"
  - "ThemeContext mantido intacto — apenas mecanismo de aplicação visual mudou (data-theme → .dark)"
  - "Conversão guide compacta (4 linhas) com mapeamentos principais hex→oklch no topo do arquivo"

patterns-established:
  - "OKLCH-first: todas as cores do tema definidas em OKLCH, zero hex funcional"
  - "dark-mode-via-class: .dark no <html> (não data-theme), padrão Tailwind v4 / next-themes"
  - "Comentário de referência hex: cada valor OKLCH acompanhado de /* #hex */ para rastreabilidade"

requirements-completed: [THME-01, THME-04]

# Metrics
duration: 8min
completed: 2026-06-12
---

# Phase 08 Plan 01: Tema OKLCH + Unificação Dark Mode Summary

**Migração de todos os tokens de tema de hex para OKLCH, unificação de dark mode em `.dark` (padrão Tailwind v4) e migração de `applyTheme()` para `classList.toggle`.**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-06-12T03:34:00Z
- **Completed:** 2026-06-12T03:42:43Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments

- 68 declarações de tokens convertidas de hex/rgba/HSL para OKLCH (34 light + 34 dark)
- Seletor `[data-theme="dark"]` removido, dark mode unificado em bloco `.dark`
- `@custom-variant dark` migrado para seletor `.dark` (padrão Tailwind v4 idiomático)
- Sidebar HSL hardcoded substituído por OKLCH perceptual
- Bordas transparentes `rgba()` convertidas para sólido OKLCH (padrão shadcn)
- `applyTheme()` migrado de `setAttribute('data-theme')` para `classList.toggle('dark')`
- `ThemeContext`, `SidebarThemeToggle`, `BottomNav` — zero mudanças de interface pública

## Task Commits

Each task was committed atomically:

1. **Task 1: Converter index.css para OKLCH e unificar dark mode em .dark** - `d674241` (feat)
2. **Task 2: Migrar applyTheme() para classList.toggle('dark')** - `eaead35` (feat)

## Files Created/Modified

- `src/index.css` — Rewrite completo: 191 linhas, 72 declarações oklch, blocos `:root` + `.dark` unificados, `@custom-variant dark` com seletor `.dark`, conversão guide compacta, Leaflet protections preservadas
- `src/lib/theme.ts` — 1 linha alterada: `setAttribute('data-theme', theme)` → `classList.toggle('dark', theme === 'dark')`

## Verification Results

| Check | Expected | Actual | Status |
|-------|----------|--------|--------|
| `grep -c "oklch" src/index.css` | ≥ 40 | 72 | ✅ |
| `grep "data-theme" src/index.css` | 0 | 0 | ✅ |
| `grep -c "\.dark" src/index.css` | ≥ 1 | 2 | ✅ |
| `grep -c "\-\-signal:" src/index.css` | 2 | 2 | ✅ |
| `grep -c "\-\-background:" src/index.css` | 2 | 2 | ✅ |
| `grep -c "\-\-sidebar:" src/index.css` | 2 | 2 | ✅ |
| `grep "hsl\(" src/index.css` (outside comments) | 0 | 0 | ✅ |
| `grep "classList.toggle.*dark" src/lib/theme.ts` | 1 | 1 | ✅ |
| `grep "setAttribute" src/lib/theme.ts` | 0 | 0 | ✅ |
| `npm run build` (tsc + vite) | pass | pass | ✅ |
| Line count | 150-200 | 191 | ✅ |

## Decisions Made

- **Bordas sólidas:** `rgba(255,255,255,0.16)` e `rgba(255,255,255,0.08)` convertidos para `oklch(0.269 0 0)` e `oklch(0.20 0 0)` — valores shadcn padrão, mais robustos que transparência
- **Sidebar OKLCH:** HSL `240°` convertido para OKLCH `264°` — a diferença de 24° é esperada na conversão entre espaços de cor
- **ThemeContext intacto:** Apenas o mecanismo de aplicação visual mudou — lógica de preference, detecção de sistema e persistência em localStorage permanecem idênticas
- **Conversão guide compacta:** 4 linhas com mapeamentos principais em vez de tabela extensa — suficiente para referência durante code review

## Deviations from Plan

Nenhuma — plano executado exatamente como especificado.

## Issues Encountered

Nenhum — ambas as tasks executaram sem erros na primeira tentativa.

## Known Stubs

- `--destructive-foreground`: referenciado em `@theme inline` (linha 28: `var(--destructive-foreground)`) mas não definido em `:root` ou `.dark`. **Pré-existente** — não introduzido por este plano. O token nunca foi definido desde a Fase 1 (setup inicial do Tailwind v4). O shadcn/ui usa valor padrão de `hsl(0 0% 100%)` para `destructive-foreground` quando não especificado. Correção futura: adicionar `--destructive-foreground: oklch(0.985 0.002 106)` (near-white) em ambos os blocos.

## Threat Flags

Nenhuma — esta fase é puramente visual (CSS tokens). Sem novas superfícies de rede, autenticação ou acesso a dados.

## Deferred Items

| Item | Origem | Ação futura |
|------|--------|-------------|
| `--destructive-foreground` não definido | Pré-existente (Fase 1) | Adicionar token em `:root` e `.dark` |
| Leaflet protections extração | Plan 08-02 | Mover para `shared/styles/leaflet-protection.css` |
| `App.css` remoção | Plan 08-02 | Deletar arquivo de 184 linhas (código morto) |

## Next Phase Readiness

- Tema OKLCH completo — pronto para extração de Leaflet protections (Plan 08-02)
- `applyTheme()` usa `.dark` class — compatível com `next-themes` (Sonner)
- `@custom-variant dark` usa seletor `.dark` — todos os utilitários `dark:bg-*` continuam funcionando
- Nenhuma mudança necessária em componentes consumidores do tema

---

*Phase: 08-tema-consolidacao*
*Completed: 2026-06-12*
