-- remove_schemas_backup: apaga os schemas backup_20261117 e backup_agrochapada_20261117 (hotfix #48)
--
-- Por quê: são cópias integrais, de todas as fazendas, com dados pessoais e sem RLS, criadas
-- em 17/11/2026 (versão 20261117142345 do histórico). O dono decidiu remover SEM cópia externa
-- e aceita perder as 607 linhas (#48, 23/11/2026). Design: docs/specs/0001-limpeza-backups-e-baseline/
-- design.md §1. Plano de volta: dump de public+auth antes de aplicar (§3); os backups não voltam.
--
-- Contrato:
-- 1. Trava: aborta (P0001), sem apagar nada, se os schemas tiverem qualquer relação, função ou
--    tipo fora das 16 tabelas esperadas (lidas do catálogo de produção em 23/11/2026).
-- 2. DROP TABLE IF EXISTS tabela a tabela, pelo nome, e DROP SCHEMA ... RESTRICT, nunca CASCADE:
--    se algo fora dos backup_* depender deles, ou sobrar outro tipo de objeto, falha (2BP01).
-- 3. Ordem: backup_agrochapada_20261117 (menor, histórico de uma fazenda), depois backup_20261117.
-- 4. Um único bloco DO = um único comando: ou some tudo, ou nada muda, em qualquer executor.
-- Idempotente: sem os schemas (ambiente novo ou 2ª aplicação), só emite NOTICEs de "skipping".

DO $$
DECLARE
  v_esperadas constant text[] := ARRAY[
    'backup_agrochapada_20261117.distributions', 'backup_agrochapada_20261117.lots',
    'backup_agrochapada_20261117.notificacoes', 'backup_agrochapada_20261117.transferencias',
    'backup_agrochapada_20261117.transferencias_aprovacoes',
    'backup_20261117.births', 'backup_20261117.funcoes', 'backup_20261117.lots',
    'backup_20261117.notificacoes', 'backup_20261117.politicas', 'backup_20261117.privilegios_profiles',
    'backup_20261117.profiles', 'backup_20261117.retiro_capatazes', 'backup_20261117.supplement_ingredients',
    'backup_20261117.transferencias', 'backup_20261117.transferencias_aprovacoes'];
  v_schemas constant text[] := ARRAY['backup_agrochapada_20261117', 'backup_20261117'];
  v_inesperados text;
BEGIN
  SELECT string_agg(obj, ', ' ORDER BY obj) INTO v_inesperados FROM (
    SELECT n.nspname || '.' || c.relname || ' (relkind ' || c.relkind::text || ')' AS obj
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = ANY (v_schemas)
       AND NOT (c.relkind = 'r' AND n.nspname || '.' || c.relname = ANY (v_esperadas))
    UNION ALL
    SELECT n.nspname || '.' || p.proname || '() (função)'
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = ANY (v_schemas)
    UNION ALL  -- tipos criados à mão (o tipo-linha de cada tabela tem typrelid <> 0)
    SELECT n.nspname || '.' || t.typname || ' (tipo)'
      FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
     WHERE n.nspname = ANY (v_schemas) AND t.typrelid = 0 AND t.typcategory <> 'A'
  ) s;

  IF v_inesperados IS NOT NULL THEN
    RAISE EXCEPTION 'remove_schemas_backup abortada: objeto(s) fora da lista esperada: %', v_inesperados
      USING HINT = 'Nada foi apagado. Investigar o objeto antes de seguir; não forçar (design 0001 §3).';
  END IF;

  DROP TABLE IF EXISTS backup_agrochapada_20261117.distributions;
  DROP TABLE IF EXISTS backup_agrochapada_20261117.lots;
  DROP TABLE IF EXISTS backup_agrochapada_20261117.notificacoes;
  DROP TABLE IF EXISTS backup_agrochapada_20261117.transferencias;
  DROP TABLE IF EXISTS backup_agrochapada_20261117.transferencias_aprovacoes;
  DROP SCHEMA IF EXISTS backup_agrochapada_20261117 RESTRICT;

  DROP TABLE IF EXISTS backup_20261117.births;
  DROP TABLE IF EXISTS backup_20261117.funcoes;
  DROP TABLE IF EXISTS backup_20261117.lots;
  DROP TABLE IF EXISTS backup_20261117.notificacoes;
  DROP TABLE IF EXISTS backup_20261117.politicas;
  DROP TABLE IF EXISTS backup_20261117.privilegios_profiles;
  DROP TABLE IF EXISTS backup_20261117.profiles;
  DROP TABLE IF EXISTS backup_20261117.retiro_capatazes;
  DROP TABLE IF EXISTS backup_20261117.supplement_ingredients;
  DROP TABLE IF EXISTS backup_20261117.transferencias;
  DROP TABLE IF EXISTS backup_20261117.transferencias_aprovacoes;
  DROP SCHEMA IF EXISTS backup_20261117 RESTRICT;
END $$;
