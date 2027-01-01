BEGIN;

\set cons_a  'c9000000-0000-0000-0000-0000000000a1'
\set cli_a   'c9100000-0000-0000-0000-0000000000a1'
\set faz_a   'c9200000-0000-0000-0000-0000000000a1'
\set faz_b   'c9200000-0000-0000-0000-0000000000b1'
\set ev_a    'c9300000-0000-0000-0000-0000000000a1'
\set ev_b    'c9300000-0000-0000-0000-0000000000b1'
\set cap_a   'c9400000-0000-0000-0000-0000000000a1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text, p_aal text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons_a', 'cons_negativa@teste.com', now()),
  (:'cap_a', 'capataz_negativa@teste.com', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons_a', 'Consultora da Fazenda', 'maxima', true),
  (:'cap_a', 'Capataz do Destino', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_a', 'Fazenda Vizinha', 'Cáceres', 'MT', 'America/Cuiaba');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('c9d00000-0000-0000-0000-0000000000a1', :'cons_a', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  ('c9d00000-0000-0000-0000-0000000000a2', :'cap_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'ev_a', :'faz_a', 'transferencia', '2026-12-01', '2026-12-01 10:00:00+00', :'cap_a', 'app_campo', '{}', 1, 'aguardando_aprovacao', '1.0.0'),
  (:'ev_b', :'faz_b', 'transferencia', '2026-12-01', '2026-12-01 10:00:00+00', :'cap_a', 'app_campo', '{}', 1, 'aguardando_aprovacao', '1.0.0');

SET LOCAL ROLE service_role;
SELECT central.registrar_negativa_de_decisao(:'faz_a', :'ev_a', :'cap_a', 'transferencia_so_pelo_capataz_do_destino');
SELECT pg_temp.confere('D-991 · a negativa de decisão entra na auditoria com o decisor e o código', 
  'evento|' || :'ev_a' || '|insert|transferencia_so_pelo_capataz_do_destino|' || :'cap_a' || '|api',
  (SELECT tabela || '|' || registro_id || '|' || operacao || '|' || (depois ->> 'negativa_de_decisao') || '|'
          || autor_id || '|' || via
   FROM central.auditoria
   WHERE tabela = 'evento' AND registro_id = :'ev_a'));
SELECT pg_temp.confere('D-991 · a negativa não muda a situação do lançamento', 'aguardando_aprovacao',
  (SELECT situacao FROM central.evento WHERE id = :'ev_a'));
SELECT pg_temp.confere('D-991 · lançamento de outra fazenda é recusado', 'P0002',
  pg_temp.tenta(format('SELECT central.registrar_negativa_de_decisao(%L, %L, %L, %L)',
    :'faz_a', :'ev_b', :'cap_a', 'transferencia_so_pelo_capataz_do_destino')));

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons_a', 'aal2');
SELECT pg_temp.confere('D-825 · sessão de usuário não registra negativa direto', '42501',
  pg_temp.tenta(format('SELECT central.registrar_negativa_de_decisao(%L, %L, %L, %L)',
    :'faz_a', :'ev_a', :'cons_a', 'x')));

RESET ROLE;
SELECT pg_temp.confere('D-826 · a auditoria não aceita UPDATE nem DELETE', '23001|23001',
  pg_temp.tenta('UPDATE central.auditoria SET depois = ''{}''::jsonb')
  || '|' || pg_temp.tenta('DELETE FROM central.auditoria'));

\ir replica_local/fim.sql
