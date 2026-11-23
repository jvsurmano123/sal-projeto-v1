-- Teste de banco: remoção dos schemas backup_* (hotfix #48, design 0001 §1). Réplica local, ROLLBACK no fim.
-- Recria os dois schemas com as 16 tabelas que existem em produção (lidas do catálogo em 23/11/2026),
-- aplica a migration duas vezes e confere a trava contra objeto inesperado e o RESTRICT.

BEGIN;
\ir replica_local/fixtures.sql
\set mig `cat ../migrations/20261123182034_remove_schemas_backup.sql`

CREATE FUNCTION pg_temp.cria_backups() RETURNS void LANGUAGE plpgsql AS $$
DECLARE v text;
BEGIN
  CREATE SCHEMA backup_20261117;
  CREATE SCHEMA backup_agrochapada_20261117;
  FOREACH v IN ARRAY ARRAY['births', 'funcoes', 'lots', 'notificacoes', 'politicas', 'privilegios_profiles',
    'profiles', 'retiro_capatazes', 'supplement_ingredients', 'transferencias', 'transferencias_aprovacoes'] LOOP
    EXECUTE format('CREATE TABLE backup_20261117.%I AS SELECT 1 AS linha', v);
  END LOOP;
  FOREACH v IN ARRAY ARRAY['distributions', 'lots', 'notificacoes', 'transferencias', 'transferencias_aprovacoes'] LOOP
    EXECUTE format('CREATE TABLE backup_agrochapada_20261117.%I AS SELECT 1 AS linha', v);
  END LOOP;
END $$;

CREATE FUNCTION pg_temp.schemas() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(nspname, ',' ORDER BY nspname), '') FROM pg_namespace WHERE nspname LIKE 'backup%';
$$;
CREATE FUNCTION pg_temp.tabelas_backup() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM pg_tables WHERE schemaname LIKE 'backup%';
$$;
CREATE FUNCTION pg_temp.app() RETURNS text LANGUAGE sql AS $$
  SELECT (SELECT count(*) FROM pg_tables WHERE schemaname = 'public') || ' tabelas/'
      || (SELECT count(*) FROM public.lots) || ' lotes';
$$;
CREATE FUNCTION pg_temp.erro(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'sem erro';
EXCEPTION WHEN others THEN
  RETURN SQLERRM;
END $$;

-- 1. Remoção normal, como em produção
SELECT pg_temp.cria_backups();
CREATE TEMP TABLE antes AS SELECT pg_temp.app() AS app;
SELECT pg_temp.confere('pré: 16 tabelas nos backup_*', '16', pg_temp.tabelas_backup());
SELECT pg_temp.confere('1ª aplicação roda sem erro', 'ok', pg_temp.tenta(:'mig'));
SELECT pg_temp.confere('nenhum schema backup% sobra', '', pg_temp.schemas());
SELECT pg_temp.confere('2ª aplicação (idempotente) roda sem erro', 'ok', pg_temp.tenta(:'mig'));
SELECT pg_temp.confere('tabelas e dados do app intactos', (SELECT app FROM antes), pg_temp.app());

-- 2. Trava: tabela fora da lista aborta e nada muda
SELECT pg_temp.cria_backups();
CREATE TABLE backup_20261117.extra (x int);
SELECT pg_temp.confere('trava: tabela extra aborta (P0001)', 'P0001', pg_temp.tenta(:'mig'));
SELECT pg_temp.confere('trava: mensagem cita a tabela extra', 'true',
  (pg_temp.erro(:'mig') LIKE '%backup_20261117.extra%')::text);
SELECT pg_temp.confere('trava: as 16 + 1 tabelas continuam lá', '17', pg_temp.tabelas_backup());
SELECT pg_temp.confere('trava: os dois schemas continuam lá', 'backup_20261117,backup_agrochapada_20261117',
  pg_temp.schemas());
DROP TABLE backup_20261117.extra;

-- 3. Trava: função dentro de um backup_* também aborta
CREATE FUNCTION backup_agrochapada_20261117.f() RETURNS int LANGUAGE sql AS 'SELECT 1';
SELECT pg_temp.confere('trava: função extra aborta (P0001)', 'P0001', pg_temp.tenta(:'mig'));
DROP FUNCTION backup_agrochapada_20261117.f();

-- 4. RESTRICT: algo fora dos backup_* dependendo deles aborta tudo (sem CASCADE)
CREATE VIEW public.v_usa_backup AS SELECT linha FROM backup_20261117.lots;
SELECT pg_temp.confere('dependência externa aborta (2BP01)', '2BP01', pg_temp.tenta(:'mig'));
SELECT pg_temp.confere('dependência externa: nenhuma tabela foi apagada', '16', pg_temp.tabelas_backup());
DROP VIEW public.v_usa_backup;

-- 5. Sem nada inesperado, remove
SELECT pg_temp.confere('depois de limpar, remove', 'ok', pg_temp.tenta(:'mig'));
SELECT pg_temp.confere('nenhum schema backup% sobra (de novo)', '', pg_temp.schemas());

\ir replica_local/fim.sql
