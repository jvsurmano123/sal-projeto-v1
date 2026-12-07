# CI · como o pipeline roda e o que bloqueia

Fonte da verdade: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). O passo comum de preparo (pnpm, Node 22 com cache e `pnpm install --frozen-lockfile`) está em [`.github/actions/preparo`](../../.github/actions/preparo/action.yml). Ele é usado pelos jobs que instalam dependências com pnpm; não por `mudancas` nem `edge-functions` (que não usam Node/pnpm), e não pelo `banco`, que mantém o `pnpm install` explícito porque um teste de contrato do CI confere a ordem `install → banco:subir → banco:testar → banco:tipos:conferir → banco:derrubar`.

## Onde cada job roda

O repositório é **público**, então todos os jobs rodam em `ubuntu-24.04`, em paralelo e sem custo de minutos. Pinned em 24.04 porque o `ubuntu-latest` já aponta para 26.04 e o Playwright 1.59.1 não instala o Chromium lá (`Playwright does not support chromium on ubuntu26.04-x64`).

O `banco` também roda no hosted: o runner `[self-hosted, vps-central]` está **offline**, e o `ubuntu-24.04` tem Docker para o Supabase local dentro do limite de 10 min do contrato (ENG-121, `supabaseLocalEnxuto.test.ts`).

PR de fork exige aprovação para todo colaborador externo (configurado em 07/12). Mesmo assim, voltar para o runner self-hosted só para jobs que não rodam PR de fork: a VPS guarda os worktrees, os agentes e os `.env`.

Os dois workflows de produção também saíram da VPS (#463): [`migrations-nucleo-producao.yml`](../../.github/workflows/migrations-nucleo-producao.yml) e [`fumaca-central.yml`](../../.github/workflows/fumaca-central.yml) rodam em `ubuntu-24.04`. O environment `producao` existe e exige aprovação do dono, só a partir da `main`; os segredos de produção (`PRODUCAO_BANCO_URL` etc.) ainda não foram cadastrados e vão no environment, nunca no repositório. Enquanto não estiverem, os dois workflows de produção recusam ou falham e **não devem ser disparados**. A migration só roda na `main`, por `workflow_dispatch`, e o padrão é `plano` (somente leitura); `aplicar` é decisão do dono.

| Job | Runner | Quando | O que roda | Bloqueante |
| --- | --- | --- | --- | --- |
| `mudancas` | `ubuntu-24.04` | sempre | `dorny/paths-filter` | calcula o que mudou |
| `qualidade` | `ubuntu-24.04` | sempre, depois de `mudancas` | comentários (ENG-199), `lint:central`, `formatar:conferir`, `tsc -b` | sim, **menos** o `pnpm lint` do legado, que é informativo (D-735) |
| `testes` | `ubuntu-24.04` | sempre, depois de `mudancas` | suíte do legado com cobertura (limites em `vitest.config.ts`) | sim |
| `testes-pacotes` | `ubuntu-24.04` | sempre, depois de `mudancas` | `@central/dominio` ≥ 90% (D-734), aplicação e `@central/app` | sim |
| `build` | `ubuntu-24.04` | sempre, depois de `mudancas` | build do app atual, sem biblioteca pesada no início (ENG-186), build do PWA da Central | sim |
| `tamanho` | `ubuntu-24.04` | depois de `build`, mesmo se ele falhar | JS inicial da Central ≤ 250 KB comprimido (D-743, ENG-185) | sim |
| `arquitetura` | `ubuntu-24.04` | push, ou PR que toque `packages/`, `apps/central/`, `supabase/functions/` ou o CI | `pnpm arquitetura` (ADR 0010) | sim |
| `edge-functions` | `ubuntu-24.04` | PR com mudança em `packages/`, `supabase/functions/` ou no CI | `deno task verificar`, `deno task testar` | sim |
| `central-pwa` | `ubuntu-24.04` | PR com mudança em `packages/`, `apps/central/` ou no CI | E2E do PWA (Chromium com `--with-deps`) | sim |
| `storybook` | `ubuntu-24.04` | PR com mudança em `packages/ui/` ou no CI | axe nos temas claro e escuro | sim |
| `central-acesso` | `ubuntu-24.04` | PR com mudança em `packages/`, `apps/central/`, `supabase/` ou no CI | Supabase local, RLS com seed, E2E de acesso e do núcleo | sim |
| `banco` | `ubuntu-24.04` | PR com mudança em `supabase/`, nos scripts do banco, em `packages/contratos/` ou no CI | réplica, migrations, tipos, seed, importação | sim |

A cobertura de `apps/central` (meta de 70%, ENG-100) ainda **não** entra no `testes-pacotes`: ela é da **#462**, que traz o `--coverage` e o piso. O #451 está fechado e entregou só `packages/dominio` (PR #453).

O orçamento de tamanho usa a mesma meta do **#450**, já alinhada lá: **≤ 250 KB gzip** no JS inicial da Central.

## Por que o CI ficou 5 dias parado

O `CI` foi **desligado à mão** em 02/12/2026 20:36 UTC (`state: disabled_manually`), logo depois de um run da `main` de 5h38min. O runner e as permissões estavam certos (`vps-central` online, `actions/permissions: enabled`). A causa foi a fila de um **único runner** que roda um job por vez: `verify` levava ~14 min, e o `arquitetura` esperou **2h48** na fila; PRs ficavam de 1 a 4 horas e eram cancelados pelo push seguinte. Sem verificação, a `main` andou vermelha sem ninguém ver.

Hoje o repositório é público e os jobs rápidos rodam no hosted, em paralelo; a fila deixou de existir para eles.

`paths-ignore` saiu dos gatilhos de propósito: PR só de documentação também precisa reportar os checks. Os jobs de área só rodam quando a área muda.

Para reativar o workflow (se ele for desligado de novo):

```bash
gh workflow enable CI
```

## Tempo medido (run 47849479781, tudo em paralelo)

| Job | Tempo |
| --- | --- |
| `testes` | 3m25 |
| `qualidade` | 3m26 |
| `testes-pacotes` | 2m27 |
| `banco` | 2m22 |
| `central-acesso` | 1m38 |
| `storybook` | 1m27 |
| `build` | 1m10 |
| `central-pwa` | 53s |
| `edge-functions` | 29s |
| `arquitetura` | 21s |
| `mudancas` | 14s |
| `tamanho` | 7s |

O run inteiro fechou em **3m48**, sem fila: os 12 jobs começaram em até 22 segundos. Antes, na VPS com um job por vez, o mesmo conjunto levava **~34 minutos** (run 47835365499: `qualidade` 9m16, `testes` 5m15, `testes-pacotes` 5m10, `banco` 2m38, `build` 2m26, `central-acesso` 2m21, `storybook` 1m11, `arquitetura` 57s, `central-pwa` 47s, `edge-functions` 33s, `tamanho` 16s, `mudancas` 11s).

## Proteção da `main`

Com o repositório público, a proteção de branch está disponível (antes dava `403: Upgrade to GitHub Pro or make this repository public`). Ela **ainda não foi ativada**: a `main` só fica verde depois do **#450/#460** (build do PWA e bundle ≤ 250 KB gzip), do **#457/#464** (30 violações da ADR 0010) e do **#458/#461** (Storybook e AAL2 do `central-acesso`).

Quando estiver tudo verde, o passo do dono/orquestrador é:

```bash
gh api -X PUT repos/jvsurmano123/sal-projeto-v1/branches/main/protection \
  -F required_status_checks.strict=true \
  -f 'required_status_checks.contexts[]=mudancas' \
  -f 'required_status_checks.contexts[]=qualidade' \
  -f 'required_status_checks.contexts[]=testes' \
  -f 'required_status_checks.contexts[]=testes-pacotes' \
  -f 'required_status_checks.contexts[]=build' \
  -f 'required_status_checks.contexts[]=tamanho' \
  -f 'required_status_checks.contexts[]=arquitetura' \
  -f 'required_status_checks.contexts[]=edge-functions' \
  -f 'required_status_checks.contexts[]=central-pwa' \
  -f 'required_status_checks.contexts[]=storybook' \
  -f 'required_status_checks.contexts[]=banco' \
  -f 'required_status_checks.contexts[]=central-acesso' \
  -F enforce_admins=true \
  -F required_pull_request_reviews.required_approving_review_count=0 \
  -F restrictions=null
```

## Vermelhos que o CI passou a mostrar (fora do escopo deste PR)

- `pnpm lint:central` e `pnpm formatar:conferir`: **verdes na `main` a partir do #454**, que formata os 4 testes do #453 que o #456 (PR #459) deixou fora do Prettier.
- `pnpm arquitetura`: 30 violações da ADR 0010 — `tela-nao-ve-plataforma` em `AprovacaoDoDocumento.tsx`, ciclos em `packages/aplicacao/src/campo/servidor/` e em `apps/central/src/plataforma/supabase/nucleo/`, `function-usa-composicao` e `dados-so-le-pela-leitura` (#457).
- `pnpm --filter @central/app build`: Workbox recusa o `index-*.js` de 2,61 MB (limite de precache de 2 MiB) — #450.
- `central-acesso`: `AAL2 required to enroll a new factor` — é a **corrida de inscrição do TOTP** entre `leituraDoNucleo` e `leituraDoRebanho` no mesmo usuário, provada no PR #461 (#458).
- `storybook`: `getElementError` em `TileDaGrade` e `RodapeDoFormulario`, mais `color-contrast` e `landmark-unique` nas histórias de `BarraDoDocumento` (#458, PR #461).
