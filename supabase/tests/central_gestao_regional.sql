BEGIN;

\set adm    'a9800000-0000-0000-0000-0000000000a1'
\set ger    'a9800000-0000-0000-0000-0000000000a2'
\set cons   'a9800000-0000-0000-0000-0000000000c1'
\set cons2  'a9800000-0000-0000-0000-0000000000c5'
\set gest   'a9800000-0000-0000-0000-0000000000c2'
\set dire   'a9800000-0000-0000-0000-0000000000c3'
\set cons_o 'a9800000-0000-0000-0000-0000000000c4'
\set reg    'a9810000-0000-0000-0000-000000000001'
\set reg_o  'a9810000-0000-0000-0000-000000000002'
\set cli_a  'a9820000-0000-0000-0000-0000000000a1'
\set faz_a  'a9830000-0000-0000-0000-0000000000a1'
\set res    'a9860000-0000-0000-0000-000000000001'
\set res2   'a9860000-0000-0000-0000-000000000002'
\set ped    'a9860000-0000-0000-0000-000000000003'
\set k1     'a9870000-0000-0000-0000-000000000001'
\set k2     'a9870000-0000-0000-0000-000000000002'
\set k3     'a9870000-0000-0000-0000-000000000003'
\set k4     'a9870000-0000-0000-0000-000000000004'
\set k5     'a9870000-0000-0000-0000-000000000005'
\set k6     'a9870000-0000-0000-0000-000000000006'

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
CREATE FUNCTION pg_temp.o_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    (SELECT count(*) FROM central.resposta_de_satisfacao WHERE cliente_id = 'a9820000-0000-0000-0000-0000000000a1'),
    (SELECT count(*) FROM central.pedido_de_aprovacao WHERE fazenda_id = 'a9830000-0000-0000-0000-0000000000a1'),
    (SELECT count(*) FROM central.capacidade_do_consultor WHERE autor_id = 'a9800000-0000-0000-0000-0000000000c3'))
$$;
CREATE FUNCTION pg_temp.resposta(p_id text, p_autor text, p_nota int, p_quando text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'fazenda_id', 'a9830000-0000-0000-0000-0000000000a1', 'versao', 1,
    'nota', p_nota, 'comentario', 'Atende bem', 'respondente_id', p_autor, 'respondido_em', p_quando)
$$;
CREATE FUNCTION pg_temp.responsaveis() RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(u.nome || ':' || a.tipo || ':' || coalesce(a.fim::text, '-') || ':' || a.temporaria, ',' ORDER BY a.tipo, a.inicio, u.nome)
  FROM central.atribuicao_cliente a JOIN central.usuario u ON u.id = a.consultor_id
  WHERE a.cliente_id = 'a9820000-0000-0000-0000-0000000000a1'
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'r' || right(u, 4) || '@regional.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'cons', :'cons2', :'gest', :'dire', :'cons_o']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Dono', 'fazenda', false), (:'ger', 'Gerente', 'fazenda', false),
  (:'cons', 'Ana', 'maxima', true), (:'cons2', 'Carla', 'maxima', true), (:'gest', 'Gestor', 'maxima', true),
  (:'dire', 'Diretoria', 'maxima', true), (:'cons_o', 'Outra', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região regional'), (:'reg_o', 'Outra regional');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli_a', 'Cliente A', '48370521000191', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda A', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz_a', 'admin'), (gen_random_uuid(), :'ger', :'faz_a', 'gerente');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id = :'faz_a';
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'cons2', 'consultor', :'reg'),
  (gen_random_uuid(), :'gest', 'gestor', :'reg'), (gen_random_uuid(), :'dire', 'diretoria', NULL),
  (gen_random_uuid(), :'cons_o', 'consultor', :'reg_o');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01');
INSERT INTO central.capacidade_do_consultor (usuario_id, horas_por_mes, vigente_desde, autor_id) VALUES
  (:'cons', 120, '2026-01-01', :'dire'), (:'cons_o', 140, '2026-01-01', :'dire');

SELECT pg_temp.confere('D-641 · a resposta do dono é gravada com cliente e trimestre do fuso da fazenda', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_resposta_de_satisfacao(%L, %L, 0, %L, %L)', :'k1', :'adm', '{"tipo":"responder"}',
  pg_temp.resposta(:'res', :'adm', 9, '2027-01-01T02:00:00Z')::text)));
SELECT pg_temp.confere('o trimestre segue o dia da fazenda (31/12 em Cuiabá)', '2026-T4|a9820000-0000-0000-0000-0000000000a1',
  (SELECT trimestre || '|' || cliente_id FROM central.resposta_de_satisfacao WHERE id = :'res'));
SELECT pg_temp.confere('ENG-090 · repetir a chave não grava de novo', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_resposta_de_satisfacao(%L, %L, 0, %L, %L)', :'k1', :'adm', '{"tipo":"responder"}',
  pg_temp.resposta(:'res', :'adm', 9, '2027-01-01T02:00:00Z')::text)));
SELECT pg_temp.confere('D-641 · uma resposta por pessoa por trimestre', '23505', pg_temp.tenta(format(
  'SELECT central.guardar_resposta_de_satisfacao(%L, %L, 0, %L, %L)', :'k2', :'adm', '{"tipo":"responder"}',
  pg_temp.resposta(:'res2', :'adm', 3, '2026-12-03T12:00:00Z')::text)));
SELECT pg_temp.confere('nota fora de 0 a 10 é recusada', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_resposta_de_satisfacao(%L, %L, 0, %L, %L)', :'k3', :'ger', '{"tipo":"responder"}',
  pg_temp.resposta(:'res2', :'ger', 11, '2026-12-03T12:00:00Z')::text)));
SELECT pg_temp.confere('a resposta não muda depois de enviada', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_resposta_de_satisfacao(%L, %L, 1, %L, %L)', :'k4', :'adm', '{"tipo":"responder"}',
  pg_temp.resposta(:'res', :'adm', 2, '2026-12-03T12:00:00Z')::text)));
SELECT pg_temp.confere('D-216 · a resposta deixa auditoria com autor', '1|api',
  (SELECT count(*) || '|' || min(via) FROM central.auditoria WHERE registro_id = :'res' AND autor_id = :'adm'));

SELECT central.guardar_pedido_de_aprovacao(gen_random_uuid(), :'cons', 0, '{}', jsonb_build_object('id', :'ped',
  'fazenda_id', :'faz_a', 'versao', 1, 'tipo', 'entrega', 'titulo', 'PAN v3', 'detalhe', '', 'solicitante_id', :'cons',
  'solicitado_em', '2026-12-02T10:00:00Z', 'situacao', 'pendente'));

SELECT pg_temp.confere('o cliente não executa a gravação da carteira', '42501', pg_temp.tenta(
  'SET LOCAL ROLE authenticated; SELECT central.guardar_carteira_do_cliente(gen_random_uuid(), gen_random_uuid(), 1, ''{}'', ''{}'')'));
RESET ROLE;
SELECT pg_temp.confere('D-340 · gestor não passa cliente para consultor de outra região', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_carteira_do_cliente(%L, %L, 1, %L, %L)', :'k5', :'gest',
  jsonb_build_object('tipo', 'trocar_responsavel', 'consultorId', :'cons_o', 'inicio', '2026-12-03')::text,
  jsonb_build_object('id', :'cli_a')::text)));
SELECT pg_temp.confere('carteira com versão velha é recusada', '40001', pg_temp.tenta(format(
  'SELECT central.guardar_carteira_do_cliente(%L, %L, 4, %L, %L)', :'k5', :'gest',
  jsonb_build_object('tipo', 'trocar_responsavel', 'consultorId', :'cons2', 'inicio', '2026-12-03')::text,
  jsonb_build_object('id', :'cli_a')::text)));
SELECT pg_temp.confere('D-340 · trocar o responsável fecha o antigo e abre o novo', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_carteira_do_cliente(%L, %L, 1, %L, %L)', :'k5', :'gest',
  jsonb_build_object('tipo', 'trocar_responsavel', 'consultorId', :'cons2', 'inicio', '2026-12-03')::text,
  jsonb_build_object('id', :'cli_a')::text)));
SELECT pg_temp.confere('a carteira tem Ana até 03/12 e Carla dali em diante', 'Ana:responsavel:2026-12-03:false,Carla:responsavel:-:false',
  pg_temp.responsaveis());
SELECT pg_temp.confere('D-342 · a troca temporária entra com fim e volta sozinha', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_carteira_do_cliente(%L, %L, 2, %L, %L)', :'k6', :'dire',
  jsonb_build_object('tipo', 'troca_temporaria', 'consultorId', :'cons', 'inicio', '2026-12-10', 'fim', '2027-01-10')::text,
  jsonb_build_object('id', :'cli_a')::text)));
SELECT pg_temp.confere('a troca temporária fica marcada', '1',
  (SELECT count(*)::text FROM central.atribuicao_cliente WHERE cliente_id = :'cli_a' AND temporaria AND fim = '2027-01-10'));
SELECT pg_temp.confere('D-216 · a distribuição deixa auditoria com o autor', '3',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'atribuicao_cliente' AND autor_id IN (:'gest', :'dire')));
SELECT pg_temp.confere('o novo responsável ganha o vínculo com a fazenda', '1',
  (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'cons2' AND fazenda_id = :'faz_a' AND papel_vinculo = 'consultor_responsavel'));

SET ROLE authenticated;
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-642 · gestor lê satisfação, entrega para aprovar e capacidade da região', '1|1|1', pg_temp.o_que_le());
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-642 · diretoria lê satisfação, entrega e capacidade de todas as regiões', '1|1|2', pg_temp.o_que_le());
SELECT pg_temp.como(:'cons2');
SELECT pg_temp.confere('D-642 · consultor não lê satisfação nem capacidade dos outros', '0|1|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('o dono lê a própria resposta e não vê o pedido interno de entrega', '1|0|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('o gerente não lê a resposta do dono nem a entrega', '0|0|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'gest', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o gestor não lê nada disso', '0|0|0', pg_temp.o_que_le());
RESET ROLE;

\ir replica_local/fim.sql
