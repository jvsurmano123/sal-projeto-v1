# Phase 8: Tema + Consolidação - Discussion Log

**Gathered:** 2026-06-11
**Mode:** discuss

## Áreas Discutidas

### 1. Conversão hex → OKLCH
**Decisão:** Converter TODAS as variáveis do tema (light e dark) de hex para oklch() no `index.css` — `:root` (light) e `.dark` (dark). Manter comentários com hex original para referência visual. Usar valores da paleta Wibify do DESIGN.md.

**Racional:** Alinhar com padrão shadcn 2025+ e facilitar manipulação perceptual de cores (ajustar L/C/H é mais previsível que hex).

### 2. Remoção de CSS residual
**Decisão:** Deletar `src/App.css` (não importado em lugar nenhum, resíduo Vite). Mover proteções do Leaflet para `src/shared/styles/leaflet-protection.css` com barrel exports. Importar antes do `index.css` no `main.tsx`.

**Racional:** `App.css` é código morto confirmado por grep. Proteções do Leaflet são escopo de "estilos compartilhados", não tema — fazem sentido em `shared/styles/`.

### 3. Estratégia de dark mode
**Decisão:** Unificar em `.dark` (padrão Tailwind v4 / shadcn). Migrar `applyTheme()` de `setAttribute('data-theme')` para `classList.toggle('dark')`. Atualizar `@custom-variant dark` para `(&:where(.dark, .dark *))`. `next-themes` (Sonner) já suporta ambas, sem mudança.

**Racional:** `.dark` é mais idiomático, habilita `dark:` prefix em Tailwind nativamente, menos código custom.

### 4. Validação de integrações
**Decisão:** Critério de aceite: `npm run build` (tsc + vite build) + `npm run lint` + `tsc --noEmit` devem passar sem warnings. Validação manual em dev para PWA, dark mode toggle, PDF/Excel e mapa Leaflet. NÃO criar suite E2E nova nem auditoria de bundle size nesta fase.

**Racional:** Fase 8 é consolidação técnica, não polish visual. Build + lint + typecheck dão confiança alta de que nada quebrou; smoke manual cobre o resto.

### 5. ThemeContext — migração para `.dark`
**Decisão:** Sim, migrar `lib/theme.ts` `applyTheme()` para `classList.toggle('dark')`. ThemeContext permanece idêntico na lógica de preference/detecção/persistência.

**Racional:** Mudança é isolada em uma função. Detecção de SO, listener de `prefers-color-scheme`, persistência em localStorage continuam funcionando.

### 6. Limpeza de diretórios
**Decisão:** SÓ remover `App.css` nesta fase. NÃO remover `src/components/PastureMap.tsx` (legado) — pode haver import residual não mapeado, conservador até fase posterior.

**Racional:** `App.css` confirmado como morto (não importado). `PastureMap.tsx` legado tem risco de regressão — conservador.

## Resumo das Decisões

- ✅ Conversão completa hex → OKLCH (light + dark)
- ✅ Unificação dark mode em `.dark` (remove `[data-theme]`)
- ✅ ThemeContext: aplicar via `classList.toggle('dark')`
- ✅ Deletar `App.css` (morto)
- ✅ Mover proteções Leaflet para `shared/styles/leaflet-protection.css`
- ✅ Validação: build + lint + typecheck + smoke manual
- ❌ Não remover `src/components/PastureMap.tsx` (legado)
- ❌ Não criar E2E suite nova
- ❌ Não fazer auditoria de bundle size

---

*Log generated: 2026-06-11*
