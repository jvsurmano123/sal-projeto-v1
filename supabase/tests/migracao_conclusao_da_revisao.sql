BEGIN;

\set cons    'e8000000-0000-0000-0000-0000000000a1'
\set outro   'e8000000-0000-0000-0000-0000000000a2'
\set cli     'e8100000-0000-0000-0000-0000000000a1'
\set faz     'e8200000-0000-0000-0000-0000000000a1'
\set faz_sem 'e8200000-0000-0000-0000-0000000000b1'
\set exe     'e8300000-0000-0000-0000-000000000001'
\set far     'e8400000-0000-0000-0000-0000000000a1'
\set lot     'e8500000-0000-0000-0000-0000000000a1'
\set pas     'e8600000-0000-0000-0000-0000000000a1'
\set rev_l   'e8700000-0000-0000-0000-0000000000a1'
\set rev_p   'e8700000-0000-0000-0000-0000000000b1'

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

CREATE FUNCTION pg_temp.concluir(p_fazenda text, p_revisor text, p_em text) RETURNS text LANGUAGE sql AS $$
  SELECT central.concluir_revisao_da_importacao(p_fazenda::uuid, p_revisor::uuid, p_em::timestamptz)::text;
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons@conclusao.teste', now()),
  (:'outro', 'outro@conclusao.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons', 'Renata Alves', 'maxima', true),
  (:'outro', 'Outro Consultor', 'maxima', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária Conclusão Ltda', '11444777000161', 'juridica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_sem', :'cli', 'Fazenda Nova', 'Cáceres', 'MT', 'America/Cuiaba');

INSERT INTO migracao.execucao (id, ambiente, executada_por, versao_script) VALUES (:'exe', 'local', 'teste', '0.1.0');
INSERT INTO migracao.de_para (id, tabela_origem, id_origem, tabela_destino, id_destino, execucao_id)
  VALUES (gen_random_uuid(), 'farms', :'far', 'fazenda', :'faz', :'exe');

INSERT INTO migracao.revisao_categoria_lote (id, fazenda_id, lote_origem_id, linha, cabecas, motivo, texto_origem, revisado_em)
  VALUES (:'rev_l', :'faz', :'lot', 1, 210, 'categoria', 'vaca', NULL);
INSERT INTO migracao.revisao_forrageira_pasto (id, fazenda_id, pasto_origem_id, revisado_em)
  VALUES (:'rev_p', :'faz', :'pas', NULL);

SELECT pg_temp.confere('D-830 · a tabela da conclusão tem RLS ligado e chave única por fazenda', 'true|revisao_concluida_pk',
  (SELECT c.relrowsecurity::text FROM pg_class c WHERE c.oid = 'migracao.revisao_concluida'::regclass) || '|' ||
  (SELECT k.conname FROM pg_constraint k WHERE k.conrelid = 'migracao.revisao_concluida'::regclass AND k.contype = 'p'));

SELECT pg_temp.confere('D-714 · quem está logado não chama a função de concluir: só o service_role (Edge Function)', 'false|false|true',
  has_function_privilege('anon', 'central.concluir_revisao_da_importacao(uuid, uuid, timestamptz)', 'EXECUTE')::text || '|' ||
  has_function_privilege('authenticated', 'central.concluir_revisao_da_importacao(uuid, uuid, timestamptz)', 'EXECUTE')::text || '|' ||
  has_function_privilege('service_role', 'central.concluir_revisao_da_importacao(uuid, uuid, timestamptz)', 'EXECUTE')::text);

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-830 · fazenda que não veio do app atual não tem revisão para concluir', '{"situacao": "sem_importacao"}',
  pg_temp.concluir(:'faz_sem', :'cons', '2026-12-02T13:30:00Z'));

SELECT pg_temp.confere('D-830 · com um lote sem categoria e um pasto sem forrageira, recusa e diz que faltam 2',
  '{"faltam": 2, "situacao": "com_pendencias"}',
  pg_temp.concluir(:'faz', :'cons', '2026-12-02T13:30:00Z'));

UPDATE migracao.revisao_categoria_lote
  SET categoria_codigo = 'vaca_com_cria', sexo = 'femea', era = '2022-01-01', revisor_id = :'cons', revisado_em = now()
  WHERE id = :'rev_l';

SELECT pg_temp.confere('D-830 · revisar o lote ainda deixa o pasto: faltam 1', '{"faltam": 1, "situacao": "com_pendencias"}',
  pg_temp.concluir(:'faz', :'cons', '2026-12-02T13:30:00Z'));

UPDATE migracao.revisao_forrageira_pasto
  SET forrageira_codigo = 'braquiarao', revisor_id = :'cons', revisado_em = now()
  WHERE id = :'rev_p';

SELECT pg_temp.confere('D-830 · com tudo revisado, conclui com quem e quando',
  format('{"situacao": "concluida", "revisor_id": "%s", "concluida_em": "2026-12-02T13:30:00+00:00"}', :'cons'),
  pg_temp.concluir(:'faz', :'cons', '2026-12-02T13:30:00Z'));

SELECT pg_temp.confere('D-830 · concluir de novo devolve a primeira conclusão e não grava outra', format('%s|1', :'cons'),
  (pg_temp.concluir(:'faz', :'outro', '2026-12-03T10:00:00Z')::jsonb ->> 'revisor_id') || '|' ||
  (SELECT count(*)::text FROM migracao.revisao_concluida WHERE fazenda_id = :'faz'));

SELECT pg_temp.confere('D-216 · a conclusão fica na auditoria com o autor e a via api', format('insert|%s|api', :'cons'),
  (SELECT a.operacao || '|' || a.autor_id || '|' || a.via FROM central.auditoria a
   WHERE a.tabela = 'revisao_concluida' AND a.registro_id = :'faz'));

RESET ROLE;

SELECT pg_temp.confere('D-826 · trigger recusa DELETE da conclusão até para o dono da tabela', '23001',
  pg_temp.tenta('DELETE FROM migracao.revisao_concluida'));

\ir replica_local/fim.sql
