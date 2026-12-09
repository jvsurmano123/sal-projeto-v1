BEGIN;

\set dt 'b9000000-0000-0000-0000-0000000000d1'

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

SELECT (now() AT TIME ZONE 'America/Cuiaba')::date AS hoje \gset

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'dt', 'dt@padroes-tabela.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio)
  VALUES (:'dt', 'Diretoria técnica', 'maxima', true);

SELECT pg_temp.confere('D-929 · a v1 semeada é a vigente antes de publicar', '1',
  (SELECT central.padrao_vigente_numero('categorias'))::text);
SELECT pg_temp.confere('D-929 · publica a v2 de categorias com conteúdo', 'ok',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela(%L, 0, %L, %L, %L)', 'categorias',
    '{"categorias":[{"codigo":"vaca_teste","nome":"Vaca teste","sexo":"femea","uaReferencia":1,"classeTamanhoLote":"novilhas_vacas","tecnica":false}]}',
    :'hoje', :'dt')));
SELECT pg_temp.confere('D-929 · a v1 continua publicada e a v2 entra', '2',
  (SELECT count(*) FROM central.padrao_versao WHERE tipo = 'categorias' AND estado = 'publicada')::text);
SELECT pg_temp.confere('D-929 · a vigente passa a ser a v2', '2',
  (SELECT central.padrao_vigente_numero('categorias'))::text);
SELECT pg_temp.confere('C3 · a view de categorias traz só a v2', '1|1',
  (SELECT count(*) FROM central.categoria_animal_vigente)::text
  || '|' || (SELECT count(DISTINCT padrao_versao ->> 'numero') FROM central.categoria_animal_vigente)::text);
SELECT pg_temp.confere('C2 · outra publicação com conteúdo diferente publica', 'ok',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela(%L, 0, %L, %L, %L)', 'categorias',
    '{"categorias":[{"codigo":"vaca_teste","nome":"Vaca teste","sexo":"femea","uaReferencia":1,"classeTamanhoLote":"novilhas_vacas","tecnica":false},{"codigo":"boi_teste","nome":"Boi teste","sexo":"macho","uaReferencia":1.2,"classeTamanhoLote":"engorda","tecnica":false}]}',
    :'hoje', :'dt')));
SELECT pg_temp.confere('C2 · as três versões ficam publicadas, sem sobrescrever', '3|3',
  (SELECT count(*) FROM central.padrao_versao WHERE tipo = 'categorias' AND estado = 'publicada')::text
  || '|' || (SELECT central.padrao_vigente_numero('categorias'))::text);
SELECT pg_temp.confere('C1 · publicar categorias vazio é recusado', '23514',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela(%L, 0, %L, %L, %L)', 'categorias',
    '{"categorias":[]}', :'hoje', :'dt')));
SELECT pg_temp.confere('C1 · código repetido no conteúdo é recusado pelo banco', '23505',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela(%L, 0, %L, %L, %L)', 'categorias',
    '{"categorias":[{"codigo":"repetido","nome":"Um","sexo":"femea","uaReferencia":1,"classeTamanhoLote":"novilhas_vacas","tecnica":false},{"codigo":"repetido","nome":"Dois","sexo":"femea","uaReferencia":1,"classeTamanhoLote":"novilhas_vacas","tecnica":false}]}',
    :'hoje', :'dt')));
SELECT pg_temp.confere('D-929 · publica raças e causas com o mesmo caminho', 'ok|ok',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela(%L, 0, %L, %L, %L)', 'racas',
    '{"racas":[{"codigo":"nelore_teste","nome":"Nelore teste"}]}', :'hoje', :'dt'))
  || '|' || pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela(%L, 0, %L, %L, %L)', 'causas_morte',
    '{"causasMorte":[{"codigo":"causa_teste","nome":"Causa teste","grupo":"outros"}]}', :'hoje', :'dt')));
SELECT pg_temp.confere('C3 · as views de raças e causas trazem um item cada', '1|1',
  (SELECT count(*) FROM central.raca_vigente)::text || '|' || (SELECT count(*) FROM central.causa_morte_vigente)::text);

\ir replica_local/fim.sql
