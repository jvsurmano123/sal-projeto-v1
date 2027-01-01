BEGIN;

\set dt    'a9800000-0000-0000-0000-0000000000d1'
\set cons  'a9800000-0000-0000-0000-0000000000d2'
\set fora  'a9800000-0000-0000-0000-0000000000d3'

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
    (SELECT count(*) FROM central.padrao_versao WHERE tipo = 'trilha'),
    (SELECT count(*) FROM central.padrao_documento WHERE padrao_tipo = 'trilha'),
    (SELECT count(*) FROM central.padrao_rascunho WHERE tipo = 'trilha'))
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'p' || right(u, 4) || '@padroes.teste', now() FROM unnest(ARRAY[:'dt', :'cons', :'fora']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'dt', 'Diretoria técnica', 'maxima', true), (:'cons', 'Consultor', 'maxima', true),
  (:'fora', 'Pessoa sem vínculo', 'fazenda', false);
INSERT INTO central.equipe_maxima (id, usuario_id, papel) VALUES
  (gen_random_uuid(), :'dt', 'diretoria_tecnica'), (gen_random_uuid(), :'cons', 'consultor');

SELECT central.salvar_rascunho_do_padrao('trilha',
  '{"tipo":"trilha","artigos":[{"id":"a1","titulo":"PBC","trilha":"Primeiro mês","publico":"Consultor novo"}]}', :'dt');
SELECT pg_temp.confere('a v1 provisória dos nove padrões documentais nasce publicada', '9',
  (SELECT count(*)::text FROM central.padrao_versao v JOIN central.padrao_documento d ON d.padrao_versao_id = v.id
   WHERE v.numero = 1 AND v.estado = 'publicada'));
SELECT pg_temp.confere('D-047 · o rascunho aceita o tipo documental novo', '1',
  (SELECT count(*)::text FROM central.padrao_rascunho WHERE tipo = 'trilha' AND conteudo IS NOT NULL));

SELECT pg_temp.confere('D-047 · publicar a v2 grava a versão, o conteúdo e limpa o rascunho', 'ok',
  pg_temp.tenta(format($q$SELECT central.publicar_padrao_documental('trilha', 2,
    '{"tipo":"trilha","artigos":[{"id":"a1","titulo":"PBC","trilha":"Primeiro mês","publico":"Consultor novo"}]}',
    '2026-12-03', %L)$q$, :'dt')));
SELECT pg_temp.confere('D-047 · a v2 está publicada, com um conteúdo e o rascunho vazio', 'publicada|2|t',
  concat_ws('|', (SELECT estado FROM central.padrao_versao WHERE tipo = 'trilha' AND numero = 2),
    (SELECT count(*) FROM central.padrao_documento WHERE padrao_tipo = 'trilha'),
    (SELECT conteudo IS NULL FROM central.padrao_rascunho WHERE tipo = 'trilha')));
SELECT pg_temp.confere('D-216 · a publicação fica na auditoria com o autor', '1',
  (SELECT count(*)::text FROM central.auditoria a JOIN central.padrao_versao v ON v.id = a.registro_id
   WHERE a.tabela = 'padrao_versao' AND v.tipo = 'trilha' AND v.numero = 2 AND a.autor_id = :'dt'));
SELECT pg_temp.confere('publicar de novo a mesma versão é idempotente', 'ok',
  pg_temp.tenta(format($q$SELECT central.publicar_padrao_documental('trilha', 2, '{"tipo":"trilha","artigos":[]}',
    '2026-12-03', %L)$q$, :'dt')));
SELECT pg_temp.confere('D-047 · pular a v3 é recusado', '40001',
  pg_temp.tenta(format($q$SELECT central.publicar_padrao_documental('trilha', 4, '{"tipo":"trilha","artigos":[]}',
    '2026-12-03', %L)$q$, :'dt')));
SELECT pg_temp.confere('conteúdo de outro tipo é recusado', '23514',
  pg_temp.tenta(format($q$SELECT central.publicar_padrao_documental('trilha', 3, '{"tipo":"pops","pops":[]}',
    '2026-12-03', %L)$q$, :'dt')));
SELECT pg_temp.confere('padrão relacional não passa pela publicação documental', '23514',
  pg_temp.tenta(format($q$SELECT central.publicar_padrao_documental('categorias', 2, '{"tipo":"categorias"}',
    '2026-12-03', %L)$q$, :'dt')));
SELECT pg_temp.confere('D-047 · o conteúdo da versão publicada não muda', '23001',
  pg_temp.tenta($q$UPDATE central.padrao_documento SET conteudo = '{"tipo":"trilha","artigos":[]}' WHERE padrao_tipo = 'trilha'$q$));
SELECT pg_temp.confere('o conteúdo publicado não se apaga', '23001',
  pg_temp.tenta($q$DELETE FROM central.padrao_documento WHERE padrao_tipo = 'trilha'$q$));

SET ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('a equipe Máxima lê a versão publicada e o rascunho', '2|2|1', pg_temp.o_que_le());
SELECT pg_temp.confere('D-046 · ninguém publica direto pelo banco: só a Edge Function', '42501',
  pg_temp.tenta(format($q$SELECT central.publicar_padrao_documental('trilha', 2, '{"tipo":"trilha","artigos":[]}',
    '2026-12-03', %L)$q$, :'cons')));
SELECT pg_temp.confere('D-046 · ninguém grava o conteúdo direto', '42501',
  pg_temp.tenta($q$INSERT INTO central.padrao_documento (id, padrao_versao_id, padrao_tipo, conteudo)
    VALUES (gen_random_uuid(), gen_random_uuid(), 'trilha', '{"tipo":"trilha"}')$q$));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator a equipe não lê o padrão', '0|0|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'fora');
SELECT pg_temp.confere('quem não é da Máxima nem tem fazenda não lê o padrão', '0|0|0', pg_temp.o_que_le());
RESET ROLE;

\ir replica_local/fim.sql
