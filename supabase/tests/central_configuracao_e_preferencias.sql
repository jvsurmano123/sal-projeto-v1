BEGIN;

\set adm    'ab000000-0000-0000-0000-0000000000a1'
\set ger    'ab000000-0000-0000-0000-0000000000a2'
\set adm_b  'ab000000-0000-0000-0000-0000000000b1'
\set cons   'ab000000-0000-0000-0000-0000000000c1'
\set reg    'ab100000-0000-0000-0000-000000000001'
\set cli_a  'ab200000-0000-0000-0000-0000000000a1'
\set cli_b  'ab200000-0000-0000-0000-0000000000b1'
\set faz_a  'ab300000-0000-0000-0000-0000000000a1'
\set faz_b  'ab300000-0000-0000-0000-0000000000b1'
\set k1     'ab700000-0000-0000-0000-000000000001'
\set k2     'ab700000-0000-0000-0000-000000000002'
\set k3     'ab700000-0000-0000-0000-000000000003'
\set k4     'ab700000-0000-0000-0000-000000000004'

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
CREATE FUNCTION pg_temp.linha(p_fazenda text, p_versao int, p_saco numeric, p_veiculo numeric) RETURNS text LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_fazenda, 'fazenda_id', p_fazenda, 'versao', p_versao,
    'peso_do_saco_kg', p_saco, 'capacidade_do_veiculo_kg', p_veiculo)::text
$$;
CREATE FUNCTION pg_temp.guardar(p_chave text, p_autor text, p_esperada int, p_linha text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.guardar_configuracao_da_fazenda(%L, %L, %s, %L, %L)',
    p_chave, p_autor, p_esperada, '{"tipo":"salvar"}', p_linha))
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'p' || right(u, 4) || '@preferencias.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'adm_b', :'cons']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Dono A', 'fazenda', false), (:'ger', 'Gerente A', 'fazenda', false),
  (:'adm_b', 'Dono B', 'fazenda', false), (:'cons', 'Consultor', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região das preferências');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Cliente A', '11444777000161', 'juridica'), (:'cli_b', 'Cliente B', '45997418000153', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda A', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_b', :'cli_b', 'Fazenda B', 'MT', 'America/Cuiaba', NULL);
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz_a', 'admin'), (gen_random_uuid(), :'ger', :'faz_a', 'gerente'),
  (gen_random_uuid(), :'adm_b', :'faz_b', 'admin');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id IN (:'faz_a', :'faz_b');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01');

SELECT pg_temp.confere('T-284 · gerente não grava a configuração da fazenda', '23514',
  pg_temp.guardar(:'k1', :'ger', 0, pg_temp.linha(:'faz_a', 1, 30, 6000)));
SELECT pg_temp.confere('T-284 · admin de outra fazenda não grava', '23514',
  pg_temp.guardar(:'k1', :'adm_b', 0, pg_temp.linha(:'faz_a', 1, 30, 6000)));
SELECT pg_temp.confere('T-284 · o admin grava a versão 1', 'ok',
  pg_temp.guardar(:'k1', :'adm', 0, pg_temp.linha(:'faz_a', 1, 30, 6000)));
SELECT pg_temp.confere('ENG-090 · repetir a chave não grava de novo', 'ok',
  pg_temp.guardar(:'k1', :'adm', 0, pg_temp.linha(:'faz_a', 1, 30, 6000)));
SELECT pg_temp.confere('T-284 · o consultor responsável grava a versão 2', 'ok',
  pg_temp.guardar(:'k2', :'cons', 1, pg_temp.linha(:'faz_a', 2, 40, NULL)));
SELECT pg_temp.confere('T-284 · versão velha é recusada', '40001',
  pg_temp.guardar(:'k3', :'adm', 1, pg_temp.linha(:'faz_a', 2, 25, 6000)));
SELECT pg_temp.confere('T-284 · peso do saco acima de 100 kg é recusado', '23514',
  pg_temp.guardar(:'k4', :'adm', 2, pg_temp.linha(:'faz_a', 3, 150, 6000)));
SELECT pg_temp.confere('T-284 · fica a versão 2 com o saco de 40 kg e o veículo sem base', '2|40.00|',
  (SELECT versao || '|' || peso_do_saco_kg || '|' || coalesce(capacidade_do_veiculo_kg::text, '')
   FROM central.configuracao_da_fazenda WHERE fazenda_id = :'faz_a'));
SELECT pg_temp.confere('D-216 · cada versão deixa auditoria com autor', '2|api',
  (SELECT count(*) || '|' || min(via) FROM central.auditoria WHERE tabela = 'configuracao_da_fazenda' AND registro_id = :'faz_a'));
SELECT pg_temp.confere('T-284 · ninguém apaga a configuração', '23001',
  pg_temp.tenta(format('DELETE FROM central.configuracao_da_fazenda WHERE id = %L', :'faz_a')));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('T-284 · a equipe da fazenda lê a configuração', '1',
  (SELECT count(*)::text FROM central.configuracao_da_fazenda));
SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('T-284 · quem é de outra fazenda não lê', '0',
  (SELECT count(*)::text FROM central.configuracao_da_fazenda));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · consultor sem segundo fator não lê a configuração', '0',
  (SELECT count(*)::text FROM central.configuracao_da_fazenda));
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('T-284 · ninguém grava a configuração direto pela API', '42501',
  pg_temp.tenta(format('SELECT central.guardar_configuracao_da_fazenda(%L, %L, 2, %L, %L)', gen_random_uuid(), :'ger',
    '{}', pg_temp.linha(:'faz_a', 3, 30, 6000))));

SELECT pg_temp.confere('T-007 · a pessoa grava as próprias preferências pela primeira vez', '1',
  (SELECT central.salvar_minhas_preferencias(0, 'escuro', false, '{"alerta":["central","push"]}')::text));
SELECT pg_temp.confere('T-007 · lê só as próprias, com o que gravou', '1|escuro|false|["central", "push"]',
  (SELECT count(*) || '|' || min(tema) || '|' || bool_and(fotos_so_no_wifi) || '|' || min((canais -> 'alerta')::text)
   FROM central.preferencia_do_usuario));
SELECT pg_temp.confere('T-112 · mudar só os canais mantém o tema', '2|escuro',
  (SELECT central.salvar_minhas_preferencias(1, NULL, NULL, '{"entrega":["email"]}')::text || '|' ||
     (SELECT tema FROM central.preferencia_do_usuario)));
SELECT pg_temp.confere('T-112 · versão velha é recusada', '40001',
  pg_temp.tenta('SELECT central.salvar_minhas_preferencias(1, ''claro'', true, NULL)'));
SELECT pg_temp.confere('T-112 · canal que não existe é recusado', '23514',
  pg_temp.tenta('SELECT central.salvar_minhas_preferencias(2, NULL, NULL, ''{"alerta":["sms"]}'')'));
SELECT pg_temp.confere('T-112 · tipo de aviso que não existe é recusado', '23514',
  pg_temp.tenta('SELECT central.salvar_minhas_preferencias(2, NULL, NULL, ''{"promocao":["push"]}'')'));
SELECT pg_temp.confere('T-007 · ninguém escreve direto na tabela', '42501',
  pg_temp.tenta(format('UPDATE central.preferencia_do_usuario SET tema = %L', 'claro')));

SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('T-007 · outra pessoa não lê as preferências do gerente', '0',
  (SELECT count(*)::text FROM central.preferencia_do_usuario));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · consultor sem segundo fator não grava preferências', '42501',
  pg_temp.tenta('SELECT central.salvar_minhas_preferencias(0, ''claro'', true, NULL)'));
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-740 · com segundo fator o consultor grava', 'ok',
  pg_temp.tenta('SELECT central.salvar_minhas_preferencias(0, ''claro'', true, ''{}'')'));
SELECT pg_temp.confere('D-740 · e lê só a própria linha', '1|claro',
  (SELECT count(*) || '|' || min(tema) FROM central.preferencia_do_usuario));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o consultor não lê as próprias preferências', '0',
  (SELECT count(*)::text FROM central.preferencia_do_usuario));
RESET ROLE;

SELECT pg_temp.confere('D-216 · as preferências deixam auditoria com a própria pessoa como autor', '3|api',
  (SELECT count(*) || '|' || min(via) FROM central.auditoria
   WHERE tabela = 'preferencia_do_usuario' AND autor_id IN (:'ger', :'cons')));

\ir replica_local/fim.sql
