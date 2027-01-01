BEGIN;

\set cons    'c0000000-0000-0000-0000-00000000d740'
\set outro   'c0000000-0000-0000-0000-00000000d741'
\set agente  'c0000000-0000-0000-0000-00000000d742'
\set inativo 'c0000000-0000-0000-0000-00000000d743'
\set limite  'c0000000-0000-0000-0000-00000000d744'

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
    json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

CREATE FUNCTION pg_temp.como_sessao(p_uid text, p_aal text, p_sessao text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal, 'session_id', p_sessao)::text, true);
$$;

CREATE FUNCTION pg_temp.como_agente(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', 'aal2',
      'session_id', '11111111-1111-4111-8111-111111111111',
      'client_id', '22222222-2222-4222-8222-222222222222')::text, true);
$$;

CREATE FUNCTION pg_temp.como_agente_invalido(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', 'aal2',
      'session_id', '11111111-1111-4111-8111-111111111111',
      'client_id', 'agente-oauth-sem-uuid')::text, true);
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
  (:'outro', 'outro-2fa@central.teste', now()),
  (:'agente', 'agente-oauth@central.teste', now()),
  (:'inativo', 'inativo@central.teste', now()),
  (:'limite', 'limite@central.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio, ativo) VALUES
  (:'cons', 'Consultora com 2FA', 'maxima', true, true),
  (:'outro', 'Outro consultor', 'maxima', true, true),
  (:'agente', 'Agente OAuth', 'maxima', true, true),
  (:'inativo', 'Pessoa inativa', 'maxima', true, false),
  (:'limite', 'Pessoa no limite', 'maxima', true, true);
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  ('c0000000-0000-0000-0000-00000000e741', :'inativo', 'diretoria', NULL);
INSERT INTO auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret) VALUES
  ('d7400000-0000-0000-0000-000000000001', :'cons', NULL, 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP'),
  ('d7400000-0000-0000-0000-000000000002', :'agente', NULL, 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP'),
  ('d7400000-0000-0000-0000-000000000003', :'limite', NULL, 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP');
INSERT INTO auth.sessions (id, user_id) VALUES
  ('d7400000-0000-0000-0000-0000000000a1', :'cons'),
  ('d7400000-0000-0000-0000-0000000000a2', :'outro'),
  ('d7400000-0000-0000-0000-0000000000a3', :'cons'),
  ('d7400000-0000-0000-0000-0000000000a4', :'limite');
INSERT INTO auth.refresh_tokens (token, user_id, revoked, session_id) VALUES
  ('reserva-renovacao-1', :'cons', false, 'd7400000-0000-0000-0000-0000000000a1'),
  ('reserva-renovacao-2', :'outro', false, 'd7400000-0000-0000-0000-0000000000a2'),
  ('reserva-renovacao-3', :'cons', false, 'd7400000-0000-0000-0000-0000000000a3'),
  ('reserva-renovacao-4', :'limite', false, 'd7400000-0000-0000-0000-0000000000a4');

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

SELECT pg_temp.confere('cooldown · gerar de novo imediatamente é recusado', '42501',
  pg_temp.tenta('SELECT central.gerar_codigos_de_reserva()'));
RESET ROLE;
UPDATE seguranca.tentativa_do_codigo_de_reserva
SET ultima_geracao_em = now() - interval '2 minutes' WHERE usuario_id = :'cons';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons', 'aal2');
INSERT INTO codigos SELECT 2, unnest(central.gerar_codigos_de_reserva());
SELECT pg_temp.confere('T-004 · gerar de novo descarta os códigos anteriores',
  'false', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 1 LIMIT 1))::text);

SELECT pg_temp.como(:'outro', 'aal1');
SELECT pg_temp.confere('D-740 · o código de reserva de uma pessoa não serve para outra',
  'false', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 2 LIMIT 1))::text);

SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('T-004 · código de reserva errado é recusado',
  'false', central.usar_codigo_de_reserva('AAAAA-BBBBB')::text);
SELECT pg_temp.confere('rate-limit · código certo durante a espera é recusado',
  'false', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 2 OFFSET 1 LIMIT 1))::text);
RESET ROLE;
SELECT pg_temp.confere('rate-limit · primeira falha conta 1 erro, cria espera e preserva o autenticador',
  'true|1', (SELECT (erros = 1 AND espera_ate > now() + interval '30 seconds' AND espera_ate <= now() + interval '2 minutes')::text
    || '|' || (SELECT count(*) FROM auth.mfa_factors WHERE user_id = :'cons')::text
    FROM seguranca.tentativa_do_codigo_de_reserva WHERE usuario_id = :'cons'));
UPDATE seguranca.tentativa_do_codigo_de_reserva SET espera_ate = now() - interval '1 second' WHERE usuario_id = :'cons';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como_sessao(:'cons', 'aal1', 'd7400000-0000-0000-0000-0000000000a1');
SELECT pg_temp.confere('T-004 · código de reserva certo, em minúsculas e sem hífen, é aceito',
  'true', central.usar_codigo_de_reserva(lower(replace((SELECT codigo FROM codigos WHERE geracao = 2 OFFSET 1 LIMIT 1), '-', '')))::text);
SELECT pg_temp.confere('T-004 · ainda há outro código de reserva válido',
  'true', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 2 LIMIT 1))::text);

RESET ROLE;
SELECT pg_temp.confere('D-740 · usar o código de reserva desliga o autenticador perdido para configurar um novo',
  '0', (SELECT count(*)::text FROM auth.mfa_factors WHERE user_id = :'cons'));
SELECT pg_temp.confere('ENG-073 · o código usado fica registrado, sem DELETE',
  '2|8|16', (SELECT count(*) FILTER (WHERE usado_em IS NOT NULL) || '|' || count(*) FILTER (WHERE descartado_em IS NOT NULL)
    || '|' || count(*) FROM seguranca.codigo_de_reserva WHERE usuario_id = :'cons'));
SELECT pg_temp.confere('ENG-073 · código de reserva não se apaga',
  '23001', pg_temp.tenta(format('DELETE FROM seguranca.codigo_de_reserva WHERE usuario_id = %L', :'cons')));
SELECT pg_temp.confere('auditoria · geração e uso registrados em central.auditoria', 'true',
  (SELECT (count(*) FILTER (WHERE operacao = 'insert') > 0
    AND count(*) FILTER (WHERE operacao = 'update') > 0)::text
   FROM central.auditoria WHERE tabela = 'codigo_de_reserva' AND autor_id = :'cons'));
SELECT pg_temp.confere('auditoria · uso registra outras_sessoes_encerradas em vez de sessoes_encerradas', 'true|false',
  (SELECT coalesce(bool_or(depois ->> 'outras_sessoes_encerradas' = 'true'), false)::text || '|' ||
          coalesce(bool_or(depois ? 'sessoes_encerradas'), false)::text
   FROM central.auditoria
   WHERE tabela = 'codigo_de_reserva' AND autor_id = :'cons' AND depois ->> 'resultado' = 'usado'));
SELECT pg_temp.confere('auditoria · sem o código em texto puro, resumo ou hash', '0',
  (SELECT count(*)::text FROM central.auditoria a
   WHERE a.tabela = 'codigo_de_reserva' AND a.autor_id = :'cons'
     AND (coalesce(a.antes::text, '') || coalesce(a.depois::text, '')) ~* '([A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}|resumo|\$2[aby]\$)'));
SELECT pg_temp.confere('auditoria · nenhum código real aparece na trilha', '0',
  (SELECT count(*)::text FROM central.auditoria a CROSS JOIN codigos c
   WHERE a.tabela = 'codigo_de_reserva' AND a.autor_id = :'cons'
     AND (coalesce(a.antes::text, '') || coalesce(a.depois::text, '')) LIKE '%' || replace(c.codigo, '-', '') || '%'));
SELECT pg_temp.confere('rate-limit · sucesso zera erros e espera', '0|true',
  (SELECT erros || '|' || (espera_ate IS NULL)::text
   FROM seguranca.tentativa_do_codigo_de_reserva WHERE usuario_id = :'cons'));
SELECT pg_temp.confere('uso do código preserva a sessão atual, encerra só a outra sessão da pessoa e preserva a de outra pessoa', '1|0|1|0|1|1',
  (SELECT format('%s|%s|%s|%s|%s|%s',
    (SELECT count(*) FROM auth.sessions WHERE id = 'd7400000-0000-0000-0000-0000000000a1' AND user_id = :'cons'),
    (SELECT count(*) FROM auth.sessions WHERE id = 'd7400000-0000-0000-0000-0000000000a3' AND user_id = :'cons'),
    (SELECT count(*) FROM auth.refresh_tokens WHERE user_id = :'cons' AND session_id = 'd7400000-0000-0000-0000-0000000000a1'),
    (SELECT count(*) FROM auth.refresh_tokens WHERE user_id = :'cons' AND session_id = 'd7400000-0000-0000-0000-0000000000a3'),
    (SELECT count(*) FROM auth.sessions WHERE id = 'd7400000-0000-0000-0000-0000000000a2' AND user_id = :'outro'),
    (SELECT count(*) FROM auth.refresh_tokens WHERE user_id = :'outro'))));
SET LOCAL ROLE authenticated;
SELECT pg_temp.como_sessao(:'cons', 'aal1', 'd7400000-0000-0000-0000-0000000000a1');
SELECT pg_temp.confere('T-004 · o mesmo código de reserva não serve duas vezes',
  'false', central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 2 OFFSET 1 LIMIT 1))::text);

-- Agente OAuth (client_id no JWT) não usa nem gera códigos de reserva (ADR 0011 §5).
SELECT pg_temp.como_agente_invalido(:'agente');
SELECT pg_temp.confere('ADR 0011 §5 · client_id não vazio fora do formato UUID também é recusado em gerar e usar', '42501|42501',
  pg_temp.tenta('SELECT central.gerar_codigos_de_reserva()') || '|' ||
  pg_temp.tenta('SELECT central.usar_codigo_de_reserva(''AAAAA-BBBBB'')'));
SELECT pg_temp.como(:'agente', 'aal2');
INSERT INTO codigos SELECT 3, unnest(central.gerar_codigos_de_reserva());
SELECT pg_temp.como_agente(:'agente');
SELECT pg_temp.confere('ADR 0011 §5 · agente OAuth não gera códigos de reserva', '42501',
  pg_temp.tenta('SELECT central.gerar_codigos_de_reserva()'));
SELECT pg_temp.confere('ADR 0011 §5 · agente OAuth não usa código de reserva, mesmo com código válido', '42501',
  pg_temp.tenta(format('SELECT central.usar_codigo_de_reserva(%L)', (SELECT codigo FROM codigos WHERE geracao = 3 LIMIT 1))));

-- Pessoa inativa não usa nem gera códigos de reserva.
SELECT pg_temp.como(:'inativo', 'aal2');
SELECT pg_temp.confere('pessoa inativa não gera códigos de reserva', '42501',
  pg_temp.tenta('SELECT central.gerar_codigos_de_reserva()'));
SELECT pg_temp.confere('pessoa inativa não usa código de reserva', '42501',
  pg_temp.tenta('SELECT central.usar_codigo_de_reserva(''AAAAA-BBBBB'')'));
SELECT pg_temp.confere('pessoa inativa não é tratada como diretoria', 'false',
  (SELECT central.sou_da_diretoria())::text);
SELECT pg_temp.confere('pessoa inativa não lê a situação dos serviços', '0',
  (SELECT count(*)::text FROM central.situacao_dos_servicos()));
SELECT pg_temp.como_sessao(:'cons', 'aal2', 'd7400000-0000-0000-0000-0000000000a1');
SELECT pg_temp.confere('RPC interna regioes_que_gerencio não é executável pelo authenticated', '42501',
  pg_temp.tenta('SELECT * FROM central.regioes_que_gerencio()'));

RESET ROLE;
SELECT pg_temp.confere('agente OAuth não apagou fatores MFA nem gerou códigos', '1|8',
  (SELECT (SELECT count(*) FROM auth.mfa_factors WHERE user_id = :'agente')::text || '|' ||
    (SELECT count(*) FROM seguranca.codigo_de_reserva WHERE usuario_id = :'agente')::text));

-- Limite de tentativas progressivo por usuário: 1, 5, 15, 60, 240 minutos.
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'limite', 'aal2');
INSERT INTO codigos SELECT 4, unnest(central.gerar_codigos_de_reserva());
SELECT pg_temp.confere('limite · primeira tentativa errada', 'false', central.usar_codigo_de_reserva('AAAAA-BBBBB')::text);
SELECT pg_temp.confere('limite · código válido bloqueado durante a espera', 'false',
  central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 4 LIMIT 1))::text);
RESET ROLE;
UPDATE seguranca.tentativa_do_codigo_de_reserva SET espera_ate = now() - interval '1 second' WHERE usuario_id = :'limite';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'limite', 'aal2');
SELECT pg_temp.confere('limite · segunda tentativa errada', 'false', central.usar_codigo_de_reserva('AAAAA-BBBBB')::text);
RESET ROLE;
SELECT pg_temp.confere('limite · espera cresce para ~5 minutos na 2ª falha', '2|true',
  (SELECT erros || '|' || (espera_ate > now() + interval '4 minutes' AND espera_ate <= now() + interval '6 minutes')::text
   FROM seguranca.tentativa_do_codigo_de_reserva WHERE usuario_id = :'limite'));
UPDATE seguranca.tentativa_do_codigo_de_reserva
SET erros = 4, espera_ate = NULL WHERE usuario_id = :'limite';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'limite', 'aal2');
SELECT pg_temp.confere('limite · quinta tentativa errada', 'false', central.usar_codigo_de_reserva('AAAAA-BBBBB')::text);
RESET ROLE;
SELECT pg_temp.confere('limite · espera máxima de ~240 minutos na 5ª falha', '5|true',
  (SELECT erros || '|' || (espera_ate > now() + interval '200 minutes' AND espera_ate <= now() + interval '250 minutes')::text
   FROM seguranca.tentativa_do_codigo_de_reserva WHERE usuario_id = :'limite'));
SELECT pg_temp.confere('limite · código válido não foi usado durante o bloqueio', '1|0',
  (SELECT (SELECT count(*) FROM auth.mfa_factors WHERE user_id = :'limite')::text || '|' ||
    (SELECT count(*) FROM seguranca.codigo_de_reserva WHERE usuario_id = :'limite' AND usado_em IS NOT NULL)::text));
UPDATE seguranca.tentativa_do_codigo_de_reserva SET espera_ate = now() - interval '1 second' WHERE usuario_id = :'limite';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como_sessao(:'limite', 'aal2', NULL);
SELECT pg_temp.confere('sem session_id no JWT, o código não é aceito', '42501',
  pg_temp.tenta('SELECT central.usar_codigo_de_reserva(''AAAAA-BBBBB'')'));
SELECT pg_temp.como(:'limite', 'aal2');
SELECT pg_temp.confere('limite · após cumprir a espera, código válido é aceito', 'true',
  central.usar_codigo_de_reserva((SELECT codigo FROM codigos WHERE geracao = 4 LIMIT 1))::text);
RESET ROLE;
SELECT pg_temp.confere('uso do código mantém só a sessão que o usou', '1|1|0',
  (SELECT (SELECT count(*) FROM auth.sessions WHERE user_id = :'limite')::text || '|' ||
    (SELECT count(*) FROM auth.sessions WHERE id = :'limite')::text || '|' ||
    (SELECT count(*) FROM auth.refresh_tokens WHERE user_id = :'limite')::text));
SELECT pg_temp.confere('limite · sucesso zera erros e remove fator', '0|true|0',
  (SELECT erros || '|' || (espera_ate IS NULL)::text || '|' ||
    (SELECT count(*) FROM auth.mfa_factors WHERE user_id = :'limite')::text
   FROM seguranca.tentativa_do_codigo_de_reserva WHERE usuario_id = :'limite'));

SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-740 · sem login não se usam nem geram códigos de reserva', '42501|42501',
  pg_temp.tenta('SELECT central.usar_codigo_de_reserva(''AAAAA-BBBBB'')') || '|'
    || pg_temp.tenta('SELECT central.gerar_codigos_de_reserva()'));

\ir replica_local/fim.sql
