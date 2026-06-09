# Phase 2: Componentes Shadcn Base - Context

**Gathered:** 2026-06-09
**Status:** Ready for planning

<domain>
## Phase Boundary

Instalar e configurar componentes primitivos shadcn (Button, Input, Card, Badge, Skeleton, Dialog, AlertDialog, Sheet, Drawer) para uso em todas as features. Validação em ambos os temas (claro/escuro). Nenhuma refatoração de páginas ou features nesta fase.

</domain>

<decisions>
## Implementation Decisions

### Personalização do tema
- **D-01:** Customizar variáveis CSS do shadcn para o design system Wibify (DESIGN.md) agora na Fase 2 — cores primárias (#c9e265 primary), neutral (#18181b), surface (#080706), border radius
- **D-02:** Reutilizar as definições de cores do DESIGN.md (primary: #c9e265, secondary: #1c1a16, neutral: #18181b, surface: #080706) como valores das variáveis CSS do shadcn

### Ordem de instalação
- **D-03:** Instalar todos os componentes de uma vez com `npx shadcn@latest add button card input badge skeleton dialog alert-dialog sheet drawer`
- **D-04:** Criar rota `/dev/components` como página de teste que renderiza todos os componentes instalados nos dois temas (claro/escuro)

### Organização
- **D-05:** Importar componentes direto de `@/components/ui/*` (padrão shadcn) — sem barrel export
- **D-06:** Overlays (Dialog, Sheet, Drawer) ficam no padrão shadcn — sem provider customizado de z-index

### the agent's Discretion
- Configuração exata das variáveis CSS (HSL values para o shadcn)
- Estrutura da página de teste /dev/components
- Validação visual nos dois temas

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `DESIGN.md` — Design system Wibify: cores, tipografia, componentes, spacing, elevation

### Configuração shadcn
- `components.json` — Configuração shadcn (aliases, style: new-york, baseColor: neutral)

### Fase Anterior
- `.planning/phases/01-infraestrutura-base/01-CONTEXT.md` — Decisões da Fase 1 (tema OKLCH, alias @/, proteção Leaflet)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `components.json` — Já configurado com aliases corretos (@/components, @/lib/utils, @/components/ui)
- `src/lib/utils.ts` — Helper `cn()` já existe para combinar classes Tailwind
- `DESIGN.md` — Paleta de cores Wibify pronta para mapeamento

### Established Patterns
- Tema via `data-theme="dark"` no HTML (Fase 1)
- CSS custom properties em `src/index.css` (será migrado)
- VitePWA para service worker

### Integration Points
- `src/index.css` — Precisa receber as variáveis CSS do shadcn mapeadas para Wibify
- `src/components/ui/` — Diretório vazio, será preenchido com componentes shadcn

</code_context>

<specifics>
## Specific Ideas

- "Quero usar o DESIGN.md como fonte de verdade para tema do novo dashboard"
- "Devemos configurar o tailwind de maneira a usar classes e ficar facil mudar cores e etc e para que fique padrao para todo o sistema"

</specifics>

<deferred>
## Deferred Ideas

- Refatoração de páginas para usar componentes shadcn (Fase 5+)
- Remoção de CSS customizado (Fase 8)
- Componentes avançados: Table, Select, Tabs, Accordion (Fase 3)
- Feature-sliced architecture (Fase 4)

</deferred>

---

*Phase: 02-componentes-shadcn-base*
*Context gathered: 2026-06-09*
