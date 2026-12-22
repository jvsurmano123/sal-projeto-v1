BEGIN;

\set max  'f2670000-0000-4000-8000-0000000000a1'
\set cli  'f2670000-0000-4000-8000-0000000000a3'
\set faz  'f2670000-0000-4000-8000-0000000000a4'
\set v_a  'f2670000-0000-4000-8000-0000000000b1'
\set v_b  'f2670000-0000-4000-8000-0000000000b2'
\set v_r  'f2670000-0000-4000-8000-0000000000b3'
\set d_a  'f2670000-0000-4000-8000-0000000000b4'
\set d_b  'f2670000-0000-4000-8000-0000000000b5'
\set vis  'f2670000-0000-4000-8000-0000000000c1'
\set vis2 'f2670000-0000-4000-8000-0000000000c2'
\set vis3 'f2670000-0000-4000-8000-0000000000c3'
\set vis4 'f2670000-0000-4000-8000-0000000000c4'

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
CREATE FUNCTION pg_temp.lanca(p_tipo text, p_recebido timestamptz, p_payload jsonb) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  v_id uuid := gen_random_uuid();
  v_faz uuid := 'f2670000-0000-4000-8000-0000000000a4';
  v_autor uuid := 'f2670000-0000-4000-8000-0000000000a1';
BEGIN
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, payload,
    payload_versao, situacao, regra_versao)
  VALUES (v_id, v_faz, p_tipo, '2026-12-09', p_recebido, p_recebido, v_autor, 'app_campo', p_payload, 3, 'aceito', '2');
  PERFORM central.projetar_visita_do_campo(v_id, v_faz, v_autor, '2026-12-09');
  RETURN v_id;
END $$;
CREATE FUNCTION pg_temp.versao_da(p_visita text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(roteiro_versao_id::text, 'nenhuma') FROM central.visita WHERE id = p_visita::uuid
$$;
CREATE FUNCTION pg_temp.linha_da_visita(p_id text, p_versao int, p_extras jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'fazenda_id', 'f2670000-0000-4000-8000-0000000000a4', 'versao', p_versao,
    'consultor_id', 'f2670000-0000-4000-8000-0000000000a1', 'dia', '2026-12-09', 'hora', '08:00', 'objetivo', 'Visita',
    'situacao', 'agendada', 'roteiro', '[]'::jsonb, 'relatorio', '') || p_extras
$$;
CREATE FUNCTION pg_temp.conteudo(p_medida jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('tipo', 'roteiro_visita', 'tiposDeResposta', jsonb_build_array('Ok · Atenção · Problema'),
    'secoes', jsonb_build_array(jsonb_build_object('id', 'cocho', 'titulo', 'Cocho', 'itens', jsonb_build_array(
      jsonb_build_object('id', 'pergunta-1', 'pergunta', 'Espaço de cocho') || p_medida,
      jsonb_build_object('id', 'pergunta-2', 'pergunta', 'Limpeza do cocho')))))
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'max', 'consultor@roteiro.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'max', 'Consultor Máxima', 'maxima');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente do roteiro', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda do roteiro', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'max', :'faz', 'consultor_responsavel', 'equipe_maxima');

INSERT INTO central.padrao_versao (id, tipo, numero) VALUES
  (:'v_a', 'roteiro_visita', 97), (:'v_b', 'roteiro_visita', 98), (:'v_r', 'roteiro_visita', 99);
INSERT INTO central.padrao_documento (id, padrao_versao_id, padrao_tipo, conteudo) VALUES
  (:'d_a', :'v_a', 'roteiro_visita', pg_temp.conteudo('{}')),
  (:'d_b', :'v_b', 'roteiro_visita', pg_temp.conteudo('{"medida": {"forma": "numero", "unidade": "cm", "alvo": null}}'));
UPDATE central.padrao_versao SET estado = 'publicada', vigente_desde = '2026-12-08', publicado_em = '2026-12-08T12:00:00Z'
  WHERE id = :'v_a';

SELECT pg_temp.lanca('visita_aberta', '2026-12-09T13:00:00Z', jsonb_build_object('visitaId', :'vis', 'objetivo', 'Visita',
  'hora', '08:00', 'em', '2026-12-09T08:00:00-04:00', 'kmInicial', 100));
SELECT pg_temp.confere('3 · a visita aberta sem versão informada fixa a que valia no início', :'v_a', pg_temp.versao_da(:'vis'));

UPDATE central.padrao_versao SET estado = 'publicada', vigente_desde = '2026-12-10', publicado_em = '2026-12-10T12:00:00Z'
  WHERE id = :'v_b';
SELECT pg_temp.confere('3 · publicar roteiro novo não muda a visita começada', :'v_a', pg_temp.versao_da(:'vis'));
SELECT pg_temp.lanca('visita_aberta', '2026-12-11T13:00:00Z', jsonb_build_object('visitaId', :'vis', 'objetivo', 'Visita',
  'hora', '08:00', 'em', '2026-12-09T08:00:00-04:00', 'kmInicial', 100, 'roteiroVersaoId', :'v_b'));
SELECT pg_temp.confere('3 · abrir de novo com outra versão mantém a primeira', :'v_a', pg_temp.versao_da(:'vis'));

SELECT pg_temp.lanca('visita_aberta', '2026-12-09T13:00:00Z', jsonb_build_object('visitaId', :'vis2', 'objetivo', 'Visita',
  'hora', '08:00', 'em', '2026-12-09T08:00:00-04:00', 'roteiroVersaoId', :'v_b'));
SELECT pg_temp.confere('3 · a versão informada pelo celular é a que fica', :'v_b', pg_temp.versao_da(:'vis2'));
SELECT pg_temp.lanca('visita_aberta', '2026-12-09T13:00:00Z', jsonb_build_object('visitaId', :'vis3', 'objetivo', 'Visita',
  'hora', '08:00', 'em', '2026-12-09T08:00:00-04:00', 'roteiroVersaoId', :'v_r'));
SELECT pg_temp.confere('3 · versão que não foi publicada não vale e a visita entra com a vigente', :'v_a',
  pg_temp.versao_da(:'vis3'));

SELECT central.guardar_visita(gen_random_uuid(), :'max', 2, '{"tipo":"reagendar"}', pg_temp.linha_da_visita(:'vis', 3,
  '{"situacao":"em_andamento","km_inicial":100,"checkin_em":"2026-12-09T12:00:00Z"}'));
SELECT pg_temp.confere('21 · servidor antigo grava a visita sem a versão e ela continua', :'v_a' || '|3',
  (SELECT roteiro_versao_id || '|' || versao FROM central.visita WHERE id = :'vis'));
SELECT central.guardar_visita(gen_random_uuid(), :'max', 0, '{"tipo":"agendar"}',
  pg_temp.linha_da_visita(:'vis4', 1, jsonb_build_object('roteiro_versao_id', :'v_b')));
SELECT pg_temp.confere('3 · o computador grava a versão do roteiro da visita', :'v_b', pg_temp.versao_da(:'vis4'));
SELECT central.guardar_visita(gen_random_uuid(), :'max', 1, '{"tipo":"reagendar"}',
  pg_temp.linha_da_visita(:'vis4', 2, jsonb_build_object('roteiro_versao_id', :'v_a')));
SELECT pg_temp.confere('3 · gravar de novo com outra versão mantém a primeira', :'v_b', pg_temp.versao_da(:'vis4'));

SELECT pg_temp.lanca('roteiro_item', '2026-12-09T15:00:00Z', jsonb_build_object('visitaId', :'vis', 'itemId', 'pergunta-1',
  'situacao', 'atencao', 'fotoRef', NULL, 'em', '2026-12-09T10:00:00-04:00',
  'medidas', '[{"pastoId":null,"valor":22.5}]'::jsonb, 'observacao', '', 'quantidadeDeFotos', 2));
SELECT pg_temp.lanca('roteiro_item', '2026-12-09T16:00:00Z', jsonb_build_object('visitaId', :'vis', 'itemId', 'pergunta-1',
  'situacao', 'ok', 'fotoRef', NULL, 'em', '2026-12-09T09:00:00-04:00'));
SELECT pg_temp.confere('4 · a resposta que chega depois é acrescentada e a anterior continua', 'atencao,ok',
  (SELECT string_agg(i.item ->> 'situacao', ',' ORDER BY i.ordem) FROM central.visita v
   CROSS JOIN LATERAL jsonb_array_elements(v.roteiro) WITH ORDINALITY AS i(item, ordem) WHERE v.id = :'vis'));
SELECT pg_temp.confere('4 · cada resposta guarda a hora em que o servidor recebeu',
  '2026-12-09T15:00:00.000Z,2026-12-09T16:00:00.000Z',
  (SELECT string_agg(i.item ->> 'recebidoEm', ',' ORDER BY i.ordem) FROM central.visita v
   CROSS JOIN LATERAL jsonb_array_elements(v.roteiro) WITH ORDINALITY AS i(item, ordem) WHERE v.id = :'vis'));
SELECT pg_temp.confere('4 · medida, observação vazia e quantidade de fotos chegam como vieram', '22.5||2',
  (SELECT concat_ws('|', roteiro -> 0 -> 'medidas' -> 0 ->> 'valor', roteiro -> 0 ->> 'observacao',
    roteiro -> 0 ->> 'quantidadeDeFotos') FROM central.visita WHERE id = :'vis'));
SELECT pg_temp.confere('21 · resposta do celular antigo só ganha a hora do recebimento', 'em,fotoRef,itemId,recebidoEm,situacao',
  (SELECT string_agg(k.chave, ',' ORDER BY k.chave COLLATE "C") FROM central.visita v
   CROSS JOIN LATERAL jsonb_object_keys(v.roteiro -> 1) AS k(chave) WHERE v.id = :'vis'));

SELECT pg_temp.lanca('roteiro_item', '2026-12-09T17:00:00Z', jsonb_build_object('visitaId', :'vis3', 'itemId', 'pergunta-1',
  'situacao', 'problema', 'fotoRef', NULL, 'em', '2026-12-09T10:00:00-04:00', 'quantidadeDeFotos', 0,
  'fotosDescartadas', 1)) AS desconto \gset
SELECT pg_temp.lanca('roteiro_item', '2026-12-09T18:00:00Z', jsonb_build_object('visitaId', :'vis3', 'itemId', 'pergunta-1',
  'situacao', 'problema', 'fotoRef', NULL, 'em', '2026-12-09T10:01:00-04:00', 'quantidadeDeFotos', 1));
SELECT pg_temp.confere('13 · o desconto que chega antes da foto fica guardado separado da quantidade', '0/1,1/-',
  (SELECT string_agg(concat_ws('/', i.item ->> 'quantidadeDeFotos', coalesce(i.item ->> 'fotosDescartadas', '-')), ','
     ORDER BY i.ordem) FROM central.visita v
   CROSS JOIN LATERAL jsonb_array_elements(v.roteiro) WITH ORDINALITY AS i(item, ordem) WHERE v.id = :'vis3'));
SELECT pg_temp.confere('13 · o mesmo desconto não entra duas vezes', '23505|2',
  pg_temp.tenta(format('INSERT INTO central.evento SELECT * FROM central.evento WHERE id = %L', :'desconto')) || '|' ||
  (SELECT jsonb_array_length(roteiro) FROM central.visita WHERE id = :'vis3'));

UPDATE central.visita SET roteiro = (SELECT jsonb_agg(jsonb_build_object('item', 'Tema ' || n, 'resposta', 'ok',
  'observacao', 'texto ' || n) ORDER BY n) FROM generate_series(1, 8) n) WHERE id = :'vis2';
SELECT md5(roteiro::text) AS antes FROM central.visita WHERE id = :'vis2' \gset
SELECT pg_temp.lanca('roteiro_item', '2026-12-09T15:00:00Z', jsonb_build_object('visitaId', :'vis2', 'itemId', 'pergunta-1',
  'situacao', 'ok', 'fotoRef', NULL, 'em', '2026-12-09T10:00:00-04:00'));
SELECT pg_temp.confere('21 · os 8 temas antigos continuam iguais e a resposta nova entra depois', '9|' || :'antes',
  (SELECT jsonb_array_length(roteiro)::text || '|' || md5((roteiro - 8)::text) FROM central.visita WHERE id = :'vis2'));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'max');
SELECT pg_temp.confere('21 · o pacote do consultor não ganha chave', 'acoes,agenda,pessoas,roteiro',
  (SELECT string_agg(k.chave, ',' ORDER BY k.chave) FROM jsonb_object_keys(central.pacote_do_consultor(:'faz')) AS k(chave)));
SELECT pg_temp.confere('21 · o roteiro do pacote sai sem a medida e com o resto igual', 'true',
  (central.pacote_do_consultor(:'faz') -> 'roteiro' = pg_temp.conteudo('{}'))::text);
SELECT pg_temp.confere('3 · o preparo leva as versões publicadas com a medida', 'cm',
  (SELECT r.versao -> 'conteudo' -> 'secoes' -> 0 -> 'itens' -> 0 -> 'medida' ->> 'unidade'
   FROM jsonb_array_elements(central.preparo_da_visita(:'faz') -> 'roteiros') AS r(versao)
   WHERE r.versao ->> 'versaoId' = :'v_b'));
SELECT pg_temp.confere('3 · o rascunho do roteiro não sai no preparo', '0',
  (SELECT count(*)::text FROM jsonb_array_elements(central.preparo_da_visita(:'faz') -> 'roteiros') AS r(versao)
   WHERE r.versao ->> 'versaoId' = :'v_r'));
RESET ROLE;

ALTER TABLE central.padrao_versao DISABLE TRIGGER USER;
UPDATE central.padrao_versao SET estado = 'rascunho', vigente_desde = NULL, publicado_em = NULL WHERE tipo = 'roteiro_visita';
ALTER TABLE central.padrao_versao ENABLE TRIGGER USER;
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'max');
SELECT pg_temp.confere('3 · sem roteiro publicado o pacote leva um roteiro vazio válido', 'true',
  (central.pacote_do_consultor(:'faz') -> 'roteiro'
    = '{"tipo":"roteiro_visita","tiposDeResposta":[],"secoes":[]}'::jsonb)::text);
SELECT pg_temp.confere('3 · sem roteiro publicado o preparo leva a lista vazia', '[]',
  (central.preparo_da_visita(:'faz') ->> 'roteiros'));
RESET ROLE;

\ir replica_local/fim.sql
