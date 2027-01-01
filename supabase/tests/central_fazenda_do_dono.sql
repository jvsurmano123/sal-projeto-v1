BEGIN;

\set adm    'ad000000-0000-0000-0000-0000000000a1'
\set ger    'ad000000-0000-0000-0000-0000000000a2'
\set adm_b  'ad000000-0000-0000-0000-0000000000b1'
\set cons   'ad000000-0000-0000-0000-0000000000c1'
\set cli_a  'ad200000-0000-0000-0000-0000000000a1'
\set cli_b  'ad200000-0000-0000-0000-0000000000b1'
\set faz_a  'ad300000-0000-0000-0000-0000000000a1'
\set faz_b  'ad300000-0000-0000-0000-0000000000b1'
\set doc    'ad400000-0000-0000-0000-000000000001'
\set ver    'ad400000-0000-0000-0000-000000000002'
\set ent    'ad500000-0000-0000-0000-000000000001'
\set sha    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;
CREATE FUNCTION pg_temp.leituras() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.entrega_leitura
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'd' || right(u, 4) || '@dono.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'adm_b', :'cons']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Dono A', 'fazenda', false), (:'ger', 'Gerente A', 'fazenda', false),
  (:'adm_b', 'Dono B', 'fazenda', false), (:'cons', 'Consultor', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Cliente A', '48370521000191', 'juridica'), (:'cli_b', 'Cliente B', '27195834000192', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda A', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda B', 'MT', 'America/Cuiaba');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz_a', 'admin'), (gen_random_uuid(), :'ger', :'faz_a', 'gerente'),
  (gen_random_uuid(), :'adm_b', :'faz_b', 'admin');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id IN (:'faz_a', :'faz_b');
INSERT INTO central.equipe_maxima (id, usuario_id, papel) VALUES (gen_random_uuid(), :'cons', 'consultor');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01');

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'doc', :'faz_a', 'pan', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver', :'faz_a', :'doc', 1);
INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por)
VALUES (:'ent', :'faz_a', :'ver', :'faz_a' || '/' || :'ent' || '.pdf', :'sha', 1000, :'cons');

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-174 · o dono abre a entrega e a leitura fica registrada', 'ok|1',
  pg_temp.tenta(format('SELECT central.marcar_entrega_lida(%L)', :'ent')) || '|' || pg_temp.leituras());
SELECT pg_temp.confere('D-174 · abrir de novo não duplica nem muda a hora', 'ok|1',
  pg_temp.tenta(format('SELECT central.marcar_entrega_lida(%L)', :'ent')) || '|' || pg_temp.leituras());
SELECT pg_temp.confere('D-174 · a leitura guarda quem leu', :'adm',
  (SELECT usuario_id::text FROM central.entrega_leitura));
SELECT pg_temp.confere('ninguém grava direto na tabela de leituras', '42501',
  pg_temp.tenta(format('INSERT INTO central.entrega_leitura (entrega_id, fazenda_id, usuario_id) VALUES (%L, %L, %L)',
    :'ent', :'faz_a', :'adm')));

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-174 · a leitura é por pessoa: o gerente também registra a dele', 'ok|2',
  pg_temp.tenta(format('SELECT central.marcar_entrega_lida(%L)', :'ent')) || '|' || pg_temp.leituras());

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-174 · o consultor abrir não conta como ciência do cliente', '',
  coalesce((SELECT central.marcar_entrega_lida(:'ent'))::text, ''));
SELECT pg_temp.confere('D-174 · o consultor vê quando o cliente leu', '2', pg_temp.leituras());

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('dono de outra fazenda não marca nem lê a entrega', '42501|0',
  pg_temp.tenta(format('SELECT central.marcar_entrega_lida(%L)', :'ent')) || '|' || pg_temp.leituras());

SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · consultor sem segundo fator não lê nem marca', '0|42501',
  pg_temp.leituras() || '|' || pg_temp.tenta(format('SELECT central.marcar_entrega_lida(%L)', :'ent')));

RESET ROLE;
SELECT pg_temp.confere('D-216 · a leitura deixa auditoria com autor', '2|api',
  (SELECT count(*)::text || '|' || min(via) FROM central.auditoria WHERE tabela = 'entrega_leitura'));

\ir replica_local/fim.sql
