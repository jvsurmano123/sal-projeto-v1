# Arquitetura · Sal Distribuição (base da Central Máxima)

> Dono: Arquiteto · Atualizado em 23/11/2026 · Origem: issue #120 (descoberta da Central Máxima)
> Fontes: código em `main` (`e2dcaa3`) e banco de produção `sal-distribuicao` (`vyqhrmmhimrrmdufnzdn`), lido **só com SELECT** em 23/11/2026.
> Documento que não bate com o código é bug: abra um ticket no Traycer.
> Decisão que se apoia neste mapa: [ADR 0004 · Central Máxima: evoluir o Sal](adr/0004-central-maxima-evoluir-o-sal.md) (#122).

## 1. O que o sistema faz hoje

PWA de **operação de fazenda de gado**: distribuição de sal/suplemento no cocho, pastos e retiros, lotes e rebanho (nascimento, morte, transferência entre pastos com aprovação), fabricação e estoque de suplemento, confinamento, reposição e relatórios. Funciona **offline no campo** (dias sem sinal) e sincroniza quando a rede volta.

Usuários e papéis (`src/types/index.ts:20`, `src/features/auth/permissoes.ts:12-25`): `admin`, `controller`, `foreman` (capataz), `cowboy` (vaqueiro), `supplementer`, `viewer`. Em produção: 55 perfis (25 admin, 21 foreman, 6 supplementer, 2 cowboy, 1 controller), 15 fazendas, 16 perfis sem fazenda (consulta em `profiles`/`farms`, 23/11/2026).

**Não existe hoje nenhum conceito de consultoria, consultor, cliente ou produto de consultoria** no código nem no banco (busca por `consultor|consultoria` em `src/`: zero ocorrências de domínio; "entrega" aparece só como entrega de sal no cocho, ex.: `src/features/reports/components/DistributionTable.tsx`).

## 2. Stack

| Camada | Tecnologia | Fonte |
|---|---|---|
| UI | React 19.2, React Router 7, Tailwind 4, shadcn/Radix, Recharts, Leaflet | `package.json:20-62` |
| Build | Vite 8, TypeScript 6 (`strict: true`) | `package.json:83-86`, `tsconfig.app.json:5` |
| Formulários / validação | react-hook-form + Zod 4 | `package.json:21,43,61` |
| Offline | `vite-plugin-pwa` (`injectManifest`, SW próprio), Workbox, Dexie 4 (IndexedDB) | `vite.config.ts:26-34`, `src/sw.ts:33-48`, `src/lib/bancoLocal.ts:208` |
| Backend | Supabase (Postgres 17, Auth, RPCs `SECURITY DEFINER`, pg_cron) — sem servidor próprio, sem Edge Functions | `src/lib/supabase.ts:23`, schema real |
| Testes | Vitest + Testing Library + fake-indexeddb; Playwright só para PWA (fora do CI) | `package.json:9-18`, `.github/workflows/ci.yml:20-21` |
| Hospedagem | Vercel | `vercel.json`, `docs/deploy-ambientes.md` |

Tamanho: ~50 mil linhas em `src/` (sem testes) e ~25,8 mil linhas de teste (`find src … | xargs wc -l`, 23/11/2026).

## 3. Módulos

```
src/
  App.tsx            rotas + guard de papel + liga outbox e pacote de campo
  features/<modulo>/ components · hooks · services · utils  (feature-sliced)
  entities/lots/     regra de negócio pura de lote (o único "domínio" isolado)
  lib/               offline (bancoLocal, outbox, pacoteDeCampo, CacheEngine), supabase client
  components/ui/     shadcn
  pages/             páginas antigas, ainda roteadas
```

Rotas: `src/App.tsx:132-157`. Papéis por rota: `src/features/auth/permissoes.ts:46-60`.

| Módulo (`src/features/`) | Linhas | O que faz |
|---|---|---|
| `herd` | 4.360 | rebanho: lotes, nascimentos, mortes, composição |
| `pastures` | 4.053 | pastos, retiros, cadastro, importação KML/GeoJSON |
| `field` | 2.868 | modo campo (distribuição de sal offline), "pronto para o campo" |
| `transfers` | 2.774 | assistente de transferência e aprovações |
| `reports` | 2.736 | histórico e exportação PDF/Excel |
| `supplements` | 2.467 | fórmulas, fabricação (batida), estoque |
| `auth` | 2.185 | login, sessão offline, convites, guard de papel |
| `dashboard` | 1.879 | KPIs de distribuição e pastagem |
| `confinement`, `replacement`, `mortality`, `pendencias`, `users`, `settings`, `transfer-history`, `layout`, `approvals` | 7.158 | demais telas |
| `src/lib/outbox` | 6.250 | fila única de escrita offline |

### Camadas e dependências (comparado com o manual 03)
- **Não segue Clean/Hexagonal.** Só `src/entities/lots/` é regra pura. O resto mistura regra, Supabase e React: 34 arquivos importam o client Supabase direto, 10 deles são componentes/páginas `.tsx` (`grep "lib/supabase'"`).
- O acesso ao banco passa por `features/*/services`, `src/services/` e pelos executores da outbox (`src/lib/outbox/executores/`), sem uma porta (interface) única.

## 4. Fluxo de dados

```mermaid
flowchart LR
  UI[Telas React] -->|leitura online| SB[(Supabase REST/RPC)]
  SB -->|RPC pacote_de_campo| PK[Pacote de campo]
  PK --> DX[(Dexie: banco local sal-campo)]
  UI -->|leitura offline| DX
  UI -->|toda escrita| OB[Outbox no Dexie]
  OB -->|executor por tipo, idempotente| SB
  OB -->|efeito otimista| DX
```

- **Leitura offline:** o app baixa um "pacote de campo" por fazenda pela RPC `pacote_de_campo(p_farm_id)` (`supabase/migrations/0040_rpc_pacote_de_campo.sql:56`), grava no Dexie (`src/lib/bancoLocal.ts:208`, versões em `:239` e `:264`) e as telas de campo leem dali (`src/lib/pacoteDeCampo.ts:5`). O pacote vence em 1 h ao voltar ao app (`src/lib/pacoteDeCampo.ts:31`).
- **Escrita:** toda escrita vira item da outbox, gravado antes do envio, FIFO, com id como chave de idempotência, dependências entre itens e escopo por usuário+fazenda (`docs/outbox/README.md`, `src/lib/outbox/processador.ts:268`, ligada em `src/App.tsx:246`).
- **Escopo local** = `{usuário, fazenda}` (`src/hooks/useBancoLocal.ts:18`).
- **Service worker:** precache do build + cache de fontes, imagens, tiles OSM e Leaflet (`src/sw.ts:9-16,48`).

Este é o **ativo mais valioso** do repo para a Central: offline de verdade, testado (34 arquivos em `src/__tests__/outbox/`), resolvendo exatamente o cenário "consultor no campo sem sinal".

## 5. Banco (produção, 23/11/2026)

- **30 tabelas em `public`**, todas com RLS ligado. 45 funções, 37 `SECURITY DEFINER`. 0 views. 2 jobs pg_cron (keepalive). Histórico de migrations: 165 versões (não confiável, ver §7).
- Maiores tabelas (estimativa `reltuples`): `distributions` ~1,7 mil, `pastures` ~1,3 mil, `lots` ~300, `transferencias` ~90.
- Grupos: fazenda (`farms`, `retiros`, `retiro_capatazes`, `pastures`, `pasture_*`, `reservoirs`), rebanho (`lots`, `lot_ajustes_quantidade`, `births`, `birth_details`, `mortes`, `breeds`, `transferencias*`), suplemento (`supplements`, `supplement_*`, `estoque_movimentos`), operação (`distributions`, `confinement_data`, `replacement_data`, `daily_snapshots`), pessoas (`profiles`, `convites`, `notificacoes`), técnico (`sync_logs`, `_supabase_keepalive`).
- **Multi-tenant = 1 usuário ↔ 1 fazenda.** `profiles.farm_id` é uma coluna só (`src/types/index.ts:19`), e as policies e RPCs filtram por `get_user_farm_id(auth.uid())`, que devolve **uma** fazenda (`supabase/migrations/0039_ajustes_revisao_2.sql:86-99`). O código usa `farm_id` em 324 lugares, 132 deles lendo `profile.farm_id`.
- **Vínculo com o Painel já existe no schema:** `farms.painel_farm_id` e `profiles.painel_profile_id`/`painel_farm_id` (1 fazenda e 1 perfil preenchidos). O Painel lia o banco com a chave `anon`, acesso fechado pelas migrations `0038` e `0042` (`supabase/migrations/0042_rls_fecha_anon.sql:33`, `0038_remover_leitura_anonima.sql:7-8`).
- **Storage:** bucket `field_photos` **público**, 385 objetos, último em 11/04/2026, e nenhuma `distributions` aponta para foto (colunas `*_photo_url` vazias). O código atual não usa storage. Bucket `expense-originals` (privado) é resto de outro produto.
- **Advisor de segurança (23/11/2026):** 31 funções `SECURITY DEFINER` executáveis por `authenticated` (WARN; a maioria valida papel e fazenda por dentro, mas isso não está provado por teste para todas); proteção de senha vazada desligada no Auth (WARN); `lot_ajustes_quantidade` com RLS e sem policy (só RPC escreve, o que é intencional); `_supabase_keepalive` com RLS e sem policy (INFO; usada só pelo job de keepalive do `pg_cron`).

## 6. Qualidade comparada ao padrão da Máxima (manual 03)

| Regra | Sal hoje | Fonte |
|---|---|---|
| TS strict | ✓ | `tsconfig.app.json:5` |
| Zero `any` | — 154 ocorrências fora de testes | `grep ': any\|as any\|<any>'` |
| Arquivo ≤300 linhas | — 44 arquivos acima; maior: `src/lib/outbox/processador.ts` com 1.455 | `wc -l` |
| ESLint com limites do manual | — só `recommended`; sem `max-lines`, `complexity` etc. | `eslint.config.js:12-16` |
| Lint bloqueia o CI | — `continue-on-error`; **227 erros e 17 avisos** em 23/11 (193 são `no-explicit-any`, 15 `exhaustive-deps`) | `.github/workflows/ci.yml:38-42`, `pnpm lint` |
| Cobertura ≥90% na regra | — limites atuais 62/54/64/64 | `vitest.config.ts:22` |
| E2E no CI | — Playwright fora do CI | `.github/workflows/ci.yml:20-21` |
| Busca de segredos no CI | — inexistente; o build só recusa a chave `service_role` | `scripts/verificar-env.mjs:45` |
| Clean/Hexagonal | — só `entities/lots` | §3 |
| Tipos gerados do Supabase | — `src/types/index.ts` escrito à mão (454 linhas) | `src/types/index.ts` |

## 6.1 O que funciona e o que está quebrado (checado em 23/11/2026, commit `e2dcaa3`)

| Checagem | Resultado | Como foi checado |
|---|---|---|
| Instalação | ✓ | `pnpm install --frozen-lockfile` |
| Tipos (strict) | ✓ 0 erros | `pnpm exec tsc -b` |
| Testes unitários e de integração (jsdom) | ✓ 113 arquivos, 1.689 testes passando, 3 falhas esperadas (`expected fail`), 114 s | `pnpm exec vitest run` |
| Build de produção + service worker | ✓ precache de 134 arquivos, **4,37 MB** | `pnpm run build` com env fictícia |
| Lint | ✗ 227 erros e 17 avisos | `pnpm lint` |
| E2E Playwright (PWA) | não rodado (fora do CI) | — |
| Testes de RLS e RPC no Postgres (`supabase/tests/`) | **não rodado**: a réplica exige Postgres 16 local (`supabase/tests/replica_local/README.md:11-15`), indisponível nesta máquina e fora do CI | — |

**Histórico de estabilidade.** Uma revisão geral em 18–19/11/2026 abriu ~50 issues (#7–#57: outbox, campo, rebanho, segurança, LGPD local, PWA, CI), todas fechadas hoje. Desde 01/10/2026 foram 233 commits, 102 deles `fix`. As áreas mais corrigidas são `outbox` (22), `campo` (11), `rebanho` (8) e `db` (8) (`git log --since=2026-10-01`). Leitura: o offline é o que mais vale e também o que mais quebrou. Ele está endurecido por testes, mas é a área mais delicada para mexer.

**Uso real em produção** (contagens por `created_at` em 23/11/2026, só leitura; "30 d" = últimos 30 dias):

| Módulo | Linhas | 30 d | Fazendas (total desde o início) | Leitura |
|---|---|---|---|---|
| Distribuição de sal (`distributions`) | 1.767 | 434 | 5 (3 nos últimos 30 d) | **núcleo em uso diário** |
| Transferências | 103 | 32 | 7 | em uso |
| Lotes ativos | 286 | — | 8 | em uso |
| Pastos | 1.370 | 9 | — | cadastro feito, pouco muda |
| Mortes | 3 | 3 | 1 | começando |
| Nascimentos, batidas de suplemento | 0 | 0 | 0 | **sem uso** |
| Confinamento, reposição, avaliação de pasto | 0 | 0 | 0 | **sem uso**: tabelas e telas existem, nunca receberam dado |

Na prática, o Sal em produção é **distribuição de sal + transferência de gado**. O resto existe, mas não tem uso comprovado.

**Peso no celular.** O primeiro acesso baixa 4,37 MB de precache, o que é sensível com sinal ruim no campo. Os módulos da Central devem entrar como rotas preguiçosas (`React.lazy`), como já é feito em `src/App.tsx:18-42`.

## 7. Dívidas e riscos

1. **#48: backups com dados pessoais em produção** (ainda presentes em 23/11/2026: `backup_20261117` com 11 tabelas e `backup_agrochapada_20261117` com 5, sem RLS). Em várias tabelas o backup é a **única cópia** de linhas: todas são do histórico de abr–out/2026 de **uma** fazenda, cujos dados foram apagados e recomeçados em 17–18/11. A `0032a` não apaga linhas; ela só arquiva lotes, então a remoção veio de outra operação, sem registro no repo. O detalhe está na #48. Runbook de remoção pronto e não executado (`supabase/operacoes/remover_backups_20261117.sql`).
2. **Histórico de migrations não reconstrói o banco**, porque foi importado de outro projeto (`supabase/migrations/README.md:5-11,32-47`). A fonte da verdade é o `pg_dump --schema-only` (`:53-65`).
3. **Tenancy de uma fazenda por usuário** (§5): incompatível com um consultor que atende várias fazendas de clientes.
4. **Bucket público `field_photos`** com 385 fotos órfãs (§5).
5. **Padrão de código** abaixo do manual 03 (§6).
6. **Tipos do banco escritos à mão**, que se desalinham do schema real.

## 7.1 Blast radius da #48 (o que resolver antes de mexer no schema)

Estado em 23/11/2026: os dois schemas `backup_*` **continuam em produção** (consulta a `pg_namespace`), e o runbook não foi executado.

| # | Problema | O que quebra se ignorarmos | Precisa antes do 1º PR de schema da Central? |
|---|---|---|---|
| 1 | Backups com dados pessoais, sem RLS, de todas as fazendas | Vazamento (LGPD) se alguém expuser o schema na API ou vazar a `service_role`/dump; cada novo dump de produção leva a cópia junto | **Sim**, porque a Central traz dados de clientes de consultoria e aumenta o impacto |
| 2 | Backup é a **única cópia** de 607 linhas. Quase todas são do histórico (abr–out/2026) de **uma** fazenda: 60 lotes, 289 distribuições, 155 transferências, 28 aprovações e 63 notificações. Há ainda 12 vínculos capataz↔retiro de pessoas que hoje estão sem fazenda ou são admin (levantamento só com leitura, 23/11/2026, publicado na #48). Nenhum fluxo atual lê essas linhas | Apagar sem cópia externa perde esse histórico de forma definitiva | **Sim**: o dono decide se esse histórico tem valor; cópia externa antes do `DROP` (passos 2–3 do runbook) |
| 3 | Histórico de migrations importado de outro projeto (`supabase/migrations/README.md:5-11`) | Branch do Supabase ligada ao GitHub **roda `supabase/migrations/`** para montar o banco ([doc Supabase Branching](https://github.com/supabase/supabase/blob/master/apps/www/_blog/2024-04-15-branching-publicly-available.mdx)) e sairia incompleto (sem os objetos anteriores a 2026-06). Sem banco de teste fiel, não dá para cumprir o passo 2 do manual 06 (testar migration e RLS antes) | **Sim**. Já existe uma réplica local montada do catálogo de produção em 17/11 (`supabase/tests/replica_local/`, `README.md:1-5`), mas ela roda só à mão, com Postgres 16 (produção usa o 17), fora do CI e sem a `0048`. Falta torná-la **a baseline oficial**: atualizar a partir do catálogo atual, rodar no CI e montar banco local e branch a partir dela. Alternativa: branch sem Git, que copia o schema do projeto principal ([doc](https://github.com/supabase/supabase/blob/master/apps/www/_blog/2026-10-15-how-a-new-branch-gets-its-config-migrations-and-functions.mdx)), aceitável só como paliativo |
| 4 | Migrations do histórico que criam tabelas inexistentes (`plano_contas`, `despesas`, `llm_config`…) | Confusão de auditoria; risco de alguém "recriar" | Não bloqueia; a baseline (item 3) resolve |
| 5 | Bucket público `field_photos` com 385 fotos órfãs (§5) | Qualquer pessoa com a URL vê fotos de fazendas | Não bloqueia o schema, mas entra no mesmo pacote de limpeza LGPD |
| 6 | Bucket `expense-originals` de outro produto | Lixo, e o conteúdo é desconhecido | Conferir o conteúdo (só leitura) junto com o item 5 |

**Quem é afetado pela limpeza:** só o banco de produção do Sal. O app não lê os schemas `backup_*` (nenhuma referência em `src/`) e o `DROP` não toca em `public`. O risco é **perder dado**, não quebrar o app.

**Ordem recomendada:** (a) o dono decide se as linhas que só existem no backup têm valor de negócio; (b) Dev Back faz a cópia externa cifrada e o `DROP` pelo runbook, com registro na #48; (c) Dev Back abre o PR da baseline (o Arquiteto define o formato no design); (d) só então entra o 1º PR de migration da Central.

## 8. Painel Máxima (`painel-maxima-atualizado-kpis`), a ser absorvido

Ver [`docs/arquitetura-painel.md`](arquitetura-painel.md).

## 9. Projetos Supabase

| Projeto | Ref | Status (23/11/2026) | Quem usa |
|---|---|---|---|
| `sal-distribuicao` | `vyqhrmmhimrrmdufnzdn` | ativo | Sal (este repo) |
| `maxima-agro-intel` | `omnbwnwskhckqgekqidx` | **pausado**, não dá para ler o schema | não confirmado; o Guardião está levantando |
