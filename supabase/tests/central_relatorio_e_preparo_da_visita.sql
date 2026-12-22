BEGIN;

\set resp 'f2680000-0000-4000-8000-0000000000a1'
\set sec  'f2680000-0000-4000-8000-0000000000a2'
\set gest 'f2680000-0000-4000-8000-0000000000a3'
\set dono 'f2680000-0000-4000-8000-0000000000a4'
\set sec2 'f2680000-0000-4000-8000-0000000000a5'
\set reg  'f2680000-0000-4000-8000-0000000000b0'
\set cli  'f2680000-0000-4000-8000-0000000000b1'
\set faz  'f2680000-0000-4000-8000-0000000000b2'
\set faz2 'f2680000-0000-4000-8000-0000000000b3'
\set ret  'f2680000-0000-4000-8000-0000000000b4'
\set pas1 'f2680000-0000-4000-8000-0000000000b5'
\set pas2 'f2680000-0000-4000-8000-0000000000b6'
\set pas3 'f2680000-0000-4000-8000-0000000000b7'
\set vis0 'f2680000-0000-4000-8000-0000000000c0'
\set vis1 'f2680000-0000-4000-8000-0000000000c1'
\set visa 'f2680000-0000-4000-8000-0000000000c2'
\set ac1  'f2680000-0000-4000-8000-0000000000d1'
\set ac2  'f2680000-0000-4000-8000-0000000000d2'
\set ac3  'f2680000-0000-4000-8000-0000000000d3'
\set doc0 'f2680000-0000-4000-8000-0000000000e0'
\set doc1 'f2680000-0000-4000-8000-0000000000e1'
\set k1   'f2680000-0000-4000-8000-0000000000f1'
\set k2   'f2680000-0000-4000-8000-0000000000f2'
\set e_v  'f2680000-0000-4000-8000-000000000101'
\set e_r  'f2680000-0000-4000-8000-000000000102'
\set ent0 'f2680000-0000-4000-8000-000000000110'
\set ent1 'f2680000-0000-4000-8000-000000000111'
\set ent2 'f2680000-0000-4000-8000-000000000112'
\set ent3 'f2680000-0000-4000-8000-000000000113'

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
CREATE FUNCTION pg_temp.linha(p_versao int, p_resumo text, p_extras jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('visita_id', 'f2680000-0000-4000-8000-0000000000c1', 'fazenda_id',
    'f2680000-0000-4000-8000-0000000000b2', 'versao', p_versao, 'resumo', p_resumo, 'fotos', '[]'::jsonb,
    'atualizado_em', '2026-12-20T12:00:00Z') || p_extras
$$;
CREATE FUNCTION pg_temp.guarda(p_chave text, p_autor text, p_esperada int, p_linha jsonb) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM central.guardar_relatorio_da_visita(p_chave::uuid, p_autor::uuid, p_esperada,
    jsonb_build_object('tipo', 'salvar_resumo', 'resumo', p_linha -> 'resumo'), p_linha);
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.o_relatorio() RETURNS text LANGUAGE sql AS $$
  SELECT versao || '|' || coalesce(resumo, 'sem resumo') FROM central.relatorio_da_visita
  WHERE visita_id = 'f2680000-0000-4000-8000-0000000000c1'
$$;
CREATE FUNCTION pg_temp.congelado(p_resumo text, p_marca text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('dia', '2026-12-20', 'consultor', 'Consultor Secundário', 'resumo', p_resumo,
    'combinamos', '[]'::jsonb, 'marca', p_marca, 'marcaDaEdicao', md5(p_resumo))
$$;
CREATE FUNCTION pg_temp.entrega(p_entrega text, p_visita text, p_documento text, p_numero int, p_autor text, p_relatorio jsonb)
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN central.entregar_relatorio_montado_da_visita(p_entrega::uuid, p_visita::uuid, p_documento::uuid, gen_random_uuid(),
    p_numero, 'f2680000-0000-4000-8000-0000000000b2/' || p_entrega || '.pdf', repeat('a1', 32), 2048, p_autor::uuid, now(),
    p_relatorio) ->> 'id';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.lanca(p_autor text, p_id text, p_tipo text, p_payload jsonb, p_efeitos jsonb) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN central.gravar_lancamento_do_campo(
    jsonb_build_object('id', p_id, 'fazendaId', 'f2680000-0000-4000-8000-0000000000b2', 'tipo', p_tipo,
      'diaFato', (now() AT TIME ZONE 'America/Cuiaba')::date, 'registradoEm', now(), 'payload', p_payload,
      'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb),
    p_autor::uuid, 'celular-a', 'aceito', '{}', ARRAY[]::text[], p_efeitos,
    coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a
      WHERE a.fazenda_id = 'f2680000-0000-4000-8000-0000000000b2'), 0)) ->> 'situacao';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, right(u, 4) || '@relatorio.teste', now()
FROM unnest(ARRAY[:'resp', :'sec', :'gest', :'dono', :'sec2']) AS u;
INSERT INTO central.usuario (id, nome, tipo) VALUES
  (:'resp', 'Consultor Responsável', 'maxima'), (:'sec', 'Consultor Secundário', 'maxima'),
  (:'gest', 'Gestor da Região', 'maxima'), (:'dono', 'Dono do Cliente', 'fazenda'),
  (:'sec2', 'Outro Secundário', 'maxima');
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do relatório');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente do relatório', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda do relatório', 'America/Cuiaba', :'reg'),
  (:'faz2', :'cli', 'Fazenda vizinha', 'America/Cuiaba', :'reg');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'resp', :'faz', 'consultor_responsavel', 'equipe_maxima'),
  (gen_random_uuid(), :'sec', :'faz', 'consultor_secundario', 'equipe_maxima'),
  (gen_random_uuid(), :'sec2', :'faz', 'consultor_secundario', 'equipe_maxima'),
  (gen_random_uuid(), :'gest', :'faz', 'gestor_regiao', 'equipe_maxima'),
  (gen_random_uuid(), :'dono', :'faz', 'dono_cliente', 'cliente_socio');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret', :'faz', 'Sede');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, ativo) VALUES
  (:'pas1', :'faz', :'ret', 'Aroeira', true), (:'pas2', :'faz', :'ret', 'Buriti', false), (:'pas3', :'faz', :'ret', 'Cedro', false);

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio,
  km_inicial, km_final, checkin_em, checkout_em) VALUES
  (:'vis0', :'faz', 1, :'sec', '2026-12-05', '07:30', 'Visita anterior', 'concluida',
    jsonb_build_array(jsonb_build_object('itemId', 'pergunta-1', 'situacao', 'problema', 'fotoRef', NULL,
      'em', '2026-12-05T08:00:00-04:00', 'medidas', jsonb_build_array(jsonb_build_object('pastoId', :'pas2', 'valor', 12)))),
    'Observação do celular.', 10, 20, '2026-12-05T11:30:00Z', '2026-12-05T15:00:00Z'),
  (:'vis1', :'faz', 1, :'sec', '2026-12-20', '07:30', 'Visita mensal', 'concluida', '[]', 'Observação do celular.',
    20, 30, '2026-12-20T11:30:00Z', '2026-12-20T15:00:00Z'),
  (:'visa', :'faz', 1, :'sec', '2026-12-28', '07:30', 'Próxima', 'agendada', '[]', '', NULL, NULL, NULL, NULL);
INSERT INTO central.acao_do_plano (id, fazenda_id, versao, titulo, detalhe, area, prioridade, origem, origem_id, prazo,
  responsavel_id, situacao, motivo, criada_por, feita_por, feita_em) VALUES
  (:'ac1', :'faz', 1, 'Consertar o cocho', 'Cocho do Buriti', 'gestao', 'media', 'visita', :'vis0', '2026-12-10', :'dono',
    'feita', NULL, :'sec', :'dono', '2026-12-09T12:00:00Z'),
  (:'ac2', :'faz', 1, 'Roçar a cerca', 'Cerca do Cedro', 'pastagem', 'baixa', 'avulsa', NULL, '2026-12-12', :'sec2',
    'feita', NULL, :'sec', :'sec2', '2026-12-09T12:00:00Z'),
  (:'ac3', :'faz', 1, 'Ação cancelada', 'Não vale mais', 'gestao', 'baixa', 'avulsa', NULL, '2026-12-13', :'resp',
    'cancelada', 'Trocada', :'sec', NULL, NULL);
INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, gravidade, titulo, detalhe, aberto_em, situacao) VALUES
  (gen_random_uuid(), :'faz', 1, 'fazenda_sem_lancamentos', 'atencao', 'Sem lançamentos', 'Há 5 dias', now(), 'aberto'),
  (gen_random_uuid(), :'faz', 1, 'acao_vencida', 'critico', 'Já resolvido', 'Antigo', now(), 'fechado');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'sec');
SELECT pg_temp.confere('8 · antes da primeira entrega o preparo não tem última visita e traz o resto', 'null|2|1|Aroeira',
  (SELECT concat_ws('|', jsonb_typeof(p -> 'ultima'), jsonb_array_length(p -> 'acoes'), jsonb_array_length(p -> 'alertas'),
    p -> 'pastos' -> 0 ->> 'nome') FROM central.preparo_da_visita(:'faz') AS p));
SELECT pg_temp.confere('8 · a visita anterior concluída e não entregue aparece como anterior', 'null|' || :'vis0' || '|encerradaEm,visitaId',
  (SELECT concat_ws('|', jsonb_typeof(f -> 'ultimaEntregue'), f -> 'anterior' ->> 'visitaId',
    (SELECT string_agg(k, ',' ORDER BY k COLLATE "C") FROM jsonb_object_keys(f -> 'anterior') AS k))
   FROM central.fontes_do_relatorio_da_visita(:'vis1') AS f));
SELECT pg_temp.confere('8 · antes da primeira entrega o preparo já diz qual foi a visita anterior', 'null|' || :'vis0',
  (SELECT concat_ws('|', jsonb_typeof(p -> 'ultima'), p -> 'anterior' ->> 'visitaId')
   FROM central.preparo_da_visita(:'faz', :'vis1') AS p));
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('17 · a visita com check-out e sem entrega fica como não entregue', 'true|true',
  (SELECT concat_ws('|', (count(*) = 2)::text, bool_and(v ->> 'relatorio_entregue_em' IS NULL)::text)
   FROM jsonb_array_elements(central.entregas_da_regiao('2026-12-01') -> 'visitas') AS v
   WHERE v ->> 'fazenda_id' = :'faz'));
RESET ROLE;

SELECT pg_temp.confere('20 · quem fez a visita escreve o relatório', 'ok|1|Primeiro texto',
  pg_temp.guarda(:'k1', :'sec', 0, pg_temp.linha(1, 'Primeiro texto')) || '|' || pg_temp.o_relatorio());
SELECT pg_temp.confere('16 · repetir o mesmo comando não grava de novo', 'ok|1|Primeiro texto',
  pg_temp.guarda(:'k1', :'sec', 0, pg_temp.linha(1, 'Primeiro texto')) || '|' || pg_temp.o_relatorio());
SELECT pg_temp.confere('16 · a mesma chave com outro texto é recusada', '23505',
  pg_temp.guarda(:'k1', :'sec', 0, pg_temp.linha(1, 'Outro texto')));
SELECT pg_temp.confere('16 · a segunda primeira gravação é recusada', '40001',
  pg_temp.guarda(gen_random_uuid()::text, :'resp', 0, pg_temp.linha(1, 'Texto do outro')));
SELECT pg_temp.confere('20 · o consultor responsável escreve na visita de outro', 'ok|2|Segundo texto',
  pg_temp.guarda(:'k2', :'resp', 1, pg_temp.linha(2, 'Segundo texto')) || '|' || pg_temp.o_relatorio());
SELECT pg_temp.confere('16 · versão velha é recusada e o texto fica', '40001|2|Segundo texto',
  pg_temp.guarda(gen_random_uuid()::text, :'sec', 1, pg_temp.linha(2, 'Texto atrasado')) || '|' || pg_temp.o_relatorio());
SELECT pg_temp.confere('20 · secundário que não fez a visita não escreve', '42501',
  pg_temp.guarda(gen_random_uuid()::text, :'sec2', 2, pg_temp.linha(3, 'X')));
SELECT pg_temp.confere('20 · o gestor que não fez a visita não escreve', '42501',
  pg_temp.guarda(gen_random_uuid()::text, :'gest', 2, pg_temp.linha(3, 'X')));
SELECT pg_temp.confere('20 · visita de outra fazenda e visita sem check-out são recusadas', '23503|23514',
  pg_temp.guarda(gen_random_uuid()::text, :'sec', 2, pg_temp.linha(3, 'X', jsonb_build_object('fazenda_id', :'faz2')))
  || '|' || pg_temp.guarda(gen_random_uuid()::text, :'sec', 0, pg_temp.linha(1, 'X', jsonb_build_object('visita_id', :'visa'))));
SELECT pg_temp.confere('16 · cada texto gravado fica na auditoria com quem escreveu', :'sec' || '|insert,' || :'resp' || '|update',
  (SELECT string_agg(a.autor_id || '|' || a.operacao, ',' ORDER BY (a.depois ->> 'versao')::int) FROM central.auditoria a
   WHERE a.tabela = 'relatorio_da_visita' AND a.registro_id = :'vis1'));
SELECT pg_temp.confere('16 · o relatório não se apaga', '23001',
  pg_temp.tenta(format('DELETE FROM central.relatorio_da_visita WHERE visita_id = %L', :'vis1')));

SELECT to_jsonb(v) AS linha FROM central.visita v WHERE v.id = :'vis1' \gset
SELECT pg_temp.confere('16 · a tela antiga não passa por cima do texto que ela não viu', '40001|2|Segundo texto',
  pg_temp.tenta(format('SELECT central.guardar_visita(gen_random_uuid(), %L, 1, %L, %L)', :'sec',
    '{"tipo":"salvar_relatorio","relatorio":"Tela antiga"}',
    (:'linha'::jsonb || '{"versao":2,"relatorio":"Tela antiga"}')::text)) || '|' || pg_temp.o_relatorio());
SELECT to_jsonb(v) AS linha0 FROM central.visita v WHERE v.id = :'vis0' \gset
SELECT central.guardar_visita(gen_random_uuid(), :'sec', 1, '{"tipo":"salvar_relatorio","relatorio":"Escrito na tela antiga"}',
  :'linha0'::jsonb || '{"versao":2,"relatorio":"Escrito na tela antiga"}');
SELECT pg_temp.confere('21 · o comando antigo grava nos dois lugares', 'Escrito na tela antiga|Escrito na tela antiga|1',
  (SELECT v.relatorio || '|' || r.resumo || '|' || r.versao FROM central.visita v
   JOIN central.relatorio_da_visita r ON r.visita_id = v.id WHERE v.id = :'vis0'));
SELECT central.guardar_visita(gen_random_uuid(), :'sec', 2, '{"tipo":"salvar_relatorio","relatorio":"Escrito de novo"}',
  :'linha0'::jsonb || '{"versao":3,"relatorio":"Escrito de novo"}');
SELECT pg_temp.confere('21 · o comando antigo continua gravando por cima do que ele mesmo escreveu', '2|Escrito de novo',
  (SELECT versao || '|' || resumo FROM central.relatorio_da_visita WHERE visita_id = :'vis0'));

SELECT pg_temp.confere('20 · consultor secundário não entrega, nem o da própria visita', '42501',
  pg_temp.entrega(:'ent0', :'vis0', :'doc0', 1, :'sec', pg_temp.congelado('Resumo anterior', 'm0')));
SELECT pg_temp.confere('20 · relatório sem resumo não é entregue', '23514',
  pg_temp.entrega(:'ent0', :'vis0', :'doc0', 1, :'resp', pg_temp.congelado('  ', 'm0')));
SELECT pg_temp.confere('20 · visita sem check-out não é entregue', '23514',
  pg_temp.entrega(:'ent0', :'visa', :'doc0', 1, :'resp', pg_temp.congelado('Resumo', 'm0')));
SELECT pg_temp.confere('20 · o gestor da região entrega', :'ent0',
  pg_temp.entrega(:'ent0', :'vis0', :'doc0', 1, :'gest', pg_temp.congelado('Resumo anterior', 'm0')));
SELECT pg_temp.confere('20 · o consultor responsável entrega', :'ent1',
  pg_temp.entrega(:'ent1', :'vis1', :'doc1', 1, :'resp', pg_temp.congelado('Segundo texto', 'm1')));
SELECT pg_temp.confere('16 · entregar de novo sem novidade devolve a mesma entrega', :'ent1',
  pg_temp.entrega(:'ent2', :'vis1', :'doc1', 2, :'resp', pg_temp.congelado('Segundo texto', 'm1')));
SELECT md5(e::text) AS v1 FROM central.entrega e WHERE e.id = :'ent1' \gset

SELECT pg_temp.confere('16 · a observação que chega depois entra na visita', 'aceito',
  pg_temp.lanca(:'sec', gen_random_uuid()::text, 'roteiro_item', jsonb_build_object('visitaId', :'vis1', 'itemId', 'pergunta-1',
    'situacao', 'ok', 'fotoRef', NULL, 'em', '2026-12-20T09:00:00-04:00'), '{}'));
SELECT pg_temp.confere('4 · a observação que chega depois está no roteiro da visita', '1',
  (SELECT jsonb_array_length(roteiro)::text FROM central.visita WHERE id = :'vis1'));
SELECT pg_temp.confere('16 · e não toca o texto escrito nem a versão entregue', '2|Segundo texto|' || :'v1',
  pg_temp.o_relatorio() || '|' || (SELECT md5(e::text) FROM central.entrega e WHERE e.id = :'ent1'));
SELECT pg_temp.confere('16 · com novidade a próxima entrega é a versão 2', :'ent3',
  pg_temp.entrega(:'ent3', :'vis1', :'doc1', 2, :'resp', pg_temp.congelado('Segundo texto', 'm2')));
SELECT pg_temp.confere('16 · as duas versões ficam e a 1 continua igual', '2|' || :'v1',
  (SELECT count(*) FROM central.documento_versao WHERE documento_id = :'doc1') || '|'
  || (SELECT md5(e::text) FROM central.entrega e WHERE e.id = :'ent1'));
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('16 · o servidor não consegue mudar uma entrega', '42501',
  pg_temp.tenta(format('UPDATE central.entrega SET relatorio = NULL WHERE id = %L', :'ent1')));
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('17 · entregou, a visita deixa de ficar pendente', '0',
  (SELECT count(*)::text FROM jsonb_array_elements(central.entregas_da_regiao('2026-12-01') -> 'visitas') AS v
   WHERE v ->> 'fazenda_id' = :'faz' AND v ->> 'relatorio_entregue_em' IS NULL));
SELECT pg_temp.como(:'sec');
SELECT pg_temp.confere('8 · a última do preparo é a visita entregue mais nova, na versão mais nova', :'vis1' || '|2|Segundo texto',
  (SELECT concat_ws('|', u ->> 'visitaId', u ->> 'versao', u ->> 'resumo')
   FROM (SELECT central.preparo_da_visita(:'faz') -> 'ultima') AS x(u)));
SELECT pg_temp.confere('8 · as ações trazem o nome de qualquer responsável e deixam a cancelada de fora',
  'Consertar o cocho:Dono do Cliente:feita,Roçar a cerca:Outro Secundário:feita',
  (SELECT string_agg(concat_ws(':', a ->> 'titulo', a ->> 'responsavel', a ->> 'situacao'), ',' ORDER BY a ->> 'prazo')
   FROM jsonb_array_elements(central.preparo_da_visita(:'faz') -> 'acoes') AS a));
SELECT pg_temp.confere('8 · só o alerta aberto aparece', 'Sem lançamentos',
  (SELECT string_agg(a ->> 'titulo', ',') FROM jsonb_array_elements(central.preparo_da_visita(:'faz') -> 'alertas') AS a));
SELECT pg_temp.confere('9 · o preparo diz quando foi gerado e de qual fazenda é', :'faz' || '|true',
  (SELECT (p ->> 'fazendaId') || '|' || ((p ->> 'geradoEm') ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$')::text
   FROM central.preparo_da_visita(:'faz') AS p));
SELECT pg_temp.confere('8 · as fontes do relatório têm todas as chaves do contrato',
  'acoes,anterior,entregas,fotos,nomes,pastos,relatorio,roteiros,ultimaEntregue,visita',
  (SELECT string_agg(k, ',' ORDER BY k COLLATE "C") FROM jsonb_object_keys(central.fontes_do_relatorio_da_visita(:'vis1')) AS k));
SELECT pg_temp.confere('8 · as fontes trazem o texto guardado, a anterior, as entregas e a ação cancelada',
  'Segundo texto|' || :'vis0' || '|dia,encerradaEm,entregueEm,versao,visitaId|2,1|3',
  (SELECT concat_ws('|', f -> 'relatorio' ->> 'resumo', f -> 'ultimaEntregue' ->> 'visitaId',
    (SELECT string_agg(k, ',' ORDER BY k COLLATE "C") FROM jsonb_object_keys(f -> 'ultimaEntregue') AS k),
    (SELECT string_agg(e ->> 'versao', ',') FROM jsonb_array_elements(f -> 'entregas') AS e),
    jsonb_array_length(f -> 'acoes')) FROM central.fontes_do_relatorio_da_visita(:'vis1') AS f));
SELECT pg_temp.confere('8 · pasto inativo só entra quando a visita mediu nele', 'Aroeira,Buriti|Aroeira',
  (SELECT string_agg(p ->> 'nome', ',') FROM jsonb_array_elements(central.fontes_do_relatorio_da_visita(:'vis0') -> 'pastos') AS p)
  || '|' || (SELECT string_agg(p ->> 'nome', ',') FROM jsonb_array_elements(central.fontes_do_relatorio_da_visita(:'vis1') -> 'pastos') AS p));
SELECT pg_temp.confere('8 · a primeira visita não tem entregue nem concluída anterior', 'null|null',
  (SELECT concat_ws('|', jsonb_typeof(f -> 'ultimaEntregue'), jsonb_typeof(f -> 'anterior'))
   FROM central.fontes_do_relatorio_da_visita(:'vis0') AS f));
SELECT pg_temp.confere('8 · a visita agendada tem como anterior a última concluída', :'vis1',
  central.fontes_do_relatorio_da_visita(:'visa') -> 'anterior' ->> 'visitaId');
SELECT pg_temp.confere('8 · com a visita, o preparo traz a entregue antes dela', 'null|' || :'vis0' || '|' || :'vis1',
  concat_ws('|', jsonb_typeof(central.preparo_da_visita(:'faz', :'vis0') -> 'ultima'),
    central.preparo_da_visita(:'faz', :'vis1') -> 'ultima' ->> 'visitaId',
    central.preparo_da_visita(:'faz', :'visa') -> 'ultima' ->> 'visitaId'));
SELECT pg_temp.confere('8 · com a visita, o preparo traz a concluída antes dela, e sem a visita a mais nova',
  'null|' || :'vis0' || '|' || :'vis1' || '|' || :'vis1',
  concat_ws('|', jsonb_typeof(central.preparo_da_visita(:'faz', :'vis0') -> 'anterior'),
    central.preparo_da_visita(:'faz', :'vis1') -> 'anterior' ->> 'visitaId',
    central.preparo_da_visita(:'faz', :'visa') -> 'anterior' ->> 'visitaId',
    central.preparo_da_visita(:'faz') -> 'anterior' ->> 'visitaId'));
SELECT pg_temp.confere('8 · o preparo tem uma assinatura só', '1',
  (SELECT count(*)::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'central' AND p.proname = 'preparo_da_visita'));
SELECT pg_temp.como(:'sec', 'aal1');
SELECT pg_temp.confere('9 · sem o segundo fator não há preparo nem fontes', '42501|true',
  pg_temp.tenta(format('SELECT central.preparo_da_visita(%L)', :'faz')) || '|'
  || (central.fontes_do_relatorio_da_visita(:'vis1') IS NULL)::text);
SELECT pg_temp.como(:'sec');
SELECT pg_temp.confere('9 · consultor sem vínculo na fazenda não lê o preparo', '42501',
  pg_temp.tenta(format('SELECT central.preparo_da_visita(%L)', :'faz2')));
RESET ROLE;

SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('8 · o servidor lê as mesmas fontes', :'vis1',
  (central.fontes_do_relatorio_da_visita(:'vis1') -> 'visita' ->> 'id'));
RESET ROLE;

SELECT pg_temp.confere('10 · validar sem sinal grava quem validou', 'aceito',
  pg_temp.lanca(:'resp', :'e_v', 'acao_validada', jsonb_build_object('acaoId', :'ac1', 'visitaId', :'vis1',
    'em', '2026-12-20T10:00:00-04:00'), jsonb_build_object('acoesValidadas', jsonb_build_array(jsonb_build_object('id', :'ac1')))));
SELECT pg_temp.confere('10 · a ação validada guarda quem validou e a hora do celular', 'validada|' || :'resp' || '|true|2',
  (SELECT concat_ws('|', situacao, validada_por, (validada_em = '2026-12-20T14:00:00Z')::text, versao)
    FROM central.acao_do_plano WHERE id = :'ac1'));
SELECT pg_temp.confere('10 · validar o que já foi validado é aceito', 'aceito',
  pg_temp.lanca(:'resp', gen_random_uuid()::text, 'acao_validada', jsonb_build_object('acaoId', :'ac1', 'visitaId', NULL,
    'em', '2026-12-20T11:00:00-04:00'), jsonb_build_object('acoesValidadas', jsonb_build_array(jsonb_build_object('id', :'ac1')))));
SELECT pg_temp.confere('10 · e não muda a ação', '2',
  (SELECT versao::text FROM central.acao_do_plano WHERE id = :'ac1'));
SELECT pg_temp.confere('10 · reabrir sem motivo é recusado', '23514',
  pg_temp.lanca(:'resp', :'e_r', 'acao_reaberta', jsonb_build_object('acaoId', :'ac2', 'visitaId', NULL, 'motivo', ' ',
    'em', '2026-12-20T11:00:00-04:00'), jsonb_build_object('acoesReabertas', jsonb_build_array(jsonb_build_object('id', :'ac2',
      'motivo', ' ')))));
SELECT pg_temp.confere('10 · o evento recusado não fica guardado', '0',
  (SELECT count(*)::text FROM central.evento WHERE id = :'e_r'));
SELECT pg_temp.confere('10 · reabrir com motivo é aceito', 'aceito',
  pg_temp.lanca(:'resp', :'e_r', 'acao_reaberta', jsonb_build_object('acaoId', :'ac2', 'visitaId', NULL, 'motivo', 'Falta um trecho',
    'em', '2026-12-20T11:00:00-04:00'), jsonb_build_object('acoesReabertas', jsonb_build_array(jsonb_build_object('id', :'ac2',
      'motivo', 'Falta um trecho')))));
SELECT pg_temp.confere('10 · a ação reaberta guarda o motivo e perde a data de feita', 'aberta|Falta um trecho|sem data',
  (SELECT concat_ws('|', situacao, motivo, coalesce(feita_em::text, 'sem data'))
    FROM central.acao_do_plano WHERE id = :'ac2'));
SELECT pg_temp.confere('10 · validar ou reabrir ação que não está feita dá conflito', '40001|40001',
  pg_temp.tenta(format('SELECT central.validar_acao_do_campo(%L, %L, %L, %L)', :'ac2', :'faz', :'resp', :'e_v')) || '|'
  || pg_temp.tenta(format('SELECT central.reabrir_acao_do_campo(%L, %L, %L)', :'ac1', :'faz', 'Motivo')));
SELECT pg_temp.confere('10 · o pacote do campo diz quando foi validada e por que foi reaberta', 'feita:2026-12-20:,aberta::Falta um trecho',
  (SELECT string_agg(concat_ws(':', a ->> 'situacao', coalesce(a ->> 'validadaEm', ''), coalesce(a ->> 'motivo', '')), ','
    ORDER BY a ->> 'prazo') FROM jsonb_array_elements(central.acoes_do_campo(:'faz', 'America/Cuiaba')) AS a));

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao,
  regra_versao)
  VALUES (:'k1', :'faz', 'acao_validada', '2026-12-20', now(), :'resp', 'app_campo',
    jsonb_build_object('acaoId', :'ac2', 'visitaId', NULL, 'em', '2026-12-20T11:00:00-04:00'), 3, 'em_revisao', '2');
INSERT INTO central.evento_revisao (fazenda_id, evento_id, motivo, detalhe)
  VALUES (:'faz', :'k1', 'conflito_versao', '{}');
SELECT pg_temp.confere('10 · a fazenda não decide a revisão de validação e ela não se ajusta', '42501|23514',
  pg_temp.tenta(format('SELECT central.decidir_lancamento_do_campo(%L, %L, %L, %L, NULL, ARRAY[]::text[], %L, 0, now())',
    :'k1', :'faz', :'dono', 'aprovado', '{}')) || '|'
  || pg_temp.tenta(format('SELECT central.ajustar_lancamento_do_campo(%L, %L, %L, %L, %L, gen_random_uuid(), ARRAY[]::text[], %L, 0, now())',
    :'k1', :'faz', :'resp', 'Motivo', '{}', '{}')));

\ir replica_local/fim.sql
