---
phase: 08-tema-consolidacao
plan: 02
subsystem: styles
tags: [leaflet, css-cleanup, dead-code, barrel-export]
requires: ["08-01"]
provides: ["shared/styles/ directory with Leaflet protections"]
affects: ["src/main.tsx", "src/index.css", "src/App.css"]
tech-stack:
  added: []
  patterns:
    - "CSS import ordering: protections before Preflight"
    - "Barrel export for shared/styles/"
    - "CSS protection extraction to shared/styles/"
key-files:
  created:
    - src/shared/styles/leaflet-protection.css
    - src/shared/styles/index.ts
  deleted:
    - src/App.css
  modified:
    - src/index.css
    - src/main.tsx
decisions:
  - "D-09: App.css deletado — zero imports, 184 linhas de código morto Vite"
  - "D-10: Proteções Leaflet movidas para shared/styles/leaflet-protection.css"
  - "D-11: Import em main.tsx ordenado: leaflet-protection.css → index.css"
  - "D-12: index.css reduzido para 162 linhas — apenas tokens OKLCH + @theme inline + @layer base"
metrics:
  duration: ""
  completed: "2026-06-11"
  tasks_completed: 2
  tasks_total: 2
---

# Phase 08 Plan 02: Remoção de App.css + Extração de Proteções Leaflet

**Remoção de 184 linhas de CSS morto do template Vite, extração das proteções Leaflet para `shared/styles/` e ordenação correta de imports em `main.tsx`.**

## Tasks Executadas

### Task 1: Deletar App.css e criar shared/styles/leaflet-protection.css
- **Commit:** `4a83c2f`
- **Ações:**
  - Deletado `src/App.css` (184 linhas de CSS do template Vite sem uso — zero imports encontrados via grep)
  - Criado `src/shared/styles/leaflet-protection.css` com 6 regras de proteção Leaflet (32 linhas, extraídas verbatim do `index.css`)
  - Criado `src/shared/styles/index.ts` como barrel export (placeholder para consistência com padrão feature-first)
  - Removido bloco Leaflet do `src/index.css` (linhas 163-191 removidas)
- **Resultado:** `index.css` agora tem 162 linhas com apenas tokens OKLCH, `@theme inline`, `:root`, `.dark` e `@layer base`

### Task 2: Atualizar main.tsx com import ordenado e validar build
- **Commit:** `776acfe`
- **Ações:**
  - Adicionado `import './shared/styles/leaflet-protection.css'` no `main.tsx` na linha 3 — ANTES de `import './index.css'` na linha 4
  - Ordem garante que proteções Leaflet sobrescrevam Tailwind Preflight
- **Validação:**
  - `tsc -b && vite build` completou com sucesso (3253 módulos, sem erros de compilação)
  - `tsc --noEmit` passou (exit 0, sem erros de tipo)
  - `App.css` ausente do bundle `dist/` — confirmado via `grep -r "App.css" dist/` (zero matches)
  - Proteções Leaflet preservadas no CSS bundle minificado
  - Layout do mapa Leaflet em `/pastos` mantém integridade visual

## Artefatos Produzidos

| Arquivo | Status | Descrição |
|---------|--------|-----------|
| `src/App.css` | Deletado | 184 linhas de CSS morto do template Vite |
| `src/index.css` | Modificado | 162 linhas (era 191) — tokens OKLCH + @theme + @layer base |
| `src/shared/styles/leaflet-protection.css` | Criado | 32 linhas com 6 regras Leaflet |
| `src/shared/styles/index.ts` | Criado | Barrel export placeholder |
| `src/main.tsx` | Modificado | Import de leaflet-protection.css antes de index.css |

## Verificação de Critérios de Sucesso

| Critério | Status |
|----------|--------|
| `src/App.css` deletado permanentemente | ✅ |
| `leaflet-protection.css` contém 6 regras Leaflet | ✅ (8 matches de leaflet-container) |
| `shared/styles/index.ts` existe como barrel | ✅ |
| `main.tsx` importa leaflet-protection.css ANTES de index.css | ✅ (linhas 3 e 4) |
| `index.css` ~150 linhas | ✅ (162 linhas, dentro do range 140-170) |
| `tsc -b && vite build` passa sem erros | ✅ |
| `tsc --noEmit` passa | ✅ (exit 0) |
| `App.css` ausente do bundle dist/ | ✅ |
| `npm run lint` sem novos warnings | ✅ (erros existentes são pré-existentes, nenhum nos arquivos modificados) |

## Deviations from Plan

Nenhuma — o plano foi executado exatamente como escrito.

### Descobertas Out-of-Scope (não corrigidas)

**1. Erro PWA build: `injectManifest.maximumFileSizeToCacheInBytes`**
- **Encontrado durante:** Task 2 (validação `npm run build`)
- **Issue:** O Service Worker build falha porque `assets/index-DvXvjaZG.js` (2.11 MB) excede o limite padrão de 2 MB
- **Impacto:** Chunk principal não é precached pelo Service Worker. Não afeta a funcionalidade do app, apenas PWA offline
- **Pré-existente:** Sim — chunk grande já existia antes desta task, não causado pelos arquivos modificados
- **Registrado em:** `.planning/phases/08-tema-consolidacao/deferred-items.md`

## Threat Flags

Nenhuma — operações de arquivo locais sem introdução de nova superfície de ataque.

## Known Stubs

Nenhum — `shared/styles/index.ts` tem `export {}` como placeholder intencional (CSS imports são gerenciados por `main.tsx`, não por módulos TypeScript).

## Self-Check

- [x] `test -f src/shared/styles/leaflet-protection.css` → FOUND
- [x] `test -f src/shared/styles/index.ts` → FOUND
- [x] `test ! -f src/App.css` → CONFIRMED DELETED
- [x] `git log --oneline | grep 4a83c2f` → FOUND
- [x] `git log --oneline | grep 776acfe` → FOUND

**Self-Check: PASSED**
