BEGIN;

\set max  'db000000-0000-0000-0000-0000000000a1'
\set cli  'db000000-0000-0000-0000-0000000000a3'
\set faz  'db000000-0000-0000-0000-0000000000a4'
\set vis  'db000000-0000-0000-0000-0000000000a5'
\set evtA 'db000000-0000-0000-0000-0000000000a6'
\set visB 'db000000-0000-0000-0000-0000000000a7'
\set evtB 'db000000-0000-0000-0000-0000000000a8'
\set visC 'db000000-0000-0000-0000-0000000000a9'
\set evtC 'db000000-0000-0000-0000-0000000000aa'
\set visD 'db000000-0000-0000-0000-0000000000ab'
\set evtD 'db000000-0000-0000-0000-0000000000ac'
\set visE 'db000000-0000-0000-0000-0000000000ad'
\set evtE 'db000000-0000-0000-0000-0000000000ae'
\set visF 'db000000-0000-0000-0000-0000000000af'
\set evtF 'db000000-0000-0000-0000-0000000000b0'
\set visG 'db000000-0000-0000-0000-0000000000b1'
\set evtG 'db000000-0000-0000-0000-0000000000b2'
\set visH 'db000000-0000-0000-0000-0000000000b3'
\set evtH 'db000000-0000-0000-0000-0000000000b4'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.tenta_erro(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE || '|' || SQLERRM;
END $$;

CREATE FUNCTION pg_temp.lanca(p_id uuid, p_faz uuid, p_autor uuid, p_tipo text, p_payload jsonb) RETURNS uuid LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload,
    payload_versao, situacao, regra_versao)
  VALUES (p_id, p_faz, p_tipo, '2026-12-09', now(), p_autor, 'app_campo', p_payload, 3, 'aceito', '2');
  PERFORM central.projetar_visita_do_campo(p_id, p_faz, p_autor, '2026-12-09');
  RETURN p_id;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'max', 'max@incompleta.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'max', 'Consultor Máxima', 'maxima');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente da visita', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda da visita', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'max', :'faz', 'consultor_responsavel', 'equipe_maxima');

SELECT central.gravar_lancamento_do_campo(
  jsonb_build_object('id', :'evtA', 'fazendaId', :'faz', 'tipo', 'odometro_final', 'diaFato', '2026-12-09',
    'registradoEm', now(), 'payload', jsonb_build_object('visitaId', :'vis', 'km', 10, 'fotoRef', null,
      'em', '2026-12-09T11:00:00-04:00'), 'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb),
  :'max', 'celular-a', 'aceito', '{}', ARRAY[]::text[], '{}'::jsonb, 0) AS retorno_a \gset
SELECT pg_temp.confere('D-948 · o aparelho recebe em_revisao quando a projeção segura o evento', 'em_revisao',
  (:'retorno_a'::jsonb ->> 'situacao'));
SELECT pg_temp.confere('D-948 · o evento segurado não registra agregado', '0|em_revisao|visita_incompleta',
  (SELECT count(*)::text FROM central.evento_agregado WHERE evento_id = :'evtA')
  || '|' || (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') FROM central.evento e
    JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evtA'));

SELECT pg_temp.lanca(gen_random_uuid(), :'faz', :'max', 'visita_aberta', jsonb_build_object(
  'visitaId', :'visB', 'objetivo', 'Visita sem final', 'hora', '09:00',
  'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T09:00:00-04:00'));
SELECT pg_temp.lanca(gen_random_uuid(), :'faz', :'max', 'odometro_inicial', jsonb_build_object(
  'visitaId', :'visB', 'km', 100, 'fotoRef', null, 'em', '2026-12-09T09:05:00-04:00'));
SELECT pg_temp.lanca(:'evtB', :'faz', :'max', 'visita_encerrada', jsonb_build_object(
  'visitaId', :'visB', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T10:00:00-04:00', 'tempoNaFazendaMinutos', 60));

SELECT pg_temp.confere('D-948 · aprovar visita incompleta é recusado com o erro tipado', '23514|visita_incompleta: complete os odômetros',
  pg_temp.tenta_erro(format('SELECT central.decidir_lancamento_do_campo(%L, %L, %L, %L, NULL, ARRAY[]::text[], %L, 1, now())',
    :'evtB', :'faz', :'max', 'aprovado', '{}'::jsonb)));
SELECT pg_temp.confere('D-948 · a recusa não resolve a revisão nem muda o evento', 'em_revisao|',
  (SELECT e.situacao || '|' || coalesce(r.resolvido_por::text, '') FROM central.evento e
    JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evtB'));

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio, motivo)
  VALUES (:'visC', :'faz', 1, :'max', '2026-12-09', '08:00', 'Visita cancelada', 'cancelada', '[]', '', 'cliente desmarcou');
SELECT pg_temp.lanca(:'evtC', :'faz', :'max', 'visita_encerrada', jsonb_build_object(
  'visitaId', :'visC', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T10:00:00-04:00', 'tempoNaFazendaMinutos', 60));
SELECT pg_temp.confere('D-948 · encerrar visita cancelada vai para a revisão em vez de estourar o CHECK', 'em_revisao|visita_incompleta|visita_encerrada_cancelada',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') || '|' || (r.detalhe ->> 'caso') FROM central.evento e
    JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evtC'));

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio, km_inicial)
  VALUES (:'visD', :'faz', 1, :'max', '2026-12-09', '08:00', 'Visita sem check-in', 'agendada', '[]', '', 50);
SELECT pg_temp.lanca(:'evtD', :'faz', :'max', 'visita_encerrada', jsonb_build_object(
  'visitaId', :'visD', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T10:00:00-04:00', 'tempoNaFazendaMinutos', 60));
SELECT pg_temp.confere('D-948 · encerrar sem check-in vai para a revisão', 'em_revisao|visita_incompleta|visita_encerrada_sem_checkin',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') || '|' || (r.detalhe ->> 'caso') FROM central.evento e
    JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evtD'));

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio,
  km_inicial, checkin_em)
  VALUES (:'visE', :'faz', 1, :'max', '2026-12-09', '08:00', 'Visita em andamento', 'em_andamento', '[]', '',
    100, '2026-12-09T08:00:00-04:00');
SELECT pg_temp.lanca(:'evtE', :'faz', :'max', 'odometro_inicial', jsonb_build_object(
  'visitaId', :'visE', 'km', 100, 'fotoRef', null, 'em', '2026-12-09T08:05:00-04:00'));
SELECT pg_temp.confere('D-948 · o odômetro inicial repetido vai para a revisão em vez de ser ignorado', 'em_revisao|visita_incompleta|odometro_inicial_repetido',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') || '|' || (r.detalhe ->> 'caso') FROM central.evento e
    JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evtE'));

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio,
  km_inicial, km_final, checkin_em, checkout_em)
  VALUES (:'visF', :'faz', 1, :'max', '2026-12-09', '08:00', 'Visita já encerrada', 'concluida', '[]', '',
    100, 200, '2026-12-09T08:00:00-04:00', '2026-12-09T19:40:00Z');
SELECT pg_temp.lanca(:'evtF', :'faz', :'max', 'visita_encerrada', jsonb_build_object(
  'visitaId', :'visF', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
  'em', '2026-12-09T20:00:00-04:00', 'tempoNaFazendaMinutos', 720));
SELECT pg_temp.confere('E1.3 · o segundo encerramento vai para a revisão', 'em_revisao|visita_incompleta|visita_encerrada_repetida',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') || '|' || (r.detalhe ->> 'caso') FROM central.evento e
    JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evtF'));
SELECT pg_temp.confere('E1.3 · o checkout, o km e a versão continuam os do primeiro encerramento', 'concluida|2026-12-09 19:40|200|1',
  (SELECT situacao || '|' || to_char(checkout_em AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || '|' || km_final::text || '|' || versao::text
   FROM central.visita WHERE id = :'visF'));

SELECT central.gravar_lancamento_do_campo(
  jsonb_build_object('id', :'evtF', 'fazendaId', :'faz', 'tipo', 'visita_encerrada', 'diaFato', '2026-12-09',
    'registradoEm', '2026-12-09T20:00:00-04:00',
    'payload', jsonb_build_object('visitaId', :'visF', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 5),
      'em', '2026-12-09T20:00:00-04:00', 'tempoNaFazendaMinutos', 720),
    'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb),
  :'max', 'celular-a', 'aceito', '{}', ARRAY[]::text[], '{}'::jsonb, 0) AS retorno_f \gset
SELECT pg_temp.confere('E1.3 · reenviar o mesmo id é idempotente e não duplica a revisão', 'em_revisao|true|1',
  (:'retorno_f'::jsonb ->> 'situacao') || '|' || (:'retorno_f'::jsonb ->> 'repetido') || '|' ||
  (SELECT count(*)::text FROM central.evento_revisao WHERE evento_id = :'evtF'));

SELECT pg_temp.confere('E1.3 · aprovar o segundo encerramento é recusado dizendo que a visita já foi encerrada',
  '23514|visita_ja_encerrada: a visita já foi encerrada; rejeite este lançamento para manter o encerramento registrado',
  pg_temp.tenta_erro(format('SELECT central.decidir_lancamento_do_campo(%L, %L, %L, %L, NULL, ARRAY[]::text[], %L, 1, now())',
    :'evtF', :'faz', :'max', 'aprovado', '{}'::jsonb)));

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio,
  km_inicial, km_final, checkin_em, checkout_em)
  VALUES (:'visG', :'faz', 1, :'max', '2026-12-09', '08:00', 'Visita encerrada antes do km tardio', 'concluida', '[]', '',
    100, 200, '2026-12-09T08:00:00-04:00', '2026-12-09T19:40:00Z');
SELECT pg_temp.lanca(:'evtG', :'faz', :'max', 'odometro_final', jsonb_build_object(
  'visitaId', :'visG', 'km', 250, 'fotoRef', null, 'em', '2026-12-09T20:10:00-04:00'));
SELECT pg_temp.confere('E1.4 · o km final que chega depois do encerramento vai para a revisão',
  'em_revisao|visita_incompleta|odometro_final_apos_encerrar|200',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'motivo') || '|' || (r.detalhe ->> 'caso') || '|' || (r.detalhe ->> 'kmFinal')
   FROM central.evento e JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evtG'));
SELECT pg_temp.confere('E1.4 · a revisão guarda a hora do encerramento', '2026-12-09 19:40',
  (SELECT to_char((r.detalhe ->> 'checkoutEm')::timestamptz AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
   FROM central.evento_revisao r WHERE r.evento_id = :'evtG'));
SELECT pg_temp.confere('E1.4 · o km final, o checkout e a versão da visita encerrada não mudam', 'concluida|200|2026-12-09 19:40|1',
  (SELECT situacao || '|' || km_final::text || '|' || to_char(checkout_em AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || '|' || versao::text
   FROM central.visita WHERE id = :'visG'));
SELECT pg_temp.confere('E1.4 · aprovar o km tardio é recusado dizendo que a visita já foi encerrada',
  '23514|visita_ja_encerrada: a visita já foi encerrada; rejeite este lançamento para manter o encerramento registrado',
  pg_temp.tenta_erro(format('SELECT central.decidir_lancamento_do_campo(%L, %L, %L, %L, NULL, ARRAY[]::text[], %L, 1, now())',
    :'evtG', :'faz', :'max', 'aprovado', '{}'::jsonb)));
SELECT central.decidir_lancamento_do_campo(:'evtG', :'faz', :'max', 'rejeitado', 'já encerrada', ARRAY[]::text[],
  '{}'::jsonb, 1, now()) ->> 'situacao' AS decisao_g \gset
SELECT pg_temp.confere('E1.4 · rejeitar o km tardio resolve a revisão e mantém o km da visita', 'rejeitado|rejeitado|200',
  :'decisao_g' || '|' || coalesce((SELECT r.resolucao FROM central.evento_revisao r WHERE r.evento_id = :'evtG'), '')
   || '|' || coalesce((SELECT km_final::text FROM central.visita WHERE id = :'visG'), ''));

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio, motivo)
  VALUES (:'visH', :'faz', 1, :'max', '2026-12-09', '08:00', 'Visita cancelada com km', 'cancelada', '[]', '', 'chuva');
SELECT pg_temp.lanca(:'evtH', :'faz', :'max', 'odometro_final', jsonb_build_object(
  'visitaId', :'visH', 'km', 300, 'fotoRef', null, 'em', '2026-12-09T20:10:00-04:00'));
SELECT pg_temp.confere('E1.4 · o km final de visita cancelada vai para a revisão sem gravar km', 'em_revisao|odometro_final_cancelada|',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'caso') || '|' || coalesce((SELECT km_final::text FROM central.visita WHERE id = :'visH'), '')
   FROM central.evento e JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evtH'));
SELECT pg_temp.confere('E1.4 · aprovar evento de visita cancelada é recusado dizendo que ela foi cancelada',
  '23514|visita_cancelada: a visita foi cancelada; rejeite este lançamento',
  pg_temp.tenta_erro(format('SELECT central.decidir_lancamento_do_campo(%L, %L, %L, %L, NULL, ARRAY[]::text[], %L, 1, now())',
    :'evtH', :'faz', :'max', 'aprovado', '{}'::jsonb)));

\ir replica_local/fim.sql
