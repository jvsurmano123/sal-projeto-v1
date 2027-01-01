BEGIN;

\set dire   'a9900000-0000-0000-0000-000000000001'
\set gest   'a9900000-0000-0000-0000-000000000002'
\set cons   'a9900000-0000-0000-0000-000000000003'
\set cons_o 'a9900000-0000-0000-0000-000000000004'
\set exist  'a9900000-0000-0000-0000-000000000005'
\set fazend 'a9900000-0000-0000-0000-000000000006'
\set supr   'a9900000-0000-0000-0000-000000000007'
\set reg    'a9910000-0000-0000-0000-000000000001'
\set reg_o  'a9910000-0000-0000-0000-000000000002'
\set nova   'a9910000-0000-0000-0000-000000000003'
\set cv_dir 'a9920000-0000-0000-0000-000000000001'
\set cv_out 'a9920000-0000-0000-0000-000000000002'
\set cv_exi 'a9920000-0000-0000-0000-000000000003'
\set cv_sup 'a9920000-0000-0000-0000-000000000004'
\set cv_dtr 'a9920000-0000-0000-0000-000000000005'
\set supor 'a9900000-0000-0000-0000-000000000008'
\set diret 'a9900000-0000-0000-0000-000000000009'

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
CREATE FUNCTION pg_temp.linha_do_convite(p_id text, p_email text, p_papel text, p_regiao text)
RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'alvo', 'maxima', 'regiao_id', p_regiao, 'papel_maxima', p_papel,
    'email', lower(p_email), 'nome', 'Convidado', 'expira_em', now() + interval '7 days')
$$;
CREATE FUNCTION pg_temp.resumo(p_semente text) RETURNS text LANGUAGE sql AS $$
  SELECT repeat(md5(p_semente), 2)
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'equipe' || right(u, 2) || '@b1.teste', now()
FROM unnest(ARRAY[:'dire', :'gest', :'cons', :'cons_o', :'exist', :'fazend', :'supr', :'supor', :'diret']) AS u;
INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio) VALUES
  (:'dire', 'Diretoria', 'equipe01@b1.teste', 'maxima', true),
  (:'gest', 'Gestor', 'equipe02@b1.teste', 'maxima', true),
  (:'cons', 'Consultor', 'equipe03@b1.teste', 'maxima', true),
  (:'cons_o', 'Consultor de fora', 'equipe04@b1.teste', 'maxima', true),
  (:'exist', 'Já tem conta', 'equipe05@b1.teste', 'maxima', false),
  (:'fazend', 'Usuário de fazenda', 'equipe06@b1.teste', 'fazenda', false),
  (:'supr', 'Suporte', 'equipe07@b1.teste', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região B1'), (:'reg_o', 'Região de fora');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'dire', 'diretoria', NULL),
  (gen_random_uuid(), :'gest', 'gestor', :'reg'),
  (gen_random_uuid(), :'cons', 'consultor', :'reg'),
  (gen_random_uuid(), :'cons_o', 'consultor', :'reg_o');

SELECT pg_temp.confere('D-999 · o papel suporte existe na equipe',
  'ok', pg_temp.tenta(format('INSERT INTO central.equipe_maxima (id, usuario_id, papel) VALUES (gen_random_uuid(), %L, %L)', :'supr', 'suporte')));

SELECT pg_temp.confere('diretoria convida consultor',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(:'cv_dir', 'novo1@b1.teste', 'consultor', :'reg'), pg_temp.resumo('cv_dir'))));
SELECT pg_temp.confere('diretoria convida gestor',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo2@b1.teste', 'gestor', :'reg'), pg_temp.resumo('cv_gestor'))));
SELECT pg_temp.confere('diretoria convida diretoria',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo3@b1.teste', 'diretoria', NULL), pg_temp.resumo('cv_diretoria'))));
SELECT pg_temp.confere('diretoria convida diretoria técnica',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo4@b1.teste', 'diretoria_tecnica', NULL), pg_temp.resumo('cv_tecnica'))));
SELECT pg_temp.confere('diretoria convida suporte',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo5@b1.teste', 'suporte', NULL), pg_temp.resumo('cv_suporte'))));

SELECT pg_temp.confere('gestor convida consultor da própria região',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'gest', pg_temp.linha_do_convite(:'cv_out', 'novo6@b1.teste', 'consultor', :'reg'), pg_temp.resumo('cv_gest_ok'))));
SELECT pg_temp.confere('gestor não convida outro gestor',
  '42501', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'gest', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo7@b1.teste', 'gestor', :'reg'), pg_temp.resumo('g_gestor'))));
SELECT pg_temp.confere('gestor não convida diretoria',
  '42501', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'gest', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo8@b1.teste', 'diretoria', :'reg'), pg_temp.resumo('g_diretoria'))));
SELECT pg_temp.confere('gestor não convida suporte',
  '42501', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'gest', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo9@b1.teste', 'suporte', :'reg'), pg_temp.resumo('g_suporte'))));
SELECT pg_temp.confere('gestor não convida consultor de outra região',
  '42501', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'gest', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo10@b1.teste', 'consultor', :'reg_o'), pg_temp.resumo('g_outra'))));
SELECT pg_temp.confere('consultor não convida',
  '42501', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'cons', pg_temp.linha_do_convite(gen_random_uuid()::text, 'novo11@b1.teste', 'consultor', :'reg'), pg_temp.resumo('c_convida'))));
SELECT pg_temp.confere('convite para quem já está na equipe é recusado',
  '23514', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(gen_random_uuid()::text, 'equipe03@b1.teste', 'consultor', :'reg'), pg_temp.resumo('ja_equipe'))));
SELECT pg_temp.confere('convite para usuário de fazenda é recusado',
  '23514', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(gen_random_uuid()::text, 'equipe06@b1.teste', 'consultor', :'reg'), pg_temp.resumo('fazenda'))));

SELECT pg_temp.confere('diretoria cria região',
  'ok', pg_temp.tenta(format('SELECT central.criar_regiao(%L, %L, %L)', :'dire', :'nova', ' Região Nova ')));
SELECT pg_temp.confere('diretoria renomeia região',
  'ok', pg_temp.tenta(format('SELECT central.renomear_regiao(%L, %L, %L)', :'dire', :'nova', 'Região Renomeada')));
SELECT pg_temp.confere('gestor não cria região',
  '42501', pg_temp.tenta(format('SELECT central.criar_regiao(%L, %L, %L)', :'gest', gen_random_uuid()::text, 'Região do gestor')));
SELECT pg_temp.confere('gestor não renomeia região',
  '42501', pg_temp.tenta(format('SELECT central.renomear_regiao(%L, %L, %L)', :'gest', :'nova', 'Sequestrada')));
SELECT pg_temp.confere('a região renomeada e a original ficam como ficaram',
  'Região B1|Região Renomeada',
  (SELECT string_agg(nome, '|' ORDER BY nome) FROM central.regiao WHERE id IN (:'nova', :'reg')));

SELECT pg_temp.confere('diretoria convida o e-mail que já tem conta',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(:'cv_exi', 'equipe05@b1.teste', 'consultor', :'reg'), pg_temp.resumo('cv_exist'))));

SELECT central.aceitar_convite(:'cv_exi', :'exist', 'Já tem conta');
SELECT pg_temp.confere('D-947 · aceitar com conta existente não duplica usuario, liga o 2º fator e vincula',
  '1|t|1|' || :'exist',
  (SELECT format('%s|%s|%s|%s',
    (SELECT count(*) FROM central.usuario WHERE email = 'equipe05@b1.teste'),
    (SELECT dois_fatores_obrigatorio FROM central.usuario WHERE id = :'exist'),
    (SELECT count(*) FROM central.equipe_maxima WHERE usuario_id = :'exist' AND ativo AND regiao_id = :'reg'),
    (SELECT aceito_por FROM central.convite WHERE id = :'cv_exi'))));

SELECT pg_temp.confere('diretoria convida suporte sem região',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(:'cv_sup', 'novo12@b1.teste', 'suporte', NULL), pg_temp.resumo('cv_suporte_novo'))));
SELECT pg_temp.confere('diretoria convida diretoria sem região',
  'ok', pg_temp.tenta(format('SELECT central.criar_convite(%L, %L, %L)', :'dire', pg_temp.linha_do_convite(:'cv_dtr', 'novo13@b1.teste', 'diretoria', NULL), pg_temp.resumo('cv_diretoria_nova'))));

SELECT central.aceitar_convite(:'cv_sup', :'supor', 'Novo Suporte');
SELECT central.aceitar_convite(:'cv_dtr', :'diret', 'Nova Diretoria');
SELECT pg_temp.confere('D-1008 · aceite de suporte e de diretoria grava a equipe sem região',
  'diretoria:-|suporte:-',
  (SELECT string_agg(papel || ':' || coalesce(regiao_id::text, '-'), '|' ORDER BY papel)
   FROM central.equipe_maxima WHERE usuario_id IN (:'supor', :'diret')));

SELECT pg_temp.como(:'supr');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('D-999 · o suporte não lê a auditoria',
  '0', (SELECT count(*) FROM central.auditoria)::text);
RESET ROLE;

SELECT pg_temp.como(:'dire');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('a diretoria lê a auditoria', 'true',
  (SELECT (count(*) > 0)::text FROM central.auditoria));
RESET ROLE;

SELECT pg_temp.como(:'gest');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('RLS · gestor vê o convite da própria região e não o de fora',
  '1|0',
  (SELECT format('%s|%s',
    (SELECT count(*) FROM central.convite WHERE id = :'cv_out'),
    (SELECT count(*) FROM central.convite WHERE regiao_id = :'reg_o')))
  || '');
RESET ROLE;

SELECT pg_temp.como(:'dire');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('RLS · a diretoria lê o convite da Máxima criado pelo gestor (política de quem convidou ou é diretoria)',
  '1', (SELECT count(*) FROM central.convite WHERE id = :'cv_out') || '');
RESET ROLE;

SELECT pg_temp.como(:'cons');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('RLS · o consultor não lê convite da Máxima de outra pessoa',
  '0', (SELECT count(*) FROM central.convite WHERE alvo = 'maxima') || '');
RESET ROLE;

SELECT pg_temp.como(:'dire', 'aal1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('2º fator · sem aal2 a diretoria não lê convite',
  '0', (SELECT count(*) FROM central.convite WHERE id = :'cv_out') || '');
RESET ROLE;

SELECT pg_temp.como(:'gest', 'aal1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('2º fator · sem aal2 o gestor não lê convite',
  '0', (SELECT count(*) FROM central.convite WHERE id = :'cv_out') || '');
RESET ROLE;

\ir replica_local/fim.sql
