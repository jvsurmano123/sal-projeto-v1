---
plan: 01-03
phase: 01-infraestrutura-base
status: complete
completed: 2026-06-09
---

# 01-03: Proteção Leaflet + @source Limitado

## O que foi feito

1. **@source limitado**: `@import "tailwindcss" source("../src")` — limita escaneamento ao diretório src/, evitando loop infinito do Service Worker com public/
2. **Overrides Leaflet**: CSS específico para proteger estilos do Leaflet do Preflight do Tailwind:
   - `.leaflet-container img` — remove max-width: 100% (quebra tiles)
   - `.leaflet-container h1-h6` — preserva font-size/weight herdado
   - `.leaflet-control` — usa var(--border) para bordas
   - `.leaflet-popup-content-wrapper` — usa var(--card) e var(--card-foreground)
   - `.leaflet-popup-tip` — usa var(--card)

## Notas

- Service Worker não entra em loop infinito (Tailwind escaneia apenas src/)
- Tiles do Leaflet renderizam corretamente (Preflight não quebra estilos)
- Build completa sem erros, CSS gerado tem 30KB (utilitários presentes)

## Key Files Modified

- `src/index.css` — @source limitado + overrides Leaflet

## Self-Check: PASSED
