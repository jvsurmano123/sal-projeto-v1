# 02 — Stack e estrutura

> Fontes: `package.json`, `vite.config.ts`, `tsconfig*.json`, `vitest.config.ts`,
> `playwright*.ts`, `eslint.config.js`, `components.json`, `.npmrc`, `pnpm-workspace.yaml`,
> `pnpm-lock.yaml`.

## 1. Stack principal

| Camada | Tecnologia | Versão (`package.json`) |
|---|---|---|
| Linguagem | TypeScript | `~6.0.2` |
| UI | React / React DOM | `^19.2.4` |
| Roteamento | `react-router-dom` | `^7.14.0` |
| Build | Vite | `^8.0.4` |
| CSS | Tailwind CSS | `^4.3.0` (+ `@tailwindcss/vite ^4.3.0`) |
| Componentes | shadcn CLI `^4.11.0`, `radix-ui ^1.5.0`, `class-variance-authority ^0.7.1`, `clsx ^2.1.1`, `tailwind-merge ^3.6.0`, `lucide-react ^1.8.0` | |
| Backend | `@supabase/supabase-js` | `^2.103.0` |
| PWA | `vite-plugin-pwa ^1.2.0` + Workbox (`workbox-* ^7.4.0`) | |
| Offline / DB local | Dexie `^4.4.7`, `dexie-react-hooks ^4.4.0`, `idb-keyval ^6.2.2` | |
| Formulários / validação | `react-hook-form ^7.78.0`, `@hookform/resolvers ^5.4.0`, `zod ^4.4.3` | |
| Tabelas | `@tanstack/react-table ^8.21.3`, `cmdk ^1.1.1` | |
| Gráficos | `recharts ^3.8.1` | |
| Mapas | `leaflet ^1.9.4`, `react-leaflet ^5.0.0`, `togeojson ^0.16.0`, `xmldom ^0.6.0` | |
| Exportação | `exceljs ^4.4.0`, `jspdf ^4.2.1`, `jspdf-autotable ^5.0.7`, `file-saver ^2.0.5` | |
| Datas | `date-fns ^4.1.0`, `react-day-picker ^10.0.1` | |
| UI diversos | `sonner ^2.0.7` (toasts), `vaul ^1.1.2` (drawer), `next-themes ^0.4.6` | |

## 2. Ferramentas de desenvolvimento

`@playwright/test ^1.59.1`, `vitest ^4.1.4`, `@vitest/coverage-v8 4.1.4`, `@vitest/ui ^4.1.4`,
`@testing-library/{dom ^10.4.2, jest-dom ^6.9.1, react ^16.3.2}`, `fake-indexeddb ^6.2.8`,
`jsdom ^29.0.2`, `shadcn ^4.11.0`, `eslint ^9.39.4` (+ `@eslint/js`, `typescript-eslint`,
`eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals ^17.4.0`),
`@dyad-sh/react-vite-component-tagger ^0.8.0`, `@types/*`, `@vitejs/plugin-react ^6.0.1`.

Gerenciador de pacotes: **somente pnpm** — `packageManager: pnpm@10.34.9` (`package.json:6`), com
`pnpm-lock.yaml`. Não há `package-lock.json`.

## 3. Configuração de TypeScript

- `tsconfig.json` apenas referencia os demais.
- `tsconfig.app.json`: `strict: true`, `target: es2023`, `module: esnext`, `moduleResolution:
  bundler`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `erasableSyntaxOnly`,
  `jsx: react-jsx`; **exclui** `src/sw.ts` e `src/__tests__`; alias `@/* → ./src/*`.
- `tsconfig.sw.json` cobre o service worker; `tsconfig.test.json` cobre os testes;
  `tsconfig.node.json` para configs/scripts.

## 4. Build (Vite)

`vite.config.ts`:

- `define`: `__APP_BUILD__` (SHA do commit na Vercel + data, ou `local`) e `__APP_VERSAO__`
  (`versão (commit)`), usados em `src/lib/versaoApp.ts`.
- Alias `@ → ./src`.
- `VitePWA` com estratégia **`injectManifest`**, `srcDir: 'src'`, `filename: 'sw.ts'`,
  `registerType: 'prompt'`. Manifest: id `/`, nome "Máxima Agronegócios", `theme_color #fafaf5`,
  `display: standalone`, `orientation: any`, ícones `pwa-192x192.png` / `pwa-512x512.png` (512
  `maskable`), atalhos "Modo Campo" (`/campo`) e "Histórico" (`/historico`).
- `build.chunkSizeWarningLimit: 1000`; `rolldownOptions.output.codeSplitting` cria os chunks
  `lib-exceljs`, `lib-pdf`, `lib-charts`, `lib-leaflet`, com `includeDependenciesRecursively: false`
  (`vite.config.ts:91-113`).
- O tagger do Dyad só entra em `vite dev` (`vite.config.ts:22-24`).

## 5. Lint e shadcn

- `eslint.config.js`: configuração flat com `@eslint/js` recommended, `typescript-eslint`,
  `react-hooks` e `react-refresh`. **O CI roda `pnpm lint` com `continue-on-error: true`** — lint
  **não bloqueia** (`.github/workflows/ci.yml:38-42`).
- `components.json`: style `new-york`, `rsc: false`, `tsx: true`, `tailwind.css: src/index.css`,
  `baseColor: neutral`, `cssVariables: true`, aliases `@/components`, `@/lib/utils`,
  `@/components/ui`, `@/lib`, `@/hooks`, `iconLibrary: lucide`.

## 6. Estrutura de pastas (raiz)

Árvore de primeiro e segundo nível (sem `node_modules/`, `dist/`, `.git/`):

```
Raiz
├── .env.example                 Modelo das variáveis de ambiente (2 chaves VITE_*)
├── .github/workflows/ci.yml     CI (jobs verify e banco)
├── .hermes/                     Anexos/análises do "Hermes" (ferramenta externa)
├── .opencode/, opencode.json    Configuração do agente OpenCode
├── .planning/                   Planejamento do milestone de design (PROJECT, ROADMAP, phases/…)
├── ANALISE_OFFLINE_FEATURES.md  Análise externa do estado offline de mortalidade/reposição/confinamento
├── AGENTS.md -> CLAUDE.MD       Regras do repositório (symlink)
├── CLAUDE.MD                    Regras de ambiente e estilização (tokens Tailwind)
├── DESIGN.md                    Fonte de verdade do design (YAML de tokens + documentação)
├── GLOSSARY.md                  Vocabulário do domínio
├── components.json              Configuração do shadcn
├── eslint.config.js             ESLint flat
├── index.html                   HTML raiz (FOUC do tema, fontes, Leaflet CSS, meta PWA)
├── openspec/config.yaml         Config do OpenSpec
├── package.json, pnpm-*         Manifesto e lockfile (pnpm)
├── playwright.config.ts         E2E geral (testDir ./tests/e2e — pasta inexistente)
├── playwright.pwa.config.ts     E2E do PWA (testDir ./tests/e2e-pwa)
├── tsconfig*.json               TypeScript (app, node, sw, test)
├── vercel.json                  Headers de cache/segurança (CSP) + rewrites SPA
├── vite.config.ts, vitest.config.ts
├── public/                      PWA: ícones, icons.svg, "SUBLOGO PNG 2.png"
├── relatorio/                   Relatórios avulsos (RELATORIO.md, SUPABASE-INTEGRATION-ANALYSIS.md)
├── scripts/                     verificar-env.mjs, verificar-bundle.mjs, servidor-vercel.mjs
├── docs/                        Documentação (ver §7)
├── src/                         Código do app (ver §8)
├── supabase/                    migrations/, tests/ (ver §9)
└── tests/e2e-pwa/               Testes Playwright do PWA
```

## 7. `docs/`

- `docs/arquitetura.md` — mapa técnico do "Sal" e blast radius da issue #48 (30 tabelas, ~45 funções,
  37 `SECURITY DEFINER`, tenancy 1 usuário ↔ 1 fazenda, uso real em produção etc.).
- `docs/arquitetura-painel.md` — mapa do "Painel Máxima" a absorver.
- `docs/adr/0001-arquivar-lotes-em-vez-de-apagar.md`, `0003-arquivar-lote-com-animais.md`,
  `0004-central-maxima-evoluir-o-sal.md` (o ADR **0002** está reservado e **não existe** no repo).
- `docs/auth/sessao-local.md` — prazo e revalidação da sessão offline.
- `docs/ci/ci.yml` — cópia do CI que deveria estar em `.github/workflows/ci.yml`.
- `docs/correcoes-revisao-geral/CONTRATO.md` — contrato banco ↔ app da revisão geral.
- `docs/correcoes-revisao-geral/DEPLOY.md` — ordem de deploy (banco antes do app).
- `docs/deploy-ambientes.md` — variáveis de ambiente e passo na Vercel.
- `docs/outbox/README.md` — manual da outbox.
- `docs/specs/0001-limpeza-backups-e-baseline/` — design/tarefas da limpeza dos backups e baseline.
- `docs/superpowers/{plans,specs}/2026-07-27-racas-nascimentos*.md` — design de raças/nascimentos.
- `docs/TRANSFERENCIA-OFFLINE.md` — documentação **histórica** da transferência offline.
- `docs/projeto/` — esta documentação.

## 8. `src/`

| Pasta | Responsabilidade |
|---|---|
| `src/App.tsx`, `src/main.tsx` | Bootstrap, rotas, guard de papel, liga outbox e pacote de campo |
| `src/pages/` | Páginas roteadas "finas", em geral wrappers de `features/*` |
| `src/features/<módulo>/` | Feature-sliced: `components/`, `hooks/`, `services/`, `utils/`, `lib/`, `index.ts` |
| `src/entities/lots/` | Regra de negócio pura de lote (arquivamento, efetivo do rebanho, lote do pasto) |
| `src/lib/` | Offline (banco local, outbox, pacote de campo, CacheEngine), cliente Supabase, rede, sessão, PWA |
| `src/lib/outbox/` | Núcleo da fila de escrita offline (executores, migração, otimista, processador) |
| `src/components/` | Componentes globais (aviso, navegação, layout, `ui/` do shadcn) |
| `src/components/ui/` | 30 componentes shadcn (Radix) |
| `src/hooks/` | Hooks globais (banco local, pacote de campo, pendências, tema, mídia, pull-to-refresh) |
| `src/contexts/` | `ThemeContext` |
| `src/services/` | Serviços globais: `transferService`, `pastoService` |
| `src/utils/` | Conectividade, offline-ready, geo de pasto, validação |
| `src/types/index.ts` | Tipos do domínio **escritos à mão** (não gerados do Supabase) |
| `src/sw.ts` | Service worker (precache + cache de recursos) |
| `src/index.css` | Tokens do design system (`@theme inline`) |
| `src/__tests__/` | Testes unitários/de integração (Vitest + Testing Library) |
| `src/assets/`, `src/shared/styles/` | Imagens e CSS de proteção do Leaflet |

## 9. `supabase/`

- `supabase/migrations/` — 52 arquivos `.sql` + `README.md`.
- `supabase/tests/` — testes SQL de RLS/RPC (um por assunto) + `replica_local/` (réplica local em
  Docker/Postgres 17).

> ⚠️ O histórico de migrations **não reconstrói o banco**: foi importado de outro projeto e a fonte
> da verdade é o `pg_dump --schema-only` (`supabase/migrations/README.md:5-11,53-65`). Ver
> `05-modelo-de-dados.md` e `10-pontos-de-atencao.md`.
