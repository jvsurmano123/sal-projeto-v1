# Phase 1: Infraestrutura Base - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-09
**Phase:** 01-infraestrutura-base
**Areas discussed:** Ordem de instalação, Alias @/ e paths, Tema e Design System, Dark Mode, Leaflet

---

## Ordem de instalação

| Option | Description | Selected |
|--------|-------------|----------|
| Ordem padrão (Recomendado) | 1) shadcn init, 2) Tailwind v4, 3) @tailwindcss/vite, 4) Configurar vite.config.ts | ✓ |
| Tudo de uma vez | Instalar tudo de uma vez e resolver conflitos depois | |
| Outra ordem | Outra ordem específica | |

**User's choice:** Ordem padrão (Recomendado)
**Notes:** Seguir ordem padrão para evitar conflitos

---

## Alias @/ e paths

| Option | Description | Selected |
|--------|-------------|----------|
| Sim, alias @/ (Recomendado) | Configurar alias `@/` no vite.config.ts e tsconfig.json para importações limpas | ✓ |
| Não, manter imports relativos | Manter imports relativos (../components/Button) como estão atualmente | |

**User's choice:** Sim, alias @/ (Recomendado)
**Notes:** Configurar alias para importações limpas

---

## Tema e Design System

| Option | Description | Selected |
|--------|-------------|----------|
| Usar DESIGN.md como referência | Usar DESIGN.md como referência para cores, tipografia e componentes do SAL Distribuição | ✓ |
| Manter tema atual do SAL | Manter as cores e tipografia atuais do SAL Distribuição, migrando apenas para shadcn | |

**User's choice:** Usar DESIGN.md como referência
**Notes:** Quero usar o @design.md como fonte de verdade para tema do novo dashboard. Devemos configurar o tailwind de maneira a usar classes e ficar facil mudar cores e etc e para que fique padrao para todo o sistema.

---

## Dark Mode

| Option | Description | Selected |
|--------|-------------|----------|
| Manter data-theme existente | Manter detecção de SO existente com `data-theme` no HTML | ✓ |
| Usar prefers-color-scheme | Usar media query do CSS | |
| Outra abordagem | Outra abordagem | |

**User's choice:** Manter data-theme existente
**Notes:** Manter compatibilidade com detecção de SO existente

---

## Leaflet

| Option | Description | Selected |
|--------|-------------|----------|
| Proteger do Preflight (Recomendado) | Adicionar classes de proteção no CSS ou configuração do Tailwind para evitar conflitos | ✓ |
| Resolver depois | Não fazer nada agora, resolver quando quebrar | |
| Outra abordagem | Outra abordagem | |

**User's choice:** Proteger do Preflight (Recomendado)
**Notes:** Proteger tiles do Leaflet do Preflight do Tailwind

---

## the agent's Discretion

- Configuração exata do components.json
- Criação do src/lib/utils.ts (cn helper)
- Configuração de CSS variables para tema OKLCH

## Deferred Ideas

- Migração de componentes específicos (Fase 2+)
- Remoção de CSS customizado (Fase 8)
- Feature-sliced architecture (Fase 4)

---

*Discussion completed: 2026-06-09*
