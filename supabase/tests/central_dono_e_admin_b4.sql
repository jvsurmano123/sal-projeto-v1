BEGIN;

\set cons    'b4000000-0000-0000-0000-0000000000c1'
\set cons_o  'b4000000-0000-0000-0000-0000000000c2'
\set dire    'b4000000-0000-0000-0000-0000000000c3'
\set adm     'b4000000-0000-0000-0000-0000000000c4'
\set ger     'b4000000-0000-0000-0000-0000000000c5'
\set cap     'b4000000-0000-0000-0000-0000000000c6'
\set dono2   'b4000000-0000-0000-0000-0000000000c7'
\set semail  'b4000000-0000-0000-0000-0000000000c8'
\set semail2 'b4000000-0000-0000-0000-0000000000c9'
\set reg     'b4100000-0000-0000-0000-000000000001'
\set cli     'b4200000-0000-0000-0000-000000000001'
\set faz     'b4300000-0000-0000-0000-000000000001'
\set faz_o   'b4300000-0000-0000-0000-000000000002'
\set ret     'b4400000-0000-0000-0000-000000000001'
\set cv_adm  'b4500000-0000-0000-0000-000000000001'
\set cv_con  'b4500000-0000-0000-0000-000000000002'
\set cv_dir  'b4500000-0000-0000-0000-000000000003'
\set cv_x    'b4500000-0000-0000-0000-000000000004'
\set ped     'b4600000-0000-0000-0000-000000000001'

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
CREATE FUNCTION pg_temp.convite_de_admin(p_id text, p_fazenda text, p_email text) RETURNS text LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'alvo', 'fazenda', 'fazenda_id', p_fazenda, 'perfil', 'admin',
    'retiros', '{}'::uuid[], 'email', p_email, 'nome', 'Admin convidado',
    'expira_em', now() + interval '7 days')::text
$$;
CREATE FUNCTION pg_temp.convidar(p_autor text, p_id text, p_email text, p_resumo text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', p_autor,
    pg_temp.convite_de_admin(p_id, 'b4300000-0000-0000-0000-000000000001', p_email), repeat(p_resumo, 64)))
$$;
CREATE FUNCTION pg_temp.sem_email(p_id text, p_autor text, p_usuario text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format(
    'SELECT central.criar_pessoa_sem_email(%L, %L, %L, %L, %L, %L, %L, %L::uuid[], %L, %L)',
    p_id, 'b4300000-0000-0000-0000-000000000001', p_autor, 'Sócio ' || p_usuario, p_usuario,
    p_usuario || '@sem-email.central.invalid', 'admin', '{}', 'hash-' || p_usuario, now() + interval '24 hours'))
$$;
CREATE FUNCTION pg_temp.avisos_ao_consultor(p_admin text) RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.aviso_do_usuario a
  JOIN central.usuario_fazenda uf ON uf.id = a.origem_id
  WHERE a.usuario_id = 'b4000000-0000-0000-0000-0000000000c1' AND a.origem = 'admin_novo'
    AND uf.usuario_id = p_admin::uuid
$$;
CREATE FUNCTION pg_temp.donos(p_usuario text) RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.vinculo_fazenda
  WHERE usuario_id = p_usuario::uuid AND fazenda_id = 'b4300000-0000-0000-0000-000000000001'
    AND papel_vinculo = 'dono_cliente' AND origem = 'cliente_socio'
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'b4' || right(u, 4) || '@dono-e-admin.teste', now()
FROM unnest(ARRAY[:'cons', :'cons_o', :'dire', :'adm', :'ger', :'cap', :'dono2', :'semail', :'semail2']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora B4', 'maxima', true), (:'cons_o', 'Consultor de outra carteira', 'maxima', true),
  (:'dire', 'Diretoria B4', 'maxima', true), (:'adm', 'Admin Fundador', 'fazenda', false),
  (:'ger', 'Gerente B4', 'fazenda', false), (:'cap', 'Capataz B4', 'fazenda', false);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região B4');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente B4', '61850293000107', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda B4', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_o', :'cli', 'Outra fazenda B4', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret', :'faz', 'Sede');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'cons_o', 'consultor', :'reg'),
  (gen_random_uuid(), :'dire', 'diretoria', NULL);
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'cons', :'faz', 'consultor_responsavel', 'atribuicao_cliente'),
  (gen_random_uuid(), :'cons_o', :'faz_o', 'consultor_responsavel', 'atribuicao_cliente');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros) VALUES
  (gen_random_uuid(), :'adm', :'faz', 'admin', '{}'), (gen_random_uuid(), :'ger', :'faz', 'gerente', '{}'),
  (gen_random_uuid(), :'cap', :'faz', 'capataz', ARRAY[:'ret']::uuid[]);
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id = :'faz';
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'adm', :'faz', 'dono_cliente', 'cliente_socio');
INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao)
VALUES (:'ped', :'faz', 1, 'compra_venda', 'Compra de sal', 'Pedido do gerente', :'ger', now(), 'pendente');

SET ROLE service_role;
SELECT pg_temp.confere('B4 · D-1003 · o admin da fazenda convida outro admin', 'ok',
  pg_temp.convidar(:'adm', :'cv_adm', 'segundo.dono@fazenda-b4.teste', 'a'));
SELECT pg_temp.confere('B4 · D-1003 · o consultor responsável convida o admin', 'ok',
  pg_temp.convidar(:'cons', :'cv_con', 'socio.do.consultor@fazenda-b4.teste', 'b'));
SELECT pg_temp.confere('B4 · D-1003 · a diretoria convida o admin', 'ok',
  pg_temp.convidar(:'dire', :'cv_dir', 'socio.da.diretoria@fazenda-b4.teste', 'c'));
SELECT pg_temp.confere('B4 · o gerente não convida o admin', '42501',
  pg_temp.convidar(:'ger', :'cv_x', 'x@fazenda-b4.teste', 'd'));
SELECT pg_temp.confere('B4 · o capataz não convida o admin', '42501',
  pg_temp.convidar(:'cap', :'cv_x', 'x@fazenda-b4.teste', 'd'));
SELECT pg_temp.confere('B4 · o consultor de outra carteira não convida o admin', '42501',
  pg_temp.convidar(:'cons_o', :'cv_x', 'x@fazenda-b4.teste', 'd'));
SELECT pg_temp.confere('B4 · o capataz não cria o admin sem e-mail', '42501',
  pg_temp.sem_email(:'semail', :'cap', 'socio.b4.cap'));
RESET ROLE;

SET ROLE authenticated;
SELECT pg_temp.como(:'dono2', 'aal1');
SELECT pg_temp.confere('B4 · D-054 · antes do aceite, a pessoa não vê R$ nem o pedido da fazenda', 'f|0',
  concat_ws('|', central.ve_valores_em_reais(:'faz'), (SELECT count(*) FROM central.pedido_de_aprovacao)));
RESET ROLE;

SELECT pg_temp.confere('B4 · D-1003 · o segundo admin aceita o convite do dono', 'ok', pg_temp.tenta(format(
  'SELECT central.aceitar_convite(%L, %L, %L)', :'cv_adm', :'dono2', 'Segundo Dono')));
SELECT pg_temp.confere('B4 · D-1003 · o aceite de admin cria o vínculo do dono com o cliente', 'admin|1',
  concat_ws('|', (SELECT perfil FROM central.usuario_fazenda WHERE usuario_id = :'dono2' AND fazenda_id = :'faz'),
    pg_temp.donos(:'dono2')));
SELECT pg_temp.confere('B4 · D-1003 · o consultor do cliente recebe o aviso do admin novo', '1',
  pg_temp.avisos_ao_consultor(:'dono2'));
SELECT pg_temp.confere('B4 · o aviso do admin novo vai só ao consultor responsável, com a fazenda', 'info|Admin novo: Fazenda B4|t',
  (SELECT concat_ws('|', a.gravidade, a.titulo, a.fazenda_id = :'faz') FROM central.aviso_do_usuario a
   JOIN central.usuario_fazenda uf ON uf.id = a.origem_id WHERE a.origem = 'admin_novo' AND uf.usuario_id = :'dono2'));
SELECT pg_temp.confere('B4 · o consultor de outra carteira não recebe o aviso', '0',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'cons_o' AND origem = 'admin_novo'));

SET ROLE authenticated;
SELECT pg_temp.como(:'dono2', 'aal1');
SELECT pg_temp.confere('B4 · D-054 · D-055 · o dono passa a ver R$ e o pedido de aprovação da fazenda', 't|1',
  concat_ws('|', central.ve_valores_em_reais(:'faz'),
    (SELECT count(*) FROM central.pedido_de_aprovacao WHERE id = :'ped' AND situacao = 'pendente')));
RESET ROLE;
SELECT pg_temp.confere('B4 · D-055 · o dono está entre quem aprova o pedido da fazenda', 'true',
  (SELECT (:'dono2'::uuid = ANY (central.pessoas_da_fazenda_com_papel(:'faz', ARRAY['dono_cliente'], ARRAY[]::text[])))::text));

SET ROLE service_role;
SELECT pg_temp.confere('B4 · o dono cria o segundo admin sem e-mail', 'ok',
  pg_temp.sem_email(:'semail', :'adm', 'socio.b4.um'));
RESET ROLE;
SELECT pg_temp.confere('B4 · o admin sem e-mail criado pelo dono avisa o consultor, dizendo quem criou', '1|t',
  concat_ws('|', pg_temp.avisos_ao_consultor(:'semail'),
    (SELECT bool_and(a.texto LIKE '%por Admin Fundador%') FROM central.aviso_do_usuario a
     JOIN central.usuario_fazenda uf ON uf.id = a.origem_id WHERE a.origem = 'admin_novo' AND uf.usuario_id = :'semail')));

SET ROLE service_role;
SELECT pg_temp.confere('B4 · o consultor cria o admin sem e-mail', 'ok',
  pg_temp.sem_email(:'semail2', :'cons', 'socio.b4.dois'));
RESET ROLE;
SELECT pg_temp.confere('B4 · quem criou o admin não recebe aviso de si mesmo', '0',
  pg_temp.avisos_ao_consultor(:'semail2'));

SELECT set_config('central.autor_id', :'adm', true);
UPDATE central.usuario_fazenda SET perfil = 'admin', retiros = '{}' WHERE usuario_id = :'ger' AND fazenda_id = :'faz';
SELECT pg_temp.confere('B4 · D-1013 · o gerente promovido a admin vira dono do cliente e o consultor é avisado', '1|1',
  concat_ws('|', pg_temp.donos(:'ger'), pg_temp.avisos_ao_consultor(:'ger')));

UPDATE central.usuario_fazenda SET ativo = false WHERE usuario_id = :'semail' AND fazenda_id = :'faz';
SELECT pg_temp.confere('B4 · o admin desativado perde o dono', '0', pg_temp.donos(:'semail'));
UPDATE central.usuario_fazenda SET ativo = true WHERE usuario_id = :'semail' AND fazenda_id = :'faz';
SELECT pg_temp.confere('B4 · o admin reativado volta a ser dono e o consultor é avisado de novo', '1|2',
  concat_ws('|', pg_temp.donos(:'semail'), pg_temp.avisos_ao_consultor(:'semail')));

UPDATE central.usuario_fazenda SET perfil = 'admin', ativo = true WHERE usuario_id = :'dono2' AND fazenda_id = :'faz';
SELECT pg_temp.confere('B4 · mexer no admin que já era admin não gera aviso novo', '1',
  pg_temp.avisos_ao_consultor(:'dono2'));

CREATE FUNCTION pg_temp.promover_capataz(p_autor text, p_retiros jsonb) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.guardar_usuario_fazenda(gen_random_uuid(), %L, %s, %L, %L)', p_autor, uf.versao,
    '{"tipo":"ajustar"}',
    jsonb_build_object('id', uf.id, 'fazenda_id', uf.fazenda_id, 'usuario_id', uf.usuario_id, 'versao', uf.versao + 1,
      'perfil', 'admin', 'retiros', p_retiros, 'excecoes', '[]'::jsonb, 'ativo', true)::text))
  FROM central.usuario_fazenda uf
  WHERE uf.usuario_id = 'b4000000-0000-0000-0000-0000000000c6' AND uf.fazenda_id = 'b4300000-0000-0000-0000-000000000001'
$$;
SET ROLE service_role;
SELECT pg_temp.confere('B4 · quem não pode criar admin não promove pela gestão da equipe', '42501',
  pg_temp.promover_capataz(:'cons_o', '[]'::jsonb));
SELECT pg_temp.confere('B4 · o admin não fica com retiro pela gestão da equipe', '23514',
  pg_temp.promover_capataz(:'adm', jsonb_build_array(:'ret')));
SELECT pg_temp.confere('B4 · o dono promove o capataz a admin pela gestão da equipe', 'ok',
  pg_temp.promover_capataz(:'adm', '[]'::jsonb));
RESET ROLE;
SELECT pg_temp.confere('B4 · o promovido pela gestão vira dono e o consultor é avisado', '1|1',
  concat_ws('|', pg_temp.donos(:'cap'), pg_temp.avisos_ao_consultor(:'cap')));

SELECT pg_temp.confere('B4 · a preferência aceita o canal do aviso de admin novo', 'true',
  central.canais_de_aviso_validos('{"admin_novo": ["central", "push"]}'::jsonb)::text);
SELECT pg_temp.confere('B4 · ninguém grava a origem de aviso inventada', '23514', pg_temp.tenta(format(
  'INSERT INTO central.aviso_do_usuario (usuario_id, origem, origem_id, gravidade, titulo, texto) VALUES (%L, %L, %L, %L, %L, %L)',
  :'cons', 'admin_inventado', :'faz', 'info', 'x', 'x')));

SET ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('B4 · o consultor lê o aviso do admin novo na Central', '6',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE origem = 'admin_novo'));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o consultor não lê o aviso', '0',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE origem = 'admin_novo'));
RESET ROLE;

\ir replica_local/fim.sql
