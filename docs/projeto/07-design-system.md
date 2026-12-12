# 07 — Design system

> **Fonte de verdade**: `DESIGN.md` (tokens em YAML + documentação) e `src/index.css` (tokens aplicados
> como CSS custom properties via `@theme inline`). As **regras de estilização** estão em
> `CLAUDE.MD` (symlink `AGENTS.md`), §1–5. Este documento é um resumo navegável; em caso de dúvida,
> valem `DESIGN.md` e `CLAUDE.MD`.

## 1. Filosofia

- O design system está centralizado em **um arquivo**: `src/index.css`. Trocar o design é editar esse
  arquivo — desde que nenhuma tela use cor/raio hardcoded.
- **Nunca** use hex direto (`bg-[#4a7c3f]`), radius arbitrário (`rounded-[16px]`) ou cores Tailwind
  não-semânticas (`text-green-500`). Use sempre os tokens semânticos.
- O padrão visual da Máxima é **cantos retos** (`rounded-none`), com exceções pontuais (avatares e
  switches `rounded-full`; badges `rounded-[3px]`).

## 2. Tokens de cor (`src/index.css`)

`@theme inline` mapeia variáveis CSS para classes Tailwind. Há conjunto **light** (`:root`) e **dark**
(`.dark`):

| Token | Light | Dark | Uso |
|---|---|---|---|
| `--background` | `#fafaf5` | `#1a1814` | Fundo da página (`bg-background`) |
| `--foreground` | `#2b1f14` | `#fafaf5` | Texto principal (`text-foreground`) |
| `--card` | `#ffffff` | `#24211c` | Superfícies (`bg-card`) |
| `--popover` | `#ffffff` | `#24211c` | Popovers |
| `--primary` | `#4a7c3f` | `#5c9a4a` | Ação primária (`bg-primary`) |
| `--primary-foreground` | `#ffffff` | `#1a1814` | Texto sobre primária |
| `--secondary` | `#f0ede6` | `#24211c` | Secundário (`bg-secondary`) |
| `--muted` | `#f0ede6` | `#24211c` | Fundo suave (`bg-muted`) |
| `--muted-foreground` | `#6b5e4f` | `#a09888` | Texto secundário (`text-muted-foreground`) |
| `--accent` | `#c4943a` | `#c4943a` | Destaque (`bg-accent`) |
| `--destructive` | `#a83a2a` | `#d4654f` | Erro (`text-destructive`) |
| `--border` / `--input` | `#d4cec2` | `#3a3630` | Bordas (`border-border`) |
| `--ring` | `#4a7c3f` | `#5c9a4a` | Anel de foco |
| `--signal` (marca/verde) | `#4a7c3f` | `#5c9a4a` | Links/estado (`text-signal`) |
| `--success` | `#3d6b35` | `#4a8a3f` | Sucesso |
| `--chart-1..5` | `#4a7c3f #c4943a #a83a2a #6b5e4f #d4cec2` | `#5c9a4a #c4943a #d4654f #a09888 #3a3630` | Gráficos |
| `--sidebar`, `--sidebar-*` | `#f0ede6`, `#ffffff`, … | `#1a1814`, … | Sidebar |

### Regras de cor (`CLAUDE.MD` §1)

| NUNCA use | USE |
|---|---|
| `bg-[#4a7c3f]`, `text-[#2b1f14]`, `border-[#d4cec2]` | `bg-primary`, `text-foreground`, `border-border` |
| `bg-[#fafaf5]` | `bg-background` |
| `bg-[#f0ede6]` | `bg-secondary` / `bg-muted` |
| `text-[#a83a2a]` | `text-destructive` |
| `bg-[#c4943a]` | `bg-accent` |
| `text-green-500` / `bg-red-500` | `text-signal` / `bg-destructive` |
| `bg-gray-100` / `border-gray-200` | `bg-secondary` / `border-border` |

Em estilo inline dinâmico (gráficos, barras), use `var(--token)` e **nunca** hex:

```tsx
// CORRETO
style={{ backgroundColor: 'var(--signal)' }}
// NUNCA
style={{ backgroundColor: '#4a7c3f' }}
```

## 3. Raio (`CLAUDE.MD` §1 — RAIO)

- **Padrão Máxima = `rounded-none` (0px).** Nunca use `rounded-[Npx]` em botões/cards.
- Exceções: avatares/switches podem ser `rounded-full`; badges usam `rounded-[3px]`.
- Tokens de raio existem em `src/index.css` (`--radius: 4px`, `--radius-none: 0px`, `--radius-xs: 2px`,
  `--radius-sm: 4px`, `--radius-md: 6px`, `--radius-lg: 8px`, `--radius-xl: 12px`, `--radius-2xl: 16px`,
  `--radius-3xl: 24px`, `--radius-pill: 4px`), mas a regra do repo é preferir `rounded-none`.

## 4. Tipografia

- Variáveis CSS (use sempre as classes `font-display` / `font-body`, nunca `font-['Inter']`):
  - `--font-display: "Newsreader", Georgia, serif`
  - `--font-body: "Inter", Arial, sans-serif` (Inter para tudo — `src/index.css:48`)
- As fontes carregam via Google Fonts em `index.html:33-34`. Pesos: 400/500/600/700.
- Observação: no `DESIGN.md` (YAML) a família display aparece como "Altriviera Bf …", mas no CSS a
  família efetivamente carregada é **Newsreader** — divergência a confirmar (`10-pontos-de-atencao.md`).

## 5. Animações e acessibilidade

- **Animações** (`DESIGN.md`): durações 100/200/300/500/800 ms (`instant/fast/normal/slow/deliberate`);
  easings `default`, `in`, `out`, `spring`.
- **Acessibilidade** (`DESIGN.md`): alvo **WCAG AA**; toque mínimo 44px; botão mínimo 48px; contraste
  corpo **18.86:1**; muted **5.74:1**.

## 6. Base e utilitários (`src/index.css`)

- `@layer base`: aplica `border-border` / `outline-ring/50`; corpo com `bg-background text-foreground
  antialiased`.
- Classes utilitárias: `.reveal` (fadeIn), `.page-header`, `.page-title`, `.page-subtitle`,
  `.responsive-header`, `.header-actions`, `.no-scrollbar`.
- `z-index`: overlays/dialogs **1100**; poppers Radix **1200**.

## 7. Componentes

- **30 componentes shadcn** em `src/components/ui/`: accordion, alert-dialog, avatar, badge, button,
  calendar, card, checkbox, combobox, command, date-picker, dialog, drawer, dropdown-menu, input,
  label, navigation-menu, popover, radio-group, select, separator, sheet, sidebar, skeleton, sonner,
  switch, table, tabs, textarea, tooltip.
- Configuração do shadcn em `components.json`: style `new-york`, `rsc: false`, `tsx: true`,
  `tailwind.css: src/index.css`, `baseColor: neutral`, `cssVariables: true`, `iconLibrary: lucide`.

## 8. Checklist rápido de estilização

1. Cor: use classe semântica (`bg-primary`, `text-foreground`, `border-border`, `text-muted-foreground`,
   `bg-secondary`, `text-destructive`, `bg-accent`, `text-signal`). Nunca hex/gray/green/red.
2. Raio: `rounded-none` por padrão.
3. Fonte: `font-display` / `font-body`.
4. Inline dinâmico: `var(--token)`.
5. Borda: sempre `border-border` (funciona nos dois temas).
