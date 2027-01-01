BEGIN;

\set ana    'ad500000-0000-0000-0000-0000000000a1'
\set beto   'ad500000-0000-0000-0000-0000000000b1'
\set cons   'ad500000-0000-0000-0000-0000000000c1'
\set ina    'ad500000-0000-0000-0000-0000000000d1'
\set av_novo  'ad510000-0000-0000-0000-000000000001'
\set av_velho 'ad510000-0000-0000-0000-000000000002'
\set av_push  'ad510000-0000-0000-0000-000000000003'
\set av_res   'ad510000-0000-0000-0000-000000000004'
\set av_ina   'ad510000-0000-0000-0000-000000000005'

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
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal1') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;
CREATE FUNCTION pg_temp.registrar(p_endpoint text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.registrar_inscricao_de_push(%L, %L, %L)',
    p_endpoint, repeat('B', 87), repeat('A', 22)))
$$;
CREATE FUNCTION pg_temp.apagar(p_endpoint text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN central.apagar_inscricao_de_push(p_endpoint)::text;
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'p' || right(u, 4) || '@push.teste', now()
FROM unnest(ARRAY[:'ana', :'beto', :'cons', :'ina']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'ana', 'Ana', 'fazenda', false), (:'beto', 'Beto', 'fazenda', false), (:'cons', 'Consultora', 'maxima', true),
  (:'ina', 'Inativa', 'fazenda', false);

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'ana');
SELECT pg_temp.confere('D5 · a pessoa registra a inscrição do aparelho depois do toque', 'ok',
  pg_temp.registrar('https://push.teste/celular-da-ana'));
SELECT pg_temp.confere('D5 · registrar de novo o mesmo aparelho não duplica', 'ok',
  pg_temp.registrar('https://push.teste/celular-da-ana'));
SELECT pg_temp.confere('D5 · e ela lê só a própria inscrição', '1|https://push.teste/celular-da-ana',
  (SELECT count(*) || '|' || min(endpoint) FROM central.inscricao_de_push));
SELECT pg_temp.confere('D5 · endereço fora de https é recusado', '23514',
  pg_temp.registrar('http://push.teste/inseguro'));
SELECT pg_temp.confere('D-825 · ninguém apaga direto na tabela', '42501',
  pg_temp.tenta('DELETE FROM central.inscricao_de_push'));
SELECT pg_temp.confere('D-825 · ninguém grava direto na tabela', '42501',
  pg_temp.tenta(format('INSERT INTO central.inscricao_de_push (usuario_id, endpoint, chave_p256dh, chave_auth) VALUES (%L, %L, %L, %L)',
    :'ana', 'https://push.teste/direto', repeat('B', 87), repeat('A', 22))));

SELECT pg_temp.como(:'beto');
SELECT pg_temp.confere('D5 · outra pessoa não lê a inscrição da Ana', '0',
  (SELECT count(*)::text FROM central.inscricao_de_push));
SELECT pg_temp.confere('D5 · outra pessoa não apaga a inscrição da Ana', '0',
  pg_temp.apagar('https://push.teste/celular-da-ana'));
RESET ROLE;
SELECT pg_temp.confere('D5 · a inscrição da Ana continua lá', '1',
  (SELECT count(*)::text FROM central.inscricao_de_push WHERE usuario_id = :'ana'));
SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'ana');
SELECT pg_temp.confere('D-956 · ao sair da conta a inscrição do aparelho é apagada', '1',
  pg_temp.apagar('https://push.teste/celular-da-ana'));
SELECT pg_temp.confere('D-956 · depois de sair não sobra inscrição da Ana', '0',
  (SELECT count(*)::text FROM central.inscricao_de_push));

SELECT pg_temp.confere('D5 · a Ana liga de novo no celular compartilhado', 'ok',
  pg_temp.registrar('https://push.teste/celular-compartilhado'));
SELECT pg_temp.como(:'beto');
SELECT pg_temp.confere('D-956 · o Beto entra no mesmo celular e a inscrição passa a ser dele', 'ok',
  pg_temp.registrar('https://push.teste/celular-compartilhado'));
SELECT pg_temp.confere('D-956 · o Beto vê a inscrição do aparelho como dele', '1',
  (SELECT count(*)::text FROM central.inscricao_de_push));
SELECT pg_temp.como(:'ana');
SELECT pg_temp.confere('D-956 · e o aviso da Ana não chega mais nesse aparelho', '0',
  (SELECT count(*)::text FROM central.inscricao_de_push));

SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · consultora sem segundo fator não registra inscrição', '42501',
  pg_temp.registrar('https://push.teste/celular-da-consultora'));
SELECT pg_temp.como(:'cons', 'aal2');
SELECT pg_temp.confere('D-740 · com segundo fator a consultora registra', 'ok',
  pg_temp.registrar('https://push.teste/celular-da-consultora'));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator a consultora não lê a própria inscrição', '0',
  (SELECT count(*)::text FROM central.inscricao_de_push));
SELECT pg_temp.confere('D-740 · sem segundo fator a consultora não apaga pela função', '42501',
  pg_temp.apagar('https://push.teste/celular-da-consultora'));

SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SELECT pg_temp.confere('D5 · sem pessoa na sessão não registra', '42501',
  pg_temp.registrar('https://push.teste/sem-pessoa'));
RESET ROLE;

SELECT set_config('request.jwt.claims', json_build_object('sub', :'beto', 'session_id', :'beto', 'role', 'authenticated')::text, true);
SELECT central.registrar_inscricao_de_push('https://push.teste/aparelho-' || n, repeat('B', 87), repeat('A', 22))
FROM generate_series(1, 12) AS n;
SELECT pg_temp.confere('D5 · cada pessoa guarda no máximo 10 aparelhos, os mais recentes', '10|false',
  (SELECT count(*) || '|' || bool_or(endpoint = 'https://push.teste/celular-compartilhado')::text
   FROM central.inscricao_de_push WHERE usuario_id = :'beto'));

INSERT INTO central.aviso_do_usuario (id, usuario_id, origem, origem_id, gravidade, titulo, texto, criado_em) VALUES
  (:'av_novo', :'ana', 'alerta', :'av_novo', 'danger', 'Novo', 'n', now()),
  (:'av_velho', :'ana', 'alerta', :'av_velho', 'danger', 'Velho', 'v', now() - interval '2 days'),
  (:'av_push', :'ana', 'alerta', :'av_push', 'danger', 'Com push', 'p', now()),
  (:'av_res', :'ana', 'alerta', :'av_res', 'danger', 'Reserva', 'r', now());
SELECT central.marcar_entrega_do_aviso(a.id, c.canal, 'entregue')
FROM central.aviso_do_usuario a CROSS JOIN (VALUES ('central'), ('email')) c(canal)
WHERE a.id IN (:'av_novo', :'av_velho', :'av_push');
SELECT central.marcar_entrega_do_aviso(:'av_push', 'push', 'entregue');
SELECT central.marcar_entrega_do_aviso(:'av_res', 'central', 'entregue');
SELECT central.marcar_push_sem_inscricao(:'av_res');
SELECT central.marcar_entrega_do_aviso(:'av_res', 'email', 'falhou');

SELECT pg_temp.confere('D-1036 · push sem inscrição fica guardado e o e-mail de reserva volta a ser tentado', 'true|true',
  (SELECT (j -> 'entregues' ? 'push')::text || '|' || (j ->> 'reserva_por_email')
   FROM central.avisos_pendentes(200) j WHERE j ->> 'id' = :'av_res'));
SELECT pg_temp.confere('D-1036 · o aviso com push entregue não pede reserva', 'false',
  (SELECT j ->> 'reserva_por_email' FROM central.avisos_pendentes(200) j WHERE j ->> 'id' = :'av_novo'));

SELECT pg_temp.confere('D5 · aviso recente com central e e-mail resolvidos ainda espera o push', 'true',
  (SELECT EXISTS (SELECT 1 FROM central.avisos_pendentes(200) j WHERE j ->> 'id' = :'av_novo'))::text);
SELECT pg_temp.confere('D5 · o pendente leva a fazenda e o tipo da pessoa para o destino do push', 'fazenda',
  (SELECT j ->> 'tipo_da_pessoa' FROM central.avisos_pendentes(200) j WHERE j ->> 'id' = :'av_novo'));
SELECT pg_temp.confere('D5 · aviso com push resolvido sai da fila', 'false',
  (SELECT EXISTS (SELECT 1 FROM central.avisos_pendentes(200) j WHERE j ->> 'id' = :'av_push'))::text);
SELECT pg_temp.confere('D5 · aviso de mais de uma hora não ganha push atrasado', 'false',
  (SELECT EXISTS (SELECT 1 FROM central.avisos_pendentes(200) j WHERE j ->> 'id' = :'av_velho'))::text);

INSERT INTO central.aviso_do_usuario (id, usuario_id, origem, origem_id, gravidade, titulo, texto, criado_em)
VALUES (:'av_ina', :'ina', 'alerta', :'av_ina', 'danger', 'Para inativa', 'i', now());
UPDATE central.usuario SET ativo = false WHERE id = :'ina';
SELECT pg_temp.confere('D-1036 · pessoa desativada não recebe push nem e-mail de reserva: o aviso sai da fila', 'false',
  (SELECT EXISTS (SELECT 1 FROM central.avisos_pendentes(200) j WHERE j ->> 'id' = :'av_ina'))::text);

SELECT pg_temp.confere('D5 · o distribuidor (service_role) lê e apaga inscrição expirada, e o app não', 'true|true|false|false',
  has_table_privilege('service_role', 'central.inscricao_de_push', 'SELECT')::text || '|'
  || has_table_privilege('service_role', 'central.inscricao_de_push', 'DELETE')::text || '|'
  || has_table_privilege('authenticated', 'central.inscricao_de_push', 'DELETE')::text || '|'
  || has_function_privilege('anon', 'central.registrar_inscricao_de_push(text, text, text)', 'EXECUTE')::text);
SELECT pg_temp.confere('D-1036 · só o distribuidor marca o push sem inscrição', 'false|true',
  has_function_privilege('authenticated', 'central.marcar_push_sem_inscricao(uuid)', 'EXECUTE')::text || '|'
  || has_function_privilege('service_role', 'central.marcar_push_sem_inscricao(uuid)', 'EXECUTE')::text);

\ir replica_local/fim.sql
