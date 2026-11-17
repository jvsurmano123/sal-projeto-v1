-- Teste de banco: arquivamento de lotes (migrações 0028 e 0030)
--
-- NUNCA RODAR EM PRODUÇÃO. Roda só na réplica local, pelo
-- supabase/tests/replica_local/montar.sh (banco clonado com dados comitados).
--
-- Roda tudo dentro de uma transação e desfaz no fim (ROLLBACK): escolhe uma
-- fazenda com histórico, simula usuários (admin, capataz e um perfil sem
-- permissão de editar lotes) pelo JWT e confere cada regra.
-- O resultado é uma tabela "teste | esperado | obtido | ok".
--
-- Atualizado para as migrations 0032/0033 (um lote ativo por pasto; transferência
-- não cria mais "Lote Transferido"): cada lote de teste fica no seu próprio pasto.
-- E para a 0039: mudar animal_count fora das RPCs é recusado pelo trigger (42501).

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL idle_in_transaction_session_timeout = '15s';

-- Estado de um lote numa linha (lido como postgres, sem RLS)
CREATE FUNCTION pg_temp.estado_lote(p_id text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce((
    SELECT CASE WHEN arquivado_em IS NULL THEN 'ativo' ELSE 'arquivado' END
      || '|animais=' || coalesce(animal_count::text, 'null')
      || '|guardados=' || animais_ao_arquivar
      || '|motivo=' || coalesce(motivo_arquivamento, 'null')
    FROM lots WHERE id = p_id::uuid), 'apagado')
$$;

-- ─── Contexto: fazenda com mais distribuições em lotes sem pasto ─────────────
SELECT set_config('t.farm', (
  SELECT l.farm_id::text
  FROM lots l JOIN distributions d ON d.lot_id = l.id
  GROUP BY l.farm_id
  ORDER BY count(*) FILTER (WHERE l.pasture_id IS NULL) DESC, count(*) DESC
  LIMIT 1), true);
SELECT set_config('t.admin', (
  SELECT id::text FROM profiles
  WHERE farm_id = current_setting('t.farm')::uuid AND role = 'admin'
  ORDER BY id LIMIT 1), true);
SELECT set_config('t.foreman', (
  SELECT rc.profile_id::text
  FROM retiro_capatazes rc
  JOIN profiles p ON p.id = rc.profile_id AND p.role = 'foreman'
  JOIN pastures pa ON pa.retiro_id = rc.retiro_id
  JOIN lots l ON l.pasture_id = pa.id
  JOIN distributions d ON d.lot_id = l.id
  GROUP BY rc.profile_id
  ORDER BY count(*) DESC
  LIMIT 1), true);
-- Perfil da fazenda que não edita lotes (suplementador, vaqueiro, controlador...)
SELECT set_config('t.nao_gestor', (
  SELECT id::text FROM profiles
  WHERE farm_id = current_setting('t.farm')::uuid
    AND role IN ('supplementer', 'cowboy', 'controller', 'viewer')
  ORDER BY id LIMIT 1), true);
-- Capataz da fazenda com um pasto livre no retiro dele
SELECT set_config('t.capataz_local', (
  SELECT rc.profile_id::text
  FROM retiro_capatazes rc
  JOIN profiles p ON p.id = rc.profile_id AND p.role = 'foreman' AND p.farm_id = current_setting('t.farm')::uuid
  JOIN pastures pa ON pa.retiro_id = rc.retiro_id
  WHERE NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = pa.id)
  ORDER BY rc.profile_id LIMIT 1), true);
SELECT set_config('t.pf', (
  SELECT pa.id::text
  FROM pastures pa
  JOIN retiro_capatazes rc ON rc.retiro_id = pa.retiro_id
  WHERE rc.profile_id = current_setting('t.capataz_local')::uuid
    AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = pa.id)
  ORDER BY pa.id LIMIT 1), true);

-- Totais calculados pela regra esperada (sem RLS)
SELECT set_config('t.farm_total', (
  SELECT count(*) FROM distributions d JOIN lots l ON l.id = d.lot_id
  WHERE l.farm_id = current_setting('t.farm')::uuid)::text, true);
SELECT set_config('t.foreman_esperado', (
  SELECT count(*)
  FROM distributions d
  JOIN lots l ON l.id = d.lot_id
  JOIN pastures p ON p.id = l.pasture_id
  WHERE l.farm_id = (SELECT farm_id FROM profiles WHERE id = current_setting('t.foreman')::uuid)
    AND EXISTS (
      SELECT 1 FROM retiro_capatazes rc
      WHERE rc.retiro_id = p.retiro_id AND rc.profile_id = current_setting('t.foreman')::uuid))::text, true);

-- ─── Leitura de distribuições (RLS) ──────────────────────────────────────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.admin'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.admin_visivel', (SELECT count(*) FROM distributions d JOIN lots l ON l.id = d.lot_id WHERE l.farm_id = current_setting('t.farm')::uuid)::text, true);
RESET ROLE;

SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.foreman'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.foreman_visivel', (SELECT count(*) FROM distributions)::text, true);
RESET ROLE;

-- ─── Fixtures: sete pastos sem lote na fazenda de teste (fora o do capataz) ──
SELECT set_config('t.p1', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
    AND p.id <> current_setting('t.pf')::uuid
  ORDER BY p.id LIMIT 1), true);
SELECT set_config('t.p2', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
    AND p.id <> current_setting('t.pf')::uuid
  ORDER BY p.id OFFSET 1 LIMIT 1), true);
SELECT set_config('t.p3', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
    AND p.id <> current_setting('t.pf')::uuid
  ORDER BY p.id OFFSET 2 LIMIT 1), true);
SELECT set_config('t.p4', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
    AND p.id <> current_setting('t.pf')::uuid
  ORDER BY p.id OFFSET 3 LIMIT 1), true);
SELECT set_config('t.p5', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
    AND p.id <> current_setting('t.pf')::uuid
  ORDER BY p.id OFFSET 4 LIMIT 1), true);
SELECT set_config('t.p6', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
    AND p.id <> current_setting('t.pf')::uuid
  ORDER BY p.id OFFSET 5 LIMIT 1), true);
SELECT set_config('t.p7', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
    AND p.id <> current_setting('t.pf')::uuid
  ORDER BY p.id OFFSET 6 LIMIT 1), true);

SELECT set_config('t.l0', gen_random_uuid()::text, true);  -- sem histórico, 0 animais
SELECT set_config('t.l1', gen_random_uuid()::text, true);  -- sem histórico, com animais
SELECT set_config('t.l2', gen_random_uuid()::text, true);  -- com distribuição, 0 animais
SELECT set_config('t.l3', gen_random_uuid()::text, true);  -- com distribuição, com animais
SELECT set_config('t.lf', gen_random_uuid()::text, true);  -- com distribuição e animais, no retiro do capataz
SELECT set_config('t.la', gen_random_uuid()::text, true);  -- será arquivado no pasto 2
SELECT set_config('t.ls', gen_random_uuid()::text, true);  -- origem ativa no pasto 3
SELECT set_config('t.lm', gen_random_uuid()::text, true);  -- lote para morte

INSERT INTO lots (id, farm_id, name, pasture_id, animal_count, created_at) VALUES
  (current_setting('t.l0')::uuid, current_setting('t.farm')::uuid, 'TESTE L0', current_setting('t.p1')::uuid, 0, clock_timestamp()),
  (current_setting('t.l1')::uuid, current_setting('t.farm')::uuid, 'TESTE L1', current_setting('t.p4')::uuid, 10, clock_timestamp()),
  (current_setting('t.l2')::uuid, current_setting('t.farm')::uuid, 'TESTE L2', current_setting('t.p5')::uuid, 0, clock_timestamp()),
  (current_setting('t.l3')::uuid, current_setting('t.farm')::uuid, 'TESTE L3', current_setting('t.p6')::uuid, 5, clock_timestamp()),
  (current_setting('t.lf')::uuid, current_setting('t.farm')::uuid, 'TESTE LF', current_setting('t.pf')::uuid, 8, clock_timestamp()),
  (current_setting('t.la')::uuid, current_setting('t.farm')::uuid, 'TESTE LA', current_setting('t.p2')::uuid, 0, clock_timestamp()),
  (current_setting('t.ls')::uuid, current_setting('t.farm')::uuid, 'TESTE LS', current_setting('t.p3')::uuid, 10, clock_timestamp()),
  (current_setting('t.lm')::uuid, current_setting('t.farm')::uuid, 'TESTE LM', current_setting('t.p7')::uuid, 1, clock_timestamp());

INSERT INTO distributions (id, lot_id, amount_delivered_kg, delivery_date) VALUES
  (gen_random_uuid(), current_setting('t.l2')::uuid, 30, now()),
  (gen_random_uuid(), current_setting('t.l3')::uuid, 30, now()),
  (gen_random_uuid(), current_setting('t.lf')::uuid, 30, now()),
  (gen_random_uuid(), current_setting('t.la')::uuid, 30, now());

-- ─── Perfil que não edita lotes não zera animais ─────────────────────────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.nao_gestor'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.r_l3_nao_gestor', excluir_lote(current_setting('t.l3')::uuid, NULL, true)->>'code', true);
RESET ROLE;

-- ─── excluir_lote como admin ─────────────────────────────────────────────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.admin'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;

SELECT set_config('t.r_l0', excluir_lote(current_setting('t.l0')::uuid)->>'code', true);
SELECT set_config('t.r_l1', excluir_lote(current_setting('t.l1')::uuid)->>'code', true);
SELECT set_config('t.r_l2', excluir_lote(current_setting('t.l2')::uuid, '  vendido  ')->>'code', true);
SELECT set_config('t.r_l2_de_novo', excluir_lote(current_setting('t.l2')::uuid)->>'code', true);
SELECT set_config('t.r_l3', excluir_lote(current_setting('t.l3')::uuid)->>'code', true);
SELECT set_config('t.r_la', excluir_lote(current_setting('t.la')::uuid)->>'code', true);
SELECT set_config('t.r_dist_l2_visivel', (SELECT count(*) FROM distributions WHERE lot_id = current_setting('t.l2')::uuid)::text, true);

DO $$
BEGIN
  DELETE FROM lots WHERE id = current_setting('t.l3')::uuid;
  PERFORM set_config('t.r_delete_api', 'apagou', true);
EXCEPTION WHEN insufficient_privilege THEN
  PERFORM set_config('t.r_delete_api', 'bloqueado', true);
END $$;

RESET ROLE;

SELECT set_config('t.e_l0', pg_temp.estado_lote(current_setting('t.l0')), true);
SELECT set_config('t.e_l1_recusado', pg_temp.estado_lote(current_setting('t.l1')), true);
SELECT set_config('t.e_l2', pg_temp.estado_lote(current_setting('t.l2')), true);
SELECT set_config('t.e_l2_autor', (SELECT (arquivado_por::text = current_setting('t.admin'))::text FROM lots WHERE id = current_setting('t.l2')::uuid), true);
SELECT set_config('t.e_l3_recusado', pg_temp.estado_lote(current_setting('t.l3')), true);

DO $$
BEGIN
  DELETE FROM lots WHERE id = current_setting('t.l3')::uuid;
  PERFORM set_config('t.r_restrict', 'apagou', true);
EXCEPTION WHEN foreign_key_violation THEN
  PERFORM set_config('t.r_restrict', 'bloqueado', true);
END $$;

-- ─── Zerar e arquivar (p_zerar_animais) ──────────────────────────────────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.admin'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.r_l1_zerar', excluir_lote(current_setting('t.l1')::uuid, NULL, true)::text, true);
SELECT set_config('t.r_l3_zerar', excluir_lote(p_lot_id => current_setting('t.l3')::uuid, p_motivo => 'abatido', p_zerar_animais => true)::text, true);
RESET ROLE;

SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.capataz_local'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.r_lf_zerar', excluir_lote(current_setting('t.lf')::uuid, NULL, true)->>'code', true);
RESET ROLE;

SELECT set_config('t.e_l1', pg_temp.estado_lote(current_setting('t.l1')), true);
SELECT set_config('t.e_l3', pg_temp.estado_lote(current_setting('t.l3')), true);
SELECT set_config('t.e_lf', pg_temp.estado_lote(current_setting('t.lf')), true);

-- Lote arquivado não pode voltar a ter animais por fora das funções
-- (liga app.ajuste_lotes para testar a CHECK, não o trigger da 0039)
DO $$
BEGIN
  PERFORM set_config('app.ajuste_lotes', 'on', true);
  UPDATE lots SET animal_count = 7 WHERE id = current_setting('t.la')::uuid;
  PERFORM set_config('t.r_check', 'aceitou', true);
EXCEPTION WHEN check_violation THEN
  PERFORM set_config('t.r_check', 'bloqueado', true);
END $$;

-- ─── Lote arquivado não "ressuscita" em transferência nem na ocupação ────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.admin'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;

SELECT set_config('t.r_listar', (
  SELECT coalesce(lote_id::text, 'sem lote')
  FROM listar_pastures_disponiveis(current_setting('t.farm')::uuid)
  WHERE id = current_setting('t.p2')::uuid
  LIMIT 1), true);

SELECT set_config('t.r_transf_de_arquivado', executar_transferencia(
  gen_random_uuid(), current_setting('t.p2')::uuid, 'parcial', 3,
  jsonb_build_array(jsonb_build_object('pasture_destino_id', current_setting('t.p3'), 'quantidade', 3)),
  current_setting('t.admin')::uuid, 'Teste', current_setting('t.farm')::uuid)->>'code', true);

SELECT set_config('t.r_transf_para_arquivado', executar_transferencia(
  gen_random_uuid(), current_setting('t.p3')::uuid, 'parcial', 4,
  jsonb_build_array(jsonb_build_object('pasture_destino_id', current_setting('t.p2'), 'quantidade', 4)),
  current_setting('t.admin')::uuid, 'Teste', current_setting('t.farm')::uuid)->>'code', true);

RESET ROLE;

SELECT set_config('t.r_estado_transf', (
  SELECT string_agg(l.name || '=' || l.animal_count || CASE WHEN l.arquivado_em IS NOT NULL THEN ' (arquivado)' ELSE '' END, '; ' ORDER BY l.name, l.animal_count)
  FROM lots l
  WHERE l.pasture_id IN (current_setting('t.p2')::uuid, current_setting('t.p3')::uuid)), true);

-- ─── Mortes: lote arquivado não recebe nem devolve animais ───────────────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.admin'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;

SELECT set_config('t.r_morte1', registrar_morte(
  p_farm_id => current_setting('t.farm')::uuid, p_lot_id => current_setting('t.lm')::uuid,
  p_quantity => 1, p_death_date => current_date, p_cause => 'teste',
  p_registered_by => current_setting('t.admin')::uuid, p_registered_by_name => 'Teste',
  p_breed_id => NULL::uuid)::text, true);
SELECT set_config('t.r_excluir_lm', excluir_lote(current_setting('t.lm')::uuid)->>'code', true);
SELECT set_config('t.r_morte2', registrar_morte(
  p_farm_id => current_setting('t.farm')::uuid, p_lot_id => current_setting('t.lm')::uuid,
  p_quantity => 1, p_death_date => current_date, p_cause => 'teste',
  p_registered_by => current_setting('t.admin')::uuid, p_registered_by_name => 'Teste',
  p_breed_id => NULL::uuid)->>'code', true);
SELECT set_config('t.r_reverter_morte', reverter_morte((current_setting('t.r_morte1')::jsonb->>'id')::uuid)->>'code', true);

RESET ROLE;

-- ─── desarquivar_lote: só admin, e devolve os animais guardados ──────────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.foreman'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.r_desarq_capataz', desarquivar_lote(current_setting('t.l3')::uuid)->>'code', true);
RESET ROLE;

SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.admin'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.r_desarq_l3', desarquivar_lote(current_setting('t.l3')::uuid)::text, true);
SELECT set_config('t.r_desarq_l2', desarquivar_lote(current_setting('t.l2')::uuid)->>'code', true);
RESET ROLE;

SELECT set_config('t.e_l3_desarquivado', pg_temp.estado_lote(current_setting('t.l3')), true);
SELECT set_config('t.e_l2_desarquivado', pg_temp.estado_lote(current_setting('t.l2')), true);

-- ─── Resultado ───────────────────────────────────────────────────────────────
SELECT teste, esperado, obtido, (esperado IS NOT DISTINCT FROM obtido) AS ok
FROM (VALUES
  ('admin vê todas as distribuições da fazenda',        current_setting('t.farm_total'),       current_setting('t.admin_visivel')),
  ('capataz vê só as dos retiros dele',                 current_setting('t.foreman_esperado'), current_setting('t.foreman_visivel')),
  ('lote sem animais e sem histórico é apagado',        'LOTE_EXCLUIDO',                       current_setting('t.r_l0')),
  ('lote apagado some da tabela',                       'apagado',                             current_setting('t.e_l0')),
  ('lote sem histórico com animais não é apagado',      'LOTE_COM_ANIMAIS',                    current_setting('t.r_l1')),
  ('... e continua ativo com os animais',               'ativo|animais=10|guardados=0|motivo=null', current_setting('t.e_l1_recusado')),
  ('lote com histórico e 0 animais é arquivado',        'LOTE_ARQUIVADO',                      current_setting('t.r_l2')),
  ('arquivado guarda motivo aparado e 0 guardados',     'arquivado|animais=0|guardados=0|motivo=vendido', current_setting('t.e_l2')),
  ('arquivado guarda quem arquivou',                    'true',                                current_setting('t.e_l2_autor')),
  ('arquivar de novo é idempotente',                    'LOTE_JA_ARQUIVADO',                   current_setting('t.r_l2_de_novo')),
  ('distribuição do arquivado continua visível',        '1',                                   current_setting('t.r_dist_l2_visivel')),
  ('com animais e sem confirmação é recusado',          'LOTE_COM_ANIMAIS',                    current_setting('t.r_l3')),
  ('quem não edita lotes não zera animais',             'PERMISSAO_NEGADA',                    current_setting('t.r_l3_nao_gestor')),
  ('lote recusado continua ativo e intacto',            'ativo|animais=5|guardados=0|motivo=null', current_setting('t.e_l3_recusado')),
  ('DELETE direto pela API é bloqueado',                'bloqueado',                           current_setting('t.r_delete_api')),
  ('FK impede apagar lote com distribuição',            'bloqueado',                           current_setting('t.r_restrict')),
  ('admin zera e arquiva lote com histórico',           'LOTE_ARQUIVADO|5',                    (current_setting('t.r_l3_zerar')::jsonb->>'code') || '|' || (current_setting('t.r_l3_zerar')::jsonb->>'animais_zerados')),
  ('zerado: 0 animais, 5 guardados, motivo',            'arquivado|animais=0|guardados=5|motivo=abatido', current_setting('t.e_l3')),
  ('lote sem histórico com animais é arquivado, não apagado', 'LOTE_ARQUIVADO|10',            (current_setting('t.r_l1_zerar')::jsonb->>'code') || '|' || (current_setting('t.r_l1_zerar')::jsonb->>'animais_zerados')),
  ('... e guarda os 10 animais',                        'arquivado|animais=0|guardados=10|motivo=null', current_setting('t.e_l1')),
  ('capataz zera e arquiva lote do retiro dele',        'LOTE_ARQUIVADO',                      current_setting('t.r_lf_zerar')),
  ('... e guarda os 8 animais',                         'arquivado|animais=0|guardados=8|motivo=null', current_setting('t.e_lf')),
  ('arquivado não aceita animais (constraint)',         'bloqueado',                           current_setting('t.r_check')),
  ('arquivado não ocupa pasto (listar_pastures)',       'sem lote',                            current_setting('t.r_listar')),
  ('transferência ignora lote arquivado na origem',     'QUANTIDADE_INSUFICIENTE',             current_setting('t.r_transf_de_arquivado')),
  ('transferência para pasto com arquivado conclui',    'TRANSFERENCIA_CONCLUIDA',             current_setting('t.r_transf_para_arquivado')),
  ('destino cria lote com o nome da origem; arquivado intocado', 'TESTE LA=0 (arquivado); TESTE LS=4; TESTE LS=6', current_setting('t.r_estado_transf')),
  ('morte em lote ativo é registrada',                  'MORTE_REGISTRADA',                    current_setting('t.r_morte1')::jsonb->>'code'),
  ('lote zerado por morte é arquivado',                 'LOTE_ARQUIVADO',                      current_setting('t.r_excluir_lm')),
  ('morte em lote arquivado é recusada',                'LOTE_ARQUIVADO',                      current_setting('t.r_morte2')),
  ('reverter morte de lote arquivado é recusado',       'LOTE_ARQUIVADO',                      current_setting('t.r_reverter_morte')),
  ('capataz não desarquiva',                            'PERMISSAO_NEGADA',                    current_setting('t.r_desarq_capataz')),
  ('admin desarquiva e recebe os 5 animais de volta',   'LOTE_DESARQUIVADO|5',                 (current_setting('t.r_desarq_l3')::jsonb->>'code') || '|' || (current_setting('t.r_desarq_l3')::jsonb->>'animais_restaurados')),
  ('desarquivado volta ativo com os animais',           'ativo|animais=5|guardados=0|motivo=null', current_setting('t.e_l3_desarquivado')),
  ('desarquivar lote sem animais',                      'LOTE_DESARQUIVADO',                   current_setting('t.r_desarq_l2')),
  ('... volta ativo, sem motivo',                       'ativo|animais=0|guardados=0|motivo=null', current_setting('t.e_l2_desarquivado')),
  ('anon não executa excluir_lote',                     'false',                               has_function_privilege('anon', 'public.excluir_lote(uuid,text,boolean)', 'EXECUTE')::text),
  ('usuário logado executa excluir_lote',               'true',                                has_function_privilege('authenticated', 'public.excluir_lote(uuid,text,boolean)', 'EXECUTE')::text),
  ('assinatura antiga (uuid, text) não existe mais',    'true',                                (to_regprocedure('public.excluir_lote(uuid,text)') IS NULL)::text)
) AS r(teste, esperado, obtido);

ROLLBACK;
