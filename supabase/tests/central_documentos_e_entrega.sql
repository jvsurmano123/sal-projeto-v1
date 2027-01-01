BEGIN;

\set cons    'e0000000-0000-0000-0000-0000000000c1'
\set dono_a  'e0000000-0000-0000-0000-0000000000a1'
\set adm_b   'e0000000-0000-0000-0000-0000000000b1'
\set ex      'e0000000-0000-0000-0000-0000000000e1'
\set cli_a   'e1000000-0000-0000-0000-0000000000a1'
\set cli_b   'e1000000-0000-0000-0000-0000000000b1'
\set faz_a   'e2000000-0000-0000-0000-0000000000a1'
\set faz_b   'e2000000-0000-0000-0000-0000000000b1'
\set ret_a   'e3000000-0000-0000-0000-0000000000a1'
\set ret_b   'e3000000-0000-0000-0000-0000000000b1'
\set pas_a1  'e4000000-0000-0000-0000-0000000000a1'
\set pas_a2  'e4000000-0000-0000-0000-0000000000a2'
\set pas_b   'e4000000-0000-0000-0000-0000000000b1'
\set evt_a   'e5000000-0000-0000-0000-0000000000a1'
\set evt_b   'e5000000-0000-0000-0000-0000000000b1'
\set lot_a   'e6000000-0000-0000-0000-0000000000a1'
\set lot_b   'e6000000-0000-0000-0000-0000000000b1'
\set doc_cs  'e7000000-0000-0000-0000-000000000001'
\set doc_pa  'e7000000-0000-0000-0000-000000000002'
\set doc_pan 'e7000000-0000-0000-0000-000000000003'
\set ver_cs  'e8000000-0000-0000-0000-000000000001'
\set ver_pa  'e8000000-0000-0000-0000-000000000002'
\set ver_pan 'e8000000-0000-0000-0000-000000000003'
\set ent_1   'e9000000-0000-0000-0000-000000000001'
\set ent_2   'e9000000-0000-0000-0000-000000000002'
\set garrote '5a000002-0000-4000-8000-000000000005'
\set curva_g '5a000006-0000-4000-8000-000000000002'
\set sha     'a3f1c2d4e5b6a7980123456789abcdef0123456789abcdef0123456789abcdef'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.como(uuid), pg_temp.tenta(text)
  TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons@documentos.teste', now()),
  (:'dono_a', 'dono@documentos.teste', now()),
  (:'adm_b', 'adm@documentos.teste', now()),
  (:'ex', 'ex@documentos.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora Responsável', 'maxima', true),
  (:'dono_a', 'Dono da Boa Vista', 'fazenda', false),
  (:'adm_b', 'Administradora da Santa Rita', 'fazenda', false),
  (:'ex', 'Sem Vínculo', 'fazenda', false);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('ea000000-0000-0000-0000-0000000000a1', :'dono_a', :'faz_a', 'dono_cliente', 'cliente_socio'),
  ('ea000000-0000-0000-0000-0000000000b1', :'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Sede'), (:'ret_b', :'faz_b', 'Córrego');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a1', :'faz_a', :'ret_a', 'Pasto da Aroeira', 48.5),
  (:'pas_a2', :'faz_a', :'ret_a', 'Pasto do Ipê', 30),
  (:'pas_b', :'faz_b', :'ret_b', 'Pasto do Buriti', 62.25);
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'evt_a', :'faz_a', 'lote_criado', '2026-11-28', '2026-11-28 10:15:00+00', :'cons', 'central', '{}', 1, 'aceito', '1.0.0'),
  (:'evt_b', :'faz_b', 'lote_criado', '2026-11-28', '2026-11-28 11:40:00+00', :'adm_b', 'central', '{}', 1, 'aceito', '1.0.0');
INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lot_a', :'faz_a', 'L-0001', 'Garrotes da Aroeira', 'pasto', :'pas_a1', :'evt_a'),
  (:'lot_b', :'faz_b', 'L-0001', 'Vacas do Buriti', 'pasto', :'pas_b', :'evt_b');

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES
  (:'doc_cs', :'faz_a', 'carga_suporte', 2027),
  (:'doc_pa', :'faz_a', 'planejamento_alimentar', 2027),
  (:'doc_pan', :'faz_a', 'pan', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES
  (:'ver_cs', :'faz_a', :'doc_cs', 1),
  (:'ver_pa', :'faz_a', :'doc_pa', 1),
  (:'ver_pan', :'faz_a', :'doc_pan', 1);

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-099 · recomendação de lotação por pasto e geral da fazenda (pasto nulo) no rascunho', 'ok|ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
    VALUES ('eb000000-0000-0000-0000-000000000001', %L, %L, NULL, 'Fazenda dentro do suporte; segurar compras até a seca.')$s$,
    :'faz_a', :'ver_cs')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
    VALUES ('eb000000-0000-0000-0000-000000000002', %L, %L, %L, 'Tirar 20 garrotes da Aroeira para o Ipê.')$s$,
    :'faz_a', :'ver_cs', :'pas_a1')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_recomendacao SET texto = 'Tirar 25 garrotes da Aroeira para o Ipê.'
    WHERE id = 'eb000000-0000-0000-0000-000000000002'$s$)));

SELECT pg_temp.confere('D-099 · uma recomendação geral e uma por pasto na versão; texto vazio e pasto de outra fazenda recusados',
  '23505|23505|23514|23503',
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
    VALUES ('eb000000-0000-0000-0000-000000000003', %L, %L, NULL, 'Outra geral')$s$, :'faz_a', :'ver_cs')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
    VALUES ('eb000000-0000-0000-0000-000000000004', %L, %L, %L, 'Outra da Aroeira')$s$, :'faz_a', :'ver_cs', :'pas_a1')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
    VALUES ('eb000000-0000-0000-0000-000000000005', %L, %L, %L, '   ')$s$, :'faz_a', :'ver_cs', :'pas_a2')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
    VALUES ('eb000000-0000-0000-0000-000000000006', %L, %L, %L, 'Buriti')$s$, :'faz_a', :'ver_cs', :'pas_b')));

SELECT pg_temp.confere('D-724 · conteúdo de carga suporte não entra em versão de PAN, nem premissa do forrageiro na de carga suporte',
  '23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
    VALUES ('eb000000-0000-0000-0000-000000000007', %L, %L, NULL, 'Geral no PAN')$s$, :'faz_a', :'ver_pan')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.planejamento_alimentar_lote (id, fazenda_id, documento_versao_id, lote_id)
    VALUES ('ec000000-0000-0000-0000-000000000009', %L, %L, %L)$s$, :'faz_a', :'ver_cs', :'lot_a')));

SELECT pg_temp.confere('D-722 · resultado calculado da carga suporte: fazenda, pasto ocupado, vazio e vedado', 'ok|ok|ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_resultado (id, fazenda_id, documento_versao_id, pasto_id, epoca,
    dia_referencia, situacao, area_efetiva_ha, cabecas, peso_medio_kg, origem_peso, carga_kg_pv_ha, suporte_kg_pv_ha,
    relacao_carga_suporte, classificacao)
    VALUES ('ed000000-0000-0000-0000-000000000001', %L, %L, NULL, 'aguas', '2027-01-10', 'fazenda', 66.20, 120, NULL, 'estimado',
      580.120, 640.000, 0.9064, 'atencao')$s$, :'faz_a', :'ver_cs')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_resultado (id, fazenda_id, documento_versao_id, pasto_id, epoca,
    dia_referencia, situacao, area_efetiva_ha, cabecas, peso_medio_kg, origem_peso, carga_kg_pv_ha, suporte_kg_pv_ha,
    relacao_carga_suporte, classificacao)
    VALUES ('ed000000-0000-0000-0000-000000000002', %L, %L, %L, 'aguas', '2027-01-10', 'ocupado', 41.20, 120, 320.000, 'pesagem',
      932.039, 700.000, 1.3315, 'acima_do_suporte')$s$, :'faz_a', :'ver_cs', :'pas_a1')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_resultado (id, fazenda_id, documento_versao_id, pasto_id, epoca,
    dia_referencia, situacao, area_efetiva_ha, suporte_kg_pv_ha)
    VALUES ('ed000000-0000-0000-0000-000000000003', %L, %L, %L, 'aguas', '2027-01-10', 'vazio', 25.00, 650.000)$s$,
    :'faz_a', :'ver_cs', :'pas_a2')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_resultado SET situacao = 'vedado', suporte_kg_pv_ha = NULL, cabecas = 0
    WHERE id = 'ed000000-0000-0000-0000-000000000003'$s$)));

SELECT pg_temp.confere('D-099 · resultado incoerente é recusado: ocupado sem classificação, pasto marcado como fazenda, época inválida',
  '23514|23514|23514',
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_resultado SET classificacao = NULL
    WHERE id = 'ed000000-0000-0000-0000-000000000002'$s$)) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_resultado SET situacao = 'fazenda'
    WHERE id = 'ed000000-0000-0000-0000-000000000002'$s$)) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_resultado SET epoca = 'inverno'
    WHERE id = 'ed000000-0000-0000-0000-000000000002'$s$)));

SELECT pg_temp.confere('D-097 · pasto sem suporte fica sem relação e só pode estar acima do suporte', 'ok|23514',
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_resultado SET relacao_carga_suporte = NULL, suporte_kg_pv_ha = 0
    WHERE id = 'ed000000-0000-0000-0000-000000000002'$s$)) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_resultado SET classificacao = 'dentro_do_suporte'
    WHERE id = 'ed000000-0000-0000-0000-000000000002'$s$)));

SELECT pg_temp.confere('F-04 · premissa do planejamento forrageiro: grupo de curva e peso de saída por lote', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.planejamento_alimentar_lote (id, fazenda_id, documento_versao_id, lote_id,
    curva_ganho_id, peso_saida_kg) VALUES ('ec000000-0000-0000-0000-000000000001', %L, %L, %L, %L, 420)$s$,
    :'faz_a', :'ver_pa', :'lot_a', :'curva_g')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.planejamento_alimentar_lote SET peso_saida_kg = NULL
    WHERE id = 'ec000000-0000-0000-0000-000000000001'$s$)));

SELECT pg_temp.confere('F-04 · peso de saída sem curva, peso zero, lote repetido e lote de outra fazenda são recusados',
  '23514|23514|23505|23503',
  pg_temp.tenta(format($s$UPDATE central.planejamento_alimentar_lote SET curva_ganho_id = NULL, peso_saida_kg = 400
    WHERE id = 'ec000000-0000-0000-0000-000000000001'$s$)) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.planejamento_alimentar_lote SET peso_saida_kg = 0
    WHERE id = 'ec000000-0000-0000-0000-000000000001'$s$)) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.planejamento_alimentar_lote (id, fazenda_id, documento_versao_id, lote_id)
    VALUES ('ec000000-0000-0000-0000-000000000002', %L, %L, %L)$s$, :'faz_a', :'ver_pa', :'lot_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.planejamento_alimentar_lote (id, fazenda_id, documento_versao_id, lote_id)
    VALUES ('ec000000-0000-0000-0000-000000000003', %L, %L, %L)$s$, :'faz_a', :'ver_pa', :'lot_b')));

SELECT pg_temp.confere('D-722 · resultado do balanço por época: águas com sobra e seca com déficit e silagem', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.planejamento_alimentar_resultado (id, fazenda_id, documento_versao_id, epoca,
    oferta_kg_ms, demanda_kg_ms, saldo_kg_ms, origem_peso)
    VALUES ('ee000000-0000-0000-0000-000000000001', %L, %L, 'aguas', 820000, 610000, 210000, 'pesagem')$s$,
    :'faz_a', :'ver_pa')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.planejamento_alimentar_resultado (id, fazenda_id, documento_versao_id, epoca,
    oferta_kg_ms, demanda_kg_ms, saldo_kg_ms, origem_peso, silagem_deficit_kg_ms, silagem_toneladas, silagem_hectares)
    VALUES ('ee000000-0000-0000-0000-000000000002', %L, %L, 'seca', 300000, 420000, -120000, 'estimado', 120000, 342.857, 8.5714)$s$,
    :'faz_a', :'ver_pa')));

SELECT pg_temp.confere('D-351 · silagem só com déficit e completa; a mesma época duas vezes é recusada', '23514|23514|23505',
  pg_temp.tenta(format($s$UPDATE central.planejamento_alimentar_resultado SET silagem_deficit_kg_ms = 1, silagem_toneladas = 1,
    silagem_hectares = 1 WHERE id = 'ee000000-0000-0000-0000-000000000001'$s$)) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.planejamento_alimentar_resultado SET silagem_hectares = NULL
    WHERE id = 'ee000000-0000-0000-0000-000000000002'$s$)) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.planejamento_alimentar_resultado (id, fazenda_id, documento_versao_id, epoca,
    oferta_kg_ms, demanda_kg_ms, saldo_kg_ms, origem_peso)
    VALUES ('ee000000-0000-0000-0000-000000000003', %L, %L, 'aguas', 1, 1, 0, 'pesagem')$s$, :'faz_a', :'ver_pa')));

SELECT pg_temp.confere('D-724 · documento não aponta como publicada uma versão em rascunho ou em aprovação', '23514|ok|23514',
  pg_temp.tenta(format($s$UPDATE central.documento SET estado = 'publicado', versao_publicada_id = %L WHERE id = %L$s$,
    :'ver_pa', :'doc_pa')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.documento_versao SET estado = 'em_aprovacao' WHERE id = %L$s$, :'ver_pa')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.documento SET estado = 'publicado', versao_publicada_id = %L WHERE id = %L$s$,
    :'ver_pa', :'doc_pa')));

SELECT pg_temp.confere('D-722 · a publicação guarda as versões de padrão e de regra usadas', 'ok|ok',
  pg_temp.tenta(format($s$UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2027-01-10',
    publicado_por = %L, publicado_em = now(), padrao_versoes = '{"categorias": 1, "forrageiras": 1, "parametros_manejo": 1}',
    regra_versao = '1' WHERE id = %L$s$, :'cons', :'ver_cs')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2027-01-10',
    publicado_por = %L, publicado_em = now(), padrao_versoes = '{"categorias": 1, "parametros_manejo": 1}',
    regra_versao = '1' WHERE id = %L$s$, :'cons', :'ver_pa')));

SELECT pg_temp.confere('D-722 · a versão publicada guarda o resultado e as versões usadas', '3|2|{"categorias": 1, "forrageiras": 1, "parametros_manejo": 1}|1',
  (SELECT count(*)::text FROM central.carga_suporte_resultado WHERE documento_versao_id = :'ver_cs') || '|' ||
  (SELECT count(*)::text FROM central.planejamento_alimentar_resultado WHERE documento_versao_id = :'ver_pa') || '|' ||
  (SELECT padrao_versoes::text || '|' || regra_versao FROM central.documento_versao WHERE id = :'ver_cs'));

SELECT pg_temp.confere('D-724 · depois de publicada, a versão vira a versão publicada do documento', 'ok',
  pg_temp.tenta(format($s$UPDATE central.documento SET estado = 'publicado', versao_publicada_id = %L WHERE id = %L$s$,
    :'ver_pa', :'doc_pa')));
SELECT pg_temp.confere('D-724 · o documento fica publicado apontando para a versão publicada', 'publicado|publicada',
  (SELECT d.estado || '|' || v.estado FROM central.documento d JOIN central.documento_versao v ON v.id = d.versao_publicada_id
   WHERE d.id = :'doc_pa'));

SELECT pg_temp.confere('D-724 · versão publicada não muda: nem estado, nem vigência, nem versões usadas', '23001|23001|23001',
  pg_temp.tenta(format($s$UPDATE central.documento_versao SET estado = 'rascunho', vigente_desde = NULL, publicado_por = NULL,
    publicado_em = NULL WHERE id = %L$s$, :'ver_cs')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.documento_versao SET vigente_desde = '2027-02-01' WHERE id = %L$s$, :'ver_cs')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.documento_versao SET padrao_versoes = '{}' WHERE id = %L$s$, :'ver_pa')));

SELECT pg_temp.confere('D-724 · conteúdo da versão publicada não muda: recomendação, resultado, premissa e balanço',
  '23001|23001|23001|23001|23001|23001',
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_recomendacao SET texto = 'Mudou depois'
    WHERE id = 'eb000000-0000-0000-0000-000000000001'$s$)) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
    VALUES ('eb000000-0000-0000-0000-000000000008', %L, %L, %L, 'Nova depois de publicar')$s$, :'faz_a', :'ver_cs', :'pas_a2')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_resultado SET cabecas = 1
    WHERE id = 'ed000000-0000-0000-0000-000000000002'$s$)) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.planejamento_alimentar_lote SET peso_saida_kg = 450
    WHERE id = 'ec000000-0000-0000-0000-000000000001'$s$)) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.planejamento_alimentar_resultado SET oferta_kg_ms = 1
    WHERE id = 'ee000000-0000-0000-0000-000000000001'$s$)) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.planejamento_alimentar_resultado SET documento_versao_id = %L
    WHERE id = 'ee000000-0000-0000-0000-000000000001'$s$, :'ver_pan')));

SELECT pg_temp.confere('D-724 · a trava vale para o PAN: depois de publicar, item, rebanho planejado e suplemento não mudam',
  'ok|ok|23001|23001',
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('ef000000-0000-0000-0000-000000000001', %L, %L, %L, 1, 250)$s$, :'faz_a', :'ver_pan', :'garrote')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2027-01-01',
    publicado_por = %L, publicado_em = now() WHERE id = %L$s$, :'cons', :'ver_pan')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.pan_rebanho_planejado SET cabecas = 300
    WHERE id = 'ef000000-0000-0000-0000-000000000001'$s$)) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('ef000000-0000-0000-0000-000000000002', %L, %L, %L, 2, 250)$s$, :'faz_a', :'ver_pan', :'garrote')));

SELECT set_config('central.autor_id', :'cons', true), set_config('central.via', 'api', true);

SELECT pg_temp.confere('D-172 · entrega guarda versão, arquivo do PDF, hash, quem e quando', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256,
    arquivo_bytes, entregue_por, entregue_em, comentario_consultor)
    VALUES (%L, %L, %L, %L, %L, 184320, %L, '2027-01-12 14:00:00-04', 'Seca apertada: começar a silagem em abril.')$s$,
    :'ent_1', :'faz_a', :'ver_cs', :'faz_a' || '/' || :'ent_1' || '.pdf', :'sha', :'cons')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256,
    arquivo_bytes, entregue_por, revisao_de_entrega_id)
    VALUES (%L, %L, %L, %L, %L, 190000, %L, %L)$s$,
    :'ent_2', :'faz_a', :'ver_cs', :'faz_a' || '/' || :'ent_2' || '.pdf', :'sha', :'cons', :'ent_1')));

SELECT pg_temp.confere('D-172 · entrega com caminho fora da fazenda, hash inválido, PDF vazio ou sem autor é recusada',
  '23514|23514|23514|23502',
  pg_temp.tenta(format($s$INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256,
    arquivo_bytes, entregue_por) VALUES ('e9000000-0000-0000-0000-000000000003', %L, %L, %L, %L, 10, %L)$s$,
    :'faz_a', :'ver_cs', :'faz_b' || '/e9000000-0000-0000-0000-000000000003.pdf', :'sha', :'cons')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256,
    arquivo_bytes, entregue_por) VALUES ('e9000000-0000-0000-0000-000000000003', %L, %L, %L, 'ABC', 10, %L)$s$,
    :'faz_a', :'ver_cs', :'faz_a' || '/e9000000-0000-0000-0000-000000000003.pdf', :'cons')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256,
    arquivo_bytes, entregue_por) VALUES ('e9000000-0000-0000-0000-000000000003', %L, %L, %L, %L, 0, %L)$s$,
    :'faz_a', :'ver_cs', :'faz_a' || '/e9000000-0000-0000-0000-000000000003.pdf', :'sha', :'cons')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256,
    arquivo_bytes) VALUES ('e9000000-0000-0000-0000-000000000003', %L, %L, %L, %L, 10)$s$,
    :'faz_a', :'ver_cs', :'faz_a' || '/e9000000-0000-0000-0000-000000000003.pdf', :'sha')));

SELECT pg_temp.confere('D-172 · o PDF entregue fica como registro: a Edge Function não edita nem apaga a entrega', '42501|42501',
  pg_temp.tenta(format($s$UPDATE central.entrega SET arquivo_bytes = 1 WHERE id = %L$s$, :'ent_1')) || '|' ||
  pg_temp.tenta(format($s$DELETE FROM central.entrega WHERE id = %L$s$, :'ent_1')));

SELECT pg_temp.confere('D-216 · edição do rascunho fica na auditoria com antes, depois e via sistema sem autor',
  'insert|update|Tirar 20 garrotes da Aroeira para o Ipê.|Tirar 25 garrotes da Aroeira para o Ipê.|sistema|',
  (SELECT string_agg(operacao, '|' ORDER BY em, operacao) FROM central.auditoria
   WHERE tabela = 'carga_suporte_recomendacao' AND registro_id = 'eb000000-0000-0000-0000-000000000002') || '|' ||
  (SELECT (antes ->> 'texto') || '|' || (depois ->> 'texto') || '|' || via || '|' || coalesce(autor_id::text, '')
   FROM central.auditoria
   WHERE tabela = 'carga_suporte_recomendacao' AND registro_id = 'eb000000-0000-0000-0000-000000000002' AND operacao = 'update'));

SELECT pg_temp.confere('D-216 · publicar a versão fica na auditoria: antes rascunho, depois publicada', 'rascunho|publicada',
  (SELECT (antes ->> 'estado') || '|' || (depois ->> 'estado') FROM central.auditoria
   WHERE tabela = 'documento_versao' AND registro_id = :'ver_cs' AND operacao = 'update'));

SELECT pg_temp.confere('D-216 · resultado, premissa e balanço do forrageiro também ficam na auditoria', '5|1|2',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'carga_suporte_resultado') || '|' ||
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'planejamento_alimentar_lote' AND operacao = 'insert') || '|' ||
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'planejamento_alimentar_resultado'));

SELECT pg_temp.confere('D-216 · entrega gravada pela Edge Function fica com autor e via api', :'cons' || '|api|insert',
  (SELECT autor_id || '|' || via || '|' || operacao FROM central.auditoria WHERE tabela = 'entrega' AND registro_id = :'ent_1'));

SELECT pg_temp.confere('D-216 · cadastro do núcleo também fica na auditoria: renomear o pasto pela API', 'ok',
  pg_temp.tenta(format($s$UPDATE central.pasto SET nome = 'Pasto do Ipê Roxo' WHERE id = %L$s$, :'pas_a2')));
SELECT pg_temp.confere('D-216 · a auditoria do cadastro tem antes, depois, autor e via',
  'Pasto do Ipê|Pasto do Ipê Roxo|' || :'cons' || '|api|1',
  (SELECT (antes ->> 'nome') || '|' || (depois ->> 'nome') || '|' || autor_id || '|' || via FROM central.auditoria
   WHERE tabela = 'pasto' AND registro_id = :'pas_a2' AND operacao = 'update') || '|' ||
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'pasto' AND registro_id = :'pas_a2' AND operacao = 'insert'));

SELECT set_config('central.via', 'agente', true);
SELECT pg_temp.confere('D-218 · o agente trava o documento em nome do usuário', 'ok',
  pg_temp.tenta(format($s$UPDATE central.documento SET travado_por = %L, travado_em = now() WHERE id = %L$s$, :'cons', :'doc_cs')));
SELECT pg_temp.confere('D-218 · a auditoria marca a via agente com o usuário como autor', :'cons' || '|agente',
  (SELECT autor_id || '|' || via FROM central.auditoria WHERE tabela = 'documento' AND registro_id = :'doc_cs'
   AND operacao = 'update'));

SELECT pg_temp.confere('D-216 · update que não muda nada não gera linha de auditoria', 'ok|1',
  pg_temp.tenta(format($s$UPDATE central.documento SET ano = ano WHERE id = %L$s$, :'doc_cs')) || '|' ||
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'documento' AND registro_id = :'doc_cs' AND operacao = 'update'));

SELECT set_config('central.autor_id', '', true), set_config('central.via', 'api', true);
SELECT pg_temp.confere('D-216 · escrita pela API sem autor é recusada pela auditoria', '23514',
  pg_temp.tenta(format($s$UPDATE central.documento SET travado_por = NULL, travado_em = NULL WHERE id = %L$s$, :'doc_cs')));
SELECT set_config('central.via', '', true);

SELECT pg_temp.confere('D-826 · a Edge Function não apaga conteúdo dos documentos: ' || t.nome, '42501',
  pg_temp.tenta(format('DELETE FROM central.%I', t.nome)))
FROM (VALUES ('carga_suporte_recomendacao'), ('carga_suporte_resultado'), ('planejamento_alimentar_lote'),
             ('planejamento_alimentar_resultado')) t(nome) ORDER BY t.nome;

RESET ROLE;

SELECT pg_temp.confere('D-826 · nem o dono do banco apaga conteúdo dos documentos nem entrega (trigger)', '23001|23001',
  pg_temp.tenta($s$DELETE FROM central.carga_suporte_recomendacao$s$) || '|' ||
  pg_temp.tenta($s$DELETE FROM central.entrega$s$));

SELECT pg_temp.confere('D-175 · o bucket dos PDFs de entrega é privado e só aceita PDF', 'false|{application/pdf}',
  (SELECT public::text || '|' || allowed_mime_types::text FROM storage.buckets WHERE id = 'entrega'));

INSERT INTO storage.objects (bucket_id, name) VALUES
  ('entrega', :'faz_a' || '/' || :'ent_1' || '.pdf'),
  ('entrega', :'faz_a' || '/' || :'ent_2' || '.pdf'),
  ('entrega', :'faz_a' || '/arquivo-solto.pdf');

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'dono_a');
SELECT pg_temp.confere('ADR 0009 · quem tem vínculo com a fazenda lê os documentos, a entrega e o PDF entregue', '2|3|1|2|2|2',
  (SELECT count(*)::text FROM central.carga_suporte_recomendacao) || '|' ||
  (SELECT count(*)::text FROM central.carga_suporte_resultado) || '|' ||
  (SELECT count(*)::text FROM central.planejamento_alimentar_lote) || '|' ||
  (SELECT count(*)::text FROM central.planejamento_alimentar_resultado) || '|' ||
  (SELECT count(*)::text FROM central.entrega) || '|' ||
  (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'entrega'));

SELECT pg_temp.confere('D-825 · quem tem vínculo não escreve direto nos documentos nem na entrega', '42501|42501|42501',
  pg_temp.tenta(format($s$UPDATE central.carga_suporte_recomendacao SET texto = 'x'$s$)) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.planejamento_alimentar_lote (id, fazenda_id, documento_versao_id, lote_id)
    VALUES ('ec000000-0000-0000-0000-000000000004', %L, %L, %L)$s$, :'faz_a', :'ver_pa', :'lot_a')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.entrega SET arquivo_bytes = 1$s$)));

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('ADR 0009 · usuária de outra fazenda não lê documento, entrega nem PDF da Boa Vista', '0|0|0|0|0|0',
  (SELECT count(*)::text FROM central.carga_suporte_recomendacao) || '|' ||
  (SELECT count(*)::text FROM central.carga_suporte_resultado) || '|' ||
  (SELECT count(*)::text FROM central.planejamento_alimentar_lote) || '|' ||
  (SELECT count(*)::text FROM central.planejamento_alimentar_resultado) || '|' ||
  (SELECT count(*)::text FROM central.entrega) || '|' ||
  (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'entrega'));

SELECT pg_temp.como(:'ex');
SELECT pg_temp.confere('ADR 0009 · sem vínculo não lê entrega nem PDF', '0|0',
  (SELECT count(*)::text FROM central.entrega) || '|' ||
  (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'entrega'));

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('ADR 0009 · anônimo não lê documento, entrega nem PDF', '42501|42501|0',
  pg_temp.tenta('SELECT count(*) FROM central.carga_suporte_resultado') || '|' ||
  pg_temp.tenta('SELECT count(*) FROM central.entrega') || '|' ||
  (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'entrega'));

\ir replica_local/fim.sql
