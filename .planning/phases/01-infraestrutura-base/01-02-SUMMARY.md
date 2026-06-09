---
plan: 01-02
phase: 01-infraestrutura-base
status: complete
completed: 2026-06-09
---

# 01-02: Tema OKLCH (Light/Dark) com @custom-variant dark

## O que foi feito

Substituído completamente `src/index.css` (3146 linhas → ~120 linhas) pelo tema OKLCH padrão do shadcn/ui:

1. **Imports do Tailwind v4**: `@import "tailwindcss"`, `@import "tw-animate-css"`
2. **@custom-variant dark**: Configurado para `data-theme="dark"` (compatível com sistema existente)
3. **@theme inline**: Mapeamento de variáveis CSS → classes Tailwind
4. **:root**: Variáveis OKLCH para tema claro
5. **.dark**: Variáveis OKLCH para tema escuro
6. **@layer base**: Regras base para `border-border` e `bg-background text-foreground`

## Notas

- CSS antigo (3146 linhas) removido completamente — componentes existentes perderão estilos até serem migrados (esperado na migração incremental)
- `data-theme` attribute preservado — detecção de SO continua funcionando
- Regla global `* { transition }` removida (per pitfalls #6)
- Fontes Google removidas do CSS (serão tratadas em fase posterior)
- Adicionado `"ignoreDeprecations": "6.0"` no tsconfig.app.json para silenciar aviso de deprecção do `baseUrl` no TypeScript 6

## Key Files Modified

- `src/index.css` — substituído completamente por tema OKLCH
- `tsconfig.app.json` — adicionado `ignoreDeprecations: "6.0"`

## Self-Check: PASSED
