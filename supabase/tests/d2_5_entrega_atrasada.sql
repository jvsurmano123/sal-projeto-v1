BEGIN;

\set consultor 'd2510000-0000-0000-0000-000000000001'
\set cliente   'd2510000-0000-0000-0000-000000000002'
\set fazenda   'd2510000-0000-0000-0000-000000000003'
\set vis_ok    'd2510000-0000-0000-0000-000000000004'
\set vis_sem   'd2510000-0000-0000-0000-000000000005'
\set vis_velha 'd2510000-0000-0000-0000-000000000006'
\set doc_rel   'd2510000-0000-0000-0000-000000000007'
\set ver_rel   'd2510000-0000-0000-0000-000000000008'
\set doc_fec   'd2510000-0000-0000-0000-000000000009'
\set doc_pan   'd2510000-0000-0000-0000-00000000000a'
\set ver_pan   'd2510000-0000-0000-0000-00000000000b'
\set ent_rel   'd2510000-0000-0000-0000-00000000000c'
\set ent_pan   'd2510000-0000-0000-0000-00000000000d'
\set sha       'a3f1c2d4e5b6a7980123456789abcdef0123456789abcdef0123456789abcdef'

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
CREATE FUNCTION pg_temp.limite(p_id text) RETURNS text LANGUAGE sql AS $$
  SELECT i ->> 'limite'
  FROM central.padrao_versao_vigente v
  JOIN central.padrao_documento d ON d.padrao_versao_id = v.id
  CROSS JOIN LATERAL jsonb_array_elements(d.conteudo -> 'itens') i
  WHERE v.tipo = 'alertas' AND i ->> 'id' = p_id
$$;
CREATE FUNCTION pg_temp.visita(p_id text, p_dia date) RETURNS void LANGUAGE sql AS $$
  INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, km_inicial,
    km_final, checkin_em, checkout_em, relatorio)
  VALUES (p_id::uuid, 'd2510000-0000-0000-0000-000000000003', 1, 'd2510000-0000-0000-0000-000000000001', p_dia,
    '08:00', 'Visita do D2.5', 'concluida', '[]', 100, 100, p_dia + time '12:00', p_dia + time '15:00', 'Feita');
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'consultor', 'consultor@d25.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES (:'consultor', 'Consultor do D2.5', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cliente', 'Cliente do D2.5', '42420000000657', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES (:'fazenda', :'cliente', 'Fazenda do D2.5', 'MT', 'America/Cuiaba');
INSERT INTO central.equipe_maxima (id, usuario_id, papel) VALUES (gen_random_uuid(), :'consultor', 'consultor');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cliente', :'consultor', 'responsavel', '2026-01-01');

SELECT pg_temp.visita(:'vis_ok', DATE '2026-12-01');
SELECT pg_temp.visita(:'vis_sem', DATE '2026-12-03');
SELECT pg_temp.visita(:'vis_velha', DATE '2025-06-01');
INSERT INTO central.documento (id, fazenda_id, tipo, ano, visita_id) VALUES (:'doc_rel', :'fazenda', 'relatorio_visita', 2026, :'vis_ok');
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver_rel', :'fazenda', :'doc_rel', 1);
INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por)
VALUES (:'ent_rel', :'fazenda', :'ver_rel', :'fazenda' || '/' || :'ent_rel' || '.pdf', :'sha', 1024, :'consultor');
INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES
  (:'doc_fec', :'fazenda', 'fechamento_consumo', 2026),
  (:'doc_pan', :'fazenda', 'pan', 2026);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, estado, vigente_desde, publicado_por, publicado_em, entrada)
VALUES
  (gen_random_uuid(), :'fazenda', :'doc_fec', 1, 'publicada', '2026-10-31', :'consultor', '2026-11-05T12:00:00Z', '{"mes": 10}'),
  (gen_random_uuid(), :'fazenda', :'doc_fec', 2, 'rascunho', NULL, NULL, NULL, '{"mes": 11}');
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver_pan', :'fazenda', :'doc_pan', 1);
INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por)
VALUES (:'ent_pan', :'fazenda', :'ver_pan', :'fazenda' || '/' || :'ent_pan' || '.pdf', :'sha', 2048, :'consultor');

SELECT pg_temp.confere('D-1040 · o padrão de alertas vigente traz os prazos das entregas, provisórios até o F1',
  '7 dias depois da visita concluída|até o dia 10 do mês seguinte|até o dia 15 de janeiro do ano|fato gerador a definir no F1',
  concat_ws('|', pg_temp.limite('entrega-relatorio-da-visita'), pg_temp.limite('entrega-fechamento'),
    pg_temp.limite('entrega-pan'), pg_temp.limite('entrega-plano-tatico')));
SELECT pg_temp.confere('D-1040 · a v3 troca o item genérico de entrega e mantém os da D-1035', '0|faltam 90 dias',
  concat_ws('|', (SELECT count(*)::text FROM central.padrao_versao_vigente v
      JOIN central.padrao_documento d ON d.padrao_versao_id = v.id
      CROSS JOIN LATERAL jsonb_array_elements(d.conteudo -> 'itens') i
      WHERE v.tipo = 'alertas' AND i ->> 'id' = 'entrega-atrasada'),
    pg_temp.limite('renovacao')));

SELECT pg_temp.confere(
  'D-1040 · o motor lê as visitas concluídas do último ano com o relatório entregue ou não, os meses fechados e os PANs entregues',
  '[{"dia": "2026-12-01", "visita_id": "d2510000-0000-0000-0000-000000000004", "relatorio_entregue": true}, '
  || '{"dia": "2026-12-03", "visita_id": "d2510000-0000-0000-0000-000000000005", "relatorio_entregue": false}]'
  || '|["2026-10"]|[2026]',
  (SELECT concat_ws('|', e -> 'visitas', e -> 'meses_fechados', e -> 'anos_com_pan_entregue')
   FROM central.entregas_para_o_motor(:'fazenda', DATE '2026-12-15') e));

SELECT pg_temp.confere('D-1040 · outro documento da mesma visita não fecha o relatório: o banco recusa ligá-lo à visita e ela segue sem relatório',
  '23514|false',
  concat_ws('|',
    pg_temp.tenta(format($q$INSERT INTO central.documento (id, fazenda_id, tipo, ano, visita_id)
      VALUES (gen_random_uuid(), %L, 'pan', 2027, %L)$q$, :'fazenda', :'vis_sem')),
    (SELECT v ->> 'relatorio_entregue' FROM central.entregas_para_o_motor(:'fazenda', DATE '2026-12-15') e
       CROSS JOIN LATERAL jsonb_array_elements(e -> 'visitas') v WHERE v ->> 'visita_id' = :'vis_sem')));

SELECT pg_temp.confere('D-191 · a tabela aceita os três alertas de entrega atrasada e segue recusando tipo inventado',
  'ok|ok|ok|23514',
  concat_ws('|',
    pg_temp.tenta(format($q$INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade, titulo,
      detalhe, aberto_em, situacao) VALUES (gen_random_uuid(), %L, 1, 'relatorio_atrasado', %L, 'atencao', 'Relatório',
      'Atrasado', now(), 'aberto')$q$, :'fazenda', :'vis_sem')),
    pg_temp.tenta(format($q$INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade, titulo,
      detalhe, aberto_em, situacao) VALUES (gen_random_uuid(), %L, 1, 'fechamento_atrasado', NULL, 'atencao', 'Fechamento',
      'Atrasado', now(), 'aberto')$q$, :'fazenda')),
    pg_temp.tenta(format($q$INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade, titulo,
      detalhe, aberto_em, situacao) VALUES (gen_random_uuid(), %L, 1, 'pan_atrasado', NULL, 'atencao', 'PAN',
      'Atrasado', now(), 'aberto')$q$, :'fazenda')),
    pg_temp.tenta(format($q$INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade, titulo,
      detalhe, aberto_em, situacao) VALUES (gen_random_uuid(), %L, 1, 'entrega_inventada', NULL, 'atencao', 'X',
      'Y', now(), 'aberto')$q$, :'fazenda'))));

SELECT pg_temp.confere('D-1040 · a leitura das entregas é só do servidor', 'false|false|true',
  concat_ws('|',
    has_function_privilege('authenticated', 'central.entregas_para_o_motor(uuid, date)', 'EXECUTE')::text,
    has_function_privilege('anon', 'central.entregas_para_o_motor(uuid, date)', 'EXECUTE')::text,
    has_function_privilege('service_role', 'central.entregas_para_o_motor(uuid, date)', 'EXECUTE')::text));

UPDATE central.fazenda SET ativa = false WHERE id = :'fazenda';
SELECT central.enfileirar_recalculo_das_fazendas();
SELECT pg_temp.confere('D-1040 · a fazenda inativa tem os alertas de entrega fechados', '0',
  (SELECT count(*)::text FROM central.alerta_da_fazenda WHERE fazenda_id = :'fazenda' AND situacao <> 'fechado'));

\ir replica_local/fim.sql
