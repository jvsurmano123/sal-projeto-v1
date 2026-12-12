# 10 — Pontos de atenção (dívidas técnicas, riscos e inconsistências)

> Consolidado a partir do relatório-fonte (`_analise-leitor.md`, §11) e da documentação do próprio
> repositório. Cada item é uma **observação**, não uma ordem. Vários itens mudam com o tempo — confirme
> contra o código antes de agir.

## 1. Confiabilidade do banco / migrations

1. **Histórico de migrations não reconstrói o banco.** Foi importado de outro projeto; a fonte da
   verdade é o `pg_dump --schema-only` (`supabase/migrations/README.md:5-11`). Há migrations de tabelas
   inexistentes (`plano_contas`, `despesas`, `llm_config`, `app_config`…). O repo **não tem**
   `supabase/config.toml` (não está ligado à CLI).
2. **`0029` reservada** e ausente; `0029_fechar_acesso_anonimo.sql` + ADR 0002 existem numa branch não
   publicada (`supabase/migrations/README.md:13`).
3. **Baseline + remoção de backups (`#48`) pendentes de release.** As migrations
   `20261123182034_remove_schemas_backup.sql` e `20261127120000_plano_tatico.sql` **não foram
   aplicadas em produção** (`supabase/migrations/README.md:71`; `design.md`).
4. **Policies de `farms`** só existiram no banco até a `0045`; ambientes criados só do diretório
   ficavam sem elas (`supabase/migrations/README.md:49-51`).
5. **Backups com dados pessoais** (schemas `backup_*`, 16 tabelas sem RLS) em produção, sem cópia
   externa por decisão do dono (`docs/arquitetura.md` §7; `design.md`).

## 2. Segurança

6. **31 funções `SECURITY DEFINER` executáveis por `authenticated`** (WARN do advisor); a maioria
   valida papel/fazenda por dentro, mas isso **não está provado por teste para todas**
   (`docs/arquitetura.md:89`).
7. **Proteção de senha vazada desligada** no Auth (WARN — `docs/arquitetura.md:89`).
8. **Bucket público `field_photos`** com 385 fotos órfãs (LGPD); `expense-originals` de outro produto;
   o código atual **não usa storage** (`docs/arquitetura.md:88`).
9. **`autor_id` de batida é declarável** (não forjável contra auditoria): um membro da fazenda pode
   declarar outro como autor; `created_by` é o registro confiável (`0046:7-15`).
10. **CSP** permite `https://unpkg.com` e `static-maps.yandex.ru` (Leaflet CSS e mapas de PDF). Não
    foi verificado se são indispensáveis.

## 3. Qualidade de código

11. **154 ocorrências de `any`** fora de testes; **44 arquivos acima de 300 linhas**; o maior é
    `src/lib/outbox/processador.ts` com 1.455 linhas (`docs/arquitetura.md:96-97`).
12. **Lint não bloqueia** (235 erros/17 avisos em 18/11; `continue-on-error`) e o ESLint não tem
    `max-lines`/`complexity` (`docs/arquitetura.md:99`; `.github/workflows/ci.yml:38-42`).
13. **Cobertura baixa** para o padrão citado (limites 62/54/64/64 vs. regra ≥ 90%; `vitest.config.ts:22`).
14. **Tipos do banco escritos à mão** (`src/types/index.ts`, 454 linhas), que se desalinham do schema
    real (`docs/arquitetura.md:104`).
15. **E2E Playwright fora do CI**; `playwright.config.ts` aponta para `./tests/e2e` (inexistente).
16. **`.planning/PROJECT.md:66-68`** fala de "dark mode only" / "sistema exclusivamente dark", o que
    **contradiz** o código atual, que tem **claro e escuro** (`src/index.css`, `ThemeContext`). É
    planejamento antigo; `DESIGN.md` tem os dois conjuntos de tokens. (Ver também a divergência de
    fonte display entre `DESIGN.md` e `src/index.css`, em `07-design-system.md` §4.)
17. **`docs/ci/ci.yml`** duplica o CI real; `package-lock.json` era citado como desatualizado em
    `DEPLOY.md:84` (o arquivo não existe no diretório lido; só `pnpm-lock.yaml`).

## 4. Funcionalidades incompletas / inconsistências observadas

18. **Cochos (`reservoirs`) ainda usam o cache antigo**, não o pacote de campo
    (`src/features/pastures/hooks/usePastures.ts:21,83-95`).
19. **`listDeaths` (mortalityService) não é chamado por nenhuma tela** — o histórico de mortes lê o
    banco local (`0042_rls_fecha_anon.sql:39`).
20. **`ANALISE_OFFLINE_FEATURES.md`** aponta problemas que podem ou não estar corrigidos: cálculos de
    confinamento (GDC com `0.5` hardcoded, divisão por zero), reposição sem validação, cache de 24 h
    etc. Parte já mudou (o grosso hoje é outbox), mas o documento é uma fonte a ser confrontada com o
    código atual.
21. **`src/lib/aggregation.ts:117`** mantém `carcass_weight_kg = carcass_weight × 15` na mesclagem de
    confinamento — possível divergência com o valor gravado.
22. **`viewer`** existe no tipo/`TODOS_OS_PAPEIS` mas **não aparece** em `PAPEIS_POR_ROTA`; na prática,
    um `viewer` só vê o que `TODOS_OS_PAPEIS` permite (ex.: `/`, `/pendencias`, `/configuracoes`).
23. **Comentários de código citam arquivos que não existem mais** (`SyncEngine.ts`, `offlineQueue.ts`,
    `transferService` antigo, `src/lib/offlineSync.ts`, `src/components/transfers/OfflineIndicator.tsx`,
    `src/pages/Herd.tsx`), especialmente em `docs/TRANSFERENCIA-OFFLINE.md` e `CONTRATO.md` §8 —
    documentação histórica.
24. **`docs/TRANSFERENCIA-OFFLINE.md`** descreve um modelo (fila `transfer_sync_queue`, TTL 5 min) que
    **não corresponde** ao código atual (outbox única).
25. **`FieldModePage`** monta `statusDeEnvio` com um fragmento React usado uma vez — detalhe menor.
26. **`src/App.tsx` importa `Dashboard` e `DashboardPage`**, e `/` (Dashboard antigo) coexiste com
    `/dashboard` (DashboardPage) — possível duplicação de tela.
27. **`offlineFallback`/`OfflineFallback`** e outros componentes podem estar órfãos; não foi feita
    varredura de uso.
28. **`relatorio/`** contém relatórios externos (`RELATORIO.md`, `SUPABASE-INTEGRATION-ANALYSIS.md`)
    que descrevem integrações antigas.

## 5. Produto / estratégia

29. **Tenancy 1 usuário ↔ 1 fazenda** é incompatível com o consultor multifazenda; mudar isso é
    custoso (30 tabelas, ~37 funções `SECURITY DEFINER`) — decisão de não mexer agora (`docs/adr/0004`).
30. **`src/features/consultoria/` não existe** apesar do ADR aceito.
31. **Painel Máxima**: banco inacessível ao time, RLS desconhecida, código sem testes; **nenhum código
    deve ser copiado** (`docs/arquitetura-painel.md`; `docs/adr/0004`).

## 6. Lacunas desta documentação

- Os números de tabelas/funções (`30 tabelas`, `~45 funções`, `37 SECURITY DEFINER`, `~50 mil linhas
  em src/`) vêm de `docs/arquitetura.md` e do relatório do LEITOR; não foram recontados aqui no
  schema real (que, pelo próprio README, **não** é reconstruível pelas migrations).
- A contagem "34 arquivos em `src/__tests__/outbox/`" e "~113 arquivos de teste" vem do relatório do
  LEITOR; vale reconferir se os testes mudarem.
- O `docs/TRANSFERENCIA-OFFLINE.md` e o `ANALISE_OFFLINE_FEATURES.md` são documentos **históricos** e
  podem descrever estados já superados; foram tratados como tal.
