BEGIN;

\set sec  'f2690000-0000-4000-8000-0000000000a1'
\set dono 'f2690000-0000-4000-8000-0000000000a2'
\set adm  'f2690000-0000-4000-8000-0000000000a3'
\set ger  'f2690000-0000-4000-8000-0000000000a4'
\set vaq  'f2690000-0000-4000-8000-0000000000a5'
\set out  'f2690000-0000-4000-8000-0000000000a6'
\set resp 'f2690000-0000-4000-8000-0000000000a7'
\set fora 'f2690000-0000-4000-8000-0000000000a8'
\set cli  'f2690000-0000-4000-8000-0000000000b1'
\set cli2 'f2690000-0000-4000-8000-0000000000b2'
\set faz  'f2690000-0000-4000-8000-0000000000b3'
\set faz2 'f2690000-0000-4000-8000-0000000000b4'
\set vis  'f2690000-0000-4000-8000-0000000000c1'
\set doc  'f2690000-0000-4000-8000-0000000000c2'
\set ver  'f2690000-0000-4000-8000-0000000000c3'
\set ent  'f2690000-0000-4000-8000-0000000000c4'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;
CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.o_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    (SELECT count(*) FROM central.visita WHERE fazenda_id = 'f2690000-0000-4000-8000-0000000000b3'),
    (SELECT count(*) FROM central.relatorio_da_visita WHERE fazenda_id = 'f2690000-0000-4000-8000-0000000000b3'),
    coalesce((SELECT string_agg(right(ef.id::text, 2), ',' ORDER BY ef.id) FROM central.evento_foto ef
      WHERE ef.fazenda_id = 'f2690000-0000-4000-8000-0000000000b3'), 'nenhuma'),
    coalesce((SELECT string_agg(right(split_part(o.name, '.', 1), 2), ',' ORDER BY split_part(o.name, '/', 3))
      FROM storage.objects o WHERE o.bucket_id = 'campo-fotos'
        AND split_part(o.name, '/', 1) = 'f2690000-0000-4000-8000-0000000000b3'), 'nenhuma'),
    (SELECT count(*) FROM storage.objects o WHERE o.bucket_id = 'relatorio-fotos'
      AND split_part(o.name, '/', 1) = 'f2690000-0000-4000-8000-0000000000b3'),
    coalesce((SELECT string_agg(e.relatorio ->> 'resumo', ',') FROM central.entrega e
      WHERE e.fazenda_id = 'f2690000-0000-4000-8000-0000000000b3'), 'sem entrega'))
$$;
CREATE FUNCTION pg_temp.eventos_de_visita() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.evento e
  WHERE e.fazenda_id = 'f2690000-0000-4000-8000-0000000000b3' AND e.tipo IN ('roteiro_item', 'observacao')
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, right(u, 4) || '@leitura.teste', now()
FROM unnest(ARRAY[:'sec', :'dono', :'adm', :'ger', :'vaq', :'out', :'resp', :'fora']) AS u;
INSERT INTO central.usuario (id, nome, tipo) VALUES
  (:'sec', 'Consultor', 'maxima'), (:'resp', 'Responsável', 'maxima'), (:'fora', 'Consultor de fora', 'maxima'),
  (:'dono', 'Dono', 'fazenda'), (:'adm', 'Admin', 'fazenda'), (:'ger', 'Gerente', 'fazenda'),
  (:'vaq', 'Vaqueiro', 'fazenda'), (:'out', 'Dono vizinho', 'fazenda');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Cliente da leitura', '12345678901', 'fisica'), (:'cli2', 'Cliente vizinho', '12345678902', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES
  (:'faz', :'cli', 'Fazenda da leitura', 'America/Cuiaba'), (:'faz2', :'cli2', 'Fazenda vizinha', 'America/Cuiaba');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz', 'admin'), (gen_random_uuid(), :'ger', :'faz', 'gerente'),
  (gen_random_uuid(), :'vaq', :'faz', 'vaqueiro');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'sec', :'faz', 'consultor_secundario', 'equipe_maxima'),
  (gen_random_uuid(), :'resp', :'faz', 'consultor_responsavel', 'equipe_maxima'),
  (gen_random_uuid(), :'fora', :'faz2', 'consultor_responsavel', 'equipe_maxima'),
  (gen_random_uuid(), :'dono', :'faz', 'dono_cliente', 'cliente_socio'),
  (gen_random_uuid(), :'out', :'faz2', 'dono_cliente', 'cliente_socio'),
  (gen_random_uuid(), :'adm', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'ger', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'vaq', :'faz', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio,
  km_inicial, km_final, checkin_em, checkout_em)
  VALUES (:'vis', :'faz', 1, :'sec', '2026-12-20', '07:30', 'Visita mensal', 'concluida', '[]', 'Observação do celular.',
    10, 20, '2026-12-20T11:30:00Z', '2026-12-20T15:00:00Z');
INSERT INTO central.relatorio_da_visita (visita_id, fazenda_id, versao, resumo, atualizado_por)
  VALUES (:'vis', :'faz', 1, 'Rascunho do consultor', :'sec');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao,
  regra_versao)
SELECT ('f2690000-0000-4000-8000-0000000001' || x.n)::uuid, :'faz', x.tipo, '2026-12-20', now(), :'sec', 'app_campo',
  x.payload || jsonb_build_object('visitaId', :'vis'), 3, 'aceito', '2'
FROM (VALUES
  ('01', 'roteiro_item', '{"itemId": "pergunta-1", "situacao": "ok"}'::jsonb),
  ('02', 'observacao', '{"texto": "Texto"}'::jsonb),
  ('03', 'acao_gerada', '{"titulo": "Ação"}'::jsonb),
  ('04', 'chuva', '{}'::jsonb),
  ('05', 'observacao', '{"texto": "Nota do almoço"}'::jsonb),
  ('06', 'observacao', '{"texto": "Nota em análise"}'::jsonb)
) AS x(n, tipo, payload);
INSERT INTO central.evento_foto (id, fazenda_id, evento_id, caminho, bytes, tirada_em, enviada_por)
SELECT ('f2690000-0000-4000-8000-0000000002' || n)::uuid, :'faz', ('f2690000-0000-4000-8000-0000000001' || n)::uuid,
  :'faz' || '/f2690000-0000-4000-8000-0000000001' || n || '/f2690000-0000-4000-8000-0000000002' || n || '.jpg',
  1000, '2026-12-20T12:00:00Z', :'sec'
FROM unnest(ARRAY['01', '02', '03', '04', '05', '06']) AS n;
INSERT INTO storage.objects (bucket_id, name)
SELECT 'campo-fotos', ef.caminho FROM central.evento_foto ef WHERE ef.fazenda_id = :'faz';
INSERT INTO storage.objects (bucket_id, name) VALUES
  ('campo-fotos', :'faz' || '/f2690000-0000-4000-8000-000000000101/f2690000-0000-4000-8000-000000000207.jpg'),
  ('relatorio-fotos', :'faz' || '/' || :'vis' || '/f2690000-0000-4000-8000-000000000301.jpg');

INSERT INTO central.despesa_do_consultor (id, consultor_id, versao, dia, categoria, valor, detalhe, foto_ref, visita_id, situacao)
SELECT ('f2690000-0000-4000-8000-0000000004' || x.n)::uuid, :'sec', 1, '2026-12-20', 'alimentacao', 50, 'Almoço',
  :'faz' || '/f2690000-0000-4000-8000-0000000001' || x.n || '/f2690000-0000-4000-8000-0000000002' || x.n || '.jpg',
  :'vis', x.situacao
FROM (VALUES ('05', 'aprovada'), ('06', 'enviada')) AS x(n, situacao);
INSERT INTO central.despesa_parte (id, despesa_id, cliente_id, valor, repassar)
SELECT gen_random_uuid(), ('f2690000-0000-4000-8000-0000000004' || n)::uuid, :'cli', 50, true
FROM unnest(ARRAY['05', '06']) AS n;

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('19 · dono antes da entrega: só a foto comum e a do extrato', '0|0|04|04,05|0|sem entrega', pg_temp.o_que_le());
SELECT pg_temp.confere('19 · dono não lê os lançamentos da visita', '0', pg_temp.eventos_de_visita());
SELECT pg_temp.confere('19 · dono não lê as fontes do relatório nem os nomes nem o preparo', 'true|42501|42501',
  (central.fontes_do_relatorio_da_visita(:'vis') IS NULL)::text
  || '|' || pg_temp.tenta(format('SELECT central.nomes_para_o_relatorio(%L)', :'faz'))
  || '|' || pg_temp.tenta(format('SELECT central.preparo_da_visita(%L)', :'faz')));
SELECT pg_temp.confere('20 · dono não chama as gravações do relatório', '42501|42501',
  pg_temp.tenta(format('SELECT central.guardar_relatorio_da_visita(gen_random_uuid(), %L, 1, %L, %L)', :'dono', '{}', '{}'))
  || '|' || pg_temp.tenta(format('UPDATE central.relatorio_da_visita SET resumo = NULL WHERE visita_id = %L', :'vis')));
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('19 · admin antes da entrega', '0|0|04|04,05|0|sem entrega', pg_temp.o_que_le());
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('19 · gerente antes da entrega', '0|0|04|04,05|0|sem entrega', pg_temp.o_que_le());
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('19 · vaqueiro não vê a foto da despesa', '0|0|04|04|0|sem entrega', pg_temp.o_que_le());
SELECT pg_temp.como(:'out');
SELECT pg_temp.confere('19 · dono de outra fazenda não vê nada', '0|0|nenhuma|nenhuma|0|sem entrega', pg_temp.o_que_le());
SELECT pg_temp.como(:'fora');
SELECT pg_temp.confere('19 · consultor sem vínculo não vê nada', '0|0|nenhuma|nenhuma|0|sem entrega', pg_temp.o_que_le());
SELECT pg_temp.como(:'sec');
SELECT pg_temp.confere('19 · consultor da fazenda vê tudo', '1|1|01,02,03,04,05,06|01,02,03,04,05,06,07|1|sem entrega', pg_temp.o_que_le());
SELECT pg_temp.confere('8 · as fontes ligam cada foto à pergunta do roteiro', 'roteiro_item:pergunta-1|6',
  (SELECT (f -> 0 ->> 'tipoDoEvento') || ':' || (f -> 0 ->> 'itemId') || '|' || jsonb_array_length(f)
   FROM (SELECT central.fontes_do_relatorio_da_visita(:'vis') -> 'fotos') AS x(f)));
SELECT pg_temp.como(:'sec', 'aal1');
SELECT pg_temp.confere('19 · sem o segundo fator o consultor não vê nada', '0|0|nenhuma|nenhuma|0|sem entrega', pg_temp.o_que_le());
RESET ROLE;

SELECT central.entregar_relatorio_montado_da_visita(:'ent', :'vis', :'doc', :'ver', 1, :'faz' || '/' || :'ent' || '.pdf',
  repeat('a1', 32), 2048, :'resp', now(), '{"dia": "2026-12-20", "consultor": "Consultor", "resumo": "Texto entregue",
  "combinamos": [], "marca": "m1", "marcaDaEdicao": "e1"}');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('19 · dono depois da entrega lê só o que foi entregue', '0|0|04|04,05|0|Texto entregue', pg_temp.o_que_le());
SELECT pg_temp.confere('19 · e continua sem as fontes e sem os lançamentos', 'true|0',
  (central.fontes_do_relatorio_da_visita(:'vis') IS NULL)::text || '|' || pg_temp.eventos_de_visita());
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('19 · admin depois da entrega', '0|0|04|04,05|0|Texto entregue', pg_temp.o_que_le());
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('19 · gerente depois da entrega', '0|0|04|04,05|0|Texto entregue', pg_temp.o_que_le());
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('19 · vaqueiro não lê a entrega', '0|0|04|04|0|sem entrega', pg_temp.o_que_le());
SELECT pg_temp.como(:'out');
SELECT pg_temp.confere('19 · dono de outra fazenda não lê a entrega', '0|0|nenhuma|nenhuma|0|sem entrega', pg_temp.o_que_le());
RESET ROLE;

\ir replica_local/fim.sql
