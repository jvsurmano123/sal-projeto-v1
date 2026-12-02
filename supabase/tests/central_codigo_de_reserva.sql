BEGIN;

\set cons  'c0000000-0000-0000-0000-00000000d740'
\set outro 'c0000000-0000-0000-0000-00000000d741'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE TEMP TABLE codigos (geracao int, codigo text) ON COMMIT DROP;
GRANT ALL ON codigos TO authenticated;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text, p_aal text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons-2fa@central.teste', now()),
  (:'outro', 'outro-2fa@central.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora com 2FA', 'maxima', true),
  (:'outro', 'Outro consultor', 'maxima', true);
INSERT INTO auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret) VALUES
  ('d7400000-0000-0000-0000-000000000001', :'cons', NULL, 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP');

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · só com o código do app autenticador confirmado (aal2) se geram códigos de reserva',
  '42501', pg_temp.tenta('SELECT central.gerar_codigos_de_reserva()'));

SELECT pg_temp.como(:'cons', 'aal2');
INSERT INTO codigos SELECT 1, unnest(central.gerar_codigos_de_reserva());
SELECT pg_temp.confere('T-004 · são 8 códigos de reserva, diferentes, no formato XXXXX-XXXXX sem 0, 1, I e O',
  '8|8|8', (SELECT count(*) || '|' || count(DISTINCT codigo) || '|'
    || count(*) FILTER (WHERE codigo ~ '^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$') FROM codigos WHERE geracao = 1));
SELECT pg_temp.confere('T-004 · os códigos de reserva são mostrados uma vez: ninguém lê a tabela direto',
  '42501', pg_temp.tenta('SELECT * FROM seguranca.codigo_de_reserva'));

INSERT INTO codigos SELECT 2, unnest(central.gerar_codigos_de_reserva());
SELECT pg_temp.confere('T-004 · gerar de novo descarta os códigos anteriores',
  'false', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 1 LIMIT 1))::text);

SELECT pg_temp.como(:'outro', 'aal1');
SELECT pg_temp.confere('D-740 · o código de reserva de uma pessoa não serve para outra',
  'false', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 2 LIMIT 1))::text);

SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('T-004 · código de reserva errado é recusado',
  'false', central.usar_codigo_de_reserva('AAAAA-BBBBB')::text);
SELECT pg_temp.confere('T-004 · código de reserva certo, em minúsculas e sem hífen, é aceito',
  'true', central.usar_codigo_de_reserva(lower(replace((SELECT codigo FROM codigos WHERE geracao = 2 LIMIT 1), '-', '')))::text);
SELECT pg_temp.confere('T-004 · o mesmo código de reserva não serve duas vezes',
  'false', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 2 LIMIT 1))::text);
SELECT pg_temp.confere('T-004 · ainda há outro código de reserva válido',
  'true', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 2 OFFSET 1 LIMIT 1))::text);

RESET ROLE;
SELECT pg_temp.confere('D-740 · usar o código de reserva desliga o autenticador perdido para configurar um novo',
  '0', (SELECT count(*)::text FROM auth.mfa_factors WHERE user_id = :'cons'));
SELECT pg_temp.confere('ENG-073 · o código usado fica registrado, sem DELETE',
  '2|8|16', (SELECT count(*) FILTER (WHERE usado_em IS NOT NULL) || '|' || count(*) FILTER (WHERE descartado_em IS NOT NULL)
    || '|' || count(*) FROM seguranca.codigo_de_reserva WHERE usuario_id = :'cons'));
SELECT pg_temp.confere('ENG-073 · código de reserva não se apaga',
  '23001', pg_temp.tenta(format('DELETE FROM seguranca.codigo_de_reserva WHERE usuario_id = %L', :'cons')));

SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-740 · sem login não se usam nem geram códigos de reserva', '42501|42501',
  pg_temp.tenta('SELECT central.usar_codigo_de_reserva(''AAAAA-BBBBB'')') || '|'
    || pg_temp.tenta('SELECT central.gerar_codigos_de_reserva()'));

\ir replica_local/fim.sql
