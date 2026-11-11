-- Teste de banco: arquivamento de lotes (migração 0028)
--
-- Roda tudo dentro de uma transação e desfaz no fim (ROLLBACK): cria lotes de
-- teste numa fazenda real, simula usuários reais (admin e capataz) pelo JWT e
-- confere cada regra. Nada fica gravado.
--
-- Como rodar: cole o arquivo inteiro no SQL Editor do Supabase ou envie pelo
-- MCP (execute_sql). O resultado é uma tabela "teste | esperado | obtido | ok".

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL idle_in_transaction_session_timeout = '15s';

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

-- ─── Fixtures: três pastos sem lote na fazenda de teste ──────────────────────
SELECT set_config('t.p1', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
  ORDER BY p.id LIMIT 1), true);
SELECT set_config('t.p2', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
  ORDER BY p.id OFFSET 1 LIMIT 1), true);
SELECT set_config('t.p3', (SELECT p.id::text FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE r.farm_id = current_setting('t.farm')::uuid AND NOT EXISTS (SELECT 1 FROM lots l WHERE l.pasture_id = p.id)
  ORDER BY p.id OFFSET 2 LIMIT 1), true);

SELECT set_config('t.l1', gen_random_uuid()::text, true);  -- sem histórico, com animais
SELECT set_config('t.l2', gen_random_uuid()::text, true);  -- com distribuição, 0 animais
SELECT set_config('t.l3', gen_random_uuid()::text, true);  -- com distribuição, com animais
SELECT set_config('t.la', gen_random_uuid()::text, true);  -- será arquivado no pasto 2
SELECT set_config('t.ls', gen_random_uuid()::text, true);  -- origem ativa no pasto 3
SELECT set_config('t.lm', gen_random_uuid()::text, true);  -- lote para morte

INSERT INTO lots (id, farm_id, name, pasture_id, animal_count, created_at) VALUES
  (current_setting('t.l1')::uuid, current_setting('t.farm')::uuid, 'TESTE L1', current_setting('t.p1')::uuid, 10, clock_timestamp()),
  (current_setting('t.l2')::uuid, current_setting('t.farm')::uuid, 'TESTE L2', current_setting('t.p1')::uuid, 0, clock_timestamp()),
  (current_setting('t.l3')::uuid, current_setting('t.farm')::uuid, 'TESTE L3', current_setting('t.p1')::uuid, 5, clock_timestamp()),
  (current_setting('t.la')::uuid, current_setting('t.farm')::uuid, 'TESTE LA', current_setting('t.p2')::uuid, 0, clock_timestamp()),
  (current_setting('t.ls')::uuid, current_setting('t.farm')::uuid, 'TESTE LS', current_setting('t.p3')::uuid, 10, clock_timestamp()),
  (current_setting('t.lm')::uuid, current_setting('t.farm')::uuid, 'TESTE LM', current_setting('t.p1')::uuid, 1, clock_timestamp());

INSERT INTO distributions (id, lot_id, amount_delivered_kg, delivery_date) VALUES
  (gen_random_uuid(), current_setting('t.l2')::uuid, 30, now()),
  (gen_random_uuid(), current_setting('t.l3')::uuid, 30, now()),
  (gen_random_uuid(), current_setting('t.la')::uuid, 30, now());

-- ─── excluir_lote como admin ─────────────────────────────────────────────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.admin'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;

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

SELECT set_config('t.r_l1_existe', (SELECT count(*) FROM lots WHERE id = current_setting('t.l1')::uuid)::text, true);
SELECT set_config('t.r_l2_estado', (
  SELECT (arquivado_em IS NOT NULL)::text || '|' || (arquivado_por::text = current_setting('t.admin'))::text || '|' || coalesce(motivo_arquivamento, 'null')
  FROM lots WHERE id = current_setting('t.l2')::uuid), true);
SELECT set_config('t.r_l3_ativo', (SELECT (arquivado_em IS NULL)::text FROM lots WHERE id = current_setting('t.l3')::uuid), true);

DO $$
BEGIN
  DELETE FROM lots WHERE id = current_setting('t.l3')::uuid;
  PERFORM set_config('t.r_restrict', 'apagou', true);
EXCEPTION WHEN foreign_key_violation THEN
  PERFORM set_config('t.r_restrict', 'bloqueado', true);
END $$;

-- ─── Lote arquivado não "ressuscita" em transferência nem na ocupação ────────
-- Força animais no lote arquivado (cenário de borda) para provar que é ignorado.
UPDATE lots SET animal_count = 7 WHERE id = current_setting('t.la')::uuid;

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
  SELECT string_agg(l.name || '=' || l.animal_count || CASE WHEN l.arquivado_em IS NOT NULL THEN ' (arquivado)' ELSE '' END, '; ' ORDER BY l.name)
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

-- ─── desarquivar_lote: só admin ──────────────────────────────────────────────
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.foreman'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.r_desarq_capataz', desarquivar_lote(current_setting('t.l2')::uuid)->>'code', true);
RESET ROLE;

SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('t.admin'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('t.r_desarq_admin', desarquivar_lote(current_setting('t.l2')::uuid)->>'code', true);
RESET ROLE;
SELECT set_config('t.r_l2_ativo', (SELECT (arquivado_em IS NULL AND motivo_arquivamento IS NULL)::text FROM lots WHERE id = current_setting('t.l2')::uuid), true);

-- ─── Resultado ───────────────────────────────────────────────────────────────
SELECT teste, esperado, obtido, (esperado = obtido) AS ok
FROM (VALUES
  ('admin vê todas as distribuições da fazenda',      current_setting('t.farm_total'),       current_setting('t.admin_visivel')),
  ('capataz vê só as dos retiros dele',               current_setting('t.foreman_esperado'), current_setting('t.foreman_visivel')),
  ('lote sem histórico é apagado',                    'LOTE_EXCLUIDO',                       current_setting('t.r_l1')),
  ('lote sem histórico some da tabela',               '0',                                   current_setting('t.r_l1_existe')),
  ('lote com histórico e 0 animais é arquivado',      'LOTE_ARQUIVADO',                      current_setting('t.r_l2')),
  ('arquivado guarda data, autor e motivo',           'true|true|vendido',                   current_setting('t.r_l2_estado')),
  ('arquivar de novo é idempotente',                  'LOTE_JA_ARQUIVADO',                   current_setting('t.r_l2_de_novo')),
  ('distribuição do arquivado continua visível',      '1',                                   current_setting('t.r_dist_l2_visivel')),
  ('lote com histórico e animais é recusado',         'LOTE_COM_ANIMAIS',                    current_setting('t.r_l3')),
  ('lote recusado continua ativo',                    'true',                                current_setting('t.r_l3_ativo')),
  ('DELETE direto pela API é bloqueado',              'bloqueado',                           current_setting('t.r_delete_api')),
  ('FK impede apagar lote com distribuição',          'bloqueado',                           current_setting('t.r_restrict')),
  ('arquivado não ocupa pasto (listar_pastures)',     'sem lote',                            current_setting('t.r_listar')),
  ('transferência ignora lote arquivado na origem',   'QUANTIDADE_INSUFICIENTE',             current_setting('t.r_transf_de_arquivado')),
  ('transferência para pasto com arquivado conclui',  'TRANSFERENCIA_CONCLUIDA',             current_setting('t.r_transf_para_arquivado')),
  ('destino cria lote novo; arquivado intocado',      'Lote Transferido=4; TESTE LA=7 (arquivado); TESTE LS=6', current_setting('t.r_estado_transf')),
  ('morte em lote ativo é registrada',                'MORTE_REGISTRADA',                    current_setting('t.r_morte1')::jsonb->>'code'),
  ('lote zerado por morte é arquivado',               'LOTE_ARQUIVADO',                      current_setting('t.r_excluir_lm')),
  ('morte em lote arquivado é recusada',              'LOTE_ARQUIVADO',                      current_setting('t.r_morte2')),
  ('reverter morte de lote arquivado é recusado',     'LOTE_ARQUIVADO',                      current_setting('t.r_reverter_morte')),
  ('capataz não desarquiva',                          'PERMISSAO_NEGADA',                    current_setting('t.r_desarq_capataz')),
  ('admin desarquiva',                                'LOTE_DESARQUIVADO',                   current_setting('t.r_desarq_admin')),
  ('desarquivado volta ativo e sem motivo',           'true',                                current_setting('t.r_l2_ativo'))
) AS r(teste, esperado, obtido);

ROLLBACK;
