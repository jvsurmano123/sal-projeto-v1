#!/usr/bin/env bash
# Monta uma réplica mínima do banco de produção num Postgres local descartável,
# aplica as migrations 0031+ (e as de timestamp) e roda os testes de supabase/tests/.
#
# Uso:
#   supabase/tests/replica_local/montar.sh            # monta, testa e derruba
#   MANTER=1 supabase/tests/replica_local/montar.sh   # deixa o servidor no ar
#
#   supabase/tests/replica_local/docker.sh            # o mesmo, dentro de postgres:17
#
# Variáveis: PGBIN (binários do Postgres 17; padrão: onde estiver o initdb do PATH,
#            senão o Homebrew), PORTA (padrão 54329),
#            DADOS (diretório do cluster; padrão: um temporário novo).
set -euo pipefail
# macOS: sem LC_ALL o postmaster aborta ("became multithreaded during startup")
export LC_ALL="${LC_ALL:-C}"

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations"
TESTES="$RAIZ/supabase/tests"

TESTES_ESTADO_FINAL=(transferencias_preserva_lote lotes_e_nascimentos seguranca_perfis_convites estoque_batidas
  mortes_valida_fazenda nao_autenticado leitura_anonima ajustes_revisao_2 pacote_de_campo fecha_anon
  fecha_delete_retiros estoque_so_por_rpc farms_admin_configuracoes batida_autor ajuste_quantidade_versionado
  remove_schemas_backup plano_tatico central_rls_por_perfil central_estoque central_gestao central_gestao_regional central_consultor central_fazenda_do_dono central_acesso central_padroes_documentais central_trilha_do_consultor central_configuracao_e_preferencias central_exige_segundo_fator central_padroes_maxima central_padroes_edicao_e_auditoria central_forrageiras_edicao central_parametros_do_pasto
  central_nutricao_e_pan central_rebanho_padroes_e_fila central_documentos_e_entrega central_pbc_e_entregas central_sanitario_e_tratos central_codigo_de_reserva central_campo migracao_de_para_e_revisoes importacao_app_atual_esquema central_cadastro_do_nucleo central_cadastro_dos_pastos central_estrutura_da_fazenda central_negativa_de_decisao central_rascunho_e_publicacao_de_documentos central_rascunho_e_publicacao_do_sanitario_e_tratos central_publicacao_de_padroes_de_tabela central_km_padrao_versionado central_insumos_versionados central_pedido_lgpd central_pacote_do_campo_com_padroes_vigentes central_registro_da_entrega central_medidor_de_servicos central_motor_de_derivados migracao_conclusao_da_revisao seed_fazenda_tipica seed_app_atual)
# Rodam no banco com dados comitados (sal_dados), mais abaixo.
TESTES_COM_DADOS=(arquivamento_de_lotes)

# Trava: arquivo novo em supabase/tests/ sem entrar numa das listas ficaria fora do CI sem ninguém ver.
for f in "$TESTES"/*.sql; do
  case " ${TESTES_ESTADO_FINAL[*]} ${TESTES_COM_DADOS[*]} " in
    *" $(basename "$f" .sql) "*) ;;
    *) echo "FALHOU: $(basename "$f") não está em TESTES_ESTADO_FINAL nem em TESTES_COM_DADOS"; exit 1 ;;
  esac
done

if [ -n "${CONEXAO:-}" ]; then
  echo ">> Servidor externo (Supabase local): $(echo "$CONEXAO" | sed 's#//[^@]*@#//#')"
  PSQL=(psql "$CONEXAO" -X -q -v ON_ERROR_STOP=1)
  DADOS="$(mktemp -d /tmp/sal-replica-XXXXXX)"
  trap 'rm -rf "$DADOS"' EXIT
else
  if [ -z "${PGBIN:-}" ]; then
    if command -v initdb >/dev/null; then PGBIN="$(dirname "$(command -v initdb)")"
    else PGBIN=/opt/homebrew/opt/postgresql@17/bin; fi
  fi
  [ -x "$PGBIN/initdb" ] || { echo "initdb não encontrado em $PGBIN: defina PGBIN"; exit 1; }
  PORTA="${PORTA:-54329}"
  DADOS="${DADOS:-$(mktemp -d /tmp/sal-replica-XXXXXX)}"
  DB=sal

  derrubar() {
    if [ -z "${MANTER:-}" ]; then
      "$PGBIN/pg_ctl" -D "$DADOS" -m fast stop >/dev/null 2>&1 || true
      rm -rf "$DADOS"
    else
      echo ">> Servidor mantido: psql -h $DADOS -p $PORTA -U postgres $DB"
    fi
  }
  trap derrubar EXIT

  echo ">> Cluster em $DADOS (porta $PORTA)"
  "$PGBIN/initdb" -D "$DADOS" -U postgres --auth=trust -E UTF8 --locale=C >/dev/null
  "$PGBIN/pg_ctl" -D "$DADOS" -o "-p $PORTA -k $DADOS -c listen_addresses=''" -l "$DADOS/log.txt" -w start >/dev/null
  "$PGBIN/createdb" -h "$DADOS" -p "$PORTA" -U postgres "$DB"

  PSQL=("$PGBIN/psql" -h "$DADOS" -p "$PORTA" -U postgres -d "$DB" -X -q -v ON_ERROR_STOP=1)
fi
aplica() { echo "   - $(basename "$1")"; "${PSQL[@]}" -1 -f "$1" >/dev/null; }

echo ">> Réplica de produção"
[ -n "${CONEXAO:-}" ] || aplica "$AQUI/00_bootstrap.sql"
aplica "$AQUI/01_tabelas.sql"
aplica "$AQUI/02_funcoes_producao.sql"
aplica "$AQUI/02b_funcoes_producao_revisao2.sql"
aplica "$AQUI/03_rls_grants_triggers.sql"
aplica "$MIG/0031_baseline_funcoes_producao.sql"
aplica "$AQUI/04_pos_baseline.sql"

echo ">> md5 das funções da linha de base (comparar com produção)"
"${PSQL[@]}" -At -c "
  SELECT p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') ' || md5(pg_get_functiondef(p.oid))
  FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname IN ('executar_transferencia','responder_aprovacao_transferencia','reverter_transferencia',
                      'solicitar_transferencia','listar_pastures_disponiveis','desarquivar_lote','handle_new_user',
                      'atualizar_cargo_membro','remover_membro_equipe','criar_batida',
                      'registrar_morte','reverter_morte')
  ORDER BY 1" > "$DADOS/md5_baseline.txt"
if diff -u "$AQUI/md5_producao.txt" "$DADOS/md5_baseline.txt"; then
  echo "   OK: as funções da 0031 e as de mortes (referência da 0037) são idênticas às de produção (md5_producao.txt)"
else
  echo "   FALHOU: a 0031 difere de produção"; exit 1
fi
"${PSQL[@]}" -At -c "
  SELECT p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') ' || md5(pg_get_functiondef(p.oid))
  FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname IN ('_migration_export_lots','_migration_export_notificacoes','_migration_export_transferencias_aprovacoes',
                      'criar_bloqueio_pasture','remover_bloqueio_pasture','listar_mortes','get_user_role',
                      'get_user_farm_id','get_farm_name','excluir_lote')
  ORDER BY 1" > "$DADOS/md5_revisao2.txt"
if diff -u "$AQUI/md5_producao_revisao2.txt" "$DADOS/md5_revisao2.txt"; then
  echo "   OK: as funções que a 0039 remove/corrige são idênticas às de produção (md5_producao_revisao2.txt)"
else
  echo "   FALHOU: réplica difere de produção"; exit 1
fi

echo ">> Reaplicar a 0031 é no-op"
aplica "$MIG/0031_baseline_funcoes_producao.sql"

echo ">> Migrations novas"
aplica "$MIG/0032_transferencia_preserva_lote.sql"

echo ">> 0033 aborta se houver pasto com 2 lotes ativos"
SAIDA=$("${PSQL[@]}" 2>&1 <<SQL || true
BEGIN;
INSERT INTO auth.users (id) VALUES ('99999999-0000-0000-0000-000000000001');
INSERT INTO farms (id, name) VALUES ('99999999-0000-0000-0000-000000000002', 'F');
INSERT INTO retiros (id, farm_id, name) VALUES ('99999999-0000-0000-0000-000000000003', '99999999-0000-0000-0000-000000000002', 'R');
INSERT INTO pastures (id, retiro_id, name) VALUES ('99999999-0000-0000-0000-000000000004', '99999999-0000-0000-0000-000000000003', 'Pasto Duplo');
INSERT INTO lots (farm_id, pasture_id, name, animal_count) VALUES
  ('99999999-0000-0000-0000-000000000002', '99999999-0000-0000-0000-000000000004', 'Lote X', 5),
  ('99999999-0000-0000-0000-000000000002', '99999999-0000-0000-0000-000000000004', 'Lote Y', 7);
\i $MIG/0033_um_lote_ativo_por_pasto.sql
ROLLBACK;
SQL
)
if echo "$SAIDA" | grep -q '0033 abortada: 1 pasto' && echo "$SAIDA" | grep -q 'Pasto Duplo'; then
  echo "   OK: abortou listando o pasto"
else
  echo "   FALHOU: a 0033 não abortou como esperado"; echo "$SAIDA"; exit 1
fi

echo ">> 0032a junta lotes duplicados, zera estoque negativo e troca ton por kg"
SAIDA=$("${PSQL[@]}" 2>&1 <<SQL || true
BEGIN;
INSERT INTO auth.users (id) VALUES ('99999999-0000-0000-0000-000000000011');
INSERT INTO farms (id, name) VALUES ('99999999-0000-0000-0000-000000000012', 'F2');
INSERT INTO retiros (id, farm_id, name) VALUES ('99999999-0000-0000-0000-000000000013', '99999999-0000-0000-0000-000000000012', 'R2');
INSERT INTO pastures (id, retiro_id, name) VALUES ('99999999-0000-0000-0000-000000000014', '99999999-0000-0000-0000-000000000013', 'Pasto Duplo 2');
INSERT INTO lots (id, farm_id, pasture_id, name, animal_count, created_at) VALUES
  ('99999999-0000-0000-0000-000000000015', '99999999-0000-0000-0000-000000000012', '99999999-0000-0000-0000-000000000014', 'Antigo', 5, now() - interval '2 days'),
  ('99999999-0000-0000-0000-000000000016', '99999999-0000-0000-0000-000000000012', '99999999-0000-0000-0000-000000000014', 'Novo', 7, now() - interval '1 day');
INSERT INTO supplement_ingredients (id, farm_id, name, unit, current_stock) VALUES
  ('99999999-0000-0000-0000-000000000017', '99999999-0000-0000-0000-000000000012', 'Milho', 'ton', -30);
\i $MIG/0032a_preparacao_dados_producao.sql
\i $MIG/0032a_preparacao_dados_producao.sql
SELECT 'RESULTADO', (SELECT animal_count FROM lots WHERE id = '99999999-0000-0000-0000-000000000015'),
       (SELECT arquivado_em IS NOT NULL AND animal_count = 0 FROM lots WHERE id = '99999999-0000-0000-0000-000000000016'),
       (SELECT current_stock || '/' || unit FROM supplement_ingredients WHERE id = '99999999-0000-0000-0000-000000000017'),
       (SELECT count(*) FROM (SELECT pasture_id FROM lots WHERE arquivado_em IS NULL AND pasture_id IS NOT NULL GROUP BY 1 HAVING count(*) > 1) d);
ROLLBACK;
SQL
)
if echo "$SAIDA" | grep -qE 'RESULTADO *\| *12 *\| *t *\| *0\/kg *\| *0'; then
  echo "   OK: lote antigo ficou com 12, o novo foi arquivado zerado, estoque 0/kg, sem duplicados (idempotente)"
else
  echo "   FALHOU: 0032a"; echo "$SAIDA"; exit 1
fi
aplica "$MIG/0032a_preparacao_dados_producao.sql"

aplica "$MIG/0033_um_lote_ativo_por_pasto.sql"
aplica "$MIG/0034_nascimentos_e_lotes.sql"
aplica "$MIG/0035_seguranca_perfis_convites.sql"
aplica "$MIG/0036_estoque_batidas.sql"
aplica "$MIG/0037_mortes_valida_fazenda.sql"

aplica "$MIG/0038_remover_leitura_anonima.sql"
aplica "$MIG/0039_ajustes_revisao_2.sql"
aplica "$MIG/0040_rpc_pacote_de_campo.sql"
aplica "$MIG/0041_pacote_de_campo_estoque.sql"
aplica "$MIG/0042_rls_fecha_anon.sql"
aplica "$MIG/0043_fecha_delete_de_retiros.sql"
# 0043 é idempotente: reaplicar não muda nada
aplica "$MIG/0043_fecha_delete_de_retiros.sql"
aplica "$MIG/0044_estoque_so_por_rpc.sql"
aplica "$MIG/0044_estoque_so_por_rpc.sql"   # idempotente
aplica "$MIG/0045_farms_settings_admin.sql"
aplica "$MIG/0046_criar_batida_autor.sql"
aplica "$MIG/0047_ajuste_quantidade_versionado.sql"
aplica "$MIG/0047_ajuste_quantidade_versionado.sql"   # idempotente
aplica "$MIG/0048_convite_vinculado_a_email.sql"
aplica "$MIG/0048_convite_vinculado_a_email.sql"   # idempotente
aplica "$MIG/20261123182034_remove_schemas_backup.sql"   # hotfix #48: no-op sem os backup_*
aplica "$MIG/20261127120000_plano_tatico.sql"   # Plano tático (issue #135); NÃO aplicada em produção
aplica "$MIG/20261127120000_plano_tatico.sql"   # idempotente

echo ">> Stubs de pg_cron, pg_net e Vault quando a réplica não os tem"
"${PSQL[@]}" <<'SQL'
CREATE SCHEMA IF NOT EXISTS cron;
CREATE TABLE IF NOT EXISTS cron.job (
  jobid bigserial PRIMARY KEY,
  jobname text NOT NULL UNIQUE,
  schedule text NOT NULL,
  command text NOT NULL,
  active boolean NOT NULL DEFAULT true
);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'cron' AND p.proname = 'schedule') THEN
    EXECUTE $f$CREATE FUNCTION cron.schedule(p_jobname text, p_schedule text, p_command text) RETURNS bigint
      LANGUAGE plpgsql AS $b$
      DECLARE v_id bigint;
      BEGIN
        INSERT INTO cron.job (jobname, schedule, command) VALUES (p_jobname, p_schedule, p_command)
        ON CONFLICT (jobname) DO UPDATE SET schedule = EXCLUDED.schedule, command = EXCLUDED.command
        RETURNING jobid INTO v_id;
        RETURN v_id;
      END $b$ $f$;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'cron' AND p.proname = 'unschedule') THEN
    EXECUTE $f$CREATE FUNCTION cron.unschedule(p_jobname text) RETURNS boolean
      LANGUAGE plpgsql AS $b$
      BEGIN
        DELETE FROM cron.job WHERE jobname = p_jobname;
        IF NOT FOUND THEN RAISE EXCEPTION 'could not find valid entry for job %', p_jobname; END IF;
        RETURN true;
      END $b$ $f$;
  END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS net;
CREATE TABLE IF NOT EXISTS net.http_request_queue (
  id bigserial PRIMARY KEY,
  method text NOT NULL,
  url text NOT NULL,
  headers jsonb,
  body bytea,
  timeout_milliseconds integer
);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'net' AND p.proname = 'http_post') THEN
    EXECUTE $f$CREATE FUNCTION net.http_post(
      url text, body jsonb DEFAULT '{}', params jsonb DEFAULT '{}', headers jsonb DEFAULT '{}', timeout_milliseconds integer DEFAULT 5000
    ) RETURNS bigint LANGUAGE sql AS $b$
      INSERT INTO net.http_request_queue (method, url, headers, body, timeout_milliseconds)
      VALUES ('POST', url, headers, convert_to(body::text, 'UTF8'), timeout_milliseconds)
      RETURNING id $b$ $f$;
  END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS vault;
CREATE TABLE IF NOT EXISTS vault.secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE,
  description text,
  secret text NOT NULL
);
DO $$
BEGIN
  IF to_regclass('vault.decrypted_secrets') IS NULL THEN
    EXECUTE $v$CREATE VIEW vault.decrypted_secrets AS
      SELECT id, name, description, secret AS decrypted_secret FROM vault.secrets $v$;
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'vault' AND p.proname = 'create_secret') THEN
    EXECUTE $f$CREATE FUNCTION vault.create_secret(p_secret text, p_name text, p_description text DEFAULT NULL)
      RETURNS uuid LANGUAGE sql AS $b$
      INSERT INTO vault.secrets (name, description, secret) VALUES (p_name, p_description, p_secret)
      RETURNING id $b$ $f$;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'vault' AND p.proname = 'update_secret') THEN
    EXECUTE $f$CREATE FUNCTION vault.update_secret(p_id uuid, p_secret text, p_name text DEFAULT NULL, p_description text DEFAULT NULL)
      RETURNS void LANGUAGE sql AS $b$
      UPDATE vault.secrets SET secret = p_secret, name = coalesce(p_name, name), description = coalesce(p_description, description)
      WHERE id = p_id $b$ $f$;
  END IF;
END $$;
SQL

for m in $(cd "$MIG" && ls -1 *_central_*.sql *_migracao_*.sql | sort); do aplica "$MIG/$m"; done

echo ">> Testes (estado final: 0031 → 0048 + remove_schemas_backup + plano_tatico)"
for t in "${TESTES_ESTADO_FINAL[@]}"; do
  echo "   - $t"
  (cd "$TESTES" && "${PSQL[@]}" -f "$t.sql") > "$DADOS/$t.out" 2>&1 || { cat "$DADOS/$t.out"; exit 1; }
  grep -E 'OK: |FALHOU' "$DADOS/$t.out" | sed 's/^/     /'
done

if [ -n "${CONEXAO:-}" ]; then
  echo ">> Dados comitados no próprio banco do Supabase (os testes acima fizeram ROLLBACK)"
  PSQLD=("${PSQL[@]}")
else
  echo ">> Banco clonado com dados comitados (sal_dados)"
  "${PSQL[@]}" -c "CREATE DATABASE sal_dados TEMPLATE $DB" >/dev/null
  PSQLD=("$PGBIN/psql" -h "$DADOS" -p "$PORTA" -U postgres -d sal_dados -X -q -v ON_ERROR_STOP=1)
fi
(cd "$AQUI" && "${PSQLD[@]}" -f dados_comitados.sql) > "$DADOS/dados_comitados.out" 2>&1 || { cat "$DADOS/dados_comitados.out"; exit 1; }

for t in "${TESTES_COM_DADOS[@]}"; do
  echo "   - $t"
  (cd "$TESTES" && "${PSQLD[@]}" -f "$t.sql") > "$DADOS/$t.out" 2>&1 || { cat "$DADOS/$t.out"; exit 1; }
  FALHAS=$(grep -cE '\| f$' "$DADOS/$t.out" || true)
  OKS=$(grep -cE '\| t$' "$DADOS/$t.out" || true)
  if [ "$FALHAS" != "0" ] || [ "$OKS" = "0" ]; then cat "$DADOS/$t.out"; echo "     FALHOU"; exit 1; fi
  echo "     OK: $OKS cenário(s) passaram"
done

echo ">> Concorrência (duas sessões no banco com dados comitados)"
"$AQUI/concorrencia.sh" "${PSQLD[@]}"

echo ">> Tudo certo"
