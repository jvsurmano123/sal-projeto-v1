# CI · como o pipeline roda e o que bloqueia

Fonte da verdade: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). A medição da fazenda grande tem workflow próprio, [`.github/workflows/campo-grande.yml`](../../.github/workflows/campo-grande.yml), fora do `ci.yml`. O passo comum de preparo (`pnpm`, Node 22 com cache e `pnpm install --frozen-lockfile`) está em [`.github/actions/preparo`](../../.github/actions/preparo/action.yml). Ele é usado pelos jobs que instalam dependências com pnpm; não por `mudancas` nem `edge-functions` (que não instalam pnpm), e não pelo `banco`, que mantém o `pnpm install` explícito porque um teste de contrato do CI confere a ordem `install → banco:subir → banco:testar → banco:tipos:conferir → banco:derrubar`.

## Onde cada job roda

O repositório é **público**, então todos os jobs rodam em `ubuntu-24.04`, em paralelo e sem custo de minutos. Pinned em 24.04 porque o `ubuntu-latest` já aponta para 26.04 e o Playwright 1.59.1 não instala o Chromium lá (`Playwright does not support chromium on ubuntu26.04-x64`).

O `banco` também roda no hosted: o runner `[self-hosted, vps-central]` está **offline**, e o `ubuntu-24.04` tem Docker para o Supabase local dentro do limite de 10 min do contrato (ENG-121, `supabaseLocalEnxuto.test.ts`).

PR de fork exige aprovação para todo colaborador externo (configurado em 07/12). Mesmo assim, voltar para o runner self-hosted só para jobs que não rodam PR de fork: a VPS guarda os worktrees, os agentes e os `.env`.

A publicação também saiu da VPS (#463): quem publica é o [`publicar.yml`](../../.github/workflows/publicar.yml), em
`ubuntu-24.04`, com os environments `homologacao`, `producao` e `producao-destrutiva`. Ele substituiu
`migrations-nucleo-producao.yml` e `fumaca-central.yml`, que eram manuais: agora cada merge na `main` publica sozinho
(D-998), na ordem banco → funções → site, com os segredos só nos environments. O desenho completo, a lista de
comandos permitidos e a volta atrás estão em [`docs/deploy-ambientes.md`](../deploy-ambientes.md).

| Job | Runner | Quando | O que roda | Bloqueante |
| --- | --- | --- | --- | --- |
| `mudancas` | `ubuntu-24.04` | sempre | `dorny/paths-filter` | calcula o que mudou |
| `verificacoes-rapidas` | `ubuntu-24.04` | sempre, depois de `mudancas`; cada passo de área tem a condição do antigo job | `gitleaks` (ENG-170, sempre); classificador das migrations novas (todo PR, não falha por achado); `pnpm arquitetura` (push, ou PR que toque `packages/`, `apps/central/`, `supabase/functions/` ou o CI); E2E do PWA da Central (PR com `packages/`, `apps/central/` ou o CI); Storybook com axe e build (PR com `packages/ui/` ou o CI) | sim |
| `qualidade` | `ubuntu-24.04` | sempre, depois de `mudancas` | actions fixadas, auditoria, comentários (ENG-199), `lint:central`, `formatar:conferir`, `tsc -b` | sim, **menos** o `pnpm lint` do legado, que é informativo (D-735) |
| `testes` | `ubuntu-24.04` | sempre, depois de `mudancas` | suíte do legado com cobertura (limites em `vitest.config.ts`), `@central/dominio` ≥ 90% (D-734), aplicação e `@central/app` | sim |
| `build` | `ubuntu-24.04` | sempre, depois de `mudancas` | build do app atual, sem biblioteca pesada no início (ENG-186), build do PWA da Central com as variáveis fictícias da produção e da homologação (D-1024) e o JS inicial da Central ≤ 250 KB comprimido (D-743, ENG-185) | sim |
| `edge-functions` | `ubuntu-24.04` | PR com mudança em `packages/`, `supabase/functions/` ou no CI | `deno task verificar`, `deno task testar` | sim |
| `central-acesso` | `ubuntu-24.04` | PR ou push na `main` com mudança no filtro `e2e_acesso` (`apps/central/`, pacotes, `supabase/config.toml`, `supabase/migrations/`, `supabase/seed/`, scripts do banco, o CI), e **não** em `supabase/tests/` nem em `.md` | Supabase local, RLS com seed, E2E de acesso e do núcleo | sim |
| `central-campo` | `ubuntu-24.04` | PR ou push na `main` com mudança no filtro `e2e_campo` (o mesmo do acesso mais `supabase/functions/`) | Supabase local com as funções, seed e a prova offline do campo | sim |
| `banco` | `ubuntu-24.04` | PR com mudança em `supabase/`, nos scripts do banco, em `packages/contratos/` ou no CI | réplica, **todas** as migrations do zero, tipos, seed, importação | sim |

**Por que 9 jobs (10/12/2026, decisão do dono):** a conta gratuita do GitHub roda 20 jobs ao mesmo tempo e cada PR disparava 16 (15 do `ci.yml` mais o `campo-grande.yml`), então os PRs faziam fila. Os jobs curtos (`segredos`, `migrations-permitidas`, `arquitetura`, `central-pwa` e `storybook`) viraram passos do `verificacoes-rapidas`, com um checkout e uma instalação só; o `testes-pacotes` entrou no `testes` e o `tamanho` entrou no `build`. Nenhum comando saiu: os passos de área guardam a condição do antigo job e usam `!cancelled()`, para uma falha não esconder as outras. Um PR que toca tudo roda no máximo 9 jobs do `ci.yml`, ou 10 com o `campo-grande`. Os jobs longos (`banco`, `central-acesso`, `central-campo`, `build`, `qualidade` e `edge-functions`) seguem separados.

A cobertura de `apps/central` (meta de 70%, ENG-100) ainda **não** entra no `testes`: ela é da **#462**, que traz o `--coverage` e o piso. O #451 está fechado e entregou só `packages/dominio` (PR #453).

O orçamento de tamanho usa a mesma meta do **#450**, já alinhada lá: **≤ 250 KB gzip** no JS inicial da Central.

## Fazenda grande (workflow separado)

A medição da fazenda grande (C3, D-232, D-990) fica em
[`campo-grande.yml`](../../.github/workflows/campo-grande.yml), **fora** do `ci.yml`. Ela roda:

- em PR que toca só o campo: testes, telas e plataforma do campo, pacotes do campo, gerador, proxy e migrations com
  `campo` ou `pacote` no nome do arquivo;
- no agendamento noturno, na `main`;
- manualmente, por `workflow_dispatch`.

O job não é check obrigatório e não bloqueia nem atrasa a publicação. O artefato `central-campo-grande-medicoes`
guarda só os dois JSONs de números (`fazenda-grande-banco.json` e `fazenda-grande-aparelho.json`); o pacote usado na
medição e o `test-results` ficam fora do artefato.

## Publicação, à mão, quando o dono decidir

O [`publicar.yml`](../../.github/workflows/publicar.yml) não é check de PR e **não dispara sozinho**: desde a D-1024
ele só roda por `workflow_dispatch` na `main`, quando o dono decide publicar. O SHA é o do disparo (`github.sha`), e o
primeiro job confere se ele ainda é a ponta da `main`. Roda em fila (`concurrency: publicar`,
`cancel-in-progress: false`) e tem dois blocos iguais, um por ambiente:

| Job | Environment | O que faz |
| --- | --- | --- |
| `homologacao-avaliar` | `homologacao` | aplicador em modo `plano` + classificador da lista de permitidos |
| `homologacao-aprovar-destrutivas` | `producao-destrutiva` | só existe se algo desviou; espera o dono |
| `homologacao` | `homologacao` | migrations, Vault, schema `central`, funções, site, fumaça, sonda |
| `producao-avaliar` | `producao` | as mesmas travas da homologação |
| `producao-aprovar-destrutivas` | `producao-destrutiva` | idem |
| `producao` | `producao` | a mesma sequência, sem a fumaça bloquear nada |

A ordem é garantida por `needs`: a produção só começa com a homologação inteira verde, e cada passo para a sequência
quando falha. O aplicador confere a lista de permitidos **de novo** na hora de gravar, então a aprovação não é só um
job: sem ela, `MIGRATIONS_DESTRUTIVAS_APROVADAS` não vai `true` e ele recusa.

O resumo da execução tem só nomes de passo, códigos e totais. Nenhum nome de fazenda, pessoa ou valor.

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

A proteção da `main` está ativa desde 07/12/2026. A lista final é dos 9 checks abaixo. O `Publicar` não entra nela, porque roda depois do merge, e não no PR. A proteção usa `enforce_admins`, e nenhuma aprovação é exigida no GitHub (D-1024).

O **`strict` está desligado (`false`)** até a primeira entrega: o dono desligou a exigência do ramo em dia com a `main` (D-1027). Os jobs pulados pelo filtro de caminhos contam como aprovados.

Cada check é declarado em `checks` com o `app_id` do GitHub Actions (15368), e não em `contexts`, para que só o check do Actions satisfaça a regra. O JSON vai por `--input`, porque a forma com `-F required_status_checks.strict=...` é recusada pela API (422).

```bash
gh api -X PUT repos/jvsurmano123/sal-projeto-v1/branches/main/protection --input - <<'JSON'
{"required_status_checks":{"strict":false,"checks":[{"context":"mudancas","app_id":15368},{"context":"verificacoes-rapidas","app_id":15368},{"context":"qualidade","app_id":15368},{"context":"testes","app_id":15368},{"context":"build","app_id":15368},{"context":"edge-functions","app_id":15368},{"context":"banco","app_id":15368},{"context":"central-acesso","app_id":15368},{"context":"central-campo","app_id":15368}]},"enforce_admins":true,"required_pull_request_reviews":{"required_approving_review_count":0},"restrictions":null}
JSON
```

## Vermelhos que o CI passou a mostrar (fora do escopo deste PR)

- `pnpm lint:central` e `pnpm formatar:conferir`: **verdes na `main` a partir do #454**, que formata os 4 testes do #453 que o #456 (PR #459) deixou fora do Prettier.
- `pnpm arquitetura`: 30 violações da ADR 0010 — `tela-nao-ve-plataforma` em `AprovacaoDoDocumento.tsx`, ciclos em `packages/aplicacao/src/campo/servidor/` e em `apps/central/src/plataforma/supabase/nucleo/`, `function-usa-composicao` e `dados-so-le-pela-leitura` (#457).
- `pnpm --filter @central/app build`: Workbox recusa o `index-*.js` de 2,61 MB (limite de precache de 2 MiB) — #450.
- `central-acesso`: `AAL2 required to enroll a new factor` — é a **corrida de inscrição do TOTP** entre `leituraDoNucleo` e `leituraDoRebanho` no mesmo usuário, provada no PR #461 (#458).
- `storybook`: `getElementError` em `TileDaGrade` e `RodapeDoFormulario`, mais `color-contrast` e `landmark-unique` nas histórias de `BarraDoDocumento` (#458, PR #461).
