# CI · como o pipeline roda e o que bloqueia

Fonte da verdade: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). O passo comum de preparo (pnpm, Node 22 com cache e `pnpm install --frozen-lockfile`) está em [`.github/actions/preparo`](../../.github/actions/preparo/action.yml).

## Onde cada job roda

Todos os jobs rodam em `[self-hosted, vps-central]`: o repositório é privado e o **GitHub-hosted está bloqueado por cobrança** (`The job was not started because recent account payments have failed or your spending limit needs to be increased`, run 47824414073). Enquanto isso não for resolvido, a VPS é a única capacidade disponível.

| Job | Quando | Bloqueia o PR |
| --- | --- | --- |
| `mudancas` | sempre | calcula o que mudou |
| `qualidade` | sempre | sim: comentários (ENG-199), `lint:central`, `formatar:conferir`, `tsc -b` |
| `testes` | sempre | sim: suíte do legado com cobertura (limites em `vitest.config.ts`) |
| `testes-pacotes` | sempre | sim: `@central/dominio` ≥ 90% (D-734), aplicação e `@central/app` |
| `build` | sempre | sim: build do app atual, sem biblioteca pesada no início (ENG-186), build do PWA da Central e JS inicial ≤ 250 KB comprimido (D-743, ENG-185) |
| `arquitetura` | push, ou PR que toque `packages/`, `apps/central/`, `supabase/functions/` ou o próprio CI | sim (ADR 0010) |
| `edge-functions` | PR com mudança em `packages/`, `supabase/functions/` ou no CI | sim (`deno task verificar`, `deno task testar`) |
| `central-pwa` | PR com mudança em `packages/`, `apps/central/` ou no CI | sim (E2E do PWA) |
| `storybook` | PR com mudança em `packages/ui/` ou no CI | sim (axe nos temas claro e escuro) |
| `banco` | PR com mudança em `supabase/`, `scripts/`, `packages/contratos/` ou no CI | sim (réplica, migrations, tipos, seed, importação) |
| `central-acesso` | PR com mudança em `packages/`, `apps/central/`, `supabase/` ou no CI | sim (RLS com seed, E2E de acesso e do núcleo) |

## Por que o CI ficou 5 dias parado

O `CI` foi **desligado à mão** em 02/12/2026 20:36 UTC (`state: disabled_manually`), logo depois de um run da `main` de 5h38min. O runner e as permissões estavam certos (`vps-central` online, `actions/permissions: enabled`). A causa foi a fila de um **único runner** que roda um job por vez: `verify` levava ~14 min, e o `arquitetura` esperou **2h48** na fila; PRs ficavam de 1 a 4 horas e eram cancelados pelo push seguinte. Sem verificação, a `main` andou vermelha sem ninguém ver.

O que este desenho muda: os jobs de cada área só rodam quando aquela área muda (`mudancas`), então o tempo da VPS deixa de ser gasto à toa; e todo gate passou a ser bloqueante. Contagem medida na VPS: `qualidade` ~5 min, `testes` ~9 min, `testes-pacotes` ~4 min, `build` ~3 min; somados, um PR que mexe em tudo passa dos 15 minutos de ENG-121 **porque a VPS roda um job por vez**.

## O que falta para cumprir ENG-121 (≤ 15 min)

1. **Segundo runner** na VPS (ou runner com mais núcleos) para paralelizar os jobs.
2. Ou **minutos do GitHub-hosted** liberados na cobrança da conta, para devolver `qualidade`/`testes`/`testes-pacotes`/`build` para `ubuntu-latest`.

## Quando ligar a proteção da `main`

Só depois de todos os jobs acima estarem verdes num PR (o build do PWA e a cobertura por pacote dependem das #450 e #451). O comando está no PR da tarefa #196 e é:

```bash
gh api -X PUT repos/jvsurmano123/sal-projeto-v1/branches/main/protection \
  -F required_status_checks.strict=true \
  -f 'required_status_checks.contexts[]=mudancas' \
  -f 'required_status_checks.contexts[]=qualidade' \
  -f 'required_status_checks.contexts[]=testes' \
  -f 'required_status_checks.contexts[]=testes-pacotes' \
  -f 'required_status_checks.contexts[]=build' \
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

`paths-ignore` saiu dos gatilhos de propósito: PR só de documentação também precisa reportar os checks, senão o check obrigatório nunca aparece e o PR fica sem poder entrar.
