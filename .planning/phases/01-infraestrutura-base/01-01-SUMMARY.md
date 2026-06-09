---
plan: 01-01
phase: 01-infraestrutura-base
status: complete
completed: 2026-06-09
---

# 01-01: shadcn/ui + Tailwind CSS v4 — Dependências e Configuração

## O que foi feito

1. **Dependências instaladas** (6 pacotes):
   - `tailwindcss` + `@tailwindcss/vite` — core do Tailwind v4
   - `class-variance-authority` + `clsx` + `tailwind-merge` + `tw-animate-css` — utilities shadcn/ui

2. **vite.config.ts configurado**:
   - Plugin `tailwindcss()` adicionado ANTES de `react()` (ordem crítica)
   - Alias `@/` mapeado para `./src`

3. **tsconfig.app.json atualizado**:
   - `baseUrl: "."` e `paths: { "@/*": ["./src/*"] }` adicionados

4. **components.json criado**:
   - Style: `new-york`, baseColor: `neutral`, cssVariables: true
   - Aliases: `@/components`, `@/lib/utils`, `@/components/ui`, `@/lib`, `@/hooks`

5. **src/lib/utils.ts criado**:
   - Helper `cn()` com `twMerge(clsx(inputs))`

## Notas

- Conflito de peer dependency com `@dyad-sh/react-vite-component-tagger` (requer vite <=6, projeto usa vite 8) — contornado com `--legacy-peer-deps`
- Erros LSP pré-existentes em `src/sw.ts` (ServiceWorkerGlobalScope) — não relacionados a esta mudança

## Key Files Created/Modified

- `package.json` — 6 novas dependências
- `vite.config.ts` — plugin tailwind + alias @/
- `tsconfig.app.json` — paths para @/
- `components.json` — config shadcn/ui
- `src/lib/utils.ts` — helper cn()

## Self-Check: PASSED
