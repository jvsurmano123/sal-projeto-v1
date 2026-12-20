---
name: "Máxima Agronegócios · Central Máxima"
versao: "0.2 (onda 1, atualizada em 20/12/2026)"
fonte-de-verdade-visual: "paper.design · arquivo Central Máxima · página 01 · Design system · tokens de packages/ui/src/tema.css"
colors:
  # Claro (:root) — valores atuais de packages/ui/src/tema.css
  background: "#fafaf5"
  foreground: "#2b1f14"
  card: "#ffffff"
  popover: "#ffffff"
  primary: "#4a7c3f"
  primary-foreground: "#ffffff"
  signal: "#4a7c3f"
  success: "#3d6b35"
  secondary: "#f0ede6"
  muted: "#f0ede6"
  muted-foreground: "#6b5e4f"
  accent: "#c4943a"
  accent-foreground: "#2b1f14"   # 5,8:1 sobre o dourado
  destructive: "#a83a2a"
  destructive-foreground: "#ffffff"
  border: "#d4cec2"
  input: "#857c6d"               # 3,9:1 (WCAG 1.4.11)
  ring: "#4a7c3f"
  # Escuro (.dark)
  dark-background: "#1a1814"
  dark-foreground: "#fafaf5"
  dark-card: "#24211c"
  dark-primary: "#5c9a4a"
  dark-primary-foreground: "#1a1814"
  dark-success: "#4a8a3f"
  dark-secondary: "#24211c"
  dark-muted-foreground: "#a09888"
  dark-accent: "#c4943a"
  dark-accent-foreground: "#1a1814"
  dark-destructive: "#d4654f"
  dark-destructive-foreground: "#1a1814"  # 4,9:1 sobre o perigo
  dark-border: "#3a3630"
  dark-input: "#7a7264"                   # 3,7:1 (WCAG 1.4.11)
status:                           # Tokens implementados (--status-* em tema.css)
  ok:         { claro: ["#3d6b35", "#e6eedf"], escuro: ["#8fc47a", "#1f2a1b"] }
  warning:    { claro: ["#8a5a00", "#f7ecd2"], escuro: ["#e3b45c", "#2e2516"] }
  danger:     { claro: ["#a83a2a", "#f6e1dc"], escuro: ["#e88470", "#331d18"] }
  info:       { claro: ["#2f5d7c", "#e1eaf0"], escuro: ["#8dbadb", "#1a2530"] }
  estimated:  { claro: ["#6b5e4f", "#f0ede6"], escuro: ["#b8ad9a", "#24211c"] }
  offline:    { claro: ["#4f4a43", "#e6e3dd"], escuro: ["#c2bab0", "#2c2924"] }
  conflict:   { claro: ["#7a3b69", "#f2e4ee"], escuro: ["#d9a0ca", "#2d1d29"] }
  syncing:    "usa info + ícone girando"
charts:                           # Paleta implementada (--chart-1…5)
  claro:  ["#3d6b35", "#9a6b22", "#3f6e8c", "#8a4f7d", "#6b5e4f"]
  escuro: ["#5c9a4a", "#d1a24a", "#7fb0d0", "#c48ab8", "#b8ad9a"]
typography:
  display:   { fontFamily: "Newsreader", fontSize: 48px, fontWeight: 600, lineHeight: 52px, letterSpacing: -0.01em }
  title-1:   { fontFamily: "Newsreader", fontSize: 32px, fontWeight: 600, lineHeight: 38px }
  title-2:   { fontFamily: "Newsreader", fontSize: 24px, fontWeight: 600, lineHeight: 30px }
  title-3:   { fontFamily: "Inter", fontSize: 18px, fontWeight: 600, lineHeight: 26px }
  body:      { fontFamily: "Inter", fontSize: 16px, fontWeight: 400, lineHeight: 24px }
  body-sm:   { fontFamily: "Inter", fontSize: 14px, fontWeight: 400, lineHeight: 20px }
  label:     { fontFamily: "Inter", fontSize: 14px, fontWeight: 500, lineHeight: 20px }
  caption:   { fontFamily: "Inter", fontSize: 12px, fontWeight: 400, lineHeight: 16px }
  overline:  { fontFamily: "Inter", fontSize: 12px, fontWeight: 600, lineHeight: 16px, letterSpacing: 0.1em, textTransform: uppercase }
  number:    { fontFamily: "Inter", fontWeight: 600, fontVariantNumeric: tabular-nums }
rounded:
  default: 0px      # rounded-none (AGENTS.md)
  badge: 3px        # rounded-[3px]
  circle: 9999px    # rounded-full: avatar, switch, botão de voz, contador
spacing: { 1: 4px, 2: 8px, 3: 12px, 4: 16px, 6: 24px, 8: 32px, 12: 48px }
density:
  office: { control: 40px, table-row: 36px, text: 14px, icon: 16-20px }
  field:  { control: 56px, big-button: 72px, min-target: 48px, text: 18px, icon: 24-32px, border: "2px foreground" }
animation:
  duration-instant: 100ms
  duration-fast: 150ms
  duration-normal: 200ms
  easing-default: "cubic-bezier(0.4, 0, 0.2, 1)"
accessibility:
  wcag-target: "2.1 AA"
  min-touch-target: 44px   # 48px no campo
  focus-ring: "2px solid var(--ring), offset 2px"  # campo: 3px var(--foreground)
icons: "lucide-react"
---

# Design system · Máxima Agronegócios (Central Máxima)

> Versão 0.2 da **onda 1** (design system, atualizada em 20/12/2026). Os valores de cor, status, gráficos, sombras e raio vêm de `packages/ui/src/tema.css` (importado por `apps/central/src/index.css`) e do que foi desenhado no paper.design, no arquivo **Central Máxima**, página **01 · Design system**. Os tokens que antes estavam marcados como PROPOSTA (`--input`, `--accent-foreground`, `--destructive-foreground`, `--status-*` e `--chart-*`) já estão implementados no código; o que ainda depende de implementação está apontado no texto.
> Regras de código (tokens semânticos, sem cor fixa) estão no [`AGENTS.md`](AGENTS.md). Vocabulário obrigatório: [`GLOSSARY.md`](GLOSSARY.md).

## 1. Tema visual e atmosfera

A Central Máxima é a ferramenta de trabalho dos consultores da Máxima Agronegócios e das fazendas que eles atendem. O tom é o de um **caderno de campo técnico**: papel creme, tinta marrom, um verde-oliva de pasto e um dourado de cocho de sal. Não é um app de marketing. É uma ferramenta que o consultor usa o dia inteiro no PC e que o vaqueiro usa com uma mão, no sol, num Android barato.

A paleta tem **uma cor forte só**: o verde-oliva `--primary` (`#4a7c3f`), usado em ação principal, foco, link e "dentro da meta". O dourado `--accent` (`#c4943a`) é a segunda voz da marca e aparece pouco: avatar, botão de voz e destaque de marca. O marrom `--foreground` (`#2b1f14`) faz todo o texto. O resto é creme e branco.

A tipografia junta **Newsreader** (serifada, 600) nos títulos, com cara de relatório técnico impresso, e **Inter** em tudo o que é interface e número, sempre com algarismos tabulares nas tabelas.

A superfície é **plana e reta**: cantos de 0 px, bordas finas, quase nenhuma sombra. A profundidade vem da borda e do espaço em branco. O sinal visual é reservado para o que importa: semáforo, estimado, offline e conflito.

**Características-chave**
- Verde-oliva como única cor de ação; dourado só como acento de marca.
- Newsreader 600 nos títulos e Inter 400/500/600 no resto.
- Cantos retos (0 px); badges com 3 px; círculo só em avatar, switch, voz e contador.
- Duas densidades com os mesmos tokens: **escritório** (PC) e **campo** (celular ao sol).
- Status sempre com **cor + ícone + palavra**, nunca só cor.
- Número sem base aparece como **"sem pesagem"** ou **"≈ estimado"**, nunca inventado (D-043, D-140).

## 2. Paleta de cores e papéis

Use **sempre a classe semântica do Tailwind** (`bg-primary`, `text-foreground`, `border-border`…). O hex só aparece neste documento e em `packages/ui/src/tema.css`.

### Superfícies

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--background` | `#fafaf5` | `#1a1814` | Fundo da página |
| `--card` · `--popover` | `#ffffff` | `#24211c` | Cartão, modal, gaveta, campo, menu |
| `--secondary` · `--muted` | `#f0ede6` | `#24211c` | Faixas, cabeçalho de tabela, hover, skeleton |
| `--sidebar` | `#f0ede6` | `#1a1814` | Menu lateral do PC (S-01) |

### Texto

| Token | Claro | Escuro | Contraste |
|---|---|---|---|
| `--foreground` | `#2b1f14` | `#fafaf5` | 15.3:1 / 16.6:1 |
| `--muted-foreground` | `#6b5e4f` | `#a09888` | 6.0:1 / 6.2:1 (5.4 sobre `--secondary`) |

### Marca e ação

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--primary` = `--signal` = `--ring` | `#4a7c3f` | `#5c9a4a` | Ação principal, foco, link, "na meta". Texto verde sobre creme: 4.7:1 |
| `--primary-foreground` | `#ffffff` | `#1a1814` | Texto sobre o primário: 4.95:1 / 5.2:1 |
| `--success` | `#3d6b35` | `#4a8a3f` | Confirmação, semáforo verde |
| `--accent` | `#c4943a` | `#c4943a` | Dourado: avatar, voz, destaque. **Nunca como texto sobre creme** (2.6:1) |
| `--accent-foreground` | `#2b1f14` (5,8:1) | `#1a1814` (6,5:1) | Texto sobre o dourado |
| `--destructive` | `#a83a2a` | `#d4654f` | Perigo, erro, excluir |
| `--destructive-foreground` | `#ffffff` (6,4:1) | `#1a1814` (4,9:1) | Texto sobre o perigo |

### Bordas

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--border` | `#d4cec2` | `#3a3630` | Divisória **decorativa** (1.5:1). Não serve para delimitar controle |
| `--input` | `#857c6d` (3,9:1) | `#7a7264` (3,7:1) | Borda de campo, botão secundário, checkbox (WCAG 1.4.11) |

### Filosofia
Uma cor de ação (verde), uma cor de marca (dourado), um texto (marrom) e o resto neutro. Cor extra só para **status** (seção 2.1) e **gráficos** (seção 2.2), e sempre de uma família controlada.

### 2.1 Semântica de status (tokens `--status-*`, implementados em `tema.css`)

Oito estados. Cada um tem **uma cor, um ícone lucide e uma palavra**. O badge usa o fundo suave com o texto forte (`rounded-[3px]`). Os tokens `--status-*` e `--status-*-soft` já estão em `packages/ui/src/tema.css` (claro e escuro).

| Estado | Palavra | Ícone (lucide) | Claro: texto / fundo | Escuro: texto / fundo | Contraste (claro / escuro) |
|---|---|---|---|---|---|
| ok | Na meta | `CircleCheck` | `#3d6b35` / `#e6eedf` | `#8fc47a` / `#1f2a1b` | 5.3 / 7.4 |
| warning | Atenção | `TriangleAlert` | `#8a5a00` / `#f7ecd2` | `#e3b45c` / `#2e2516` | 5.1 / 7.9 |
| danger | Crítico | `CircleX` | `#a83a2a` / `#f6e1dc` | `#e88470` / `#331d18` | 5.1 / 6.0 |
| info | Informativo | `Info` | `#2f5d7c` / `#e1eaf0` | `#8dbadb` / `#1a2530` | 5.8 / 7.5 |
| estimated | Estimado (≈) | `Equal`/`≈` | `#6b5e4f` / `#f0ede6` + **borda tracejada** | `#b8ad9a` / `#24211c` + tracejada | 5.4 / 7.2 |
| offline | Offline | `WifiOff` | `#4f4a43` / `#e6e3dd` | `#c2bab0` / `#2c2924` | 6.9 / 7.6 |
| conflict | Conflito | `GitMerge` | `#7a3b69` / `#f2e4ee` | `#d9a0ca` / `#2d1d29` | 6.4 / 7.5 |
| syncing | Sincronizando | `RefreshCw` (girando) | = info | = info | 5.8 / 7.5 |

Regras:
- **Semáforo** do PBC, metas e saúde = ok / warning / danger. As faixas vêm do Padrão Máxima (D-151, D-154).
- **Estimado** é sempre tracejado e o número leva "≈" na frente. "Sem pesagem" é texto em `--muted-foreground`, sem número.
- **Offline não é erro**: é neutro. Erro de envio é danger e conflito é conflict (pede decisão humana, D-206).
- **Sincronizando** é o único ícone com animação infinita permitida. Com `prefers-reduced-motion`, fica parado e o texto termina em "…".

### 2.2 Paleta de gráficos (tokens `--chart-1…5`, implementados em `tema.css`)

| Série | Claro | Escuro | Papel fixo |
|---|---|---|---|
| 1 · verde | `#3d6b35` (6.0) | `#5c9a4a` (5.2) | "A fazenda", "real", oferta |
| 2 · dourado | `#9a6b22` (4.5) | `#d1a24a` (7.6) | Comparação, fora da tolerância |
| 3 · ardósia | `#3f6e8c` (5.3) | `#7fb0d0` (7.6) | Chuva, água, terceira série |
| 4 · ameixa | `#8a4f7d` (5.7) | `#c48ab8` (6.5) | Quarta série |
| 5 · terra | `#6b5e4f` (6.0) | `#b8ad9a` (8.0) | Quinta série, "outros" |

Todas têm ≥ 3:1 sobre o fundo (WCAG 1.4.11). Esta paleta já substituiu a anterior em `packages/ui/src/tema.css` (o antigo `--chart-5` era `#d4cec2`, 1,5:1, e o antigo `--chart-3` era igual ao vermelho de perigo).

Pares padrão:
- **Oferta × demanda** (planejamento alimentar): oferta = série 1 em **área** (opacidade 18%) + linha; demanda = `--foreground` em linha; déficit = faixa `--status-danger-soft` com rótulo.
- **Real × alvo** (fechamento): real = barra da série 1; alvo = linha **tracejada** em `--foreground`; fora da tolerância = barra da série 2 + rótulo com a variação ("−25%").
- **Semáforo em gráfico** (rosca de eficiência, invasoras): use as cores de status, não as séries, e escreva o valor ao lado.

## 3. Regras de tipografia

### Famílias
- **Display / títulos**: Newsreader (`font-display`), peso 600. Só em títulos ≥ 24 px.
- **Interface e leitura**: Inter (`font-body`), pesos 400, 500 e 600 (700 só para número grande no campo).
- **Números**: Inter com `font-variant-numeric: tabular-nums` (`tabular-nums`) em tabela, cartão de indicador e grade.
- Fallback: `Georgia, serif` (display) e `Arial, sans-serif` (corpo), como em `packages/ui/src/tema.css`.

### Hierarquia

| Papel | Fonte | Tamanho | Peso | Altura | Espaçamento | Uso |
|---|---|---|---|---|---|---|
| Display | Newsreader | 48 px | 600 | 52 px | −0.01em | Nome da fazenda, capa de entrega |
| Título 1 | Newsreader | 32 px | 600 | 38 px | 0 | Título de página |
| Título 2 | Newsreader | 24 px | 600 | 30 px | 0 | Título de seção, modal |
| Título 3 | Inter | 18 px | 600 | 26 px | 0 | Título de cartão, cabeçalho no campo |
| Corpo | Inter | 16 px | 400 | 24 px | 0 | Texto padrão |
| Corpo pequeno | Inter | 14 px | 400 | 20 px | 0 | Tabela densa, detalhe |
| Rótulo | Inter | 14 px | 500 | 20 px | 0 | Label de campo, botão |
| Legenda | Inter | 12 px | 400 | 16 px | 0 | Metadado. **Mínimo absoluto** |
| Sobretítulo | Inter | 12 px | 600 | 16 px | +0.1em, caixa alta | Rótulo de seção |
| Número | Inter | 14–40 px | 600–700 | 1.1 | 0 | Valor de indicador, sempre tabular |

### Princípios
- Newsreader declara, Inter explica. Nunca Newsreader em botão, rótulo ou tabela.
- Unidade junto do número, menor e em `--muted-foreground`: **182** g/cab/dia.
- O `.page-title` atual usa Inter 700. Na Central, o título de página passa a Newsreader 600 (mudança de código para a onda de implementação).
- Nada abaixo de 12 px. No campo, nada abaixo de 16 px.

## 4. Componentes

Todos os componentes estão desenhados com estados na página **01 · Design system** do Paper (pranchetas 06 a 09). Esta seção traz a regra; o desenho é a referência visual.

### 4.1 Base (prancheta 06)

**Botões** · altura 40 px (escritório) / 56 px (campo) · `rounded-none` · Inter 14 px 500 · padding 0 16 px

| Variante | Padrão | Hover | Foco | Desabilitado | Carregando |
|---|---|---|---|---|---|
| Primário | `bg-primary text-primary-foreground` | `bg-success` (verde mais escuro) | anel 2 px `ring` com 2 px de folga | opacidade 50%, `cursor-not-allowed` | spinner 16 px + verbo no gerúndio ("Publicando…"), opacidade 85% |
| Secundário | `bg-card border-input text-foreground` | `bg-secondary border-foreground` | idem | idem | idem |
| Perigo | `bg-destructive text-destructive-foreground` | 10% mais escuro | anel em `destructive` | idem | idem |
| Texto / link | `text-primary` 500 | sublinhado | anel | idem | — |
| Ícone | 40×40, `border-input`, **`aria-label` obrigatório** | `bg-secondary` | anel | idem | spinner no lugar do ícone |

**Botão grande de campo** · 72 px de altura, largura total, Inter 20 px 600. Pressionado: escala 0,98 + verde escuro. Foco: anel de 3 px em `--foreground` (visível ao sol). Desabilitado: fundo `secondary`, borda tracejada e **texto dizendo o que falta** ("Informe a quantidade"). Carregando: "Salvando no aparelho…" (nunca espera a rede). Sucesso: fundo `status-ok-soft` + "Salvo · 9 sacos" por 1,5 s.

**Campo de texto** · 40 px, `bg-card`, `border-input`, rótulo **sempre visível** acima (13–14 px 500). Foco: borda `foreground` + anel `ring`. Erro: borda 2 px `destructive` e mensagem abaixo, ligada por `aria-describedby`. Desabilitado: `bg-secondary`, opacidade 55%.

**Número com unidade** · valor alinhado à direita, tabular, e a unidade num sufixo fixo (`bg-secondary`, `text-muted-foreground`): `200 | g/cab/dia`. Valor estimado: borda tracejada e "≈".

**Seletor de data (dia da fazenda)** · mostra a data sem hora e o dia da semana ("28/11/2026 · sáb"), com a legenda "fuso da fazenda". Hoje com contorno; selecionado com `bg-primary`; dias futuros bloqueados quando o evento não pode ser no futuro (D-710, D-730).

**Seletor de mês / época** · setas ‹ › + rótulo "outubro 2026". O popover mostra os 12 meses com a **época** colorida (águas = info, seca = warning), igual à grade do PAN.

**Chip / badge** · `rounded-[3px]`, 12–13 px 500–600, padding 4 × 10. Estados de documento: Rascunho (`secondary`), Publicado vN (ok), Entregue dd/mm (info), Não enviado (contorno). **Chip de filtro**: 32 px no PC e 44 px no celular; ativo = `bg-foreground text-background` com "✕".

**Abas** (D-841) · texto 14 px; ativa = 600 + traço inferior de 2 px `primary`; hover = `bg-secondary`; foco = anel; desabilitada = 50%. Setas ← → navegam (`role="tablist"`). Com muitas abas: "Mais ▾".

**Modal** · `bg-card`, sombra "sobreposta", título em Newsreader 24 px, rodapé `bg-secondary` com ações à direita (secundária + principal). Foco preso, Esc fecha e o foco volta ao gatilho. Confirmação irreversível descreve **o impacto** ("412 garrotes saem das contas…").

**Gaveta** · detalhe sem sair da lista: à direita no PC (380–480 px) e de baixo no celular. Cabeçalho com sobretítulo + título Newsreader + fechar 32 px.

**Toast** · canto inferior, `bg-card` com faixa de 3 px à esquerda na cor do status, ícone, título 14 px 600, descrição 13 px e uma ação opcional ("Desfazer", "Tentar de novo"). `aria-live="polite"`. Offline usa o neutro: "Salvo no aparelho".

**Skeleton** · blocos `bg-secondary` com a **mesma forma** do conteúdo final; pulso de opacidade de 1,5 s, parado com reduced-motion.

### 4.2 Dados (prancheta 07)

**Cartão de indicador** · `bg-card`, borda 1 px e **faixa superior de 3 px na cor do semáforo**. Rótulo (13 px 500 muted) + badge de status, valor (32 px 600 tabular) + unidade, e linha de variação ("**−9%** vs alvo 200 do PAN"). Variantes: na meta, atenção, crítico, **estimado** (borda tracejada, "≈ 0,94 UA/ha" e a explicação "3 de 11 lotes sem pesagem") e **sem base** ("sem pesagem" + ação "Lançar pesagem →"). O cartão inteiro é clicável e abre o detalhe (D-164).

**Tabela densa** · linha de 36 px, padding 8 × 12, cabeçalho `bg-secondary` 12 px 600 com seta de ordenação, números à direita e tabulares, coluna de situação com badge, linha de total com borda superior em `foreground`. Barra acima: busca, chips de filtro, contador ("5 lotes · 2.188 cab") e **Exportar** (D-210). Hover da linha = `bg-secondary`; a linha abre a gaveta. Total com valor estimado também leva "≈".

**Grade editável categoria × mês** (base do PAN, do sanitário e das metas) · coluna fixa de categoria (nome + cabeças) e 12 meses; faixa de **épocas** acima (águas/seca). Cada célula mostra o valor (g/cab/dia) e o suplemento abaixo (10–11 px). Estados de célula: padrão; **alterada no rascunho** (`status-warning-soft` + "•"); **editando** (borda 2 px `primary`); **inválida** (borda 2 px `destructive` + fundo `danger-soft` + "acima do máx."); **linha vazia** (tracejada, com ação "Preencher a partir de…"). Barra acima: estado do documento ("Rascunho · 3 alterações", "baseado na v2"), "Copiar mês →" e "Publicar v3". Teclado: Tab/Enter navegam e colar do Excel funciona. **Celular** (D-843): uma categoria por vez, meses em lista vertical.

**Nota de saúde** (D-156, D-643) · anel de 120 px com a nota 0–100 no centro (36 px 700) na cor do semáforo, ao lado da lista de componentes (resultados, alertas, rotina, satisfação) com bolinha de status, valor e palavra. O consultor vê a nota **sem satisfação** (bolinha tracejada + "só gestor").

**Gráficos** · ver 2.2. Eixos 11 px `muted-foreground`, grade tracejada em `border`, legenda abaixo com amostra + texto. O mês em andamento usa barra vazada tracejada.

### 4.3 Campo (prancheta 08) · densidade "campo"

**Faixa de sincronização** (T-501, D-733) · altura mínima 48 px, **fixa no topo de toda tela de campo** abaixo do cabeçalho, fundo suave do status + traço inferior de 2 px + ícone + texto 16 px 600. Estados: Tudo enviado (ok, "há 4 min"); Enviando 3 de 12… (syncing); Sem sinal · 12 no aparelho (offline, com hora); 2 com problema · ver (danger); 1 conflito enviado para revisão (conflict); e o **aviso forte** após X dias sem enviar (D-209): bloco `bg-destructive` com texto claro e instrução ("Leve o celular até o Wi-Fi da sede hoje."). Tocar abre T-592.

**Tile da grade de módulos** (T-500, D-842) · grade responsiva: **2 colunas abaixo de 380 px** (cobre 320 e 360 px; tile fluido com cerca de 140 px em 320 px e 160 px em 360 px) e **3 colunas a partir de 380 px** (tile fluido; cerca de 110–112 px de largura em 380–384 px), sempre com altura mínima de 112 px, vão de 8 px e margem lateral de 16 px. Borda 2 px `foreground`, ícone lucide de 32 px + rótulo de 16 px 600 com padding lateral de 8 px e até 2 linhas (sem truncar). Contador circular no canto com texto de **16 px** (âmbar = a fazer, vermelho = atrasado). Pressionado = `bg-secondary`; foco = anel verde de 3 px; indisponível offline = tracejado + "só online" em 16 px (ex.: POP e "Como fazer", D-603). **Sincronizar** e **Como fazer** ficam fora da grade, como ações largas de largura total (≥ 56 px de altura). Módulo sem permissão **não aparece** (D-058).

**Botão de voz + gravação** (T-590, D-655, D-656) · repouso: círculo dourado de 56–64 px com `Mic`. Gravando: círculo `destructive` com quadrado de parar, anel suave, "Gravando · 0:07", onda e a transcrição parcial em itálico. Sem sinal: "Áudio guardado. Sem sinal: vira rascunho quando conectar." (offline). Rascunho pronto: bloco info "Rascunho preenchido pela voz · confira" + **Confirmar** / **Corrigir**. Nada entra sem confirmação.

**Captura de foto** (D-729) · botão tracejado "Tirar foto" de 104 px + miniaturas com selo de estado (enviada, na fila, falhou · tentar), legenda com local, coordenadas, precisão, data/hora e tamanho comprimido ("1600 px · 340 KB"), faixa "2 fotos aguardando · só no Wi-Fi · Enviar agora" e aviso de espaço ("82% cheio").

### 4.4 Paridade com o app atual (prancheta 09, D-844)

Componentes que as telas de hoje exigem. Cada um mantém **as mesmas informações e ações** do componente atual:

| Componente | Hoje (`src/features/…`) | O que se mantém | O que muda |
|---|---|---|---|
| Assistente em etapas | `transfers/TransferStepper` | Etapas Origem → Destino → Revisão (→ Resultado), dica da etapa em `aria-live`, `aria-current="step"` | Círculos numerados, linha de progresso e aviso de pasto vedado (D-331) dentro do fluxo |
| Contador de pendências | `pendencias/ContadorPendencias` | "N aguardando envio · N com problema", link "Ver pendências", some quando zerado, `role="status"`, aviso "Muitos lançamentos acumulados…" | No campo, vive dentro da faixa T-501 |
| Status do cache | `field/CacheStatus` | online/offline, pendentes, falhas, forçar envio | Absorvido pela faixa de sincronização |
| Seletor de retiro / lote | `field/RetiroSelector`, `field/LotSelector` | Alvos por retiro, status do lote (enviado / salvo aguardando / falha), sacos ou kg, aviso de capataz sem retiro | "Salvo · aguardando envio" passa do dourado para o neutro offline; "sem plano" quando faltar PAN |
| Barra de progresso da rota | `field/RouteProgress` | % e "N de M" | Barra empilhada: enviados × no aparelho × faltam |
| Painel de lançamento retroativo | `field/RetroactivePanel` | Só admin, switch, data até hoje | Atenção (âmbar) em vez de perigo; rótulo "Dia da fazenda em que aconteceu" |
| Cartão de lote com marca | `herd/LotCard` + `MarcaDoLote` | Nome, pasto, cabeças, criado em, demanda 7 d, suplemento, editar/excluir; selo único com prioridade Com problema > Reversão pendente > Não enviado | Selos com as cores de status (danger / conflict / offline) |
| Painel de exportação | `reports/ExportPanel` | Auditoria (PDF), Desvios (PDF), Planilha (XLSX); desabilitado sem registros; indicador de "gerando" | Descrição de cada saída e período no rótulo |
| Gráfico de rosca | `pastures/AreaEfficiencyDonut` | % efetiva/total, Boa/Média/Baixa, legenda em ha | Cor do semáforo; "restante" neutro com borda |
| Gráfico cruzado | `pastures/WeedInfestationCrossChart` | Nível médio 0–5 por perfil, nº de pastos, clique abre a lista com nível e Alta/Média/Baixa | Cor por nível (status) e valor escrito ao lado |

### Estados que toda tela precisa ter
Carregando (skeleton) · vazio (com ação para resolver) · offline (o que funciona e o que não) · erro (com caminho de saída) · sem permissão.

## 5. Layout

### Espaçamento (base 4 px)

| Token | Valor | Uso |
|---|---|---|
| 1 | 4 px | Ícone ↔ texto curto |
| 2 | 8 px | Dentro do componente, entre chips |
| 3 | 12 px | Padding de célula densa |
| 4 | 16 px | Padding de cartão no campo, margem lateral no celular |
| 6 | 24 px | Padding de cartão no PC, entre grupos |
| 8 | 32 px | Entre seções |
| 12 | 48 px | Topo de página no PC |

### Grade e cascas
- **PC** (S-01): menu lateral recolhível + conteúdo com largura máxima de 1440 px; a página do cliente tem abas (D-841) e seletor de fazenda no topo.
- **Celular** (S-02, S-03): barra inferior com 4–5 atalhos + "Mais" (D-840).
- **Campo** (S-04): faixa de sincronização + grade de módulos; uma tarefa por tela.
- Prefira informação direto na superfície a caixas dentro de caixas.

### Raio de borda (implementado)
Segue o **`AGENTS.md`**: `rounded-none` em tudo; `rounded-[3px]` em badge e chip; `rounded-full` só em avatar, switch, botão de voz e contador.
**Resolvido no código:** `packages/ui/src/tema.css` define `--raio: 0px`, e `--radius` e `--radius-xs` até `--radius-4xl` apontam todos para `var(--raio)`. `apps/central/src/index.css` só importa `@central/ui/tema.css`, então `rounded-md/lg/xl` também resultam em 0 px na Central. O legado em `src/` continua fora do design system novo até a virada.

## 6. Profundidade e elevação

| Nível | Tratamento | Uso |
|---|---|---|
| Plano | Sem sombra, borda 1 px `border` | Cartões, tabelas, seções (padrão) |
| Flutuante | `0 1px 3px rgba(43,31,20,.12), 0 0 0 1px rgba(43,31,20,.08)` | Menu, popover, calendário, toast |
| Sobreposto | `0 8px 24px rgba(43,31,20,.16), 0 0 0 1px rgba(43,31,20,.08)` + véu `rgba(43,31,20,.45)` | Modal, gaveta |
| Foco | Anel 2 px `ring`, folga 2 px (campo: 3 px `foreground`) | Todo elemento interativo |

Sombra sempre na cor do marrom da marca, nunca colorida. No escuro, a sombra quase some e a borda faz o trabalho.

## 7. Faça e não faça

**Faça**
- Use `bg-primary` só para a **ação principal** de cada área (uma por tela).
- Mostre o status com cor + ícone + palavra.
- Marque número estimado com "≈" e borda tracejada; sem base, escreva "sem pesagem".
- Use números tabulares e alinhados à direita em tabela e grade.
- Use o vocabulário do glossário: **Distribuição** (cocho) × **Entrega** (produto de consultoria), Evento, Dia da fazenda, Lote, Retiro…
- Desenhe cada tela nas duas densidades quando ela existir no PC e no campo.

**Não faça**
- Não use hex, `bg-[#…]`, `text-green-500` e afins (ver `AGENTS.md`).
- Não arredonde botão, campo ou cartão (`rounded-md/lg/xl`).
- Não use o dourado como cor de texto sobre fundo claro, nem texto branco sobre o dourado.
- Não use `--border` para delimitar campo ou botão: use `--input`.
- Não use vermelho para "offline" ou "aguardando envio": offline é neutro.
- Não use Newsreader abaixo de 24 px, nem texto abaixo de 12 px (16 px no campo).
- Não esconda ação atrás de hover no campo (não existe hover no toque).

## 8. Responsivo

| Faixa | Largura | Mudança |
|---|---|---|
| Celular | < 640 px | Barra inferior, uma coluna, gavetas de baixo, grade do PAN por categoria |
| Tablet | 640–1024 px | Duas colunas, menu lateral recolhido |
| PC | ≥ 1024 px | Menu lateral, tabelas densas, gaveta lateral |
| PC largo | ≥ 1440 px | Conteúdo limitado a 1440 px, gráficos lado a lado |

O breakpoint `md` (768 px) já é usado em `.page-header` em `src/index.css`. Densidade **campo** não depende da largura: é ligada pela casca S-04 (`data-density="field"`), mesmo num tablet.

### Grade do campo (T-500)
- **Abaixo de 380 px** (320 e 360 px): **2 colunas**; tile com altura mínima de 112 px, largura fluida (cerca de 140 px em 320 px e 160 px em 360 px) e rótulo de até 2 linhas.
- **A partir de 380 px**: **3 colunas**; tile com altura mínima de 112 px e largura fluida (cerca de 110–112 px em 380–384 px, crescendo com a tela).
- Utilitários ("Sincronizar" e "Como fazer") ficam fora da grade, em ações largas (≥ 56 px); "Como fazer" fica tracejado com "só online" quando o aparelho está sem sinal.

### Alvos de toque
- Mínimo 44 × 44 px em qualquer tela de toque; **48 px** no campo, com 8 px entre alvos.
- Botão principal do campo: 72 px de altura, largura total.

## 9. Acessibilidade (WCAG 2.1 AA, D-745)

### Contraste medido (texto / fundo)

| Par | Claro | Escuro | |
|---|---|---|---|
| Texto / fundo | 15.3 | 16.6 | AAA |
| Texto secundário / fundo | 6.0 | 6.2 | AA |
| Primário (texto) / fundo | 4.7 | 5.2 | AA |
| Texto sobre o primário | 4.95 | 5.2 | AA |
| Texto sobre o dourado | 5,8 | 6,5 | AA |
| Texto sobre o perigo | 6,4 | 4,9 | AA |
| Borda de campo (1.4.11) | 3,9 (`--input` `#857c6d`) | 3,7 (`--input` `#7a7264`) | AA (≥ 3:1) |
| Status (8 estados) | 5.1 a 6.9 | 6.0 a 7.9 | AA |
| Séries de gráfico vs fundo | 4.5 a 6.0 | 5.2 a 8.0 | ≥ 3:1 |

### Foco e teclado
- `:focus-visible` com anel de 2 px `ring` e folga de 2 px; no campo, 3 px em `foreground`.
- Link "Pular para o conteúdo" no início; foco preso em modal e gaveta; Esc fecha; o foco volta ao gatilho.
- Abas e grade navegam por setas; a grade do PAN aceita Tab/Enter e colar.

### Semântica
- `<button>` para ação e `<a>` para navegação; tabelas com `<th scope>`.
- Rótulo visível em todo campo; erro com `aria-describedby`.
- Faixa de sincronização e contador de pendências com `role="status"` e `aria-live="polite"`.
- Ícone decorativo com `aria-hidden="true"`; botão só de ícone com `aria-label`.
- Estado nunca só por cor (o semáforo sempre tem a palavra).

### Sol do campo
No campo: texto secundário vira `--foreground` (o cinza some ao sol), bordas de 2 px, texto ≥ 16 px, números ≥ 24 px e nenhuma informação só em cor clara.

## 10. Movimento

Leve por regra (Android de entrada, D-743).

| Token | Valor | Uso |
|---|---|---|
| instant | 100 ms | Cor, opacidade, foco |
| fast | 150 ms | Hover, pressionado |
| normal | 200 ms | Abrir menu, gaveta, toast |

- Easing padrão `cubic-bezier(0.4, 0, 0.2, 1)`.
- A classe `.reveal` (fadeIn de 0,3 s) atual fica só para conteúdo carregado depois, nunca acima da dobra.
- Loop infinito só no ícone de sincronizando e no spinner.
- Com `prefers-reduced-motion: reduce`: sem transição, ícones parados.

## 11. Ícones

- Biblioteca: **`lucide-react`** (já no projeto), traço padrão de 2 px.
- Tamanhos: 16 px (tabela, badge), 20 px (com texto), 24 px (isolado, campo), 32 px (grade de módulos).
- Cor herdada do texto (`currentColor`).
- Mapa de domínio: Distribuição `Truck` · Batida `CookingPot` · Estoque `Package` · Rebanho `UsersRound` · Pasto `Sprout` · Sanitário `Syringe` · Tratos `Tractor` · Ações `ListChecks` · POP `BookOpen` · Voz `Mic` · Foto `Camera` · Offline `WifiOff` · Sincronizando `RefreshCw` · Conflito `GitMerge` · Enviar `CloudUpload` · Data `Calendar`.
- Ícone sozinho sempre com `aria-label`; nunca emoji como ícone.

## 12. Formulários

| Estado | Borda | Fundo | Observação |
|---|---|---|---|
| Padrão | 1 px `input` | `card` | Rótulo acima, sempre visível |
| Foco | 1 px `foreground` + anel `ring` | `card` | |
| Erro | 2 px `destructive` | `card` | Mensagem abaixo, 13–14 px `destructive`, `aria-describedby` |
| Desabilitado | 1 px `border` | `secondary` | Opacidade 55% |
| Estimado / sugerido | 1 px **tracejada** `muted-foreground` | `secondary` | Valor com "≈" |
| Preenchido por voz | 3 px à esquerda `status-info` | `status-info-soft` | "Preenchido pela voz · confira" |

- Validar na saída do campo (blur), não a cada tecla.
- Mensagem de erro diz como resolver ("Acima da tolerância (máx. 600 g/cab/dia).").
- Todo formulário de campo tem botão de voz (D-655).
- **Salvar ≠ Publicar** (glossário): "Salvar rascunho" é secundário; "Publicar vN" é primário.

## 13. Carregamento, vazio e erro

- **Skeleton** com a forma do conteúdo, em `bg-secondary`; pulso de 1,5 s.
- **Vazio**: título em Newsreader 24 px, frase curta em `muted-foreground` e **uma ação** que resolve ("Preencher a partir de Garrote", "Lançar pesagem").
- **Offline**: diz o que funciona ("pode lançar normalmente") e o que não ("POP só online").
- **Erro**: o que aconteceu + caminho de saída ("Tentar de novo"); no campo, nunca perde o que foi digitado.
- **Sem permissão**: o módulo não aparece; se a pessoa chegar por link, a tela explica e oferece voltar.

## 14. Modo escuro (D-402)

Segue o aparelho (`prefers-color-scheme`) com opção manual (classe `.dark` em `<html>`, já suportada por `@custom-variant dark` em `packages/ui/src/tema.css`).

| Token | Claro | Escuro |
|---|---|---|
| `--background` | `#fafaf5` | `#1a1814` |
| `--card` | `#ffffff` | `#24211c` |
| `--foreground` | `#2b1f14` | `#fafaf5` |
| `--muted-foreground` | `#6b5e4f` | `#a09888` |
| `--border` | `#d4cec2` | `#3a3630` |
| `--input` | `#857c6d` | `#7a7264` |
| `--primary` | `#4a7c3f` | `#5c9a4a` |
| `--primary-foreground` | `#ffffff` | `#1a1814` |
| `--accent` | `#c4943a` | `#c4943a` |
| `--destructive` | `#a83a2a` | `#d4654f` |

Regras: o dourado não muda; o verde clareia; texto sobre verde e sobre vermelho vira escuro; status e gráficos têm a sua versão escura (seções 2.1 e 2.2); a sombra some e a borda faz a separação. No campo, o escuro é opção do usuário, mas o padrão ao sol é o claro.

## 15. Guia para agentes

### Referência rápida
- Ação principal: `bg-primary text-primary-foreground` (verde-oliva).
- Texto: `text-foreground`; secundário: `text-muted-foreground`.
- Fundo: `bg-background`; cartão: `bg-card`; faixa: `bg-secondary`.
- Borda decorativa: `border-border`; borda de controle: `border-input`.
- Perigo: `bg-destructive` / `text-destructive`.
- Status: `--status-{ok|warning|danger|info|estimated|offline|conflict|syncing}` e `-soft` (tokens implementados em `tema.css`).
- Gráficos: `--chart-1` a `--chart-5` (tokens implementados em `tema.css`).
- Títulos: `font-display` 600; resto: `font-body`.
- Raio: `rounded-none`; badge: `rounded-[3px]`; círculo: `rounded-full`.

### Exemplos de pedido
> "Crie um cartão de indicador: `bg-card border border-border` com faixa superior de 3 px na cor do status; rótulo `text-sm font-medium text-muted-foreground`; valor `text-3xl font-semibold tabular-nums text-foreground` + unidade `text-sm text-muted-foreground`; badge de status `rounded-[3px]` com fundo `-soft` e texto forte; o cartão inteiro é um link para o detalhe."

> "Crie a faixa de sincronização do campo: fixa no topo, altura mínima 48 px, fundo do status suave, borda inferior de 2 px na cor do status, ícone lucide de 20 px e texto 16 px 600; `role="status"`; tocar abre a fila (T-592)."

> "Crie a grade do PAN: tabela com coluna de categoria fixa e 12 meses, faixa de épocas acima, células com valor tabular e suplemento abaixo, estados alterado / editando / inválido / vazio; no celular, uma categoria por vez."

### Checklist antes de entregar uma tela
1. Só tokens semânticos (sem hex, sem cores do Tailwind cru).
2. Cantos retos; badge 3 px.
3. Duas densidades quando a tela existe no PC e no campo.
4. Estados: carregando, vazio, offline, erro, sem permissão.
5. Número sem base = "sem pesagem" / "≈ estimado".
6. Vocabulário do `GLOSSARY.md`.
7. Contraste AA nos dois temas e alvos ≥ 44 px (48 no campo).
8. Nada do app atual some (inventário, seção 11, D-844).
9. Logos e ícones são os arquivos originais da Máxima (seção 16, D-859).

## 16. Marca e logos (D-859)

Logos, favicon e ícones são **sempre os arquivos originais da Máxima**. Nunca redesenhe, recolora fora dos tokens, distorça, aplique efeito ou troque o logo por texto digitado. Referência visual: prancheta **10 · Marca** no Paper.

### Arquivos

| Arquivo | O que é | Onde usar | Como inserir |
|---|---|---|---|
| `src/assets/logo.svg` (mesmo desenho de `src/components/Logo.tsx`) | **Logo principal** horizontal "MÁXIMA AGRONEGÓCIOS", vetor | Menu lateral aberto, cabeçalho, login, capas, PDFs | SVG inline ou o componente `Logo`; as cores vêm dos tokens `--foreground` (texto), `--accent` (barra de "AGRO" e acento do "Á") e `--signal` (folhas), por isso funciona nos dois temas |
| `public/SUBLOGO PNG 2.png` | **Selo circular**: anel marrom com o nome, "M" creme e folha verde; miolo transparente | Ícone do app, tela de carregamento, menu recolhido, avatar da organização, PDFs | PNG; em espaço pequeno, sobre `--foreground` ou `--primary` |
| `src/assets/logo-m.png` | **Símbolo "M" com folha**, creme, fundo transparente, 2000 px (desenho ocupa ~30% do quadro) | Favicon, espaços pequenos, marca d'água discreta | PNG recortado na margem transparente, **sempre sobre fundo escuro** (`--foreground` ou `--primary`) |
| `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/apple-touch-icon.png` | Ícones do app (manifest PWA e iOS) | Tela inicial do Android e do iPhone | Hoje são cópias do selo em 1086 px (ver pendências) |

### Área de proteção e tamanhos mínimos
- **Proteção:** `x` = altura da barra dourada de "AGRO" (≈ 30% da altura do logo) em volta de todo o logo. No selo e no símbolo, `x` = 15% do diâmetro/largura. Nada entra nessa margem.
- **Mínimos:** logo 120 px de largura na tela (30 mm impresso); selo 32 px (o nome do anel só é legível a partir de 64 px); símbolo "M" 16 px, recortado e sobre fundo escuro. Abaixo do mínimo, troque pela peça menor: logo → selo → símbolo.

### Usos
- ✓ Arquivo original com a proporção mantida, sobre `--background` ou `--card`.
- ✓ No tema escuro, o mesmo `logo.svg` com os tokens do escuro.
- ✓ Selo em avatar, menu recolhido e carregamento.
- ✕ Distorcer, achatar ou girar.
- ✕ Recolorir com cores fora dos tokens, ou usar degradê, sombra e contorno.
- ✕ Usar a versão clara (texto marrom) sobre fundo escuro.
- ✕ Trocar o logo por "Máxima" digitado.
- ✕ Usar o símbolo "M" creme sobre fundo claro.

### Favicon e ícones do app

| Peça | Proposta | Situação hoje |
|---|---|---|
| Favicon (16/32/48 px) | Símbolo "M" (`logo-m.png`) recortado na margem, sobre quadrado `--foreground` | O `index.html` usa o logo horizontal (`src/assets/logo.svg`), ilegível em 16 px |
| `public/favicon.svg` | **Não usar.** É o ícone roxo padrão do **Vite**, não da Máxima | Ainda está no `includeAssets` do PWA (`vite.config.ts`); trocar na implementação |
| PWA 192 | Selo em 192 × 192 de verdade, sobre `--foreground` | Arquivo de 1086 px |
| PWA 512 (maskable) | Selo com 80% do quadro sobre `--foreground` (zona segura) | O selo vai até a borda e a máscara corta o nome do anel |
| Apple (180 × 180) | `apple-touch-icon.png` com fundo `--foreground` (o iOS pinta o transparente de preto) | O `index.html` aponta para `pwa-192x192.png` |

A troca dos arquivos é da onda de implementação: o design system só define a regra.
