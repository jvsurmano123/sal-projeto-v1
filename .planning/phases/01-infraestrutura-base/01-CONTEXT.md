# Phase 1: Infraestrutura Base - Context

**Gathered:** 2026-06-09
**Status:** Ready for planning

<domain>
## Phase Boundary

Configurar shadcn/ui + Tailwind CSS v4 funcionando sem quebrar dark mode, service worker ou mapas Leaflet. Inclui instalação de dependências, configuração de alias, tema OKLCH e proteção de integrações existentes.

</domain>

<decisions>
## Implementation Decisions

### Ordem de instalação
- **D-01:** Seguir ordem padrão: 1) shadcn init, 2) Tailwind v4, 3) @tailwindcss/vite, 4) Configurar vite.config.ts

### Alias @/ e paths
- **D-02:** Configurar alias `@/` no vite.config.ts e tsconfig.json para importações limpas (ex: @/components/Button)

### Tema e Design System
- **D-03:** Usar DESIGN.md como fonte de verdade para tema do novo dashboard
- **D-04:** Configurar Tailwind para usar classes do DESIGN.md e facilitar mudança de cores e padronização do sistema
- **D-05:** Migrar de Montserrat/Inter para Switzer/Instrument Serif conforme DESIGN.md
- **D-06:** Migrar paleta de cores de greens (#283b2f, #76ab3d) para lime-chartreuse (#c9e265) conforme DESIGN.md

### Dark Mode
- **D-07:** Manter detecção de SO existente com `data-theme` no HTML

### Leaflet
- **D-08:** Proteger tiles do Leaflet do Preflight do Tailwind com classes de proteção

### the agent's Discretion
- Configuração exata do components.json
- Criação do src/lib/utils.ts (cn helper)
- Configuração de CSS variables para tema OKLCH

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `DESIGN.md` — Design system Wibify: cores, tipografia, componentes, spacing, elevation

### Configuração
- `vite.config.ts` — Configuração atual do Vite (plugins: React, PWA, Dyad)
- `tsconfig.json` — Configuração TypeScript atual
- `package.json` — Dependências atuais do projeto

### Integrações Críticas
- `src/sw.ts` — Service worker customizado (Workbox)
- `src/index.css` — CSS atual com dark mode e variáveis

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/sw.ts` — Service worker customizado que precisa ser preservado
- `src/index.css` — CSS com variáveis de tema que serão migradas

### Established Patterns
- Dark mode via `data-theme="dark"` no HTML
- CSS custom properties para cores e espaçamento
- VitePWA para service worker

### Integration Points
- `vite.config.ts` — Precisa de configuração para @tailwindcss/vite
- `src/lib/utils.ts` — Precisa ser criado com helper cn()

</code_context>

<specifics>
## Specific Ideas

- "Quero usar o @design.md como fonte de verdade para tema do novo dashboard"
- "Devemos configurar o tailwind de maneira a usar classes e ficar facil mudar cores e etc e para que fique padrao para todo o sistema"

</specifics>

<deferred>
## Deferred Ideas

- Migração de componentes específicos (Fase 2+)
- Remoção de CSS customizado (Fase 8)
- Feature-sliced architecture (Fase 4)

</deferred>

---

*Phase: 01-infraestrutura-base*
*Context gathered: 2026-06-09*
