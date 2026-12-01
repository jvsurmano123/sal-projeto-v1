-- Teste de banco: Plano tático (20261127120000_plano_tatico, issue #135). Réplica local, ROLLBACK no fim.
--
-- Cenários: admin e controller criam/editam/apagam sistemas e entradas; capataz só lê
-- (o plano inteiro da fazenda); vaqueiro, suplementador, sem papel e sem fazenda não
-- leem nada; outra fazenda não vê nem grava; anon sem privilégio; sistema com entradas
-- não se apaga (23503) mas desativa; sistema/retiro de outra fazenda recusado; fazenda,
-- autor e criação imutáveis; realizada exige data e cabeças reais; semeadura dos 4
-- sistemas (fazendas existentes, reaplicação sem duplicar, fazenda nova); pacote_de_campo
-- traz os dois conjuntos para admin/controller/capataz e '[]' para os demais.
--
-- "viewer" existe só no app (src/types): o CHECK de profiles.role em produção não o
-- aceita. O papel sem acesso ao plano fica representado por cowboy, supplementer e um
-- perfil da fazenda com role nulo.

BEGIN;
\ir replica_local/fixtures.sql

\set v1     'aaaaaaaa-0000-0000-0000-0000000000f1'
\set f_old  'f0000000-0000-0000-0000-0000000000a1'
\set f_old2 'f0000000-0000-0000-0000-0000000000a2'
\set f_del  'f0000000-0000-0000-0000-0000000000a3'
\set r_del  'e0000000-0000-0000-0000-0000000000a3'
\set r_vaz  'e1000000-0000-0000-0000-0000000000a9'
\set e_r1   'ea000000-0000-0000-0000-000000000001'
\set e_r2   'ea000000-0000-0000-0000-000000000002'
\set e_canc 'ea000000-0000-0000-0000-000000000003'
\set e_rv   'ea000000-0000-0000-0000-000000000004'
\set e_adm  'ea000000-0000-0000-0000-000000000011'
\set e_ctl  'ea000000-0000-0000-0000-000000000012'
\set e_b    'eb000000-0000-0000-0000-0000000000e1'
\set st_tip 'ca000000-0000-0000-0000-000000000001'
\set st_k   'ca000000-0000-0000-0000-000000000002'
\set st_nu  'ca000000-0000-0000-0000-000000000003'

-- Perfil da fazenda A sem papel (no lugar do "viewer" do app)
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES (:'v1', 'v1@teste', now(), '{"full_name":"Sem papel"}');
UPDATE profiles SET farm_id = :'farm_a', role = NULL WHERE id = :'v1';

-- ─── Utilitários deste teste ────────────────────────────────────────────────
-- Linhas afetadas por um comando ('1', '0'...) ou o SQLSTATE do erro
CREATE FUNCTION pg_temp.linhas(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_n bigint;
BEGIN
  EXECUTE p_sql;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n::text;
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

-- 'ok' ou 'SQLSTATE|HINT' do erro
CREATE FUNCTION pg_temp.erro(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_state text; v_hint text;
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  GET STACKED DIAGNOSTICS v_state = RETURNED_SQLSTATE, v_hint = PG_EXCEPTION_HINT;
  RETURN v_state || '|' || coalesce(v_hint, '');
END $$;

-- Quantas linhas o usuário atual enxerga: "sistemas|entradas" (ou o SQLSTATE)
CREATE FUNCTION pg_temp.ve() RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_s bigint; v_e bigint;
BEGIN
  SELECT count(*) INTO v_s FROM public.sistemas_terminacao;
  SELECT count(*) INTO v_e FROM public.entradas_planejadas;
  RETURN v_s || '|' || v_e;
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

-- Sistemas de uma fazenda: "nome; nome; ..." (como postgres)
CREATE FUNCTION pg_temp.sistemas(p_farm uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(nome, '; ' ORDER BY nome), 'nenhum') FROM sistemas_terminacao WHERE farm_id = p_farm
$$;

-- Estado de uma entrada numa linha (como postgres)
CREATE FUNCTION pg_temp.entrada(p_id uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce((SELECT cabecas || '|' || dias || '|' || situacao FROM entradas_planejadas WHERE id = p_id), 'apagada')
$$;

-- ids de um conjunto do pacote, ordenados
CREATE FUNCTION pg_temp.ids(p jsonb, p_conjunto text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(e->>'id', ',' ORDER BY e->>'id'), '') FROM jsonb_array_elements(p->p_conjunto) e
$$;

\set padrao 'Confinamento; Semiconfinamento; Sequestro; Terminação a pasto'

-- ═══ 1. Semeadura ════════════════════════════════════════════════════════════
-- As fazendas das fixtures foram criadas depois da migration do Plano tático: vieram pelo trigger
SELECT pg_temp.confere('1. fazenda nova (A) recebe os 4 sistemas', :'padrao', pg_temp.sistemas(:'farm_a'));
SELECT pg_temp.confere('1. fazenda nova (B) recebe os 4 sistemas', :'padrao', pg_temp.sistemas(:'farm_b'));
SELECT pg_temp.confere('1. padrões sem dias nem capacidade, ativos', '4|0|0|4',
  (SELECT count(*)::text || '|' || count(dias_padrao) || '|' || count(capacidade) || '|' || count(*) FILTER (WHERE ativo)
   FROM sistemas_terminacao WHERE farm_id = :'farm_a'));

-- Fazenda "existente": criada sem o trigger; a outra já tinha um sistema com o mesmo nome em outra caixa
ALTER TABLE farms DISABLE TRIGGER farms_semeia_sistemas_terminacao;
INSERT INTO farms (id, name) VALUES (:'f_old', 'Antiga'), (:'f_old2', 'Antiga 2');
ALTER TABLE farms ENABLE TRIGGER farms_semeia_sistemas_terminacao;
INSERT INTO sistemas_terminacao (farm_id, nome, dias_padrao) VALUES (:'f_old2', 'CONFINAMENTO', 120);
SELECT pg_temp.confere('1. antes da migração a fazenda antiga não tem sistemas', 'nenhum', pg_temp.sistemas(:'f_old'));

-- Reaplica a migração inteira (backfill + idempotência)
\ir ../migrations/20261127120000_plano_tatico.sql

SELECT pg_temp.confere('1. migração semeia fazenda existente', :'padrao', pg_temp.sistemas(:'f_old'));
SELECT pg_temp.confere('1. nome já existente (outra caixa) não duplica nem é sobrescrito',
  'CONFINAMENTO; Semiconfinamento; Sequestro; Terminação a pasto|120',
  pg_temp.sistemas(:'f_old2') || '|' || (SELECT dias_padrao::text FROM sistemas_terminacao WHERE farm_id = :'f_old2' AND nome = 'CONFINAMENTO'));
SELECT pg_temp.confere('1. reaplicar não duplica nas fazendas que já tinham', '4|4',
  (SELECT count(*)::text FROM sistemas_terminacao WHERE farm_id = :'farm_a') || '|' ||
  (SELECT count(*)::text FROM sistemas_terminacao WHERE farm_id = :'farm_b'));

-- Fazenda nova pelo fluxo do app (criar_fazenda, SECURITY DEFINER)
SELECT pg_temp.como(:'n2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('criar_fazenda', criar_fazenda('Fazenda Nova'));
SELECT pg_temp.confere('1. criar_fazenda: o admin novo já vê os 4 sistemas', '4|0', pg_temp.ve());
RESET ROLE;
SELECT pg_temp.confere('1. criar_fazenda semeia os 4', :'padrao', pg_temp.sistemas((pg_temp.r('criar_fazenda')->>'farm_id')::uuid));

-- Ids dos sistemas padrão
SELECT id AS st_conf  FROM sistemas_terminacao WHERE farm_id = :'farm_a' AND nome = 'Confinamento' \gset
SELECT id AS st_seq   FROM sistemas_terminacao WHERE farm_id = :'farm_a' AND nome = 'Sequestro' \gset
SELECT id AS st_conf_b FROM sistemas_terminacao WHERE farm_id = :'farm_b' AND nome = 'Confinamento' \gset

-- Dados base (como postgres, sem sessão: criado_por fica nulo): entradas da A em retiros diferentes e uma da B
SELECT set_config('request.jwt.claims', '', true);
INSERT INTO retiros (id, farm_id, name) VALUES (:'r_vaz', :'farm_a', 'Retiro sem pasto');
INSERT INTO entradas_planejadas (id, farm_id, sistema_id, retiro_id, data_entrada, cabecas, dias) VALUES
  (:'e_r1', :'farm_a', :'st_conf', :'r1', '2027-01-05', 100, 100),
  (:'e_r2', :'farm_a', :'st_seq',  :'r2', '2027-03-10', 200, 60),
  (:'e_rv', :'farm_a', :'st_conf', :'r_vaz', '2027-04-01', 10, 90),
  (:'e_b',  :'farm_b', :'st_conf_b', :'rb', '2027-01-05', 50, 100);
INSERT INTO entradas_planejadas (id, farm_id, sistema_id, data_entrada, cabecas, dias, situacao) VALUES
  (:'e_canc', :'farm_a', :'st_conf', '2027-02-01', 30, 90, 'cancelada');

-- ═══ 2. Admin ════════════════════════════════════════════════════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('2. admin lê sistemas e entradas da fazenda', '4|4', pg_temp.ve());
SELECT pg_temp.confere('2. admin cria sistema', '1', pg_temp.linhas(format(
  'INSERT INTO sistemas_terminacao (id, farm_id, nome, dias_padrao, capacidade) VALUES (%L, %L, %L, 90, 500)', :'st_tip', :'farm_a', 'TIP')));
SELECT pg_temp.confere('2. nome repetido em outra caixa é recusado', '23505', pg_temp.linhas(format(
  'INSERT INTO sistemas_terminacao (farm_id, nome) VALUES (%L, %L)', :'farm_a', 'tip')));
SELECT pg_temp.confere('2. nome vazio é recusado', '23514', pg_temp.linhas(format(
  'INSERT INTO sistemas_terminacao (farm_id, nome) VALUES (%L, %L)', :'farm_a', '   ')));
SELECT pg_temp.confere('2. dias padrão e capacidade precisam ser > 0', '23514|23514',
  pg_temp.linhas(format('INSERT INTO sistemas_terminacao (farm_id, nome, dias_padrao) VALUES (%L, %L, 0)', :'farm_a', 'X')) || '|' ||
  pg_temp.linhas(format('INSERT INTO sistemas_terminacao (farm_id, nome, capacidade) VALUES (%L, %L, -1)', :'farm_a', 'Y')));
SELECT pg_temp.confere('2. limites do sistema: dias até 1000 e capacidade até 1.000.000', '23514|23514',
  pg_temp.linhas(format('INSERT INTO sistemas_terminacao (farm_id, nome, dias_padrao) VALUES (%L, %L, 1001)', :'farm_a', 'X2')) || '|' ||
  pg_temp.linhas(format('INSERT INTO sistemas_terminacao (farm_id, nome, capacidade) VALUES (%L, %L, 1000001)', :'farm_a', 'Y2')));
SELECT pg_temp.confere('2. limites da entrada: dias, cabeças e datas', '23514|23514|23514|23514',
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 10, 1001)', :'farm_a', :'st_tip', '2027-05-01')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 1000001, 90)', :'farm_a', :'st_tip', '2027-05-01')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 10, 90)', :'farm_a', :'st_tip', '0206-05-01')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias, situacao, data_entrada_real, cabecas_reais) VALUES (%L, %L, %L, 10, 90, %L, %L, 10)', :'farm_a', :'st_tip', '2027-05-01', 'realizada', '2101-01-01')));
SELECT pg_temp.confere('2. admin edita sistema', '1', pg_temp.linhas(format(
  'UPDATE sistemas_terminacao SET capacidade = 600, dias_padrao = 95 WHERE id = %L', :'st_tip')));
SELECT pg_temp.confere('2. admin cria entrada completa', '1', pg_temp.linhas(format(
  'INSERT INTO entradas_planejadas (id, farm_id, sistema_id, retiro_id, data_entrada, cabecas, dias, categoria, sexo, peso_entrada_kg, gmd_kg, observacao)
   VALUES (%L, %L, %L, %L, %L, 120, 95, %L, %L, 390.5, 1.45, %L)',
  :'e_adm', :'farm_a', :'st_tip', :'r1', '2027-05-01', 'boi', 'macho', 'combinado com o consultor')));
SELECT pg_temp.confere('2. admin edita entrada', '1', pg_temp.linhas(format(
  'UPDATE entradas_planejadas SET cabecas = 130, dias = 100 WHERE id = %L', :'e_adm')));
SELECT pg_temp.confere('2. admin cancela entrada', '1', pg_temp.linhas(format(
  'UPDATE entradas_planejadas SET situacao = %L WHERE id = %L', 'cancelada', :'e_adm')));
SELECT pg_temp.confere('2. admin marca realizada com data e cabeças reais', '1', pg_temp.linhas(format(
  'UPDATE entradas_planejadas SET situacao = %L, data_entrada_real = %L, cabecas_reais = 125 WHERE id = %L', 'realizada', '2027-05-03', :'e_adm')));
SELECT pg_temp.confere('2. admin apaga entrada', '1', pg_temp.linhas(format(
  'DELETE FROM entradas_planejadas WHERE id = %L', :'e_adm')));
SELECT pg_temp.confere('2. admin apaga sistema sem uso', '1', pg_temp.linhas(format(
  'DELETE FROM sistemas_terminacao WHERE id = %L', :'st_tip')));
RESET ROLE;

-- ═══ 3. Controller (consultor) ═══════════════════════════════════════════════
SELECT pg_temp.como(:'k1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('3. controller lê sistemas e entradas', '4|4', pg_temp.ve());
SELECT pg_temp.confere('3. controller cria sistema', '1', pg_temp.linhas(format(
  'INSERT INTO sistemas_terminacao (id, farm_id, nome) VALUES (%L, %L, %L)', :'st_k', :'farm_a', 'Semi TIP')));
SELECT pg_temp.confere('3. controller edita sistema', '1', pg_temp.linhas(format(
  'UPDATE sistemas_terminacao SET dias_padrao = 80 WHERE id = %L', :'st_k')));
SELECT pg_temp.confere('3. controller cria entrada', '1', pg_temp.linhas(format(
  'INSERT INTO entradas_planejadas (id, farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, %L, 40, 80)',
  :'e_ctl', :'farm_a', :'st_k', '2027-06-01')));
SELECT pg_temp.confere('3. controller edita entrada', '1', pg_temp.linhas(format(
  'UPDATE entradas_planejadas SET observacao = %L WHERE id = %L', 'ajuste', :'e_ctl')));
SELECT pg_temp.confere('3. controller apaga entrada e sistema', '1|1',
  pg_temp.linhas(format('DELETE FROM entradas_planejadas WHERE id = %L', :'e_ctl')) || '|' ||
  pg_temp.linhas(format('DELETE FROM sistemas_terminacao WHERE id = %L', :'st_k')));
RESET ROLE;

-- ═══ 4. Capataz: só lê (o plano inteiro, não só o retiro dele) ═══════════════
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('4. capataz R1 lê tudo da fazenda (inclui entrada do R2 e sem retiro)', '4|4', pg_temp.ve());
SELECT pg_temp.confere('4. capataz R1 vê a entrada do retiro R2', '1',
  (SELECT count(*)::text FROM entradas_planejadas WHERE id = :'e_r2'));
SELECT pg_temp.confere('4. capataz não cria sistema nem entrada', '42501|42501',
  pg_temp.linhas(format('INSERT INTO sistemas_terminacao (farm_id, nome) VALUES (%L, %L)', :'farm_a', 'Do capataz')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 1, 1)',
    :'farm_a', :'st_conf', '2027-01-01')));
SELECT pg_temp.confere('4. capataz não edita nem apaga (0 linhas)', '0|0|0|0',
  pg_temp.linhas(format('UPDATE sistemas_terminacao SET capacidade = 1 WHERE id = %L', :'st_conf')) || '|' ||
  pg_temp.linhas(format('DELETE FROM sistemas_terminacao WHERE id = %L', :'st_seq')) || '|' ||
  pg_temp.linhas(format('UPDATE entradas_planejadas SET cabecas = 1 WHERE id = %L', :'e_r1')) || '|' ||
  pg_temp.linhas(format('DELETE FROM entradas_planejadas WHERE id = %L', :'e_r1')));
SELECT pg_temp.como(:'f2');
SELECT pg_temp.confere('4. capataz R2 também lê tudo', '4|4', pg_temp.ve());
RESET ROLE;
SELECT pg_temp.confere('4. nada mudou depois do capataz', '100|100|planejada|null|4',
  pg_temp.entrada(:'e_r1') || '|' || coalesce((SELECT capacidade::text FROM sistemas_terminacao WHERE id = :'st_conf'), 'null') || '|' ||
  (SELECT count(*)::text FROM sistemas_terminacao WHERE farm_id = :'farm_a'));

-- ═══ 5. Vaqueiro, suplementador, sem papel e sem fazenda: nada ══════════════
-- "lê|cria sistema|cria entrada|altera entrada|apaga sistema" de um usuário
CREATE FUNCTION pg_temp.sem_acesso(p_uid text, p_sistema text, p_entrada text, p_farm text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.como(p_uid);
  RETURN pg_temp.ve() || '|' ||
    pg_temp.linhas(format('INSERT INTO sistemas_terminacao (farm_id, nome) VALUES (%L, %L)', p_farm, 'Intruso')) || '|' ||
    pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 1, 1)',
      p_farm, p_sistema, '2027-01-01')) || '|' ||
    pg_temp.linhas(format('UPDATE entradas_planejadas SET cabecas = 1 WHERE id = %L', p_entrada)) || '|' ||
    pg_temp.linhas(format('DELETE FROM sistemas_terminacao WHERE id = %L', p_sistema));
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('5. ' || u.nome || ': não lê, não cria, não altera', '0|0|42501|42501|0|0',
  pg_temp.sem_acesso(u.id, :'st_seq', :'e_r1', :'farm_a'))
FROM (VALUES (1, 'vaqueiro', :'c1'), (2, 'suplementador', :'s1'), (3, 'sem papel (viewer)', :'v1'), (4, 'sem fazenda', :'n1')) u(o, nome, id)
ORDER BY u.o;
RESET ROLE;
SELECT pg_temp.confere('5. nada mudou depois deles', '100|100|planejada|4',
  pg_temp.entrada(:'e_r1') || '|' || (SELECT count(*)::text FROM sistemas_terminacao WHERE farm_id = :'farm_a'));

-- ═══ 6. Outra fazenda ════════════════════════════════════════════════════════
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('6. admin B só vê o que é da B', '4|1|0|0', pg_temp.ve() || '|' ||
  (SELECT count(*)::text FROM sistemas_terminacao WHERE farm_id = :'farm_a') || '|' ||
  (SELECT count(*)::text FROM entradas_planejadas WHERE farm_id = :'farm_a'));
SELECT pg_temp.confere('6. admin B não cria na fazenda A', '42501|42501',
  pg_temp.linhas(format('INSERT INTO sistemas_terminacao (farm_id, nome) VALUES (%L, %L)', :'farm_a', 'Da B')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 1, 1)',
    :'farm_a', :'st_conf', '2027-01-01')));
SELECT pg_temp.confere('6. admin B não altera nem apaga a A (0 linhas)', '0|0|0|0',
  pg_temp.linhas(format('UPDATE sistemas_terminacao SET ativo = false WHERE id = %L', :'st_conf')) || '|' ||
  pg_temp.linhas(format('DELETE FROM sistemas_terminacao WHERE id = %L', :'st_seq')) || '|' ||
  pg_temp.linhas(format('UPDATE entradas_planejadas SET cabecas = 1 WHERE id = %L', :'e_r1')) || '|' ||
  pg_temp.linhas(format('DELETE FROM entradas_planejadas WHERE id = %L', :'e_r1')));
-- Entrada da B apontando para sistema/retiro da A: recusada pelo trigger
SELECT pg_temp.confere('6. admin B não usa sistema da A', '23514|SISTEMA_DE_OUTRA_FAZENDA', pg_temp.erro(format(
  'INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 1, 1)',
  :'farm_b', :'st_conf', '2027-01-01')));
RESET ROLE;
SELECT pg_temp.confere('6. a A continua intacta', '100|100|planejada|true',
  pg_temp.entrada(:'e_r1') || '|' || (SELECT ativo::text FROM sistemas_terminacao WHERE id = :'st_conf'));

-- ═══ 7. anon ═════════════════════════════════════════════════════════════════
SELECT set_config('request.jwt.claims', '', true);
SET LOCAL ROLE anon;
SELECT pg_temp.confere('7. anon não lê (sem privilégio)', '42501', pg_temp.ve());
SELECT pg_temp.confere('7. anon não grava', '42501|42501',
  pg_temp.linhas(format('INSERT INTO sistemas_terminacao (farm_id, nome) VALUES (%L, %L)', :'farm_a', 'Anon')) || '|' ||
  pg_temp.linhas(format('DELETE FROM entradas_planejadas WHERE id = %L', :'e_r1')));
RESET ROLE;
SELECT pg_temp.confere('7. privilégios: anon nenhum; authenticated só CRUD', 'false|false|true|false|false',
  (has_table_privilege('anon', 'public.sistemas_terminacao', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
   OR has_table_privilege('anon', 'public.entradas_planejadas', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'))::text || '|' ||
  (has_table_privilege('public', 'public.sistemas_terminacao', 'SELECT')
   OR has_table_privilege('public', 'public.entradas_planejadas', 'SELECT'))::text || '|' ||
  (has_table_privilege('authenticated', 'public.entradas_planejadas', 'SELECT')
   AND has_table_privilege('authenticated', 'public.entradas_planejadas', 'INSERT')
   AND has_table_privilege('authenticated', 'public.entradas_planejadas', 'UPDATE')
   AND has_table_privilege('authenticated', 'public.entradas_planejadas', 'DELETE')
   AND has_table_privilege('authenticated', 'public.sistemas_terminacao', 'DELETE'))::text || '|' ||
  has_table_privilege('authenticated', 'public.sistemas_terminacao', 'TRUNCATE')::text || '|' ||
  has_table_privilege('authenticated', 'public.entradas_planejadas', 'TRUNCATE')::text);
SELECT pg_temp.confere('7. RLS ligada e nenhuma policy para anon/PUBLIC', 'true|true|0',
  (SELECT relrowsecurity::text FROM pg_class WHERE oid = 'public.sistemas_terminacao'::regclass) || '|' ||
  (SELECT relrowsecurity::text FROM pg_class WHERE oid = 'public.entradas_planejadas'::regclass) || '|' ||
  (SELECT count(*)::text FROM pg_policies WHERE schemaname = 'public'
     AND tablename IN ('sistemas_terminacao', 'entradas_planejadas') AND roles <> '{authenticated}'::name[]));

-- ═══ 8. Apagar x desativar sistema ═══════════════════════════════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('8. apagar sistema com entradas falha (23503)', '23503', pg_temp.linhas(format(
  'DELETE FROM sistemas_terminacao WHERE id = %L', :'st_seq')));
SELECT pg_temp.confere('8. desativar sistema com entradas funciona', '1', pg_temp.linhas(format(
  'UPDATE sistemas_terminacao SET ativo = false WHERE id = %L', :'st_seq')));
SELECT pg_temp.confere('8. entrada do sistema desativado continua lá', '200|60|planejada', pg_temp.entrada(:'e_r2'));
SELECT pg_temp.confere('8. sistema com várias entradas (inclusive cancelada) também não se apaga', '23503', pg_temp.linhas(format(
  'DELETE FROM sistemas_terminacao WHERE id = %L', :'st_conf')));

-- ═══ 9. Consistência entre fazendas e imutáveis ══════════════════════════════
SELECT pg_temp.confere('9. entrada com sistema de outra fazenda', '23514|SISTEMA_DE_OUTRA_FAZENDA', pg_temp.erro(format(
  'INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 1, 1)',
  :'farm_a', :'st_conf_b', '2027-01-01')));
SELECT pg_temp.confere('9. entrada com retiro de outra fazenda', '23514|RETIRO_DE_OUTRA_FAZENDA', pg_temp.erro(format(
  'INSERT INTO entradas_planejadas (farm_id, sistema_id, retiro_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, %L, 1, 1)',
  :'farm_a', :'st_conf', :'rb', '2027-01-01')));
SELECT pg_temp.confere('9. trocar para sistema/retiro de outra fazenda', '23514|SISTEMA_DE_OUTRA_FAZENDA;23514|RETIRO_DE_OUTRA_FAZENDA',
  pg_temp.erro(format('UPDATE entradas_planejadas SET sistema_id = %L WHERE id = %L', :'st_conf_b', :'e_r1')) || ';' ||
  pg_temp.erro(format('UPDATE entradas_planejadas SET retiro_id = %L WHERE id = %L', :'rb', :'e_r1')));
SELECT pg_temp.confere('9. sistema inexistente cai na chave estrangeira', '23503|', pg_temp.erro(format(
  'INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, gen_random_uuid(), %L, 1, 1)',
  :'farm_a', '2027-01-01')));
-- (cada confere em comando separado: um subselect no mesmo comando não vê o que a função gravou)
SELECT pg_temp.guarda('autor', to_jsonb(pg_temp.linhas(format(
  'INSERT INTO entradas_planejadas (id, farm_id, sistema_id, data_entrada, cabecas, dias, criado_por) VALUES (%L, %L, %L, %L, 5, 5, %L)',
  'ea000000-0000-0000-0000-000000000021', :'farm_a', :'st_conf', '2027-01-01', :'k1'))));
SELECT pg_temp.confere('9. autor é quem gravou (ignora o informado)', '1|' || :'a1',
  (pg_temp.r('autor')#>>'{}') || '|' ||
  (SELECT coalesce(criado_por::text, 'null') FROM entradas_planejadas WHERE id = 'ea000000-0000-0000-0000-000000000021'));
RESET ROLE;
-- Fazenda imutável (como postgres, sem RLS no caminho: é o trigger que barra)
SELECT pg_temp.confere('9. fazenda da entrada não muda', '23514|FAZENDA_IMUTAVEL', pg_temp.erro(format(
  'UPDATE entradas_planejadas SET farm_id = %L WHERE id = %L', :'farm_b', :'e_r1')));
SELECT pg_temp.confere('9. fazenda do sistema não muda', '23514|FAZENDA_IMUTAVEL', pg_temp.erro(format(
  'UPDATE sistemas_terminacao SET farm_id = %L WHERE id = %L', :'farm_b', :'st_conf')));
-- Autor, created_at e updated_at
UPDATE entradas_planejadas SET criado_por = :'c1', created_at = '2000-01-01', updated_at = '2020-01-01', cabecas = 101 WHERE id = :'e_r1';
SELECT pg_temp.confere('9. update não troca autor nem criação; updated_at = agora', 'true|true|true',
  (SELECT (criado_por IS NOT DISTINCT FROM NULL)::text || '|' || (created_at > '2000-01-02')::text || '|' || (updated_at = now())::text
   FROM entradas_planejadas WHERE id = :'e_r1'));
UPDATE sistemas_terminacao SET created_at = '2000-01-01', updated_at = '2020-01-01', dias_padrao = 30 WHERE id = :'st_seq';
SELECT pg_temp.confere('9. sistema: created_at preservado, updated_at = agora', 'true|true',
  (SELECT (created_at > '2000-01-02')::text || '|' || (updated_at = now())::text FROM sistemas_terminacao WHERE id = :'st_seq'));

-- ═══ 10. Situação e validações da entrada ════════════════════════════════════
SELECT pg_temp.como(:'k1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('10. realizada sem data e cabeças reais é recusada', '23514', pg_temp.linhas(format(
  'UPDATE entradas_planejadas SET situacao = %L WHERE id = %L', 'realizada', :'e_r2')));
SELECT pg_temp.confere('10. realizada só com a data é recusada', '23514', pg_temp.linhas(format(
  'UPDATE entradas_planejadas SET situacao = %L, data_entrada_real = %L WHERE id = %L', 'realizada', '2027-03-12', :'e_r2')));
SELECT pg_temp.confere('10. realizada só com as cabeças é recusada (insert)', '23514', pg_temp.linhas(format(
  'INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias, situacao, cabecas_reais) VALUES (%L, %L, %L, 1, 1, %L, 1)',
  :'farm_a', :'st_conf', '2027-01-01', 'realizada')));
SELECT pg_temp.guarda('realizada', to_jsonb(pg_temp.linhas(format(
  'UPDATE entradas_planejadas SET situacao = %L, data_entrada_real = %L, cabecas_reais = 190 WHERE id = %L', 'realizada', '2027-03-12', :'e_r2'))));
SELECT pg_temp.confere('10. realizada com data e cabeças reais guarda o planejado', '1|200|2027-03-10|190|2027-03-12',
  (pg_temp.r('realizada')#>>'{}')
  || '|' || (SELECT cabecas || '|' || data_entrada || '|' || cabecas_reais || '|' || data_entrada_real FROM entradas_planejadas WHERE id = :'e_r2'));
SELECT pg_temp.confere('10. situação, sexo, cabeças, dias, peso, gmd e cabeças reais inválidos', '23514|23514|23514|23514|23514|23514|23514',
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias, situacao) VALUES (%L, %L, %L, 1, 1, %L)', :'farm_a', :'st_conf', '2027-01-01', 'concluida')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias, sexo) VALUES (%L, %L, %L, 1, 1, %L)', :'farm_a', :'st_conf', '2027-01-01', 'boi')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 0, 1)', :'farm_a', :'st_conf', '2027-01-01')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias) VALUES (%L, %L, %L, 1, 0)', :'farm_a', :'st_conf', '2027-01-01')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias, peso_entrada_kg) VALUES (%L, %L, %L, 1, 1, 0)', :'farm_a', :'st_conf', '2027-01-01')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias, gmd_kg) VALUES (%L, %L, %L, 1, 1, -1)', :'farm_a', :'st_conf', '2027-01-01')) || '|' ||
  pg_temp.linhas(format('INSERT INTO entradas_planejadas (farm_id, sistema_id, data_entrada, cabecas, dias, cabecas_reais) VALUES (%L, %L, %L, 1, 1, 0)', :'farm_a', :'st_conf', '2027-01-01')));
SELECT pg_temp.confere('10. situação padrão é planejada; opcionais podem ficar nulos', 'planejada|true',
  (SELECT situacao || '|' || (categoria IS NULL AND sexo IS NULL AND peso_entrada_kg IS NULL AND gmd_kg IS NULL AND retiro_id IS NULL)::text
   FROM entradas_planejadas WHERE id = 'ea000000-0000-0000-0000-000000000021'));
RESET ROLE;

-- ═══ 11. Retiro e fazenda apagados ═══════════════════════════════════════════
DELETE FROM retiros WHERE id = :'r_vaz';
SELECT pg_temp.confere('11. retiro apagado: a entrada fica, sem retiro', '10|90|planejada|null',
  pg_temp.entrada(:'e_rv') || '|' || coalesce((SELECT retiro_id::text FROM entradas_planejadas WHERE id = :'e_rv'), 'null'));
INSERT INTO farms (id, name) VALUES (:'f_del', 'Para apagar');
INSERT INTO retiros (id, farm_id, name) VALUES (:'r_del', :'f_del', 'R');
INSERT INTO entradas_planejadas (farm_id, sistema_id, retiro_id, data_entrada, cabecas, dias)
  SELECT :'f_del', id, :'r_del', '2027-01-01', 5, 5 FROM sistemas_terminacao WHERE farm_id = :'f_del' AND nome = 'Sequestro';
SELECT pg_temp.guarda('apaga_fazenda', to_jsonb(pg_temp.erro(format('DELETE FROM farms WHERE id = %L', :'f_del'))));
SELECT pg_temp.confere('11. apagar a fazenda leva sistemas e entradas junto', 'ok|0|0',
  (pg_temp.r('apaga_fazenda')#>>'{}') || '|' ||
  (SELECT count(*)::text FROM sistemas_terminacao WHERE farm_id = :'f_del') || '|' ||
  (SELECT count(*)::text FROM entradas_planejadas WHERE farm_id = :'f_del'));

-- ═══ 12. pacote_de_campo ═════════════════════════════════════════════════════
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'a1');  SELECT pg_temp.guarda('p_admin', pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'k1');  SELECT pg_temp.guarda('p_ctl',   pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'f1');  SELECT pg_temp.guarda('p_cap',   pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'c1');  SELECT pg_temp.guarda('p_vaq',   pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'s1');  SELECT pg_temp.guarda('p_sup',   pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'v1');  SELECT pg_temp.guarda('p_semp',  pacote_de_campo(:'farm_a'));
SELECT pg_temp.como(:'b1');  SELECT pg_temp.guarda('p_b',     pacote_de_campo(:'farm_b'));
RESET ROLE;

SELECT pg_temp.confere('12. admin: sistemas (inclui o desativado) e entradas da A',
  (SELECT string_agg(id::text, ',' ORDER BY id::text) FROM sistemas_terminacao WHERE farm_id = :'farm_a') || '|' ||
  (SELECT string_agg(id::text, ',' ORDER BY id::text) FROM entradas_planejadas WHERE farm_id = :'farm_a'),
  pg_temp.ids(pg_temp.r('p_admin'), 'sistemas_terminacao') || '|' || pg_temp.ids(pg_temp.r('p_admin'), 'entradas_planejadas'));
SELECT pg_temp.confere('12. admin: entradas com cancelada e realizada; sistema inativo vem com ativo=false', 'true|true|false',
  (pg_temp.r('p_admin')->'entradas_planejadas' @> jsonb_build_array(jsonb_build_object('id', :'e_canc', 'situacao', 'cancelada')))::text || '|' ||
  (pg_temp.r('p_admin')->'entradas_planejadas' @> jsonb_build_array(jsonb_build_object('id', :'e_r2', 'situacao', 'realizada', 'cabecas_reais', 190)))::text || '|' ||
  (SELECT e->>'ativo' FROM jsonb_array_elements(pg_temp.r('p_admin')->'sistemas_terminacao') e WHERE e->>'id' = :'st_seq'));
SELECT pg_temp.confere('12. linhas com as colunas do contrato (types.ts)',
  'ativo,capacidade,created_at,dias_padrao,farm_id,id,nome,updated_at|cabecas,cabecas_reais,categoria,created_at,criado_por,data_entrada,data_entrada_real,dias,farm_id,gmd_kg,id,observacao,peso_entrada_kg,retiro_id,sexo,sistema_id,situacao,updated_at',
  (SELECT string_agg(k, ',' ORDER BY k) FROM jsonb_object_keys(pg_temp.r('p_admin')->'sistemas_terminacao'->0) k) || '|' ||
  (SELECT string_agg(k, ',' ORDER BY k) FROM jsonb_object_keys(pg_temp.r('p_admin')->'entradas_planejadas'->0) k));
SELECT pg_temp.confere('12. controller e capataz recebem o mesmo que o admin', 'true|true',
  (pg_temp.ids(pg_temp.r('p_ctl'), 'sistemas_terminacao') || pg_temp.ids(pg_temp.r('p_ctl'), 'entradas_planejadas')
   = pg_temp.ids(pg_temp.r('p_admin'), 'sistemas_terminacao') || pg_temp.ids(pg_temp.r('p_admin'), 'entradas_planejadas'))::text || '|' ||
  (pg_temp.ids(pg_temp.r('p_cap'), 'sistemas_terminacao') || pg_temp.ids(pg_temp.r('p_cap'), 'entradas_planejadas')
   = pg_temp.ids(pg_temp.r('p_admin'), 'sistemas_terminacao') || pg_temp.ids(pg_temp.r('p_admin'), 'entradas_planejadas'))::text);
SELECT pg_temp.confere('12. vaqueiro, suplementador e sem papel: arrays vazios', '[]|[]|[]|[]|[]|[]',
  (pg_temp.r('p_vaq')->'sistemas_terminacao')::text || '|' || (pg_temp.r('p_vaq')->'entradas_planejadas')::text || '|' ||
  (pg_temp.r('p_sup')->'sistemas_terminacao')::text || '|' || (pg_temp.r('p_sup')->'entradas_planejadas')::text || '|' ||
  (pg_temp.r('p_semp')->'sistemas_terminacao')::text || '|' || (pg_temp.r('p_semp')->'entradas_planejadas')::text);
SELECT pg_temp.confere('12. admin B: só os da B', '4|' || :'e_b' || '|false',
  jsonb_array_length(pg_temp.r('p_b')->'sistemas_terminacao')::text || '|' || pg_temp.ids(pg_temp.r('p_b'), 'entradas_planejadas') || '|' ||
  (pg_temp.r('p_b')::text LIKE '%' || :'farm_a' || '%')::text);
SELECT pg_temp.confere('12. resto do pacote igual: versao 1 e os 21 conjuntos antigos', '1|21',
  (pg_temp.r('p_admin')->>'versao') || '|' ||
  (SELECT count(*)::text FROM unnest(ARRAY['farms','lots','pastures','retiros','supplements','breeds','profiles',
     'retiro_capatazes','distribuicoes','mortes','nascimentos','transferencias','pastos_disponiveis',
     'pasture_assessments','confinement_data','replacement_data','supplement_ingredients','supplement_formulas',
     'supplement_batches','supplement_batch_ingredients','estoque_movimentos']) k
   WHERE jsonb_typeof(pg_temp.r('p_admin')->k) = 'array'));

-- Pacote = RLS: para cada usuário, os ids do pacote batem com um SELECT direto
CREATE FUNCTION pg_temp.difere_do_rls(p_uid text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE p jsonb; v_s text; v_e text;
BEGIN
  PERFORM pg_temp.como(p_uid);
  p := public.pacote_de_campo((SELECT farm_id FROM profiles WHERE id = auth.uid()));
  SELECT coalesce(string_agg(id::text, ',' ORDER BY id::text), '') INTO v_s FROM sistemas_terminacao;
  SELECT coalesce(string_agg(id::text, ',' ORDER BY id::text), '') INTO v_e FROM entradas_planejadas;
  RETURN CASE WHEN v_s = pg_temp.ids(p, 'sistemas_terminacao') THEN '' ELSE 'sistemas ' END
      || CASE WHEN v_e = pg_temp.ids(p, 'entradas_planejadas') THEN '' ELSE 'entradas' END;
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('12. pacote = RLS: ' || u.nome, '', pg_temp.difere_do_rls(u.id))
FROM (VALUES (1, 'admin A', :'a1'), (2, 'controller', :'k1'), (3, 'capataz R1', :'f1'), (4, 'capataz R2', :'f2'),
             (5, 'vaqueiro', :'c1'), (6, 'suplementador', :'s1'), (7, 'sem papel', :'v1'), (8, 'admin B', :'b1')) u(o, nome, id)
ORDER BY u.o;
RESET ROLE;

\ir replica_local/fim.sql
