BEGIN;

\set dire   'b2900000-0000-0000-0000-000000000001'
\set dire_2 'b2900000-0000-0000-0000-000000000002'
\set gest   'b2900000-0000-0000-0000-000000000003'
\set cons   'b2900000-0000-0000-0000-000000000004'
\set cons_s 'b2900000-0000-0000-0000-000000000005'
\set cons_t 'b2900000-0000-0000-0000-000000000006'
\set reg    'b2910000-0000-0000-0000-000000000001'
\set reg_s  'b2910000-0000-0000-0000-000000000002'
\set cli_a  'b2920000-0000-0000-0000-000000000001'
\set cli_b  'b2920000-0000-0000-0000-000000000002'
\set faz_a  'b2930000-0000-0000-0000-000000000001'
\set faz_b  'b2930000-0000-0000-0000-000000000002'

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
CREATE FUNCTION pg_temp.gerir(p_autor text, p_alvo text, p_comando jsonb) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.gerir_membro_da_equipe_maxima(gen_random_uuid(), %L, %L, %L)',
    p_autor, p_alvo, p_comando));
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'equipe' || right(u, 2) || '@b2.teste', now()
FROM unnest(ARRAY[:'dire', :'dire_2', :'gest', :'cons', :'cons_s', :'cons_t']) AS u;
INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio) VALUES
  (:'dire', 'Diretoria', 'equipe01@b2.teste', 'maxima', true),
  (:'dire_2', 'Outra diretoria', 'equipe02@b2.teste', 'maxima', true),
  (:'gest', 'Gestor', 'equipe03@b2.teste', 'maxima', true),
  (:'cons', 'Consultor', 'equipe04@b2.teste', 'maxima', true),
  (:'cons_s', 'Consultor do sul', 'equipe05@b2.teste', 'maxima', true),
  (:'cons_t', 'Consultor que vira gestor', 'equipe06@b2.teste', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região B2'), (:'reg_s', 'Região B2 sem gestor');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'dire', 'diretoria', NULL),
  (gen_random_uuid(), :'dire_2', 'diretoria', NULL),
  (gen_random_uuid(), :'gest', 'gestor', :'reg'),
  (gen_random_uuid(), :'cons', 'consultor', :'reg'),
  (gen_random_uuid(), :'cons_s', 'consultor', :'reg_s'),
  (gen_random_uuid(), :'cons_t', 'consultor', :'reg');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Cliente A', '48370521000191', 'juridica'),
  (:'cli_b', 'Cliente B', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda A', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_b', :'cli_b', 'Fazenda B', 'GO', 'America/Sao_Paulo', :'reg_s');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01'),
  (gen_random_uuid(), :'cli_b', :'cons_s', 'responsavel', '2026-01-01');

SELECT pg_temp.confere('o consultor tem vínculo com a fazenda do cliente antes de ser desativado', '1',
  (SELECT count(*) FROM central.vinculo_fazenda WHERE usuario_id = :'cons' AND fazenda_id = :'faz_a')::text);

SELECT pg_temp.confere('D-942 · o gestor não alcança consultor de outra região', '42501',
  pg_temp.gerir(:'gest', :'cons_s', '{"tipo":"desativar"}'));
SELECT pg_temp.confere('D-942 · o gestor não alcança outra diretoria', '42501',
  pg_temp.gerir(:'gest', :'dire', '{"tipo":"desativar"}'));
SELECT pg_temp.confere('D-942 · o gestor não promove consultor a gestor', '42501',
  pg_temp.gerir(:'gest', :'cons', format('{"tipo":"trocar_papel","papel":"gestor","regiaoId":"%s"}', :'reg')::jsonb));
SELECT pg_temp.confere('D-942 · o gestor não muda consultor para região que não gere', '42501',
  pg_temp.gerir(:'gest', :'cons', format('{"tipo":"trocar_regiao","regiaoId":"%s"}', :'reg_s')::jsonb));
SELECT pg_temp.confere('D-942 · o consultor não desativa ninguém', '42501',
  pg_temp.gerir(:'cons', :'cons_s', '{"tipo":"desativar"}'));
SELECT pg_temp.confere('D-942 · ninguém desativa a si mesmo', '42501',
  pg_temp.gerir(:'dire', :'dire', '{"tipo":"desativar"}'));

SELECT pg_temp.confere('D-942 · o gestor desativa consultor da própria região e a carteira vai para ele',
  '{"clientes": 1, "paraGestor": 1, "paraDiretoria": 0}',
  (SELECT central.gerir_membro_da_equipe_maxima(gen_random_uuid(), :'gest', :'cons', '{"tipo":"desativar"}')::text));
SELECT pg_temp.confere('desativar marca a pessoa inativa e mantém o papel', 'f|t',
  (SELECT format('%s|%s', u.ativo, e.ativo) FROM central.usuario u
   JOIN central.equipe_maxima e ON e.usuario_id = u.id WHERE u.id = :'cons'));
SELECT pg_temp.confere('desativar encerra a atribuição: o cliente fica sem consultor', '0',
  (SELECT count(*) FROM central.atribuicao_cliente a
   WHERE a.cliente_id = :'cli_a' AND (a.fim IS NULL OR a.fim > (now() AT TIME ZONE 'America/Cuiaba')::date))::text);
SELECT pg_temp.confere('desativar tira o vínculo derivado da fazenda na hora', '0',
  (SELECT count(*) FROM central.vinculo_fazenda WHERE usuario_id = :'cons')::text);
SELECT pg_temp.confere('cada mudança gera linha de auditoria com o autor', 'true',
  (SELECT (count(*) > 0)::text FROM central.auditoria
   WHERE tabela = 'usuario' AND registro_id::text = :'cons' AND autor_id::text = :'gest'));
SELECT pg_temp.confere('desativar duas vezes é recusado', '23514',
  pg_temp.gerir(:'dire', :'cons', '{"tipo":"desativar"}'));

SELECT pg_temp.confere('região sem gestor: a carteira vai para a diretoria',
  '{"clientes": 1, "paraGestor": 0, "paraDiretoria": 1}',
  (SELECT central.gerir_membro_da_equipe_maxima(gen_random_uuid(), :'dire', :'cons_s', '{"tipo":"desativar"}')::text));

SELECT pg_temp.confere('reativar devolve o acesso sem devolver clientes',
  '{"clientes": 0, "paraGestor": 0, "paraDiretoria": 0}',
  (SELECT central.gerir_membro_da_equipe_maxima(gen_random_uuid(), :'dire', :'cons', '{"tipo":"reativar"}')::text));
SELECT pg_temp.confere('depois de reativar, a pessoa está ativa e sem carteira', 't|0',
  (SELECT format('%s|%s', u.ativo,
    (SELECT count(*) FROM central.atribuicao_cliente a
     WHERE a.consultor_id = u.id AND (a.fim IS NULL OR a.fim > (now() AT TIME ZONE 'America/Cuiaba')::date)))
   FROM central.usuario u WHERE u.id = :'cons'));

SELECT central.gerir_membro_da_equipe_maxima('b2990000-0000-0000-0000-000000000001', :'dire', :'cons_t',
  format('{"tipo":"trocar_regiao","regiaoId":"%s"}', :'reg_s')::jsonb);
SELECT pg_temp.confere('a mesma chave repetida não grava de novo', 'true|1',
  format('%s|%s',
    central.gerir_membro_da_equipe_maxima('b2990000-0000-0000-0000-000000000001', :'dire', :'cons_t',
      format('{"tipo":"trocar_regiao","regiaoId":"%s"}', :'reg_s')::jsonb) ->> 'repetido',
    (SELECT count(*) FROM central.comando_da_gestao WHERE id = 'b2990000-0000-0000-0000-000000000001')));
SELECT pg_temp.confere('trocar a região desliga o lugar antigo e liga o novo', 'consultor:reg_s:t|consultor:reg:f',
  (SELECT string_agg(format('%s:%s:%s', e.papel, CASE e.regiao_id WHEN :'reg' THEN 'reg' ELSE 'reg_s' END, e.ativo), '|' ORDER BY e.ativo DESC)
   FROM central.equipe_maxima e WHERE e.usuario_id = :'cons_t'));
SELECT pg_temp.confere('trocar o papel para gestor da região', 'ok',
  pg_temp.gerir(:'dire', :'cons_t', format('{"tipo":"trocar_papel","papel":"gestor","regiaoId":"%s"}', :'reg_s')::jsonb));
SELECT pg_temp.confere('gestor sem região é recusado pela regra do papel', '23514',
  pg_temp.gerir(:'dire', :'cons_t', '{"tipo":"trocar_papel","papel":"gestor","regiaoId":null}'));

SELECT pg_temp.confere('a diretoria desativa outra diretoria enquanto houver duas', 'ok',
  pg_temp.gerir(:'dire', :'dire_2', '{"tipo":"desativar"}'));
SELECT pg_temp.confere('a última diretoria ativa não é desativada nem troca de papel por ninguém', '42501|42501|42501|42501|t',
  format('%s|%s|%s|%s|%s',
    pg_temp.gerir(:'dire', :'dire', '{"tipo":"desativar"}'),
    pg_temp.gerir(:'dire', :'dire', '{"tipo":"trocar_papel","papel":"diretoria_tecnica","regiaoId":null}'),
    pg_temp.gerir(:'dire_2', :'dire', '{"tipo":"desativar"}'),
    pg_temp.gerir(:'gest', :'dire', '{"tipo":"trocar_papel","papel":"diretoria_tecnica","regiaoId":null}'),
    (SELECT ativo FROM central.usuario WHERE id = :'dire')));
SELECT pg_temp.gerir(:'dire', :'dire_2', '{"tipo":"reativar"}');

INSERT INTO auth.sessions (id, user_id, created_at, updated_at) VALUES (:'cons', :'cons', now(), now());
SELECT pg_temp.como(:'cons');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('RLS · a pessoa ativa lê os próprios dados', '1',
  (SELECT count(*) FROM central.usuario WHERE id = :'cons')::text);
RESET ROLE;

SELECT central.gerir_membro_da_equipe_maxima(gen_random_uuid(), :'dire', :'cons', '{"tipo":"desativar"}');
SELECT pg_temp.como(:'cons');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('RLS · a pessoa desativada não lê nada do central, nem com aal2 válido', '0|0|0|0',
  (SELECT format('%s|%s|%s|%s',
    (SELECT count(*) FROM central.usuario WHERE id = :'cons'),
    (SELECT count(*) FROM central.regiao),
    (SELECT count(*) FROM central.cliente),
    (SELECT count(*) FROM central.equipe_maxima))));
RESET ROLE;

SELECT pg_temp.confere('a função de corte diz quem está ativo', 'f|t',
  format('%s|%s', central.pessoa_ativa(:'cons'), central.pessoa_ativa(:'gest')));

\ir replica_local/fim.sql
