# Análise bruta do repositório — Máxima (Sal Distribuição)

> **Origem deste documento.** Relatório técnico factual produzido por leitura direta do código do
> repositório em `/root/orca/workspaces/sal-projeto-v1/melhoria-do-app` (branch
> `jvsurmano123/melhoria-do-app`, HEAD `160ce26`). Cada afirmação cita caminho de arquivo como
> evidência. Nada aqui foi inventado: só foi registrado o que está no código, nas migrations ou nos
> documentos do próprio repositório. Este arquivo é a **única fonte** para o agente ESCRITOR; ele
> não substitui a leitura do código, mas aponta onde cada coisa está.
>
> **Invariantes de leitura:** ignorados `node_modules/`, `dist/`, `.git/`. Nenhuma chave, senha ou
> valor de `.env` foi copiado para cá.

---

## 1. O que é o projeto

### 1.1 Domínio de negócio

PWA (Progressive Web App) de **operação e gestão de fazenda de pecuária de corte**. O nome do
produto é **"Máxima Agronegócios"** (`package.json:2` → `sal-distribuic-a-o`; `vite.config.ts:49`
→ `name: 'Máxima Agronegócios'`, `short_name: 'Máxima'`; `index.html:16` → título
"Máxima Agronegócios | Controladoria").

O documento de glossário do domínio está em `GLOSSARY.md` e o descreve assim:
"Vocabulário do sistema de gestão das fazendas de gado: rebanho, pastos, suplementação e
planejamento da terminação para abate" (`GLOSSARY.md:3`).

As funções centrais, segundo a documentação de arquitetura do próprio repo, são: "PWA de operação
de fazenda de gado: distribuição de sal/suplemento no cocho, pastos e retiros, lotes e rebanho
(nascimento, morte, transferência entre pastos com aprovação), fabricação e estoque de suplemento,
confinamento, reposição e relatórios. Funciona **offline no campo** (dias sem sinal) e sincroniza
quando a rede volta." (`docs/arquitetura.md:10`).

### 1.2 Problema que resolve

O cenário que orienta toda a arquitetura é o do **peão/capataz no pasto, sem sinal de celular**. A
própria documentação do pacote offline explica: "o peão conecta uma vez na sede, vai para o pasto e
trabalha DIAS sem sinal" (`supabase/migrations/0040_rpc_pacote_de_campo.sql:12-14`). Por isso o app
é *offline-first*: leitura por um "pacote de campo" gravado no aparelho e escrita por uma fila de
saída (outbox) que sincroniza quando a rede volta.

### 1.3 Público-alvo e papéis

Usuários de fazenda, com seis papéis definidos em `src/types/index.ts:20` e
`src/features/auth/permissoes.ts:12-19`:

- `admin` — administrador da fazenda (acesso total, equipe, convites, exclusões destrutivas);
- `controller` — controladoria (gestão, relatórios, plano tático, edição de estoque);
- `foreman` — capataz (operação, mas só dos retiros aos quais está vinculado em `retiro_capatazes`);
- `cowboy` — vaqueiro (operação básica: campo, rebanho, transferência);
- `supplementer` — suplementador/distribuidor (campo e suplementos; **não** transfere gado);
- `viewer` — leitor (papel declarado no tipo, sem uso encontrado nas permissões de rota).

A matriz de papeis por rota está em `src/features/auth/permissoes.ts:57-76` (`PAPEIS_POR_ROTA`).

### 1.4 Posicionamento de produto / evolução

Há um plano explícito, em ADR, de **evoluir este app** ("o Sal") para uma "Central Máxima" de
consultoria, e de **absorver o "Painel Máxima"** (`docs/adr/0004-central-maxima-evoluir-o-sal.md`;
`docs/arquitetura.md`; `docs/arquitetura-painel.md`). A decisão registrada é a **Opção A**: criar um
contexto novo `src/features/consultoria/` reaproveitando a casca (auth, layout, PWA, outbox, design
system) sem mexer nas telas atuais (`docs/adr/0004-central-maxima-evoluir-o-sal.md:27-33`). **Esse
contexto `consultoria/` não existe no código** no momento da leitura — é apenas decisão registrada.

Há também um milestone de **correção visual** em andamento, descrito em `.planning/PROJECT.md`
("v1.1 Design & Layout Fix"), cujo objetivo é corrigir layout/responsividade/tema de todas as telas
seguindo `DESIGN.md`.

---

## 2. Stack e dependências principais

Fonte: `package.json`, `vite.config.ts`, `tsconfig*.json`, `vitest.config.ts`, `playwright*.ts`,
`eslint.config.js`, `components.json`, `.npmrc`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`.

### 2.1 Núcleo

| Camada | Tecnologia | Versão (`package.json`) |
|---|---|---|
| Linguagem | TypeScript | `~6.0.2` |
| UI | React / React DOM | `^19.2.4` |
| Roteamento | `react-router-dom` | `^7.14.0` |
| Build | Vite | `^8.0.4` |
| CSS | Tailwind CSS | `^4.3.0` (+ `@tailwindcss/vite ^4.3.0`) |
| Componentes | shadcn (CLI `^4.11.0`), `radix-ui ^1.5.0`, `class-variance-authority ^0.7.1`, `clsx ^2.1.1`, `tailwind-merge ^3.6.0`, `lucide-react ^1.8.0` |
| Backend | `@supabase/supabase-js` | `^2.103.0` |
| PWA | `vite-plugin-pwa ^1.2.0` + Workbox (`workbox-* ^7.4.0`) |
| Offline/DB local | Dexie `^4.4.7`, `dexie-react-hooks ^4.4.0`, `idb-keyval ^6.2.2` |
| Formulários/validação | `react-hook-form ^7.78.0`, `@hookform/resolvers ^5.4.0`, `zod ^4.4.3` |
| Tabelas | `@tanstack/react-table ^8.21.3`, `cmdk ^1.1.1` |
| Gráficos | `recharts ^3.8.1` |
| Mapas | `leaflet ^1.9.4`, `react-leaflet ^5.0.0`, `togeojson ^0.16.0`, `xmldom ^0.6.0` |
| Exportação | `exceljs ^4.4.0`, `jspdf ^4.2.1`, `jspdf-autotable ^5.0.7`, `file-saver ^2.0.5` |
| Datas | `date-fns ^4.1.0`, `react-day-picker ^10.0.1` |
| UI diversos | `sonner ^2.0.7` (toasts), `vaul ^1.1.2` (drawer), `next-themes ^0.4.6` |
| Utilitários | `react-hook-form`, `zod` (acima) |

### 2.2 Desenvolvimento

`@playwright/test ^1.59.1`, `vitest ^4.1.4`, `@vitest/coverage-v8 4.1.4`, `@vitest/ui ^4.1.4`,
`@testing-library/{dom ^10.4.2,jest-dom ^6.9.1,react ^16.3.2}`, `fake-indexeddb ^6.2.8`,
`jsdom ^29.0.2`, `shadcn ^4.11.0`, `eslint ^9.39.4` (+ `@eslint/js`, `typescript-eslint`,
`eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals ^17.4.0`),
`@dyad-sh/react-vite-component-tagger ^0.8.0` (tagger de dev), `@types/*`, `@vitejs/plugin-react
^6.0.1`, `@vitest/*`.

### 2.3 Configuração de TypeScript

- `tsconfig.json` apenas referencia os demais.
- `tsconfig.app.json`: `strict: true`, `target: es2023`, `module: esnext`, `moduleResolution:
  bundler`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `erasableSyntaxOnly`,
  `jsx: react-jsx`; **exclui** `src/sw.ts` e `src/__tests__`; alias `@/* → ./src/*`.
- `tsconfig.sw.json` cobre o service worker; `tsconfig.test.json` cobre os testes;
  `tsconfig.node.json` para configs/scripts.

### 2.4 Build (Vite)

`vite.config.ts`:
- `define`: `__APP_BUILD__` (SHA do commit Vercel + data, ou `local`) e `__APP_VERSAO__`
  (`versão (commit)`) — usados em `src/lib/versaoApp.ts`.
- Aliases `@ → ./src`.
- `VitePWA` com estratégia **`injectManifest`**, `srcDir: 'src'`, `filename: 'sw.ts'`,
  `registerType: 'prompt'`. Manifest: id `/`, nome "Máxima Agronegócios", `theme_color #fafaf5`,
  `display: standalone`, `orientation: any`, ícones `pwa-192x192.png` / `pwa-512x512.png` (512
  `maskable`), atalhos "Modo Campo" (`/campo`) e "Histórico" (`/historico`).
- `build.chunkSizeWarningLimit: 1000`; `rolldownOptions.output.codeSplitting` cria os chunks
  `lib-exceljs`, `lib-pdf`, `lib-charts`, `lib-leaflet`, com `includeDependenciesRecursively:
  false` (comentário em `vite.config.ts:91-113`).
- O tagger do Dyad só entra em `vite dev` (`vite.config.ts:22-24`).

### 2.5 Lint

`eslint.config.js` — configuração flat com `@eslint/js` recommended, `typescript-eslint`,
`react-hooks` e `react-refresh`. O CI roda `pnpm lint` com `continue-on-error: true`
(`.github/workflows/ci.yml:38-42`), ou seja, **lint não bloqueia**.

### 2.6 shadcn

`components.json`: style `new-york`, `rsc: false`, `tsx: true`, `tailwind.css: src/index.css`,
`baseColor: neutral`, `cssVariables: true`, aliases `@/components`, `@/lib/utils`, `@/components/ui`,
`@/lib`, `@/hooks`, `iconLibrary: lucide`.

---

## 3. Estrutura de pastas e responsabilidade de cada uma

Árvore de primeiro e segundo nível (sem `node_modules/`, `dist/`, `.git/`):

```
Raiz
├── .env.example                 Modelo das variáveis de ambiente (2 chaves VITE_*)
├── .github/workflows/ci.yml     CI (jobs verify e banco)
├── .hermes/                     Anexos/analises do "Hermes" (ferramenta externa)
├── .opencode/, opencode.json    Configuração do agente OpenCode
├── .planning/                   Planejamento do milestone de design (PROJECT, ROADMAP,
│                                phases/01..08, quick/, research/, codebase/, reports/)
├── ANALISE_OFFLINE_FEATURES.md  Análise (externa) do estado offline de mortalidade/
│                                reposição/confinamento
├── AGENTS.md -> CLAUDE.MD       Regras do repositório (symlink para CLAUDE.MD)
├── CLAUDE.MD                    Regras de ambiente e estilização (tokens Tailwind)
├── DESIGN.md                    Fonte de verdade do design (YAML de tokens + documentação)
├── GLOSSARY.md                  Vocabulário do domínio
├── components.json              Configuração do shadcn
├── eslint.config.js             ESLint flat
├── index.html                   HTML raiz: FOUC do tema, fontes Google, Leaflet CSS,
│                                meta PWA, `<div id="root">`
├── openspec/config.yaml         Config do OpenSpec (só `schema: spec-driven`)
├── package.json, pnpm-*         Manifesto e lockfile (pnpm, `packageManager pnpm@10.34.9`)
├── playwright.config.ts         E2E geral (testDir ./tests/e2e — pasta inexistente)
├── playwright.pwa.config.ts     E2E do PWA (testDir ./tests/e2e-pwa)
├── tsconfig*.json               TypeScript (app, node, sw, test)
├── vercel.json                  Headers de cache/segurança (CSP) + rewrites SPA
├── vite.config.ts, vitest.config.ts
├── public/                      PWA: ícones (192/512, apple-touch, favicon.svg),
│                                icons.svg, "SUBLOGO PNG 2.png"
├── relatorio/                   Relatórios avulsos (RELATORIO.md,
│                                SUPABASE-INTEGRATION-ANALYSIS.md)
├── scripts/                     verificar-env.mjs, verificar-bundle.mjs,
│                                servidor-vercel.mjs (+ .d.mts)
├── docs/                        Documentação (ver §3.1)
├── src/                         Código do app (ver §3.2)
├── supabase/                    migrations/, tests/ (ver §3.3)
└── tests/e2e-pwa/               Testes Playwright do PWA
```

### 3.1 `docs/`

- `docs/arquitetura.md` — mapa técnico do "Sal" e blast radius da issue #48 (30 tabelas, 45 funções,
  37 `SECURITY DEFINER`, tenancy 1 usuário ↔ 1 fazenda, uso real em produção etc.).
- `docs/arquitetura-painel.md` — mapa do "Painel Máxima" a absorver.
- `docs/adr/0001-arquivar-lotes-em-vez-de-apagar.md`, `0003-arquivar-lote-com-animais.md`,
  `0004-central-maxima-evoluir-o-sal.md` (o ADR `0002` está reservado e não existe no repo).
- `docs/auth/sessao-local.md` — prazo e revalidação da sessão offline.
- `docs/ci/ci.yml` — cópia do CI que deveria estar em `.github/workflows/ci.yml` (com aviso).
- `docs/correcoes-revisao-geral/CONTRATO.md` — contrato banco ↔ app da revisão geral.
- `docs/correcoes-revisao-geral/DEPLOY.md` — ordem de deploy (banco antes do app).
- `docs/deploy-ambientes.md` — variáveis de ambiente e passo na Vercel.
- `docs/outbox/README.md` — manual da outbox.
- `docs/specs/0001-limpeza-backups-e-baseline/design.md` e `tasks.md` — design/tarefas da limpeza dos
  backups e baseline de migrations.
- `docs/superpowers/{plans,specs}/2026-07-27-racas-nascimentos*.md` — design de raças/nascimentos.
- `docs/TRANSFERENCIA-OFFLINE.md` — documentação (histórica) da transferência offline.
- `docs/projeto/` — **criada por esta análise** (antes vazia).

### 3.2 `src/`

| Pasta | Responsabilidade | Evidência |
|---|---|---|
| `src/App.tsx`, `src/main.tsx` | Bootstrap, rotas, guard de papel, liga outbox e pacote de campo | `src/App.tsx`, `src/main.tsx` |
| `src/pages/` | Páginas roteadas "finas", em geral wrappers de `features/*` | `src/pages/*.tsx` |
| `src/features/<módulo>/` | Feature-sliced: cada módulo com `components/`, `hooks/`, `services/`, `utils/`, `lib/`, `index.ts` | `src/features/**` |
| `src/entities/lots/` | Regra de negócio pura de lote (arquivamento, efetivo do rebanho, lote do pasto, campos) | `src/entities/lots/` |
| `src/lib/` | Offline (banco local, outbox, pacote de campo, CacheEngine), cliente Supabase, rede, sessão, PWA, limpeza | `src/lib/**` |
| `src/lib/outbox/` | Núcleo da fila de escrita offline (executores, migração, otimista, processador) | `src/lib/outbox/**` |
| `src/components/` | Componentes globais (aviso, navegação, layout, `ui/` do shadcn) | `src/components/**` |
| `src/components/ui/` | 30 componentes shadcn (Radix) | `src/components/ui/*.tsx` |
| `src/hooks/` | Hooks globais (banco local, pacote de campo, pendências, tema, mídia, pull-to-refresh) | `src/hooks/*.ts` |
| `src/contexts/` | `ThemeContext` | `src/contexts/ThemeContext.tsx` |
| `src/services/` | Serviços globais: `transferService`, `pastoService` | `src/services/*.ts` |
| `src/utils/` | Conectividade, offline-ready, geo de pasto, validação | `src/utils/*.ts` |
| `src/types/index.ts` | Tipos do domínio escritos à mão (não gerados do Supabase) | `src/types/index.ts` |
| `src/sw.ts` | Service worker (precache + cache de recursos) | `src/sw.ts` |
| `src/index.css` | Tokens do design system (@theme inline) | `src/index.css` |
| `src/__tests__/` | Testes unitários/de integração (Vitest + Testing Library) | `src/__tests__/**` |
| `src/assets/`, `src/shared/styles/` | Imagens e CSS de proteção do Leaflet | — |
| `src/declarations.d.ts` | Declarações globais (`__APP_BUILD__`, etc.) | `src/declarations.d.ts` |

### 3.3 `supabase/`

- `supabase/migrations/` — 52 arquivos `.sql` + `README.md`.
- `supabase/tests/` — testes SQL de RLS/RPC (um por assunto) + `replica_local/` (réplica local em
  Docker/Postgres 17).

---

## 4. Arquitetura

### 4.1 Fluxo de dados front → Supabase

Há **três caminhos de leitura/escrita**:

1. **Leitura online** — hooks de dados chamam o Supabase REST/PostgREST diretamente
   (`src/hooks/useOfflineData.ts:116-142`), paginando com `buscarTodasAsPaginas` para não perder
   linhas além do limite de 1000 do PostgREST (`src/lib/buscarTodasAsPaginas.ts`).
2. **Leitura offline** — quando o servidor falha ou o aparelho está offline, `useOfflineData` (com a
   opção `local`) lê do **banco local** Dexie (`src/lib/bancoLocal.ts`), pelo escopo
   `fazenda:usuário` (`src/lib/gestaoLocal.ts`, `src/hooks/useBancoLocal.ts`). As telas de campo
   leem exclusivamente do banco local (`src/features/field/services/dadosCampo.ts:64-75`).
3. **Escrita** — toda escrita relevante vira um **item da outbox** gravado no aparelho antes do
   envio (`src/lib/outbox/index.ts:61-67`). A outbox envia por tipo, com idempotência.

O diagrama oficial do repo (`docs/arquitetura.md:63-72`) resume:

```
UI → (leitura online) SB[(Supabase REST/RPC)]
SB → (RPC pacote_de_campo) PK[Pacote de campo] → DX[(Dexie: sal-campo)]
UI → (leitura offline) DX
UI → (toda escrita) OB[Outbox no Dexie] → (executor por tipo, idempotente) SB
OB → (efeito otimista) DX
```

### 4.2 Gerenciamento de estado

- **Sem Redux/Zustand.** O estado de dados vem de:
  - `useOfflineData` (dados com cache + fallback local),
  - `useLiveQuery` do Dexie via hooks `useTabelaLocal`/`useMetaPacote` (`src/hooks/useBancoLocal.ts`),
  - `useSyncExternalStore` para stores de módulo (pacote de campo, service worker, sessão),
  - `useReducer` local (ex.: `useTransferWizard`), `useState`/`useMemo` nas telas.
- Stores de módulo (fora do React): `src/lib/pacoteDeCampo.ts` (estado de download),
  `src/lib/atualizacaoPwa.ts`, `src/lib/estadoServiceWorker.ts`, `src/lib/outbox` (instância única).
- Tema via React Context (`src/contexts/ThemeContext.tsx`) persistido em `localStorage`.

### 4.3 Offline, outbox e sincronização

**Banco local (`sal-campo`)** — `src/lib/bancoLocal.ts`:
- Dexie com **três versões de esquema** (`version(1)`, `version(2)` adiciona fabricação/estoque,
  `version(3)` adiciona plano tático — `src/lib/bancoLocal.ts:247-286`). Chave primária composta
  `[escopo+id]`. Tabelas do pacote: `farms, lots, pastures, retiros, supplements, breeds, profiles,
  retiro_capatazes, distribuicoes, mortes, nascimentos, transferencias, pastos_disponiveis,
  pasture_assessments, confinement_data, replacement_data, supplement_ingredients,
  supplement_formulas, supplement_batches, supplement_batch_ingredients, estoque_movimentos,
  sistemas_terminacao, entradas_planejadas` (constante `TABELAS_DO_PACOTE`), mais `outbox`,
  `outbox_meta`, `kv`, `meta`.
- **Escopo = `<farmId>:<userId>`** (`escopoDe`, `src/lib/bancoLocal.ts:51-54`). Isolamento total entre
  usuários/fazendas no mesmo aparelho.
- **Gravação atômica**: `gravarPacote` valida (`validarPacote`) e troca todos os conjuntos numa
  transação Dexie; se algo falhar, nada muda (`src/lib/bancoLocal.ts:547-603`). Recusa
  "pacote suspeito" (pacote vazio substituindo pacote bom) via `conferirPacoteNaoSuspeito`
  (`src/lib/bancoLocal.ts:497-517`), com tolerância de 30 dias (`IDADE_MAXIMA_PACOTE_PROTEGIDO_MS`).
- Reaplicação de efeitos otimistas dentro da transação do pacote
  (`definirReaplicadorOtimista`, chamado por `criarReaplicadorDoPacote` em
  `src/lib/outbox/ligar.ts:70-76`).

**Pacote de campo** — `src/lib/pacoteDeCampo.ts`:
- Baixa a RPC `pacote_de_campo(p_farm_id)`, timeout de 90 s (`TIMEOUT_RPC_PACOTE_MS`).
- Gatilhos: migração do cache antigo, abertura/login, `online`, `visibilitychange` (se o pacote tem
  mais de 1 h — `IDADE_MAXIMA_AO_VOLTAR_MS`), `app:data-synced` e `app:sessao-pronta`
  (`iniciarAtualizacaoAutomatica`, `src/lib/pacoteDeCampo.ts:273-341`).
- Uma execução por escopo; chamadas concorrentes compartilham a mesma promessa
  (`src/lib/pacoteDeCampo.ts:201-244`).
- Migração do cache antigo (idb-keyval) para o banco local: `src/lib/migrarCacheAntigo.ts` monta um
  pacote parcial `origem: 'cache-antigo'` a partir das chaves `cache_*`.

**CacheEngine** — `src/lib/CacheEngine.ts`:
- Cache chave/valor no idb-keyval (`cache_<chave>`), hoje **sem expiração** (`ttl` ignorado na
  leitura); `isDataStale` só responde pela idade. Usado principalmente pelo perfil (`profile_<id>`) e
  por telas que ainda não migraram para o banco local.
- LRU quando `maxEntries` é passado; entradas `campo_`/`campo_`-prefixadas são protegidas do LRU.
- Monitor de cota a cada 5 min (`startQuotaMonitor`) e auto-cleanup a cada 30 min
  (`startAutoCleanup`), que hoje só avisa em `cache:quota-warning` do uso ≥ 80%.

**Outbox** — `src/lib/outbox/` (documentação em `docs/outbox/README.md`):
- Tipos de operação (`src/lib/outbox/tipos.ts:22-36`): `abastecimento`, `transferencia`, `morte`,
  `nascimento`, `nascimento_reverter`, `lote_criar`, `lote_editar`, `lote_ajustar_quantidade`,
  `lote_excluir`, `suplemento`, `batida`, `confinamento`, `reposicao`.
- Item guarda `id` (uuid, **também a chave de idempotência**), `seq` (FIFO global), `tipo`,
  `payload`, `estado` (`pendente|enviando|falhou`), `tentativas`, `proximaTentativa`, `erro`,
  `dependeDe`, `cria`, `usa`, `criadoEm`, `usuarioId`, `farmId`.
- Executores: `src/lib/outbox/executores/{campoETransferencia,rebanho,suplementosConfinamentoReposicao}.ts`.
- Erros: `classificarErroOutbox` (`src/lib/outbox/classificacao.ts:183-188`) classifica em
  `sem-sessao`, `sem-rede`, `temporario`, `permanente`. Backoff 30 s × 2ⁿ, teto 30 min, jitter 10%,
  máximo 8 tentativas temporárias (`src/lib/outbox/constantes.ts:11-21`).
- Disparos: `online`, `visibilitychange`, a cada 60 s com app visível, ao enfileirar e quando o
  backoff vence; uma aba por vez via `navigator.locks`, sincronização entre abas por
  `BroadcastChannel('outbox')` (`src/lib/outbox/index.ts`, `docs/outbox/README.md:100-107`).
- Efeito otimista gravado no banco local com marcas `_pendentes`, `_desfazer`, `_removido`,
  `_otimista`, `_aplicado`, `_estoqueNegativo` (`src/lib/outbox/otimista.ts`).
- Fila **escopada** por identidade (`definirIdentidadeOutbox`); itens de outra identidade ficam
  congelados (`src/lib/outbox/index.ts:185-188`; `docs/outbox/README.md:62-71`).
- Migração das filas antigas (idb-keyval e banco `maxima_outbox`): `src/lib/outbox/migracao/**`.
- Limites: 5000 itens (`LIMITE_OUTBOX`), aviso a partir de 500 (`AVISO_OUTBOX`), mínimo ~1 MB livre
  para enfileirar (`ESPACO_MINIMO_BYTES`).

**Sessão pronta** — `src/lib/sessaoPronta.ts`: garante access token válido antes de sincronizar;
pinga o Supabase (`temInternetDeVerdade`), renova o token se faltar < 60 s
(`MARGEM_RENOVACAO_MS`), dispara `app:sessao-pronta` só quando muda.

### 4.4 PWA

- **Service worker** (`src/sw.ts`): `injectManifest` + Workbox.
  - Navegação: `index.html` do precache (`createHandlerBoundToURL('/index.html')`), funciona offline
    em qualquer rota; catch handler devolve o `index.html` do precache para documentos.
  - **Supabase NÃO passa pelo SW** (decisão explícita — `src/sw.ts:10-13`).
  - Fontes Google: `CacheFirst` 365 dias; imagens locais: `StaleWhileRevalidate` 30 dias;
    tiles OSM/Leaflet: `CacheFirst` 30 dias/500 entradas; Leaflet CDN: `CacheFirst` 90 dias.
  - `activate` apaga caches obsoletos (`supabase-api-cache`, `pages-cache`) e faz `clients.claim()`.
  - `message SKIP_WAITING` para troca de versão.
- **Atualização (`registerType: 'prompt'`)** — `src/lib/atualizacaoPwa.ts`,
  `src/lib/politicaAtualizacao.ts`, `src/lib/podeAtualizar.ts`, `src/components/PWAUpdateToast.tsx`:
  - O aviso aparece **sempre** que há versão nova; a troca "livre" só quando `aguardando === 0`.
  - Escalonamento: versão esperando > 7 dias (`PRAZO_ATUALIZACAO_MS`) ou aviso dispensado 3 vezes
    (`MAX_DISPENSAS`) é aplicada na **próxima abertura**, com `role=alertdialog` bloqueante.
  - Verificação a cada 1 h e ao voltar para a frente/ao voltar a internet
    (`agendarVerificacoes`), com intervalo mínimo entre verificações de 5 min.
- **Armazenamento** — `src/lib/instalacaoPwa.ts`, `src/components/AvisoArmazenamento.tsx`:
  pede `navigator.storage.persist()`; avisa sobre instalação, iOS (dados somem após 7 dias sem uso)
  e persistência negada; alerta de espaço ≥ 80% (`LIMITE_AVISO_ESPACO`).
- **Estado do SW** — `src/lib/estadoServiceWorker.ts`, `src/components/AvisoServiceWorker.tsx`,
  `src/components/EstadoOfflineDoApp.tsx`: estados `verificando|ativo|nao-instalado|erro|sem-suporte`;
  guarda até 5 erros (`sal:erros-sw`); prazo de 15 s para ativação.

### 4.5 Autenticação e papéis/permissões

- **Cliente Supabase**: `src/lib/supabase.ts` cria o cliente com `fetchComTimeout`; valida o formato
  em `src/lib/supabaseConfig.ts` (host `*.supabase.co` ou localhost; recusa chave `service_role`/
  `sb_secret_`).
- **`useAuth`** (`src/features/auth/hooks/useAuth.ts`, 529 linhas) é a peça central:
  1. Na abertura lê o **usuário local** (`src/features/auth/usuarioLocal.ts`, idb-keyval
     `usuario_local`) e libera o app **na hora**, offline; o online roda em segundo plano.
  2. Só **apaga dados** quando o supabase-js emite `SIGNED_OUT` ou `getSession()` devolve erro **não
     retryable** (`deslogar(true)` → `encerrarSessaoLocal`). Erro de rede mantém o usuário local.
  3. Se a sessão some do localStorage mas há cópia local, tenta restaurar (`recuperarSessao.ts`,
     `setSession` com os tokens da cópia).
  4. Perfil revalidado pelo menos a cada 24 h (`REVALIDAR_PERFIL_A_CADA_MS`), conferido a cada 30 min
     e ao voltar ao app; rebaixamento de cargo vale na hora.
  5. Prazo da sessão local: ≤ 7 dias normal; 7–30 dias `expirado` (tela `SessaoExpirada`); > 30 dias
     apaga dados (`src/features/auth/usuarioLocal.ts:46-77`; `docs/auth/sessao-local.md`).
- **Perfil/membros**: busca `profiles` com `retiro_capatazes(retiro_id)` para montar `retiro_ids`
  (`src/features/auth/hooks/useAuth.ts:83-108`). `GET` perfil, `PATCH` só de `full_name` e
  `theme_preference` (RLS/policy).
- **Guard de rotas** — `src/features/auth/components/RequireRole.tsx` + tabela
  `PAPEIS_POR_ROTA` (`src/features/auth/permissoes.ts:57-76`). Rota desconhecida → só admin.
- **Convites** — `src/features/auth/services/conviteService.ts`, `/convite/:token`; o vínculo real
  acontece no banco pelas RPCs `aceitar_convite`/`criar_fazenda` ou pelo trigger `handle_new_user`.
- **Logout** — `src/features/auth/encerrarSessaoLocal.ts`: congela a outbox, apaga dados locais
  (`limparDadosLocais`), apaga o usuário local, libera novo login (`aguardarEncerramento`).
  `suspenderSessaoLocal` (logout automático) **não** apaga dados, só os tokens.

---

## 5. Funcionalidades / módulos / telas

### 5.1 Tabela de rotas

Fonte: `src/App.tsx:106-164`. Rotas filhas herdam permissão da rota pai
(`src/features/auth/permissoes.ts:79-89`).

| Rota | Tela | Papéis (`PAPEIS_POR_ROTA`) | Carregamento | Página/Componente |
|---|---|---|---|---|
| `/dev/components` | DevComponents | (só `vite dev`) | lazy condicional | `src/pages/DevComponents.tsx` |
| `/` | Início / Dashboard (mobile) | TODOS | eager | `src/pages/Dashboard.tsx` → `MobileHome`/`Dashboard` |
| `/dashboard` | Dashboard | admin/controller/foreman | eager (`DashboardPage`) | `src/features/dashboard/components/DashboardPage.tsx` |
| `/pastagens-analytics` | Pastagens (analytics) | GESTAO | lazy | `src/features/dashboard/components/PastureAnalyticsPage.tsx` |
| `/pastos` | Pastos & Mapa | OPERACAO | eager (`PasturesLayout`) | `src/features/pastures/components/PasturesPage.tsx` |
| `/pastos/retiros` | Retiros | OPERACAO | eager | `src/features/pastures/components/PastureRetirosPage.tsx` |
| `/pastos/cadastro` | Cadastro de pasto | OPERACAO | eager | `src/features/pastures/components/PastureCadastroPage.tsx` |
| `/pastos/importacao` | Importação geográfica | OPERACAO | lazy | `src/features/pastures/components/PastureImportacaoPage.tsx` |
| `/rebanho` | Rebanho | OPERACAO | lazy | `src/features/herd/components/HerdPage.tsx` |
| `/campo` | Modo Campo | CAMPO | eager | `src/features/field/components/FieldModePage.tsx` |
| `/pronto-para-o-campo` | Antes de sair para o campo | TODOS | eager | `src/features/field/components/ProntoParaCampoPage.tsx` |
| `/historico` | Histórico/Relatórios | GESTAO | lazy | `src/features/reports/components/ReportsPage.tsx` |
| `/confinamento` | Confinamento | SO_ADMIN | lazy | `src/features/confinement/components/ConfinementPage.tsx` |
| `/reposicao` | Reposição | SO_ADMIN | lazy | `src/features/replacement/components/ReplacementPage.tsx` |
| `/plano-tatico` | Plano tático | GESTAO | lazy | `src/features/plano-tatico/components/PlanoTaticoPage.tsx` |
| `/suplementos` | Suplementos | SUPLEMENTOS (admin/controller) | lazy | `src/features/supplements/components/SupplementsPage.tsx` |
| `/suplementos/fabricacao` | Fabricação | SUPLEMENTOS | lazy | `.../FabricacaoPage.tsx` |
| `/suplementos/estoque` | Estoque | SUPLEMENTOS | lazy | `.../EstoquePage.tsx` |
| `/usuarios` | Equipe | SO_ADMIN | lazy | `src/features/users/components/UsersPage.tsx` |
| `/transferencia` | Transferir (wizard) | OPERACAO | eager | `src/features/transfers/components/TransferWizardPage.tsx` |
| `/transferencias` | Histórico de transferências | GESTAO | lazy | `src/features/transfer-history/components/TransferHistoryPage.tsx` |
| `/aprovacoes` | Aprovações | GESTAO | lazy | `src/features/approvals/components/ApprovalsPage.tsx` → `TransferApprovals` |
| `/pendencias` | Pendências | TODOS | eager | `src/features/pendencias/components/PendenciasPage.tsx` |
| `/configuracoes` | Configurações | TODOS | lazy | `src/features/settings/components/SettingsPage.tsx` |
| `/login`, `/signup`, `/convite/:token` | Auth | (sem sessão) | eager | `src/pages/{Login,Signup}.tsx`, `ConvitePage` |
| `*` (sem sessão) | redireciona `/login` | — | — | `src/App.tsx:161` |

### 5.2 Módulo por módulo

**a) Auth (`src/features/auth/`)** — login, cadastro, convites, sessão offline, guard. Componentes
`LoginForm`, `SignupForm`, `AuthLayout`, `ConvitePage`, `SemFazenda`, `SessaoExpirada`,
`RequireRole`; hooks `useAuth`, `useSair`; serviços `authService`, `conviteService`; utilidades
`usuarioLocal`, `recuperarSessao`, `encerrarSessaoLocal`, `purgarEscopoLocal`, `permissoes`.
`SemFazenda` permite criar fazenda (RPC `criar_fazenda`) ou aceitar um convite guardado. `SessaoExpirada`
permite exportar as pendências antes de exigir internet.

**b) Modo Campo (`src/features/field/`)** — a tela mais "offline" do app. Fluxo de 3 views em
`FieldModePage.tsx`: escolher **retiro** → iniciar **rota** → registrar **abastecimento** por lote.
- `useFieldMode.ts` (619 linhas) monta a rota a partir do banco local
  (`montarDadosDoCampo`), calcula a meta de sacos (`calcularMetaDoLote`), guarda a entrega
  **sempre pela outbox** e registra a geolocalização com timeout de 10 s (`obterLocalizacao`).
- Regra da meta: `kg = cabeças × consumo_g_dia × 7 / 1000`; `sacos = ceil(kg / pesoDoSaco)`
  (`src/features/field/lib/rotaCampo.ts:73-82`). **Nunca chuta 30 kg**: sem `bag_weight_kg` da
  fazenda, bloqueia o lançamento (`AVISO_SEM_PESO_SACO`).
- Modo retroativo (só admin) permite escolher a data da entrega.
- `ProntoParaCampoPage` avalia a prontidão offline (`avaliarStatusDoCampo` em
  `src/features/field/lib/statusDoAparelho.ts`) e mostra o que falta; `CardProntoParaCampo` é a
  versão compacta usada no `MobileHome`.
- Status de entrega por lote: `pendente` | `enviado` | `falhou` (`montarStatusEntregas`).

**c) Rebanho (`src/features/herd/`)** — lotes, nascimentos e aba de arquivados.
- `useHerd.ts` lê tudo do banco local; `useVisaoOtimistaLotes` aplica efeitos da outbox;
  `useMarcasDosLotes` marca lotes com lançamento não enviado/problema; `useLotesComReversaoPendente`.
- `HerdPage.tsx` tem 3 abas: `lots`, `births`, `archived`.
- `LotForm` valida `validarNovoLote`, detecta pasto ocupado e nome repetido, e na edição separa
  "editar campos" de "ajustar quantidade" (dois itens da outbox — ver §7).
- `BirthFormModal`/`BirthHistoryTab`/`useBirths` — nascimento por raça+sexo (idempotente).
- `ArchivedLotsTab` — admin desarquiva (exige internet).
- `BulkLotForm` — cadastro de vários lotes de uma vez (um item da outbox por lote).
- Utilitários: `composicaoDoLote`, `dataLocal` (fuso do aparelho), `lotesLocais`,
  `marcasDosLotes`, `formularioLote`, `erroDeRede`, `linhasEmMassa`.

**d) Mortalidade (`src/features/mortality/`)** — `DeathFormModal`, `DeathHistoryTab`,
`useMortality`, `mortalityService`. Registro pela outbox (`morte`), com aviso de baixa dupla
(`acharMortePendenteIgual`); reversão pela RPC `reverter_morte` ou descarte se ainda na outbox.

**e) Pastos (`src/features/pastures/`)** — pastos, retiros, cadastro, importação KML, mapa Leaflet
e insights agronômicos (`AreaEfficiencyDonut`, `BotanicalInsights`, `StructuralInsights`,
`WeedInfestationCrossChart`).
- `usePastures` lê retiros/pastos/lotes/suplementos do banco local; **cochos (`reservoirs`) ainda
  usam o cache antigo** (`useOfflineData` sem `local`) — comentário em `usePastures.ts:21`.
- `PastureImportacaoPage` (696 linhas): parseia KML (`parseKmlToPastures` em `src/utils/pastureGeo.ts`),
  agrupa por prefixo de nome, vincula a retiros (existentes ou cria novos com INSERT direto em
  `retiros`), grava pastos com INSERT direto em `pastures` — **exige internet** e compara com o
  servidor para não duplicar.
- `PastureCadastroPage`, `PastureRetirosPage`, `PastureMap`/`PastureMapLazy` (Leaflet, lazy).
- `pastureService.ts` expõe `excluirRetiro` (RPC `excluir_retiro`) e `excluirPastures` (RPC
  `excluir_pastures`), ambas exigindo internet.

**f) Transferências (`src/features/transfers/` + `src/services/transferService.ts`)** — assistente
em 3 etapas (origem → destino → revisão) com `useTransferWizard` (reducer). Criação **sempre pela
outbox**; online tenta esperar o envio real (`acompanharEnvio`, espera até 8 s). `TransferApprovals`
lista/decide aprovações; `TransferService` também conta aprovações pendentes e assina Realtime
(`subscribeApprovals`). `executarTransferenciaRpc.ts` centraliza o contrato com a RPC e o payload.

**g) Histórico de transferências (`src/features/transfer-history/`)** — paginação de 50
(`TAMANHO_PAGINA_TRANSFERENCIAS`); offline ou erro de rede cai nas transferências do pacote (90
dias) com aviso `AVISO_HISTORICO_DO_APARELHO`.

**h) Relatórios (`src/features/reports/`)** — `ReportsPage` (Histórico) com filtros de período/retiro,
seleção de linhas, KPIs (sacos, kg, pastos atendidos), tabelas e exportação PDF/Excel.
- `useReports.ts` faz 8+ chamadas `useOfflineData` (distribuições, lotes, suplementos, pastos,
  retiros, fazenda, perfis, transferências) com fallback local; limite o período ao histórico do
  aparelho (janela do pacote).
- `exportService.ts` (969 linhas): gera PDF de auditoria (`generateAuditPDF`), PDF de desvios
  (`generateDeviationsPDF`) e Excel (`exportToExcel`) com jsPDF + autoTable + ExcelJS + file-saver.
- Utilitários puros: `desvios.ts`, `metaDoPeriodo.ts`, `periodo.ts`, `sacos.ts`, `pastos.ts`.
- `PeriodoAplicado` (hook `usePeriodoAplicado`): só aplica o período após pausa na digitação.

**i) Dashboard (`src/features/dashboard/`)** — `DashboardPage`, `PastureAnalyticsPage`, gráficos
`ConsumptionChart`, `PlanVsActualChart`, `GraficosLazy`, `StatCards`, `DashboardSkeleton`.
- `useDashboard.ts` calcula rebanho atual, consumo semanal, sacos e viagens.
- `utils/calculosDashboard.ts` e `calculosPastagem.ts` reconstroem o rebanho dia a dia (ver §7).
- `hooks/movimentosDoRebanho.ts`, `useDistributionCharts`, `useMonthlyConsumption`.

**j) Suplementos (`src/features/supplements/`)** — `SupplementsPage` (cadastro de suplementos e
fórmulas), `FabricacaoPage` (batidas), `EstoquePage` (insumos/entradas/ajustes), `SupplementCard`,
`SupplementForm`, `BatidasEmConflito`.
- `supplementsService.ts`: criar/excluir suplemento pela outbox; registrar batida pela outbox;
  insumo (criar/atualizar/excluir) **exige internet**; entrada/ajuste de estoque por RPC
  (`registrar_entrada_estoque`, `ajustar_estoque`) **exigem internet**.
- Fórmulas: leitura online → servidor; offline → banco local (se o pacote tem
  `supplement_formulas`) → cache antigo (`lerFormula`, três origens).
- `lib/estoqueLocal.ts`, `lib/validarEstoqueBatida.ts`, `hooks/useSuplementosPendentes.ts` (aplica
  suplementos ainda na outbox na UI).

**k) Confinamento e Reposição (`src/features/{confinement,replacement}/`)** — dashboards mensais por
retiro/período. Ambos usam `useOfflineData` com fallback local (`confinement_data`,
`replacement_data`) e gravam pela outbox. Regra de "um lançamento por (retiro, ano, mês)"
(`src/lib/registrosMensais.ts`; `PeriodoOcupadoError`). `aggregation.ts` mescla linhas por período
com médias ponderadas (ver §7).

**l) Plano tático (`src/features/plano-tatico/`)** — cronograma de abates, entradas planejadas e
sistemas de terminação (`PlanoTaticoPage` com 3 abas). **Escrita só online** (sem outbox —
decisão em `planoTaticoService.ts:1-8`); leitura local-first. `lib/planoTatico.ts` é o módulo puro
de cálculo (cronograma, saída para abate, arrobas). Vocabulário em `GLOSSARY.md`.

**m) Equipe (`src/features/users/`)** — `UsersPage`, `TeamTable`, `TeamCard`, `InviteSection`,
`RetiroManager`, `RoleBadge`; hooks `useTeam`; serviço `usersService` (RPCs
`atualizar_cargo_membro`, `remover_membro_equipe`; convites RPC `criar_convite`/`revogar_convite`;
vínculos de retiro direto em `retiro_capatazes`). **Todas exigem internet.**

**n) Aprovações (`src/features/approvals/`)** — wrapper de `TransferApprovals`.

**o) Pendências (`src/features/pendencias/`)** — tela única de itens da outbox: lista em ordem de
envio, estado por item (`estadoDoItem`), ações "Tentar de novo", "Corrigir"
(`CorrigirPendenciaDialog`), "Descartar" (com dependentes) e "Exportar pendências"
(JSON `pendencias-AAAA-MM-DD.json`). `ContadorPendencias` é a faixa fixa "N aguardando envio · N com
problema" no layout.

**p) Configurações (`src/features/settings/`)** — `SettingsPage` com `FarmSettingsForm`
(`bag_weight_kg`, `vehicle_capacity_kg`; admin), `ProfileInfo` (nome), `EstadoOfflineDoApp`,
`AtualizacaoDoApp` (versão em uso + verificação manual), seletor de tema; hooks `useSettings`,
`useBreeds`; serviços `settingsService`, `breedService`.

**q) Layout (`src/features/layout/`)** — `AppLayout.tsx` (sidebar desktop colapsável, header mobile,
faixa MODO OFFLINE, `ContadorPendencias`, `BottomNav`, `ErrorBoundary`, `React.Suspense`). O menu é
gerado de `PAPEIS_POR_ROTA` e o item "Aprovações" recebe badge com a contagem
(Realtime via `TransferService.subscribeApprovals`).

**r) Componentes globais (`src/components/`)** — `BottomNav` (menu horizontal mobile com swipe/scroll,
indicador de conexão, tema, sair), `MobileHome` (grade de módulos no `/`), `Logo`, `ErrorBoundary`,
`AvisoArmazenamento`, `AvisoServiceWorker`, `AvisoDadosLocais`, `SeloIdadeDados`,
`PWAUpdateToast`, `EstadoOfflineDoApp`, `AtualizacaoDoApp`, `SemDadosDoCampo`, `OfflineFallback`,
`CowIcon` e `pastures/PasturesSubNav`, além de `ui/` (shadcn).

---

## 6. Modelo de dados (a partir das migrations)

> **Aviso importante do próprio repositório:** o histórico de migrations foi importado de outro
> projeto e **não reconstrói o banco**. A fonte da verdade é o `pg_dump --schema-only`
> (`supabase/migrations/README.md:5-11,53-65`). As migrations `0000`…`0048` cobre as partes
> versionadas; há itens no histórico do banco sem arquivo no repo e vice-versa.

### 6.1 Tabelas

Tabelas criadas/citadas pelas migrations do repo (fora de `auth`, `storage`, `supabase_migrations`):

| Tabela | Origem/evidência | Observações |
|---|---|---|
| `farms` | `0045_farms_settings_admin.sql` (policies); campos usados em `src/types/index.ts:1-8` | `owner_id`, `bag_weight_kg`, `vehicle_capacity_kg`, `name`; `painel_farm_id` citado em `docs/arquitetura.md` |
| `profiles` | `0035_seguranca_perfis_convites.sql`, `0031` | `farm_id`, `role`, `full_name`, `theme_preference` (migration `0001`), `painel_profile_id`/`painel_farm_id` |
| `retiros` | usada em policies (`0043`), RPC `excluir_retiro` | `name`, `farm_id` |
| `retiro_capatazes` | `0009`/`0013`/`0014`/`0035` | vínculo `profile_id` ↔ `retiro_id` |
| `pastures` | `0028`, `0032`, `0034` | `retiro_id`, `name`, `geometry` (GeoJSON), `capacity`, + campos agronômicos (em `src/types/index.ts:35-59`) |
| `reservoirs` | `0028` (FK de `distributions`) | cochos; `pasture_id`, `capacity_kg` |
| `lots` | `0028`, `0030`, `0033` | `farm_id`, `pasture_id`, `supplement_id`, `animal_count`, `animal_category`, `animal_sex`, `average_weight_kg`, `breed_ids`; arquivamento: `arquivado_em`, `arquivado_por`, `motivo_arquivamento`, `animais_ao_arquivar` |
| `distributions` | `0000`, `0018`, `0021`, `0028` | abastecimento: `lot_id`, `reservoir_id`, `amount_delivered_kg`, `delivery_date`, `delivered_by`, `cocho_quality`, `has_reservoir`, `reservoir_bags_before/added`, `cocho_bags_added`, `notes`, colunas legadas de foto, `latitude`/`longitude` |
| `supplements` | `0036`, `0041` | `farm_id`, `name`, `consumption_g_day`, `animal_category`, validade por mês |
| `supplement_ingredients` | `0036`, `0044` | `unit` (default `kg`), `unit_cost`, `current_stock`, `min_stock`; CHECK `current_stock >= 0` NOT VALID |
| `supplement_formulas` | `0041` | fórmula por suplemento × insumo |
| `supplement_batches` | `0026`, `0036`, `0039`, `0046` | batidas; `idempotency_key` UNIQUE, `autor_id` (0046) |
| `supplement_batch_ingredients` | `0026`, `0036` | insumos consumidos por batida |
| `estoque_movimentos` | `0039` | livro-caixa: `tipo` (`entrada|ajuste|batida|estorno`), `quantidade` com sinal, `saldo_apos`, `batch_id`, `created_by` |
| `breeds` | `0034` | raças por fazenda |
| `births` | `0034` | `farm_id`, `lot_id`, `pasture_id`, `birth_date`, `quantity`, `idempotency_key` UNIQUE |
| `birth_details` | `0034` | `birth_id`, `breed_id`, `sex`, `quantity` |
| `mortes` | `0022`, `0027`, `0037` | `farm_id`, `lot_id`, `quantity`, `death_date`, `cause`, `cause_details`, `notes`, `registered_by`, `idempotency_key` UNIQUE, `breed_id`, `sex` |
| `transferencias` | `0002`, `0032` | `pasture_origem_id`, `tipo`, `quantidade_total`, `destinos` (jsonb), `usuario_id`, `usuario_nome`, `status`, `erro_mensagem`, `lote_origem_id`, `lote_origem_nome`, `lote_origem_arquivado`, `reverted_at` (migration `0012`) |
| `transferencias_aprovacoes` | `0031`, `0032` | `transferencia_id`, `retiro_destino_id`, `capataz_id`, `status`, `resposta_motivo`, `respondido_em/por` |
| `pasture_bloqueios` | `0003` | lock temporário de pasto por usuário (5 min), com trigger de limpeza |
| `pasture_assessments` | `0040`, `0041` (no pacote) | avaliações de pasto (32 colunas citadas em `docs/arquitetura-painel.md`) |
| `confinement_data` | `0040`, `0041` | lançamentos mensais de confinamento |
| `replacement_data` | `0040`, `0041` | lançamentos mensais de reposição |
| `notificacoes` | `0031`, `0035`, `0048` | `usuario_id`, `tipo` (CHECK em 0048), `titulo`, `mensagem`, `metadados` |
| `convites` | `0035`, `0048` | `farm_id`, `token` (UNIQUE), `role`, `created_by`, `expira_em`, `usado_por/em`, `revogado_em`, `email`, `aceito_email` |
| `lot_ajustes_quantidade` | `0047` | registro de idempotência/versão de ajuste de lote (RLS sem policy; só RPC escreve) |
| `sync_logs` | citada em `docs/arquitetura.md:85` | tabela técnica |
| `_supabase_keepalive` | `0015`/`0016`/`0017` | ping de keepalive via pg_cron (sem dados de negócio) |
| `sistemas_terminacao` | `20261127120000_plano_tatico.sql` | `farm_id`, `nome` (único por fazenda, `lower`), `dias_padrao`, `capacidade`, `ativo` |
| `entradas_planejadas` | `20261127120000_plano_tatico.sql` | `farm_id`, `sistema_id`, `retiro_id`, `data_entrada`, `cabecas`, `dias`, `categoria`, `sexo`, `peso_entrada_kg`, `gmd_kg`, `observacao`, `situacao`, `data_entrada_real`, `cabecas_reais`, `criado_por` |
| `lot_ajustes_quantidade` | `0047` | ver acima |

> As tabelas `plano_contas`, `importacoes_lote`, `despesas`, `despesa_revisoes`, `llm_config`,
> `app_config` **aparecem no histórico do banco mas NÃO existem** em produção; o README manda **não
> recriá-las** (`supabase/migrations/README.md:34-47`).

### 6.2 Relações e invariantes (constraints/índices)

- **Um lote ativo por pasto**: índice único parcial `lots_um_ativo_por_pasto ON lots(pasture_id)
  WHERE arquivado_em IS NULL AND pasture_id IS NOT NULL` (`0033_um_lote_ativo_por_pasto.sql:58-60`).
- `lots.animal_count >= 0` (`0033`); `animais_ao_arquivar >= 0` e
  `lots_arquivado_sem_animais` (`0030:34-36`).
- `distributions.lot_id` e `mortes.lot_id` → `ON DELETE RESTRICT`; `distributions.reservoir_id` →
  `ON DELETE SET NULL` (`0028:43-55`).
- `supplement_ingredients.current_stock >= 0` (CHECK NOT VALID, `0036:32-33`).
- FKs de `estoque_movimentos` para `farms`, `supplement_ingredients`, `supplement_batches`,
  `profiles` (`0039:236-247`).
- `births.idempotency_key` UNIQUE (`0034`); `mortes.idempotency_key` UNIQUE (`0027`);
  `supplement_batches.idempotency_key` UNIQUE (`0026`); `convites.token` UNIQUE (`0035`).
- `notificacoes.tipo` CHECK (`0048`).
- `entradas_planejadas`: CHECKs de cabeças (1–1.000.000), dias (1–1000), sexo, peso, gmd, situação,
  datas plausíveis (2000–2100), e "realizada exige data/cabeças reais"
  (`20261127120000_plano_tatico.sql:82-97`).
- Índices relevantes: `idx_mortes_*`, `idx_transferencias_*`, `lots_pasture_ativos_idx` (parcial),
  `estoque_movimentos_*_idx`, `entradas_planejadas_*_idx`, `convites_farm_idx`,
  `sistemas_terminacao_farm_nome_uidx` (único em `farm_id, lower(nome)`).

### 6.3 RLS e privilégios

- **Todas** as tabelas de `public` têm RLS ligado (`docs/arquitetura.md:83`).
- Migrations que fecharam segurança: `0009`, `0010`, `0013`, `0018`, `0020`, `0023`, `0028`, `0035`,
  `0038` (remove leitura anônima), `0039` (anon sem escrita; `search_path` fixo; funções-guarda só
  respondem sobre o próprio usuário), `0042` (policies `TO public` → `TO authenticated`; REVOKE de
  `get_farm_name`/`listar_mortes`/`get_user_farm_id`/`get_user_role`; `_contexto_privilegiado` só
  service_role), `0043` (remove DELETE direto em `retiros`), `0044` (estoque só por RPC; triggers
  `_proteger_estoque`, `_proteger_estoque_inicial`, `_registrar_estoque_inicial`), `0045` (policies
  de `farms` + `admin` salva configurações), `20261127120000` (RLS do plano tático:
  leitura admin/controller/foreman; escrita admin/controller; anon nada).
- **`profiles`**: `authenticated` só pode `UPDATE (full_name, theme_preference)`;
  `INSERT`/`UPDATE` diretos revogados; papel e fazenda só por RPC (`0035:31-32`).
- **`farms`**: UPDATE por coluna (`name, bag_weight_kg, vehicle_capacity_kg`) para o admin da própria
  fazenda (`0045:47-49`).
- **`convites`**: só o admin da fazenda SELECT/UPDATE (`revogado_em`) (`0035:59-71`).
- **`estoque_movimentos`**: SELECT da fazenda; escrita só por RPC (`0039:251-258`).
- **`lot_ajustes_quantidade`**: RLS sem policy (só a RPC escreve) (`0047:31-32`).
- **`sistemas_terminacao`/`entradas_planejadas`**: ver §6.3 acima.

### 6.4 Funções / RPCs (assinatura e papel)

**Transferências** (`0032`, `0039`):
- `executar_transferencia(p_transferencia_id, p_pasture_origem_id, p_tipo, p_quantidade_total,
  p_destinos jsonb, p_usuario_id, p_usuario_nome, p_farm_id, p_retiro_origem_nome, p_pasture_origem_nome,
  p_retiro_destino_id, p_retiro_destino_nome, p_lote_origem_id)` — idempotente por
  `p_transferencia_id`; autoriza por `auth.uid()`; sem destinos com retiro de destino vira
  `aguardando_aprovacao`.
- `_aplicar_transferencia(p_transferencia_id)` — interna; executa a transferência já gravada.
- `responder_aprovacao_transferencia(...)` — decide aprovações; uma rejeição basta; ao aprovar tudo,
  aplica.
- `reverter_transferencia(p_transferencia_id)` — só admin; desfaz conforme `acao` de cada destino.
- `listar_pastures_disponiveis(p_farm_id)` — pastos para destino; capataz só dos retiros dele.

**Lotes/pastos/nascimentos** (`0028`, `0030`, `0034`, `0039`, `0047`):
- `excluir_lote(p_lot_id, p_motivo, p_zerar_animais)` — apaga/arquiva; com animais só arquiva com
  confirmação.
- `desarquivar_lote(p_lot_id)` — só admin; recusa se o pasto já tem lote ativo (`PASTO_OCUPADO`).
- `excluir_pastures(p_pasture_ids uuid[])` — recusa pasto com animais/histórico; arquiva lotes
  zerados.
- `excluir_retiro(p_retiro_id)` — só admin; recusa com animais/histórico.
- `ajustar_quantidade_lote(p_lot_id, p_nova_quantidade, p_motivo, p_quantidade_base, p_idempotency_key)`
  — versão da `0047`; confere a contagem lida e é idempotente.
- `registrar_nascimento(p_idempotency_key, p_farm_id, p_pasture_id, p_birth_date, p_details jsonb,
  p_notes)` — soma no lote ativo do pasto ou cria "Bezerros - <pasto>".
- `reverter_nascimento(p_birth_id)` — só admin.

**Mortes** (`0022`, `0037`):
- `registrar_morte(...)` (10 e 12 parâmetros) — valida fazenda, lote travado, capataz do retiro;
  grava `auth.uid()` em `registered_by`; idempotente por `p_idempotency_key`.
- `reverter_morte(p_morte_id)` — só admin.
- `listar_mortes(p_farm_id)` — só a própria fazenda; histórico lê do banco local, não desta RPC.

**Bloqueio de pasto** (`0003`, `0039`):
- `criar_bloqueio_pasture(p_pasture_id, p_usuario_id, p_usuario_nome)` — usa `auth.uid()`; 5 min;
  `PASTURE_BLOQUEADO` se outro.
- `remover_bloqueio_pasture(p_pasture_id, p_usuario_id)`.

**Suplementos/estoque** (`0026`, `0036`, `0039`, `0044`, `0046`):
- `criar_batida(p_dados jsonb)` — valida fazenda/usuário, ingredientes da fazenda, quantidade > 0,
  agrupa repetidos, trava estoque, grava movimentos; idempotente (`idempotency_key`).
- `excluir_batida(p_batch_id)` — só admin; devolve estoque e registra estorno.
- `registrar_entrada_estoque(p_ingredient_id, p_quantidade, p_observacao)` — admin/controller.
- `ajustar_estoque(p_ingredient_id, p_novo_saldo, p_motivo)` — admin/controller; motivo obrigatório.

**Usuários/fazendas** (`0035`, `0048`):
- `handle_new_user()` (trigger em `auth.users`) — lê `full_name`, `invite_token`, `farm_name`.
- `criar_fazenda(p_nome)`, `criar_convite(p_role, p_validade_dias, p_email)`,
  `revogar_convite(p_convite_id)`, `aceitar_convite(p_token)`.
- `atualizar_cargo_membro(p_user_id, p_novo_cargo)` — valida cargo; impede fazenda sem admin; apaga
  vinc. de capataz se deixar de ser foreman.
- `remover_membro_equipe(p_user_id)` — desvincula e limpa vinc. de capataz.

**Leitura/pacote** (`0040`, `0041`, `20261127120000`):
- `pacote_de_campo(p_farm_id)` — retorna todas as tabelas do pacote, filtradas por RLS; `versao: 1`;
  últimas versões incluem fabricação/estoque e plano tático.
- `get_user_role(uuid)`, `get_user_farm_id(uuid)`, `get_farm_name(uuid)`,
  `_contexto_privilegiado()` — funções-guarda (endurecidas em `0039`/`0042`).
- `_resposta_conflito()` — jsonb padrão para deadlock/serialização.

**Triggers de proteção**:
- `lots_animal_count_so_por_rpc` (`0039`) — recusa UPDATE de `animal_count` vindo do cliente.
- `supplement_ingredients_estoque_so_por_rpc`, `..._estoque_inicial_guarda`,
  `..._estoque_inicial` (`0044`).
- `sistemas_terminacao_consistencia`, `entradas_planejadas_consistencia`,
  `farms_semeia_sistemas_terminacao` (`20261127120000`).
- `trigger_limpar_bloqueios` (`0003`).

### 6.5 Edge Functions

**Não há Edge Functions no repositório.** `docs/arquitetura.md:24` afirma explicitamente "sem
servidor próprio, sem Edge Functions". O `docs/correcoes-revisao-geral/DEPLOY.md:67` cita apagar uma
Edge Function `create-user` no painel do Supabase (passo manual, fora do repo) — o app não a usa.

---

## 7. Regras de negócio e cálculos relevantes

### 7.1 Rebanho

- **Um lote ativo por pasto** (`CONTRATO.md` §1.1; índice único `lots_um_ativo_por_pasto`).
- **`animal_count` só muda por RPC**: transferência, morte, nascimento, `ajustar_quantidade_lote`
  (`CONTRATO.md` §1.3; trigger `lots_animal_count_so_por_rpc`). Updates comuns de lote **nunca**
  enviam `animal_count` (`sanitizarUpdateDeLote`, `src/lib/outbox/executores/rebanho.ts:204-221`).
- **Arquivar em vez de apagar**: lote com histórico/animais é arquivado; ao arquivar com animais,
  `animal_count` vai a 0 e o número vai para `animais_ao_arquivar`; desarquivar devolve
  (`docs/adr/0001`, `docs/adr/0003`; `src/entities/lots/arquivamento.ts`).
- **Reconstrução diária do rebanho** (`src/entities/lots/efetivoDoRebanho.ts`): parte do
  `animal_count` de hoje e volta no tempo, desfazendo transferências (e o arquivamento como saída),
  mortes (`death_date`) e nascimentos (`birth_date`). **Regra do dia**: o dia D conta o efetivo da
  abertura; movimento de D só pesa a partir de D+1 (`efetivoDoRebanho.ts:14-17`). É a **única
  implementação**, usada por Dashboard, Meta×Realizado, PDFs e Excel.
- **Animal-dia** (`diasAnimalDoLote`): soma dos efetivos diários do período.

### 7.2 Suplementação (Modo Campo e relatórios)

- **Meta de sacos do lote**: `kg = cabeças × consumo_g_dia × 7 / 1000`; `sacos = ceil(kg / pesoDoSaco)`;
  peso do saco é sempre o da fazenda (nunca chuta 30 kg em campo)
  (`src/features/field/lib/rotaCampo.ts:67-82`).
- **Sacos por entrega**: usa os valores gravados (`cocho_bags_added + reservoir_bags_added`); só
  para registro antigo sem sacos estima por `amount_delivered_kg / pesoDoSaco`
  (`src/features/reports/utils/sacos.ts:19-32`).
- **Kg entregue**: soma de `amount_delivered_kg` (não sacos × peso atual — o peso pode ter mudado).
- **Pastos atendidos**: conta **pastos distintos**, não lotes (`src/features/reports/utils/pastos.ts`).
- **Meta do período (Máxima)**: Σ (g/cab/dia do suplemento × animal-dias) ÷ 1000, com o rebanho **da
  época** (`src/features/reports/utils/metaDoPeriodo.ts`).
- **Desvio por lote**: `(realizado − esperado) / esperado`, em fração
  (`src/features/reports/utils/desvios.ts:73`).
- **Período em dias locais**: `delivery_date` é `timestamptz`; o corte é por dia local (America/Sao
  Paulo), `de = 00:00 local do primeiro dia` e `ate = 00:00 local do dia seguinte`
  (`src/features/reports/utils/periodo.ts:22-32`).
- **Consumo bomba** (Excel): por pasto com reservatório, `consumo = (saldo anterior + adicionado) −
  saldo antes da próxima`, dividido pelos dias.

### 7.3 Confinamento e Reposição

- **Um lançamento por (farm, retiro, ano, mês)** (`registrosMensais.ts`; UNIQUE no banco).
- **Médias ponderadas por número de animais**, ignorando campos vazios (não contam como 0)
  (`src/lib/aggregation.ts:33-48`).
- **Reposição — preço médio por animal**: `Σ(animais × peso × R$/kg) ÷ Σ animais` dos lançamentos com
  peso e preço (não é produto de médias — `aggregation.ts:166-176`). `totalPrice = compra + frete +
  comissão`; `pricePerHead = preçoMédioPorAnimal + (frete+comissão)/animais`.
- **Confinamento**: `GDC` histórico usava `carcass_weight × 15`
  (`aggregation.ts:117`) — ver §11.

### 7.4 Transferência (regra do servidor)

`docs/correcoes-revisao-geral/CONTRATO.md` §3: destino com lote ativo **soma**; destino vazio,
tipo `total` e destino único → **move** o próprio lote; outros destinos vazios → **cria** lote
copiando atributos; origem zerada sem mover → **arquiva**. `transferencias.destinos` é enriquecido
com `lote_destino_id`, `lote_destino_nome` e `acao` (`somado|criado|movido`).

### 7.5 Plano tático

`src/features/plano-tatico/lib/planoTatico.ts`:
- **Saída para abate** = data de entrada + `dias`; `data_efetiva` usa a real se `realizada`.
- **Peso de saída previsto** = `peso_entrada_kg + gmd_kg × dias`; **@ por cabeça** = peso/30.
- **Cronograma mensal**: uma cabeça está em terminação se `entrada ≤ D < saída`; por mês calcula
  `entram`, `saem`, `emTerminacao` e `pico` diário; alerta de capacidade se `pico > capacidade`.
- Limites: dias 1–1000, cabeças/capacidade 1–1.000.000, datas 2000–2100
  (`src/features/plano-tatico/lib/limites.ts`; CHECKs na migration).

### 7.6 Outras regras

- **Um bloqueio de pasto por vez**, válido 5 min, por usuário (`0003`, `0039`).
- **Estoque em kg**; unidade padrão `kg`; estoque nunca negativo; baixa só por RPC
  (`0036`, `0044`).
- **Idempotência** em toda escrita offline: id do item da outbox é a chave (ver §4.3).
- **Ajuste de quantidade do lote**: dois itens na outbox (`lote_editar` + `lote_ajustar_quantidade`),
  recusa `AJUSTE_COM_PENDENCIA` se houver lançamento pendente nas cabeças do lote
  (`src/features/herd/services/herdService.ts:158-201`).
- **Sessão offline** com prazo 7/30 dias e tolerância de +1 dia de relógio (`usuarioLocal.ts`).

---

## 8. Design system (tokens em `src/index.css`)

Fonte de verdade: `DESIGN.md` + `src/index.css` + `CLAUDE.MD`. As regras de estilização estão em
`CLAUDE.MD:13-96` (proíbem hex hardcoded, radius arbitrário e cores Tailwind não-semânticas).

### 8.1 Tokens (`src/index.css`)

`@theme inline` mapeia variáveis CSS para classes Tailwind. Light (`:root`) e Dark (`.dark`):

| Token | Light | Dark |
|---|---|---|
| `--background` | `#fafaf5` | `#1a1814` |
| `--foreground` | `#2b1f14` | `#fafaf5` |
| `--card` | `#ffffff` | `#24211c` |
| `--popover` | `#ffffff` | `#24211c` |
| `--primary` | `#4a7c3f` | `#5c9a4a` |
| `--primary-foreground` | `#ffffff` | `#1a1814` |
| `--secondary` | `#f0ede6` | `#24211c` |
| `--muted` | `#f0ede6` | `#24211c` |
| `--muted-foreground` | `#6b5e4f` | `#a09888` |
| `--accent` | `#c4943a` | `#c4943a` |
| `--destructive` | `#a83a2a` | `#d4654f` |
| `--border` / `--input` | `#d4cec2` | `#3a3630` |
| `--ring` | `#4a7c3f` | `#5c9a4a` |
| `--signal` (marca) | `#4a7c3f` | `#5c9a4a` |
| `--success` | `#3d6b35` | `#4a8a3f` |
| `--chart-1..5` | `#4a7c3f #c4943a #a83a2a #6b5e4f #d4cec2` | `#5c9a4a #c4943a #d4654f #a09888 #3a3630` |
| `--sidebar`, `--sidebar-*` | `#f0ede6`, `#ffffff`, ... | `#1a1814`, ... |

**Radius**: `--radius: 4px`; `--radius-none: 0px`; `--radius-xs: 2px`; `--radius-sm: 4px`;
`--radius-md: 6px`; `--radius-lg: 8px`; `--radius-xl: 12px`; `--radius-2xl: 16px`;
`--radius-3xl: 24px`; `--radius-pill: 4px`. A regra do repo é usar `rounded-none` como padrão
(padrão Máxima = 0px), exceto avatares/switches (`rounded-full`) e badges (`rounded-[3px]`).

**Fontes**: `--font-display: "Newsreader", Georgia, serif`; `--font-body: "Inter", Arial, sans-serif`
(comentário em `src/index.css:48` diz "Inter para tudo"). No `DESIGN.md` (YAML) a família display
aparece como "Altriviera Bf ...", mas no CSS a família carregada via Google Fonts é **Newsreader**
(`index.html:33-34`). Pesos: 400/500/600/700.

**Animações** (de `DESIGN.md`): durações 100/200/300/500/800 ms; easings default/in/out/spring.

**Acessibilidade** (`DESIGN.md`): alvo WCAG **AA**; alvo de toque mínimo 44px; botão mínimo 48px;
contraste corpo 18.86:1; muted 5.74:1.

**Base** (`src/index.css`): `@layer base` aplica `border-border`/`outline-ring/50`, corpo com
`bg-background text-foreground antialiased`. Classes utilitárias `.reveal` (fadeIn),
`.page-header`, `.page-title`, `.page-subtitle`, `.responsive-header`, `.header-actions`,
`.no-scrollbar`. `z-index`: overlays/dialogs 1100; poppers Radix 1200.

### 8.2 Componentes shadcn

30 componentes em `src/components/ui/` (accordion, alert-dialog, avatar, badge, button, calendar,
card, checkbox, combobox, command, date-picker, dialog, drawer, dropdown-menu, input, label,
navigation-menu, popover, radio-group, select, separator, sheet, sidebar, skeleton, sonner, switch,
table, tabs, textarea, tooltip).

---

## 9. Testes, scripts pnpm, CI, deploy e ambientes

### 9.1 Testes

- **Unitários/integração (Vitest + Testing Library + jsdom + fake-indexeddb)**: config em
  `vitest.config.ts`. Env fictícia fixa `VITE_SUPABASE_URL=https://teste.supabase.co` e
  `VITE_SUPABASE_ANON_KEY=chave-anon-de-teste` (nunca fala com o Supabase real). Inclui
  `src/__tests__/**/*.test.{ts,tsx}`. Cobertura v8 com limites
  `statements 62 / branches 54 / functions 64 / lines 64`. Há **~113 arquivos** de teste em
  `src/__tests__/` (incluindo 34 em `src/__tests__/outbox/`), cobrindo offline, outbox, PWA,
  autenticação, cálculos, tema, etc.
- **E2E PWA (Playwright)**: `playwright.pwa.config.ts` (`testDir ./tests/e2e-pwa`), specs
  `atualizacao-pwa.spec.ts` (simula deploy A→B e troca de SW) e `headers-vercel.spec.ts`. **Fora do
  CI** (`playwright.config.ts` aponta para `./tests/e2e`, pasta inexistente).
- **Testes SQL de banco** (`supabase/tests/*.sql`): RLS/RPC/concorrência, rodados na réplica local
  (`supabase/tests/replica_local/docker.sh`). Cada teste abre transação, carrega `fixtures.sql`
  (duas fazendas, usuários de cada cargo, retiros, pastos, raças, ingredientes), simula usuários por
  JWT e faz ROLLBACK (`supabase/tests/replica_local/README.md:41-46`).
- **`src/__tests__/migrationsReadme.test.ts`** confere que cada arquivo listado no
  `supabase/migrations/README.md` existe.

### 9.2 Scripts pnpm (`package.json:7-19`)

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

Scripts próprios:
- `scripts/verificar-env.mjs` — valida URL/chave do Supabase no build (mesmo critério de
  `src/lib/supabaseConfig.ts`, com teste de paridade); recusa chave `service_role`/`sb_secret_`;
  nunca imprime a chave.
- `scripts/verificar-bundle.mjs` — confere que `lib-exceljs`, `lib-pdf`, `lib-leaflet` e `lib-charts`
  não estão no bundle inicial e que o entry não passa de 500 kB.
- `scripts/servidor-vercel.mjs` — emulador local do `vercel.json` (headers + rewrites) para testes.

### 9.3 CI (`.github/workflows/ci.yml`)

- Job **`verify`**: checkout, pnpm (versão do `packageManager`), Node 22, `pnpm install
  --frozen-lockfile`, `pnpm lint` (continue-on-error), `pnpm exec tsc -b`, `pnpm exec vitest run
  --coverage`, `pnpm run build` (com env fictícia). E2E Playwright **não** roda (comentário
  `ci.yml:20-21`).
- Job **`banco`**: roda `supabase/tests/replica_local/docker.sh` (réplica Postgres 17 + todos os
  testes de `supabase/tests/`), sem segredo e sem tocar em produção.
- `docs/ci/ci.yml` é uma cópia do CI (com aviso de que deveria estar em `.github/workflows/`).

### 9.4 Deploy e ambientes

- **Hospedagem: Vercel.** `vercel.json` define headers de cache (`/assets/*` imutável 1 ano;
  resto `max-age=0, must-revalidate`), `Service-Worker-Allowed: /` para `/sw.js`, e uma **CSP**
  completa (scripts só `self` com um hash; `img-src`/`connect-src` permitem `*.supabase.co`,
  `tile.openstreetmap.org`, `unpkg.com`, `static-maps.yandex.ru`, Google Fonts; `object-src 'none'`;
  `frame-ancestors 'none'`). Rewrites mandam tudo (exceto assets/sw/manifest) para `/index.html`.
- **Variáveis** (`.env.example`, `docs/deploy-ambientes.md`): `VITE_SUPABASE_URL` e
  `VITE_SUPABASE_ANON_KEY`. O `.env` não é versionado; usar projeto de **teste**; nunca a chave
  `service_role`. Na Vercel, cadastrar em Settings → Environment Variables (Production, Preview,
  Development).
- **Projeto Supabase de produção** citado em `docs/arquitetura.md:170`: `sal-distribuicao`
  (`vyqhrmmhimrrmdufnzdn`); há também `maxima-agro-intel` (pausado) e o projeto do Painel
  (`miscreleiftjmzkmtyyh`, fora da organização).
- **Ordem de deploy** (`docs/correcoes-revisao-geral/DEPLOY.md`): banco **primeiro**, app depois.

---

## 10. Glossário de termos do domínio

Fonte principal: `GLOSSARY.md`. Termos técnicos do projeto (outbox, pacote de campo, escopo) entram
pela leitura do código.

**Domínio pecuário**
- **Fazenda (`farms`)**: unidade multi-tenant; multi-tenant = 1 usuário ↔ 1 fazenda
  (`docs/arquitetura.md:86`).
- **Retiro**: subdivisão da fazenda com um ou mais pastos; capataz se vincula a retiros
  (`retiro_capatazes`).
- **Pasto (`pastures`)**: área de pastagem, com geometria GeoJSON e capacidade.
- **Cocho / Reservatório (`reservoirs`)**: onde o sal/suplemento é colocado.
- **Lote (`lots`)**: agrupamento de animais de um pasto; **um lote ativo por pasto**.
- **Abastecimento / distribuição (`distributions`)**: entrega de sal no cocho/reservatório.
- **Suplemento (`supplements`)**: produto com consumo em g/dia por cabeça.
- **Insumo (`supplement_ingredients`)**: matéria-prima da fabricação; estoque em kg.
- **Fórmula (`supplement_formulas`)**: composição de um suplemento.
- **Batida (`supplement_batches`)**: fabricação de um lote de suplemento, baixando insumos.
- **Nascimento (`births`)**: registro de bezerros por raça+sexo.
- **Morte (`mortes`)**: baixa de animais por causa.
- **Transferência (`transferencias`)**: movimentação de gado entre pastos, com aprovação por retiro.
- **Confinamento (`confinement_data`)**: lançamentos mensais de desempenho/custos do confinamento.
- **Reposição (`replacement_data`)**: compra de animais (lançamentos mensais).

**Plano tático (`GLOSSARY.md:5-43`)**
- **Plano tático**: conjunto das entradas planejadas de uma fazenda (cabeças em terminação e saída
  para abate). _Evite_: plano de terminação, plano de confinamento, cronograma.
- **Cronograma de abates**: o plano visto pelas saídas, mês a mês.
- **Entrada planejada (`entradas_planejadas`)**: grupo de cabeças que entra num sistema numa data.
- **Situação da entrada**: `planejada` | `realizada` | `cancelada`.
- **Sistema de terminação (`sistemas_terminacao`)**: Confinamento, Semiconfinamento, Sequestro,
  Terminação a pasto (semeados por fazenda).
- **Capacidade**: máximo de cabeças ao mesmo tempo; passar é alerta, não impedimento.
- **Sequestro**: confinamento curto, na seca, para aliviar pastos.
- **Dias de terminação**: média de dias no sistema.
- **Saída para abate**: data de entrada + dias de terminação.
- **Consultor**: profissional externo que atende várias fazendas (modelo da futura Central; o
  conceito **não existe** no código atual — `docs/arquitetura.md:14`).

**Técnicos do app**
- **Escopo**: `<farmId>:<userId>`; isola os dados no banco local.
- **Pacote de campo**: jsonb da RPC `pacote_de_campo` com todos os dados de campo.
- **Outbox**: fila única de escrita offline; id do item = chave de idempotência.
- **Efeito otimista**: alteração local aplicada antes do envio (`_pendentes`, `_remover`...).
- **Pendências**: lançamentos no aparelho ainda não enviados (`aguardando`/`comProblema`).
- **Pronto para o campo**: estado do aparelho com pacote fresco + app instalado.
- **Selo de idade**: "Dados de X atrás" (idade do último pacote).

---

## 11. Pontos de atenção, dívidas técnicas e inconsistências

### 11.1 Confiabilidade do banco / migrations

1. **Histórico de migrations não reconstrói o banco.** Foi importado de outro projeto; a fonte da
   verdade é o `pg_dump --schema-only` (`supabase/migrations/README.md:5-11`). Há migrations de
   tabelas inexistentes (`plano_contas`, `despesas`, `llm_config`, `app_config`...). O repo **não
   tem `supabase/config.toml`** (não está ligado à CLI).
2. **`0029` reservada** e ausente; `0029_fechar_acesso_anonimo.sql` + ADR 0002 existem numa branch
   não publicada (`supabase/migrations/README.md:13`).
3. **Baseline + remoção de backups (`#48`) pendentes de release.** As migrations
   `20261123182034_remove_schemas_backup.sql` e `20261127120000_plano_tatico.sql` **não foram
   aplicadas em produção** (`supabase/migrations/README.md:71`; `design.md`).
4. **Policies de `farms`** só existiram no banco até a `0045`; ambientes criados só do diretório
   ficavam sem elas (`supabase/migrations/README.md:49-51`).
5. **Backups com dados pessoais** (schemas `backup_*`, 16 tabelas sem RLS) em produção, sem cópia
   externa por decisão do dono (`docs/arquitetura.md` §7; `design.md`).

### 11.2 Segurança

6. **31 funções `SECURITY DEFINER` executáveis por `authenticated`** (WARN do advisor); a maioria
   valida papel/fazenda por dentro, mas isso não está provado por teste para todas
   (`docs/arquitetura.md:89`).
7. **Proteção de senha vazada desligada** no Auth (WARN — `docs/arquitetura.md:89`).
8. **Bucket público `field_photos`** com 385 fotos órfãs (LGPD); `expense-originals` de outro produto;
   o código atual não usa storage (`docs/arquitetura.md:88`).
9. **`autor_id` de batida é declarável** (não forjável contra auditoria): um membro da fazenda pode
   declarar outro como autor; `created_by` é o registro confiável (`0046:7-15`).
10. **CSP** permite `https://unpkg.com` e `static-maps.yandex.ru` (usados para Leaflet CSS e mapas
    de PDF). Não verificado se são indispensáveis.

### 11.3 Qualidade de código (comparado ao "manual 03" citado no repo)

11. **154 ocorrências de `any`** fora de testes; **44 arquivos acima de 300 linhas**; o maior é
    `src/lib/outbox/processador.ts` com 1.455 linhas (`docs/arquitetura.md:96-97`).
12. **Lint não bloqueia** (235 erros/17 avisos em 18/11; `continue-on-error`) e o ESLint não tem
    `max-lines`/`complexity` (`docs/arquitetura.md:99`; `.github/workflows/ci.yml:38-42`).
13. **Cobertura baixa** para o padrão citado (limites 62/54/64/64 vs. regra ≥ 90%;
    `vitest.config.ts:22`).
14. **Tipos do banco escritos à mão** (`src/types/index.ts`, 454 linhas), que se desalinham do schema
    real (`docs/arquitetura.md:104`).
15. **E2E Playwright fora do CI**; `playwright.config.ts` aponta para `./tests/e2e` (inexistente).
16. **`.planning/PROJECT.md:66-68`** fala de "dark mode only" e "sistema exclusivamente dark", o que
    **contradiz** o código atual, que tem **claro e escuro** (`src/index.css`, `ThemeContext`). É
    planejamento antigo/divergente; `DESIGN.md` tem os dois conjuntos de tokens.
17. **`docs/ci/ci.yml`** duplica o CI real; `package-lock.json` era citado como desatualizado em
    `DEPLOY.md:84` (não existe no diretório lido; só `pnpm-lock.yaml`).

### 11.4 Funcionalidades incompletas / inconsistências observadas no código

18. **Cochos (`reservoirs`) ainda usam o cache antigo**, não o pacote de campo
    (`src/features/pastures/hooks/usePastures.ts:21,83-95`).
19. **`listDeaths` (mortalityService) não é chamado por nenhuma tela** — o histórico de mortes lê o
    banco local (`0042_rls_fecha_anon.sql:39`).
20. **`ANALISE_OFFLINE_FEATURES.md`** aponta problemas que podem ou não estar corrigidos depois:
    cálculos de confinamento (GDC com `0.5` hardcoded, divisão por zero), reposição sem validação,
    cache de 24 h etc. Parte disso já mudou (o grosso hoje é outbox), mas o documento é uma fonte de
    análise a ser confrontada com o código atual.
21. **`aggregation.ts:117`** mantém `carcass_weight_kg = carcass_weight × 15` na mesclagem de
    confinamento — possível divergência com o valor gravado.
22. **`viewer`** existe no tipo/`TODOS_OS_PAPEIS` mas não aparece em `PAPEIS_POR_ROTA`; na prática,
    um `viewer` só vê o que `TODOS_OS_PAPEIS` permite (ex.: `/`, `/pendencias`, `/configuracoes`).
23. **Comentários de código citam arquivos que não existem mais** (`SyncEngine.ts`,
    `offlineQueue.ts`, `transferService` antigo, `src/lib/offlineSync.ts`, `src/components/
    transfers/OfflineIndicator.tsx`, `src/pages/Herd.tsx`), especialmente em
    `docs/TRANSFERENCIA-OFFLINE.md` e `CONTRATO.md` §8 — documentação histórica.
24. **`docs/TRANSFERENCIA-OFFLINE.md`** descreve um modelo (fila `transfer_sync_queue`, TTL 5 min)
    que **não corresponde** ao código atual (outbox única).
25. **`FieldModePage`** monta `statusDeEnvio` com um fragmento React usado uma vez — detalhe menor.
26. **`src/App.tsx` importa `Dashboard` e `DashboardPage`**, e `/` (Dashboard antigo) coexiste com
    `/dashboard` (DashboardPage) — possível duplicação de tela.
27. **`offlineFallback`/`OfflineFallback`** e outros componentes podem estar órfãos; não foi feita
    varredura de uso.
28. **`relatorio/`** contém relatórios externos (`RELATORIO.md`,
    `SUPABASE-INTEGRATION-ANALYSIS.md`) que descrevem integrações antigas.
29. **`docs/arquitetura.md`** cita "34 arquivos em `src/__tests__/outbox/`" e ~50 mil linhas em
    `src/`, coerente com o que foi lido.

### 11.5 Itens de produto/estratégia registrados

30. **Tenancy 1 usuário ↔ 1 fazenda** é incompatível com o consultor multifazenda; mudar isso é
    custoso (30 tabelas, 37 funções `SECURITY DEFINER`) — decisão de não mexer agora
    (`docs/adr/0004`).
31. **`src/features/consultoria/` não existe** apesar do ADR aceito.
32. **Painel Máxima**: banco inacessível ao time, RLS desconhecida, código sem testes; nenhum código
    deve ser copiado (`docs/arquitetura-painel.md`; `docs/adr/0004`).

---

### Apêndice A — Arquivos-chave por assunto (para o ESCRITOR)

- Entrada/rotas: `src/main.tsx`, `src/App.tsx`, `index.html`, `vercel.json`, `vite.config.ts`.
- Offline: `src/lib/bancoLocal.ts`, `src/lib/pacoteDeCampo.ts`, `src/lib/outbox/**`,
  `src/lib/CacheEngine.ts`, `src/lib/migrarCacheAntigo.ts`, `src/lib/limparDadosLocais.ts`,
  `docs/outbox/README.md`, `docs/TRANSFERENCIA-OFFLINE.md`.
- PWA: `src/sw.ts`, `src/lib/atualizacaoPwa.ts`, `src/lib/politicaAtualizacao.ts`,
  `src/lib/podeAtualizar.ts`, `src/lib/estadoServiceWorker.ts`, `src/lib/instalacaoPwa.ts`.
- Auth/sessão: `src/features/auth/**`, `src/lib/sessaoPronta.ts`, `src/lib/rede.ts`,
  `docs/auth/sessao-local.md`.
- Banco: `supabase/migrations/**`, `supabase/migrations/README.md`, `supabase/tests/**`,
  `docs/correcoes-revisao-geral/CONTRATO.md`, `docs/correcoes-revisao-geral/DEPLOY.md`.
- Regra pura: `src/entities/lots/**`, `src/lib/aggregation.ts`, `src/features/**/utils/**`,
  `src/features/plano-tatico/lib/planoTatico.ts`.
- Design: `DESIGN.md`, `src/index.css`, `CLAUDE.MD`, `components.json`.
- Testes/CI: `.github/workflows/ci.yml`, `vitest.config.ts`, `playwright*.ts`,
  `src/__tests__/**`, `tests/e2e-pwa/**`, `scripts/**`.
