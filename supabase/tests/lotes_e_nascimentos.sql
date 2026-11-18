-- Teste de banco: regras de lote (0033) e RPCs de nascimento, ajuste, exclusão
-- de pastos e desarquivar (0034). Roda na réplica local, termina em ROLLBACK.

BEGIN;
\ir replica_local/fixtures.sql

\set la '20200000-0000-0000-0000-000000000001'
\set lb '20200000-0000-0000-0000-000000000002'
\set lz '20200000-0000-0000-0000-000000000003'
\set lx '20200000-0000-0000-0000-000000000004'
\set lq '20200000-0000-0000-0000-000000000005'
\set res '30300000-0000-0000-0000-000000000001'

INSERT INTO lots (id, farm_id, name, pasture_id, animal_count, breed_ids) VALUES
  (:'la', :'farm_a', 'Vacas P1', :'p1', 10, ARRAY[:'br1']::uuid[]),
  (:'lb', :'farm_a', 'Lote P3',  :'p3', 7, NULL),
  (:'lz', :'farm_a', 'Zerado P4', :'p4', 0, NULL),
  (:'lq', :'farm_a', 'Lote Q1',  :'q1', 5, NULL);
-- lote arquivado no P5, com animais guardados, e outro ativo no mesmo pasto
INSERT INTO lots (id, farm_id, name, pasture_id, animal_count, arquivado_em, animais_ao_arquivar) VALUES
  (:'lx', :'farm_a', 'Antigo P5', :'p5', 0, now(), 4);
INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (:'farm_a', 'Atual P5', :'p5', 2);
INSERT INTO distributions (lot_id, amount_delivered_kg) VALUES (:'lz', 10);
INSERT INTO reservoirs (id, pasture_id, name) VALUES (:'res', :'p4', 'Cocho P4');

-- ═══ Restrições ══════════════════════════════════════════════════════════════
-- (liga app.ajuste_lotes para testar a CHECK, e não o trigger da 0039)
SELECT set_config('app.ajuste_lotes', 'on', true);
SELECT pg_temp.confere('CHECK animal_count >= 0',                 '23514', pg_temp.tenta(format('UPDATE lots SET animal_count = -1 WHERE id = %L', :'la')));
SELECT set_config('app.ajuste_lotes', '', true);
SELECT pg_temp.confere('índice: 2º lote ativo no mesmo pasto',    '23505',
  pg_temp.tenta(format('INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (%L, %L, %L, 3)', :'farm_a', 'Outro', :'p1')));
SELECT pg_temp.confere('índice: lote ativo sem pasto pode repetir', 'ok',
  pg_temp.tenta(format('INSERT INTO lots (farm_id, name, animal_count) VALUES (%L, %L, 1), (%L, %L, 1)', :'farm_a', 'S1', :'farm_a', 'S2')));

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('cliente não muda animal_count direto (trigger 0039)', '42501', pg_temp.tenta(format('UPDATE lots SET animal_count = -5 WHERE id = %L', :'la')));

-- ═══ registrar_nascimento ════════════════════════════════════════════════════
SELECT pg_temp.guarda('n1', registrar_nascimento('nasc-1', :'farm_a', :'p1', current_date,
  jsonb_build_array(
    jsonb_build_object('breed_id', :'br2'::text, 'sex', 'macho', 'quantity', 3),
    jsonb_build_object('breed_id', :'br2'::text, 'sex', 'femea', 'quantity', 2),
    jsonb_build_object('breed_id', :'br2'::text, 'sex', 'macho', 'quantity', 1)), 'parto bom'));
SELECT pg_temp.guarda('n1_reenvio', registrar_nascimento('nasc-1', :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br2'::text, 'sex', 'macho', 'quantity', 3)), NULL));
SELECT pg_temp.guarda('n2', registrar_nascimento('nasc-2', :'farm_a', :'p2', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'femea', 'quantity', 2))));
SELECT pg_temp.guarda('n_sexo', registrar_nascimento('nasc-x1', :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'boi', 'quantity', 2))));
SELECT pg_temp.guarda('n_raca_alheia', registrar_nascimento('nasc-x2', :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'brb'::text, 'sex', 'macho', 'quantity', 2))));
SELECT pg_temp.guarda('n_qtd_zero', registrar_nascimento('nasc-x3', :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 0))));
SELECT pg_temp.guarda('n_sem_chave', registrar_nascimento(NULL, :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 1))));
RESET ROLE;

SELECT pg_temp.como(:'s1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('n_suplementador', registrar_nascimento('nasc-x4', :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 1))));
RESET ROLE;
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('n_outra_fazenda', registrar_nascimento('nasc-x5', :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 1))));
RESET ROLE;
SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('n_capataz_alheio', registrar_nascimento('nasc-x6', :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 1))));
RESET ROLE;
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('n_vaqueiro', registrar_nascimento('nasc-3', :'farm_a', :'q1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 1))));
RESET ROLE;

SELECT pg_temp.confere('nascimento soma no lote ativo',           'NASCIMENTO_REGISTRADO|' || :'la' || '|Vacas P1=16',
  (pg_temp.r('n1')->>'code') || '|' || (pg_temp.r('n1')->>'lot_id') || '|' || pg_temp.pasto(:'p1'));
SELECT pg_temp.confere('nascimento junta raças no lote',          'true',
  (SELECT (breed_ids @> ARRAY[:'br1', :'br2']::uuid[] AND cardinality(breed_ids) = 2)::text FROM lots WHERE id = :'la'));
SELECT pg_temp.confere('births + birth_details (repetidos somados)', '6|femea=2;macho=4|parto bom',
  (SELECT b.quantity || '|' || (SELECT string_agg(d.sex || '=' || d.quantity, ';' ORDER BY d.sex) FROM birth_details d WHERE d.birth_id = b.id) || '|' || b.notes
   FROM births b WHERE b.idempotency_key = 'nasc-1'));
SELECT pg_temp.confere('reenvio com a mesma chave é idempotente', 'IDEMPOTENT|true|Vacas P1=16|1',
  (pg_temp.r('n1_reenvio')->>'code') || '|' || ((pg_temp.r('n1_reenvio')->>'birth_id') = (pg_temp.r('n1')->>'birth_id'))::text
  || '|' || pg_temp.pasto(:'p1') || '|' || (SELECT count(*)::text FROM births WHERE idempotency_key = 'nasc-1'));
SELECT pg_temp.confere('pasto sem lote: cria "Bezerros - <pasto>"', 'Bezerros - P2=2|bezerro|femea',
  pg_temp.pasto(:'p2') || '|' || (SELECT animal_category || '|' || animal_sex FROM lots WHERE pasture_id = :'p2'));
SELECT pg_temp.confere('sexo inválido',                           'DADOS_INVALIDOS', pg_temp.r('n_sexo')->>'code');
SELECT pg_temp.confere('raça de outra fazenda',                   'DADOS_INVALIDOS', pg_temp.r('n_raca_alheia')->>'code');
SELECT pg_temp.confere('quantidade zero',                         'DADOS_INVALIDOS', pg_temp.r('n_qtd_zero')->>'code');
SELECT pg_temp.confere('sem chave de idempotência',               'DADOS_INVALIDOS', pg_temp.r('n_sem_chave')->>'code');
SELECT pg_temp.confere('suplementador não registra nascimento',   'PERMISSAO_NEGADA', pg_temp.r('n_suplementador')->>'code');
SELECT pg_temp.confere('outra fazenda não registra',              'PERMISSAO_NEGADA', pg_temp.r('n_outra_fazenda')->>'code');
SELECT pg_temp.confere('capataz de outro retiro não registra',    'PERMISSAO_NEGADA', pg_temp.r('n_capataz_alheio')->>'code');
SELECT pg_temp.confere('vaqueiro registra',                       'NASCIMENTO_REGISTRADO|Lote Q1=6', (pg_temp.r('n_vaqueiro')->>'code') || '|' || pg_temp.pasto(:'q1'));
SELECT pg_temp.confere('nenhum nascimento dos recusados gravado', '3', (SELECT count(*)::text FROM births));

SELECT pg_temp.como(:'k1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('n_controlador', registrar_nascimento('nasc-k1', :'farm_a', :'p9', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 1))));
RESET ROLE;
SELECT pg_temp.confere('controlador registra nascimento',         'NASCIMENTO_REGISTRADO|Bezerros - P9=1', (pg_temp.r('n_controlador')->>'code') || '|' || pg_temp.pasto(:'p9'));

-- ═══ reverter_nascimento ═════════════════════════════════════════════════════
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rn_capataz', reverter_nascimento((pg_temp.r('n1')->>'birth_id')::uuid));
RESET ROLE;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rn_admin', reverter_nascimento((pg_temp.r('n1')->>'birth_id')::uuid));
SELECT ajustar_quantidade_lote((pg_temp.r('n2')->>'lot_id')::uuid, 1, 'morreu um sem registro');
SELECT pg_temp.guarda('rn_insuficiente', reverter_nascimento((pg_temp.r('n2')->>'birth_id')::uuid));
RESET ROLE;
SELECT pg_temp.confere('capataz não reverte nascimento',          'PERMISSAO_NEGADA', pg_temp.r('rn_capataz')->>'code');
SELECT pg_temp.confere('admin reverte: subtrai e apaga',          'NASCIMENTO_REVERTIDO|Vacas P1=10|0|0',
  (pg_temp.r('rn_admin')->>'code') || '|' || pg_temp.pasto(:'p1') || '|'
  || (SELECT count(*)::text FROM births WHERE idempotency_key = 'nasc-1') || '|'
  || (SELECT count(*)::text FROM birth_details WHERE birth_id = (pg_temp.r('n1')->>'birth_id')::uuid));
SELECT pg_temp.confere('reverter sem animais suficientes',        'QUANTIDADE_INSUFICIENTE|1', (pg_temp.r('rn_insuficiente')->>'code') || '|' || (SELECT count(*)::text FROM births WHERE idempotency_key = 'nasc-2'));

-- ═══ ajustar_quantidade_lote ═════════════════════════════════════════════════
SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('aj_capataz_alheio', ajustar_quantidade_lote(:'lb', 9, NULL));
SELECT pg_temp.guarda('aj_capataz_proprio', ajustar_quantidade_lote(:'lq', 8, 'contagem'));
RESET ROLE;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('aj_admin', ajustar_quantidade_lote(:'lb', 9, 'contagem de campo'));
SELECT pg_temp.guarda('aj_negativo', ajustar_quantidade_lote(:'lb', -1, NULL));
SELECT pg_temp.guarda('aj_arquivado', ajustar_quantidade_lote(:'lx', 3, NULL));
RESET ROLE;
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('aj_vaqueiro', ajustar_quantidade_lote(:'lb', 1, NULL));
RESET ROLE;
SELECT pg_temp.confere('ajuste: capataz de outro retiro',         'PERMISSAO_NEGADA', pg_temp.r('aj_capataz_alheio')->>'code');
SELECT pg_temp.confere('ajuste: capataz do retiro',               'QUANTIDADE_AJUSTADA|Lote Q1=8', (pg_temp.r('aj_capataz_proprio')->>'code') || '|' || pg_temp.pasto(:'q1'));
SELECT pg_temp.confere('ajuste: admin',                           'QUANTIDADE_AJUSTADA|7|9|Lote P3=9',
  (pg_temp.r('aj_admin')->>'code') || '|' || (pg_temp.r('aj_admin')->>'quantidade_anterior') || '|' || (pg_temp.r('aj_admin')->>'quantidade_nova') || '|' || pg_temp.pasto(:'p3'));
SELECT pg_temp.confere('ajuste: negativo',                        'DADOS_INVALIDOS', pg_temp.r('aj_negativo')->>'code');
SELECT pg_temp.confere('ajuste: lote arquivado',                  'LOTE_ARQUIVADO', pg_temp.r('aj_arquivado')->>'code');
SELECT pg_temp.confere('ajuste: vaqueiro',                        'PERMISSAO_NEGADA', pg_temp.r('aj_vaqueiro')->>'code');

-- ═══ desarquivar_lote com pasto ocupado ══════════════════════════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('desarq_ocupado', desarquivar_lote(:'lx'));
RESET ROLE;
SELECT pg_temp.confere('desarquivar com pasto ocupado',           'PASTO_OCUPADO|arquivado|P5|Antigo P5|0',
  (pg_temp.r('desarq_ocupado')->>'code') || '|' || pg_temp.lote(:'lx'));

-- ═══ excluir_pastures ════════════════════════════════════════════════════════
INSERT INTO transferencias (id, pasture_origem_id, farm_id, tipo, quantidade_total, destinos, usuario_id, usuario_nome, status)
VALUES (gen_random_uuid(), :'p6', :'farm_a', 'parcial', 1, '[]', :'a1', 'x', 'concluida');

SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ep_vaqueiro', excluir_pastures(ARRAY[:'p4']::uuid[]));
RESET ROLE;
SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ep_capataz_alheio', excluir_pastures(ARRAY[:'p4']::uuid[]));
RESET ROLE;
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ep_outra_fazenda', excluir_pastures(ARRAY[:'p4']::uuid[]));
RESET ROLE;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ep_com_animais', excluir_pastures(ARRAY[:'p4', :'p1', :'p3']::uuid[]));
SELECT pg_temp.guarda('ep_com_animais_restam', to_jsonb((SELECT count(*) FROM pastures WHERE id IN (:'p1', :'p3', :'p4'))));
SELECT pg_temp.guarda('ep_historico', excluir_pastures(ARRAY[:'p4', :'p6']::uuid[]));
SELECT pg_temp.guarda('ep_ok', excluir_pastures(ARRAY[:'p4', :'p7']::uuid[]));
RESET ROLE;

SELECT pg_temp.confere('excluir pastos: vaqueiro',                'PERMISSAO_NEGADA', pg_temp.r('ep_vaqueiro')->>'code');
SELECT pg_temp.confere('excluir pastos: capataz de outro retiro', 'PERMISSAO_NEGADA', pg_temp.r('ep_capataz_alheio')->>'code');
SELECT pg_temp.confere('excluir pastos: outra fazenda',           'PERMISSAO_NEGADA', pg_temp.r('ep_outra_fazenda')->>'code');
SELECT pg_temp.confere('excluir pastos com animais: recusa tudo', 'PASTO_COM_ANIMAIS|["P1", "P3"]|3',
  (pg_temp.r('ep_com_animais')->>'code') || '|' || (pg_temp.r('ep_com_animais')->'pastos_com_animais')::text || '|'
  || (pg_temp.r('ep_com_animais_restam') #>> '{}'));
SELECT pg_temp.confere('excluir pasto com transferência: recusa', 'PASTO_COM_HISTORICO', pg_temp.r('ep_historico')->>'code');
SELECT pg_temp.confere('excluir pastos sem animais',              'PASTOS_EXCLUIDOS|2|1',
  (pg_temp.r('ep_ok')->>'code') || '|' || (pg_temp.r('ep_ok')->>'pastos_excluidos') || '|' || (pg_temp.r('ep_ok')->>'lotes_arquivados'));
SELECT pg_temp.confere('lote zerado arquivado, cocho e pastos apagados', 'arquivado|sem pasto|Zerado P4|0|0|0',
  pg_temp.lote(:'lz') || '|' || (SELECT count(*)::text FROM reservoirs WHERE id = :'res') || '|'
  || (SELECT count(*)::text FROM pastures WHERE id IN (:'p4', :'p7')));

-- ═══ registrar_morte (sem mudança) não deixa o lote negativo ════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('morte_demais', registrar_morte(p_farm_id => :'farm_a', p_lot_id => :'lq', p_quantity => 100,
  p_death_date => current_date, p_cause => 'teste', p_registered_by => :'a1', p_registered_by_name => 'Teste',
  p_idempotency_key => 'morte-1', p_breed_id => NULL::uuid));
RESET ROLE;
SELECT pg_temp.confere('morte maior que o lote: success false, nada muda', 'false|23514|Lote Q1=8|0',
  (pg_temp.r('morte_demais')->>'success') || '|' || (pg_temp.r('morte_demais')->>'code') || '|' || pg_temp.pasto(:'q1')
  || '|' || (SELECT count(*)::text FROM mortes WHERE idempotency_key = 'morte-1'));

-- ═══ Privilégios ═════════════════════════════════════════════════════════════
SELECT pg_temp.confere('anon não executa as RPCs novas',          'false',
  (has_function_privilege('anon', 'public.registrar_nascimento(text,uuid,uuid,date,jsonb,text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.reverter_nascimento(uuid)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.ajustar_quantidade_lote(uuid,integer,text,integer,text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.excluir_pastures(uuid[])', 'EXECUTE'))::text);

\ir replica_local/fim.sql
