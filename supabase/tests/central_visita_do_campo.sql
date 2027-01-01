BEGIN;

\set max  'd9000000-0000-0000-0000-0000000000a1'
\set farm 'd9000000-0000-0000-0000-0000000000a2'
\set cli  'd9000000-0000-0000-0000-0000000000a3'
\set faz  'd9000000-0000-0000-0000-0000000000a4'
\set vis  'd9000000-0000-0000-0000-0000000000a5'
\set evt  'd9000000-0000-0000-0000-0000000000a6'

\set vq   'd9000000-0000-0000-0000-0000000000a7'
\set vis2 'd9000000-0000-0000-0000-0000000000a8'
\set vis3 'd9000000-0000-0000-0000-0000000000a9'
\set vis4 'd9000000-0000-0000-0000-0000000000aa'
\set evtR 'd9000000-0000-0000-0000-0000000000ab'
\set vis5 'd9000000-0000-0000-0000-0000000000ac'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.lanca(p_faz uuid, p_autor uuid, p_tipo text, p_payload jsonb) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload,
    payload_versao, situacao, regra_versao)
  VALUES (v_id, p_faz, p_tipo, (now() AT TIME ZONE 'America/Cuiaba')::date, now(), p_autor, 'app_campo', p_payload, 3, 'aceito', '2');
  PERFORM central.projetar_visita_do_campo(v_id, p_faz, p_autor, (now() AT TIME ZONE 'America/Cuiaba')::date);
  RETURN v_id;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'max', 'max@visita.teste', now());
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'farm', 'farm@visita.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'max', 'Consultor Máxima', 'maxima');
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'farm', 'Pessoa da fazenda', 'fazenda');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente da visita', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda da visita', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'farm', :'faz', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'vq', 'vaqueiro@visita.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'vq', 'Vaqueiro da fazenda', 'fazenda');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'max', :'faz', 'consultor_responsavel', 'equipe_maxima');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'vq', :'faz', 'usuario_fazenda', 'usuario_fazenda');

SELECT pg_temp.lanca(:'faz', :'max', 'visita_aberta', jsonb_build_object(
  'visitaId', :'vis', 'objetivo', 'Visita técnica', 'hora', '08:30',
  'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T08:30:00-04:00'));
SELECT pg_temp.confere('D-948 · a visita avulsa nasce aberta com GPS', 'agendada|true',
  (SELECT situacao || '|' || (checkin_em IS NOT NULL)::text FROM central.visita WHERE id = :'vis'));

SELECT pg_temp.lanca(:'faz', :'max', 'odometro_inicial', jsonb_build_object(
  'visitaId', :'vis', 'km', 100, 'fotoRef', 'foto-1', 'em', '2026-12-09T08:35:00-04:00'));
SELECT pg_temp.confere('D-948 · o odômetro inicial põe a visita em andamento', 'em_andamento|100',
  (SELECT situacao || '|' || km_inicial::text FROM central.visita WHERE id = :'vis'));

SELECT pg_temp.lanca(:'faz', :'max', 'roteiro_item', jsonb_build_object(
  'visitaId', :'vis', 'itemId', 'item-1', 'situacao', 'atencao', 'fotoRef', 'foto-2',
  'em', '2026-12-09T09:00:00-04:00'));
SELECT pg_temp.confere('D-948 · o item do roteiro entra na visita', '1|atencao',
  (SELECT jsonb_array_length(roteiro)::text || '|' || (roteiro -> 0 ->> 'situacao') FROM central.visita WHERE id = :'vis'));

SELECT pg_temp.lanca(:'faz', :'max', 'observacao', jsonb_build_object(
  'visitaId', :'vis', 'texto', 'Cocho do Buriti precisa de reparo.', 'em', '2026-12-09T09:10:00-04:00'));
SELECT pg_temp.confere('D-948 · a observação entra no relatório', 'Cocho do Buriti precisa de reparo.',
  (SELECT relatorio FROM central.visita WHERE id = :'vis'));

SELECT pg_temp.lanca(:'faz', :'max', 'odometro_final', jsonb_build_object(
  'visitaId', :'vis', 'km', 180, 'fotoRef', 'foto-3', 'em', '2026-12-09T11:00:00-04:00'));
SELECT pg_temp.confere('D-948 · o odômetro final grava o km final', '180',
  (SELECT km_final::text FROM central.visita WHERE id = :'vis'));

SELECT pg_temp.lanca(:'faz', :'max', 'visita_encerrada', jsonb_build_object(
  'visitaId', :'vis', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T11:05:00-04:00', 'tempoNaFazendaMinutos', 155));
SELECT pg_temp.confere('D-948 · a visita encerrada fica concluída com check-out', 'concluida|true',
  (SELECT situacao || '|' || (checkout_em IS NOT NULL)::text FROM central.visita WHERE id = :'vis'));

SELECT pg_temp.lanca(:'faz', :'max', 'visita_aberta', jsonb_build_object(
  'visitaId', :'vis5', 'objetivo', 'Visita avulsa com km', 'hora', '07:30',
  'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T07:30:00-04:00', 'kmInicial', 12));
SELECT pg_temp.confere('D-948 · a visita avulsa com o km do check-in nasce em andamento', 'em_andamento|12',
  (SELECT situacao || '|' || km_inicial::text FROM central.visita WHERE id = :'vis5'));

SELECT pg_temp.lanca(:'faz', :'max', 'odometro_final', jsonb_build_object(
  'visitaId', :'vis2', 'km', 50, 'fotoRef', null, 'em', '2026-12-09T10:00:00-04:00')) AS evt_final_sem_inicial \gset
SELECT pg_temp.confere('D-948 · odômetro final sem inicial vai para revisão com o evento gravado', 'em_revisao|visita_incompleta',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') FROM central.evento e
   JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evt_final_sem_inicial'));

SELECT pg_temp.lanca(:'faz', :'max', 'visita_aberta', jsonb_build_object(
  'visitaId', :'vis3', 'objetivo', 'Visita sem final', 'hora', '09:00',
  'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T09:00:00-04:00'));
SELECT pg_temp.lanca(:'faz', :'max', 'odometro_inicial', jsonb_build_object(
  'visitaId', :'vis3', 'km', 100, 'fotoRef', null, 'em', '2026-12-09T09:05:00-04:00'));
SELECT pg_temp.lanca(:'faz', :'max', 'visita_encerrada', jsonb_build_object(
  'visitaId', :'vis3', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T10:00:00-04:00', 'tempoNaFazendaMinutos', 60)) AS evt_encerrada_sem_final \gset
SELECT pg_temp.confere('D-948 · encerrar sem o odômetro final vai para revisão', 'em_revisao|visita_incompleta',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') FROM central.evento e
   JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evt_encerrada_sem_final'));

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio)
  VALUES (:'vis4', :'faz', 1, :'max', '2026-12-09', '07:00', 'Visita agendada sem abrir', 'agendada', '[]', '');
SELECT pg_temp.lanca(:'faz', :'max', 'odometro_inicial', jsonb_build_object(
  'visitaId', :'vis4', 'km', 10, 'fotoRef', null, 'em', '2026-12-09T07:05:00-04:00')) AS evt_inicial_sem_abertura \gset
SELECT pg_temp.confere('D-948 · odômetro inicial sem a abertura vai para revisão', 'em_revisao|visita_incompleta',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') FROM central.evento e
   JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evt_inicial_sem_abertura'));

SELECT to_char(now() AT TIME ZONE 'America/Cuiaba', 'YYYY-MM-DD') AS dia_do_campo \gset
SELECT central.gravar_lancamento_do_campo(
  jsonb_build_object('id', :'evtR', 'fazendaId', :'faz', 'tipo', 'odometro_final', 'diaFato', :'dia_do_campo',
    'registradoEm', now(), 'payload', jsonb_build_object('visitaId', :'vis2', 'km', 10, 'fotoRef', null,
      'em', '2026-12-09T11:00:00-04:00'), 'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb),
  :'max', 'celular-r', 'aceito', '{}', ARRAY[]::text[], '{}'::jsonb, 0);
SELECT central.gravar_lancamento_do_campo(
  jsonb_build_object('id', :'evtR', 'fazendaId', :'faz', 'tipo', 'odometro_final', 'diaFato', :'dia_do_campo',
    'registradoEm', now(), 'payload', jsonb_build_object('visitaId', :'vis2', 'km', 10, 'fotoRef', null,
      'em', '2026-12-09T11:00:00-04:00'), 'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb),
  :'max', 'celular-r', 'aceito', '{}', ARRAY[]::text[], '{}'::jsonb, 0);
SELECT pg_temp.confere('ENG-090 · o reenvio da visita incompleta fica idempotente com uma revisão só', '1|1|em_revisao',
  (SELECT count(*)::text FROM central.evento WHERE id = :'evtR')
  || '|' || (SELECT count(*)::text FROM central.evento_revisao WHERE evento_id = :'evtR')
  || '|' || (SELECT situacao FROM central.evento WHERE id = :'evtR'));

SELECT pg_temp.confere('D-948 · a fazenda não decide a revisão de evento de visita', '42501',
  pg_temp.tenta(format('SELECT central.decidir_lancamento_do_campo(%L, %L, %L, %L, NULL, ARRAY[]::text[], %L, 1, now())',
    :'evt_final_sem_inicial', :'faz', :'farm', 'aprovado', '{}'::jsonb)));

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload,
  payload_versao, situacao, regra_versao)
  VALUES (gen_random_uuid(), :'faz', 'distribuicao', (now() AT TIME ZONE 'America/Cuiaba')::date - 3, now(), :'max', 'app_campo', '{}'::jsonb, 3, 'aceito', '2');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'farm');
SELECT pg_temp.confere('D-948 · a fazenda não vê os eventos de visita', '0',
  (SELECT count(*)::text FROM central.evento WHERE fazenda_id = :'faz' AND tipo = 'visita_aberta'));
SELECT pg_temp.como(:'max');
SELECT pg_temp.confere('D-948 · a Máxima vê os eventos de visita', '3',
  (SELECT count(*)::text FROM central.evento WHERE fazenda_id = :'faz' AND tipo = 'visita_aberta'));

SELECT pg_temp.como(:'vq');
SELECT pg_temp.confere('D-948 · o vaqueiro continua vendo a distribuição e não vê a visita', '1|0',
  (SELECT count(*)::text FROM jsonb_array_elements(central.pacote_do_campo(:'faz') -> 'eventos') e
    WHERE e ->> 'tipo' = 'distribuicao')
  || '|' || (SELECT count(*)::text FROM jsonb_array_elements(central.pacote_do_campo(:'faz') -> 'eventos') e
    WHERE e ->> 'tipo' LIKE 'visita%'));
RESET ROLE;

\ir replica_local/fim.sql
