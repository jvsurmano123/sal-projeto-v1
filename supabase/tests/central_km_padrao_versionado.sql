BEGIN;

\set dt 'b9000000-0000-0000-0000-0000000000f1'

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

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'dt', 'dt@km.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio)
  VALUES (:'dt', 'Diretoria técnica', 'maxima', true);

SELECT pg_temp.confere('D-978 · publica a v1 do km padrão', 'ok',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela_com_chave(%L, %L, %L, NULL)',
    'km_padrao', '{"km":[{"valor":1.2}]}', :'dt')));
SELECT pg_temp.confere('D-978 · a view lê o km da v1', '1.2000|1',
  (SELECT valor::text || '|' || numero::text FROM central.km_padrao_vigente));
SELECT pg_temp.confere('D-978 · publica a v2 com outro valor', 'ok',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela_com_chave(%L, %L, %L, NULL)',
    'km_padrao', '{"km":[{"valor":1.35}]}', :'dt')));
SELECT pg_temp.confere('D-978 · a v1 continua guardada', '2|1.2000',
  (SELECT count(*)::text || '|' || min(k.valor)::text
   FROM central.km_padrao k JOIN central.padrao_versao v ON v.id = k.padrao_versao_id
   WHERE v.tipo = 'km_padrao' AND v.estado = 'publicada'));
SELECT pg_temp.confere('D-978 · a vigente é a v2', '1.3500|2',
  (SELECT valor::text || '|' || numero::text FROM central.km_padrao_vigente));
SELECT pg_temp.confere('D-978 · km zero é recusado', '23514',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela_com_chave(%L, %L, %L, NULL)',
    'km_padrao', '{"km":[{"valor":0}]}', :'dt')));

CREATE TEMP TABLE versoes (id uuid) ON COMMIT DROP;
INSERT INTO versoes VALUES (central.publicar_padrao_de_tabela_com_chave('km_padrao',
  '{"km":[{"valor":1.35}]}', :'dt', 'km-1'));
INSERT INTO versoes VALUES (central.publicar_padrao_de_tabela_com_chave('km_padrao',
  '{"km":[{"valor":1.35}]}', :'dt', 'km-1'));
SELECT pg_temp.confere('C1 · a mesma chave devolve a mesma versão do km', '2|1',
  (SELECT count(*)::text FROM versoes) || '|' || (SELECT count(DISTINCT id)::text FROM versoes));
SELECT pg_temp.confere('C1 · a mesma chave não cria outra versão do km', '3',
  (SELECT count(*)::text FROM central.padrao_versao WHERE tipo = 'km_padrao' AND estado = 'publicada'));

\ir replica_local/fim.sql
