-- Teste de banco: transferência preserva o lote (migração 0032 + índice da 0033)
--
-- Roda na réplica local (supabase/tests/replica_local/montar.sh), dentro de uma
-- transação que termina em ROLLBACK. Usuários e pastos vêm de fixtures.sql.
-- Resultado: tabela "teste | esperado | obtido | ok"; o script falha se algum
-- cenário não bater.

BEGIN;
\ir replica_local/fixtures.sql

\set l1 '10100000-0000-0000-0000-000000000001'
\set l3 '10100000-0000-0000-0000-000000000003'
\set l6 '10100000-0000-0000-0000-000000000006'
\set l7 '10100000-0000-0000-0000-000000000007'
\set l9 '10100000-0000-0000-0000-000000000009'
\set lq4 '10100000-0000-0000-0000-0000000000a4'
\set intruso '10100000-0000-0000-0000-0000000000ff'
\set t1 '70000000-0000-0000-0000-000000000001'
\set t2 '70000000-0000-0000-0000-000000000002'
\set t3 '70000000-0000-0000-0000-000000000003'
\set t4 '70000000-0000-0000-0000-000000000004'
\set t5 '70000000-0000-0000-0000-000000000005'
\set t6 '70000000-0000-0000-0000-000000000006'
\set ta1 '70000000-0000-0000-0000-0000000000a1'
\set ta4 '70000000-0000-0000-0000-0000000000a4'
\set ta5 '70000000-0000-0000-0000-0000000000a5'
\set ta6 '70000000-0000-0000-0000-0000000000a6'
\set ta7 '70000000-0000-0000-0000-0000000000a7'

-- Lotes de partida
INSERT INTO lots (id, farm_id, name, pasture_id, supplement_id, animal_count, animal_category, animal_sex, average_weight_kg, breed_ids) VALUES
  (:'l1',  :'farm_a', 'Recria A', :'p1', :'sup_a', 50, 'garrote', 'macho', 300, ARRAY[:'br1']::uuid[]),
  (:'l3',  :'farm_a', 'Lote P3',  :'p3', :'sup_a', 40, 'novilha', 'femea', 250, ARRAY[:'br2']::uuid[]),
  (:'l6',  :'farm_a', 'Lote P6',  :'p6', NULL,     10, NULL, NULL, NULL, NULL),
  (:'l7',  :'farm_a', 'Lote P7',  :'p7', NULL,     20, NULL, NULL, NULL, NULL),
  (:'l9',  :'farm_a', 'Lote P9',  :'p9', NULL,      8, NULL, NULL, NULL, NULL),
  (:'lq4', :'farm_a', 'Lote Q4',  :'q4', NULL,     30, NULL, NULL, NULL, NULL);
INSERT INTO distributions (lot_id, amount_delivered_kg) VALUES (:'l1', 30);

-- Atalhos: destino e chamada com todos os opcionais em NULL explícito (como o front)
CREATE FUNCTION pg_temp.d(p uuid, q int, nome text DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object('pasture_destino_id', p, 'pasture_destino_nome', 'x', 'quantidade', q, 'nome_lote', nome))
$$;
CREATE FUNCTION pg_temp.tr(p_id uuid, p_origem uuid, p_tipo text, p_qtd int, p_dest jsonb,
                           p_farm uuid, p_retiro_dest uuid DEFAULT NULL, p_lote uuid DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT executar_transferencia(p_id, p_origem, p_tipo, p_qtd, p_dest, NULL::uuid, 'Teste', p_farm,
                                NULL::text, NULL::text, p_retiro_dest, NULL::text, p_lote)
$$;
CREATE FUNCTION pg_temp.acao(p_id uuid, p_i int) RETURNS text LANGUAGE sql AS $$
  SELECT destinos->p_i->>'acao' FROM transferencias WHERE id = p_id
$$;

-- ═══ Execução imediata (admin) ═══════════════════════════════════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
-- T1: total para pasto vazio → o lote muda de pasto (lote de origem = NULL → lote ativo)
SELECT pg_temp.guarda('t1', pg_temp.tr(:'t1', :'p1', 'total', 50, jsonb_build_array(pg_temp.d(:'p2', 50)), :'farm_a'));
SELECT pg_temp.guarda('t1_estado', to_jsonb(pg_temp.lote(:'l1')));
-- reenvio offline do mesmo id
SELECT pg_temp.guarda('t1_reenvio', pg_temp.tr(:'t1', :'p1', 'total', 50, jsonb_build_array(pg_temp.d(:'p2', 50)), :'farm_a'));
-- T2: parcial para pasto vazio, lote escolhido explicitamente → lote novo com mesmo nome/atributos
SELECT pg_temp.guarda('t2', pg_temp.tr(:'t2', :'p3', 'parcial', 15, jsonb_build_array(pg_temp.d(:'p4', 15)), :'farm_a', NULL, :'l3'));
-- T3: nome_lote customizado
SELECT pg_temp.guarda('t3', pg_temp.tr(:'t3', :'p3', 'parcial', 5, jsonb_build_array(pg_temp.d(:'p5', 5, 'Novilhas X')), :'farm_a'));
-- T4: destino ocupado → soma
SELECT pg_temp.guarda('t4', pg_temp.tr(:'t4', :'p3', 'parcial', 5, jsonb_build_array(pg_temp.d(:'p6', 5, 'Ignorado')), :'farm_a'));
-- T5: total para dois destinos (um vazio, um ocupado) → cria + soma, origem arquivada
SELECT pg_temp.guarda('t5', pg_temp.tr(:'t5', :'p7', 'total', 20,
  jsonb_build_array(pg_temp.d(:'p8', 10), pg_temp.d(:'p2', 10)), :'farm_a'));
-- T6: total para pasto vazio de outro retiro (admin não precisa de aprovação), renomeando
SELECT pg_temp.guarda('t6', pg_temp.tr(:'t6', :'p9', 'total', 8, jsonb_build_array(pg_temp.d(:'p1', 8, 'Renomeado')), :'farm_a'));

-- Erros
SELECT pg_temp.guarda('e_lote_invalido', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 1, jsonb_build_array(pg_temp.d(:'p5', 1)), :'farm_a', NULL, :'l6'));
SELECT pg_temp.guarda('e_insuficiente', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 1000, jsonb_build_array(pg_temp.d(:'p5', 1000)), :'farm_a'));
SELECT pg_temp.guarda('e_igual_origem', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 1, jsonb_build_array(pg_temp.d(:'p3', 1)), :'farm_a'));
SELECT pg_temp.guarda('e_soma', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 3, jsonb_build_array(pg_temp.d(:'p5', 2)), :'farm_a'));
SELECT pg_temp.guarda('e_admin_sem_destino', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 1, '[]'::jsonb, :'farm_a', :'r2'));

-- listar_pastures_disponiveis
SELECT pg_temp.guarda('listar_p2', (SELECT to_jsonb(x) FROM listar_pastures_disponiveis(:'farm_a') x WHERE x.id = :'p2'));
SELECT pg_temp.guarda('listar_p1', (SELECT to_jsonb(x) FROM listar_pastures_disponiveis(:'farm_a') x WHERE x.id = :'p1'));
RESET ROLE;

SELECT pg_temp.como(:'s1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('e_suplementador', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 1, jsonb_build_array(pg_temp.d(:'p5', 1)), :'farm_a'));
RESET ROLE;

SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('e_outra_fazenda', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 1, jsonb_build_array(pg_temp.d(:'p5', 1)), :'farm_a'));
SELECT pg_temp.guarda('e_outra_fazenda2', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 1, jsonb_build_array(pg_temp.d(:'p5', 1)), :'farm_b'));
SELECT pg_temp.guarda('listar_b', jsonb_build_object('n', (SELECT count(*) FROM listar_pastures_disponiveis(:'farm_a'))));
RESET ROLE;

SELECT pg_temp.confere('T1 total p/ vazio: concluída',             'TRANSFERENCIA_CONCLUIDA', pg_temp.r('t1')->>'code');
SELECT pg_temp.confere('T1 lote mudou de pasto (mesmo id/nome)',  'ativo|P2|Recria A|50', pg_temp.r('t1_estado') #>> '{}');
SELECT pg_temp.confere('T1 suplemento e histórico mantidos',      'true',
  (SELECT (supplement_id = :'sup_a' AND animal_category = 'garrote' AND breed_ids = ARRAY[:'br1']::uuid[]
           AND EXISTS (SELECT 1 FROM distributions WHERE lot_id = :'l1'))::text FROM lots WHERE id = :'l1'));
SELECT pg_temp.confere('T1 não sobra lote (nem zerado) em P1',    '0', (SELECT count(*)::text FROM lots WHERE pasture_id = :'p1' AND name = 'Recria A'));
SELECT pg_temp.confere('T1 acao=movido, lote_origem gravado',     'movido|' || :'l1' || '|false',
  pg_temp.acao(:'t1', 0) || '|' || (SELECT lote_origem_id || '|' || lote_origem_arquivado FROM transferencias WHERE id = :'t1'));
SELECT pg_temp.confere('T1 reenvio: JA_PROCESSADA com success',   'TRANSFERENCIA_JA_PROCESSADA|true|true',
  (pg_temp.r('t1_reenvio')->>'code') || '|' || (pg_temp.r('t1_reenvio')->>'success') || '|' || (pg_temp.r('t1_reenvio')->>'ja_processada'));
SELECT pg_temp.confere('T2 parcial p/ vazio: lote novo mesmo nome', 'Lote P3=15', pg_temp.pasto(:'p4'));
SELECT pg_temp.confere('T2 lote novo copia atributos',            'true',
  (SELECT (n.supplement_id = :'sup_a' AND n.animal_category = 'novilha' AND n.animal_sex = 'femea'
           AND n.average_weight_kg = 250 AND n.breed_ids = ARRAY[:'br2']::uuid[] AND n.farm_id = :'farm_a')::text
   FROM lots n WHERE n.pasture_id = :'p4' AND n.arquivado_em IS NULL));
SELECT pg_temp.confere('T2 acao=criado',                          'criado', pg_temp.acao(:'t2', 0));
SELECT pg_temp.confere('T3 nome_lote customizado',                'Novilhas X=5', pg_temp.pasto(:'p5'));
SELECT pg_temp.confere('T4 destino ocupado soma (nome_lote ignorado)', 'Lote P6=15', pg_temp.pasto(:'p6'));
SELECT pg_temp.confere('T4 acao=somado',                          'somado', pg_temp.acao(:'t4', 0));
SELECT pg_temp.confere('T2..T4 origem descontada',                'ativo|P3|Lote P3|15', pg_temp.lote(:'l3'));
SELECT pg_temp.confere('T5 cria em P8 e soma em P2',              'Lote P7=10 | Recria A=60', pg_temp.pasto(:'p8') || ' | ' || pg_temp.pasto(:'p2'));
SELECT pg_temp.confere('T5 origem zerada é arquivada com motivo', 'arquivado|Transferido para P8, P2|true',
  (SELECT CASE WHEN arquivado_em IS NULL THEN 'ativo' ELSE 'arquivado' END || '|' || motivo_arquivamento FROM lots WHERE id = :'l7')
  || '|' || (SELECT lote_origem_arquivado::text FROM transferencias WHERE id = :'t5'));
SELECT pg_temp.confere('T5 nenhum "Lote Transferido"',            '0', (SELECT count(*)::text FROM lots WHERE name = 'Lote Transferido'));
SELECT pg_temp.confere('T6 movido com nome_lote',                 'ativo|P1|Renomeado|8', pg_temp.lote(:'l9'));
SELECT pg_temp.confere('lote escolhido de outro pasto',           'LOTE_ORIGEM_INVALIDO', pg_temp.r('e_lote_invalido')->>'code');
SELECT pg_temp.confere('quantidade insuficiente',                 'QUANTIDADE_INSUFICIENTE', pg_temp.r('e_insuficiente')->>'code');
SELECT pg_temp.confere('destino igual à origem',                  'DESTINO_IGUAL_ORIGEM', pg_temp.r('e_igual_origem')->>'code');
SELECT pg_temp.confere('soma dos destinos ≠ quantidade',          'DADOS_INVALIDOS', pg_temp.r('e_soma')->>'code');
SELECT pg_temp.confere('admin sem destinos (execução imediata)',  'DESTINOS_NAO_FORNECIDOS', pg_temp.r('e_admin_sem_destino')->>'code');
SELECT pg_temp.confere('suplementador não transfere',             'PERMISSAO_NEGADA', pg_temp.r('e_suplementador')->>'code');
SELECT pg_temp.confere('admin de outra fazenda (farm A)',         'PERMISSAO_NEGADA', pg_temp.r('e_outra_fazenda')->>'code');
SELECT pg_temp.confere('admin de outra fazenda (pasto alheio)',   'NAO_ENCONTRADO', pg_temp.r('e_outra_fazenda2')->>'code');
SELECT pg_temp.confere('listar: lote_nome e lote_tipo_animal',    'Recria A|garrote|60', (pg_temp.r('listar_p2')->>'lote_nome') || '|' || (pg_temp.r('listar_p2')->>'lote_tipo_animal') || '|' || (pg_temp.r('listar_p2')->>'lote_quantidade'));
SELECT pg_temp.confere('listar: sem categoria usa o nome',        'Renomeado|Renomeado', (pg_temp.r('listar_p1')->>'lote_nome') || '|' || (pg_temp.r('listar_p1')->>'lote_tipo_animal'));
SELECT pg_temp.confere('listar: outra fazenda não vê pastos',     '0', pg_temp.r('listar_b')->>'n');

-- ═══ Aprovação (capataz f1 do R1 → retiro R2 do capataz f2) ══════════════════
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a1', pg_temp.tr(:'ta1', :'p3', 'parcial', 5, jsonb_build_array(pg_temp.d(:'q1', 5)), :'farm_a'));
SELECT pg_temp.guarda('a1_reenvio', pg_temp.tr(:'ta1', :'p3', 'parcial', 5, jsonb_build_array(pg_temp.d(:'q1', 5)), :'farm_a'));
SELECT pg_temp.guarda('e_capataz_origem_alheia', pg_temp.tr(gen_random_uuid(), :'q4', 'parcial', 1, jsonb_build_array(pg_temp.d(:'p5', 1)), :'farm_a'));
RESET ROLE;

SELECT pg_temp.confere('A1 capataz p/ outro retiro: aguardando',  'TRANSFERENCIA_AGUARDANDO_APROVACAO|true|aguardando_aprovacao',
  (pg_temp.r('a1')->>'code') || '|' || (pg_temp.r('a1')->>'success') || '|' || (SELECT status FROM transferencias WHERE id = :'ta1'));
SELECT pg_temp.confere('A1 nada mudou ainda',                     'Lote P3=15 | vazio', pg_temp.pasto(:'p3') || ' | ' || pg_temp.pasto(:'q1'));
SELECT pg_temp.confere('A1 pedido para o capataz do destino + aviso', '1|1',
  (SELECT count(*) FROM transferencias_aprovacoes WHERE transferencia_id = :'ta1' AND capataz_id = :'f2')::text || '|' ||
  (SELECT count(*) FROM notificacoes WHERE usuario_id = :'f2' AND tipo = 'transferencia_pendente')::text);
SELECT pg_temp.confere('A1 reenvio não duplica pedido',           'TRANSFERENCIA_AGUARDANDO_APROVACAO|true|1',
  (pg_temp.r('a1_reenvio')->>'code') || '|' || (pg_temp.r('a1_reenvio')->>'ja_processada') || '|' ||
  (SELECT count(*) FROM transferencias_aprovacoes WHERE transferencia_id = :'ta1')::text);
SELECT pg_temp.confere('capataz não transfere de retiro alheio',  'PERMISSAO_NEGADA', pg_temp.r('e_capataz_origem_alheia')->>'code');

-- o id da aprovação é lido como postgres (o vaqueiro não enxerga a linha pela RLS)
SELECT set_config('t.aprov_a1', (SELECT id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'ta1'), true);
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a2_vaqueiro', responder_aprovacao_transferencia(current_setting('t.aprov_a1')::uuid, 'aprovada', NULL, NULL, NULL));
RESET ROLE;
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a2_solicitante', responder_aprovacao_transferencia(current_setting('t.aprov_a1')::uuid, 'aprovada', NULL, :'f2', NULL));
RESET ROLE;
SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a3', responder_aprovacao_transferencia(current_setting('t.aprov_a1')::uuid, 'aprovada', 'ok', NULL, NULL));
RESET ROLE;

SELECT pg_temp.confere('vaqueiro não responde aprovação',         'PERMISSAO_NEGADA', pg_temp.r('a2_vaqueiro')->>'code');
SELECT pg_temp.confere('solicitante não aprova a própria (p_respondido_por ignorado)', 'PERMISSAO_NEGADA', pg_temp.r('a2_solicitante')->>'code');
SELECT pg_temp.confere('A3 aprovação executa a transferência',    'TRANSFERENCIA_CONCLUIDA|concluida', (pg_temp.r('a3')->>'code') || '|' || (SELECT status FROM transferencias WHERE id = :'ta1'));
SELECT pg_temp.confere('A3 lote criado no destino e origem descontada', 'Lote P3=5 | Lote P3=10', pg_temp.pasto(:'q1') || ' | ' || pg_temp.pasto(:'p3'));
SELECT pg_temp.confere('A3 respondido_por = quem respondeu',      :'f2', (SELECT respondido_por::text FROM transferencias_aprovacoes WHERE transferencia_id = :'ta1'));

-- A4: aprovação com quantidade insuficiente vira falha
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a4', pg_temp.tr(:'ta4', :'p3', 'parcial', 8, jsonb_build_array(pg_temp.d(:'q2', 8)), :'farm_a'));
RESET ROLE;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a4_ajuste', ajustar_quantidade_lote(:'l3', 4, 'contagem'));
RESET ROLE;
SELECT set_config('t.aprov_a4', (SELECT id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'ta4'), true);
SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a4_aprova', responder_aprovacao_transferencia(current_setting('t.aprov_a4')::uuid, 'aprovada', NULL, NULL, NULL));
RESET ROLE;

SELECT pg_temp.confere('A4 aprovação sem animais suficientes',    'false|QUANTIDADE_INSUFICIENTE', (pg_temp.r('a4_aprova')->>'success') || '|' || (pg_temp.r('a4_aprova')->>'code'));
SELECT pg_temp.confere('A4 transferência vira falha com mensagem', 'falha|true',
  (SELECT status || '|' || (erro_mensagem IS NOT NULL)::text FROM transferencias WHERE id = :'ta4'));
SELECT pg_temp.confere('A4 nada se moveu',                        'Lote P3=4 | vazio', pg_temp.pasto(:'p3') || ' | ' || pg_temp.pasto(:'q2'));
SELECT pg_temp.confere('A4 solicitante avisado',                  '1', (SELECT count(*)::text FROM notificacoes WHERE usuario_id = :'f1' AND tipo = 'transferencia_cancelada'));

-- Volta L3 para 10
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT ajustar_quantidade_lote(:'l3', 10, 'contagem');
RESET ROLE;

-- A5: capataz p/ outro retiro SEM destinos (só p_retiro_destino_id) → aprovação;
--     o capataz do destino escolhe os pastos em p_destinos_alocados
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a5', pg_temp.tr(:'ta5', :'p3', 'parcial', 4, '[]'::jsonb, :'farm_a', :'r2'));
SELECT pg_temp.guarda('a5_mesmo_retiro', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 4, '[]'::jsonb, :'farm_a', :'r1'));
SELECT pg_temp.guarda('a5_sem_nada', pg_temp.tr(gen_random_uuid(), :'p3', 'parcial', 4, NULL, :'farm_a', NULL));
RESET ROLE;
SELECT set_config('t.aprov_a5', (SELECT id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'ta5'), true);
SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a5_sem_alocacao', responder_aprovacao_transferencia(current_setting('t.aprov_a5')::uuid, 'aprovada', NULL, NULL, NULL));
RESET ROLE;
SELECT set_config('t.a5_status_apos_recusa', (SELECT status FROM transferencias_aprovacoes WHERE id = current_setting('t.aprov_a5')::uuid), true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a5_alocacao_errada', responder_aprovacao_transferencia(current_setting('t.aprov_a5')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'q3', 3))));
SELECT pg_temp.guarda('a5_aprova', responder_aprovacao_transferencia(current_setting('t.aprov_a5')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'q3', 4, 'Vindo do R1'))));
RESET ROLE;

SELECT pg_temp.confere('A5 sem destinos + retiro destino → aguardando', 'TRANSFERENCIA_AGUARDANDO_APROVACAO|1',
  (pg_temp.r('a5')->>'code') || '|' || (SELECT count(*) FROM transferencias_aprovacoes WHERE transferencia_id = :'ta5')::text);
SELECT pg_temp.confere('A5 sem destinos no próprio retiro',       'DESTINOS_NAO_FORNECIDOS', pg_temp.r('a5_mesmo_retiro')->>'code');
SELECT pg_temp.confere('A5 sem destinos e sem retiro',            'DESTINOS_NAO_FORNECIDOS', pg_temp.r('a5_sem_nada')->>'code');
SELECT pg_temp.confere('A5 aprovar sem alocar é recusado',        'DESTINOS_NAO_FORNECIDOS|pendente',
  (pg_temp.r('a5_sem_alocacao')->>'code') || '|' || current_setting('t.a5_status_apos_recusa'));
SELECT pg_temp.confere('A5 alocação com soma errada',             'ALOCACAO_INVALIDA', pg_temp.r('a5_alocacao_errada')->>'code');
SELECT pg_temp.confere('A5 aprovação com alocação e nome_lote',   'TRANSFERENCIA_CONCLUIDA|Vindo do R1=4|Lote P3=6',
  (pg_temp.r('a5_aprova')->>'code') || '|' || pg_temp.pasto(:'q3') || '|' || pg_temp.pasto(:'p3'));

-- A6: rejeição
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a6', pg_temp.tr(:'ta6', :'p3', 'parcial', 2, jsonb_build_array(pg_temp.d(:'q4', 2)), :'farm_a'));
RESET ROLE;
SELECT set_config('t.aprov_a6', (SELECT id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'ta6'), true);
SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a6_rejeita', responder_aprovacao_transferencia(current_setting('t.aprov_a6')::uuid, 'rejeitada', 'sem pasto', NULL, NULL));
SELECT pg_temp.guarda('a6_de_novo', responder_aprovacao_transferencia(current_setting('t.aprov_a6')::uuid, 'aprovada', NULL, NULL, NULL));
RESET ROLE;
SELECT pg_temp.confere('A6 rejeição não move nada',               'TRANSFERENCIA_REJEITADA|rejeitada|Lote P3=6|Lote Q4=30',
  (pg_temp.r('a6_rejeita')->>'code') || '|' || (SELECT status FROM transferencias WHERE id = :'ta6') || '|' || pg_temp.pasto(:'p3') || '|' || pg_temp.pasto(:'q4'));
SELECT pg_temp.confere('A6 responder de novo',                    'APROVACAO_JA_RESPONDIDA', pg_temp.r('a6_de_novo')->>'code');

-- A7: capataz dentro do próprio retiro executa na hora
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('a7', pg_temp.tr(:'ta7', :'p3', 'parcial', 1, jsonb_build_array(pg_temp.d(:'p5', 1)), :'farm_a'));
RESET ROLE;
SELECT pg_temp.confere('A7 capataz no próprio retiro: imediata',  'TRANSFERENCIA_CONCLUIDA|Novilhas X=6|Lote P3=5',
  (pg_temp.r('a7')->>'code') || '|' || pg_temp.pasto(:'p5') || '|' || pg_temp.pasto(:'p3'));

-- ═══ Reverter ════════════════════════════════════════════════════════════════
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rv_capataz', reverter_transferencia(:'t2'));
RESET ROLE;

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
-- T1 (movido) com P1 ocupado pelo lote movido na T6
SELECT pg_temp.guarda('rv_t1_ocupado', reverter_transferencia(:'t1'));
RESET ROLE;
SELECT pg_temp.confere('reverter: só admin',                      'PERMISSAO_NEGADA', pg_temp.r('rv_capataz')->>'code');
-- (0039: o lote ganhou 10 animais na T5 depois de movido, então a recusa agora é LOTE_MOVIDO_ALTERADO)
SELECT pg_temp.confere('reverter movido que mudou depois (0039)', 'LOTE_MOVIDO_ALTERADO|ativo|P2|Recria A|60',
  (pg_temp.r('rv_t1_ocupado')->>'code') || '|' || pg_temp.lote(:'l1'));

-- T6 (movido, renomeado): primeiro com intruso em P9, depois sem
INSERT INTO lots (id, farm_id, name, pasture_id, animal_count) VALUES (:'intruso', :'farm_a', 'Intruso', :'p9', 1);
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rv_t6_ocupado', reverter_transferencia(:'t6'));
RESET ROLE;
SELECT set_config('t.l9_apos_recusa', pg_temp.lote(:'l9'), true);
DELETE FROM lots WHERE id = :'intruso';
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rv_t6', reverter_transferencia(:'t6'));
-- T5 (criado + somado, origem arquivada)
SELECT pg_temp.guarda('rv_t5', reverter_transferencia(:'t5'));
RESET ROLE;
SELECT set_config('t.p2_apos_rv_t5', pg_temp.pasto(:'p2'), true);
SET LOCAL ROLE authenticated;
-- T1 agora com P1 livre
SELECT pg_temp.guarda('rv_t1', reverter_transferencia(:'t1'));
-- T2 (criado)
SELECT pg_temp.guarda('rv_t2', reverter_transferencia(:'t2'));
SELECT pg_temp.guarda('rv_t2_de_novo', reverter_transferencia(:'t2'));
-- T4 (somado) com o destino sem animais suficientes: tudo ou nada
SELECT ajustar_quantidade_lote(:'l6', 3, 'contagem');
SELECT pg_temp.guarda('rv_t4', reverter_transferencia(:'t4'));
RESET ROLE;

SELECT pg_temp.confere('reverter movido: origem ocupada (2)',     'PASTO_ORIGEM_OCUPADO|ativo|P1|Renomeado|8',
  (pg_temp.r('rv_t6_ocupado')->>'code') || '|' || current_setting('t.l9_apos_recusa'));
SELECT pg_temp.confere('reverter movido: volta ao pasto e ao nome', 'TRANSFERENCIA_DESFEITA|ativo|P9|Lote P9|8',
  (pg_temp.r('rv_t6')->>'code') || '|' || pg_temp.lote(:'l9'));
SELECT pg_temp.confere('reverter T5: somado subtrai',             'TRANSFERENCIA_DESFEITA|Recria A=50', (pg_temp.r('rv_t5')->>'code') || '|' || current_setting('t.p2_apos_rv_t5'));
SELECT pg_temp.confere('reverter T5: criado zerado é arquivado',  'vazio|arquivado',
  pg_temp.pasto(:'p8') || '|' || (SELECT CASE WHEN arquivado_em IS NULL THEN 'ativo' ELSE 'arquivado' END FROM lots WHERE pasture_id = :'p8'));
SELECT pg_temp.confere('reverter T5: origem desarquivada com os animais', 'ativo|P7|Lote P7|20', pg_temp.lote(:'l7'));
SELECT pg_temp.confere('reverter T1: lote volta para P1',         'TRANSFERENCIA_DESFEITA|ativo|P1|Recria A|50|vazio',
  (pg_temp.r('rv_t1')->>'code') || '|' || pg_temp.lote(:'l1') || '|' || pg_temp.pasto(:'p2'));
SELECT pg_temp.confere('reverter T2: criado arquivado, origem recebe', 'TRANSFERENCIA_DESFEITA|vazio|Lote P3=20',
  (pg_temp.r('rv_t2')->>'code') || '|' || pg_temp.pasto(:'p4') || '|' || pg_temp.pasto(:'p3'));
SELECT pg_temp.confere('reverter de novo',                        'JA_DESFEITA', pg_temp.r('rv_t2_de_novo')->>'code');
SELECT pg_temp.confere('reverter somado sem animais: nada muda',  'QUANTIDADE_DESTINO|Lote P6=3|Lote P3=20|false',
  (pg_temp.r('rv_t4')->>'code') || '|' || pg_temp.pasto(:'p6') || '|' || pg_temp.pasto(:'p3') || '|' ||
  (SELECT (reverted_at IS NOT NULL)::text FROM transferencias WHERE id = :'t4'));

-- ═══ Lote ativo com 0 animais recebe soma; retiro sem capataz → admin aprova ═
\set p10 'd1000000-0000-0000-0000-000000000010'
\set r3 'e3000000-0000-0000-0000-000000000001'
\set q9 'd3000000-0000-0000-0000-000000000009'
\set tz '70000000-0000-0000-0000-0000000000b1'
\set tsc '70000000-0000-0000-0000-0000000000b2'
INSERT INTO pastures (id, retiro_id, name) VALUES (:'p10', :'r1', 'P10');
INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (:'farm_a', 'Zerado P10', :'p10', 0);
INSERT INTO retiros (id, farm_id, name) VALUES (:'r3', :'farm_a', 'Retiro sem capataz');
INSERT INTO pastures (id, retiro_id, name) VALUES (:'q9', :'r3', 'Q9');

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('listar_p10', (SELECT to_jsonb(x) FROM listar_pastures_disponiveis(:'farm_a') x WHERE x.id = :'p10'));
SELECT pg_temp.guarda('tz', pg_temp.tr(:'tz', :'p3', 'parcial', 2, jsonb_build_array(pg_temp.d(:'p10', 2, 'Não usar')), :'farm_a'));
RESET ROLE;
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('tsc', pg_temp.tr(:'tsc', :'p3', 'parcial', 1, jsonb_build_array(pg_temp.d(:'q9', 1)), :'farm_a'));
RESET ROLE;
SELECT set_config('t.aprov_sc', (SELECT id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'tsc'), true);
SELECT set_config('t.aprov_sc_quem', (SELECT capataz_id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'tsc'), true);
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('tsc_aprova', responder_aprovacao_transferencia(current_setting('t.aprov_sc')::uuid, 'aprovada', NULL, NULL, NULL));
RESET ROLE;

SELECT pg_temp.confere('listar mostra lote ativo com 0 animais',  'Zerado P10|0', (pg_temp.r('listar_p10')->>'lote_nome') || '|' || (pg_temp.r('listar_p10')->>'lote_quantidade'));
SELECT pg_temp.confere('lote ativo com 0 animais recebe a soma',  'TRANSFERENCIA_CONCLUIDA|somado|Zerado P10=2',
  (pg_temp.r('tz')->>'code') || '|' || pg_temp.acao(:'tz', 0) || '|' || pg_temp.pasto(:'p10'));
SELECT pg_temp.confere('retiro sem capataz: pedido vai ao admin', 'TRANSFERENCIA_AGUARDANDO_APROVACAO|' || :'a1',
  (pg_temp.r('tsc')->>'code') || '|' || current_setting('t.aprov_sc_quem'));
SELECT pg_temp.confere('admin aprova e executa',                  'TRANSFERENCIA_CONCLUIDA|Lote P3=1',
  (pg_temp.r('tsc_aprova')->>'code') || '|' || pg_temp.pasto(:'q9'));

-- ═══ Vínculo velho de não-capataz não conta; corrida no índice ao aprovar ════
\set r4 'e4000000-0000-0000-0000-000000000001'
\set q8 'd4000000-0000-0000-0000-000000000008'
\set tv1 '70000000-0000-0000-0000-0000000000c1'
\set tv2 '70000000-0000-0000-0000-0000000000c2'
INSERT INTO retiros (id, farm_id, name) VALUES (:'r4', :'farm_a', 'Retiro 4');
INSERT INTO pastures (id, retiro_id, name) VALUES (:'q8', :'r4', 'Q8');
-- o vaqueiro c1 e o admin b1 (outra fazenda) têm vínculo com o R4, mas não são capatazes válidos
INSERT INTO retiro_capatazes (profile_id, retiro_id) VALUES (:'c1', :'r4'), (:'b1', :'r4');

SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('tv1', pg_temp.tr(:'tv1', :'p3', 'parcial', 1, '[]'::jsonb, :'farm_a', :'r4'));
RESET ROLE;
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('tv2', pg_temp.tr(:'tv2', :'p3', 'parcial', 1, jsonb_build_array(pg_temp.d(:'q8', 1)), :'farm_a'));
RESET ROLE;
SELECT set_config('t.aprov_tv1', (SELECT id::text FROM transferencias_aprovacoes WHERE transferencia_id = :'tv1'), true);
SELECT set_config('t.aprov_tv1_quem', (SELECT string_agg(capataz_id::text, ',') FROM transferencias_aprovacoes WHERE transferencia_id = :'tv1'), true);
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('tv1_vaqueiro_vinculado', responder_aprovacao_transferencia(current_setting('t.aprov_tv1')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'q8', 1))));
RESET ROLE;
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('tv1_admin_b_vinculado', responder_aprovacao_transferencia(current_setting('t.aprov_tv1')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'q8', 1))));
RESET ROLE;

-- Corrida: ao criar o lote no destino, "outra sessão" já ocupou o pasto (trigger simula)
CREATE FUNCTION public.teste_corrida() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (NEW.farm_id, 'Outra sessão', NEW.pasture_id, 1);
  RETURN NEW;
END $$;
CREATE TRIGGER teste_corrida BEFORE INSERT ON lots FOR EACH ROW WHEN (NEW.name = 'Corrida') EXECUTE FUNCTION public.teste_corrida();

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('tv1_corrida', responder_aprovacao_transferencia(current_setting('t.aprov_tv1')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'q8', 1, 'Corrida'))));
RESET ROLE;
SELECT set_config('t.tv1_apos_corrida',
  (SELECT a.status || '|' || t.status || '|' || jsonb_array_length(t.destinos) || '|' || pg_temp.pasto(:'q8') || '|' || pg_temp.pasto(:'p3')
   FROM transferencias_aprovacoes a JOIN transferencias t ON t.id = a.transferencia_id WHERE a.id = current_setting('t.aprov_tv1')::uuid), true);
DROP TRIGGER teste_corrida ON lots;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('tv1_aprova', responder_aprovacao_transferencia(current_setting('t.aprov_tv1')::uuid, 'aprovada', NULL, NULL,
  jsonb_build_array(pg_temp.d(:'q8', 1, 'Corrida'))));
RESET ROLE;

SELECT pg_temp.confere('vínculo de vaqueiro/outra fazenda não vira aprovador: vai ao admin', 'TRANSFERENCIA_AGUARDANDO_APROVACAO|' || :'a1',
  (pg_temp.r('tv1')->>'code') || '|' || current_setting('t.aprov_tv1_quem'));
SELECT pg_temp.confere('vaqueiro com vínculo velho precisa de aprovação', 'TRANSFERENCIA_AGUARDANDO_APROVACAO', pg_temp.r('tv2')->>'code');
SELECT pg_temp.confere('vaqueiro com vínculo não responde',       'PERMISSAO_NEGADA', pg_temp.r('tv1_vaqueiro_vinculado')->>'code');
SELECT pg_temp.confere('admin de outra fazenda com vínculo não responde', 'PERMISSAO_NEGADA', pg_temp.r('tv1_admin_b_vinculado')->>'code');
SELECT pg_temp.confere('corrida no índice: CONFLITO_TENTE_NOVAMENTE', 'false|CONFLITO_TENTE_NOVAMENTE',
  (pg_temp.r('tv1_corrida')->>'success') || '|' || (pg_temp.r('tv1_corrida')->>'code'));
SELECT pg_temp.confere('corrida: nada gravado, aprovação pendente', 'pendente|aguardando_aprovacao|0|vazio|Lote P3=17',
  current_setting('t.tv1_apos_corrida'));
SELECT pg_temp.confere('depois da corrida, aprovar de novo conclui', 'TRANSFERENCIA_CONCLUIDA|Corrida=1|Lote P3=16',
  (pg_temp.r('tv1_aprova')->>'code') || '|' || pg_temp.pasto(:'q8') || '|' || pg_temp.pasto(:'p3'));

-- ═══ Regras do índice e privilégios ══════════════════════════════════════════
SELECT pg_temp.confere('índice: 2º lote ativo no pasto é recusado', '23505',
  pg_temp.tenta(format('INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (%L, %L, %L, 1)', :'farm_a', 'Dup', :'p3')));
SELECT pg_temp.confere('índice: nome lots_um_ativo_por_pasto',    'true', (to_regclass('public.lots_um_ativo_por_pasto') IS NOT NULL)::text);
SELECT pg_temp.confere('anon não executa executar_transferencia', 'false',
  has_function_privilege('anon', 'public.executar_transferencia(uuid,uuid,text,integer,jsonb,uuid,text,uuid,text,text,uuid,text,uuid)', 'EXECUTE')::text);
SELECT pg_temp.confere('logado executa executar_transferencia',   'true',
  has_function_privilege('authenticated', 'public.executar_transferencia(uuid,uuid,text,integer,jsonb,uuid,text,uuid,text,text,uuid,text,uuid)', 'EXECUTE')::text);
SELECT pg_temp.confere('_aplicar_transferencia fechada a clientes', 'false|false',
  has_function_privilege('authenticated', 'public._aplicar_transferencia(uuid)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public._aplicar_transferencia(uuid)', 'EXECUTE')::text);
SELECT pg_temp.confere('assinatura antiga (12 parâmetros) removida', 'true',
  (to_regprocedure('public.executar_transferencia(uuid,uuid,text,integer,jsonb,uuid,text,uuid,text,text,uuid,text)') IS NULL)::text);
SELECT pg_temp.confere('solicitar_transferencia removida',        'true',
  (NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'solicitar_transferencia'))::text);

\ir replica_local/fim.sql
