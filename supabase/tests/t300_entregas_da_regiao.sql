BEGIN;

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

SELECT pg_temp.confere('T-300 · D-1040 · a leitura das entregas da região roda com a RLS de quem chama', 'false',
  (SELECT p.prosecdef::text FROM pg_proc p WHERE p.oid = 'central.entregas_da_regiao(date)'::regprocedure));

SELECT pg_temp.confere('T-300 · D-1040 · só quem entrou chama a leitura das entregas da região', 'false|true',
  concat_ws('|',
    has_function_privilege('anon', 'central.entregas_da_regiao(date)', 'EXECUTE')::text,
    has_function_privilege('authenticated', 'central.entregas_da_regiao(date)', 'EXECUTE')::text));

SELECT pg_temp.confere('T-300 · D-1040 · sem sessão com o segundo fator a leitura é recusada', '42501',
  pg_temp.tenta('SELECT central.entregas_da_regiao(current_date - 30)'));

\ir replica_local/fim.sql
