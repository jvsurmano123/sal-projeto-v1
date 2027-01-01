-- O token só vale enquanto a sessão dele existir, for da mesma pessoa e estiver no prazo.
BEGIN;

\set dir    'c5e50000-0000-0000-0000-0000000000d1'
\set vaq    'c5e50000-0000-0000-0000-0000000000a1'
\set cli    'c5e51000-0000-0000-0000-0000000000a1'
\set faz    'c5e52000-0000-0000-0000-0000000000a1'
\set outra  'c5e53000-0000-0000-0000-0000000000b1'
\set vence  'c5e53000-0000-0000-0000-0000000000b2'
\set agente 'c5e53000-0000-0000-0000-0000000000b3'
\set app    'c5e54000-0000-0000-0000-0000000000c1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text, p_sessao text, p_app text DEFAULT NULL) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_strip_nulls(json_build_object('sub', p_uid, 'role', 'authenticated',
    'aal', 'aal2', 'session_id', p_sessao, 'client_id', p_app))::text, true);
$$;

CREATE FUNCTION pg_temp.ve(p_fazenda text, p_usuario text) RETURNS text LANGUAGE sql AS $$
  SELECT format('%s|%s|%s',
    (SELECT count(*) FROM central.fazenda WHERE id = p_fazenda::uuid),
    central.sou_da_diretoria(),
    central.pessoa_desligou_na_fazenda(p_usuario::uuid, p_fazenda::uuid, 'ver_pbc'));
$$;

INSERT INTO auth.users (id, email) VALUES (:'dir', 'dir@sessao.test'), (:'vaq', 'vaq@sessao.test');
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'dir', 'Diretoria', 'maxima', true), (:'vaq', 'Vaqueiro', 'fazenda', true)
ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome, tipo = EXCLUDED.tipo, ativo = true;
INSERT INTO central.equipe_maxima (id, usuario_id, papel) VALUES (gen_random_uuid(), :'dir', 'diretoria');
INSERT INTO central.cliente (id, nome, provisorio) VALUES (:'cli', 'Cliente da sessão', true);
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES (:'faz', :'cli', 'Fazenda da sessão', 'MT', 'America/Cuiaba');
INSERT INTO auth.sessions (id, user_id, not_after) VALUES (:'vence', :'dir', now() - interval '1 minute');
INSERT INTO auth.sessions (id, user_id) VALUES (:'agente', :'dir');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dir', :'dir');
SELECT pg_temp.confere('sessão aberta lê a fazenda e usa as funções', '1|t|f', pg_temp.ve(:'faz', :'dir'));
SELECT pg_temp.como(:'dir', :'outra');
SELECT pg_temp.confere('sessão que não existe não lê nada', '0|f|t', pg_temp.ve(:'faz', :'dir'));
SELECT pg_temp.como(:'dir', NULL);
SELECT pg_temp.confere('token sem sessão não lê nada', '0|f|t', pg_temp.ve(:'faz', :'dir'));
SELECT pg_temp.como(:'dir', 'nao-e-uuid');
SELECT pg_temp.confere('sessão malformada não lê nada', '0|f|t', pg_temp.ve(:'faz', :'dir'));
SELECT pg_temp.como(:'dir', :'vaq');
SELECT pg_temp.confere('sessão de outra pessoa não lê nada', '0|f|t', pg_temp.ve(:'faz', :'dir'));
SELECT pg_temp.como(:'dir', :'vence');
SELECT pg_temp.confere('sessão vencida não lê nada', '0|f|t', pg_temp.ve(:'faz', :'dir'));
SELECT pg_temp.como(:'dir', :'agente', :'app');
SELECT pg_temp.confere('agente com sessão aberta continua entrando', '1|t|f', pg_temp.ve(:'faz', :'dir'));
RESET ROLE;

DELETE FROM auth.sessions WHERE id IN (:'agente', :'dir');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('agente com a autorização encerrada não lê nada', '0|f|t', pg_temp.ve(:'faz', :'dir'));
SELECT pg_temp.como(:'dir', :'dir');
SELECT pg_temp.confere('depois de encerrar, o mesmo token deixa de valer no pedido seguinte', '0|f|t', pg_temp.ve(:'faz', :'dir'));
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('o servidor, sem pessoa no token, continua lendo', '1',
  (SELECT count(*)::text FROM central.fazenda WHERE id = :'faz'));
RESET ROLE;

INSERT INTO auth.sessions (id, user_id) VALUES (:'dir', :'dir') ON CONFLICT (id) DO NOTHING;
INSERT INTO auth.refresh_tokens (token, user_id, session_id) VALUES ('renova-dir', :'dir', :'dir');
UPDATE central.usuario SET nome = 'Diretoria da prova' WHERE id = :'dir';
SELECT pg_temp.confere('mudar outro dado da pessoa não encerra a sessão', '2',
  (SELECT count(*)::text FROM auth.sessions WHERE user_id = :'dir'));
UPDATE central.usuario SET ativo = false WHERE id = :'dir';
SELECT pg_temp.confere('desativar encerra as sessões da pessoa, e só as dela', '0|0|1',
  (SELECT count(*) FROM auth.sessions WHERE user_id = :'dir') || '|' ||
  (SELECT count(*) FROM auth.refresh_tokens WHERE user_id = :'dir') || '|' ||
  (SELECT count(*) FROM auth.sessions WHERE user_id = :'vaq'));
UPDATE central.usuario SET ativo = true WHERE id = :'dir';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dir', :'dir');
SELECT pg_temp.confere('depois de reativar, o token antigo continua sem valer', '0|f|t', pg_temp.ve(:'faz', :'dir'));
RESET ROLE;

WITH RECURSIVE funcao AS (
  SELECT p.oid, p.proname::text AS nome, p.prosrc, p.prosecdef,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') AS exposta
  FROM pg_proc p
  WHERE p.pronamespace IN ('central'::regnamespace, 'migracao'::regnamespace)
    AND p.prorettype <> 'trigger'::regtype
), confere_sessao AS (
  SELECT nome FROM funcao WHERE nome = 'sessao_de_pessoa_ativa'
  UNION
  SELECT f.nome FROM funcao f JOIN confere_sessao c ON f.prosrc ~ ('\m' || c.nome || '\(')
)
SELECT pg_temp.confere('toda função exposta com direitos do dono confere a sessão', '',
  (SELECT coalesce(string_agg(f.nome, ', ' ORDER BY f.nome), '') FROM funcao f
   WHERE f.prosecdef AND f.exposta AND f.nome NOT IN (SELECT nome FROM confere_sessao)));

SELECT pg_temp.confere('toda tabela do central aberta a pessoas confere a sessão numa política restritiva', '',
  (SELECT coalesce(string_agg(c.relname, ', ' ORDER BY c.relname), '') FROM pg_class c
   WHERE c.relnamespace = 'central'::regnamespace AND c.relkind IN ('r', 'p')
     AND has_any_column_privilege('authenticated', c.oid, 'SELECT')
     AND NOT EXISTS (
       SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND NOT p.polpermissive
         AND pg_get_expr(p.polqual, p.polrelid) ~ 'sessao_(cumpre_o_segundo_fator|de_pessoa_ativa)')));

\ir replica_local/fim.sql
