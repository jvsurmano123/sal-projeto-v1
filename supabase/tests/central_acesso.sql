BEGIN;

\set adm    'ab000000-0000-0000-0000-0000000000a1'
\set ger    'ab000000-0000-0000-0000-0000000000a2'
\set adm_b  'ab000000-0000-0000-0000-0000000000b1'
\set gest   'ab000000-0000-0000-0000-0000000000c2'
\set dire   'ab000000-0000-0000-0000-0000000000c3'
\set novo   'ab000000-0000-0000-0000-0000000000d1'
\set novo_m 'ab000000-0000-0000-0000-0000000000d2'
\set reg    'ab100000-0000-0000-0000-000000000001'
\set reg_o  'ab100000-0000-0000-0000-000000000002'
\set cli_a  'ab200000-0000-0000-0000-0000000000a1'
\set cli_b  'ab200000-0000-0000-0000-0000000000b1'
\set faz_a  'ab300000-0000-0000-0000-0000000000a1'
\set faz_b  'ab300000-0000-0000-0000-0000000000b1'
\set ret_a  'ab400000-0000-0000-0000-0000000000a1'
\set ret_b  'ab400000-0000-0000-0000-0000000000b1'
\set cv1    'ab600000-0000-0000-0000-000000000001'
\set cv2    'ab600000-0000-0000-0000-000000000002'
\set cv_adm 'ab600000-0000-0000-0000-0000000000a9'
\set cv3    'ab600000-0000-0000-0000-000000000003'
\set cv4    'ab600000-0000-0000-0000-000000000004'
\set cv5    'ab600000-0000-0000-0000-000000000005'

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
CREATE FUNCTION pg_temp.resumo(p_letra text) RETURNS text LANGUAGE sql AS $$
  SELECT repeat(p_letra, 64)
$$;
CREATE FUNCTION pg_temp.linha_da_fazenda(p_id text, p_fazenda text, p_perfil text, p_retiros text, p_expira text DEFAULT '7 days')
RETURNS text LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'alvo', 'fazenda', 'fazenda_id', p_fazenda, 'perfil', p_perfil,
    'retiros', p_retiros::uuid[], 'email', 'pessoa@fazenda.teste', 'nome', 'Pessoa Convidada',
    'expira_em', now() + p_expira::interval)::text
$$;
CREATE FUNCTION pg_temp.linha_da_maxima(p_id text, p_papel text, p_regiao text) RETURNS text LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'alvo', 'maxima', 'regiao_id', p_regiao, 'papel_maxima', p_papel,
    'email', 'consultora@maxima.teste', 'nome', 'Consultora Nova', 'expira_em', now() + interval '7 days')::text
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'a' || right(u, 4) || '@acesso.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'adm_b', :'gest', :'dire', :'novo', :'novo_m']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Dono A', 'fazenda', false), (:'ger', 'Gerente A', 'fazenda', false), (:'adm_b', 'Dono B', 'fazenda', false),
  (:'gest', 'Gestor', 'maxima', true), (:'dire', 'Diretoria', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do acesso'), (:'reg_o', 'Outra região do acesso');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Cliente A', '48370521000191', 'juridica'), (:'cli_b', 'Cliente B', '27195834000192', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda A', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_b', :'cli_b', 'Fazenda B', 'MT', 'America/Cuiaba', NULL);
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Sede'), (:'ret_b', :'faz_b', 'Retiro de B');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz_a', 'admin'), (gen_random_uuid(), :'ger', :'faz_a', 'gerente'),
  (gen_random_uuid(), :'adm_b', :'faz_b', 'admin');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id IN (:'faz_a', :'faz_b');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'gest', 'gestor', :'reg'), (gen_random_uuid(), :'dire', 'diretoria', NULL);

SET ROLE service_role;
SELECT pg_temp.confere('D-053 · o dono convida o capataz da própria fazenda com retiro', 'ok',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm',
    pg_temp.linha_da_fazenda(:'cv1', :'faz_a', 'capataz', '{' || :'ret_a' || '}'), pg_temp.resumo('a'))));
SELECT pg_temp.confere('D-053 · o gerente não convida', '42501',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'ger',
    pg_temp.linha_da_fazenda(:'cv2', :'faz_a', 'vaqueiro', '{}'), pg_temp.resumo('b'))));
SELECT pg_temp.confere('D-053 · o dono de outra fazenda não convida para esta', '42501',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm_b',
    pg_temp.linha_da_fazenda(:'cv2', :'faz_a', 'vaqueiro', '{}'), pg_temp.resumo('b'))));
SELECT pg_temp.confere('D-053 · retiro de outra fazenda é recusado', '23503',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm',
    pg_temp.linha_da_fazenda(:'cv2', :'faz_a', 'capataz', '{' || :'ret_b' || '}'), pg_temp.resumo('b'))));
SELECT pg_temp.confere('D-053 · capataz sem retiro é recusado', '23514',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm',
    pg_temp.linha_da_fazenda(:'cv2', :'faz_a', 'capataz', '{}'), pg_temp.resumo('b'))));
SELECT pg_temp.confere('D-1003 · B4 · o admin convida outro admin da própria fazenda', 'ok',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm',
    pg_temp.linha_da_fazenda(:'cv_adm', :'faz_a', 'admin', '{}'), pg_temp.resumo('9'))));
SELECT pg_temp.confere('D-1003 · B4 · o admin não recebe retiro', '23514',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm',
    pg_temp.linha_da_fazenda(:'cv2', :'faz_a', 'admin', '{' || :'ret_a' || '}'), pg_temp.resumo('b'))));
SELECT pg_temp.confere('D-053 · resumo fora do formato SHA-256 é recusado: o token nunca é guardado em claro', '23514',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm',
    pg_temp.linha_da_fazenda(:'cv2', :'faz_a', 'vaqueiro', '{}'), 'TOKEN-EM-CLARO')));
SELECT pg_temp.confere('D-053 · convite vencido de propósito para o teste', 'ok',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm',
    pg_temp.linha_da_fazenda(:'cv3', :'faz_a', 'vaqueiro', '{}', '1 second'), pg_temp.resumo('c'))));
SELECT pg_temp.confere('D-050 · o gestor convida consultor da própria região', 'ok',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'gest',
    pg_temp.linha_da_maxima(:'cv4', 'consultor', :'reg'), pg_temp.resumo('d'))));
SELECT pg_temp.confere('D-050 · o gestor não convida consultor de outra região', '42501',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'gest',
    pg_temp.linha_da_maxima(:'cv5', 'consultor', :'reg_o'), pg_temp.resumo('e'))));
SELECT pg_temp.confere('D-050 · o gestor não convida outro gestor', '42501',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'gest',
    pg_temp.linha_da_maxima(:'cv5', 'gestor', :'reg'), pg_temp.resumo('e'))));
SELECT pg_temp.confere('D-050 · a diretoria convida gestor de qualquer região', 'ok',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire',
    pg_temp.linha_da_maxima(:'cv5', 'gestor', :'reg_o'), pg_temp.resumo('e'))));
SELECT pg_temp.confere('D-053 · o convite é achado pelo resumo, com quem convidou, fazenda e retiros',
  'Dono A|Fazenda A|["Sede"]|pendente',
  (SELECT concat_ws('|', c ->> 'quemConvidou', c ->> 'fazenda', c ->> 'nomesDosRetiros', c ->> 'situacao')
   FROM central.convite_pelo_resumo(pg_temp.resumo('a')) AS c));
SELECT pg_temp.confere('D-053 · resumo que não existe não acha nada', NULL,
  (SELECT central.convite_pelo_resumo(pg_temp.resumo('f'))::text));
RESET ROLE;

SET ROLE authenticated;
SELECT pg_temp.como(:'adm', 'aal1');
SELECT pg_temp.confere('D-053 · o dono lê os convites da própria fazenda', '2',
  (SELECT count(*)::text FROM central.convite WHERE id IN (:'cv1', :'cv2', :'cv3', :'cv4', :'cv5')));
SELECT pg_temp.confere('D-053 · ninguém da API lê o resumo do token', '42501',
  pg_temp.tenta('SELECT count(*) FROM seguranca.resumo_do_convite'));
SELECT pg_temp.confere('D-053 · a pessoa logada não cria convite direto', '42501',
  pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'adm',
    pg_temp.linha_da_fazenda(:'cv2', :'faz_a', 'vaqueiro', '{}'), pg_temp.resumo('b'))));
SELECT pg_temp.como(:'ger', 'aal1');
SELECT pg_temp.confere('D-053 · o gerente não lê os convites', '0',
  (SELECT count(*)::text FROM central.convite WHERE id IN (:'cv1', :'cv2', :'cv3', :'cv4', :'cv5')));
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-050 · a diretoria lê os convites da equipe Máxima', '2',
  (SELECT count(*)::text FROM central.convite WHERE alvo = 'maxima' AND id IN (:'cv4', :'cv5')));
SELECT pg_temp.como(:'dire', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator a diretoria não lê convites', '0',
  (SELECT count(*)::text FROM central.convite WHERE id IN (:'cv4', :'cv5')));
RESET ROLE;

SELECT pg_sleep(1.1);
SET ROLE service_role;
SELECT pg_temp.confere('D-053 · aceitar o convite cria a pessoa, o papel na fazenda e o vínculo', 'ok',
  pg_temp.tenta(format('SELECT central.aceitar_convite(%L, %L, %L)', :'cv1', :'novo', 'Pessoa Nova')));
SELECT pg_temp.confere('D-053 · a pessoa entra como capataz com o retiro do convite',
  'fazenda|capataz|1|usuario_fazenda|aceito',
  (SELECT concat_ws('|', u.tipo, uf.perfil, cardinality(uf.retiros), vf.papel_vinculo, c.situacao)
   FROM central.usuario u
   JOIN central.usuario_fazenda uf ON uf.usuario_id = u.id
   JOIN central.vinculo_fazenda vf ON vf.usuario_id = u.id AND vf.fazenda_id = uf.fazenda_id
   JOIN central.convite c ON c.aceito_por = u.id
   WHERE u.id = :'novo'));
SELECT pg_temp.confere('D-053 · o convite vale uma vez só', '40001',
  pg_temp.tenta(format('SELECT central.aceitar_convite(%L, %L, %L)', :'cv1', :'novo_m', 'Outra pessoa')));
SELECT pg_temp.confere('D-053 · convite vencido não é aceito', '40001',
  pg_temp.tenta(format('SELECT central.aceitar_convite(%L, %L, %L)', :'cv3', :'novo_m', 'Outra pessoa')));
SELECT pg_temp.confere('D-050 · o gerente não revoga o convite do dono', '42501',
  pg_temp.tenta(format('SELECT central.revogar_convite(%L, %L, 1)', :'ger', :'cv3')));
SELECT pg_temp.confere('D-053 · o dono revoga o próprio convite', 'ok',
  pg_temp.tenta(format('SELECT central.revogar_convite(%L, %L, 1)', :'adm', :'cv3')));
SELECT pg_temp.confere('D-053 · revogar de novo com a versão antiga é conflito', '40001',
  pg_temp.tenta(format('SELECT central.revogar_convite(%L, %L, 1)', :'adm', :'cv3')));
SELECT pg_temp.confere('D-740 · consultor aceita o convite da equipe Máxima', 'ok',
  pg_temp.tenta(format('SELECT central.aceitar_convite(%L, %L, %L)', :'cv4', :'novo_m', 'Consultora')));
SELECT pg_temp.confere('D-740 · consultor convidado entra na equipe da região com segundo fator obrigatório', 'maxima|t|consultor',
  (SELECT concat_ws('|', u.tipo, u.dois_fatores_obrigatorio, e.papel)
   FROM central.usuario u JOIN central.equipe_maxima e ON e.usuario_id = u.id WHERE u.id = :'novo_m'));
RESET ROLE;

SET ROLE authenticated;
SELECT pg_temp.como(:'adm', 'aal1');
SELECT pg_temp.confere('D-215 · sem aceite, a pessoa não tem aceite da versão vigente', '0',
  (SELECT count(*)::text FROM central.aceite_do_termo WHERE versao = (SELECT max(versao) FROM central.termo_de_uso)));
SELECT pg_temp.confere('D-215 · a pessoa lê o termo vigente', '3',
  (SELECT max(versao)::text FROM central.termo_de_uso));
SELECT pg_temp.confere('D-215 · versão que não é a vigente é recusada', '23514',
  pg_temp.tenta('SELECT central.aceitar_termo_de_uso(2)'));
SELECT pg_temp.confere('D-215 · o aceite grava a versão, a data e o uso anonimizado', 'ok',
  pg_temp.tenta('SELECT central.aceitar_termo_de_uso(3)'));
SELECT pg_temp.confere('D-215 · aceitar de novo não duplica', 'ok',
  pg_temp.tenta('SELECT central.aceitar_termo_de_uso(3)'));
SELECT pg_temp.confere('D-215 · uma linha de aceite, com uso anonimizado', '1|t',
  (SELECT concat_ws('|', count(*), bool_and(dados_anonimizados)) FROM central.aceite_do_termo));
SELECT pg_temp.confere('D-215 · a pessoa não grava aceite direto na tabela', '42501',
  pg_temp.tenta(format('INSERT INTO central.aceite_do_termo (usuario_id, versao, dados_anonimizados) VALUES (%L, 3, true)', :'adm')));
SELECT pg_temp.como(:'ger', 'aal1');
SELECT pg_temp.confere('D-215 · ninguém lê o aceite de outra pessoa', '0',
  (SELECT count(*)::text FROM central.aceite_do_termo));
SELECT pg_temp.como(:'gest', 'aal1');
SELECT pg_temp.confere('D-740 · a equipe Máxima sem segundo fator não aceita o termo', '42501',
  pg_temp.tenta('SELECT central.aceitar_termo_de_uso(3)'));
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-740 · com o segundo fator, aceita', 'ok',
  pg_temp.tenta('SELECT central.aceitar_termo_de_uso(3)'));
RESET ROLE;

SET ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT pg_temp.confere('D-215 · sem sessão não aceita termo', '42501',
  pg_temp.tenta('SELECT central.aceitar_termo_de_uso(3)'));
SELECT pg_temp.confere('D-053 · sem sessão não lê convite', '42501',
  pg_temp.tenta('SELECT count(*) FROM central.convite'));
RESET ROLE;

\ir replica_local/fim.sql
