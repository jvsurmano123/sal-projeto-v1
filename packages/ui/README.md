# @central/ui

Design system da Central Máxima: componentes visuais genéricos aprovados no Paper (botão, campo, tabela, cartão de indicador…) e o catálogo deles no Storybook, com todos os estados. Sem dados, sem rede e sem regra de negócio.

Hoje o pacote tem o **tema**, o **Storybook** e os componentes do consultor no PC (Núcleo · 15 dias, D-910): **selo de status**, **botões** (`Botao`, `BotaoIcone`, `BotaoDeCampo`), **cartão de indicador**, **tabela densa**, **abas**, **barra do documento** e **campos** (`CampoDeTexto`, `NumeroComUnidade`). Cada componente só entra com a prancheta aprovada no Paper (ENG-004, ENG-056) e os tokens semânticos do `DESIGN.md`.

## Componentes

| Componente                                                                                                | Nó do Paper (`noPaper`)                                                          | Decisões                                 |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------- |
| `SeloDeStatus`                                                                                            | `01 · Design system/03 · Semântica de status`                                    | D-206, D-852, D-857 · DESIGN.md 2.1      |
| `Botao` (primário, secundário, perigo, texto) e `BotaoIcone` (40×40, `aria-label` obrigatório no tipo)    | `06 · Componentes · Base/Botões`                                                 | D-745, D-850, D-855 · DESIGN.md 4.1      |
| `BotaoDeCampo` (72 px, largura total; desabilitado diz o que falta; "Salvando no aparelho…"; confirmação) | `08 · Componentes · Campo/Grade de módulos e botão grande/Botão grande de campo` | D-745, D-855 · DESIGN.md 4.1             |
| `CartaoDeIndicador`                                                                                       | `01 · Design system/07 · Componentes · Dados/Cartões de indicador`               | D-043, D-140, D-164 · DESIGN.md 4.2      |
| `TabelaDensa`                                                                                             | `01 · Design system/07 · Componentes · Dados/Tabela densa`                       | D-210 · DESIGN.md 4.2                    |
| `Abas`                                                                                                    | `01 · Design system/06 · Componentes · Base/Abas`                                | D-841 · DESIGN.md 4.1                    |
| `BarraDoDocumento`                                                                                        | `05 · Cliente · Visão, Rebanho e Nutrição/T-290 · Barra do documento (PAN)`      | D-170, T-290 · DESIGN.md 4.2             |
| `CampoDeTexto` e `NumeroComUnidade` (40 px; rótulo acima; foco, erro, estimado e desabilitado)            | `06 · Componentes · Base/Campos`                                                 | D-043, D-140, D-745 · DESIGN.md 4.1 e 12 |

- `SeloDeStatus` mostra um dos oito estados (`ok`, `warning`, `danger`, `info`, `estimated`, `offline`, `conflict`, `syncing`) com cor, ícone do lucide e palavra. A palavra pode ser trocada (ex.: "Aguardando envio" no estado `offline`, D-857). Só o `syncing` gira; com `prefers-reduced-motion` ele fica parado e a palavra termina em "…".
- `CartaoDeIndicador` é um link inteiro para o detalhe (D-164). Com semáforo (`ok`, `warning`, `danger`) tem a faixa superior de 3 px e o selo na cor do status, o valor tabular com a unidade e a variação colorida. `estimated` tem borda tracejada e o "≈" na frente do número; `sem-base` escreve "sem pesagem" e a ação que resolve, sem número (D-043, D-140). `EsqueletoDoCartaoDeIndicador` é o carregando.
- `TabelaDensa` recebe as colunas (`texto` ou `numero`, com `ordenarPor` opcional), as linhas, a busca e o contador; a primeira coluna é o cabeçalho da linha. Linha de 36 px, cabeçalho `bg-secondary` com ordenação por clique (`aria-sort`), números à direita e tabulares, linha de total com borda em `foreground`, busca sem acento e sem maiúscula, vazio e `situacao="carregando"` com esqueleto. Ações da barra (ex.: Exportar, D-210) entram por `acoes`.
- `Abas` segue o padrão de abas do WAI-ARIA: `role="tablist"`, só a aba ativa no Tab, setas ← → (dão a volta e pulam a desabilitada), Home e End (D-841). A ativa tem traço de 2 px `primary`; o anel de foco fica por dentro da aba.
- `BarraDoDocumento` mostra o documento, "Rascunho · N alterações", "baseado na vN" com o detalhe e quem está editando, e os botões **Salvar rascunho** (secundário) e **Publicar vN+1** (principal). Em `acaoEmAndamento` o botão mostra spinner e "Salvando…"/"Publicando…" e os dois ficam travados; com `motivoParaNaoPublicar`, o Publicar fica desabilitado e descrito pelo motivo.
- Cada componente exporta `noPaper` (ENG-166). O Storybook só aceita `title` literal, então a história repete o texto e um teste confere que o `title` é igual ao `noPaper` (o do componente e `src/__tests__/componentesCentral.test.ts`, para todos).
- Variantes dos botões com `class-variance-authority` e classes juntadas por `cn()` (`src/componentes/cn.ts`), ENG-055.
- Os campos têm o rótulo sempre visível acima (`<label for>`), 40 px e borda `--input`. Foco: borda `foreground` e anel de 2 px `ring`. Erro (`erro="…"`): borda de 2 px `destructive`, `aria-invalid` e a mensagem abaixo ligada por `aria-describedby` (somada à descrição que quem usa já passar). Desabilitado: fundo `secondary`, borda `border` e opacidade de 55%.
- `NumeroComUnidade` é um campo de texto com `inputMode="decimal"` (o número é digitado em pt-BR, ex.: "2.000" ou "0,75"; quem usa converte e valida na saída do campo). O valor fica à direita e tabular, a unidade é um sufixo fixo e entra na descrição acessível. `estimado` desenha a borda tracejada, o fundo `secondary` e o "≈" na frente do número, e o leitor de tela ouve "Valor estimado" (D-043, D-140).
- `cn()` conhece os tamanhos de texto do tema (`text-rotulo`, `text-titulo-1…3`, `text-display`), para o `tailwind-merge` não confundir tamanho com cor.
- As histórias dos botões mostram hover, foco e pressionado com o `storybook-addon-pseudo-states` (`parameters.pseudo`), sem prop só para teste, e testam o comportamento nas funções `play`.

## Tema (tokens)

- `src/tema.css` é o **único arquivo com cor fixa** da Central (AGENTS.md, ENG-054, ENG-162): cores dos temas claro (`:root`) e escuro (`.dark`), status (`--status-*` e `-soft`), gráficos (`--chart-1…5`), hover do primário e do perigo (`--primary-hover`, `--destructive-hover`), raio 0 (`--raio`, que alimenta o `--radius` e toda a escala `rounded-*` do Tailwind, D-850), fontes (Newsreader 600 nos títulos e Inter no resto, D-853), escala de títulos (`text-titulo-1…3`, `text-display`) e o rótulo de campo (`text-rotulo`, 13/16 px), sombras (`shadow-flutuante`, `shadow-sobreposta`) e largura do conteúdo (`max-w-conteudo`).
- Exportado como `@central/ui/tema.css`; o `apps/central/src/index.css` importa o Tailwind e este tema e aponta `@source` para `packages/ui/src`, para gerar as classes dos componentes.
- Apelido com `var()` (ex.: `--ring`, `--status-syncing`) é repetido no `.dark`, para valer também dentro de um `.dark` aninhado.

## Storybook

- `pnpm ui:storybook` abre o catálogo (porta 6006); a barra de ferramentas alterna **Claro** e **Escuro** (D-402; o claro é o padrão, D-856).
- `pnpm ui:storybook:testar` roda cada história no Chromium (Vitest + Playwright) com o **axe**: qualquer violação reprova (`a11y.test = 'error'`, ENG-053). Na primeira vez, instale o navegador com `pnpm --filter @central/ui exec playwright install chromium`.
- Toda história tem as variantes `Claro` e `Escuro`, para o axe conferir o contraste nos dois temas.
- Há os **Fundamentos** (cores, status, gráficos, tipografia, raio e elevação) e os componentes, com o título igual ao caminho no Paper.

## Decisões

D-043, D-140, D-700, D-703, D-744, D-402, D-745, D-850 a D-853, D-855, D-856, D-857 · ADR 0010 (seção 4) · ENG-010, ENG-012, ENG-056, ENG-058, ENG-166. Telas: nenhuma ainda.

## O que pode e o que não pode importar

- Pode: arquivos do próprio pacote e as bibliotecas visuais (React, Radix, lucide), com versão exata (ENG-206). Hoje: `lucide-react` 1.8.0, `class-variance-authority` 0.7.1, `clsx` 2.1.1 e `tailwind-merge` 3.6.0.
- Não pode: `@central/dominio`, `@central/aplicacao`, `@central/contratos`, `@supabase/*`, `apps/*`, nem o legado `src/`.
- Quem usa a UI importa só de `@central/ui`.

## Testes

Cada componente tem teste dos estados (Vitest + Testing Library, `src/**/*.test.tsx`; ajudantes em `src/testes/`) rodando no Chromium com o CSS real do tema, para conferir cor, raio e animação calculados pelo navegador, e axe no Storybook (ENG-053, ENG-059). `pnpm ui:storybook:testar` roda os dois projetos do Vitest: `storybook` (histórias com axe) e `componentes` (testes dos componentes). Os tokens são conferidos por `pnpm test:run` (`src/__tests__/temaCentral.test.ts`: valores, contraste WCAG e nenhuma cor fixa fora do tema) e as histórias pelo job `storybook` do CI. A estrutura do monorepo é conferida por `src/__tests__/monorepoCentral.test.ts`.

## Métricas e alertas

Nenhum.
