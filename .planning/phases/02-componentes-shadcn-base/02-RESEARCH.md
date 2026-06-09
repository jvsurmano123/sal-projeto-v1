# Phase 2: Componentes Shadcn Base — Pesquisa

**Data:** 2026-06-09
**Status:** Completa

## 1. Instalação de Componentes shadcn/ui

### Comando CLI
```bash
npx shadcn@latest add button card input badge skeleton dialog alert-dialog sheet drawer
```

**Comportamento do CLI:**
- Copia código-fonte dos componentes para `src/components/ui/`
- Instala dependências Radix UI automaticamente
- Drawer requer pacote `vaul` (instalado automaticamente)
- Não modifica `components.json` (já configurado na Fase 1)

**Dependências instaladas automaticamente:**
- `@radix-ui/react-dialog` (Dialog, AlertDialog)
- `@radix-ui/react-alert-dialog` (AlertDialog)
- `@radix-ui/react-slot` (Button composition)
- `vaul` (Drawer)

### Componentes e Exports

| Componente | Sub-components | Principais Props |
|------------|----------------|------------------|
| Button | - | `variant` (default/outline/ghost/link/destructive), `size` (default/sm/lg/icon) |
| Card | CardHeader, CardTitle, CardDescription, CardContent, CardFooter | `className` |
| Input | - | `type`, `className`, todos os props HTML input |
| Badge | - | `variant` (default/secondary/destructive/outline) |
| Skeleton | - | `className` |
| Dialog | DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose | `open`, `onOpenChange` |
| AlertDialog | AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction | `open`, `onOpenChange` |
| Sheet | SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter, SheetClose | `side` (top/right/bottom/left) |
| Drawer | DrawerTrigger, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerFooter, DrawerClose | `open`, `onOpenChange` |

## 2. Mapeamento de Cores Wibify → shadcn

### Fonte: DESIGN.md + index.css existente

O `index.css` já mapeia variáveis CSS do Wibify para classes Tailwind via `@theme inline`. Os componentes shadcn herdam automaticamente essas cores.

### Tema Claro (`:root`)

| Variável shadcn | Valor Wibify | Origem DESIGN.md |
|-----------------|--------------|-------------------|
| `--background` | `#ffffff` | Surface light |
| `--foreground` | `#1c1a16` | secondary |
| `--card` | `#ffffff` | Surface light |
| `--primary` | `#18181a` | button-primary bg |
| `--primary-foreground` | `#fafafa` | text |
| `--secondary` | `#e8e2d3` | tertiary/cream |
| `--muted` | `#f5f5f4` | Neutral light |
| `--muted-foreground` | `#9a9994` | text-muted |
| `--accent` | `#c9e265` | Signal/lime |
| `--destructive` | `#f9423d` | error |
| `--border` | `#e5e5e4` | Border light |
| `--ring` | `#c1e64d` | Focus ring |

### Tema Escuro (`.dark`)

| Variável shadcn | Valor Wibify | Origem DESIGN.md |
|-----------------|--------------|-------------------|
| `--background` | `#080706` | surface |
| `--foreground` | `#fafafa` | text |
| `--card` | `#13110e` | Card bg |
| `--primary` | `#c1e64d` | Greener lime (shadcn primary) |
| `--primary-foreground` | `#13110e` | Dark on primary |
| `--secondary` | `#1c1a16` | secondary |
| `--muted` | `#1c1a16` | Muted dark |
| `--muted-foreground` | `#9a9994` | text-muted |
| `--accent` | `#e8e2d3` | Warm cream |
| `--destructive` | `#f9423d` | error |
| `--border` | `rgba(255,255,255,0.16)` | ~16% white (glass) |
| `--input` | `rgba(255,255,255,0.08)` | ~8% white |
| `--ring` | `#c1e64d` | Focus ring |

### Brand Tokens (adicionais)

| Token | Valor | Uso |
|-------|-------|-----|
| `--signal` | `#c9e265` | Brand lime accent |
| `--signal-foreground` | `#13110e` | Text on signal |
| `--bg-elevated` | `#18181b` | Elevated surfaces |

## 3. Configuração Existente

### components.json (Fase 1)
```json
{
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/index.css",
    "baseColor": "neutral",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui"
  }
}
```

### src/lib/utils.ts (Fase 1)
```typescript
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

## 4. Pontos de Atenção

### Dark Mode
- `@custom-variant dark` configurado para `data-theme="dark"` (Fase 1)
- Componentes shadcn usam `dark:` prefixo → compatível
- Verificar que Dialog/Sheet/Drawer renderizam overlay correto em ambos os temas

### Vite + PWA
- Service Worker não deve interferir com componentes Radix (portals)
- `@source("../src")` limita escaneamento → componentes em `src/components/ui/` serão escaneados

### Rotas
- App.tsx usa React Router v7 com rotas aninhadas
- Rota `/dev/components` precisa ser adicionada dentro do `<Routes>` autenticado
- Usar `React.lazy()` para carregamento sob demanda (padrão do projeto)

### Compatibilidade
- Nenhuma funcionalidade existente pode quebrar
- Componentes shadcn são aditivos — não substituem componentes existentes nesta fase
- Validação: navegação, rotas, auth continuam funcionando

## 5. Decisões de Implementação

| Decisão | Escolha | Justificativa |
|---------|---------|---------------|
| Instalação | Tudo de uma vez (D-03) | Rapidez, CLI gerencia dependências |
| Página de teste | Rota `/dev/components` (D-04) | Isolada, não vai para produção |
| Organização | Direto `@/components/ui/*` (D-05) | Padrão shadcn, sem barrel |
| Overlays | Padrão shadcn (D-06) | shadcn cuida de portal/z-index |
| Tema | Customizar agora (D-01, D-02) | Componentes já visualmente corretos |

## 6. Armadilhas Conhecidas

1. **Peer dependencies**: `@dyad-sh/react-vite-component-tagger` requer vite <=6, projeto usa vite 8 — usar `--legacy-peer-deps`
2. **Drawer + vaul**: Drawer requer `vaul` — CLI instala automaticamente
3. **CSS antigo**: `index.css` já foi migrado para OKLCH na Fase 1 — não há conflito
4. **Service Worker**: Não deve cache de componentes shadcn — `@source("../src")` já limita escaneamento

---

*Pesquisa: 2026-06-09*
