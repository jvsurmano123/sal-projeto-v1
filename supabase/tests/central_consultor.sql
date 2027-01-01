BEGIN;

\set adm    'ab000000-0000-0000-0000-0000000000a1'
\set ger    'ab000000-0000-0000-0000-0000000000a2'
\set cons   'ab000000-0000-0000-0000-0000000000c1'
\set cons_o 'ab000000-0000-0000-0000-0000000000c4'
\set gest   'ab000000-0000-0000-0000-0000000000c2'
\set reg    'ab100000-0000-0000-0000-000000000001'
\set reg_o  'ab100000-0000-0000-0000-000000000002'
\set cli_a  'ab200000-0000-0000-0000-0000000000a1'
\set faz_a  'ab300000-0000-0000-0000-0000000000a1'
\set ret_a  'ab400000-0000-0000-0000-0000000000a1'
\set pas_a  'ab400000-0000-0000-0000-0000000000a2'
\set vis    'ab600000-0000-0000-0000-000000000001'
\set desp   'ab600000-0000-0000-0000-000000000002'
\set desp_o 'ab600000-0000-0000-0000-000000000003'
\set ped    'ab600000-0000-0000-0000-000000000004'
\set cli_n  'ab200000-0000-0000-0000-0000000000e1'
\set faz_n  'ab300000-0000-0000-0000-0000000000e1'
\set ret_n  'ab400000-0000-0000-0000-0000000000e1'
\set lote_n 'ab400000-0000-0000-0000-0000000000e2'
\set k1     'ab700000-0000-0000-0000-000000000001'
\set k2     'ab700000-0000-0000-0000-000000000002'
\set k3     'ab700000-0000-0000-0000-000000000003'
\set k4     'ab700000-0000-0000-0000-000000000004'
\set k5     'ab700000-0000-0000-0000-000000000005'
\set k6     'ab700000-0000-0000-0000-000000000006'
\set k7     'ab700000-0000-0000-0000-000000000007'
\set k8     'ab700000-0000-0000-0000-000000000008'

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
CREATE FUNCTION pg_temp.despesa(p_id text, p_consultor text, p_versao int, p_visita text, p_situacao text) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'consultor_id', p_consultor, 'versao', p_versao, 'dia', '2026-12-02',
    'categoria', 'pedagio', 'km', NULL, 'valor', 18.4, 'detalhe', 'Praça BR-158',
    'foto_ref', 'despesa/' || p_id || '/recibo.jpg',
    'visita_id', p_visita, 'situacao', p_situacao,
    'motivo', CASE WHEN p_situacao = 'anulada' THEN 'Lancei duas vezes' END)
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'k' || right(u, 4) || '@consultor.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'cons', :'cons_o', :'gest']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Dono A', 'fazenda', false), (:'ger', 'Gerente A', 'fazenda', false),
  (:'cons', 'Consultor', 'maxima', true), (:'cons_o', 'Consultor de outra região', 'maxima', true),
  (:'gest', 'Gestor', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do consultor'), (:'reg_o', 'Outra região');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli_a', 'Cliente A', '61938274000155', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda A', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Sede');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome) VALUES (:'pas_a', :'faz_a', :'ret_a', 'Aroeira');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz_a', 'admin'), (gen_random_uuid(), :'ger', :'faz_a', 'gerente');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id = :'faz_a';
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'cons_o', 'consultor', :'reg_o'),
  (gen_random_uuid(), :'gest', 'gestor', :'reg');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01');
INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio)
VALUES (:'vis', :'faz_a', 1, :'cons', '2026-12-02', '08:00', 'Rotina', 'agendada', '[]', '');

SELECT pg_temp.confere('T-108 · a despesa da própria pessoa é gravada com a visita dela', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_despesa_do_consultor(%L, %L, 0, %L, %L)', :'k1', :'cons', '{"tipo":"lancar"}',
  pg_temp.despesa(:'desp', :'cons', 1, :'vis', 'lancada')::text)));
SELECT pg_temp.confere('T-108 · despesa ligada à visita de outro consultor é recusada', '23503', pg_temp.tenta(format(
  'SELECT central.guardar_despesa_do_consultor(%L, %L, 0, %L, %L)', :'k2', :'cons_o', '{"tipo":"lancar"}',
  pg_temp.despesa(:'desp_o', :'cons_o', 1, :'vis', 'lancada')::text)));
SELECT pg_temp.confere('T-108 · gravar despesa em nome de outra pessoa é recusado', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_despesa_do_consultor(%L, %L, 0, %L, %L)', :'k3', :'cons_o', '{"tipo":"lancar"}',
  pg_temp.despesa(:'desp_o', :'cons', 1, NULL, 'lancada')::text)));
SELECT central.guardar_despesa_do_consultor(:'k4', :'cons_o', 0, '{"tipo":"lancar"}', pg_temp.despesa(:'desp_o', :'cons_o', 1, NULL, 'lancada'));
SELECT pg_temp.confere('T-108 · anular com versão velha é recusado', '40001', pg_temp.tenta(format(
  'SELECT central.guardar_despesa_do_consultor(%L, %L, 3, %L, %L)', :'k5', :'cons', '{"tipo":"anular"}',
  pg_temp.despesa(:'desp', :'cons', 4, :'vis', 'anulada')::text)));
SELECT pg_temp.confere('T-108 · apagar a despesa é recusado', '23001',
  pg_temp.tenta(format('DELETE FROM central.despesa_do_consultor WHERE id = %L', :'desp')));

CREATE FUNCTION pg_temp.despesas_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.despesa_do_consultor
  WHERE id IN ('ab600000-0000-0000-0000-000000000002', 'ab600000-0000-0000-0000-000000000003')
$$;
SET ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('T-108 · o consultor lê só as próprias despesas', '1', pg_temp.despesas_que_le());
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('T-108 · o gestor lê as despesas da equipe da região, não as de outra', '1', pg_temp.despesas_que_le());
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('T-108 · o dono da fazenda não lê despesa de consultor', '0', pg_temp.despesas_que_le());
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o consultor não lê as despesas', '0', pg_temp.despesas_que_le());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('T-108 · o consultor não grava a despesa direto na tabela', '42501', pg_temp.tenta(format(
  'UPDATE central.despesa_do_consultor SET valor = 1 WHERE id = %L', :'desp')));
RESET ROLE;

INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, gravidade, titulo, detalhe, aberto_em, situacao)
VALUES (gen_random_uuid(), :'faz_a', 1, 'fazenda_sem_lancamentos', 'critico', 'Sem lançamentos há 5 dias', 'Fazenda A', now(), 'aberto');
SELECT pg_temp.confere('T-112 · o alerta da fazenda avisa o consultor responsável (crítico)', '1|danger',
  (SELECT count(*) || '|' || min(gravidade) FROM central.aviso_do_usuario WHERE usuario_id = :'cons' AND origem = 'alerta'));
INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao)
VALUES (:'ped', :'faz_a', 1, 'abate', 'Abate de 20 vacas', '', :'ger', now(), 'pendente');
SELECT pg_temp.confere('T-112 · pedido de abate avisa só o dono, não o gerente que pediu', 'adm',
  (SELECT string_agg(CASE usuario_id WHEN :'adm' THEN 'adm' ELSE 'outro' END, ',') FROM central.aviso_do_usuario
   WHERE origem = 'pedido_de_aprovacao' AND origem_id = :'ped'));
UPDATE central.pedido_de_aprovacao SET situacao = 'aprovado', versao = 2, decidido_por = :'adm', decidido_em = now() WHERE id = :'ped';
SELECT pg_temp.confere('T-112 · a decisão avisa quem pediu', '1|info',
  (SELECT count(*) || '|' || min(gravidade) FROM central.aviso_do_usuario WHERE usuario_id = :'ger' AND origem = 'decisao_do_pedido'));

CREATE FUNCTION pg_temp.avisos_nao_lidos() RETURNS text LANGUAGE sql AS $$
  SELECT count(*) FILTER (WHERE lida_em IS NULL) || '|' || count(*) FROM central.aviso_do_usuario
$$;
SET ROLE authenticated;
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('T-112 · cada pessoa lê só os próprios avisos', '1|1', pg_temp.avisos_nao_lidos());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('T-112 · marcar como lido não toca o aviso dos outros', '1',
  (SELECT central.marcar_avisos_como_lidos(ARRAY(SELECT id FROM central.aviso_do_usuario))::text));
SELECT pg_temp.confere('T-112 · o aviso marcado fica lido', '0|1', pg_temp.avisos_nao_lidos());
SELECT pg_temp.confere('T-112 · o aviso não é gravado direto na tabela', '42501', pg_temp.tenta(
  'UPDATE central.aviso_do_usuario SET lida_em = NULL'));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator não marca aviso como lido', '42501', pg_temp.tenta(
  'SELECT central.marcar_avisos_como_lidos(''{}'')'));
RESET ROLE;
SELECT pg_temp.confere('T-112 · o dono continua com o aviso não lido', '1',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'adm' AND lida_em IS NULL));

CREATE FUNCTION pg_temp.cliente_novo(p_documento text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', 'ab200000-0000-0000-0000-0000000000e1', 'versao', 1, 'nome', 'Agro Nova',
    'tipo_pessoa', 'juridica', 'documento', p_documento, 'consultor_id', 'ab000000-0000-0000-0000-0000000000c1',
    'fazendas', jsonb_build_array(jsonb_build_object('fazendaId', 'ab300000-0000-0000-0000-0000000000e1', 'nome', 'Fazenda Nova',
      'fuso', 'America/Cuiaba')))
$$;
SELECT pg_temp.confere('T-120 · CNPJ já cadastrado é recusado', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_cliente_novo(%L, %L, 0, %L, %L)', :'k6', :'cons', '{"tipo":"cadastrar"}',
  pg_temp.cliente_novo('61938274000155')::text)));
SELECT pg_temp.confere('T-120 · o cliente novo é gravado', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_cliente_novo(%L, %L, 0, %L, %L)', :'k7', :'cons', '{"tipo":"cadastrar"}',
  pg_temp.cliente_novo('70412586000133')::text)));
SELECT pg_temp.confere('T-120 · fica provisório, com a fazenda na região do consultor e ele responsável', 't|1|1|1',
  (SELECT concat_ws('|', (SELECT provisorio FROM central.cliente WHERE id = :'cli_n'),
    (SELECT count(*) FROM central.fazenda WHERE cliente_id = :'cli_n' AND regiao_id = :'reg'),
    (SELECT count(*) FROM central.atribuicao_cliente WHERE cliente_id = :'cli_n' AND consultor_id = :'cons' AND tipo = 'responsavel'),
    (SELECT count(*) FROM central.vinculo_fazenda WHERE fazenda_id = :'faz_n' AND usuario_id = :'cons' AND papel_vinculo = 'consultor_responsavel'))));

SELECT pg_temp.confere('T-121 · o retiro da implantação é gravado', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_item_da_implantacao(%L, %L, 0, %L, %L)', :'k8', :'cons', '{"tipo":"criar_retiro"}',
  jsonb_build_object('id', :'ret_n', 'fazenda_id', :'faz_n', 'versao', 1, 'nome', 'Sede')::text)));
SELECT pg_temp.confere('T-121 · retiro com nome repetido é recusado', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_item_da_implantacao(%L, %L, 0, %L, %L)', gen_random_uuid(), :'cons', '{"tipo":"criar_retiro"}',
  jsonb_build_object('id', gen_random_uuid(), 'fazenda_id', :'faz_n', 'versao', 1, 'nome', ' sede ')::text)));
SELECT pg_temp.confere('T-121 · lote em pasto de outra fazenda é recusado', '23503', pg_temp.tenta(format(
  'SELECT central.guardar_item_da_implantacao(%L, %L, 0, %L, %L)', gen_random_uuid(), :'cons', '{"tipo":"criar_lote"}',
  jsonb_build_object('id', :'lote_n', 'fazenda_id', :'faz_n', 'versao', 1, 'nome', 'Garrotes 1', 'pasto_id', :'pas_a',
    'categoria_id', (SELECT id FROM central.categoria_animal WHERE NOT tecnica ORDER BY ordem LIMIT 1), 'cabecas', 120)::text)));
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome) VALUES (gen_random_uuid(), :'faz_n', :'ret_n', 'Ipê');
SELECT pg_temp.confere('T-121 · o lote é gravado com evento, código e composição estimada', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_item_da_implantacao(%L, %L, 0, %L, %L)', gen_random_uuid(), :'cons', '{"tipo":"criar_lote"}',
  jsonb_build_object('id', :'lote_n', 'fazenda_id', :'faz_n', 'versao', 1, 'nome', 'Garrotes 1',
    'pasto_id', (SELECT id FROM central.pasto WHERE fazenda_id = :'faz_n'),
    'categoria_id', (SELECT id FROM central.categoria_animal WHERE NOT tecnica ORDER BY ordem LIMIT 1), 'cabecas', 120)::text)));
SELECT pg_temp.confere('T-121 · o lote tem código L-0001, 120 cabeças com idade estimada e o evento lote_criado', 'L-0001|120|t|1',
  (SELECT concat_ws('|', l.codigo, c.cabecas, c.era_estimada,
    (SELECT count(*) FROM central.evento e WHERE e.id = l.criado_por_evento_id AND e.tipo = 'lote_criado'))
   FROM central.lote l JOIN central.lote_composicao c ON c.lote_id = l.id WHERE l.id = :'lote_n'));

\ir replica_local/fim.sql
