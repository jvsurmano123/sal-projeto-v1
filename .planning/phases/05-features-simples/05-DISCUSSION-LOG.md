# Phase 5: Features Simples - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions captured in CONTEXT.md — this log preserves the analysis.

**Date:** 2026-06-09
**Phase:** 05-features-simples
**Mode:** discuss
**Areas discussed:** 4

---

## Area 1: Estrutura interna das features

### Question: Como organizar o código dentro de cada feature?
- **Options:** Decomposição completa (recommended) | Híbrido por complexidade | Mínimo (page + index)
- **Selected:** Decomposição completa
- **Rationale:** Cada feature com `components/`, `hooks/`, `services/` internos. Users com 582 linhas precisa decomposição, Approvals já é simples.

### Question: E os services (chamadas Supabase)?
- **Options:** Service por feature (recommended) | Reutilizar services existentes
- **Selected:** Service por feature
- **Rationale:** Isolamento total — cada feature tem authService, supplementsService, usersService.

### Question: Hooks compartilhados (useOfflineData, useTheme)?
- **Options:** shared/hooks/ (recommended) | Copiar para cada feature
- **Selected:** shared/hooks/
- **Rationale:** Hooks reutilizáveis em shared/hooks/, features importam de lá.

---

## Area 2: Confirmações e diálogos

### Question: Como lidar com `window.confirm()` em Supplements e Users?
- **Options:** AlertDialog shadcn (recommended) | Misto (AlertDialog + confirm)
- **Selected:** AlertDialog shadcn
- **Rationale:** Consistente com design system, acessível (keyboard nav, focus trap).

### Question: Users: como renderizar o seletor de roles na tabela?
- **Options:** Select shadcn | DropdownMenu inline (recommended) | `<select>` nativo + Tailwind
- **Selected:** DropdownMenu inline
- **Rationale:** Mais leve que Select, visual inline, mantém sensação de "edição rápida" na tabela.

---

## Area 3: Tabela de Users (582 linhas)

### Question: Users: como renderizar a tabela de membros?
- **Options:** Table shadcn + cards mobile (recommended) | DataTable shadcn completo | Cards em todas as resoluções
- **Selected:** DataTable shadcn completo
- **Rationale:** Com sorting/filtering integrado.

### Question: A busca de membros: filter integrado ou Input separado?
- **Options:** Filter integrado (recommended) | Busca externa separada
- **Selected:** Filter integrado
- **Rationale:** Busca por nome/cargo como column filter do DataTable.

### Question: DataTable em mobile: scroll horizontal ou cards?
- **Options:** Scroll horizontal (DataTable padrão) | Tabela desktop + cards mobile (recommended) | Agent decide
- **Selected:** Tabela desktop + cards mobile
- **Rationale:** Mantém UX mobile atual (data-label) com implementação shadcn.

---

## Area 4: CSS inline vs Tailwind

### Question: Como lidar com estilos dinâmicos (ex: cores por role)?
- **Options:** Tailwind puro (recommended) | Tailwind + inline para dinâmico | Tailwind + `<style>` block local
- **Selected:** Tailwind puro
- **Rationale:** Zero inline styles. Arbitrary values para valores dinâmicos.

### Question: Grafismo decorativo (`grafismo-m`) das páginas auth?
- **Options:** Manter como Tailwind class | Remover grafismo | Agent decide
- **Selected:** Manter como Tailwind class
- **Rationale:** Preserva identidade visual das páginas auth.

---

## Deferred Ideas

None — discussion stayed within phase scope.

---

*Phase: 05-features-simples*
*Context gathered: 2026-06-09*
