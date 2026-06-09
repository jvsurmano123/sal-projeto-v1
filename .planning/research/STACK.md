# Technology Stack — shadcn/ui + Tailwind CSS v4

**Project:** SAL Distribuição
**Researched:** 2026-06-09
**Overall Confidence:** HIGH

## Resumo Executivo

Migração visual completa usando shadcn/ui + Tailwind CSS v4 em projeto React 19 + TypeScript 6 + Vite 8 existente. A stack segue o padrão oficial documentado pelo shadcn/ui para Vite, com integração nativa via `@tailwindcss/vite` (não PostCSS). Configuração CSS-first sem `tailwind.config.js`.

---

## Stack Recomendada

### Core: UI Components

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `shadcn/ui` | 4.9.0+ (CLI) | Component library | Ecossistema rico, acessível, Tailwind-native, sem bundle desnecessário — componentes são copiados para o projeto |
| `radix-ui` | ^1.4.3 | Primitivas acessíveis | shadcn/ui é construído sobre Radix — fornece composição, keyboard nav, ARIA automático |
| `class-variance-authority` | ^0.7.1 | Variantes de estilos | Padrão do shadcn/ui para definir variantes (size, variant) com type-safety |
| `clsx` | ^2.1.1 | Conditional classes | Utilitário leve para classes condicionais |
| `tailwind-merge` | ^3.0.1 | Merge de classes | Resolve conflitos de Tailwind (ex: `p-2 p-4` → `p-4`) |
| `lucide-react` | ^1.8.0+ | Ícones SVG | shadcn/ui usa lucide nativamente — já instalado no projeto |

### Core: Styling

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `tailwindcss` | ^4.3.0 | CSS framework | Versão mais recente, CSS-first config, zero-config, melhor performance |
| `@tailwindcss/vite` | ^4.3.0 | Vite plugin | Integração nativa Vite — mais rápido que PostCSS, suporte Vite 8 confirmado |
| `tw-animate-css` | latest | Animações CSS | Substitui `tailwindcss-animate` — CSS-first, sem plugin JS legado |

### Infrastructure (Mantidos)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `react` | ^19.2.4 | UI framework | Mantido — não alterar |
| `react-dom` | ^19.2.4 | DOM rendering | Mantido — não alterar |
| `vite` | ^8.0.4 | Build tool | Mantido — plugin @tailwindcss/vite suporta Vite 8 |
| `typescript` | ~6.0.2 | Type checking | Mantido — não alterar |
| `react-router-dom` | ^7.14.0 | Routing | Mantido — não alterar |
| `@supabase/supabase-js` | ^2.103.0 | Backend | Mantido — não alterar |
| `vite-plugin-pwa` | ^1.2.0 | PWA/Workbox | Mantido — não alterar |

### Dev Dependencies (Adicionar)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `tailwindcss` | ^4.3.0 | Peer dependency | Necessário para shadcn/ui CLI e build |
| `@tailwindcss/vite` | ^4.3.0 | Dev server | Plugin Vite para Tailwind v4 |
| `tw-animate-css` | latest | Dev dependency | Animações CSS-first para componentes shadcn |

---

## Configurações Necessárias

### 1. vite.config.ts — Adicionar plugin Tailwind + alias `@`

```typescript
import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import dyadComponentTagger from "@dyad-sh/react-vite-component-tagger"
import { VitePWA } from "vite-plugin-pwa"

export default defineConfig({
  plugins: [
    tailwindcss(),  // ← ADICIONAR (antes de react)
    react(),
    dyadComponentTagger(),
    VitePWA({ /* ...existente... */ })
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),  // ← ADICIONAR
    },
  },
})
```

**Importante:** Plugin `tailwindcss()` deve vir ANTES de `react()` para processamento correto do CSS.

### 2. tsconfig.app.json — Adicionar paths para alias `@`

Adicionar `baseUrl` e `paths` para suporte ao alias `@/`:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    },
    // ... resto existente
  }
}
```

### 3. components.json — Criar na raiz

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/index.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "iconLibrary": "lucide"
}
```

**Notas:**
- `style: "new-york"` — Estilo mais moderno do shadcn/ui (menos classes, mais limpo)
- `tailwind.config: ""` — Vazio porque Tailwind v4 usa CSS-first (sem tailwind.config.js)
- `baseColor: "neutral"` — Neutro para flexibilidade com temas existentes
- `rsc: false` — Não usamos React Server Components

### 4. src/lib/utils.ts — Criar utility `cn`

```typescript
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

### 5. src/index.css — Substituir completamente

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --radius-2xl: calc(var(--radius) * 1.8);
  --radius-3xl: calc(var(--radius) * 2.2);
  --radius-4xl: calc(var(--radius) * 2.6);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
}

:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --accent: oklch(0.97 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.922 0 0);
  --input: oklch(0.922 0 0);
  --ring: oklch(0.708 0 0);
  --chart-1: oklch(0.646 0.222 41.116);
  --chart-2: oklch(0.6 0.118 184.704);
  --chart-3: oklch(0.398 0.07 227.392);
  --chart-4: oklch(0.828 0.189 84.429);
  --chart-5: oklch(0.769 0.188 70.08);
  --sidebar: oklch(0.985 0 0);
  --sidebar-foreground: oklch(0.145 0 0);
  --sidebar-primary: oklch(0.205 0 0);
  --sidebar-primary-foreground: oklch(0.985 0 0);
  --sidebar-accent: oklch(0.97 0 0);
  --sidebar-accent-foreground: oklch(0.205 0 0);
  --sidebar-border: oklch(0.922 0 0);
  --sidebar-ring: oklch(0.708 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);
  --accent: oklch(0.269 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.556 0 0);
  --chart-1: oklch(0.488 0.243 264.376);
  --chart-2: oklch(0.696 0.17 162.48);
  --chart-3: oklch(0.769 0.188 70.08);
  --chart-4: oklch(0.627 0.265 303.9);
  --chart-5: oklch(0.645 0.246 16.439);
  --sidebar: oklch(0.205 0 0);
  --sidebar-foreground: oklch(0.985 0 0);
  --sidebar-primary: oklch(0.488 0.243 264.376);
  --sidebar-primary-foreground: oklch(0.985 0 0);
  --sidebar-accent: oklch(0.269 0 0);
  --sidebar-accent-foreground: oklch(0.985 0 0);
  --sidebar-border: oklch(1 0 0 / 10%);
  --sidebar-ring: oklch(0.556 0 0);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

---

## Comandos de Instalação

### Passo 1: Instalar dependências core

```bash
npm install tailwindcss @tailwindcss/vite
```

### Passo 2: Instalar dependências shadcn/ui

```bash
npm install class-variance-authority clsx tailwind-merge tw-animate-css
```

### Passo 3: Inicializar shadcn/ui

```bash
npx shadcn@latest init --template vite --base radix --css-variables
```

Ou manualmente criar `components.json` (configuração acima) e `src/lib/utils.ts`.

### Passo 4: Adicionar componentes

```bash
npx shadcn@latest add button input card dialog table select label separator badge
```

---

## Alternativas Consideradas

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| CSS Framework | Tailwind CSS v4 | Tailwind CSS v3 | v4 é CSS-first, sem tailwind.config.js, melhor performance Vite |
| Vite Plugin | @tailwindcss/vite | @tailwindcss/postcss | Plugin Vite é mais rápido que PostCSS, integração nativa |
| UI Components | shadcn/ui | Radix UI direto | shadcn/ui já inclui estilos prontos, Radix puro requer CSS manual |
| Animações | tw-animate-css | tailwindcss-animate | `tailwindcss-animate` depreciado pelo shadcn/ui (Mar 2025) |
| Ícones | lucide-react | heroicons | shadcn/ui usa lucide nativamente, já instalado |
| Class Utilities | clsx + tailwind-merge | cn standalone | Padrão oficial shadcn/ui, melhor merge de classes |

---

## O que NÃO usar

| Package | Razão |
|---------|-------|
| `tailwindcss` v3 | Deprecado para novos projetos, v4 é o padrão |
| `@tailwindcss/postcss` | Mais lento que `@tailwindcss/vite` em projetos Vite |
| `tailwindcss-animate` | Deprecado pelo shadcn/ui desde Mar 2025, usar `tw-animate-css` |
| `@radix-ui/*` packages | shadcn/ui re-exporta via `radix-ui`, não instalar separadamente |
| `tailwind.config.js` | Tailwind v4 é CSS-first, não precisa de config file |
| `autoprefixer` | Tailwind v4 inclui prefixação automática via Lightning CSS |

---

## Estrutura de Pastas Esperada

```
src/
├── components/
│   └── ui/           ← shadcn/ui components (Button, Input, Card, etc.)
├── lib/
│   └── utils.ts      ← cn() utility
├── hooks/            ← Custom hooks existentes
├── pages/            ← Pages existentes (manter)
├── services/         ← Services existentes (manter)
├── contexts/         ← Contexts existentes (manter)
├── utils/            ← Utils existentes (manter)
├── types/            ← Types existentes (manter)
└── index.css         ← Tailwind v4 + shadcn theme
```

---

## Pontos de Atenção

### Vite 8 + Tailwind v4
- Plugin `@tailwindcss/vite` suporta Vite 8 oficialmente (desde v4.1.0)
- Plugin deve vir ANTES de `@vitejs/plugin-react` no array de plugins
- Lightning CSS habilitado automaticamente em produção (minificação)

### TypeScript 6
- `verbatimModuleSyntax: true` requer imports de tipo com `type`
- shadcn/ui components usam `React.ComponentProps<"button">` — compatível

### Tema Claro/Escuro
- shadcn/ui usa `@custom-variant dark (&:is(.dark *));` — detecta classe `.dark` no elemento pai
- Projeto existente usa detecção de SO — pode manter lógica existente + classe `.dark`
- CSS variables OKLCH já incluem variantes light/dark

### PWA/Workbox
- CSS processado pelo `@tailwindcss/vite` é incluído no precaching automaticamente
- Manifest e service worker não são afetados pela migração

---

## Sources

- [shadcn/ui Vite Installation](https://ui.shadcn.com/docs/installation/vite) — HIGH confidence
- [Tailwind CSS v4 Vite Plugin](https://tailwindcss.com/docs/installation/using-vite) — HIGH confidence
- [shadcn/ui Tailwind v4 Migration](https://ui.shadcn.com/docs/tailwind-v4) — HIGH confidence
- [tw-animate-css replaces tailwindcss-animate](https://ui.shadcn.com/docs/tailwind-v4) — HIGH confidence
- [@tailwindcss/vite npm](https://www.npmjs.com/package/@tailwindcss/vite) — HIGH confidence (v4.3.0)
- [tailwindcss npm](https://www.npmjs.com/package/tailwindcss) — HIGH confidence (v4.3.0)
- [shadcn/ui GitHub releases](https://github.com/shadcn-ui/ui/releases) — HIGH confidence

---

*Research: 2026-06-09 | Confidence: HIGH (all findings verified with official docs)*
