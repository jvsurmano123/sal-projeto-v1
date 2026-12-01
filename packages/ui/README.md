# @central/ui

Design system da Central Máxima: componentes visuais genéricos aprovados no Paper (botão, campo, tabela, cartão de indicador…) e o catálogo deles no Storybook, com todos os estados. Sem dados, sem rede e sem regra de negócio.

Hoje o pacote tem o **tema**, o **Storybook** e os primeiros componentes. Cada componente só entra com a prancheta aprovada no Paper (ENG-004, ENG-056) e os tokens semânticos do `DESIGN.md`.

## Componentes

| Componente                                                                                                | Arquivo                            | Nó do Paper (`noPaper`, ENG-166)                                                 |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------- |
| `Botao` (primário, secundário, perigo, texto) e `BotaoIcone` (40×40, `aria-label` obrigatório no tipo)    | `src/componentes/Botao.tsx`        | `06 · Componentes · Base/Botões`                                                 |
| `BotaoDeCampo` (72 px, largura total; desabilitado diz o que falta; "Salvando no aparelho…"; confirmação) | `src/componentes/BotaoDeCampo.tsx` | `08 · Componentes · Campo/Grade de módulos e botão grande/Botão grande de campo` |

- Cada componente exporta `noPaper`, e o `title` da história é esse mesmo caminho (conferido por `src/__tests__/componentesCentral.test.ts`).
- Variantes com `class-variance-authority` e classes juntadas por `cn()` (`src/componentes/cn.ts`), ENG-055.
- As histórias mostram hover, foco e pressionado com o `storybook-addon-pseudo-states` (`parameters.pseudo`), sem prop só para teste.

## Tema (tokens)

- `src/tema.css` é o **único arquivo com cor fixa** da Central (AGENTS.md, ENG-054, ENG-162): cores dos temas claro (`:root`) e escuro (`.dark`), status (`--status-*` e `-soft`), gráficos (`--chart-1…5`), hover do primário e do perigo (`--primary-hover`, `--destructive-hover`), raio 0 (`--raio`, que alimenta o `--radius` e toda a escala `rounded-*` do Tailwind, D-850), fontes (Newsreader 600 nos títulos e Inter no resto, D-853), escala de títulos (`text-titulo-1…3`, `text-display`), sombras (`shadow-flutuante`, `shadow-sobreposta`) e largura do conteúdo (`max-w-conteudo`).
- Exportado como `@central/ui/tema.css`; o `apps/central/src/index.css` importa o Tailwind e este tema e aponta `@source` para `packages/ui/src`, para gerar as classes dos componentes.
- Apelido com `var()` (ex.: `--ring`, `--status-syncing`) é repetido no `.dark`, para valer também dentro de um `.dark` aninhado.

## Storybook

- `pnpm ui:storybook` abre o catálogo (porta 6006); a barra de ferramentas alterna **Claro** e **Escuro** (D-402; o claro é o padrão, D-856).
- `pnpm ui:storybook:testar` roda cada história no Chromium (Vitest + Playwright) com o **axe**: qualquer violação reprova (`a11y.test = 'error'`, ENG-053). Na primeira vez, instale o navegador com `pnpm --filter @central/ui exec playwright install chromium`.
- Toda história tem as variantes `Claro` e `Escuro`, para o axe conferir o contraste nos dois temas.
- Há os **Fundamentos** (cores, status, gráficos, tipografia, raio e elevação) e os componentes, cada um com a prancheta de estados e histórias de teste (`play`) com o nome da decisão.

## Decisões

D-700, D-703, D-744, D-402, D-745, D-850 a D-853, D-855, D-856 · ADR 0010 (seção 4) · ENG-010, ENG-012, ENG-056, ENG-058, ENG-166. Telas: nenhuma ainda.

## O que pode e o que não pode importar

- Pode: arquivos do próprio pacote e as bibliotecas visuais (React, Radix, lucide, `class-variance-authority`, `clsx`, `tailwind-merge`), com versão exata (ENG-206).
- Não pode: `@central/dominio`, `@central/aplicacao`, `@central/contratos`, `@supabase/*`, `apps/*`, nem o legado `src/`.
- Quem usa a UI importa só de `@central/ui`.

## Testes

Cada componente terá teste dos estados (Vitest + Testing Library) e axe no Storybook (ENG-053, ENG-059). Os tokens são conferidos por `pnpm test:run` (`src/__tests__/temaCentral.test.ts`: valores, contraste WCAG e nenhuma cor fixa fora do tema) e as histórias pelo job `storybook` do CI. A estrutura do monorepo é conferida por `src/__tests__/monorepoCentral.test.ts`.

## Métricas e alertas

Nenhum.
