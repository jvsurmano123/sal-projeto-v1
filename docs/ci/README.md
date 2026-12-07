# CI · como o pipeline roda e o que falta para ele barrar

Fonte da verdade: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). O passo comum de preparo (pnpm, Node 22 com cache e `pnpm install --frozen-lockfile`) está em [`.github/actions/preparo`](../../.github/actions/preparo/action.yml), usado por todos os jobs menos `banco`, que mantém o `pnpm install` explícito porque um teste de contrato do CI confere a ordem `install → banco:subir → banco:testar → banco:tipos:conferir → banco:derrubar`.

## Onde cada job roda

Todos os jobs rodam em `[self-hosted, vps-central]`: o repositório é privado e o **GitHub-hosted está bloqueado por cobrança** (`The job was not started because recent account payments have failed or your spending limit needs to be increased`, run 47824414073). A VPS é a única capacidade disponível.

| Job | Quando | O que roda | Bloqueante |
| --- | --- | --- | --- |
| `mudancas` | sempre | `dorny/paths-filter` | calcula o que mudou |
| `qualidade` | sempre, depois de `mudancas` | comentários (ENG-199), `lint:central`, `formatar:conferir`, `tsc -b` | sim, **menos** o `pnpm lint` do legado, que é informativo (D-735, `continue-on-error`) |
| `testes` | sempre, depois de `mudancas` | suíte do legado com cobertura (limites em `vitest.config.ts`) | sim |
| `testes-pacotes` | sempre, depois de `mudancas` | `@central/dominio` ≥ 90% (D-734), aplicação e `@central/app` | sim |
| `build` | sempre, depois de `mudancas` | build do app atual, sem biblioteca pesada no início (ENG-186), build do PWA da Central | sim |
| `tamanho` | depois de `build`, mesmo se ele falhar | JS inicial da Central ≤ 250 KB comprimido (D-743, ENG-185), medido no build guardado pelo `build` | sim |
| `arquitetura` | push, ou PR que toque `packages/`, `apps/central/`, `supabase/functions/` ou o CI | `pnpm arquitetura` (ADR 0010) | sim |
| `edge-functions` | PR com mudança em `packages/`, `supabase/functions/` ou no CI | `deno task verificar`, `deno task testar` | sim |
| `central-pwa` | PR com mudança em `packages/`, `apps/central/` ou no CI | E2E do PWA | sim |
| `storybook` | PR com mudança em `packages/ui/` ou no CI | axe nos temas claro e escuro | sim |
| `banco` | PR com mudança em `supabase/`, nos scripts do banco, em `packages/contratos/` ou no CI | réplica, migrations, tipos, seed, importação | sim |
| `central-acesso` | PR com mudança em `packages/`, `apps/central/`, `supabase/` ou no CI | RLS com seed, E2E de acesso e do núcleo | sim |

A cobertura de `apps/central` (meta de 70%, ENG-100) ainda **não** entra no `testes-pacotes`: ela é da #451, que traz o `--coverage` e o piso junto com o pacote. O `@central/app test` de hoje roda sem cobertura de propósito, para não prometer um gate que não existe.

O orçamento de tamanho usa a mesma meta do #450: **≤ 250 KB comprimido** no JS inicial da Central.

## Por que o CI ficou 5 dias parado

O `CI` foi **desligado à mão** em 02/12/2026 20:36 UTC (`state: disabled_manually`), logo depois de um run da `main` de 5h38min. O runner e as permissões estavam certos (`vps-central` online, `actions/permissions: enabled`). A causa foi a fila de um **único runner** que roda um job por vez: `verify` levava ~14 min, e o `arquitetura` esperou **2h48** na fila; PRs ficavam de 1 a 4 horas e eram cancelados pelo push seguinte. Sem verificação, a `main` andou vermelha sem ninguém ver.

`paths-ignore` saiu dos gatilhos de propósito: PR só de documentação também precisa reportar os checks. Os jobs de área só rodam quando a área muda, então a VPS não gasta com o que não foi tocado.

Para reativar o workflow (se ele for desligado de novo):

```bash
gh workflow enable CI
```

## Tempo medido na VPS (run 47835365499, PR #454)

| Job | Tempo |
| --- | --- |
| `qualidade` | 9m16 |
| `testes` | 5m15 |
| `testes-pacotes` | 5m10 |
| `banco` | 2m38 |
| `build` | 2m26 |
| `central-acesso` | 2m21 |
| `storybook` | 1m11 |
| `arquitetura` | 57s |
| `central-pwa` | 47s |
| `edge-functions` | 33s |
| `tamanho` | 16s |
| `mudancas` | 11s |

Um PR que mexe em tudo (inclusive no próprio CI, que liga todos os jobs) levou **~34 minutos** de ponta a ponta: a VPS roda **um job por vez**. O alvo de ENG-121 (≤ 15 min) não fecha sem capacidade nova.

## Por que a proteção da `main` ainda não foi ligada

`PUT /repos/.../branches/main/protection` responde **403** hoje:

> `Upgrade to GitHub Pro or make this repository public to enable this feature.`

O repositório é privado no plano **Free**, e proteção de branch (com checks obrigatórios) é recurso pago ou de repositório público. Ou seja, **não existe bloqueio de merge no GitHub hoje**, por mais verde que o CI esteja. As saídas, em ordem de custo:

1. **GitHub Pro/Team** no repositório: liga a proteção e os checks obrigatórios (o desenho já está pronto abaixo).
2. **Repositório público**: proteção de graça, mas exige revisar o histórico (a chave anon está no histórico antigo, ver `docs/deploy-ambientes.md`) e o código passa a ser público.
3. **Sem proteção**: o CI fica **advisory** — vermelho visível, sem impedir o merge. É o estado atual; a verificação depende de quem revisa.

Com a proteção liberada, o comando (ainda **não** executado; requer todos os jobs verdes antes, o que depende das #450, #451 e da correção do lint/formato/cobertura pré-existentes) é:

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

- `pnpm lint:central`: 13 erros em `apps/central/.../importacaoDePastos.test.ts` e em `supabase/functions/` (`any`, `max-lines`, `max-params`, `crypto.randomUUID`, `require-await`, parâmetro booleano).
- `pnpm formatar:conferir`: 18 arquivos fora do Prettier.
- `pnpm arquitetura`: `tela-nao-ve-plataforma` em `AprovacaoDoDocumento.tsx` e um ciclo em `packages/aplicacao/src/campo/servidor/`.
- `pnpm --filter @central/app build`: Workbox recusa o `index-*.js` de 2,61 MB (limite de precache de 2 MiB) — #450.
- `central-acesso`: `AAL2 required to enroll a new factor` no seed do Auth local.
- `storybook`: falha de `getElementError` nas histórias com axe.
