-- Teste de banco: DELETE direto em retiros fechado (0043, issue #40). Réplica local, ROLLBACK no fim.
-- Exclusão de retiro só por excluir_retiro() (admin; recusa retiro com animais). Criar e renomear
-- retiro pela API continuam permitidos aos papéis da operação (PastureRetirosPage/Importação).

BEGIN;
\ir replica_local/fixtures.sql

\set rv 'e9000000-0000-0000-0000-000000000001'
\set ra 'e9000000-0000-0000-0000-000000000002'
\set rc 'e9000000-0000-0000-0000-000000000003'
\set za 'd9000000-0000-0000-0000-000000000002'
\set zc 'd9000000-0000-0000-0000-000000000003'

INSERT INTO retiros (id, farm_id, name) VALUES
  (:'rv', :'farm_a', 'Retiro vazio'), (:'ra', :'farm_a', 'Retiro admin'), (:'rc', :'farm_a', 'Retiro com gado');
INSERT INTO pastures (id, retiro_id, name) VALUES (:'za', :'ra', 'ZA'), (:'zc', :'rc', 'ZC');
INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (:'farm_a', 'Gado ZC', :'zc', 5);

SELECT pg_temp.confere('authenticated sem privilégio DELETE em retiros', 'false',
  has_table_privilege('authenticated', 'public.retiros', 'DELETE')::text);
SELECT pg_temp.confere('anon sem privilégio DELETE em retiros', 'false',
  has_table_privilege('anon', 'public.retiros', 'DELETE')::text);

-- vaqueiro: DELETE direto negado (42501), nada some
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('del_vaqueiro', to_jsonb(pg_temp.tenta(format('DELETE FROM retiros WHERE id = %L', :'rv'))));
-- continua podendo criar e renomear (usado pelas telas)
SELECT pg_temp.guarda('ins_vaqueiro', to_jsonb(pg_temp.tenta(format('INSERT INTO retiros (farm_id, name) VALUES (%L, %L)', :'farm_a', 'Novo'))));
SELECT pg_temp.guarda('upd_vaqueiro', to_jsonb(pg_temp.tenta(format('UPDATE retiros SET name = %L WHERE id = %L', 'Renomeado', :'rv'))));
RESET ROLE;

-- admin: DELETE direto também negado; só pela RPC
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('del_admin', to_jsonb(pg_temp.tenta(format('DELETE FROM retiros WHERE id = %L', :'ra'))));
SELECT pg_temp.guarda('rpc_com_gado', excluir_retiro(:'rc'));
SELECT pg_temp.guarda('rpc_admin', excluir_retiro(:'ra'));
RESET ROLE;

SELECT pg_temp.confere('vaqueiro: DELETE direto negado',        '"42501"', pg_temp.r('del_vaqueiro')::text);
SELECT pg_temp.confere('vaqueiro: retiro continua existindo',   '1', (SELECT count(*)::text FROM retiros WHERE id = :'rv' ));
SELECT pg_temp.confere('vaqueiro: ainda cria retiro',           '"ok"', pg_temp.r('ins_vaqueiro')::text);
SELECT pg_temp.confere('vaqueiro: ainda renomeia retiro',       '"ok"', pg_temp.r('upd_vaqueiro')::text);
SELECT pg_temp.confere('admin: DELETE direto negado',           '"42501"', pg_temp.r('del_admin')::text);
SELECT pg_temp.confere('admin: excluir_retiro funciona',        'RETIRO_EXCLUIDO|0',
  (pg_temp.r('rpc_admin')->>'code') || '|' || (SELECT count(*)::text FROM retiros WHERE id = :'ra'));
SELECT pg_temp.confere('retiro com animais continua recusado',  'RETIRO_COM_ANIMAIS|1',
  (pg_temp.r('rpc_com_gado')->>'code') || '|' || (SELECT count(*)::text FROM retiros WHERE id = :'rc'));

\ir replica_local/fim.sql
