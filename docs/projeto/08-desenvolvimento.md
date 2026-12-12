# 08 — Desenvolvimento

> Fontes: `package.json`, `docs/deploy-ambientes.md`, `.env.example`, `.github/workflows/ci.yml`,
> `vitest.config.ts`, `playwright*.ts`, `scripts/**`, `vercel.json`, `supabase/tests/**`.

## 1. Pré-requisitos

- **Node 22** (mesma major do CI).
- **pnpm** — o repositório usa **somente pnpm** (`packageManager: pnpm@10.34.9`). Não há
  `package-lock.json`; o lockfile é `pnpm-lock.yaml`.

## 2. Rodar localmente

```bash
# 1. Modelo de variáveis de ambiente
cp .env.example .env.local

# 2. Preencha com um projeto Supabase de TESTE
#    (painel do Supabase > Project Settings > API: Project URL + chave "anon"/"publishable")
#    NUNCA use a chave service_role/secret — o build recusa.

# 3. Dependências e servidor de desenvolvimento
pnpm install --frozen-lockfile
pnpm dev
```

> ⚠️ **Aponte sempre para um projeto Supabase de TESTE**, nunca o de produção: rodar o app contra a
> URL de produção grava dados de teste no banco real. O `.env` **não é versionado**; copie
> `.env.example` para `.env.local`.

Confirmação rápida: em **Ajustes > Perfil** o app mostra "Conectado a: `<projeto>.supabase.co`".
Confira antes de testar (`docs/deploy-ambientes.md:12`).

## 3. Variáveis de ambiente

Duas variáveis, lidas no build (`docs/deploy-ambientes.md`):

| Variável | Exemplo (`.env.example`) | Observação |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://SEU-PROJETO.supabase.co` | Precisa ser `*.supabase.co` ou `localhost` |
| `VITE_SUPABASE_ANON_KEY` | `sua-anon-key` | Chave **anon/publishable**, pública por desenho (a proteção é o RLS) |

O `pnpm run build` roda antes o `scripts/verificar-env.mjs`: se faltar variável, se a URL não for
válida ou se a chave for `service_role`/`sb_secret_`, **o build falha** com explicação (e nunca imprime
a chave). O mesmo critério está em `src/lib/supabaseConfig.ts`, com teste de paridade. Os testes usam
valores fictícios e **não dependem de `.env`**.

## 4. Scripts pnpm (`package.json:7-19`)

| Script | Comando |
|---|---|
| `dev` | `vite` |
| `build` | `node scripts/verificar-env.mjs && tsc -b && vite build` |
| `lint` | `eslint .` |
| `preview` | `vite preview` |
| `verificar:bundle` | `node scripts/verificar-bundle.mjs` |
| `test` | `vitest run` |
| `test:watch` | `vitest` |
| `test:ui` | `vitest --ui` |
| `test:run` | `vitest run` |
| `test:coverage` | `vitest run --coverage` |
| `test:e2e:pwa` | `playwright test -c playwright.pwa.config.ts` |

Scripts próprios em `scripts/`:

- `verificar-env.mjs` — valida URL/chave do Supabase no build; recusa `service_role`/`sb_secret_`;
  nunca imprime a chave.
- `verificar-bundle.mjs` — confere que `lib-exceljs`, `lib-pdf`, `lib-leaflet` e `lib-charts` **não**
  estão no bundle inicial e que o entry **não passa de 500 kB**.
- `servidor-vercel.mjs` — emulador local do `vercel.json` (headers + rewrites) para testes.

## 5. Testes

### 5.1 Unitários / integração (Vitest)

- Config em `vitest.config.ts`. Env fictícia fixa: `VITE_SUPABASE_URL=https://teste.supabase.co` e
  `VITE_SUPABASE_ANON_KEY=chave-anon-de-teste` (nunca fala com o Supabase real).
- Inclui `src/__tests__/**/*.test.{ts,tsx}`. Stack: Testing Library + jsdom + `fake-indexeddb`.
- Cobertura v8 com limites `statements 62 / branches 54 / functions 64 / lines 64`.
- Há **~113 arquivos** de teste em `src/__tests__/` (incluindo 34 em `src/__tests__/outbox/`),
  cobrindo offline, outbox, PWA, autenticação, cálculos e tema.
- `src/__tests__/migrationsReadme.test.ts` confere que cada arquivo listado no
  `supabase/migrations/README.md` existe.

### 5.2 E2E PWA (Playwright)

- `playwright.pwa.config.ts` — `testDir ./tests/e2e-pwa`; specs `atualizacao-pwa.spec.ts` (simula
  deploy A→B e troca de SW) e `headers-vercel.spec.ts`. Rode com `pnpm test:e2e:pwa`.
- **Fora do CI.** O `playwright.config.ts` (E2E geral) aponta para `./tests/e2e`, pasta **inexistente**.

### 5.3 Testes SQL de banco

- `supabase/tests/*.sql` — testes de RLS/RPC/concorrência, rodados na **réplica local** (Docker +
  Postgres 17) via `supabase/tests/replica_local/docker.sh`.
- Cada teste abre transação, carrega `fixtures.sql` (duas fazendas, usuários de cada cargo, retiros,
  pastos, raças, ingredientes), simula usuários por JWT e faz `ROLLBACK`
  (`supabase/tests/replica_local/README.md:41-46`).

## 6. CI (`.github/workflows/ci.yml`)

Dispara em `push` para `main` e em `pull_request`. Dois jobs:

- **`verify`** — checkout, pnpm (versão do `packageManager`), Node 22, `pnpm install --frozen-lockfile`,
  `pnpm lint` (**`continue-on-error: true`** — informativo), `pnpm exec tsc -b`,
  `pnpm exec vitest run --coverage`, `pnpm run build` (com env fictícia). Usa
  `VITE_SUPABASE_URL=https://example.supabase.co` e `VITE_SUPABASE_ANON_KEY=dummy`.
- **`banco`** — roda `supabase/tests/replica_local/docker.sh` (réplica Postgres 17 + todos os testes de
  `supabase/tests/`), **sem segredo e sem tocar em produção**.

O **E2E Playwright não roda** no CI, por decisão (`.github/workflows/ci.yml:20-21`).

> Observação: `docs/ci/ci.yml` existe como **cópia** do CI, com aviso de que deveria estar em
> `.github/workflows/ci.yml`. `docs/deploy-ambientes.md:35-36` descreve como "ligar" o CI a partir
> dessa cópia. Confira qual está em vigor antes de mexer (ver `10-pontos-de-atencao.md`).

## 7. Deploy e ambientes

Guia completo: **`docs/deploy-ambientes.md`**.

- **Hospedagem: Vercel.** `vercel.json` define:
  - cache: `/assets/*` imutável por 1 ano; o resto `max-age=0, must-revalidate`;
  - `Service-Worker-Allowed: /` para `/sw.js`;
  - **CSP** completa (`script-src` só `self` com um hash; `img-src`/`connect-src` permitem
    `*.supabase.co`, `tile.openstreetmap.org`, `unpkg.com`, `static-maps.yandex.ru` e Google Fonts;
    `object-src 'none'`; `frame-ancestors 'none'`);
  - **rewrites** mandam tudo (exceto assets/sw/manifest) para `/index.html` (SPA).
- **Passo na Vercel (obrigatório antes de publicar)**: cadastrar `VITE_SUPABASE_URL` e
  `VITE_SUPABASE_ANON_KEY` em Settings → Environment Variables para **Production** (e Preview /
  Development, de preferência com um projeto de teste). Sem isso, o build falha na Vercel e o deploy
  anterior continua no ar.
- **Ordem de deploy**: **banco primeiro, app depois** (`docs/correcoes-revisao-geral/DEPLOY.md`).
- Projeto Supabase de produção citado em `docs/arquitetura.md:170`: `sal-distribuicao`; há também um
  projeto pausado e o do Painel (fora da organização) — ver `10-pontos-de-atencao.md`.

## 8. Boas práticas do repositório

- Leia `CLAUDE.MD` (symlink `AGENTS.md`) antes de estilizar: proíbe hex/radius hardcoded e cores não
  semânticas (detalhes em `07-design-system.md`).
- Migrations de banco: use o fluxo do projeto; leia o aviso em `supabase/migrations/README.md` (o
  histórico **não** reconstrói o banco).
- Nunca grave ou exiba chaves em código, logs ou PRs. A chave `service_role`/`secret` **jamais** vai
  para o front-end (o build recusa).
