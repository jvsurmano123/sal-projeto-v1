BEGIN;

\set cons_a  'e8000000-0000-0000-0000-0000000000a1'
\set ger_a   'e8000000-0000-0000-0000-0000000000a2'
\set cli_a   'e8100000-0000-0000-0000-0000000000a1'
\set faz_a   'e8200000-0000-0000-0000-0000000000a1'
\set faz_b   'e8200000-0000-0000-0000-0000000000b1'
\set ret_a   'e8300000-0000-0000-0000-0000000000a1'
\set ret_b   'e8300000-0000-0000-0000-0000000000b1'
\set pas_a1  'e8400000-0000-0000-0000-0000000000a1'
\set pas_a2  'e8400000-0000-0000-0000-0000000000a2'
\set pas_n   'e8400000-0000-0000-0000-0000000000a9'
\set ev_lote 'e8600000-0000-0000-0000-0000000000a1'
\set lote_a  'e8700000-0000-0000-0000-0000000000a1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons_a', 'cons_a@pastos.teste', now()),
  (:'ger_a', 'ger_a@pastos.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons_a', 'Consultora Responsável', 'maxima', true),
  (:'ger_a', 'Gerente da Fazenda', 'fazenda', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_a', 'Fazenda Vizinha', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('e8c00000-0000-0000-0000-0000000000a1', :'cons_a', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  ('e8c00000-0000-0000-0000-0000000000a2', :'ger_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Sede'), (:'ret_b', :'faz_b', 'Sede');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a1', :'faz_a', :'ret_a', 'Aroeira', 48.5),
  (:'pas_a2', :'faz_a', :'ret_a', 'Angico', 61.2);
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'ev_lote', :'faz_a', 'lote_criado', '2026-11-20', '2026-11-20 12:00:00+00', :'cons_a', 'migracao', '{}', 1, 'aceito',
   '1.0.0');
INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lote_a', :'faz_a', 'L-0001', 'Garrotes', 'pasto', :'pas_a2', :'ev_lote');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons_a');
SELECT pg_temp.confere('ENG-072 · sessão de usuário não grava nem inativa pasto, só a Edge Function', '42501|42501',
  pg_temp.tenta(format('SELECT central.guardar_pasto(%L, %L, %L, %L, 10, true, %L)',
    :'pas_n', :'faz_a', :'ret_a', 'Ipê', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.inativar_pastos(%L, ARRAY[%L]::uuid[], %L)',
    :'faz_a', :'pas_a1', :'cons_a')));
SELECT pg_temp.confere('D-830 · sem importação, a revisão da importação não devolve nada', 'true',
  (central.ler_revisao_da_importacao(:'faz_a') IS NULL)::text);
SELECT pg_temp.como(:'ger_a');
SELECT pg_temp.confere('D-714 · gerente não lê a revisão da importação', 'true',
  (central.ler_revisao_da_importacao(:'faz_a') IS NULL)::text);

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT central.guardar_pasto(:'pas_n', :'faz_a', :'ret_a', 'Ipê', 32.5, true, :'cons_a');
SELECT central.guardar_pasto(:'pas_n', :'faz_a', :'ret_a', 'Ipê', 32.5, true, :'cons_a');
SELECT pg_temp.confere('D-820 · ENG-090 · cadastrar duas vezes com a mesma chave grava um pasto só', '1',
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'faz_a' AND nome = 'Ipê')::text);
SELECT pg_temp.confere('ENG-090 · a mesma chave com outra área é recusada', '23505',
  pg_temp.tenta(format('SELECT central.guardar_pasto(%L, %L, %L, %L, 40, true, %L)',
    :'pas_n', :'faz_a', :'ret_a', 'Ipê', :'cons_a')));
SELECT pg_temp.confere('D-820 · nome repetido sem olhar maiúscula é recusado', '23P01',
  pg_temp.tenta(format('SELECT central.guardar_pasto(%L, %L, %L, %L, 10, false, %L)',
    :'pas_n', :'faz_a', :'ret_a', ' AROEIRA ', :'cons_a')));
SELECT pg_temp.confere('D-820 · retiro de outra fazenda é recusado', '23503',
  pg_temp.tenta(format('SELECT central.guardar_pasto(%L, %L, %L, %L, 10, false, %L)',
    :'pas_n', :'faz_a', :'ret_b', 'Ipê', :'cons_a')));
SELECT pg_temp.confere('D-820 · alterar pasto por outra fazenda é recusado', 'P0002',
  pg_temp.tenta(format('SELECT central.guardar_pasto(%L, %L, %L, %L, 10, false, %L)',
    :'pas_n', :'faz_b', :'ret_b', 'Ipê', :'cons_a')));
SELECT central.guardar_pasto(:'pas_n', :'faz_a', :'ret_a', 'Ipê-roxo', 33, false, :'cons_a');
SELECT pg_temp.confere('D-820 · a alteração troca nome e área', 'Ipê-roxo|33.00',
  (SELECT nome || '|' || area_oficial_ha::numeric(10, 2) FROM central.pasto WHERE id = :'pas_n'));
SELECT pg_temp.confere('D-820 · pasto com lote ativo não é inativado, nem junto com um vazio', '23514|true',
  pg_temp.tenta(format('SELECT central.inativar_pastos(%L, ARRAY[%L, %L]::uuid[], %L)',
    :'faz_a', :'pas_a1', :'pas_a2', :'cons_a'))
  || '|' || (SELECT ativo FROM central.pasto WHERE id = :'pas_a1'));
SELECT central.inativar_pastos(:'faz_a', ARRAY[:'pas_a1']::uuid[], :'cons_a');
SELECT pg_temp.confere('D-820 · pasto vazio é inativado', 'false',
  (SELECT ativo FROM central.pasto WHERE id = :'pas_a1')::text);
SELECT pg_temp.confere('D-820 · pasto de outra fazenda não é inativado', 'P0002',
  pg_temp.tenta(format('SELECT central.inativar_pastos(%L, ARRAY[%L]::uuid[], %L)', :'faz_b', :'pas_n', :'cons_a')));

\ir replica_local/fim.sql
