-- Teste de banco: RPC pacote_de_campo (0040 + 0041). Réplica local, ROLLBACK no fim.
--
-- Cenários: admin recebe todos os conjuntos (arrays, lotes arquivados, nascimentos
-- com details); outra fazenda / sem fazenda → PERMISSAO_NEGADA; capataz só recebe
-- o retiro dele; anon sem EXECUTE; sem JWT → NAO_AUTENTICADO; janela de 60 dias
-- das distribuições; usuário de outra fazenda nunca vê linhas da A.
-- 0041: insumos, fórmulas, batidas (365 dias) com os insumos delas e movimentos
-- de estoque (90 dias), da fazenda inteira para qualquer papel.

BEGIN;
\ir replica_local/fixtures.sql

-- ─── Dados do teste (como postgres) ─────────────────────────────────────────
\set l_p1  '10a00000-0000-0000-0000-000000000001'
\set l_q1  '10a00000-0000-0000-0000-000000000002'
\set l_arq '10a00000-0000-0000-0000-000000000003'
\set l_b   '10b00000-0000-0000-0000-000000000001'
\set d_59  '20a00000-0000-0000-0000-000000000001'
\set d_61  '20a00000-0000-0000-0000-000000000002'
\set d_q1  '20a00000-0000-0000-0000-000000000003'
\set d_b   '20b00000-0000-0000-0000-000000000001'
\set n_det '30a00000-0000-0000-0000-000000000001'
\set n_sem '30a00000-0000-0000-0000-000000000002'
\set n_b   '30b00000-0000-0000-0000-000000000001'
\set m_a   '40a00000-0000-0000-0000-000000000001'
\set m_ant '40a00000-0000-0000-0000-000000000002'
\set m_b   '40b00000-0000-0000-0000-000000000001'
\set t_p1  '50a00000-0000-0000-0000-000000000001'
\set t_q1  '50a00000-0000-0000-0000-000000000002'
\set t_b   '50b00000-0000-0000-0000-000000000001'
\set f3    'aaaaaaaa-0000-0000-0000-000000000009'
\set fo_a  '60a00000-0000-0000-0000-000000000001'
\set fo_b  '60b00000-0000-0000-0000-000000000001'
\set bt_a  '70a00000-0000-0000-0000-000000000001'
\set bt_ant '70a00000-0000-0000-0000-000000000002'
\set bt_b  '70b00000-0000-0000-0000-000000000001'
\set bi_a  '80a00000-0000-0000-0000-000000000001'
\set bi_a2 '80a00000-0000-0000-0000-000000000002'
\set bi_ant '80a00000-0000-0000-0000-000000000003'
\set bi_b  '80b00000-0000-0000-0000-000000000001'
\set mv_a  '90a00000-0000-0000-0000-000000000001'
\set mv_ant '90a00000-0000-0000-0000-000000000002'
\set mv_b  '90b00000-0000-0000-0000-000000000001'

-- Capataz sem vínculo nenhum
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES (:'f3', 'f3@teste', now(), '{"full_name":"Capataz sem retiro"}');
UPDATE profiles SET farm_id = :'farm_a', role = 'foreman' WHERE id = :'f3';

INSERT INTO lots (id, farm_id, name, pasture_id, animal_count) VALUES
  (:'l_p1', :'farm_a', 'Lote P1', :'p1', 10),
  (:'l_q1', :'farm_a', 'Lote Q1', :'q1', 20),
  (:'l_b',  :'farm_b', 'Lote B',  :'pb1', 30);
INSERT INTO lots (id, farm_id, name, pasture_id, animal_count, arquivado_em, motivo_arquivamento) VALUES
  (:'l_arq', :'farm_a', 'Lote arquivado', :'p2', 0, now() - interval '3 days', 'teste');

INSERT INTO distributions (id, lot_id, amount_delivered_kg, delivery_date) VALUES
  (:'d_59', :'l_p1', 50, now() - interval '59 days'),
  (:'d_61', :'l_p1', 50, now() - interval '61 days'),
  (:'d_q1', :'l_q1', 50, now() - interval '1 day'),
  (:'d_b',  :'l_b',  50, now() - interval '1 day');

INSERT INTO births (id, farm_id, lot_id, pasture_id, birth_date, quantity, registered_by, registered_by_name) VALUES
  (:'n_det', :'farm_a', :'l_p1', :'p1', current_date - 10, 3, :'a1', 'Admin A'),
  (:'n_sem', :'farm_a', :'l_q1', :'q1', current_date - 20, 1, :'a1', 'Admin A'),
  (:'n_b',   :'farm_b', :'l_b',  :'pb1', current_date - 5, 1, :'b1', 'Admin B');
INSERT INTO birth_details (birth_id, breed_id, sex, quantity) VALUES
  (:'n_det', :'br1', 'macho', 2), (:'n_det', :'br2', 'femea', 1), (:'n_b', :'brb', 'macho', 1);

INSERT INTO mortes (id, farm_id, lot_id, quantity, death_date, cause, registered_by, registered_by_name) VALUES
  (:'m_a',   :'farm_a', :'l_p1', 1, current_date - 30,  'doença', :'a1', 'Admin A'),
  (:'m_ant', :'farm_a', :'l_p1', 1, current_date - 400, 'doença', :'a1', 'Admin A'),
  (:'m_b',   :'farm_b', :'l_b',  1, current_date - 30,  'doença', :'b1', 'Admin B');

INSERT INTO transferencias (id, farm_id, pasture_origem_id, tipo, quantidade_total, destinos, usuario_id, usuario_nome, status) VALUES
  (:'t_p1', :'farm_a', :'p1', 'parcial', 1, jsonb_build_array(jsonb_build_object('pasture_destino_id', :'p3'::text, 'quantidade', 1)), :'a1', 'Admin A', 'concluida'),
  (:'t_q1', :'farm_a', :'q1', 'parcial', 1, jsonb_build_array(jsonb_build_object('pasture_destino_id', :'q2'::text, 'quantidade', 1)), :'a1', 'Admin A', 'concluida'),
  (:'t_b',  :'farm_b', :'pb1', 'total',  1, '[]'::jsonb, :'b1', 'Admin B', 'concluida');

INSERT INTO pasture_assessments (farm_id, pasture_id, profile_id, month, year) VALUES
  (:'farm_a', :'p1', :'a1', 1, 2026), (:'farm_b', :'pb1', :'b1', 1, 2026);
INSERT INTO confinement_data (farm_id, retiro_id, year, month) VALUES
  (:'farm_a', :'r1', 2026, 1), (:'farm_b', :'rb', 2026, 1);
INSERT INTO replacement_data (farm_id, retiro_id, year, month) VALUES
  (:'farm_a', :'r1', 2026, 1), (:'farm_b', :'rb', 2026, 1);

-- Fabricação e estoque (0041)
INSERT INTO supplement_formulas (id, supplement_id, ingredient_id, grams_per_head_day, inclusion_pct) VALUES
  (:'fo_a', :'sup_a', :'i1', 80, 80), (:'fo_b', :'sup_b', :'ib', 100, 100);
INSERT INTO supplement_batches (id, farm_id, supplement_id, batch_name, batch_date) VALUES
  (:'bt_a',   :'farm_a', :'sup_a', 'Batida recente', current_date - 10),
  (:'bt_ant', :'farm_a', :'sup_a', 'Batida antiga',  current_date - 400),
  (:'bt_b',   :'farm_b', :'sup_b', 'Batida B',       current_date - 10);
INSERT INTO supplement_batch_ingredients (id, batch_id, ingredient_id, quantity_used) VALUES
  (:'bi_a', :'bt_a', :'i1', 100), (:'bi_a2', :'bt_a', :'i2', 20),
  (:'bi_ant', :'bt_ant', :'i1', 50), (:'bi_b', :'bt_b', :'ib', 100);
INSERT INTO estoque_movimentos (id, farm_id, ingredient_id, tipo, quantidade, saldo_apos, batch_id, created_at) VALUES
  (:'mv_a',   :'farm_a', :'i1', 'batida',  -100, 900,  :'bt_a', now() - interval '10 days'),
  (:'mv_ant', :'farm_a', :'i1', 'entrada',  500, 1000, NULL,    now() - interval '100 days'),
  (:'mv_b',   :'farm_b', :'ib', 'batida',  -100, 900,  :'bt_b', now() - interval '10 days');

-- ─── Utilitários deste teste ────────────────────────────────────────────────
-- Roda um SQL e devolve 'ok' ou 'SQLSTATE|HINT' do erro
CREATE FUNCTION pg_temp.erro(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_state text; v_hint text;
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  GET STACKED DIAGNOSTICS v_state = RETURNED_SQLSTATE, v_hint = PG_EXCEPTION_HINT;
  RETURN v_state || '|' || coalesce(v_hint, '');
END $$;

-- ids de um conjunto do pacote, ordenados: "id1,id2"
CREATE FUNCTION pg_temp.ids(p jsonb, p_conjunto text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(e->>'id', ',' ORDER BY e->>'id'), '') FROM jsonb_array_elements(p->p_conjunto) e
$$;

-- Tem o id no conjunto?
CREATE FUNCTION pg_temp.tem(p jsonb, p_conjunto text, p_id text) RETURNS text LANGUAGE sql AS $$
  SELECT (EXISTS (SELECT 1 FROM jsonb_array_elements(p->p_conjunto) e WHERE e->>'id' = p_id))::text
$$;

CREATE FUNCTION pg_temp.qtd(p jsonb, p_conjunto text) RETURNS text LANGUAGE sql AS $$
  SELECT jsonb_array_length(p->p_conjunto)::text
$$;

CREATE TEMP TABLE conjuntos (nome text) ON COMMIT DROP;
INSERT INTO conjuntos VALUES ('farms'), ('lots'), ('pastures'), ('retiros'), ('supplements'), ('breeds'),
  ('profiles'), ('retiro_capatazes'), ('distribuicoes'), ('mortes'), ('nascimentos'), ('transferencias'),
  ('pastos_disponiveis'), ('pasture_assessments'), ('confinement_data'), ('replacement_data'),
  ('supplement_ingredients'), ('supplement_formulas'), ('supplement_batches'),
  ('supplement_batch_ingredients'), ('estoque_movimentos');

-- ─── Chamadas ───────────────────────────────────────────────────────────────
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'a1');
SELECT pg_temp.guarda('admin', pacote_de_campo(:'farm_a'));
SELECT pg_temp.guarda('admin_fazenda_b', to_jsonb(pg_temp.erro(format('SELECT pacote_de_campo(%L)', :'farm_b'))));
SELECT pg_temp.guarda('admin_nulo', to_jsonb(pg_temp.erro('SELECT pacote_de_campo(NULL)')));
SELECT pg_temp.como(:'k1');
SELECT pg_temp.guarda('controller', pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'c1');
SELECT pg_temp.guarda('vaqueiro', pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'f1');
SELECT pg_temp.guarda('capataz1', pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'f2');
SELECT pg_temp.guarda('capataz2', pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'f3');
SELECT pg_temp.guarda('capataz_sem_retiro', pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'n1');
SELECT pg_temp.guarda('sem_fazenda', to_jsonb(pg_temp.erro(format('SELECT pacote_de_campo(%L)', :'farm_a'))));
SELECT pg_temp.como(:'b1');
SELECT pg_temp.guarda('admin_b', pacote_de_campo(:'farm_b'));
SELECT pg_temp.guarda('admin_b_pede_a', to_jsonb(pg_temp.erro(format('SELECT pacote_de_campo(%L)', :'farm_a'))));
-- Sem "sub" no JWT: auth.uid() nulo
SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SELECT pg_temp.guarda('sem_sessao', to_jsonb(pg_temp.erro(format('SELECT pacote_de_campo(%L)', :'farm_a'))));
RESET ROLE;

SELECT set_config('request.jwt.claims', '', true);
SET LOCAL ROLE anon;
SELECT pg_temp.guarda('anon', to_jsonb(pg_temp.erro(format('SELECT pacote_de_campo(%L)', :'farm_a'))));
RESET ROLE;

-- ─── 1. Admin da fazenda A ──────────────────────────────────────────────────
SELECT pg_temp.confere('1. admin: os 21 conjuntos vêm como array', '21',
  (SELECT count(*)::text FROM conjuntos WHERE jsonb_typeof(pg_temp.r('admin')->nome) = 'array'));
SELECT pg_temp.confere('1. admin: versao, user_id e farm_id', '1|' || :'a1' || '|' || :'farm_a',
  (pg_temp.r('admin')->>'versao') || '|' || (pg_temp.r('admin')->>'user_id') || '|' || (pg_temp.r('admin')->>'farm_id'));
SELECT pg_temp.confere('1. admin: gerado_em e as 6 janelas preenchidos', 'true|6',
  ((pg_temp.r('admin')->>'gerado_em') IS NOT NULL)::text || '|' ||
  (SELECT count(*)::text FROM jsonb_each(pg_temp.r('admin')->'janelas') j
    WHERE j.key IN ('distribuicoes_desde','mortes_desde','nascimentos_desde','transferencias_desde',
                    'batidas_desde','estoque_movimentos_desde') AND jsonb_typeof(j.value) = 'string'));
SELECT pg_temp.confere('1. admin: perfil', 'admin|' || :'farm_a' || '|Admin A|[]',
  (pg_temp.r('admin')#>>'{perfil,role}') || '|' || (pg_temp.r('admin')#>>'{perfil,farm_id}') || '|' ||
  (pg_temp.r('admin')#>>'{perfil,full_name}') || '|' || (pg_temp.r('admin')#>>'{perfil,retiro_ids}'));
SELECT pg_temp.confere('1. admin: lotes (inclui o arquivado)', :'l_p1' || ',' || :'l_q1' || ',' || :'l_arq',
  pg_temp.ids(pg_temp.r('admin'), 'lots'));
SELECT pg_temp.confere('1. admin: lote arquivado vem com arquivado_em', 'true',
  (SELECT (e->>'arquivado_em' IS NOT NULL)::text FROM jsonb_array_elements(pg_temp.r('admin')->'lots') e WHERE e->>'id' = :'l_arq'));
SELECT pg_temp.confere('1. admin: farms só a fazenda A', :'farm_a', pg_temp.ids(pg_temp.r('admin'), 'farms'));
SELECT pg_temp.confere('1. admin: pastos, retiros, suplementos, raças', '13|2|1|2',
  pg_temp.qtd(pg_temp.r('admin'), 'pastures') || '|' || pg_temp.qtd(pg_temp.r('admin'), 'retiros') || '|' ||
  pg_temp.qtd(pg_temp.r('admin'), 'supplements') || '|' || pg_temp.qtd(pg_temp.r('admin'), 'breeds'));
SELECT pg_temp.confere('1. admin: equipe (7 da fazenda A, só 5 colunas)', '7|created_at,farm_id,full_name,id,role',
  pg_temp.qtd(pg_temp.r('admin'), 'profiles') || '|' ||
  (SELECT string_agg(k, ',' ORDER BY k) FROM jsonb_object_keys(pg_temp.r('admin')->'profiles'->0) k));
SELECT pg_temp.confere('1. admin: vínculos de capataz', '2', pg_temp.qtd(pg_temp.r('admin'), 'retiro_capatazes'));
SELECT pg_temp.confere('1. admin: nascimento com 2 details e outro com details []', '2|[]',
  (SELECT jsonb_array_length(e->'details')::text FROM jsonb_array_elements(pg_temp.r('admin')->'nascimentos') e WHERE e->>'id' = :'n_det')
  || '|' ||
  (SELECT (e->'details')::text FROM jsonb_array_elements(pg_temp.r('admin')->'nascimentos') e WHERE e->>'id' = :'n_sem'));
SELECT pg_temp.confere('1. admin: details são linhas de birth_details', 'true',
  (SELECT bool_and(d ? 'breed_id' AND d ? 'sex' AND d ? 'quantity' AND d->>'birth_id' = :'n_det')::text
   FROM jsonb_array_elements(pg_temp.r('admin')->'nascimentos') e, jsonb_array_elements(e->'details') d
   WHERE e->>'id' = :'n_det'));
SELECT pg_temp.confere('1. admin: mortes (a de 400 dias fica de fora)', :'m_a', pg_temp.ids(pg_temp.r('admin'), 'mortes'));
SELECT pg_temp.confere('1. admin: transferências', :'t_p1' || ',' || :'t_q1', pg_temp.ids(pg_temp.r('admin'), 'transferencias'));
SELECT pg_temp.confere('1. admin: pastos_disponiveis (13, com lote_nome)', '13|Lote P1',
  pg_temp.qtd(pg_temp.r('admin'), 'pastos_disponiveis') || '|' ||
  (SELECT e->>'lote_nome' FROM jsonb_array_elements(pg_temp.r('admin')->'pastos_disponiveis') e WHERE e->>'id' = :'p1'));
SELECT pg_temp.confere('1. admin: avaliações, confinamento, reposição', '1|1|1',
  pg_temp.qtd(pg_temp.r('admin'), 'pasture_assessments') || '|' || pg_temp.qtd(pg_temp.r('admin'), 'confinement_data') || '|' ||
  pg_temp.qtd(pg_temp.r('admin'), 'replacement_data'));
SELECT pg_temp.confere('1. controller e vaqueiro: veem todos os lotes e distribuições', '3|2|3|2',
  pg_temp.qtd(pg_temp.r('controller'), 'lots') || '|' || pg_temp.qtd(pg_temp.r('controller'), 'distribuicoes') || '|' ||
  pg_temp.qtd(pg_temp.r('vaqueiro'), 'lots') || '|' || pg_temp.qtd(pg_temp.r('vaqueiro'), 'distribuicoes'));
-- transferencias_select_policy: só admin/controller veem as dos outros
SELECT pg_temp.confere('1. vaqueiro: não vê transferências de outros; controller vê', '0|2',
  pg_temp.qtd(pg_temp.r('vaqueiro'), 'transferencias') || '|' || pg_temp.qtd(pg_temp.r('controller'), 'transferencias'));

-- ─── 2. Fazenda errada ──────────────────────────────────────────────────────
SELECT pg_temp.confere('2. admin A pede a fazenda B', 'P0001|PERMISSAO_NEGADA', pg_temp.r('admin_fazenda_b')#>>'{}');
SELECT pg_temp.confere('2. admin A pede fazenda nula', 'P0001|PERMISSAO_NEGADA', pg_temp.r('admin_nulo')#>>'{}');
SELECT pg_temp.confere('2. admin B pede a fazenda A', 'P0001|PERMISSAO_NEGADA', pg_temp.r('admin_b_pede_a')#>>'{}');
SELECT pg_temp.confere('2. perfil sem fazenda', 'P0001|PERMISSAO_NEGADA', pg_temp.r('sem_fazenda')#>>'{}');

-- ─── 3. Capataz ─────────────────────────────────────────────────────────────
SELECT pg_temp.confere('3. capataz R1: perfil.retiro_ids', '["' || :'r1' || '"]', pg_temp.r('capataz1')#>>'{perfil,retiro_ids}');
SELECT pg_temp.confere('3. capataz R1: lotes só do R1 (com o arquivado do P2)', :'l_p1' || ',' || :'l_arq',
  pg_temp.ids(pg_temp.r('capataz1'), 'lots'));
SELECT pg_temp.confere('3. capataz R1: pastos só do R1', '9|false',
  pg_temp.qtd(pg_temp.r('capataz1'), 'pastures') || '|' || pg_temp.tem(pg_temp.r('capataz1'), 'pastures', :'q1'));
SELECT pg_temp.confere('3. capataz R1: distribuições só do R1', :'d_59', pg_temp.ids(pg_temp.r('capataz1'), 'distribuicoes'));
SELECT pg_temp.confere('3. capataz R1: pastos_disponiveis só do R1', '9|false',
  pg_temp.qtd(pg_temp.r('capataz1'), 'pastos_disponiveis') || '|' ||
  (EXISTS (SELECT 1 FROM jsonb_array_elements(pg_temp.r('capataz1')->'pastos_disponiveis') e WHERE e->>'retiro_id' = :'r2'))::text);
SELECT pg_temp.confere('3. capataz R1: transferências só as que tocam o R1', :'t_p1', pg_temp.ids(pg_temp.r('capataz1'), 'transferencias'));
SELECT pg_temp.confere('3. capataz R1: retiros, suplementos, mortes e nascimentos da fazenda', '2|1|1|2',
  pg_temp.qtd(pg_temp.r('capataz1'), 'retiros') || '|' || pg_temp.qtd(pg_temp.r('capataz1'), 'supplements') || '|' ||
  pg_temp.qtd(pg_temp.r('capataz1'), 'mortes') || '|' || pg_temp.qtd(pg_temp.r('capataz1'), 'nascimentos'));
SELECT pg_temp.confere('3. capataz R2: recebe o R2 e não o R1', :'l_q1' || '|' || :'d_q1' || '|4|["' || :'r2' || '"]',
  pg_temp.ids(pg_temp.r('capataz2'), 'lots') || '|' || pg_temp.ids(pg_temp.r('capataz2'), 'distribuicoes') || '|' ||
  pg_temp.qtd(pg_temp.r('capataz2'), 'pastures') || '|' || (pg_temp.r('capataz2')#>>'{perfil,retiro_ids}'));
SELECT pg_temp.confere('3. capataz sem vínculo: nenhum lote, pasto ou distribuição', '0|0|0|0|[]',
  pg_temp.qtd(pg_temp.r('capataz_sem_retiro'), 'lots') || '|' || pg_temp.qtd(pg_temp.r('capataz_sem_retiro'), 'pastures') || '|' ||
  pg_temp.qtd(pg_temp.r('capataz_sem_retiro'), 'distribuicoes') || '|' || pg_temp.qtd(pg_temp.r('capataz_sem_retiro'), 'pastos_disponiveis') || '|' ||
  (pg_temp.r('capataz_sem_retiro')#>>'{perfil,retiro_ids}'));

-- ─── 4. anon ────────────────────────────────────────────────────────────────
SELECT pg_temp.confere('4. anon: permission denied (sem EXECUTE)', '42501|', pg_temp.r('anon')#>>'{}');
SELECT pg_temp.confere('4. privilégios: anon/PUBLIC não, authenticated sim', 'false|true',
  has_function_privilege('anon', 'public.pacote_de_campo(uuid)', 'EXECUTE')::text || '|' ||
  has_function_privilege('authenticated', 'public.pacote_de_campo(uuid)', 'EXECUTE')::text);

-- ─── 5. Sem sessão ──────────────────────────────────────────────────────────
SELECT pg_temp.confere('5. authenticated sem sub no JWT', 'P0001|NAO_AUTENTICADO', pg_temp.r('sem_sessao')#>>'{}');

-- ─── 6. Janela das distribuições ────────────────────────────────────────────
SELECT pg_temp.confere('6. distribuição de 59 dias entra, a de 61 fica de fora', 'true|false',
  pg_temp.tem(pg_temp.r('admin'), 'distribuicoes', :'d_59') || '|' || pg_temp.tem(pg_temp.r('admin'), 'distribuicoes', :'d_61'));

-- ─── 7. Outra fazenda ───────────────────────────────────────────────────────
SELECT pg_temp.confere('7. admin B recebe os dados da B', :'l_b' || '|' || :'d_b' || '|' || :'n_b' || '|' || :'m_b' || '|' || :'t_b' || '|1',
  pg_temp.ids(pg_temp.r('admin_b'), 'lots') || '|' || pg_temp.ids(pg_temp.r('admin_b'), 'distribuicoes') || '|' ||
  pg_temp.ids(pg_temp.r('admin_b'), 'nascimentos') || '|' || pg_temp.ids(pg_temp.r('admin_b'), 'mortes') || '|' ||
  pg_temp.ids(pg_temp.r('admin_b'), 'transferencias') || '|' || pg_temp.qtd(pg_temp.r('admin_b'), 'pastos_disponiveis'));
-- Nenhum id da fazenda A (fazenda, usuários, retiros, pastos, suplemento, raças,
-- ingredientes e as linhas criadas acima) aparece em lugar nenhum do pacote da B
SELECT pg_temp.confere('7. admin B: nenhuma linha da A em nenhum conjunto', '0',
  (SELECT count(*)::text FROM conjuntos c, jsonb_array_elements(pg_temp.r('admin_b')->c.nome) e
   WHERE e::text ~ '(fa000000|aaaaaaaa|e1000000|e2000000|d1000000|d2000000|5a000000|b1000000|11000000|[1-9]0a00000)-'));
SELECT pg_temp.confere('7. admin B: o pacote inteiro não cita a fazenda A', 'false',
  (pg_temp.r('admin_b')::text LIKE '%' || :'farm_a' || '%')::text);

-- ─── 9. Fabricação e estoque (0041) ─────────────────────────────────────────
SELECT pg_temp.confere('9. admin: insumos e fórmulas da fazenda, completos', :'i1' || ',' || :'i2' || '|' || :'fo_a',
  pg_temp.ids(pg_temp.r('admin'), 'supplement_ingredients') || '|' || pg_temp.ids(pg_temp.r('admin'), 'supplement_formulas'));
SELECT pg_temp.confere('9. admin: batida de 400 dias fica de fora', :'bt_a',
  pg_temp.ids(pg_temp.r('admin'), 'supplement_batches'));
SELECT pg_temp.confere('9. admin: insumos só das batidas do pacote', :'bi_a' || ',' || :'bi_a2',
  pg_temp.ids(pg_temp.r('admin'), 'supplement_batch_ingredients'));
SELECT pg_temp.confere('9. admin: movimento de 100 dias fica de fora', :'mv_a',
  pg_temp.ids(pg_temp.r('admin'), 'estoque_movimentos'));
SELECT pg_temp.confere('9. janelas: batidas_desde = hoje - 365 (date); movimentos ~ 90 dias', 'true|true',
  ((pg_temp.r('admin')#>>'{janelas,batidas_desde}') = ((now() - interval '365 days')::date)::text)::text || '|' ||
  (abs(extract(epoch FROM (now() - interval '90 days') - (pg_temp.r('admin')#>>'{janelas,estoque_movimentos_desde}')::timestamptz)) < 60)::text);
SELECT pg_temp.confere('9. linhas com as colunas da tabela', 'true|true|true',
  (pg_temp.r('admin')->'supplement_ingredients'->0 ? 'current_stock')::text || '|' ||
  (pg_temp.r('admin')->'supplement_batches'->0 ? 'batch_date')::text || '|' ||
  (pg_temp.r('admin')->'estoque_movimentos'->0 ? 'saldo_apos')::text);
SELECT pg_temp.confere('9. capataz (R1, R2 e sem vínculo) e vaqueiro veem o estoque da fazenda inteira', '2|1|1|2|1|2|1|1|2|1',
  pg_temp.qtd(pg_temp.r('capataz1'), 'supplement_ingredients') || '|' || pg_temp.qtd(pg_temp.r('capataz1'), 'supplement_formulas') || '|' ||
  pg_temp.qtd(pg_temp.r('capataz1'), 'supplement_batches') || '|' || pg_temp.qtd(pg_temp.r('capataz1'), 'supplement_batch_ingredients') || '|' ||
  pg_temp.qtd(pg_temp.r('capataz1'), 'estoque_movimentos') || '|' ||
  pg_temp.qtd(pg_temp.r('capataz2'), 'supplement_ingredients') || '|' || pg_temp.qtd(pg_temp.r('capataz_sem_retiro'), 'supplement_batches') || '|' ||
  pg_temp.qtd(pg_temp.r('capataz_sem_retiro'), 'estoque_movimentos') || '|' ||
  pg_temp.qtd(pg_temp.r('vaqueiro'), 'supplement_batch_ingredients') || '|' || pg_temp.qtd(pg_temp.r('vaqueiro'), 'supplement_formulas'));
SELECT pg_temp.confere('9. admin B: só o estoque da B', :'ib' || '|' || :'fo_b' || '|' || :'bt_b' || '|' || :'bi_b' || '|' || :'mv_b',
  pg_temp.ids(pg_temp.r('admin_b'), 'supplement_ingredients') || '|' || pg_temp.ids(pg_temp.r('admin_b'), 'supplement_formulas') || '|' ||
  pg_temp.ids(pg_temp.r('admin_b'), 'supplement_batches') || '|' || pg_temp.ids(pg_temp.r('admin_b'), 'supplement_batch_ingredients') || '|' ||
  pg_temp.ids(pg_temp.r('admin_b'), 'estoque_movimentos'));

-- ─── 8. Mesma visibilidade do RLS ───────────────────────────────────────────
-- Para cada usuário, compara os ids de cada conjunto do pacote com um SELECT
-- direto na tabela (com RLS, como authenticated) nas mesmas janelas.
CREATE FUNCTION pg_temp.igual_rls(p jsonb, p_conjunto text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_rls text;
BEGIN
  EXECUTE format('SELECT coalesce(string_agg(id::text, '','' ORDER BY id::text), '''') FROM (%s) x', p_sql) INTO v_rls;
  RETURN CASE WHEN v_rls = pg_temp.ids(p, p_conjunto) THEN '' ELSE p_conjunto || ' ' END;
END $$;

CREATE FUNCTION pg_temp.difere_do_rls(p_uid text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE p jsonb;
BEGIN
  PERFORM pg_temp.como(p_uid);
  p := public.pacote_de_campo((SELECT farm_id FROM profiles WHERE id = auth.uid()));
  RETURN pg_temp.igual_rls(p, 'farms',               'SELECT id FROM farms')
      || pg_temp.igual_rls(p, 'lots',                'SELECT id FROM lots')
      || pg_temp.igual_rls(p, 'pastures',            'SELECT id FROM pastures')
      || pg_temp.igual_rls(p, 'retiros',             'SELECT id FROM retiros')
      || pg_temp.igual_rls(p, 'supplements',         'SELECT id FROM supplements')
      || pg_temp.igual_rls(p, 'breeds',              'SELECT id FROM breeds')
      || pg_temp.igual_rls(p, 'profiles',            'SELECT id FROM profiles')
      || pg_temp.igual_rls(p, 'retiro_capatazes',    'SELECT id FROM retiro_capatazes')
      || pg_temp.igual_rls(p, 'distribuicoes',       'SELECT id FROM distributions WHERE delivery_date >= now() - interval ''60 days''')
      -- mortes: authenticated não tem SELECT na tabela (relacl de produção); o app lê por listar_mortes
      || pg_temp.igual_rls(p, 'mortes',              'SELECT id FROM listar_mortes((SELECT farm_id FROM profiles WHERE id = auth.uid()))
                                                      WHERE death_date >= (now() - interval ''365 days'')::date')
      || pg_temp.igual_rls(p, 'nascimentos',         'SELECT id FROM births WHERE birth_date >= (now() - interval ''365 days'')::date')
      || pg_temp.igual_rls(p, 'transferencias',      'SELECT id FROM transferencias WHERE created_at >= now() - interval ''90 days''')
      -- pasture_assessments: também sem SELECT para authenticated; coberta nos cenários 1 e 7
      || pg_temp.igual_rls(p, 'confinement_data',    'SELECT id FROM confinement_data')
      || pg_temp.igual_rls(p, 'replacement_data',    'SELECT id FROM replacement_data')
      || pg_temp.igual_rls(p, 'supplement_ingredients', 'SELECT id FROM supplement_ingredients')
      || pg_temp.igual_rls(p, 'supplement_formulas', 'SELECT id FROM supplement_formulas')
      || pg_temp.igual_rls(p, 'supplement_batches',  'SELECT id FROM supplement_batches WHERE batch_date >= (now() - interval ''365 days'')::date')
      || pg_temp.igual_rls(p, 'supplement_batch_ingredients', 'SELECT bi.id FROM supplement_batch_ingredients bi
                                                      JOIN supplement_batches b ON b.id = bi.batch_id
                                                      WHERE b.batch_date >= (now() - interval ''365 days'')::date')
      || pg_temp.igual_rls(p, 'estoque_movimentos',  'SELECT id FROM estoque_movimentos WHERE created_at >= now() - interval ''90 days''');
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('8. pacote = RLS: ' || u.nome, '', pg_temp.difere_do_rls(u.id))
FROM (VALUES ('admin A', :'a1'), ('controller', :'k1'), ('vaqueiro', :'c1'), ('suplementador', :'s1'),
             ('capataz R1', :'f1'), ('capataz R2', :'f2'), ('capataz sem retiro', :'f3'), ('admin B', :'b1')) u(nome, id);
RESET ROLE;

\ir replica_local/fim.sql
