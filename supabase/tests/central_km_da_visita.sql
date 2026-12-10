BEGIN;

\set max  'dc000000-0000-0000-0000-0000000000a1'
\set cli  'dc000000-0000-0000-0000-0000000000a3'
\set faz  'dc000000-0000-0000-0000-0000000000a4'
\set visA 'dc000000-0000-0000-0000-0000000000a5'
\set visB 'dc000000-0000-0000-0000-0000000000a6'
\set visC 'dc000000-0000-0000-0000-0000000000a7'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.lanca(p_faz uuid, p_autor uuid, p_tipo text, p_payload jsonb) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  v_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload,
    payload_versao, situacao, regra_versao)
  VALUES (v_id, p_faz, p_tipo, '2026-12-09', now(), p_autor, 'app_campo', p_payload, 3, 'aceito', '2');
  PERFORM central.projetar_visita_do_campo(v_id, p_faz, p_autor, '2026-12-09');
  RETURN v_id;
END $$;

CREATE FUNCTION pg_temp.km_lancado(p_visita uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(d.km::text || '|' || d.dia::text || '|' || d.situacao, ',' ORDER BY d.criado_em), '')
  FROM central.despesa_do_consultor d WHERE d.visita_id = p_visita AND d.categoria = 'km';
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'max', 'max@km.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'max', 'Consultor Máxima', 'maxima');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente do km', '12345678902', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda do km', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'max', :'faz', 'consultor_responsavel', 'equipe_maxima');

SELECT pg_temp.lanca(:'faz', :'max', 'visita_aberta', jsonb_build_object('visitaId', :'visA', 'objetivo', 'Visita mensal',
  'hora', '07:30', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 8),
  'em', '2026-12-09T07:41:00-04:00', 'kmInicial', 84212));
SELECT pg_temp.lanca(:'faz', :'max', 'odometro_final', jsonb_build_object('visitaId', :'visA', 'km', 84384,
  'fotoRef', null, 'em', '2026-12-09T11:40:00-04:00'));
SELECT pg_temp.confere('E1 · km · sem encerrar, a visita ainda não gera despesa de km', '', pg_temp.km_lancado(:'visA'));

SELECT pg_temp.lanca(:'faz', :'max', 'visita_encerrada', jsonb_build_object('visitaId', :'visA',
  'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 8),
  'em', '2026-12-09T11:43:00-04:00', 'tempoNaFazendaMinutos', 242));
SELECT pg_temp.confere('E1 · km · a visita encerrada com os dois km lança a despesa de km apontando para ela',
  '172.0|2026-12-09|lancada', pg_temp.km_lancado(:'visA'));

SELECT pg_temp.lanca(:'faz', :'max', 'visita_encerrada', jsonb_build_object('visitaId', :'visA',
  'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 8),
  'em', '2026-12-09T12:00:00-04:00', 'tempoNaFazendaMinutos', 260));
SELECT pg_temp.lanca(:'faz', :'max', 'odometro_final', jsonb_build_object('visitaId', :'visA', 'km', 90000,
  'fotoRef', null, 'em', '2026-12-09T12:10:00-04:00'));
SELECT pg_temp.confere('E1 · km · encerramento e km repetidos não duplicam nem mudam a despesa', '172.0|2026-12-09|lancada',
  pg_temp.km_lancado(:'visA'));

SELECT pg_temp.lanca(:'faz', :'max', 'visita_aberta', jsonb_build_object('visitaId', :'visB', 'objetivo', 'Avulsa',
  'hora', '14:00', 'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 8),
  'em', '2026-12-09T14:00:00-04:00'));
SELECT pg_temp.lanca(:'faz', :'max', 'visita_encerrada', jsonb_build_object('visitaId', :'visB',
  'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 8),
  'em', '2026-12-09T15:00:00-04:00', 'tempoNaFazendaMinutos', 60));
SELECT pg_temp.confere('E1 · km · encerrar sem km não gera despesa e a visita não conclui', '|em_revisao|agendada',
  pg_temp.km_lancado(:'visB') || '|' ||
  (SELECT e.situacao FROM central.evento e WHERE e.tipo = 'visita_encerrada' AND e.payload ->> 'visitaId' = :'visB') || '|' ||
  (SELECT situacao FROM central.visita WHERE id = :'visB'));

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio,
  km_inicial, km_final, checkin_em, checkout_em)
  VALUES (:'visC', :'faz', 1, :'max', '2026-12-08', '08:00', 'Visita pelo PC', 'concluida', '[]', '',
    500, 500, '2026-12-08T08:00:00-04:00', '2026-12-08T10:00:00-04:00');
SELECT pg_temp.confere('E1 · km · visita sem km rodado não lança despesa (km da despesa é sempre > 0)', '',
  pg_temp.km_lancado(:'visC'));

\ir replica_local/fim.sql
