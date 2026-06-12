# Phase 8: Tema + Consolidação - Context

**Gathered:** 2026-06-11
**Status:** Ready for planning

<domain>
## Phase Boundary

Migrar todo o tema do app de hex para variáveis OKLCH (padrão shadcn 2025+), unificar a estratégia de dark mode em `.dark` (Tailwind idiomático), remover o CSS residual (`App.css` legado do template Vite) e mover as proteções do Leaflet para um arquivo dedicado em `shared/`. Validar que as integrações críticas (PWA, Leaflet, offline-first/sync, PDF/Excel, auth Supabase) continuam íntegras após a consolidação via `npm run build` + `npm run lint` + `tsc --noEmit`.

</domain>

<decisions>
## Implementation Decisions

### Conversão hex → OKLCH
- **D-01:** Converter TODAS as variáveis CSS do tema (light e dark) de hex (`#c9e265`, `#18181a`, `#ffffff`, etc.) para `oklch(L C H)` no `index.css` — `:root` (light) e `.dark` (dark)
- **D-02:** Manter comentários com hex original ao lado de cada variável OKLCH para referência visual durante a migração (ex: `/* #c9e265 */`), facilita diff visual
- **D-03:** Usar valores OKLCH da paleta Wibify do DESIGN.md — lime-chartreuse `#c9e265` → `oklch(0.89 0.18 120)`, warm near-black `#080706` → `oklch(0.08 0.005 60)`, etc. Documentar mapeamento hex→oklch no início do arquivo
- **D-04:** Tokens especiais mantidos como hex arbitrário via classes Tailwind quando OKLCH for overkill — `bg-[#080706]`, `text-[#c9e265]` (padrão já estabelecido na Fase 7)

### Unificação de dark mode (`.dark` + `[data-theme]`)
- **D-05:** Estratégia única: classe `.dark` no `<html>` (padrão Tailwind v4 / shadcn). Remover `[data-theme="dark"]` selector e `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *))` — substituir por `@custom-variant dark (&:where(.dark, .dark *))`
- **D-06:** Migrar `src/lib/theme.ts` `applyTheme()`: trocar `setAttribute('data-theme', theme)` por `document.documentElement.classList.toggle('dark', theme === 'dark')`. `ThemeContext` continua idêntico (lógica de preference/detecção/persistência inalterada)
- **D-07:** `next-themes` (usado pelo `sonner.tsx`) já suporta ambas as estratégias — sem mudança necessária, mas validar que continua funcionando após a migração
- **D-08:** Manter bloco `.dark` no final do `index.css` (linhas 232-240 atuais com HSL hardcoded) e substituir os valores HSL pelos OKLCH equivalentes — remove a duplicação com `[data-theme="dark"]`

### Remoção de CSS residual
- **D-09:** Deletar `src/App.css` (184 linhas) — confirmado por `grep -r "App.css" src/` que não é importado em lugar nenhum (resíduo do template Vite inicial, sem uso)
- **D-10:** Mover proteções do Leaflet (`.leaflet-container img`, `.leaflet-container h1-h6`, `.leaflet-control`, `.leaflet-popup-content-wrapper`, `.leaflet-popup-tip`) de `index.css` para `src/shared/styles/leaflet-protection.css`. Criar pasta `src/shared/styles/` e adicionar barrel em `src/shared/styles/index.ts`
- **D-11:** Importar `leaflet-protection.css` no `main.tsx` antes do `index.css` (ordem importa: proteções vêm antes para sobrescrever Preflight)
- **D-12:** Resultado final: `index.css` contém APENAS `@import "tailwindcss"`, `@custom-variant dark`, `@theme inline`, `:root` e `.dark` com tokens OKLCH, e `@layer base` com resets. Zero regras utilitárias/componentes. ~150 linhas no total

### Validação de integrações
- **D-13:** Critério de aceite: `npm run build` (tsc + vite build) + `npm run lint` + `tsc --noEmit` (typecheck estrito) devem passar sem warnings
- **D-14:** Validação manual em dev para PWA, dark mode toggle, geração PDF/Excel e mapa Leaflet — não criar suite E2E nova nesta fase
- **D-15:** Não fazer auditoria de bundle size ou screenshots comparativos — escopo da Fase 8 é consolidação técnica, não polish visual

### Excluído do escopo
- **D-16:** `src/components/PastureMap.tsx` (legado fora de feature-first) **NÃO** será removido nesta fase. Já existe `src/features/pastures/components/PastureMap.tsx` (migrado na Fase 7) mas remoção do legado fica para fase posterior caso regressão
- **D-17:** Variáveis do Tailwind v4 `@theme inline` mantêm a mesma estrutura (mappings `--color-background: var(--background)` etc.) — apenas os valores das variáveis finais mudam de hex para OKLCH

### the agent's Discretion
- Valores exatos OKLCH para cada cor da paleta (usar conversor oklch.com para precisão perceptual)
- Ordem dos comentários de mapeamento hex→oklch no `index.css`
- Decisão de agrupar variáveis de light/dark lado a lado ou em seções separadas
- Estratégia exata para validar `next-themes` (testar toasts em dark mode)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `DESIGN.md` — Fonte de verdade para design do sistema: cores (lime-chartreuse `#c9e265`, warm near-black `#080706`), tipografia (Switzer/Instrument Serif), tokens, componentes

### Requirements
- `.planning/REQUIREMENTS.md` §THME-01 — Migrar tema claro/escuro para CSS variables OKLCH do shadcn
- `.planning/REQUIREMENTS.md` §THME-02 — Remover todas as 3146 linhas de CSS customizado (index.css) — *Nota: já reduzido para 241 linhas na Fase 1, alvo agora é ~150 linhas só com tokens*
- `.planning/REQUIREMENTS.md` §THME-03 — Remover App.css
- `.planning/REQUIREMENTS.md` §THME-04 — Validar dark mode funciona corretamente
- `.planning/REQUIREMENTS.md` §INTG-01 a INTG-05 — Manter Leaflet, PWA/SW, PDF/Excel, offline-first/sync e auth Supabase funcionando

### Tema atual (a ser migrado)
- `src/index.css` (241 linhas) — `@theme inline`, `:root` (hex light), `[data-theme="dark"]` (hex dark), `.dark` (HSL duplicado), `@layer base` resets, proteções Leaflet
- `src/App.css` (184 linhas) — `.counter`, `.hero`, `.base`, `.framework`, `.vite` — **NÃO IMPORTADO**, deletar
- `src/contexts/ThemeContext.tsx` (112 linhas) — Provider com useTheme, gerencia preference/state, listener de `prefers-color-scheme`
- `src/lib/theme.ts` (57 linhas) — `applyTheme()` usa `setAttribute('data-theme', theme)` — migrar para `.classList.toggle('dark')`
- `src/hooks/useTheme.ts` — re-export de `useTheme` de `ThemeContext` (compatibilidade)

### Componentes consumidores do tema
- `src/features/layout/components/SidebarThemeToggle.tsx` — toggle de tema na sidebar
- `src/components/BottomNav.tsx` — toggle de tema no mobile
- `src/components/ThemeToggle.tsx` — componente genérico de toggle
- `src/pages/DevComponents.tsx` — página de validação visual (usa `useTheme`)
- `src/components/ui/sonner.tsx` — usa `next-themes` para tema dos toasts

### Integrações críticas
- `src/sw.ts` — Service Worker Workbox (PWA offline-first)
- `src/features/pastures/components/PastureMap.tsx` — Leaflet (já migrado na Fase 7, import `leaflet/dist/leaflet.css`)
- `src/components/PastureMap.tsx` — Legado (NÃO remover nesta fase, ver D-16)
- `src/services/` — exportService (PDF/Excel), transferService, etc.
- `src/hooks/useOfflineData.ts` — hook offline-first com IndexedDB (idb-keyval)
- `src/lib/supabase.ts` — cliente Supabase (auth + RPC + Realtime)

### Convenções
- `.planning/codebase/CONVENTIONS.md` — Padrões de organização, barrel exports, naming
- `.planning/codebase/STRUCTURE.md` — Estrutura feature-first atual
- `.planning/codebase/INTEGRATIONS.md` — Pontos de integração (Supabase, Leaflet, PWA, etc.)

### Contexto anterior
- `.planning/phases/01-infraestrutura-base/01-CONTEXT.md` — Setup inicial Tailwind v4 + shadcn, `data-theme` original
- `.planning/phases/05-features-simples/05-CONTEXT.md` — Tailwind arbitrary values para cores da marca
- `.planning/phases/07-features-complexas/07-CONTEXT.md` — Tailwind puro, zero inline styles, thin wrappers

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`@custom-variant dark`** — já configurado no `index.css` (linha 4), só precisa ajustar o seletor de `[data-theme="dark"]` para `.dark`
- **Tokens `@theme inline`** — mapeamento `--color-background: var(--background)` etc. já existe (linhas 11-75 do `index.css`), estrutura permanece
- **ThemeContext + useTheme** — lógica de preference/detecção/persistência já implementada e testada em produção
- **next-themes** — usado pelo Sonner, suporta ambas as estratégias de classe (`dark` e `data-theme`)
- **`src/shared/`** — estrutura já existe com `ui/`, `lib/`, `types/` (criada na Fase 4), só falta adicionar `styles/`

### Established Patterns
- **Feature-first structure** — `features/{name}/components/`, `hooks/`, `services/`, `index.ts`
- **Barrel exports** — `index.ts` em cada pasta para importações limpas via `@/`
- **Thin wrappers em `src/pages/`** — páginas apenas re-exportam de `features/`
- **Tailwind arbitrary values** — para cores da marca (`bg-[#080706]`, `text-[#c9e265]`)
- **DataTable @tanstack/react-table** (desktop) + cards (mobile)
- **AlertDialog/Dialog shadcn** para confirmações/modais

### Integration Points
- **`src/main.tsx`** — ponto de entrada, importa `./index.css` (e futuramente `./shared/styles/leaflet-protection.css`)
- **`src/App.tsx`** — rotas, providers (ThemeProvider envolve toda a árvore)
- **`src/components/ui/sonner.tsx`** — usa `next-themes` (compatível com `.dark`)
- **`src/features/layout/components/SidebarThemeToggle.tsx`** — consome `useTheme()` para alternar tema
- **Leaflet** — `react-leaflet` 5.0 + tiles protegidos por classes em `shared/styles/leaflet-protection.css` (futuro)

</code_context>

<specifics>
## Specific Ideas

- Comentário `/* #hex */` ao lado de cada variável OKLCH para referência visual durante code review
- Mapeamento hex→oklch documentado no topo do `index.css` (seção "Conversion guide")
- Ordem dos imports em `main.tsx`: `leaflet-protection.css` ANTES de `index.css` (proteções sobrescrevem Preflight)
- Pasta `src/shared/styles/` para CSS utilitário compartilhado (futuro: pode hospedar também resets, print styles, etc.)
- ThemeContext permanece **intacto** na lógica — apenas a aplicação visual do tema muda (data-theme → .dark)

</specifics>

<deferred>
## Deferred Ideas

- Remoção de `src/components/PastureMap.tsx` (legado fora de feature-first) — não urgente, sem regressão conhecida, mas candidato a limpeza em fase posterior
- Migração de outros arquivos `.css` (se houver em `features/*/styles/` no futuro) — fora do escopo da Fase 8
- Conversão das cores de `chart-1` a `chart-5` para OKLCH perceptual (atualmente hex `#c9e265`, `#00c0a5`, `#b38053`, `#76ab3d`, `#283b2f`) — pode ser feito em fase de polish
- Auditoria de bundle size após remoção de CSS — útil mas não crítico
- Screenshot tests comparativos light/dark — fora do escopo de consolidação

</deferred>

---

*Phase: 08-tema-consolidacao*
*Context gathered: 2026-06-11*
