BEGIN;

\set cons   'e1370000-0000-0000-0000-0000000000c1'
\set gest   'e1370000-0000-0000-0000-0000000000c2'
\set gest_o 'e1370000-0000-0000-0000-0000000000c3'
\set reg    'e1371000-0000-0000-0000-000000000001'
\set reg_o  'e1371000-0000-0000-0000-000000000002'
\set cli_a  'e1372000-0000-0000-0000-0000000000a1'
\set cli_b  'e1372000-0000-0000-0000-0000000000b1'
\set faz_a  'e1373000-0000-0000-0000-0000000000a1'
\set faz_b  'e1373000-0000-0000-0000-0000000000b1'
\set des1   'e1374000-0000-0000-0000-000000000001'
\set des2   'e1374000-0000-0000-0000-000000000002'
\set des3   'e1374000-0000-0000-0000-000000000003'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;
CREATE FUNCTION pg_temp.divergencias() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text
  FROM central.despesa_custo_da_maxima c
  FULL JOIN (
    SELECT consultor_id, competencia, sum(total) AS total, sum(repassado) AS repassado, sum(absorvido) AS absorvido
    FROM central.despesa_custo_da_maxima_por_cliente
    GROUP BY consultor_id, competencia
  ) p ON p.consultor_id = c.consultor_id AND p.competencia = c.competencia
  WHERE c.total IS DISTINCT FROM p.total
    OR c.repassado IS DISTINCT FROM p.repassado
    OR c.absorvido IS DISTINCT FROM p.absorvido
$$;
CREATE FUNCTION pg_temp.do_cliente(p_cliente text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(concat_ws('|', total, repassado, absorvido), ';'), 'vazio')
  FROM central.despesa_custo_da_maxima_por_cliente
  WHERE cliente_id IS NOT DISTINCT FROM p_cliente::uuid AND competencia = '2026-12-01'
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'p' || right(u, 4) || '@paridade.teste', now()
FROM unnest(ARRAY[:'cons', :'gest', :'gest_o']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora', 'maxima', true), (:'gest', 'Gestor', 'maxima', true),
  (:'gest_o', 'Gestor de outra região', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região P'), (:'reg_o', 'Outra região P');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Cliente P1', '48370521000191', 'juridica'), (:'cli_b', 'Cliente P2', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda P1', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_b', :'cli_b', 'Fazenda P2', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'gest', 'gestor', :'reg'),
  (gen_random_uuid(), :'gest_o', 'gestor', :'reg_o');

INSERT INTO central.despesa_do_consultor (id, consultor_id, versao, dia, categoria, valor, detalhe, situacao, repassar) VALUES
  (:'des1', :'cons', 1, '2026-12-03', 'hospedagem', 300, 'Hotel', 'aprovada', true),
  (:'des2', :'cons', 1, '2026-12-04', 'alimentacao', 50, 'Almoço', 'aprovada', false),
  (:'des3', :'cons', 1, '2026-12-05', 'pedagio', 70, 'Pedágio', 'enviada', true);
INSERT INTO central.despesa_parte (id, despesa_id, cliente_id, valor, repassar) VALUES
  (gen_random_uuid(), :'des1', :'cli_a', 200, true),
  (gen_random_uuid(), :'des1', :'cli_b', 100, false);

SELECT pg_temp.confere('D-981 · o cliente A recebe a parte repassada, fora do custo da Máxima', '200.00|200.00|0',
  pg_temp.do_cliente(:'cli_a'));
SELECT pg_temp.confere('D-981 · a parte absorvida do cliente B entra no custo da Máxima', '100.00|0|100.00',
  pg_temp.do_cliente(:'cli_b'));
SELECT pg_temp.confere('despesa sem rateio fica sem cliente e não cai em nenhum cliente', '50.00|0|50.00',
  pg_temp.do_cliente(NULL));
SELECT pg_temp.confere('D-1030 · a soma por cliente bate com o total por consultor da view do E3', '0', pg_temp.divergencias());

SET ROLE authenticated;
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('o gestor da região lê as despesas por cliente e a paridade continua', '0', pg_temp.divergencias());
SELECT pg_temp.confere('o gestor da região vê a parte do cliente A', '200.00|200.00|0', pg_temp.do_cliente(:'cli_a'));
SELECT pg_temp.como(:'gest_o');
SELECT pg_temp.confere('o gestor de outra região não lê as despesas por cliente', 'vazio', pg_temp.do_cliente(:'cli_a'));
RESET ROLE;

\ir replica_local/fim.sql
