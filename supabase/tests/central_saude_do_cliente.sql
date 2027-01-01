BEGIN;

\set con  'db000000-0000-0000-0000-0000000000b1'
\set ges  'db000000-0000-0000-0000-0000000000b2'
\set dir  'db000000-0000-0000-0000-0000000000b3'
\set dono 'db000000-0000-0000-0000-0000000000b4'
\set cli  'db000000-0000-0000-0000-0000000000b5'
\set faz  'db000000-0000-0000-0000-0000000000b6'
\set sem  'db000000-0000-0000-0000-0000000000b7'
\set com  'db000000-0000-0000-0000-0000000000b8'
\set dtec 'db000000-0000-0000-0000-0000000000b9'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v text;
BEGIN
  EXECUTE p_sql INTO v;
  RETURN coalesce(v, 'vazio');
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.como(p_uid text, p_aal text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'con', 'consultor@d3.teste', now());
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'ges', 'gestor@d3.teste', now());
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'dir', 'diretora@d3.teste', now());
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'dono', 'dono@d3.teste', now());
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'dtec', 'diretoria.tecnica@d3.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'con', 'Consultor do D3', 'maxima');
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'ges', 'Gestor do D3', 'maxima');
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'dir', 'Diretora do D3', 'maxima');
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'dono', 'Dono do D3', 'fazenda');
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'dtec', 'Diretoria técnica do D3', 'maxima');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente do D3', '98765432100', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda do D3', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'con', :'faz', 'consultor_responsavel', 'equipe_maxima');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'ges', :'faz', 'gestor_regiao', 'equipe_maxima');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'dir', :'faz', 'diretoria', 'equipe_maxima');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'dono', :'faz', 'dono_cliente', 'usuario_fazenda');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'dtec', :'faz', 'diretoria_tecnica', 'equipe_maxima');

INSERT INTO central.saude_do_cliente
  (id, fazenda_id, cliente_id, situacao, nota_sem_satisfacao, faixa_sem_satisfacao, areas, componentes, regra_versao,
   calculado_em)
  VALUES (:'sem', :'faz', :'cli', 'calculada', 76, 'verde',
    '{"nutricao": "sem_base", "pastagem": "sem_base", "sanidade": "sem_base", "rebanho": "sem_base", "rotina": "sem_base"}',
    '{"alertas": 72, "rotina": 79}', '1', '2026-12-10T12:00:00Z');
INSERT INTO central.saude_do_cliente_completa
  (id, fazenda_id, cliente_id, situacao, nota, faixa, areas, componentes, regra_versao, assinatura, calculado_em)
  VALUES (:'com', :'faz', :'cli', 'calculada', 80, 'verde',
    '{"nutricao": "sem_base", "pastagem": "sem_base", "sanidade": "sem_base", "rebanho": "sem_base", "rotina": "sem_base"}',
    '{"alertas": 72, "rotina": 79, "satisfacao": 100}', '1', '{"satisfacao": 100}', '2026-12-10T12:00:00Z');

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'con');
SELECT pg_temp.confere('D-643 · o consultor lê a nota sem a satisfação', '76',
  (SELECT nota_sem_satisfacao::text FROM central.saude_do_cliente WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('D-643 · o consultor não lê a nota completa', '0',
  (SELECT count(*)::text FROM central.saude_do_cliente_completa));
SELECT pg_temp.confere('D-643 · D-727 · a nota do consultor não tem a assinatura com a satisfação', '42703',
  pg_temp.tenta(format('SELECT assinatura FROM central.saude_do_cliente WHERE fazenda_id = %L', :'faz')));
SELECT pg_temp.confere('D-643 · D-727 · o consultor não lê a assinatura da nota completa', 'vazio',
  pg_temp.tenta(format('SELECT assinatura FROM central.saude_do_cliente_completa WHERE fazenda_id = %L', :'faz')));
SELECT pg_temp.como(:'con', 'aal1');
SELECT pg_temp.confere('D-643 · o consultor sem segundo fator não lê nem a nota sem satisfação', '0',
  (SELECT count(*)::text FROM central.saude_do_cliente));
SELECT pg_temp.como(:'con');

SELECT pg_temp.como(:'ges');
SELECT pg_temp.confere('D-643 · o gestor lê a nota completa', '80',
  (SELECT nota::text FROM central.saude_do_cliente_completa WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('D-643 · o gestor lê a nota sem satisfação e as áreas', 'verde|sem_base',
  (SELECT faixa_sem_satisfacao || '|' || (areas ->> 'nutricao') FROM central.saude_do_cliente WHERE fazenda_id = :'faz'));

SELECT pg_temp.como(:'dir');
SELECT pg_temp.confere('D-643 · a diretoria lê a nota completa', '80',
  (SELECT nota::text FROM central.saude_do_cliente_completa WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('D-643 · a diretoria lê a nota sem satisfação', '76',
  (SELECT nota_sem_satisfacao::text FROM central.saude_do_cliente WHERE fazenda_id = :'faz'));

SELECT pg_temp.como(:'dtec');
SELECT pg_temp.confere('D-643 · a diretoria técnica não lê a nota completa nem a satisfação', '0',
  (SELECT count(*)::text FROM central.saude_do_cliente_completa));
SELECT pg_temp.confere('D-643 · a diretoria técnica lê a nota sem satisfação', '76',
  (SELECT nota_sem_satisfacao::text FROM central.saude_do_cliente WHERE fazenda_id = :'faz'));

SELECT pg_temp.como(:'ges', 'aal1');
SELECT pg_temp.confere('D-643 · o gestor sem segundo fator não lê a nota completa', '0',
  (SELECT count(*)::text FROM central.saude_do_cliente_completa));
SELECT pg_temp.como(:'dir', 'aal1');
SELECT pg_temp.confere('D-643 · a diretoria sem segundo fator não lê a nota completa', '0',
  (SELECT count(*)::text FROM central.saude_do_cliente_completa));

SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-643 · a fazenda não lê a nota sem satisfação', '0',
  (SELECT count(*)::text FROM central.saude_do_cliente));
SELECT pg_temp.confere('D-643 · a fazenda não lê a nota completa', '0',
  (SELECT count(*)::text FROM central.saude_do_cliente_completa));

RESET ROLE;
SET LOCAL ROLE service_role;
WITH troca AS (UPDATE central.saude_do_cliente SET calculado_em = now() WHERE fazenda_id = :'faz' RETURNING id)
INSERT INTO resultado (teste, esperado, obtido)
  SELECT 'D-727 · o motor grava a nota sem satisfação', '1', count(*)::text FROM troca;
WITH troca AS (UPDATE central.saude_do_cliente_completa SET calculado_em = now() WHERE fazenda_id = :'faz' RETURNING id)
INSERT INTO resultado (teste, esperado, obtido)
  SELECT 'D-727 · o motor grava a nota completa', '1', count(*)::text FROM troca;

\ir replica_local/fim.sql
