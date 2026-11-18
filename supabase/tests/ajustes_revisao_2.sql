-- Teste de banco: ajustes da revisão 2 (0039). Réplica local, ROLLBACK no fim.
-- Estoque (entrada/ajuste/histórico), alocação por retiro, desfazer lote movido,
-- trigger de animal_count, funções antigas corrigidas/removidas, anon sem
-- escrita, search_path e excluir_retiro. (Concorrência: concorrencia.sh.)

BEGIN;
\ir replica_local/fixtures.sql

\set lo '60600000-0000-0000-0000-000000000001'
\set l6 '60600000-0000-0000-0000-000000000006'
\set r3 'e3000000-0000-0000-0000-000000000003'
\set z1 'd3000000-0000-0000-0000-000000000001'
\set r5 'e5000000-0000-0000-0000-000000000005'
\set r6 'e6000000-0000-0000-0000-000000000006'
\set r7 'e7000000-0000-0000-0000-000000000007'
\set r8 'e8000000-0000-0000-0000-000000000008'
\set z5a 'd5000000-0000-0000-0000-00000000000a'
\set z5b 'd5000000-0000-0000-0000-00000000000b'
\set z6 'd6000000-0000-0000-0000-000000000006'
\set z8 'd8000000-0000-0000-0000-000000000008'
\set l5 '60600000-0000-0000-0000-000000000005'
\set tm '76000000-0000-0000-0000-000000000001'
\set tv '76000000-0000-0000-0000-000000000002'

INSERT INTO retiros (id, farm_id, name) VALUES
  (:'r3', :'farm_a', 'Retiro 3 (sem capataz)'),
  (:'r5', :'farm_a', 'Retiro 5'), (:'r6', :'farm_a', 'Retiro 6'),
  (:'r7', :'farm_a', 'Retiro 7'), (:'r8', :'farm_a', 'Retiro 8');
INSERT INTO pastures (id, retiro_id, name) VALUES
  (:'z1', :'r3', 'Z1'), (:'z5a', :'r5', 'Z5A'), (:'z5b', :'r5', 'Z5B'), (:'z6', :'r6', 'Z6'), (:'z8', :'r8', 'Z8');
INSERT INTO lots (id, farm_id, name, pasture_id, animal_count) VALUES
  (:'lo', :'farm_a', 'Origem P3', :'p3', 30),
  (:'l6', :'farm_a', 'Lote P6', :'p6', 8),
  (:'l5', :'farm_a', 'Vazio Z5A', :'z5a', 0);
INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (:'farm_a', 'Gado Z6', :'z6', 4);
INSERT INTO reservoirs (pasture_id, name) VALUES (:'z5a', 'Cocho Z5A');
INSERT INTO confinement_data (farm_id, retiro_id, year, month) VALUES (:'farm_a', :'r7', 2026, 10);
INSERT INTO transferencias (id, pasture_origem_id, farm_id, tipo, quantidade_total, destinos, usuario_id, usuario_nome, status)
VALUES (gen_random_uuid(), :'z8', :'farm_a', 'parcial', 1, '[]', :'a1', 'x', 'concluida');

CREATE FUNCTION pg_temp.d(p uuid, q int, nome text DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object('pasture_destino_id', p, 'quantidade', q, 'nome_lote', nome))
$$;
CREATE FUNCTION pg_temp.tr(p_id uuid, p_origem uuid, p_tipo text, p_qtd int, p_dest jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT executar_transferencia(p_id, p_origem, p_tipo, p_qtd, p_dest, NULL::uuid, 'Teste',
    'fa000000-0000-0000-0000-000000000001'::uuid, NULL::text, NULL::text, NULL::uuid, NULL::text, NULL::uuid)
$$;
CREATE FUNCTION pg_temp.destinos(p_id uuid) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(p.name || '=' || (d->>'quantidade'), ';' ORDER BY p.name)
  FROM transferencias t, jsonb_array_elements(t.destinos) d JOIN pastures p ON p.id = (d->>'pasture_destino_id')::uuid
  WHERE t.id = p_id
$$;

-- ═══ 5. Alocação por retiro, com dois aprovadores ═══════════════════════════
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('m', pg_temp.tr(:'tm', :'p3', 'parcial', 5, jsonb_build_array(pg_temp.d(:'q1', 2), pg_temp.d(:'z1', 3))));
RESET ROLE;
SELECT set_config('t.aprov_r2', (SELECT id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'tm' AND retiro_destino_id = :'r2'), true);
SELECT set_config('t.aprov_r3', (SELECT id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'tm' AND retiro_destino_id = :'r3'), true);
SELECT set_config('t.aprov_r3_quem', (SELECT capataz_id::text FROM transferencias_aprovacoes WHERE id = current_setting('t.aprov_r3')::uuid), true);

SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('m_fora', responder_aprovacao_transferencia(current_setting('t.aprov_r2')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'z1', 2))));
SELECT pg_temp.guarda('m_soma', responder_aprovacao_transferencia(current_setting('t.aprov_r2')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'q2', 3))));
SELECT pg_temp.guarda('m_r2', responder_aprovacao_transferencia(current_setting('t.aprov_r2')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'q2', 2, 'Vindo do P3'))));
RESET ROLE;
SELECT set_config('t.m_destinos_apos_r2', pg_temp.destinos(:'tm'), true);
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('m_r3', responder_aprovacao_transferencia(current_setting('t.aprov_r3')::uuid, 'aprovada', NULL, NULL, NULL));
RESET ROLE;

SELECT pg_temp.confere('2 retiros: um pedido por retiro (R3 sem capataz → admin)', 'TRANSFERENCIA_AGUARDANDO_APROVACAO|' || :'a1',
  (pg_temp.r('m')->>'code') || '|' || current_setting('t.aprov_r3_quem'));
SELECT pg_temp.confere('alocação em pasto de outro retiro é recusada', 'DADOS_INVALIDOS', pg_temp.r('m_fora')->>'code');
SELECT pg_temp.confere('alocação precisa somar o que cabe ao retiro', 'ALOCACAO_INVALIDA', pg_temp.r('m_soma')->>'code');
SELECT pg_temp.confere('alocação do R2 mantém o destino do R3',   'APROVACAO_REGISTRADA|Q2=2;Z1=3',
  (pg_temp.r('m_r2')->>'code') || '|' || current_setting('t.m_destinos_apos_r2'));
SELECT pg_temp.confere('última aprovação executa os dois retiros', 'TRANSFERENCIA_CONCLUIDA|vazio|Vindo do P3=2|Origem P3=3|Origem P3=25',
  (pg_temp.r('m_r3')->>'code') || '|' || pg_temp.pasto(:'q1') || '|' || pg_temp.pasto(:'q2') || '|' || pg_temp.pasto(:'z1') || '|' || pg_temp.pasto(:'p3'));

-- ═══ 6. Desfazer lote movido que mudou depois ════════════════════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('v', pg_temp.tr(:'tv', :'p6', 'total', 8, jsonb_build_array(pg_temp.d(:'p7', 8))));
SELECT pg_temp.guarda('v_nasc', registrar_nascimento('rev2-nasc', :'farm_a', :'p7', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 1))));
SELECT pg_temp.guarda('v_rev_alterado', reverter_transferencia(:'tv'));
RESET ROLE;
SELECT set_config('t.l6_apos_recusa', pg_temp.lote(:'l6'), true);
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT reverter_nascimento((pg_temp.r('v_nasc')->>'birth_id')::uuid);
SELECT pg_temp.guarda('v_rev', reverter_transferencia(:'tv'));
RESET ROLE;
SELECT pg_temp.confere('movido + nascimento: desfazer é recusado', 'movido|LOTE_MOVIDO_ALTERADO|ativo|P7|Lote P6|9',
  pg_temp.r('v')->'destinos'->0->>'acao' || '|' || (pg_temp.r('v_rev_alterado')->>'code') || '|' || current_setting('t.l6_apos_recusa'));
SELECT pg_temp.confere('sem a diferença, desfaz e o lote volta',  'TRANSFERENCIA_DESFEITA|ativo|P6|Lote P6|8',
  (pg_temp.r('v_rev')->>'code') || '|' || pg_temp.lote(:'l6'));

-- ═══ 8. animal_count só muda por RPC ════════════════════════════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('cliente não muda animal_count direto',    '42501',
  pg_temp.tenta(format('UPDATE lots SET animal_count = animal_count + 1 WHERE id = %L', :'lo')));
SELECT pg_temp.confere('app antigo: salva com a mesma quantidade', 'ok',
  pg_temp.tenta(format('UPDATE lots SET name = %L, animal_count = 25 WHERE id = %L', 'Origem P3 renomeado', :'lo')));
SELECT pg_temp.confere('update sem animal_count continua livre',  'ok',
  pg_temp.tenta(format('UPDATE lots SET supplement_id = %L WHERE id = %L', :'sup_a', :'lo')));
SELECT pg_temp.confere('INSERT de lote com animais continua livre', 'ok',
  pg_temp.tenta(format('INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (%L, %L, %L, 7)', :'farm_a', 'Novo P8', :'p8')));
SELECT pg_temp.guarda('aj_rpc', ajustar_quantidade_lote(:'lo', 26, 'contagem'));
RESET ROLE;
SELECT pg_temp.confere('SQL direto (postgres, sem API) passa',     'ok',
  pg_temp.tenta(format('UPDATE lots SET animal_count = 1 WHERE id = %L', :'lo')));
SELECT set_config('app.ajuste_lotes', 'on', true);
SELECT pg_temp.confere('com SET app.ajuste_lotes = on, passa',    'ok',
  pg_temp.tenta(format('UPDATE lots SET animal_count = 27 WHERE id = %L', :'lo')));
SELECT set_config('app.ajuste_lotes', '', true);
SELECT pg_temp.confere('RPC muda; nomes e valores conferem',      'QUANTIDADE_AJUSTADA|ativo|P3|Origem P3 renomeado|27|Novo P8=7',
  (pg_temp.r('aj_rpc')->>'code') || '|' || pg_temp.lote(:'lo') || '|' || pg_temp.pasto(:'p8'));
SELECT pg_temp.confere('RPCs que mexem em animal_count são SECURITY DEFINER', '14',
  (SELECT count(*)::text FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace AND prosecdef
     AND proname IN ('_aplicar_transferencia','executar_transferencia','responder_aprovacao_transferencia','reverter_transferencia',
                     'registrar_nascimento','reverter_nascimento','ajustar_quantidade_lote','excluir_pastures','desarquivar_lote',
                     'excluir_lote','registrar_morte','reverter_morte','excluir_retiro')));

-- ═══ 4. Estoque ═════════════════════════════════════════════════════════════
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('e_vaqueiro', registrar_entrada_estoque(:'i2', 100, NULL));
SELECT pg_temp.guarda('b_vaqueiro', criar_batida(jsonb_build_object('farm_id', :'farm_a'::text, 'supplement_id', :'sup_a'::text,
  'ingredients', jsonb_build_array(jsonb_build_object('ingredient_id', :'i1'::text, 'quantity_used', 100)))));
SELECT pg_temp.confere('cliente não grava movimento de estoque',  '42501',
  pg_temp.tenta(format('INSERT INTO estoque_movimentos (farm_id, ingredient_id, tipo, quantidade, saldo_apos) VALUES (%L, %L, %L, 1, 1)', :'farm_a', :'i1', 'entrada')));
RESET ROLE;
SELECT pg_temp.como(:'k1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('e_controlador', registrar_entrada_estoque(:'i2', 100, ' NF 123 '));
SELECT pg_temp.guarda('e_zero', registrar_entrada_estoque(:'i2', 0, NULL));
SELECT pg_temp.guarda('e_inexistente', registrar_entrada_estoque(gen_random_uuid(), 1, NULL));
RESET ROLE;
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('e_outra_fazenda', registrar_entrada_estoque(:'i1', 1, NULL));
SELECT pg_temp.guarda('mov_b1', to_jsonb((SELECT count(*) FROM estoque_movimentos)));
RESET ROLE;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('aj_sem_motivo', ajustar_estoque(:'i1', 10, '  '));
SELECT pg_temp.guarda('aj_negativo', ajustar_estoque(:'i1', -1, 'x'));
SELECT pg_temp.guarda('aj_ok', ajustar_estoque(:'i1', 850, 'inventário'));
SELECT pg_temp.guarda('eb', excluir_batida((pg_temp.r('b_vaqueiro')->>'batch_id')::uuid));
RESET ROLE;
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('mov_c1', to_jsonb((SELECT count(*) FROM estoque_movimentos)));
RESET ROLE;

SELECT pg_temp.confere('vaqueiro não lança entrada',              'PERMISSAO_NEGADA', pg_temp.r('e_vaqueiro')->>'code');
SELECT pg_temp.confere('controlador lança entrada (soma)',        'ESTOQUE_ATUALIZADO|600', (pg_temp.r('e_controlador')->>'code') || '|' || (pg_temp.r('e_controlador')->>'current_stock'));
SELECT pg_temp.confere('entrada com quantidade zero',             'DADOS_INVALIDOS', pg_temp.r('e_zero')->>'code');
SELECT pg_temp.confere('entrada em ingrediente inexistente',      'NAO_ENCONTRADO', pg_temp.r('e_inexistente')->>'code');
SELECT pg_temp.confere('entrada em ingrediente de outra fazenda', 'PERMISSAO_NEGADA', pg_temp.r('e_outra_fazenda')->>'code');
SELECT pg_temp.confere('ajuste sem motivo',                       'DADOS_INVALIDOS', pg_temp.r('aj_sem_motivo')->>'code');
SELECT pg_temp.confere('ajuste negativo',                         'DADOS_INVALIDOS', pg_temp.r('aj_negativo')->>'code');
SELECT pg_temp.confere('ajuste define o saldo',                   'ESTOQUE_ATUALIZADO|850', (pg_temp.r('aj_ok')->>'code') || '|' || (pg_temp.r('aj_ok')->>'current_stock'));
SELECT pg_temp.confere('histórico: batida, ajuste e estorno do Milho', 'batida:-100=900;ajuste:-50=850;estorno:100=950',
  (SELECT string_agg(tipo || ':' || quantidade::numeric(12,0) || '=' || saldo_apos::numeric(12,0), ';' ORDER BY created_at, CASE tipo WHEN 'batida' THEN 1 WHEN 'ajuste' THEN 2 ELSE 3 END)
   FROM estoque_movimentos WHERE ingredient_id = :'i1'));
SELECT pg_temp.confere('histórico: entrada da Ureia com observação', 'entrada:100=600|NF 123|' || :'k1',
  (SELECT tipo || ':' || quantidade::numeric(12,0) || '=' || saldo_apos::numeric(12,0) || '|' || observacao || '|' || created_by
   FROM estoque_movimentos WHERE ingredient_id = :'i2'));
SELECT pg_temp.confere('movimentos: fazenda vê, outra fazenda não', '4|0', (pg_temp.r('mov_c1') #>> '{}') || '|' || (pg_temp.r('mov_b1') #>> '{}'));

-- ═══ A. Funções de exportação removidas ═════════════════════════════════════
SELECT pg_temp.confere('_migration_export_* removidas',           'true',
  (to_regprocedure('public._migration_export_lots()') IS NULL
   AND to_regprocedure('public._migration_export_notificacoes()') IS NULL
   AND to_regprocedure('public._migration_export_transferencias_aprovacoes()') IS NULL)::text);
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SET LOCAL ROLE anon;
SELECT pg_temp.confere('anon não chama _migration_export_lots',   '42883', pg_temp.tenta('SELECT public._migration_export_lots()'));
RESET ROLE;
SELECT pg_temp.confere('solicitar_transferencia continua removida', 'true', (NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'solicitar_transferencia'))::text);

-- ═══ B. Funções antigas só respondem sobre o próprio usuário ════════════════
INSERT INTO mortes (farm_id, lot_id, quantity, death_date, cause, registered_by, registered_by_name)
VALUES (:'farm_a', :'lo', 1, current_date, 'x', :'a1', 'x');
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('g_c1', jsonb_build_object('outro', get_user_role(:'f1'), 'eu', get_user_role(:'c1'),
  'fazenda_outro', get_user_farm_id(:'a1'), 'fazenda_eu', get_user_farm_id(:'c1'),
  'nome_minha', (SELECT name FROM get_farm_name(:'farm_a')), 'nome_outra', (SELECT count(*) FROM get_farm_name(:'farm_b')),
  'mortes', (SELECT count(*) FROM listar_mortes(:'farm_a'))));
SELECT pg_temp.guarda('bl_c1', criar_bloqueio_pasture(:'p1', :'f1', 'Quem Diz Ser'));
RESET ROLE;
SELECT set_config('t.bloqueio_dono', (SELECT usuario_id::text FROM pasture_bloqueios WHERE pasture_id = :'p1'), true);
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('g_b1', jsonb_build_object('mortes_alheias', (SELECT count(*) FROM listar_mortes(:'farm_a')),
  'nome_alheio', (SELECT count(*) FROM get_farm_name(:'farm_a'))));
SELECT pg_temp.guarda('bl_b1', criar_bloqueio_pasture(:'p1', :'b1', 'B'));
RESET ROLE;
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('bl_f1', criar_bloqueio_pasture(:'p1', :'c1', 'F1'));
SELECT pg_temp.guarda('rbl_f1', remover_bloqueio_pasture(:'p1', :'c1'));
RESET ROLE;
SELECT set_config('t.bloqueio_apos_f1', (SELECT count(*)::text FROM pasture_bloqueios WHERE pasture_id = :'p1'), true);
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rbl_c1', remover_bloqueio_pasture(:'p1', :'f1'));
RESET ROLE;
-- service_role continua enxergando; sem JWT deixou de ser privilegiado (0042, issue #45)
SELECT set_config('request.jwt.claims', '', true);
SELECT set_config('t.sem_jwt', get_user_role(:'f1'), true);
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SELECT set_config('t.service_role', get_user_role(:'f1'), true);

SELECT pg_temp.confere('get_user_role/farm_id de outro usuário: NULL', 'null|cowboy|null|true',
  coalesce(pg_temp.r('g_c1')->>'outro', 'null') || '|' || (pg_temp.r('g_c1')->>'eu') || '|'
  || coalesce(pg_temp.r('g_c1')->>'fazenda_outro', 'null') || '|' || ((pg_temp.r('g_c1')->>'fazenda_eu') = :'farm_a')::text);
SELECT pg_temp.confere('get_farm_name só da própria fazenda',     'Fazenda A|0|0',
  (pg_temp.r('g_c1')->>'nome_minha') || '|' || (pg_temp.r('g_c1')->>'nome_outra') || '|' || (pg_temp.r('g_b1')->>'nome_alheio'));
SELECT pg_temp.confere('listar_mortes só da própria fazenda',     '1|0', (pg_temp.r('g_c1')->>'mortes') || '|' || (pg_temp.r('g_b1')->>'mortes_alheias'));
SELECT pg_temp.confere('sem JWT não vê (0042); service_role continua vendo', 'nulo|foreman', coalesce(nullif(current_setting('t.sem_jwt'), ''), 'nulo') || '|' || current_setting('t.service_role'));
SELECT pg_temp.confere('bloqueio grava o usuário logado (ignora p_usuario_id)', 'BLOQUEIO_CRIADO|' || :'c1',
  (pg_temp.r('bl_c1')->>'code') || '|' || current_setting('t.bloqueio_dono'));
SELECT pg_temp.confere('bloqueio de pasto de outra fazenda',      'PERMISSAO_NEGADA', pg_temp.r('bl_b1')->>'code');
SELECT pg_temp.confere('outro usuário: pasto bloqueado',          'PASTURE_BLOQUEADO', pg_temp.r('bl_f1')->>'code');
SELECT pg_temp.confere('outro usuário não remove o bloqueio alheio', 'BLOQUEIO_REMOVIDO|1|0',
  (pg_temp.r('rbl_f1')->>'code') || '|' || current_setting('t.bloqueio_apos_f1') || '|'
  || (SELECT count(*)::text FROM pasture_bloqueios WHERE pasture_id = :'p1'));
SELECT pg_temp.confere('anon não executa get_user_role (0042: policies agora são TO authenticated)', 'false',
  has_function_privilege('anon', 'public.get_user_role(uuid)', 'EXECUTE')::text);
SELECT pg_temp.confere('anon não executa bloqueio',               'false|false',
  has_function_privilege('anon', 'public.criar_bloqueio_pasture(uuid,uuid,character varying)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.remover_bloqueio_pasture(uuid,uuid)', 'EXECUTE')::text);

-- ═══ C. anon não escreve em nenhuma tabela ══════════════════════════════════
SELECT pg_temp.confere('anon sem INSERT/UPDATE/DELETE/TRUNCATE em todas as tabelas', '0',
  (SELECT count(*)::text FROM pg_class c
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p')
     AND (has_table_privilege('anon', c.oid, 'INSERT')
       OR has_table_privilege('anon', c.oid, 'UPDATE')
       OR has_table_privilege('anon', c.oid, 'DELETE')
       OR has_table_privilege('anon', c.oid, 'TRUNCATE'))));
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SET LOCAL ROLE anon;
SELECT pg_temp.confere('anon: INSERT em retiros é negado',        '42501',
  pg_temp.tenta(format('INSERT INTO retiros (farm_id, name) VALUES (%L, %L)', :'farm_a', 'x')));
SELECT pg_temp.confere('anon: UPDATE em profiles é negado',       '42501', pg_temp.tenta('UPDATE profiles SET full_name = ''x'''));
SELECT pg_temp.confere('anon: DELETE em lots é negado',           '42501', pg_temp.tenta('DELETE FROM lots'));
SELECT pg_temp.confere('anon: SELECT continua sem erro (lista vazia)', 'ok', pg_temp.tenta('SELECT count(*) FROM lots'));
RESET ROLE;

-- ═══ D. search_path fixo ════════════════════════════════════════════════════
SELECT pg_temp.confere('toda função do public tem search_path',   '',
  (SELECT coalesce(string_agg(p.oid::regprocedure::text, ', '), '') FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f'
     AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
     AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}')) c WHERE c LIKE 'search_path=%')));

-- ═══ E. excluir_retiro ══════════════════════════════════════════════════════
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('er_vaqueiro', excluir_retiro(:'r5'));
RESET ROLE;
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('er_outra', excluir_retiro(:'r5'));
RESET ROLE;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('er_animais', excluir_retiro(:'r6'));
SELECT pg_temp.guarda('er_confinamento', excluir_retiro(:'r7'));
SELECT pg_temp.guarda('er_transferencia', excluir_retiro(:'r8'));
SELECT pg_temp.guarda('er_inexistente', excluir_retiro(gen_random_uuid()));
SELECT pg_temp.guarda('er_ok', excluir_retiro(:'r5'));
RESET ROLE;
SELECT pg_temp.confere('excluir retiro: vaqueiro',                'PERMISSAO_NEGADA', pg_temp.r('er_vaqueiro')->>'code');
SELECT pg_temp.confere('excluir retiro: outra fazenda',           'PERMISSAO_NEGADA', pg_temp.r('er_outra')->>'code');
SELECT pg_temp.confere('excluir retiro com animais',              'RETIRO_COM_ANIMAIS|["Z6"]|1',
  (pg_temp.r('er_animais')->>'code') || '|' || (pg_temp.r('er_animais')->'pastos_com_animais')::text || '|' || (SELECT count(*)::text FROM retiros WHERE id = :'r6'));
SELECT pg_temp.confere('excluir retiro com confinamento',         'RETIRO_COM_HISTORICO|["dados de confinamento"]',
  (pg_temp.r('er_confinamento')->>'code') || '|' || (pg_temp.r('er_confinamento')->'historico')::text);
SELECT pg_temp.confere('excluir retiro com transferência no pasto', 'RETIRO_COM_HISTORICO', pg_temp.r('er_transferencia')->>'code');
SELECT pg_temp.confere('excluir retiro inexistente',              'NAO_ENCONTRADO', pg_temp.r('er_inexistente')->>'code');
SELECT pg_temp.confere('excluir retiro vazio',                    'RETIRO_EXCLUIDO|2|1|0|0',
  (pg_temp.r('er_ok')->>'code') || '|' || (pg_temp.r('er_ok')->>'pastos_excluidos') || '|' || (pg_temp.r('er_ok')->>'lotes_arquivados') || '|'
  || (SELECT count(*)::text FROM retiros WHERE id = :'r5') || '|' || (SELECT count(*)::text FROM pastures WHERE retiro_id = :'r5'));
SELECT pg_temp.confere('lote zerado do retiro fica arquivado sem pasto', 'arquivado|sem pasto|Vazio Z5A|0', pg_temp.lote(:'l5'));
SELECT pg_temp.confere('anon não executa excluir_retiro',         'false', has_function_privilege('anon', 'public.excluir_retiro(uuid)', 'EXECUTE')::text);

\ir replica_local/fim.sql
