# Design 0001 · Remover os schemas `backup_*` e alinhar o histórico de migrations

> Autor: Arquiteto (técnico) · 23/11/2026 · Issue: #48 · Sem telas (não há parte do Designer)
> Decisão do dono (#48, 23/11/2026): remover os `backup_*` **sem cópia externa**, aceitando perder as 607 linhas; o reset da Agrochapada foi intencional.
> Fontes: banco `sal-distribuicao` (`vyqhrmmhimrrmdufnzdn`) lido só com SELECT em 23/11/2026; código em `main`.

## ⚠ Fato que muda o plano de volta
A organização Supabase está no **plano Free** (`get_organization`: `plan: free`). No Free **não há backup diário automático nem PITR**: o backup diário existe só a partir do Pro, e o PITR é um add-on de plano pago ([doc Backups](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/platform/backups.mdx)). Logo:
- **não existe "ponto de restauração" do Supabase** para este banco. A observação na #48 ("o ponto de restauração vai guardar essas linhas pelo prazo de retenção") não se aplica;
- o plano de volta exigido pelo manual 06 precisa ser um **dump feito por nós** antes de aplicar (§3);
- as 607 linhas somem de vez no `DROP`, como o dono aceitou.

## Técnico (Arquiteto)

### Módulos afetados (com arquivo:linha)
- Banco: os schemas `backup_20261117` (11 tabelas) e `backup_agrochapada_20261117` (5 tabelas), 680 kB no total.
- `supabase/migrations/` (49 arquivos `0000`…`0048`) e `supabase/migrations/README.md` (lista verificada por `src/__tests__/migrationsReadme.test.ts:10-22`).
- `supabase/operacoes/remover_backups_20261117.sql`: o runbook antigo (com cópia externa), que fica obsoleto.
- `supabase/tests/replica_local/montar.sh:1-40`: a réplica local monta o banco e aplica `0031`…`0048`.
- Histórico remoto: `supabase_migrations.schema_migrations` com 165 versões, a última `20261119102536`; a `20261117142345 backup_20261117_antes_correcoes` não tem arquivo.
- **Não há `supabase/config.toml`**: o repo não está ligado à CLI do Supabase (`ls supabase/`).

### 1. Remover os `backup_*`

**Dependências conferidas em produção (23/11/2026):** nenhum objeto fora dos `backup_*` depende deles. Em `pg_depend` só aparecem as 15 tabelas TOAST internas deles. Nenhuma função, view, job de `cron` ou publicação do Realtime cita `backup_2026`. Não há funções nem tipos avulsos dentro dos schemas: os 32 tipos que existem são os automáticos das 16 tabelas (tipo de linha e de array) e caem junto com elas, então o `RESTRICT` não trava. O app não os lê (nenhuma referência em `src/`).

**Forma:** uma migration versionada (manual 06, item 1). Isso substitui o runbook com cópia externa, que deixa de valer pela decisão do dono. Contrato da migration (o SQL é do Dev Back):
```sql
-- <timestamp>_remove_schemas_backup.sql  (idempotente; sem CASCADE)
-- 1. Trava (poka-yoke): aborta se algum dos dois schemas tiver objeto FORA da lista
--    esperada (11 + 5 tabelas, por nome). Evita apagar algo criado depois deste design.
-- 2. DROP TABLE IF EXISTS <schema>.<tabela>  -- as 16, uma a uma, pelo nome
-- 3. DROP SCHEMA IF EXISTS backup_agrochapada_20261117 RESTRICT;
--    DROP SCHEMA IF EXISTS backup_20261117 RESTRICT;
```
- **Sem `CASCADE`**: `RESTRICT` falha se sobrar qualquer coisa, e isso é o que queremos.
- **Ordem:** `backup_agrochapada_20261117` primeiro (menor, é só histórico de uma fazenda), depois `backup_20261117`. Tudo numa transação: ou some tudo, ou nada muda.
- Num ambiente novo (local ou branch) os schemas não existem: os `IF EXISTS` tornam a migration inofensiva.

### 2. Baseline do histórico (repo e banco batendo)

Hoje: o histórico remoto tem 165 versões (timestamps), muitas de outro produto; o repo tem `0000`…`0048`. A CLI compara **só os timestamps** ([doc `migration list`](https://github.com/supabase/supabase/blob/master/apps/docs/spec/cli_v1_commands.yaml)), então os nomes `00NN_` nunca vão bater com o remoto.

**Decisão: squash em uma baseline** gerada do banco real, que é a fonte da verdade (`supabase/migrations/README.md:11`).

1. **Depois** da remoção do §1 aplicada, gerar `supabase/migrations/<timestamp>_baseline.sql` com o schema real ([`supabase db pull`](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/local-development/cli-workflows.mdx) ou `pg_dump --schema-only`): `public` completo (tabelas, constraints, índices, funções, RLS, grants, triggers), as extensões usadas (`uuid-ossp`, `pgcrypto`, `pg_cron`, `pg_stat_statements`, `supabase_vault` 0.3.1; todas com `CREATE EXTENSION IF NOT EXISTS`, porque `pg_stat_statements` e `supabase_vault` já vêm instaladas pela plataforma em qualquer projeto; o `diff` da T4 compara também a lista de `pg_extension`; o Vault tem 0 segredos em 23/11/2026), o trigger `on_auth_user_created` em `auth.users`, as 6 policies de `storage` e os 2 jobs de keepalive do `cron`. **Sem dados.**
2. Mover `0000`…`0048` para `supabase/migrations_historico/`, fora do caminho da CLI. Elas viram registro histórico e não rodam mais. O README explica.
3. Criar `supabase/config.toml` (`supabase init`) para ligar o repo à CLI.
4. **No banco** (Dev Back, na release): marcar as 165 versões antigas como `reverted` e a baseline como `applied` com `supabase migration repair` ([doc](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/deployment/branching/working-with-branches.mdx)). Isso escreve **só** em `supabase_migrations.schema_migrations` e não toca em nenhuma tabela do app.
5. Critério de pronto: `supabase migration list --remote` sem divergência, e o `diff` entre o `pg_dump --schema-only` de um banco montado só do repo e o de produção **vazio** (exceto os nomes de role/owner, que serão listados).

**Exceção de tamanho:** a baseline é SQL gerado e terá bem mais de 250 linhas. Proposta: o PR da baseline traz **só** o arquivo gerado, mais o comando que o gerou. O QA revisa a prova (o `diff` vazio contra produção), não linha a linha. Isso precisa do aceite do Tech Lead e do dono.

### 3. Plano de volta
| Passo | O que pode dar errado | Como voltar |
|---|---|---|
| Antes de tudo | — | Dump de segurança da R1, conforme §3.1. Sem ele conferido, **não se aplica** o `DROP` |
| §1 `DROP` | A trava aborta: nada muda | Investigar o objeto inesperado; não forçar |
| §1 `DROP` | Algo do app quebra (não esperado: zero dependências) | Restaurar do dump o objeto afetado. **As 607 linhas não voltam** (decisão do dono) |
| §2 repair | Histórico errado | Reinserir as linhas de `schema_migrations` a partir da cópia (é pequena, sem dado pessoal) |
| §2 baseline | Banco montado do repo difere de produção | Não aplicar o repair; corrigir a baseline até o `diff` ficar vazio. Produção não é tocada nessa etapa |

#### 3.1 Dump de segurança (R1, Dev Back), a única volta no plano Free
1. **Conexão.** Pelo **Session pooler**: host `aws-0-<região>.pooler.supabase.com`, porta `5432`, usuário `postgres.vyqhrmmhimrrmdufnzdn` e banco `postgres`, copiados da aba *Connect* do painel ([doc](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/platform/migrating-within-supabase/dashboard-restore.mdx)). Nenhum desses dados é segredo. O container do `pg_dump` não alcança a conexão direta `db.<ref>.supabase.co`, que é só IPv6 (testado em 23/11/2026: o pooler responde do container, o host direto não). Papel: `postgres`, o único que já lê `public` e `auth` sem criarmos um papel novo (criar um seria escrever no banco). **O único segredo é a senha do banco.** Ela é pedida ao dono por `request_api_key` **na R1**, com o nome `SAL_PROD_DB_SENHA`, e fica **só no cofre do OpenBot do Dev Back**. Nunca vai para o repo, o PR, o chat ou um log, e **nunca entra em argumento de comando**: o `ps` mostra os argumentos de todos os processos do servidor, que é compartilhado pelos agentes. Ela fica numa variável do shell **sem `export`** e só é usada por builtins do bash (`printf`, e o `export` pontual do §3.2). Uma variável de ambiente ou um `.pgpass` não aparecem no `ps`, mas outro processo do mesmo usuário do sistema pode lê-los enquanto existem; por isso os dois vivem só durante o comando.
2. **Cliente e formato.** `pg_dump` 17, o mesmo `postgres:17` da T1 (servidor em 17.6), formato **`-Fc`**, que permite restaurar um objeto só (testado pelo QA). A saída vai direto para a cifra, então o dump em claro **nunca toca o disco**:
   ```bash
   # bash. Senhas fora do argv: a do banco vai para um .pgpass 0600 (printf é builtin e não cria processo);
   # a da cifra entra pelo descritor 3 (here-string do bash). $PASTA é a pasta chmod 700 do item 3.
   POOLER=aws-0-<região>.pooler.supabase.com; USUARIO=postgres.vyqhrmmhimrrmdufnzdn
   ( umask 077; printf '%s\n' "$POOLER:5432:postgres:$USUARIO:$SAL_PROD_DB_SENHA" > "$PASTA/pgpass" )
   docker run --rm -v "$PASTA/pgpass:/run/pgpass:ro" -e PGPASSFILE=/run/pgpass postgres:17 \
     pg_dump -h "$POOLER" -p 5432 -U "$USUARIO" -d postgres -Fc -n public -n auth -n supabase_migrations --exclude-schema='backup_*' \
     | gpg --batch --symmetric --cipher-algo AES256 --passphrase-fd 3 3<<<"$SAL_R1_DUMP_SENHA" -o "$PASTA/r1-objetos.dump.gpg"
   shred -u "$PASTA/pgpass"   # o .pgpass existe só durante o dump
   ```
   **Conferência pelo `ps` (obrigatória na R1, aqui e em cada `supabase db dump` do §3.2):** enquanto o comando roda, outro processo grava `while :; do ps -eo args; sleep 0.05; done > "$PASTA/ps.log"`. No fim, `grep -cFf <(printf '%s\n' "$SAL_PROD_DB_SENHA" "$SAL_R1_DUMP_SENHA") "$PASTA/ps.log"` tem que dar **0** (a busca também não põe as senhas no argv). Só o número vai para o PR, e o `ps.log` é apagado com `shred -u`. Se der mais que 0: trocar a senha do banco no painel, apagar o que foi gerado e refazer.
   *Testado em 23/11/2026* com senhas falsas num `postgres:17` descartável, conectando por TCP com senha obrigatória:
   - `pg_dump` visto em 236 leituras do `ps`, senha do banco 0 e senha da cifra 0;
   - sem o `.pgpass`, a conexão é recusada (`no password supplied`), o que prova que a senha veio dele;
   - o arquivo sai cifrado, e `pg_restore --list` lista a tabela.
3. **Cifra.** Ferramenta: `gpg` 2.4 simétrico com AES-256. Ele já está instalado no servidor e na imagem `postgres:17`, então não entra dependência nova. A senha é aleatória (`openssl rand -base64 32`), fica **só no cofre do OpenBot do Dev Back** (`SAL_R1_DUMP_SENHA`) e nunca é gravada em arquivo. O arquivo fica no diretório de trabalho do Dev Back no servidor, numa pasta `chmod 700` fora de qualquer repo e fora da pasta compartilhada. O dump tem `auth.users` (61 contas, com e-mails e hashes de senha), então é dado pessoal (manual 06, LGPD). **Quem apaga e quando:** o Dev Back, 7 dias depois de a R1 ser registrada como sucesso, com `shred -u` no arquivo e remoção da senha do cofre. Ele cria uma rotina do OpenBot para esse dia e registra a remoção no PR da R1.
4. **Conferir antes do `DROP`** (tudo sem dado pessoal no registro; só nomes de objeto e números):
   - logo antes do dump, anotar no PR as contagens de `profiles`, `farms`, `lots`, `distributions`, `transferencias`, `auth.users` e `supabase_migrations.schema_migrations` (SELECT pelo MCP);
   - `gpg --batch --passphrase-fd 3 3<<<"$SAL_R1_DUMP_SENHA" -d r1-objetos.dump.gpg | { docker run --rm -i postgres:17 pg_restore --list > lista.txt; r=$?; cat > /dev/null; exit $r; }` termina com código 0 nos dois lados do pipe (o `cat` esvazia o resto do pipe: sem ele, o `gpg` sai com código 2 por broken pipe num dump de tamanho real; com ele, o `gpg` decifra e confere o arquivo inteiro);
   - `grep -c 'backup_' lista.txt` = 0;
   - `lista.txt` tem `TABLE DATA` das 30 tabelas de `public`, de `auth.users` e de `supabase_migrations.schema_migrations`;
   - restauração de prova num `postgres:17` **descartável** (`--rm`, sem volume): `pg_restore -n public -t farms -t lots -t distributions`, com as contagens iguais às anotadas. Depois o container é destruído.
   Qualquer item falhou: **não** aplicar a migration; refazer o dump.

#### 3.2 Restaurar o banco inteiro (último recurso)
- **Destino: um projeto Supabase novo**, na mesma organização, e não o projeto atual. O procedimento oficial restaura num banco vazio; sobre o projeto em uso, os `CREATE` do schema colidiriam com o que já existe ([backup-restore](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/platform/migrating-within-supabase/backup-restore.mdx)). Antes, conferir se o plano Free deixa criar mais um projeto na organização; se não deixar, o dono decide.
- **Procedimento oficial** (mesma fonte): `roles.sql`, `schema.sql` e `data.sql` aplicados com `psql --single-transaction -v ON_ERROR_STOP=1` e `SET session_replication_role = replica` antes dos dados. Se der erro de permissão, comentar as linhas `ALTER … OWNER TO "supabase_admin"`. Por isso a R1 gera **também** esses três arquivos com `supabase db dump --remote=vyqhrmmhimrrmdufnzdn` (`--role-only`; `--schema public`; `--use-copy --data-only -x 'backup_20261117.*' -x 'backup_agrochapada_20261117.*'`), cifrados e guardados como no §3.1. O repo só fica ligado ao projeto na T3, depois da R1, por isso o projeto vai explícito.
  - **Senha:** vai em `SUPABASE_DB_PASSWORD`, com `export` (builtin) logo antes de cada comando e `unset` logo depois. **Nunca** com `--password`, que põe a senha no argv.
  - **O que foi conferido (CLI 3.3.0, 23/11/2026):** sem projeto ligado, `--remote=vyqhrmmhimrrmdufnzdn --dry-run` mostra que a CLI usa essa variável e entrega a senha ao `pg_dump` interno como `export PGPASSWORD` dentro do script, não como argumento, nos três comandos. Rodando de verdade contra um banco descartável, o `pg_dump` interno apareceu em 616 leituras do `ps` e a senha em 0.
  - **Rede:** a CLI conecta direto em `db.vyqhrmmhimrrmdufnzdn.supabase.co`, com o container na rede do servidor (`host`), que alcança o IPv6 (testado).
  - Vale a mesma conferência pelo `ps` do §3.1.
  - Na conferência, `grep -c backup_` dá 0 nos três. Se `data.sql` não tiver `auth.users`, os dados de `auth` vêm do `r1-objetos.dump` (`pg_restore -n auth --data-only`).
- **Vault:** um projeto novo nasce com outra chave-raiz ([doc Vault](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/database/vault.mdx)). Hoje há **0 segredos** no Vault, então nada se perde. Se isso mudar até a R1, copiar a chave pela API de gerenciamento antes de restaurar.
- **Depois:** conferir as contagens contra as anotadas no §3.1, trocar `VITE_SUPABASE_URL` e a chave pública na Vercel e avisar o time. Todos entram de novo (o projeto novo assina sessões com outra chave); as contas e senhas continuam as mesmas, e o que ficou na outbox dos aparelhos sobe depois do login.

### Schema e RLS
Nenhuma tabela, coluna ou policy do app muda. Sai do banco: 16 tabelas sem RLS e com dados pessoais. Com isso, o advisor não deve mais listar os `backup_*`.

### Blast radius
- **App e usuários:** nenhum impacto esperado; não há dependência (§1) e não há downtime (o lock é só nas tabelas de backup).
- **Sobe no grau de risco:** quem rodar `supabase db push` ou criar migration **entre** o §2.2 (arquivos movidos) e o §2.4 (repair) pode reaplicar coisas. Mitigação: congelar novas migrations durante a janela §2 (o Tech Lead avisa o time).
- **Testes que quebram por desenho e precisam mudar junto:** `src/__tests__/migrationsReadme.test.ts` (lista do README), `supabase/tests/replica_local/montar.sh` (passa a montar da baseline, não da réplica + `0031…0048`) e testes de `supabase/tests/` que citam números de migration.
- **Docs:** `supabase/migrations/README.md` reescrito; runbook antigo removido; `docs/arquitetura.md` §7 e §7.1 atualizados.
- **Fora daqui:** o bucket público `field_photos` e o `expense-originals` (LGPD) ficam numa issue própria.

### Estratégia de teste e preview
- **Banco local, já validado:** rodei `supabase/tests/replica_local/montar.sh` dentro de um container `postgres:17` (a mesma versão de produção, 17.6) nesta máquina. Ver Evidência no PR. **O Postgres local não trava**: basta Docker, sem instalação na máquina.
- **§1:** na réplica, criar os dois schemas com as 16 tabelas vazias; aplicar a migration duas vezes (idempotência); conferir que `pg_namespace like 'backup%'` volta vazio; criar uma tabela extra num `backup_*` e conferir que a trava aborta; rodar todos os testes de `supabase/tests/` depois.
- **§2:** montar um banco **só** a partir de `supabase/migrations/` (baseline) e comparar o `pg_dump --schema-only` com o de produção (diff vazio); rodar todos os testes de RLS e RPC de `supabase/tests/` em cima dele.
- **CI:** novo job no GitHub Actions que sobe a réplica em `postgres:17` e roda `supabase/tests/`, para que RLS e RPC passem a ser testados em todo PR.
- **Onde o QA testa:** saída do job de CI e do `montar.sh`. Em produção, só leitura depois da aplicação (`pg_namespace`, advisor, `migration list --remote`).
- **Branch do Supabase:** não usado. O repo não tem `config.toml` e não conferi se o plano Free permite branching; o teste local cobre.

### Tasks (para o `tasks.md` do Tech Lead, cada uma ≤250 linhas, uma issue por task)
| # | Task | Dono | Depende de | Critério de pronto |
|---|---|---|---|---|
| T1 | Réplica local em `postgres:17` via Docker (`montar.sh` aceita `PGBIN` do container) + job de CI que roda `supabase/tests/` | Dev Back | — | job verde no PR, com todos os cenários `OK` |
| T2 | Migration `<ts>_remove_schemas_backup.sql` (contrato §1) + teste SQL da remoção e da trava + README das migrations e remoção do runbook antigo | Dev Back | T1 | testes do §1 verdes no CI |
| R1 | Release T2: dump (§3) → aplicar → conferir `pg_namespace` e advisor → registrar no PR | Dev Back | merge do Aprovador na T2 + resposta do dono à escalada (manual 10, migration destrutiva) | `backup%` vazio em produção; contagens do app iguais às de antes |
| T3 | `supabase init` (`config.toml`) + mover `0000…0048` para `migrations_historico/` + `montar.sh` montando da baseline + ajuste de `migrationsReadme.test.ts` | Dev Back | R1 | CI verde |
| T4 | Baseline gerada de produção (exceção de tamanho, §2) + prova do `diff` vazio | Dev Back | T3 | `diff` vazio no CI; testes de `supabase/tests/` verdes sobre a baseline |
| R2 | Release T4: cópia de `schema_migrations` → `migration repair` → `migration list --remote` sem divergência | Dev Back | merge do Aprovador na T4 (o repair só escreve em `supabase_migrations.schema_migrations` e não apaga dados do app, então não entra na escalada do manual 10) | `migration list --remote` alinhado; registro no PR |
| T5 | Atualizar `docs/arquitetura.md` §7/§7.1 | Arquiteto | R2 | doc confere com o banco |

### ADRs
Nenhum novo. O squash do histórico é reversível (§3) e está descrito aqui. Se o dono preferir manter o histórico antigo em vez do squash, isso vira ADR.
