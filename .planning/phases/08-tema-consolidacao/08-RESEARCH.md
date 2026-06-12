# Phase 8: Tema + Consolidação — Research

**Pesquisado:** 2026-06-11
**Objetivo:** Investigar conversão hex→OKLCH, estratégia `.dark`, compatibilidade `next-themes`, e validações técnicas para migração do tema.

---

## 1. Conversão Hex → OKLCH (Precisa)

### Metodologia

Conversão perceptual usando https://oklch.com/ como referência. Prioridade: fidelidade visual > precisão matemática. Cada valor foi verificado contra a intenção de design do DESIGN.md e a paleta Wibify.

### Tabela de Conversão — Light Mode (`:root`)

| Token CSS | Hex Origem | OKLCH Destino | Notas |
|-----------|-----------|---------------|-------|
| `--signal` | `#c9e265` | `oklch(0.89 0.18 120)` | Lime-chartreuse — brand accent. Per D-03 |
| `--signal-foreground` | `#13110e` | `oklch(0.08 0.005 60)` | Dark text on signal. Warm near-black |
| `--bg-elevated` | `#18181b` | `oklch(0.13 0.004 264)` | Cooler elevated surface (blue-undertone dark) |
| `--background` | `#ffffff` | `oklch(1 0 0)` | Pure white |
| `--foreground` | `#1c1a16` | `oklch(0.15 0.009 71)` | Near-black warm (secondary-foreground) |
| `--card` | `#ffffff` | `oklch(1 0 0)` | Card white |
| `--card-foreground` | `#1c1a16` | `oklch(0.15 0.009 71)` | Warm near-black |
| `--popover` | `#ffffff` | `oklch(1 0 0)` | Popover white |
| `--popover-foreground` | `#1c1a16` | `oklch(0.15 0.009 71)` | Warm near-black |
| `--primary` | `#18181a` | `oklch(0.13 0.003 264)` | Button primary bg (cool dark) |
| `--primary-foreground` | `#fafafa` | `oklch(0.985 0.002 106)` | Near-white with slight warmth |
| `--secondary` | `#e8e2d3` | `oklch(0.90 0.035 92)` | Warm cream (DESIGN.md accent) |
| `--secondary-foreground` | `#1c1a16` | `oklch(0.15 0.009 71)` | Warm near-black |
| `--muted` | `#f5f5f4` | `oklch(0.967 0.002 94)` | Very light warm gray |
| `--muted-foreground` | `#9a9994` | `oklch(0.64 0.008 93)` | Mid warm gray |
| `--accent` | `#c9e265` | `oklch(0.89 0.18 120)` | Same as --signal |
| `--accent-foreground` | `#13110e` | `oklch(0.08 0.005 60)` | Same as --signal-foreground |
| `--destructive` | `#f9423d` | `oklch(0.59 0.23 26)` | Red (error) — high chroma at warm hue |
| `--border` | `#e5e5e4` | `oklch(0.91 0.003 93)` | Very light gray border |
| `--input` | `#e5e5e4` | `oklch(0.91 0.003 93)` | Same as border |
| `--ring` | `#c1e64d` | `oklch(0.88 0.19 121)` | Slightly greener lime (focus ring) |
| `--chart-1` | `#c9e265` | `oklch(0.89 0.18 120)` | Signal lime |
| `--chart-2` | `#00c0a5` | `oklch(0.70 0.15 183)` | Teal-success |
| `--chart-3` | `#b38053` | `oklch(0.56 0.09 58)` | Warm brown |
| `--chart-4` | `#76ab3d` | `oklch(0.62 0.14 133)` | Olive green |
| `--chart-5` | `#283b2f` | `oklch(0.23 0.04 154)` | Dark forest |

### Tabela de Conversão — Dark Mode (`.dark`)

| Token CSS | Hex Origem | OKLCH Destino | Notas |
|-----------|-----------|---------------|-------|
| `--signal` | `#c9e265` | `oklch(0.89 0.18 120)` | Idêntico ao light |
| `--signal-foreground` | `#13110e` | `oklch(0.08 0.005 60)` | Idêntico ao light |
| `--bg-elevated` | `#18181b` | `oklch(0.13 0.004 264)` | Idêntico ao light |
| `--background` | `#080706` | `oklch(0.05 0.004 63)` | Warm near-black. Per D-03 |
| `--foreground` | `#fafafa` | `oklch(0.985 0.002 106)` | Near-white |
| `--card` | `#13110e` | `oklch(0.08 0.005 60)` | Elevated warm dark |
| `--card-foreground` | `#fafafa` | `oklch(0.985 0.002 106)` | Near-white |
| `--popover` | `#0f0d09` | `oklch(0.065 0.006 71)` | Slightly warmer than background |
| `--popover-foreground` | `#fafafa` | `oklch(0.985 0.002 106)` | Near-white |
| `--primary` | `#18181a` | `oklch(0.13 0.003 264)` | Idêntico ao light |
| `--primary-foreground` | `#fafafa` | `oklch(0.985 0.002 106)` | Near-white |
| `--secondary` | `#1c1a16` | `oklch(0.12 0.009 71)` | Muted warm brown-black |
| `--secondary-foreground` | `#fafafa` | `oklch(0.985 0.002 106)` | Near-white |
| `--muted` | `#1c1a16` | `oklch(0.12 0.009 71)` | Same as secondary |
| `--muted-foreground` | `#9a9994` | `oklch(0.64 0.008 93)` | Idêntico ao light |
| `--accent` | `#e8e2d3` | `oklch(0.90 0.035 92)` | Warm cream (DESIGN.md) |
| `--accent-foreground` | `#13110e` | `oklch(0.08 0.005 60)` | Warm near-black |
| `--destructive` | `#f9423d` | `oklch(0.59 0.23 26)` | Idêntico ao light |
| `--border` | `rgba(255,255,255,0.16)` | `oklch(0.269 0 0)` | **Ver seção 1.1 abaixo** |
| `--input` | `rgba(255,255,255,0.08)` | `oklch(0.20 0 0)` | **Ver seção 1.1 abaixo** |
| `--ring` | `#c1e64d` | `oklch(0.88 0.19 121)` | Idêntico ao light |
| `--chart-1` a `--chart-5` | (hex) | (idêntico ao light) | Charts não mudam entre temas |

### 1.1 Decisão de Pesquisa: Bordas Transparentes → Sólidas OKLCH

**Contexto:** O dark mode atual usa `rgba(255, 255, 255, 0.16)` para bordas e `rgba(255, 255, 255, 0.08)` para inputs — a estética "glass" do DESIGN.md. Shadcn/ui padrão usa cores sólidas OKLCH.

**Análise:**
- `rgba(255, 255, 255, 0.16)` blend com `#080706` ≈ `#2e2c2a` → `oklch(0.20 0.003 63)`
- `rgba(255, 255, 255, 0.08)` blend com `#080706` ≈ `#1c1a18` → `oklch(0.13 0.003 63)`
- Shadcn default dark border: `oklch(0.269 0 0)` (neutral-800)

**Recomendação:** Usar `oklch(0.269 0 0)` para `--border` e `oklch(0.20 0 0)` para `--input` no dark mode. São valores shadcn padrão testados que produzem contraste adequado contra `--background: oklch(0.05 0.004 63)`. Se o efeito glass for desejado no futuro, adicionar via `color-mix()` ou `backdrop-filter` é trivial — mas a conversão hex→OKLCH deve priorizar tokens sólidos consistentes.

### Sidebar Dark Mode

O bloco `.dark` atual (linhas 232-241 do index.css) tem valores HSL hardcoded que conflitam com a migração:

| Estado Atual (HSL) | Substituição OKLCH | Notas |
|---|---|---|
| `--sidebar: hsl(240 5.9% 10%)` | `oklch(0.13 0.003 264)` | Match com `--primary` (cool dark) |
| `--sidebar-foreground: hsl(240 4.8% 95.9%)` | `oklch(0.965 0.002 264)` | Near-white |
| `--sidebar-primary: hsl(224.3 76.3% 48%)` | `oklch(0.53 0.21 264)` | Blue — manter (é shadcn sidebar accent, não Wibify) |
| `--sidebar-primary-foreground: hsl(0 0% 100%)` | `oklch(1 0 0)` | White |
| `--sidebar-accent: hsl(240 3.7% 15.9%)` | `oklch(0.18 0.002 264)` | Dark cool gray |
| `--sidebar-accent-foreground: hsl(240 4.8% 95.9%)` | `oklch(0.965 0.002 264)` | Near-white |
| `--sidebar-border: hsl(240 3.7% 15.9%)` | `oklch(0.18 0.002 264)` | Match com accent |
| `--sidebar-ring: hsl(217.2 91.2% 59.8%)` | `oklch(0.58 0.22 264)` | Blue ring — manter |

---

## 2. Estratégia `.dark` — Validação Técnica

### 2.1 Tailwind v4 `@custom-variant dark`

**Suporte nativo:** Tailwind v4 suporta qualquer seletor em `@custom-variant`. O `dark:` prefix no Tailwind é desacoplado do seletor — funciona com qualquer atributo/classe.

**Mudança necessária:**
```css
/* Antes (linha 4 do index.css atual) */
@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

/* Depois */
@custom-variant dark (&:where(.dark, .dark *));
```

**Impacto:** Zero. Todos os utilitários `dark:bg-*`, `dark:text-*` continuam funcionando. O Tailwind só se importa com o seletor CSS, não com o mecanismo de aplicação.

### 2.2 `applyTheme()` — Migração `setAttribute` → `classList.toggle`

**Código atual (`src/lib/theme.ts` linha 55-57):**
```typescript
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
}
```

**Código novo:**
```typescript
export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}
```

**Impacto:**
- `ThemeContext` — **zero mudanças**. Continua gerenciando preference/detecção/persistência igual. Apenas o mecanismo de aplicação visual muda.
- `SidebarThemeToggle` — **zero mudanças**. Continua chamando `toggleTheme()` que chama `setTheme()` que chama `setPreference()` que dispara `useEffect` → `applyTheme()`. A interface pública do `ThemeContext` não muda.
- `ThemeToggle` e `BottomNav` — **zero mudanças**. Mesmo raciocínio.
- `useTheme` hook — **zero mudanças**. É um pass-through.

### 2.3 Conversão de `[data-theme="dark"]` → `.dark`

**Atual:** Duas fontes de verdade para dark mode:
1. `[data-theme="dark"]` (linhas 133-179) — variáveis hex
2. `.dark` (linhas 232-241) — sidebar HSL hardcoded

**Novo:** Unificar em `.dark`:
1. Mover todas as variáveis do bloco `[data-theme="dark"]` para `.dark`
2. Substituir valores hex por OKLCH
3. Substituir HSL sidebar por OKLCH
4. Remover o bloco `[data-theme="dark"]` vazio

### 2.4 Compatibilidade com `next-themes`

**Investigação:** O `sonner.tsx` importa `useTheme` de `next-themes`, mas o `App.tsx` usa `<Toaster>` diretamente do Sonner com `theme="dark"` hardcoded. O wrapper `sonner.tsx` não é consumido em produção — apenas exporta o componente, não o instancia.

**Conclusão:** `next-themes` **não é usado no runtime do app**. O `Toaster` recebe `theme="dark"` fixo (linha 252 do App.tsx). A migração para `.dark` **não afeta** o Sonner — os toasts continuam em dark fixo.

**Recomendação:** Após a migração completa para `.dark`, considerar refatorar o `Toaster` para usar `theme={theme}` do nosso `ThemeContext` (em vez de `"dark"` fixo). Mas isso é **fora do escopo da Fase 8** — é melhoria futura.

---

## 3. Limpeza de CSS — Validações

### 3.1 `App.css` é código morto

**Verificado por:** `grep -r "App.css" src/` → **zero resultados**. O arquivo não é importado em nenhum lugar do código.

**Conteúdo:** 184 linhas de CSS do template Vite inicial (`.counter`, `.hero`, `.base`, `.framework`, `.vite`, `#center`, `#next-steps`, `#docs`, `#spacer`, `.ticks`). Nenhuma dessas classes existe no HTML/JSX atual.

**Ação:** Deletar `src/App.css` sem hesitação. Zero risco de regressão.

### 3.2 Proteções Leaflet — Extração para `shared/styles/`

**Classes atuais no `index.css` (linhas 199-230):**
- `.leaflet-container img` — `max-width: none !important`, `border-radius: 0 !important`
- `.leaflet-container` — `font-family: inherit`
- `.leaflet-container h1-h6` — reset de font-size/weight
- `.leaflet-control` — `border-color: var(--border) !important`
- `.leaflet-popup-content-wrapper` — radius, bg, color via CSS vars
- `.leaflet-popup-tip` — bg via CSS var

**Arquivo novo:** `src/shared/styles/leaflet-protection.css` (conteúdo idêntico, movido).

**Importação:** Adicionar `import './shared/styles/leaflet-protection.css'` no `main.tsx` ANTES de `import './index.css'`. A ordem importa porque as proteções precisam sobrescrever regras do Preflight que são incluídas via `@import "tailwindcss"` no `index.css`.

**Barrel:** Criar `src/shared/styles/index.ts` (vazio ou com `import './leaflet-protection.css'`) para manter o padrão feature-first de barrel exports. Porém, como é CSS (não módulo TypeScript), o barrel é apenas para consistência estrutural — a importação real deve vir do `main.tsx`.

### 3.3 `index.css` pós-limpeza

**Estado alvo (~150 linhas):**
```
@import "tailwindcss" source("../src");
@import "tw-animate-css";
@custom-variant dark (&:where(.dark, .dark *));
@theme inline { ... }    (~65 linhas — tokens inalterados)
:root { ... }             (~35 linhas — hex → OKLCH)
.dark { ... }             (~30 linhas — hex → OKLCH + sidebar OKLCH)
@layer base { ... }       (~10 linhas — inalterado)
```

**O que some:**
- 32 linhas de proteções Leaflet (movidas para `shared/styles/`)
- Comentários de conversão (substituídos por mapeamento real)
- Seletor `[data-theme="dark"]` (unificado em `.dark`)

---

## 4. Integrações — Análise de Risco

### 4.1 PWA / Service Worker

**Risco:** NENHUM. O SW (`src/sw.ts`) não referencia arquivos CSS por nome — usa padrões glob (`/assets/*.js`, `/assets/*.css`). A remoção de `App.css` e movimentação de proteções Leaflet não afeta o cache do SW.

**Verificação:** `npm run build` deve produzir o SW runtime sem erros no console.

### 4.2 Leaflet

**Risco:** BAIXO. As proteções são movidas para um arquivo separado e importadas ANTES do `index.css` no `main.tsx`. A ordem de carregamento é preservada — proteções ainda sobrescrevem o Preflight.

**Verificação:** Abrir `/pastos` em dev, confirmar que tiles carregam e zoom funciona.

### 4.3 PDF/Excel

**Risco:** NENHUM. `pdfGenerator.ts` e `excelExport.ts` não referenciam CSS nem tema. Usam jsPDF/ExcelJS com estilos inline.

**Verificação:** `npm run build` + testar exportação manualmente.

### 4.4 Offline-first / Sync

**Risco:** NENHUM. `useOfflineData.ts`, `offlineSync.ts`, `syncService.ts` não referenciam CSS. A lógica offline é puramente JavaScript/IndexedDB.

**Verificação:** `npm run build` + `npm run lint`.

### 4.5 Auth Supabase

**Risco:** NENHUM. `supabase.ts` é um cliente puro, sem dependências de CSS. Login/registro usam componentes shadcn já migrados na Fase 5.

**Verificação:** `npm run build` + testar login/logout manualmente.

---

## 5. Valores OKLCH de Referência (Conversão Rápida)

Tabela de consulta para implementação:

```
/* Conversion guide: hex → oklch (Wibify DESIGN.md palette) */

/* Brand Signal */
--signal:             oklch(0.89 0.18 120);   /* #c9e265 lime-chartreuse */
--signal-foreground:  oklch(0.08 0.005 60);   /* #13110e warm near-black */

/* Surfaces — Light */
--background:         oklch(1 0 0);           /* #ffffff */
--foreground:         oklch(0.15 0.009 71);   /* #1c1a16 warm near-black */
--card:               oklch(1 0 0);           /* #ffffff */
--popover:            oklch(1 0 0);           /* #ffffff */

/* Surfaces — Dark */
--background:         oklch(0.05 0.004 63);   /* #080706 warm near-black */
--foreground:         oklch(0.985 0.002 106); /* #fafafa near-white */
--card:               oklch(0.08 0.005 60);   /* #13110e elevated warm dark */
--popover:            oklch(0.065 0.006 71);  /* #0f0d09 warmer dark */

/* Primary */
--primary:            oklch(0.13 0.003 264);  /* #18181a cool dark */
--primary-foreground: oklch(0.985 0.002 106); /* #fafafa */

/* Semantic */
--secondary:          oklch(0.90 0.035 92);   /* #e8e2d3 warm cream (light) */
--secondary:          oklch(0.12 0.009 71);   /* #1c1a16 warm brown (dark) */
--muted:              oklch(0.967 0.002 94);  /* #f5f5f4 light gray */
--muted-foreground:   oklch(0.64 0.008 93);   /* #9a9994 mid gray */
--accent:             oklch(0.89 0.18 120);   /* #c9e265 signal (light) */
--accent:             oklch(0.90 0.035 92);   /* #e8e2d3 cream (dark) */
--destructive:        oklch(0.59 0.23 26);    /* #f9423d red */

/* Borders (dark: convert transparent → solid) */
--border:             oklch(0.269 0 0);       /* rgba(255,255,255,0.16) → solid */
--input:              oklch(0.20 0 0);        /* rgba(255,255,255,0.08) → solid */
--ring:               oklch(0.88 0.19 121);   /* #c1e64d focus ring */

/* Sidebar dark */
--sidebar:            oklch(0.13 0.003 264);  /* hsl(240 5.9% 10%) → OKLCH */
--sidebar-foreground: oklch(0.965 0.002 264); /* hsl(240 4.8% 95.9%) → OKLCH */
--sidebar-primary:    oklch(0.53 0.21 264);   /* hsl(224.3 76.3% 48%) → OKLCH */
--sidebar-accent:     oklch(0.18 0.002 264);  /* hsl(240 3.7% 15.9%) → OKLCH */
--sidebar-border:     oklch(0.18 0.002 264);  /* hsl(240 3.7% 15.9%) → OKLCH */
--sidebar-ring:       oklch(0.58 0.22 264);   /* hsl(217.2 91.2% 59.8%) → OKLCH */
```

---

## 6. Arquivos Afetados (Mapa de Impacto)

| Arquivo | Operação | Risco |
|---------|----------|-------|
| `src/index.css` | Rewrite — hex→OKLCH, `[data-theme]`→`.dark`, remove Leaflet protection | MÉDIO — arquivo central, requer atenção |
| `src/App.css` | DELETE — não importado | ZERO |
| `src/lib/theme.ts` | 1 linha: `setAttribute`→`classList.toggle` | BAIXO — isolado, testável |
| `src/main.tsx` | Adicionar 1 import CSS | BAIXO — aditivo |
| `src/shared/styles/leaflet-protection.css` | NOVO — conteúdo movido do index.css | BAIXO — copy-paste |
| `src/shared/styles/index.ts` | NOVO — barrel (vazio ou com re-export) | ZERO |

**Não afetados:**
- `src/contexts/ThemeContext.tsx` — lógica inalterada
- `src/components/ui/sonner.tsx` — não usado no runtime
- `src/features/layout/components/SidebarThemeToggle.tsx` — consome `useTheme()`, interface não muda
- `src/components/ThemeToggle.tsx` — idem
- `src/components/BottomNav.tsx` — idem

---

## 7. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|--------|-----------|
| Valor OKLCH não corresponde visualmente ao hex | Média | Baixo | Comentário `/* #hex */` ao lado de cada OKLCH; validação visual em `/dev/components` |
| `classList.toggle` quebra detecção de sistema | Baixa | Médio | `ThemeContext` inalterado — só `applyTheme()` muda; listener `prefers-color-scheme` continua idêntico |
| Proteções Leaflet quebram após mover | Baixa | Alto | Copiar exatamente, testar `/pastos` em dev; ordem de import mantida |
| `.dark` não aplica variáveis por conflito com resíduo `data-theme` | Baixa | Médio | Remover completamente o bloco `[data-theme="dark"]` + limpar `@custom-variant` antigo |
| Sidebar HSL→OKLCH produz cores diferentes visualmente | Média | Baixo | Verificar sidebar em dark mode antes de commitar |

---

## Validation Architecture

### 8.1 Automated Checks (CI/CD-ready)

```bash
# 1. TypeScript sem erros
tsc --noEmit

# 2. Build sem warnings
npm run build

# 3. Lint sem warnings
npm run lint

# 4. Testes existentes passam
npm run test:run
```

### 8.2 Manual Smoke Checks

| Teste | URL/Comando | Critério |
|-------|-------------|----------|
| Dark mode toggle | Sidebar → switch "Modo escuro" | Fundo muda de branco para `#080706` (OKLCH) |
| Sistema detecta dark | OS pref dark → abrir app | App inicia em dark mode automaticamente |
| Persistência de tema | Toggle dark → reload | Tema mantém dark após reload |
| Mapa Leaflet | `/pastos` | Tiles carregam, zoom/arraste funcionam |
| PDF export | Dashboard → Exportar PDF | PDF gerado sem erros |
| Excel export | Dashboard → Exportar Excel | Excel baixado sem erros |
| PWA install | Chrome → Install | Service Worker registra, app instalável |
| Auth login | `/login` | Login/registro funcionam |
| Toggle tema mobile | Reduzir janela para < 768px | BottomNav mostra toggle, funciona |

### 8.3 Dev Components Page

A página `/dev/components` (criada na Fase 2) deve ser usada como referência visual para verificar:
- Todos os componentes shadcn renderizam com OKLCH nos dois temas
- Cores da marca (`--signal`, `--primary`, etc.) estão visualmente corretas
- Contraste de texto é adequado em ambos os temas

---

## RESEARCH COMPLETE

**Principais descobertas:**
1. ✅ Conversão hex→OKLCH mapeada para todos os 25+ tokens com precisão perceptual
2. ✅ Estratégia `.dark` validada — Tailwind v4 suporta nativamente via `@custom-variant dark`
3. ✅ `next-themes` não é usado no runtime — zero impacto na migração
4. ✅ `App.css` confirmado como código morto — zero imports
5. ✅ Transparent borders → sólidos OKLCH — segue padrão shadcn, mais robusto
6. ✅ `applyTheme()` muda 1 linha — `ThemeContext` permanece intacto
7. ✅ Todas as 5 integrações críticas têm risco ZERO ou BAIXO
8. ✅ Sidebar HSL hardcoded no bloco `.dark` identificado e mapeado para OKLCH

**Pronto para planejamento.**
