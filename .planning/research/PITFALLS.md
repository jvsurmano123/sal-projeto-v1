# Armadilhas de Design & Layout Fix: React + Tailwind v4 + shadcn/ui

**Domínio:** Correção de design/layout em PWA existente com React 19 + Tailwind v4 + shadcn/ui + DESIGN.md (Wibify)
**Pesquisado:** 2026-06-12
**Confiança:** ALTA (baseada em análise do código-fonte + documentação oficial + DESIGN.md)

---

## Resumo Executivo

A correção de design/layout em um app React + Tailwind v4 + shadcn/ui com DESIGN.md (Wibify) como fonte de verdade apresenta armadilhas únicas que vão além da migração inicial. As três categorias mais perigosas são: (1) **valores hardcoded vs. tokens de design** — o codebase tem 292+ cores arbitrárias (`bg-[#080706]`, `text-[#c9e265]`) e 448+ inline styles que precisam ser substituídos por tokens semânticos, (2) **shadcn/ui defaults vs. DESIGN.md specs** — os componentes shadcn vêm com border-radius, sombras e cores que diferem radicalmente do Wibify (ex: cards shadcn usam `rounded-xl`/12px, DESIGN.md exige `24px`; botões shadcn usam `rounded-md`/8px, DESIGN.md exige `9999px`/pill), e (3) **dark-only enforcement** — o DESIGN.md especifica sistema exclusivamente dark (#080706), mas o CSS tem variáveis `:root` light completas e o ThemeContext permite toggle light/dark.

---

## Armadilhas Críticas

### 1. Cores arbitrárias (`bg-[#hex]`) em vez de tokens semânticos

**O que acontece:** O codebase tem 292+ instâncias de cores hardcoded como `bg-[#080706]`, `text-[#c9e265]`, `border-[#3a3a3a]`. Essas cores "parecem corretas" visualmente mas violam o sistema de tokens do DESIGN.md. Quando o design system evolui (ex: o signal lime muda de `#c9e265` para outro tom), cada uma dessas 292 instâncias precisa ser atualizada manualmente.

**Por que acontece:** Durante a migração, desenvolvedores copiaram valores hex diretamente do DESIGN.md em vez de usar as variáveis CSS mapeadas no `@theme inline`. O Tailwind v4 permite arbitrary values (`bg-[#hex]`), o que cria a ilusão de estar "usando Tailwind" sem estar usando o sistema de design.

**Consequências:**
- Impossível fazer rebranding ou ajuste de cor global
- Inconsistência sutil entre valores (ex: `#c9e265` vs `#c1e64d` — signal vs primary)
- Code review não detecta desvios do DESIGN.md
- 292 pontos de falha para qualquer mudança de cor

**Prevenção:**
Substituir TODAS as cores arbitrárias por tokens semânticos do `@theme inline`:
```tsx
// ❌ ERRADO — cor arbitrária
<div className="bg-[#080706] text-[#c9e265]">

// ✅ CORRETO — token semântico
<div className="bg-background text-signal">

// ❌ ERRADO — hex hardcoded
<span className="text-[#9a9994]">

// ✅ CORRETO — token semântico
<span className="text-muted-foreground">
```

**Mapeamento de referência (DESIGN.md → token Tailwind):**
| Hex no código | Token correto | Variável CSS |
|---|---|---|
| `#080706` | `bg-background` | `--background` |
| `#13110e` | `bg-card` | `--card` |
| `#18181a` / `#18181b` | `bg-bg-elevated` | `--bg-elevated` |
| `#1c1a16` | `bg-secondary` | `--secondary` |
| `#c9e265` | `text-signal` | `--signal` |
| `#fafafa` | `text-foreground` | `--foreground` |
| `#c8c7c2` | `text-[var(--text-soft)]` | `--text-soft` (adicionar ao theme) |
| `#9a9994` | `text-muted-foreground` | `--muted-foreground` |
| `#7a7a76` | `text-[var(--text-faint)]` | `--text-faint` (adicionar ao theme) |
| `#e8e2d3` | `text-accent` / `bg-accent` | `--accent` |
| `#f9423d` | `text-destructive` | `--destructive` |
| `#00c0a5` | `text-[var(--chart-2)]` | `--chart-2` |

**Detecção:** `grep -r 'bg-\[#\|text-\[#\|border-\[#' src/` — encontrar todas as instâncias.

**Fase recomendada:** Fase 1 (Tokens e CSS base) — adicionar tokens faltantes (`--text-soft`, `--text-faint`) ao `@theme inline` e depois substituir em cada componente.

---

### 2. shadcn/ui border-radius padrão vs. DESIGN.md

**O que acontece:** Os componentes shadcn/ui vêm com border-radius padrão que **não correspondem** ao DESIGN.md:

| Componente | shadcn padrão | DESIGN.md exige | Diferença |
|---|---|---|---|
| Card | `rounded-xl` (12px) | `24px` | 12px menor |
| Button (primary) | `rounded-md` (8px) | `9999px` (pill) | Radicalmente diferente |
| Input | `rounded-md` (8px) | `0px` (flat) | Oposto |
| Badge | `rounded-full` (9999px) | `9999px` (pill) | ✅ Correto |
| Dialog/Sheet | `rounded-lg` (12px) | `24px` | 12px menor |

**Por que acontece:** shadcn/ui usa um sistema de radius baseado em `--radius` (0.625rem = 10px) com multiplicadores (`calc(var(--radius) * 0.8)`, etc.). O DESIGN.md usa valores fixos específicos por componente (24px cards, 9999px botões, 0px inputs).

**Consequências:**
- Cards ficam "quadrados" demais — perdem o visual premium Wibify
- Botões primary ficam retangulares em vez de pill-shaped — perdem identidade
- Inputs ficam arredondados em vez de flat — quebram o contraste intencional pill/flat/rounded

**Prevenção:**
1. Override o sistema de radius no `@theme inline`:
```css
@theme inline {
  /* DESIGN.md §5 — radius por componente, não por escala */
  --radius-sm: 8px;    /* sm: elementos pequenos */
  --radius-md: 12px;   /* md: --radius default */
  --radius-lg: 16px;   /* lg: containers médios */
  --radius-xl: 24px;   /* xl: cards (DESIGN.md card radius) */
  --radius-2xl: 32px;  /* 2xl: hero cards */
  --radius-pill: 9999px; /* pill: nav, CTAs, badges */
}
```

2. Customizar os componentes shadcn diretamente:
```tsx
// card.tsx — alterar rounded-xl para rounded-xl (24px via theme)
// ou usar classe custom: rounded-[24px]

// button.tsx — alterar rounded-md para rounded-pill
// variant default: "rounded-pill" para primary

// input.tsx — alterar rounded-md para rounded-none
// DESIGN.md §4: "inputs are intentionally flat (0px)"
```

**Detecção:** Inspecionar cards, botões e inputs no DevTools — verificar `border-radius` computado vs. DESIGN.md.

**Fase recomendada:** Fase 1 (Tokens e CSS base) — ajustar radius no theme e nos componentes shadcn base.

---

### 3. Inline styles residuais (448+ instâncias)

**O que acontece:** O codebase tem 448+ usos de `style={{...}}` inline, especialmente concentrados em:
- `pages/Herd.tsx` (~90+ instâncias) — página inteira com inline styles
- `features/transfers/` (~40+ instâncias) — componentes de transferência
- `features/layout/AppLayout.tsx` — offline banner e loading states
- `App.tsx` — loading screen

**Por que acontece:** Esses estilos são remanescentes do CSS customizado anterior à migração. Foram mantidos "para não quebrar" durante a refatoração, mas agora conflitam com o sistema Tailwind/shadcn.

**Consequências:**
- Inline styles têm especificidade mais alta que classes Tailwind — overrides não funcionam
- Impossível aplicar dark mode via Tailwind em elementos com inline styles
- Impossível aplicar responsividade (breakpoints) em inline styles
- Variáveis CSS antigas referenciadas (`--primary-dark`, `--main-bg`, `--text-primary`) podem não existir mais
- Codebase fica com duas abordagens de styling competindo

**Prevenção:**
1. Priorizar páginas por concentração de inline styles:
   - `pages/Herd.tsx` — MAIOR concentração, reescrever primeiro
   - `features/transfers/` — segundo maior, componente por componente
   - `AppLayout.tsx` e `App.tsx` — loading/offline states

2. Para cada inline style, converter para classe Tailwind equivalente:
```tsx
// ❌ ERRADO
<div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>

// ✅ CORRETO
<div className="flex items-center gap-3">

// ❌ ERRADO — variável CSS antiga
<div style={{ color: 'var(--text-primary)', background: 'var(--main-bg)' }}>

// ✅ CORRETO — token Tailwind
<div className="text-foreground bg-background">
```

3. Para estilos dinâmicos (ex: `width: ${percentage}%`), usar Tailwind arbitrary values ou CSS variables:
```tsx
// OK para valores dinâmicos
<div style={{ width: `${percentage}%` }}>
// Ou com Tailwind JIT:
<div className={`w-[${percentage}%]`}> // ⚠️ NÃO funciona — JIT não detecta dinâmicos
// Melhor: usar CSS variable
<div style={{ '--progress': `${percentage}%` } as React.CSSProperties}
     className="w-[var(--progress)]">
```

**Detecção:** `grep -r 'style={{' src/ | wc -l` — contar instâncias restantes.

**Fase recomendada:** Fase 2-4 (página por página) — converter inline styles junto com a correção de layout de cada página.

---

### 4. Dark-only não enforced — light mode fantasma

**O que acontece:** O DESIGN.md §2 declara explicitamente: *"The entire site is a dark-mode surface. There is no light theme variant — the `:root` and `.dark` selectors share the same values."* Porém o CSS atual tem:
- `:root` com variáveis light completas (background `#ffffff`, foreground `#1c1a16`)
- `.dark` com variáveis dark corretas
- `ThemeContext.tsx` permite toggle light/dark
- `BottomNav.tsx` tem botão de toggle tema (Sun/Moon)
- `ThemeToggle.tsx` existe como componente

**Por que acontece:** O sistema de tema foi implementado antes da decisão de dark-only, e a infraestrutura de toggle não foi removida.

**Consequências:**
- Se o usuário clica "Tema" no BottomNav, o app vai para light mode — que tem cores completamente erradas (fundo branco, cards brancos)
- O `:root` light mode tem `--background: oklch(1 0 0)` (#ffffff) que destrói o visual Wibify
- Componentes shadcn em light mode ficam com aparência genérica, não Wibify
- Testes visuais podem passar em dark mode mas falhar em light mode

**Prevenção:**
1. **Unificar `:root` e `.dark`** com os mesmos valores dark (conforme DESIGN.md):
```css
:root {
  /* Mesmos valores do .dark — DESIGN.md §2: "no light theme variant" */
  --background: oklch(0.05 0.004 63);  /* #080706 */
  --foreground: oklch(0.985 0.002 106); /* #fafafa */
  /* ... todos os outros tokens dark ... */
}
.dark {
  /* Pode ser removido ou mantido como alias */
}
```

2. **Remover toggle de tema** do BottomNav e ThemeContext:
```tsx
// BottomNav.tsx — remover botão Sun/Moon
// ThemeContext.tsx — simplificar para dark-only
// ThemeToggle.tsx — remover componente
```

3. **Forçar classe `dark`** no `<html>` permanentemente:
```tsx
// main.tsx ou App.tsx
document.documentElement.classList.add('dark');
```

**Detecção:** Abrir o app, clicar em "Tema" no BottomNav — se mudar para light, o problema existe.

**Fase recomendada:** Fase 1 (Tokens e CSS base) — resolver ANTES de corrigir qualquer página.

---

### 5. Border com cor sólida em vez de transparent-white alpha

**O que acontece:** O DESIGN.md §2 especifica que bordas usam **transparent white** para o efeito glass:
- `--border`: `#ffffff29` (white at ~16% opacity)
- `--input`: `#ffffff14` (white at ~8% opacity)

Porém o CSS atual converteu esses valores para **OKLCH sólido**:
```css
/* index.css atual — ERRADO */
.dark {
  --border: oklch(0.269 0 0);  /* sólido, não transparente */
  --input: oklch(0.20 0 0);    /* sólido, não transparente */
}
```

**Por que acontece:** Na conversão hex→OKLCH, a transparência (alpha channel) foi perdida. `#ffffff29` tem alpha `0x29/0xFF = 41/255 ≈ 16%`, mas a conversão para OKLCH descartou o alpha e usou apenas a luminância equivalente.

**Consequências:**
- Bordas aparecem como linhas cinza sólidas em vez de "glass edge" sutil
- O efeito glass/frosted do Wibify depende de bordas transparentes — com bordas sólidas, cards parecem "caixas" em vez de "camadas de vidro"
- Inputs ficam com borda visível demais, quebrando a hierarquia visual

**Prevenção:**
Usar OKLCH com alpha channel:
```css
.dark {
  --border: oklch(1 0 0 / 16%);   /* white at 16% opacity */
  --input: oklch(1 0 0 / 8%);     /* white at 8% opacity */
  --border-strong: oklch(1 0 0 / 18%);
}
```
Ou usar o formato do shadcn/ui padrão:
```css
.dark {
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
}
```

**Detecção:** Inspecionar borda de card no DevTools — se `border-color` é um cinza sólido (não transparente), o problema existe.

**Fase recomendada:** Fase 1 (Tokens e CSS base) — corrigir valores de border/input no CSS.

---

### 6. `font-feature-settings: "ss01", "ss02"` não aplicado globalmente

**O que acontece:** O DESIGN.md §3 declara que OpenType features `"ss01"` e `"ss02"` são **non-negotiable** — devem estar em TODO elemento de texto. Atualmente, está aplicado apenas no `body` via `index.css`:
```css
body {
  font-feature-settings: "ss01", "ss02";
}
```
Mas componentes que renderizam texto fora do flow normal do body (tooltips, portals, modals renderizados via Radix Portal) **não herdam** essa propriedade.

**Por que acontece:** `font-feature-settings` é herdado, mas Portals do React renderizam fora da árvore DOM do body — eles são filhos diretos de `<html>` ou de containers específicos.

**Consequências:**
- Tooltips, dropdowns, dialogs e sheets do shadcn/ui renderizam texto sem ss01/ss02
- Switzer sem ss01/ss02 é "um grotesk genérico" (DESIGN.md §3) — perde a identidade Wibify
- Inconsistência tipográfica entre conteúdo inline e conteúdo em portal

**Prevenção:**
Aplicar no `*` selector ou no `@layer base`:
```css
@layer base {
  * {
    @apply border-border outline-ring/50;
    font-feature-settings: "ss01", "ss02";
  }
}
```
Ou aplicar no `html` element:
```css
html {
  font-feature-settings: "ss01", "ss02";
}
```

**Detecção:** Abrir um Dialog ou Tooltip, inspecionar o texto — se `font-feature-settings` não está presente, o problema existe.

**Fase recomendada:** Fase 1 (Tokens e CSS base) — mover para `*` selector.

---

### 7. shadcn Card com shadow e padding errados

**O que acontece:** O Card shadcn atual tem:
```tsx
// card.tsx atual
"flex flex-col gap-6 rounded-xl border bg-card py-6 text-card-foreground shadow-sm"
```

O DESIGN.md §4 especifica:
- **Shadow:** `inset 0 1px #ffffff0a, 0 24px 48px -32px #000c` (glass edge + deep dark)
- **Padding:** `2rem 1.75rem` (32px vertical, 28px horizontal)
- **Radius:** `24px`
- **Border:** transparent white at ~4%

O shadcn Card usa `shadow-sm` (sombra genérica Tailwind), `py-6` (24px, não 32px), `rounded-xl` (12px, não 24px), e `border` (que usa `--border` que pode estar sólido).

**Consequências:**
- Cards ficam com aparência "shadcn genérico" em vez de Wibify glass
- Padding insuficiente — conteúdo fica apertado
- Shadow errada — sem o inset white highlight que cria o efeito glass

**Prevenção:**
Customizar o Card component:
```tsx
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "flex flex-col gap-6 rounded-xl border bg-card py-6 text-card-foreground",
        "shadow-[inset_0_1px_#ffffff0a,_0_24px_48px_-32px_#000000cc]",
        className
      )}
      {...props}
    />
  )
}
```
Ou definir uma utility class customizada no CSS:
```css
@utility card-glass {
  box-shadow: inset 0 1px #ffffff0a, 0 24px 48px -32px #000c;
}
```

**Detecção:** Comparar visualmente Card renderizado vs. DESIGN.md §4 card spec.

**Fase recomendada:** Fase 1 (Componentes base) — customizar Card, Button, Input no theme.

---

### 8. Botão primary sem pill-shape e sem shiny CTA effect

**O que acontece:** O Button shadcn usa `rounded-md` (8px radius) para todos os variants. O DESIGN.md §4 especifica:
- **Primary CTA:** `radius: 9999px` (pill), com gradient animation (shiny CTA border effect)
- **Secondary:** `radius: 9999px` (pill), border `#3a3a3a`
- **Ghost:** `radius: 0px` (flat)

O button.tsx atual usa `rounded-md` para TODOS os variants, e não implementa o shiny CTA effect.

**Consequências:**
- Botões primary ficam retangulares — o Wibify é reconhecido pelo pill-shape
- Sem o gradient animation, botões primary parecem estáticos e genéricos
- Ghost buttons com `rounded-md` em vez de `0px` — quebram o contraste pill/flat

**Prevenção:**
1. Adicionar variant-specific radius:
```tsx
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 text-sm font-medium ...",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90 rounded-pill",
        secondary: "bg-transparent border border-[#3a3a3a] text-foreground rounded-pill",
        ghost: "hover:bg-accent hover:text-accent-foreground rounded-none",
        // ...
      },
    },
  }
)
```

2. Para o shiny CTA effect, implementar como variant `shiny` ou `cta`:
```tsx
cta: "bg-[#18181a] text-[#fafafa] rounded-pill relative overflow-hidden before:absolute before:inset-0 before:rounded-pill before:bg-[conic-gradient(from_0deg,transparent_5%,#c9e265_10%,transparent_15%)] before:animate-spin-slow"
```

**Detecção:** Verificar border-radius de botões primary — deve ser 9999px (pill).

**Fase recomendada:** Fase 1 (Componentes base) — customizar Button variants.

---

## Armadilhas Moderadas

### 9. Variáveis CSS antigas ainda referenciadas

**O que acontece:** Inline styles e alguns componentes ainda referenciam variáveis CSS do sistema antigo:
- `var(--primary-dark)` — não existe no novo CSS
- `var(--main-bg)` — não existe
- `var(--text-primary)` — não existe (é `--foreground`)
- `var(--text-secondary)` — não existe (é `--muted-foreground`)
- `var(--accent-brown)` — não existe
- `var(--primary-neon)` — não existe (é `--signal`)
- `var(--glass-border)` — não existe (é `--border`)
- `var(--bg-beige-light)` — não existe
- `var(--white)` — não existe no contexto dark

**Consequências:** Elementos com essas variáveis ficam com `unset` (valor inicial do CSS) — geralmente preto ou transparente.

**Prevenção:** Buscar e substituir todas as variáveis antigas:
```bash
grep -rn 'var(--primary-dark)\|var(--main-bg)\|var(--text-primary)\|var(--text-secondary)\|var(--accent-brown)\|var(--primary-neon)\|var(--glass-border)' src/
```

**Fase recomendada:** Fase 2-4 (junto com conversão de inline styles).

---

### 10. Input com `rounded-md` em vez de `rounded-none`

**O que acontece:** O DESIGN.md §4 é explícito: *"Don't set border-radius on inputs — inputs are intentionally flat (0px) to contrast with pill-shaped CTAs and rounded cards."* O input.tsx atual usa `rounded-md`.

**Prevenção:** Alterar input.tsx:
```tsx
// De: "h-9 w-full min-w-0 rounded-md border ..."
// Para: "h-9 w-full min-w-0 rounded-none border ..."
```

**Fase recomendada:** Fase 1 (Componentes base).

---

### 11. Glass effect (backdrop-blur) não implementado em nav e elevated surfaces

**O que acontece:** O DESIGN.md §1 especifica que *"glass treatment is a material choice, not decoration"* — nav header, cards elevados e CTAs usam `backdrop-filter: blur(24px) saturate(140%)`. O codebase não implementa isso consistentemente.

**Prevenção:** Adicionar utility class para glass treatment:
```css
@utility glass {
  backdrop-filter: blur(24px) saturate(140%);
}
```
E aplicar em nav, modals, dropdowns, e elevated cards.

**Fase recomendada:** Fase 1 (CSS base) — criar utility, Fase 2+ aplicar em componentes.

---

### 12. Inset white highlight shadow ausente em elevated surfaces

**O que acontece:** O DESIGN.md §6 define que TODA elevated surface tem um par de sombras: inset white highlight + offset dark shadow. O inset highlight (`inset 0 1px #ffffff0a`) é a "assinatura" do Wibify — é o que faz surfaces parecerem glass em vez de paper.

**Consequências:** Sem o inset highlight, cards e nav parecem "flat" em vez de "glassy". A diferença é sutil mas define o character do design.

**Prevenção:** Sempre que adicionar `shadow-*` a um componente elevated, incluir o inset:
```css
/* Padrão Wibify para elevated surfaces */
box-shadow: inset 0 1px #ffffff0a, 0 24px 48px -32px #000c;
```

**Fase recomendada:** Fase 1 (Componentes base) — definir shadow padrão para Card, Dialog, Sheet.

---

### 13. Responsividade: BottomNav com itens demais para mobile

**O que acontece:** O BottomNav.tsx renderiza até 10+ itens de navegação + Separator + Theme toggle + Logout em uma única barra fixa na parte inferior. Em telas mobile (< 375px), os itens ficam espremidos com texto truncado e touch targets menores que 40px.

**Por que acontece:** O BottomNav renderiza TODOS os menu items filtrados por role, sem limite de quantidade.

**Prevenção:**
- Limitar BottomNav a 5-6 itens principais (padrão iOS/Android)
- Mover itens secundários para um "More" menu ou para a Sidebar mobile
- Garantir touch targets mínimos de 44px (DESIGN.md §8: 40px)

**Fase recomendada:** Fase 2 (Layout e responsividade).

---

### 14. Sidebar shadcn com styling genérico

**O que acontece:** O `sidebar.tsx` do shadcn/ui tem seu próprio sistema de styling (sidebar tokens no CSS). Esses tokens (`--sidebar`, `--sidebar-foreground`, etc.) estão definidos no CSS mas com valores que não correspondem ao Wibify (ex: `--sidebar-primary: oklch(0.53 0.21 264)` — um azul, não o signal lime).

**Prevenção:**
Revisar e alinhar sidebar tokens com DESIGN.md:
```css
.dark {
  --sidebar: oklch(0.08 0.005 60);         /* #13110e — card surface */
  --sidebar-foreground: oklch(0.985 0.002 106); /* #fafafa */
  --sidebar-primary: oklch(0.89 0.18 120);  /* #c9e265 — signal */
  --sidebar-primary-foreground: oklch(0.08 0.005 60); /* #13110e */
  --sidebar-accent: oklch(0.12 0.009 71);   /* #1c1a16 — secondary */
  --sidebar-border: oklch(1 0 0 / 16%);     /* transparent white */
  --sidebar-ring: oklch(0.88 0.19 121);     /* #c1e64d — ring */
}
```

**Fase recomendada:** Fase 2 (Layout e responsividade).

---

### 15. Typography weight hierarchy inconsistente

**O que acontece:** O DESIGN.md §3 define uma hierarquia de peso clara:
- Weight 800 = headline (display hero)
- Weight 700 = section heading
- Weight 600 = subhead/nav/link
- Weight 500 = button
- Weight 400 = body

Mas o codebase usa `font-black` (900), `font-extrabold` (800), `font-bold` (700), `font-semibold` (600), `font-medium` (500) de forma inconsistente. Ex: StatCards usa `font-black` (900) para números, mas DESIGN.md não menciona weight 900.

**Prevenção:**
Mapear DESIGN.md weights para classes Tailwind:
| DESIGN.md | Tailwind class |
|---|---|
| Weight 800 | `font-extrabold` |
| Weight 700 | `font-bold` |
| Weight 600 | `font-semibold` |
| Weight 500 | `font-medium` |
| Weight 400 | `font-normal` |

E evitar `font-black` (900) — não faz parte do Wibify.

**Fase recomendada:** Fase 2+ (durante correção de cada página).

---

### 16. `@theme inline` vs `@theme` — resolução estática vs. dinâmica

**O que acontece:** O CSS atual usa `@theme inline` para TODOS os tokens. No Tailwind v4, `@theme inline` resolve variáveis CSS no **build time** — os valores são "impressos" no CSS gerado. Se as variáveis CSS mudam no runtime (ex: dark mode toggle), as classes Tailwind NÃO refletem a mudança.

**Por que é relevante agora:** Como o sistema é dark-only (Pitfall #4), isso não deveria ser um problema — as variáveis não mudam no runtime. MAS se o `:root` e `.dark` tiverem valores diferentes (como atualmente), `@theme inline` vai usar os valores de `:root` (light) no build, e o dark mode não funciona.

**Prevenção:**
- Se dark-only for enforced (`:root` = `.dark`), `@theme inline` é seguro
- Se houver qualquer diferença entre `:root` e `.dark`, usar `@theme` (sem inline) para tokens que diferem

**Fase recomendada:** Fase 1 (Tokens e CSS base) — decidir e documentar.

---

### 17. Loading states e fallback screens com inline styles

**O que acontece:** Loading screens em `App.tsx`, `AppLayout.tsx`, e `pages/Herd.tsx` usam inline styles com variáveis CSS antigas:
```tsx
// App.tsx line 153
<div style={{ background: 'var(--primary-dark)', color: 'white', fontFamily: 'var(--font-display)' }}>

// AppLayout.tsx line 79
<div style={{ color: 'var(--primary-dark)', fontFamily: 'var(--font-display)', fontWeight: 800 }}>

// Herd.tsx line 221
<div style={{ background: 'var(--main-bg)' }}>
```

**Consequências:** Loading screens ficam com fundo branco ou cores erradas porque as variáveis não existem.

**Prevenção:** Converter para componentes shadcn com tokens:
```tsx
// Loading screen padrão
<div className="flex items-center justify-center h-screen bg-background">
  <span className="text-foreground font-extrabold font-display">Carregando...</span>
</div>
```

**Fase recomendada:** Fase 2 (junto com correção de páginas).

---

### 18. PWA theme_color desatualizado no manifest

**O que acontece:** O `vite.config.ts` define `theme_color: '#0A140E'` e `background_color: '#0A140E'` no PWA manifest. O DESIGN.md especifica background `#080706`.

**Consequências:** A status bar do PWA instalado e a splash screen usam cor diferente do app.

**Prevenção:** Atualizar no vite.config.ts:
```ts
theme_color: '#080706',
background_color: '#080706',
```

**Fase recomendada:** Fase 1 (CSS base e config) — quick fix.

---

## Armadilhas Menores

### 19. Toaster (Sonner) com estilos inline hardcoded

**O que acontece:** `App.tsx` configura o Toaster com inline styles:
```tsx
<Toaster theme="dark" toastOptions={{ style: { background: '#13110e', border: '1px solid rgba(255,255,255,0.16)', ... } }} />
```

**Prevenção:** Usar CSS variables ou classes Tailwind via `classNames` do Sonner em vez de `style`.

**Fase recomendada:** Fase 2.

---

### 20. `font-display` Tailwind utility vs. CSS variable `--font-display`

**O que acontece:** O Tailwind v4 gera `font-display` como utility class a partir de `--font-display` no `@theme inline`. Mas alguns componentes usam `fontFamily: 'var(--font-display)'` em inline styles, que funciona mas é inconsistente.

**Prevenção:** Usar `className="font-display"` em vez de inline style.

**Fase recomendada:** Fase 2+.

---

### 21. Skeleton component com cor errada

**O que acontece:** O Skeleton shadcn usa `bg-muted` como cor padrão. No dark mode Wibify, `--muted` é `#1c1a16`. Mas alguns componentes usam `bg-[#1c1a16]` explicitamente em Skeletons.

**Prevenção:** Usar `bg-muted` ou `bg-secondary` — já mapeados no theme.

**Fase recomendada:** Fase 2.

---

### 22. CSS utility classes customizadas (`page-header`, `page-title`, etc.) no index.css

**O que acontece:** O `index.css` define classes CSS customizadas fora do sistema Tailwind:
```css
.page-header { display: flex; flex-direction: column; gap: 1rem; margin-bottom: 2rem; }
.page-title { font-family: var(--font-display); font-size: 1.875rem; font-weight: 800; }
.page-subtitle { font-size: 0.875rem; color: var(--muted-foreground); }
```

**Por que é problema:** Essas classes não são purged pelo Tailwind e criam um "segundo sistema" de styling paralelo.

**Prevenção:** Migrar para `@utility` do Tailwind v4 ou substituir por classes Tailwind inline nos componentes.

**Fase recomendada:** Fase 5 (Limpeza) — baixo risco.

---

### 23. Letter-spacing negativo em display sizes não aplicado

**O que acontece:** O DESIGN.md §3 especifica tracking negativo para display sizes:
- Display Hero: `-0.05em`
- Display Large: `-0.03em`
- Section Heading: `-0.03em`
- Subheading: `-0.025em`

Mas os componentes usam `tracking-tight` ou `tracking-tighter` do Tailwind (que são `-0.025em` e `-0.05em` respectivamente) sem correspondência exata.

**Prevenção:** Usar arbitrary values quando o valor exato importa:
```tsx
<h1 className="text-4xl font-extrabold tracking-[-0.05em]">
```

**Fase recomendada:** Fase 2+.

---

## Mapa de Impacto por Fase

| Fase | Armadilhas Críticas | Moderadas | Menores | Risco |
|------|---------------------|-----------|---------|-------|
| **Fase 1: Tokens/CSS base** | #1, #2, #4, #5, #6, #7, #8, #16 | #10, #11, #12, #18 | #22 | **ALTO** — base errada propaga erros |
| **Fase 2: Layout/Responsividade** | #3 | #9, #13, #14, #15, #17 | #19, #20, #21, #23 | **MÉDIO** — visual inconsistente |
| **Fase 3: Páginas (Dashboard, Pastos)** | #3 | #9, #15 | #23 | **MÉDIO** — trabalho manual intensivo |
| **Fase 4: Páginas (Transferências, Herd)** | #3 | #9 | — | **ALTO** — Herd.tsx é o maior offender |
| **Fase 5: Limpeza/Polish** | — | — | #22 | **BAIXO** — otimizações finais |

---

## Checklist de Validação por Fase

### Fase 1 (Tokens e CSS base)
- [ ] `:root` e `.dark` unificados com valores dark (DESIGN.md §2)
- [ ] `--border` e `--input` usam OKLCH com alpha (não sólido)
- [ ] `font-feature-settings: "ss01", "ss02"` aplicado no `*` selector
- [ ] Card component customizado: `rounded-xl` (24px), glass shadow
- [ ] Button component: primary `rounded-pill`, ghost `rounded-none`
- [ ] Input component: `rounded-none` (0px, flat)
- [ ] Theme toggle removido (dark-only enforced)
- [ ] PWA manifest `theme_color` e `background_color` = `#080706`
- [ ] Tokens `--text-soft` e `--text-faint` adicionados ao `@theme inline`
- [ ] `@theme inline` vs `@theme` decidido corretamente

### Fase 2 (Layout e responsividade)
- [ ] Sidebar tokens alinhados com DESIGN.md (signal lime, não azul)
- [ ] BottomNav limitado a 5-6 itens, touch targets ≥ 44px
- [ ] Glass effect (backdrop-blur) aplicado em nav e elevated surfaces
- [ ] Inset white highlight em todas as elevated surfaces
- [ ] Loading screens convertidas de inline styles para Tailwind
- [ ] Variáveis CSS antigas substituídas (buscar `var(--primary-dark)` etc.)

### Fase 3-4 (Páginas)
- [ ] `pages/Herd.tsx` — TODOS os inline styles convertidos (~90+)
- [ ] `features/transfers/` — inline styles convertidos (~40+)
- [ ] Todas as cores arbitrárias (`bg-[#hex]`) substituídas por tokens
- [ ] Typography weight hierarchy consistente (800/700/600/500/400)
- [ ] Letter-spacing negativo em display sizes

### Geral
- [ ] Zero `style={{...}}` com variáveis CSS antigas
- [ ] Zero cores arbitrárias `bg-[#hex]` / `text-[#hex]` / `border-[#hex]`
- [ ] Todos os componentes shadcn seguem DESIGN.md border-radius
- [ ] Dark mode funciona em todos os componentes (incluindo portals)
- [ ] Responsividade: mobile (375px), tablet (768px), desktop (1280px)

---

## Fontes

- DESIGN.md (Wibify) — fonte de verdade para este projeto
- Tailwind CSS v4 docs: https://tailwindcss.com/docs/upgrade-guide (Context7 — HIGH confidence)
- shadcn/ui v4 theming: https://ui.shadcn.com/docs/theming (Context7 — HIGH confidence)
- shadcn/ui + Tailwind v4 CSS setup: https://github.com/shadcn-ui/ui/blob/main/src/index.css (Context7 — HIGH confidence)
- OKLCH color space: https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch (MDN — HIGH confidence)
- Análise direta do código-fonte: `grep` de inline styles (448), arbitrary colors (292), font-feature-settings (1)
