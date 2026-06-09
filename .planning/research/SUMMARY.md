# Research Summary — SAL Distribuição

**Projeto:** SAL Distribuição (PWA de Gestão Pecuária)
**Domínio:** PWA offline-first com React 19 + Supabase + Leaflet maps
**Pesquisado:** 2026-06-09
**Confiança:** ALTA

---

## Resumo Executivo

O SAL Distribuição é uma PWA de gestão pecuária com 16 páginas, ~30 componentes customizados e 3146 linhas de CSS customizado. A refatoração visa migrar de CSS manual para shadcn/ui + Tailwind CSS v4, mantendo toda a funcionalidade existente (offline-first, sync, Leaflet maps, rotas por permissões). A stack escolhida (shadcn/ui 4.9.0+ + Tailwind v4 + Vite plugin) é o padrão oficial documentado, com alta confiança em todas as fontes.

A abordagem recomendada é uma migração incremental em 5 fases, organizando o código por feature (Feature-Sliced Design adaptado para brownfield), com componentes shadcn como primitivos compartilhados em `shared/ui/`. Cada feature (transfers, pastures, herd, etc.) vira uma pasta autocontida com `ui/`, `model/`, `api/`, `hooks/` e `index.ts` como API pública. A regra de ouro: features NÃO importam de outras features diretamente.

Os riscos mais críticos são: (1) dark mode quebra silenciosamente com `@theme inline` — resolver na Fase 1 com `@custom-variant dark` customizado para `data-theme`, (2) Service Worker entra em loop infinito com detecção automática do Tailwind — limitar `@source` ao diretório `src/`, e (3) Leaflet maps quebram com o Preflight do Tailwind — proteger estilos CSS do Leaflet. Todos são preveníveis com configuração correta na Fase 1.

---

## Key Findings

### Stack Recomendada

A stack segue o padrão oficial shadcn/ui para Vite, com integração nativa via `@tailwindcss/vite` (não PostCSS). Configuração CSS-first sem `tailwind.config.js`.

**Tecnologias Core:**
- **shadcn/ui 4.9.0+**: Ecossistema rico, acessível, Tailwind-native — componentes são copiados para o projeto
- **Tailwind CSS v4.3.0**: CSS-first config, zero-config, melhor performance com Vite
- **@tailwindcss/vite 4.3.0**: Plugin Vite nativo — mais rápido que PostCSS
- **tw-animate-css**: Substitui `tailwindcss-animate` depreciado
- **clsx + tailwind-merge**: Utility `cn()` padrão do shadcn/ui
- **radix-ui ^1.4.3**: Primitivas acessíveis (já embutido no shadcn)
- **lucide-react ^1.8.0**: Ícones (já instalado no projeto)

**Infraestrutura mantida (sem alteração):**
- React 19.2.4, Vite 8.0.4, TypeScript 6.0.2, React Router 7.14.0
- Supabase JS 2.103.0, vite-plugin-pwa 1.2.0

**Configurações críticas:**
1. Plugin `tailwindcss()` DEVE vir ANTES de `react()` no `vite.config.ts`
2. Alias `@` deve ser configurado em `vite.config.ts` E `tsconfig.app.json`
3. `components.json` com `style: "new-york"`, `baseColor: "neutral"`, `rsc: false`
4. CSS variables do tema mapeadas em bloco `@theme` (não `@theme inline` para variáveis de tema)

**O que NÃO usar:**
- `tailwindcss-animate` (depreciado, usar `tw-animate-css`)
- `@tailwindcss/postcss` (mais lento que `@tailwindcss/vite`)
- `tailwind.config.js` (Tailwind v4 é CSS-first)
- `autoprefixer` (Lightning CSS do v4 cuida disso)
- `@radix-ui/*` packages separados (shadcn re-exporta via `radix-ui`)
- `Form` do shadcn (adiciona React Hook Form + Zod desnecessariamente)

**Fontes:** [shadcn/ui Vite Installation](https://ui.shadcn.com/docs/installation/vite), [Tailwind CSS v4 Vite Plugin](https://tailwindcss.com/docs/installation/using-vite), [shadcn/ui Tailwind v4 Migration](https://ui.shadcn.com/docs/tailwind-v4) — ALTA confiança

### Funcionalidades Esperadas

Refatoração visual sem alteração de funcionalidade. O mapeamento cobre ~30 componentes existentes.

**Obrigatórios (table stakes):**
- Substituir CSS customizado por componentes shadcn (Button, Input, Card, Dialog, etc.)
- Manter dark mode existente (detecção via `data-theme`, não `prefers-color-scheme`)
- Manter PWA offline-first (Service Worker, cache, sync)
- Manter Leaflet maps funcionais
- Manter navegação por permissões (Sidebar + BottomNav)

**Diferenciadores:**
- Sidebar shadcn com colapso (`collapsible="icon"`)
- AlertDialog acessível substituindo `window.confirm()` nativo
- Toast via Sonner (mais consistente que toast custom)
- Skeleton states padronizados
- Spinner nativo do shadcn

**Deferir para v2+:**
- Calendar/DatePicker (app usa inputs nativos)
- Charts (Dashboard só tem métricas numéricas)
- Command palette (PWA mobile não se beneficia)
- Pagination (offline-first carrega tudo)
- i18n (app é PT-BR only)
- React Hook Form + Zod (validação custom existente)
- Framer Motion (PWA deve ser leve)

**Componentes que precisam de customização:**
- Sidebar (417 linhas) — adaptar com Badge, Switch, SyncStatus
- BottomNav — não existe no shadcn, criar com primitivos (Button ghost + Badge)
- Toast/Notificações — adaptar hook `useToast` existente para API do Sonner
- Dialog/Modal — tamanhos variados, conteúdo complexo

**Fontes:** [Catálogo oficial shadcn/ui](https://github.com/shadcn-ui/ui/blob/main/apps/v4/lib/components.ts), [Documentação shadcn/ui](https://ui.shadcn.com/docs/components) — ALTA confiança

### Abordagem de Arquitetura

Estrutura **feature-first com camadas** (Feature-Sliced Design adaptado para brownfield). Cada feature é uma pasta autocontida. shadcn/ui components ficam em `shared/ui/` como primitivos compartilhados.

**Camadas principais:**
1. **`app/`** — Configuração global (providers, rotas, layout)
2. **`pages/`** — Composição de rotas (thin — só monta features)
3. **`features/`** — Capacidades de negócio (auth, dashboard, pastures, herd, transfers, field, supplements, users, approvals)
4. **`entities/`** — Modelos de domínio (farm, profile, pasture, lot, supplement, transfer, distribution)
5. **`shared/`** — Código reutilizável sem lógica de negócio (ui, hooks, utils, lib, types)

**Regras de dependência:**
```
app → features → entities → shared
app → shared
features → shared
features → lib
```

**Regra de ouro:** Features NÃO importam de outras features diretamente. Código compartilhado vai para `shared/` ou `entities/`.

**Mapeamento de arquivos existentes:**
- `components/transfers/*` (15 arquivos) → `features/transfers/ui/` (já organizado)
- `Sidebar.tsx` (417 linhas) → `app/layouts/Sidebar.tsx` (layout global)
- `BottomNav.tsx` (196 linhas) → `app/layouts/BottomNav.tsx` (layout global)
- `types/index.ts` (223 linhas) → dividir em `entities/*/types.ts`
- `index.css` (3146 linhas) → `styles/globals.css` (Tailwind)

**Padrões a seguir:**
- Feature Module: cada feature com `ui/`, `model/`, `api/`, `hooks/`, `index.ts`
- Shared UI Primitives: shadcn em `shared/ui/` com nomes genéricos
- Thin Pages: páginas em `pages/` são finas — só orquestram features
- Entity Types: tipos de domínio em `entities/` por conceito de negócio

**Fontes:** [Feature-Sliced Design](https://feature-sliced.design/), [shadcn/ui documentation](https://ui.shadcn.com/) — MÉDIA/ALTA confiança

### Armadilhas Críticas

1. **Dark mode quebra silenciosamente com `@theme inline`** — Usar `@theme` (sem inline) para variáveis que mudam com o tema. `@theme inline` faz resolução estática, "imprimindo" valores CSS diretamente. Verificar que `--color-*` e `--radius-*` estão em `@theme` normal. **Fase 1.**

2. **Seletor `data-theme` vs `.dark` — incompatibilidade total** — Configurar `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));` ANTES de qualquer `@theme`. Sem isso, componentes shadcn ignoram o toggle de tema. **Fase 1.**

3. **Service Worker entra em loop infinito** — Tailwind v4 escaneia automaticamente. Arquivos gerados em `public/` pelo `vite-plugin-pwa` causam recompilação em cascade. Solução: `@import "tailwindcss" source("../src");` no CSS. **Fase 1.**

4. **Leaflet maps quebram com Preflight** — Preflight reseta estilos padrão do navegador (`img { max-width: 100% }`, `* { border-color: currentColor }`). Proteger com overrides CSS específicos para `.leaflet-container`. Manter `import 'leaflet/dist/leaflet.css'`. **Fase 2.**

5. **CSS `* { transition }` conflita com utility classes** — Regra global aplica transição a TODOS os elementos, incluindo componentes shadcn. Mover para classe específica `.theme-transition`. **Fase 1.**

**Outras armadilhas moderadas:**
- Variáveis CSS do tema precisam mapeamento `@theme` (bg-primary não existe sem mapeamento)
- Border default muda de `gray-200` para `currentColor` no v4
- Shadow scale renomeado (`shadow-sm` → `shadow-xs`)
- Ring width muda de 3px para 1px (afeta acessibilidade)
- `dangerouslySetInnerHTML` em 6 componentes de transferência — migrar para classes Tailwind
- CSS inline em componentes não é substituído automaticamente

**Fontes:** [Tailwind CSS v4 upgrade guide](https://tailwindcss.com/docs/upgrade-guide), [shadcn/ui Tailwind v4](https://ui.shadcn.com/docs/tailwind-v4), [Service Worker infinite loop](https://github.com/tailwindlabs/tailwindcss/discussions/16776) — ALTA confiança

---

## Implicações para o Roadmap

### Fase 1: Infraestrutura Base (Setup)
**Racional:** Toda feature depende de `shared/` e `app/`. Sem isso, nada funciona. As armadilhas #1-#4 e #7 devem ser resolvidas aqui.
**Entrega:** shadcn/ui instalado, Tailwind v4 configurado, `shared/ui/` com componentes primitivos, providers movidos, aliases configurados.
**Endereça:** Instalar shadcn/ui + Tailwind v4, criar `shared/ui/`, criar `shared/utils/`, criar `shared/hooks/`, criar `app/providers/`.
**Evita:** Dark mode quebra (#1), SW loop (#3), PostCSS errado (#4), variáveis sem mapeamento (#7).
**Risco:** ALTO — erro aqui bloqueia tudo.

### Fase 2: Entidades de Domínio + UI Base
**Racional:** Entidades são usadas por todas as features. UI base (Card, Input, Button, etc.) permite validar o padrão visual antes de migrar features complexas.
**Entrega:** Tipos por domínio (`entities/`), componentes shadcn funcionais, Leaflet maps protegidos, CSS customizado parcialmente removido.
**Endereça:** Criar `entities/` com tipos, instalar componentes shadcn (button, input, card, badge, separator, skeleton, select, checkbox, switch, table, scroll-area), proteger Leaflet, remover regra `* { transition }`.
**Evita:** Leaflet quebra (#5), conflito de transições (#6), bordas com cor errada (#8), sombras desproporcionais (#9).
**Risco:** MÉDIO — visual quebra, funcionalidade ok.

### Fase 3: Features Simples (Auth, Supplements, Users, Dashboard)
**Racional:** Features isoladas, sem dependências entre si. Validam o padrão de feature module antes de migrar features complexas.
**Entrega:** 4 features migradas para estrutura `features/`, páginas thin em `pages/`, layouts movidos para `app/layouts/`.
**Endereça:** `features/auth/`, `features/supplements/`, `features/users/`, `features/dashboard/`, `app/layouts/` (Sidebar + BottomNav).
**Evita:** Import cycles (regra de features não importam de outras), shared vira dumping ground.
**Risco:** MÉDIO — trabalho manual intensivo, mas padrão validado.

### Fase 4: Features Complexas (Pastures, Herd, Field, Transfers, Approvals)
**Racional:** Features com mais dependências internas e lógica complexa. Precisam do padrão validado nas fases anteriores.
**Entrega:** 5 features complexas migradas, incluindo TransferWizard multi-etapa, FieldMode offline, PastureMap com Leaflet.
**Endereça:** `features/pastures/`, `features/herd/`, `features/field/`, `features/transfers/`, `features/approvals/`.
**Evita:** `dangerouslySetInnerHTML` em transferências (#11), CSS inline não substituído (#12).
**Risco:** ALTO — fluxo core afetado (transfers, field).

### Fase 5: Limpeza e Consolidação
**Racional:** Remover CSS customizado restante, atualizar imports, rodar testes, validar PWA completa.
**Entrega:** `index.css` (3146 linhas) totalmente substituído por Tailwind, diretórios antigos removidos, app funcionando offline.
**Endereça:** Remover `index.css` → `styles/globals.css`, remover diretórios `components/transfers/`, `components/pastures/`, etc., atualizar imports, testes.
**Evita:** CSS remanescente, imports quebrados, PWA não instalável.
**Risco:** BAIXO — otimizações e limpeza.

### Racional de Ordenação

- **Dependências:** `shared/` e `app/` são dependências de TODAS as features — devem vir primeiro.
- **Validação incremental:** Features simples validam o padrão antes de features complexas.
- **Agrupamento por arquitetura:** Features seguem a mesma estrutura (`ui/`, `model/`, `api/`, `hooks/`, `index.ts`).
- **Armadilhas:** Configurações críticas (dark mode, SW loop, PostCSS) são resolvidas na Fase 1 para evitar retrabalho.

### Flags de Pesquisa

**Fases que precisam de pesquisa adicional:**
- **Fase 4 (Transfers):** Mapeamento de `dangerouslySetInnerHTML` em 6 componentes — precisa de análise detalhada de cada componente
- **Fase 4 (Field):** FieldMode.tsx tem 982 linhas — precisa de decomposição antes de mover
- **Fase 5 (CSS):** index.css com 3146 linhas — mapeamento de todas as variáveis para tokens shadcn

**Fases com padrões documentados (pular pesquisa):**
- **Fase 1:** Configuração shadcn/ui + Tailwind v4 — documentação oficial completa
- **Fase 2:** Componentes shadcn primitivos — catálogo oficial verificado
- **Fase 3:** Feature module pattern — padrão bem documentado (FSD)

---

## Avaliação de Confiança

| Área | Confiança | Notas |
|------|-----------|-------|
| Stack | ALTA | Todas as fontes são documentação oficial (shadcn, Tailwind, Vite) |
| Funcionalidades | ALTA | Catálogo oficial verificado via GitHub source + análise do codebase |
| Arquitetura | ALTA | Padrões bem documentados (FSD), ecosystem maduro |
| Armadilhas | ALTA | Baseada em documentação oficial + issues abertas + problemas reportados |

**Confiança geral:** ALTA

### Lacunas a Endereçar

- **Mapeamento de tokens de tema:** Conversão de variáveis HSL atuais (`--primary-neon`, `--accent-brown`, etc.) para formato OKLCH do shadcn — precisa de validação visual após Fase 1
- **Componentes com `dangerouslySetInnerHTML`:** 6 componentes de transferência precisam de análise individual — mapear quais estilos inline são críticos
- **FieldMode decomposição:** 982 linhas em um componente — precisa de análise para extrair lógica de negócio antes de mover
- **Testes visuais:** Não há testes automatizados de UI — validação manual necessária após cada fase
- **Compatibilidade PWA:** Testar que Service Worker, cache e sync funcionam após cada fase de migração

---

## Fontes

### Primárias (ALTA confiança)
- [shadcn/ui Vite Installation](https://ui.shadcn.com/docs/installation/vite) — Setup oficial
- [Tailwind CSS v4 Vite Plugin](https://tailwindcss.com/docs/installation/using-vite) — Plugin Vite
- [shadcn/ui Tailwind v4 Migration](https://ui.shadcn.com/docs/tailwind-v4) — Migração v3→v4
- [shadcn/ui GitHub releases](https://github.com/shadcn-ui/ui/releases) — Novos componentes
- [Tailwind CSS v4 upgrade guide](https://tailwindcss.com/docs/upgrade-guide) — Armadilhas v3→v4
- [shadcn/ui documentation](https://ui.shadcn.com/) — Catálogo completo
- [Feature-Sliced Design](https://feature-sliced.design/) — Metodologia de arquitetura

### Secundárias (MÉDIA confiança)
- [Service Worker infinite loop](https://github.com/tailwindlabs/tailwindcss/discussions/16776) — Issue reportada
- [Leaflet CSS conflicts](https://bnolan.org/2022/02/14/css-breaking-leaflet-map-rendering/) — Conflitos conhecidos
- "Code in React: Folder Structure That Scales" (wolf-tech.io, 2026-04) — Blog post
- "Feature-Based Architecture in React" (DEV Community, 2026-04) — Blog post

---

*Pesquisa concluída: 2026-06-09*
*Pronto para roadmap: sim*
