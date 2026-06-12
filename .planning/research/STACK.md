# Stack Research — Design & Layout Fix

**Domínio:** Correção de design/layout em app React + shadcn/ui + Tailwind v4 (PWA offline-first)
**Projeto:** SAL Distribuição (Máxima Agronegócios)
**Pesquisado:** 2026-06-12
**Confiança:** HIGH
**Milestone:** v1.1 Design & Layout Fix (subsequente ao v1.0 shadcn/ui migration)

---

## Resumo Executivo

O stack base (React 19 + TypeScript + Vite 8 + shadcn/ui + Tailwind v4) está **correto e não precisa mudar**. Os problemas de design/layout são causados por **6 gaps stack-level** identificados via análise do código-fonte: fontes erradas carregadas, `@font-face` ausente, `font-feature-settings` não propagado no `@theme`, dark mode não forçado, radius dos componentes shadcn divergente do DESIGN.md, e conflito residual com `next-themes`. Nenhum requer nova biblioteca — são correções de **configuração, assets e overrides**.

**Stack base validada (NÃO re-pesquisar):**
- React 19.2 + TypeScript 6 + Vite 8 + Supabase + Workbox (PWA)
- shadcn/ui (new-york style) + Tailwind CSS v4.3 + tw-animate-css
- Estrutura feature-first (features/, entities/, shared/)
- PWA offline-first com service worker

---

## Diagnóstico: 6 Problemas Stack-Level

### Problema 1: Fontes Erradas Carregadas (CRÍTICO)

| Aspecto | Estado Atual | DESIGN.md Requer |
|---------|-------------|------------------|
| `index.html` | Google Fonts: **Outfit** (700,800,900) + **Inter** (400,500,600,700) | Nenhuma fonte externa — self-hosted |
| CSS `--font-display` | `"Switzer"` (declarado mas **nunca carregado**) | Switzer (400,500,600,700,800) |
| CSS `--font-serif` | `"Instrument Serif"` (declarado mas **nunca carregado**) | Instrument Serif (400 + italic) |
| CSS `--font-mono` | `"JetBrains Mono"` (declarado mas **nunca carregado**) | JetBrains Mono (400) |
| Arquivos .woff2 | **Nenhum** no projeto | Self-hosted em `public/fonts/` |

**Impacto:** Browser faz fallback para `system-ui` — tipografia completamente errada. Todo o Wibify depende de Switzer com OpenType features `ss01`/`ss02`. Sem Switzer, o design system perde sua identidade tipográfica.

### Problema 2: font-feature-settings Ausente no @theme (MODERADO)

O DESIGN.md §3 exige `font-feature-settings: "ss01", "ss02"` em **todo** texto. Atualmente está apenas no `body` via `@layer base`. Tailwind v4 suporta anexar font-feature-settings diretamente ao font-family no `@theme`, garantindo que qualquer utility class `font-display` ou `font-body` herde as features automaticamente.

### Problema 3: Background e Meta Tags do index.html Errados (MODERADO)

| Aspecto | Estado Atual | Correto (DESIGN.md) |
|---------|-------------|---------------------|
| `body { background-color }` | `#fcfbf9` (warm white claro) | `#080706` (warm near-black) |
| `<meta theme-color>` light | `#283b2f` (verde antigo) | `#080706` |
| `<meta theme-color>` dark | `#0A140E` (verde antigo) | `#080706` |

**Impacto:** Flash de fundo claro no carregamento + cor da status bar do PWA incompatível com Wibify.

### Problema 4: Dark Mode Não Forçado (MODERADO)

O DESIGN.md §2 declara: *"The entire site is a dark-mode surface. There is no light theme variant."* Porém:
- `ThemeContext.tsx` implementa toggle light/dark completo
- `:root` CSS define variáveis de tema claro que não deveriam ser usadas
- `BottomNav.tsx` e `SidebarThemeToggle.tsx` expõem botão de toggle

**Impacto:** Se o sistema do usuário é light, o app carrega em light mode — quebrando toda a estética glass-dark do Wibify.

### Problema 5: Raio dos Componentes shadcn Divergente (MODERADO)

| Componente | shadcn Default | DESIGN.md | Override |
|-----------|---------------|-----------|----------|
| Card | `rounded-xl` (16px) | `24px` | `rounded-[24px]` ou ajustar `--radius-2xl` |
| Button (default/primary) | `rounded-md` (12px) | `9999px` (pill) | `rounded-full` |
| Button (ghost) | `rounded-md` (12px) | `0px` (flat) | `rounded-none` |
| Input | `rounded-md` (12px) | `0px` (flat) | `rounded-none` |
| Badge | `rounded-full` | `9999px` (pill) | ✓ Já correto |

### Problema 6: Conflito next-themes vs ThemeContext Custom (MENOR)

`next-themes` está em `dependencies` mas **nunca é configurado** (nenhum `<ThemeProvider>` do next-themes). O `sonner.tsx` do shadcn importa `useTheme` de `next-themes` que retorna `undefined` → fallback para `"system"`. O `<Toaster>` no App.tsx contorna com `theme="dark"` hardcoded.

---

## Stack Recomendado: Correções

### Fontes Self-Hosted (Obrigatório para PWA)

| Fonte | Pesos | Formato | Origem | Por Quê Self-Hosted |
|-------|-------|---------|--------|---------------------|
| **Switzer** | 400, 500, 600, 700, 800 | woff2 | [Fontshare](https://www.fontshare.com/fonts/switzer) (grátis, OFL) | PWA offline-first precisa de fonts no cache do service worker |
| **Instrument Serif** | 400, 400i | woff2 | [Google Fonts](https://fonts.google.com/specimen/Instrument+Serif) (OFL) | Apenas para ênfase italic dentro de headings Switzer |
| **JetBrains Mono** | 400 | woff2 | [Google Fonts](https://fonts.google.com/specimen/JetBrains+Mono) (OFL) | Code snippets e labels técnicos |

**Por que NÃO Google Fonts CDN:**
- PWA offline-first precisa de fonts disponíveis sem rede
- Switzer **não existe** no Google Fonts — é exclusivo do Fontshare (Indian Type Foundry)
- Self-hosted elimina dependência externa e simplifica caching do Workbox

**Por que NÃO @fontsource:**
- `@fontsource/switzer` → **NÃO EXISTE** no npm (verificado 2026-06-12)
- `@fontsource/instrument-serif` → existe (v5.2.8), mas self-hosted é mais simples para 3 fontes
- `@fontsource/jetbrains-mono` → existe (v5.2.8), mas self-hosted mantém consistência

### Instalação de Fontes

```bash
# Nenhum pacote npm necessário para fontes.
# Download manual dos woff2:

# 1. Switzer — baixar de fontshare.com/fonts/switzer
#    Pesos: 400, 500, 600, 700, 800 (5 arquivos woff2)

# 2. Instrument Serif — baixar de fonts.google.com
#    Pesos: 400 regular + 400 italic (2 arquivos woff2)

# 3. JetBrains Mono — baixar de fonts.google.com
#    Pesos: 400 regular (1 arquivo woff2)

# Colocar todos em: public/fonts/
```

---

## Mudanças Stack-Level Necessárias

### 1. @font-face Declarations (index.css)

Adicionar **ANTES** do `@import "tailwindcss"`:

```css
/* Switzer — Primary Sans (DESIGN.md §3) */
@font-face {
  font-family: "Switzer";
  src: url("/fonts/Switzer-Regular.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Switzer";
  src: url("/fonts/Switzer-Medium.woff2") format("woff2");
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Switzer";
  src: url("/fonts/Switzer-Semibold.woff2") format("woff2");
  font-weight: 600;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Switzer";
  src: url("/fonts/Switzer-Bold.woff2") format("woff2");
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Switzer";
  src: url("/fonts/Switzer-Extrabold.woff2") format("woff2");
  font-weight: 800;
  font-style: normal;
  font-display: swap;
}

/* Instrument Serif — Serif Accent (DESIGN.md §3) */
@font-face {
  font-family: "Instrument Serif";
  src: url("/fonts/InstrumentSerif-Regular.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Instrument Serif";
  src: url("/fonts/InstrumentSerif-Italic.woff2") format("woff2");
  font-weight: 400;
  font-style: italic;
  font-display: swap;
}

/* JetBrains Mono — Monospace (DESIGN.md §3) */
@font-face {
  font-family: "JetBrains Mono";
  src: url("/fonts/JetBrainsMono-Regular.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
```

### 2. @theme inline — Font Feature Settings (index.css)

Tailwind v4 permite anexar `font-feature-settings` ao font-family (verificado via Context7 `/tailwindlabs/tailwindcss.com`):

```css
@theme inline {
  /* Font families COM font-feature-settings (DESIGN.md §3) */
  --font-display: "Switzer", system-ui, sans-serif;
  --font-display--font-feature-settings: "ss01", "ss02";
  --font-body: "Switzer", system-ui, sans-serif;
  --font-body--font-feature-settings: "ss01", "ss02";
  --font-serif: "Instrument Serif", Georgia, serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
}
```

### 3. Variáveis CSS Faltando (index.css)

Adicionar ao bloco `.dark`:

```css
.dark {
  /* ... existing variables ... */

  /* Text hierarchy completa (DESIGN.md §2) */
  --text-soft: oklch(0.82 0.004 93);     /* #c8c7c2 — secondary text, badges */
  --text-faint: oklch(0.52 0.005 93);    /* #7a7a76 — subtlest labels */
  --accent-deep: oklch(0.13 0.003 264);  /* #18181a — deep dark surface, shiny CTA bg */

  /* Glass shadows (DESIGN.md §6) */
  --shadow-card: inset 0 1px rgba(255,255,255,0.04), 0 24px 48px -32px rgba(0,0,0,0.8);
  --shadow-card-hover: inset 0 1px rgba(255,255,255,0.06), 0 40px 80px -24px rgba(0,0,0,0.7), 0 0 0 1px rgba(201,226,101,0.14);
  --shadow-nav: inset 0 1px rgba(255,255,255,0.08), inset 0 -1px rgba(0,0,0,0.4), 0 32px 48px -24px rgba(0,0,0,0.6);
}
```

E mapear no `@theme inline`:

```css
@theme inline {
  /* ... existing ... */
  --color-text-soft: var(--text-soft);
  --color-text-faint: var(--text-faint);
  --color-accent-deep: var(--accent-deep);
}
```

### 4. Correções no index.html

```html
<!-- REMOVER: Google Fonts (Outfit + Inter) -->
<!-- Deletar estas 3 linhas: -->
<!-- <link rel="preconnect" href="https://fonts.googleapis.com"> -->
<!-- <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin> -->
<!-- <link href="https://fonts.googleapis.com/css2?family=Inter...&family=Outfit..." rel="stylesheet"> -->

<!-- CORRIGIR: theme-color meta tags para Wibify -->
<meta name="theme-color" content="#080706">

<!-- CORRIGIR: background inline do body -->
<style>
  body { margin: 0; background-color: #080706; }
</style>
```

### 5. Forçar Dark Mode (ThemeContext.tsx)

Simplificar para dark-only conforme DESIGN.md:

```tsx
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const value: ThemeContextValue = {
    theme: 'dark',
    setTheme: () => {}, // no-op — dark only
    toggleTheme: () => {}, // no-op — dark only
    preference: { theme: 'dark', source: 'default', timestamp: Date.now() },
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}
```

### 6. Overrides de Radius nos Componentes shadcn

**Card** (`src/components/ui/card.tsx`):
```diff
- "flex flex-col gap-6 rounded-xl border bg-card py-6 text-card-foreground shadow-sm"
+ "flex flex-col gap-6 rounded-[24px] border bg-card py-6 text-card-foreground shadow-[inset_0_1px_rgba(255,255,255,0.04),0_24px_48px_-32px_rgba(0,0,0,0.8)]"
```

**Button** (`src/components/ui/button.tsx`):
```diff
  // base class:
- "inline-flex ... rounded-md ..."
+ "inline-flex ... rounded-full ..."
  // variant ghost:
- "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50"
+ "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50 rounded-none"
```

**Input** (`src/components/ui/input.tsx`):
```diff
- "... rounded-md border ..."
+ "... rounded-none border ..."
```

---

## Remoções e Updates de Pacotes

### Remover

| Pacote | Motivo | Ação |
|--------|--------|------|
| `next-themes` (^0.4.6) | Importado apenas em `sonner.tsx` (shadcn), mas nunca configurado. Conflita com ThemeContext custom. App.tsx já hardcode `theme="dark"` no Toaster. | `npm uninstall next-themes` + editar `sonner.tsx` |

### Atualizar

| Pacote | Atual | Última | Ação |
|--------|-------|--------|------|
| `lucide-react` | ^1.8.0 | 1.18.0 | `npm update lucide-react` (minor/patch safe) |

### Não Alterar

| Pacote | Versão | Status |
|--------|--------|--------|
| `tailwindcss` | ^4.3.0 | ✓ Atualizado (4.3.0 é latest) |
| `@tailwindcss/vite` | ^4.3.0 | ✓ Atualizado |
| `radix-ui` | ^1.5.0 | ✓ Atualizado |
| `class-variance-authority` | ^0.7.1 | ✓ Atualizado |
| `tw-animate-css` | ^1.4.0 | ✓ Atualizado |
| `sonner` | ^2.0.7 | ✓ Atualizado |

---

## O Que NÃO Adicionar

| Evitar | Por Quê | Em Vez Disso |
|--------|---------|--------------|
| `@fontsource/switzer` | **Não existe** no npm (verificado) | Self-host woff2 do Fontshare |
| CSS-in-JS (styled-components, emotion) | Tailwind v4 + CSS variables já resolve tudo | Utilities Tailwind + @theme inline |
| `tailwindcss-animate` (plugin) | `tw-animate-css` já instalado e funcional | Manter `tw-animate-css` |
| Nova biblioteca de ícones | `lucide-react` cobre todas as necessidades | Manter lucide-react |
| `next-themes` | Conflita com ThemeContext custom, não está configurado | **Remover** de dependencies |
| CSS Modules / Scoped CSS | Tailwind utilities são o padrão do projeto | Manter Tailwind-only |
| `@tailwindcss/forms` | shadcn/ui já estiliza todos os form elements | Overrides nos componentes shadcn |
| `@tailwindcss/typography` | DESIGN.md tem tipografia própria, não prose genérica | Classes Tailwind customizadas |
| `postcss` / `autoprefixer` | Tailwind v4 usa Lightning CSS nativamente | Não necessário |

---

## Checklist de Implementação (Ordem de Execução)

| # | Mudança | Arquivo(s) | Esforço |
|---|---------|-----------|---------|
| 1 | Download e instalação dos woff2 (8 arquivos) | `public/fonts/` | 15 min |
| 2 | Adicionar `@font-face` declarations | `src/index.css` | 10 min |
| 3 | Adicionar `--font-*--font-feature-settings` no @theme | `src/index.css` | 5 min |
| 4 | Adicionar variáveis CSS faltando (text-soft, text-faint, accent-deep, shadows) | `src/index.css` | 5 min |
| 5 | Corrigir index.html (remover Google Fonts, fix background, fix theme-color) | `index.html` | 5 min |
| 6 | Forçar dark mode (simplificar ThemeContext) | `src/contexts/ThemeContext.tsx` | 10 min |
| 7 | Override radius + shadows nos componentes shadcn | `src/components/ui/card.tsx`, `button.tsx`, `input.tsx` | 15 min |
| 8 | Remover next-themes + fix sonner.tsx | `package.json`, `sonner.tsx` | 5 min |
| 9 | Update lucide-react | `package.json` | 2 min |
| 10 | Atualizar Workbox para cache de fonts locais (globPatterns já cobre `**/*.woff2`) | `vite.config.ts` | 5 min |
| 11 | Remover toggle de tema do BottomNav/Sidebar | `BottomNav.tsx`, `SidebarThemeToggle.tsx` | 10 min |

**Total estimado:** ~90 minutos de trabalho stack-level antes de começar correções página-por-página.

---

## Padrões de Correção por Componente

### Glass Card (usar em todas as páginas)
```tsx
<Card className="rounded-[24px] bg-card shadow-[inset_0_1px_rgba(255,255,255,0.04),0_24px_48px_-32px_rgba(0,0,0,0.8)] border border-white/[0.04]">
  <CardHeader>
    <CardTitle className="font-[0.66rem] font-extrabold tracking-[0.035em] uppercase text-muted-foreground">
      Título
    </CardTitle>
  </CardHeader>
</Card>
```

### Pill Button (CTAs primários)
```tsx
<Button className="rounded-full bg-[#18181a] text-[#fafafa] px-[1.4rem] py-[0.85rem] text-sm font-medium tracking-[-0.02em]">
  Ação Principal
</Button>
```

### Flat Input (formulários)
```tsx
<Input className="rounded-none bg-transparent border border-white/[0.08] px-[0.9rem] py-[0.75rem] text-sm focus:border-[#c1e64d]" />
```

### Glass Surface (nav, elevated containers)
```tsx
<div className="bg-[#0a0a0b]/60 backdrop-blur-[24px] backdrop-saturate-[140%] rounded-full border border-white/[0.16] shadow-[inset_0_1px_rgba(255,255,255,0.08),inset_0_-1px_rgba(0,0,0,0.4),0_32px_48px_-24px_rgba(0,0,0,0.6)]">
  Nav content
</div>
```

---

## Compatibilidade de Versões

| Pacote A | Compatível Com | Notas |
|----------|---------------|-------|
| `tailwindcss@4.3.0` | `@tailwindcss/vite@4.3.0` | Versões devem ser iguais |
| `radix-ui@1.5.0` | `shadcn/ui` (new-york) | shadcn/ui depende de radix-ui |
| `class-variance-authority@0.7.1` | `tailwind-merge@3.6.0` | Usados juntos via `cn()` |
| `react@19.2` | `react-router-dom@7.14` | React 19 compatível com RR v7 |
| `tw-animate-css@1.4.0` | `tailwindcss@4.3.0` | Substituto de tailwindcss-animate |

---

## Alternativas Consideradas

| Recomendado | Alternativa | Quando Usar Alternativa |
|-------------|-------------|-------------------------|
| Self-host woff2 | Fontshare CDN (`api.fontshare.com`) | Se não fosse PWA (precisa de fonts offline) |
| Self-host woff2 | `@fontsource/instrument-serif` + `@fontsource/jetbrains-mono` | Se Switzer estivesse no @fontsource (não está) |
| Forçar dark mode | Manter toggle light/dark | Se DESIGN.md definisse tema light (não define) |
| Remover next-themes | Configurar next-themes corretamente | Se houvesse necessidade de theme switching (não há) |
| Overrides inline nos componentes | Criar wrapper components Wibify | Se houvesse muitos componentes para corrigir (>30) |

---

## Fontes

- **Context7** `/tailwindlabs/tailwindcss.com` — Tailwind v4 `@theme inline`, `--font-*--font-feature-settings`, `@font-face` placement (HIGH confidence)
- **Context7** `/shadcn-ui/ui` — shadcn/ui theming OKLCH, `components.json` v4, CSS variables (HIGH confidence)
- **npm registry** — Disponibilidade: `@fontsource/switzer` (NÃO EXISTE), `@fontsource/instrument-serif@5.2.8`, `@fontsource/jetbrains-mono@5.2.8`, `next-themes@0.4.6` (HIGH confidence)
- **Análise de código-fonte** — `index.html`, `index.css`, `ThemeContext.tsx`, `App.tsx`, `AppLayout.tsx`, `card.tsx`, `button.tsx`, `sonner.tsx` (HIGH confidence)
- **DESIGN.md** — Fonte de verdade: cores, fontes, espaçamentos, radius, shadows, glass effects (HIGH confidence)
- **Fontshare.com** — Switzer disponível gratuitamente (OFL) para self-hosting (MEDIUM confidence — webfetch limitado)

---

*Stack research para: SAL Distribuição — v1.1 Design & Layout Fix*
*Pesquisado: 2026-06-12 | Confiança: HIGH (todos os achados verificados com código-fonte e docs oficiais)*
