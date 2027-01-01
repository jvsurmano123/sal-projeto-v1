BEGIN;

\set dono   'd4d10000-0000-0000-0000-0000000000d1'
\set adm    'd4d10000-0000-0000-0000-0000000000d2'
\set ger    'd4d10000-0000-0000-0000-0000000000d3'
\set cap    'd4d10000-0000-0000-0000-0000000000d4'
\set cap2   'd4d10000-0000-0000-0000-0000000000d5'
\set cons   'd4d10000-0000-0000-0000-0000000000d6'
\set gest   'd4d10000-0000-0000-0000-0000000000d7'
\set gest_o 'd4d10000-0000-0000-0000-0000000000d8'
\set dire   'd4d10000-0000-0000-0000-0000000000d9'
\set dire2  'd4d10000-0000-0000-0000-0000000000da'
\set gest3  'd4d10000-0000-0000-0000-0000000000db'
\set reg3   'd4d20000-0000-0000-0000-000000000003'
\set faz3   'd4d40000-0000-0000-0000-000000000003'
\set pent3  'd4d70000-0000-0000-0000-000000000006'
\set reg    'd4d20000-0000-0000-0000-000000000001'
\set reg_o  'd4d20000-0000-0000-0000-000000000002'
\set cli    'd4d30000-0000-0000-0000-000000000001'
\set faz    'd4d40000-0000-0000-0000-000000000001'
\set faz2   'd4d40000-0000-0000-0000-000000000002'
\set pent2  'd4d70000-0000-0000-0000-000000000005'
\set pent   'd4d70000-0000-0000-0000-000000000001'
\set pcv    'd4d70000-0000-0000-0000-000000000002'
\set pab    'd4d70000-0000-0000-0000-000000000003'
\set ptr    'd4d70000-0000-0000-0000-000000000004'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
CREATE FUNCTION pg_temp.avisos(p_pedido text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(u.nome || '=' || split_part(a.titulo, ':', 1), ',' ORDER BY u.nome), '')
  FROM central.aviso_do_usuario a JOIN central.usuario u ON u.id = a.usuario_id
  WHERE a.origem = 'pedido_de_aprovacao' AND a.origem_id = p_pedido::uuid
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'd4d' || right(u, 2) || '@decide.teste', now()
FROM unnest(ARRAY[:'dono', :'adm', :'ger', :'cap', :'cap2', :'cons', :'gest', :'gest_o', :'dire', :'dire2', :'gest3']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'dono', 'a_dono', 'fazenda', false),
  (:'adm', 'b_admin', 'fazenda', false),
  (:'ger', 'c_gerente', 'fazenda', false),
  (:'cap', 'd_capataz', 'fazenda', false),
  (:'cap2', 'e_capataz_que_aprova', 'fazenda', false),
  (:'cons', 'f_consultora', 'maxima', true),
  (:'gest', 'g_gestor', 'maxima', true),
  (:'gest_o', 'h_gestor_de_outra_regiao', 'maxima', true),
  (:'dire', 'i_diretoria', 'maxima', true),
  (:'dire2', 'j_diretoria_inativa', 'maxima', true),
  (:'gest3', 'k_gestor_inativo', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região D4 quem decide'), (:'reg_o', 'Outra região D4 quem decide'),
  (:'reg3', 'Região D4 com gestor inativo');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente D4 quem decide', '42420000000576', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda D4 quem decide', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz2', :'cli', 'Fazenda D4 sem região', 'MT', 'America/Cuiaba', NULL),
  (:'faz3', :'cli', 'Fazenda D4 com gestor inativo', 'MT', 'America/Cuiaba', :'reg3');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, excecoes) VALUES
  (gen_random_uuid(), :'adm', :'faz', 'admin', '{}', '[]'),
  (gen_random_uuid(), :'ger', :'faz', 'gerente', '{}', '[]'),
  (gen_random_uuid(), :'cap', :'faz', 'capataz', '{}', '[]'),
  (gen_random_uuid(), :'cap2', :'faz', 'capataz', '{}', '[{"permissao":"aprovar","estado":"liga"}]');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), v.usuario::uuid, :'faz', v.papel, v.origem
FROM (VALUES
  (:'dono', 'dono_cliente', 'cliente_socio'), (:'adm', 'usuario_fazenda', 'usuario_fazenda'),
  (:'ger', 'usuario_fazenda', 'usuario_fazenda'), (:'cap', 'usuario_fazenda', 'usuario_fazenda'),
  (:'cap2', 'usuario_fazenda', 'usuario_fazenda')) AS v(usuario, papel, origem)
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'gest', 'gestor', :'reg'),
  (gen_random_uuid(), :'gest_o', 'gestor', :'reg_o'), (gen_random_uuid(), :'dire', 'diretoria', NULL),
  (gen_random_uuid(), :'dire2', 'diretoria', NULL),
  (gen_random_uuid(), :'gest3', 'gestor', :'reg3');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli', :'cons', 'responsavel', '2026-01-01');

SELECT pg_temp.confere('D-338 · só o gestor da região da fazenda é o gestor que decide (o de outra região fica fora)',
  'true', (central.gestores_da_regiao_da_fazenda(:'faz') = ARRAY[:'gest'::uuid])::text);

SELECT pg_temp.como(:'cons');
INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao)
VALUES (:'pent', :'faz', 1, 'entrega', 'PAN 2027 v2', 'Consultora em treinamento', :'cons', now(), 'pendente');
SELECT pg_temp.confere('D4 · D-338 · D-1031 · o pedido de entrega avisa só o gestor da região da fazenda, que decide',
  'g_gestor=Pedido aguardando aprovação', pg_temp.avisos(:'pent'));

UPDATE central.usuario SET ativo = false WHERE id = :'dire2';
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'dire2', :'faz2', 'diretoria', 'equipe_maxima')
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
SELECT pg_temp.confere('D4 · a diretoria inativa segue com vínculo na fazenda sem gestor (base do teste)', '1',
  (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'dire2' AND fazenda_id = :'faz2'));

INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao)
VALUES (:'pent2', :'faz2', 1, 'entrega', 'PAN 2027 v1', 'Fazenda sem gestor', :'cons', now(), 'pendente');
SELECT pg_temp.confere('D4 · D-1031 · sem gestor na região, o pedido de entrega avisa a diretoria ativa, que também decide, e mais ninguém',
  'i_diretoria=Pedido aguardando aprovação', pg_temp.avisos(:'pent2'));

UPDATE central.usuario SET ativo = false WHERE id = :'gest3';
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'gest3', :'faz3', 'gestor_regiao', 'equipe_maxima')
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao)
VALUES (:'pent3', :'faz3', 1, 'entrega', 'PAN 2027 v1', 'Único gestor inativo', :'cons', now(), 'pendente');
SELECT pg_temp.confere('D4 · D-1031 · o único gestor da região está inativo, mesmo com vínculo: o aviso vai à diretoria ativa',
  'i_diretoria=Pedido aguardando aprovação', pg_temp.avisos(:'pent3'));

SELECT pg_temp.como(:'cap');
INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao) VALUES
  (:'pcv', :'faz', 1, 'compra_venda', 'Venda de bezerros', 'Pedido do capataz', :'cap', now(), 'pendente'),
  (:'pab', :'faz', 1, 'abate', 'Abate de vacas', 'Pedido do capataz', :'cap', now(), 'pendente'),
  (:'ptr', :'faz', 1, 'transferencia', 'Transferir garrotes', 'Pedido do capataz', :'cap', now(), 'pendente');
SELECT pg_temp.confere('D4 · D-055 · compra e venda: quem decide recebe "aguardando aprovação" e o gerente, que só vê, "aguardando o admin aprovar"',
  'a_dono=Pedido aguardando aprovação,b_admin=Pedido aguardando aprovação,'
  || 'c_gerente=Pedido aguardando o admin aprovar,e_capataz_que_aprova=Pedido aguardando aprovação',
  pg_temp.avisos(:'pcv'));
SELECT pg_temp.confere('D4 · D-055 · abate: o mesmo texto para o gerente',
  'a_dono=Pedido aguardando aprovação,b_admin=Pedido aguardando aprovação,'
  || 'c_gerente=Pedido aguardando o admin aprovar,e_capataz_que_aprova=Pedido aguardando aprovação',
  pg_temp.avisos(:'pab'));
SELECT pg_temp.confere('D4 · D-055 · na transferência o gerente decide e recebe "aguardando aprovação"',
  'a_dono=Pedido aguardando aprovação,b_admin=Pedido aguardando aprovação,'
  || 'c_gerente=Pedido aguardando aprovação,e_capataz_que_aprova=Pedido aguardando aprovação',
  pg_temp.avisos(:'ptr'));

\ir replica_local/fim.sql
