BEGIN;

\set cons    'f0000000-0000-0000-0000-0000000000c1'
\set outro   'f0000000-0000-0000-0000-0000000000c2'
\set cli_a   'f1000000-0000-0000-0000-0000000000a1'
\set faz_a   'f2000000-0000-0000-0000-0000000000a1'
\set ret_a   'f3000000-0000-0000-0000-0000000000a1'
\set pas_a1  'f4000000-0000-0000-0000-0000000000a1'
\set evt_a   'f5000000-0000-0000-0000-0000000000a1'
\set lot_a   'f6000000-0000-0000-0000-0000000000a1'
\set mineral 'f7000000-0000-0000-0000-0000000000a1'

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

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text) TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons@documentos-do-nucleo.teste', now()), (:'outro', 'outro@documentos-do-nucleo.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora Responsável', 'maxima', true), (:'outro', 'Consultor Secundário', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Sede');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a1', :'faz_a', :'ret_a', 'Pasto da Aroeira', 48.5);
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'evt_a', :'faz_a', 'lote_criado', '2026-11-28', '2026-11-28 10:15:00+00', :'cons', 'central', '{}', 1, 'aceito', '1.0.0');
INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lot_a', :'faz_a', 'L-0001', 'Garrotes da Aroeira', 'pasto', :'pas_a1', :'evt_a');
INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES
  (:'mineral', :'faz_a', 'Mineral M', 'mineral', 100);

\set entrada_cs '{"epoca":"aguas","recomendacao":{"geral":"Segurar compras até a seca.","porPasto":[]}}'
\set padroes '{"forrageiras":1,"parametros_manejo":1,"categorias":1}'

SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('D-825 · usuário logado não grava rascunho nem publica direto pela função', '42501|42501',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'carga_suporte', %L, %L, NULL)$s$,
    :'faz_a', :'entrada_cs', :'cons')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'carga_suporte', 1, '2027-01-10', %L, '1', %L,
    '{}', %L, NULL)$s$, :'faz_a', :'padroes', :'entrada_cs', :'cons')));
RESET ROLE;

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-216 · rascunho sem autor é recusado', '23514',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'carga_suporte', %L, NULL, NULL)$s$,
    :'faz_a', :'entrada_cs')));

SELECT pg_temp.confere('D-724 · o primeiro rascunho da lotação deixa o documento na revisão 1', '1',
  central.salvar_rascunho_de_documento(:'faz_a', 'carga_suporte', :'entrada_cs', :'cons', NULL)::text);
SELECT pg_temp.confere('D-724 · o primeiro rascunho da lotação cria o documento e guarda a entrada', 'rascunho|aguas',
  (SELECT v.estado || '|' || (v.entrada ->> 'epoca') FROM central.documento_versao v
   JOIN central.documento d ON d.id = v.documento_id WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'carga_suporte'));

SELECT pg_temp.confere('D-216 · o rascunho entra na auditoria com a autora e a via api', :'cons' || '|api',
  (SELECT a.autor_id || '|' || a.via FROM central.auditoria a
   JOIN central.documento_versao v ON v.id = a.registro_id
   JOIN central.documento d ON d.id = v.documento_id
   WHERE a.tabela = 'documento_versao' AND d.fazenda_id = :'faz_a' AND a.operacao = 'insert'));

SELECT pg_temp.confere('ENG-090 · salvar a mesma entrada de novo não cria versão nem auditoria', '1|1|0',
  central.salvar_rascunho_de_documento(:'faz_a', 'carga_suporte', :'entrada_cs', :'cons', NULL)::text || '|' ||
  (SELECT count(*)::text FROM central.documento_versao v JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'carga_suporte') || '|' ||
  (SELECT count(*)::text FROM central.auditoria a WHERE a.tabela = 'documento_versao' AND a.operacao = 'update'
   AND a.registro_id IN (SELECT v.id FROM central.documento_versao v WHERE v.fazenda_id = :'faz_a')));

SELECT pg_temp.confere('D-724 · publicar a versão que não é a próxima é conflito', '40001',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'carga_suporte', 2, '2027-01-10', %L, '1', %L,
    '{"recomendacoes":[],"resultados":[]}', %L, NULL)$s$, :'faz_a', :'padroes', :'entrada_cs', :'cons')));

SELECT pg_temp.confere('D-722 · publicar a versão 1 da lotação', 'ok',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'carga_suporte', 1, '2027-01-10', %L, '1', %L,
    jsonb_build_object(
      'recomendacoes', jsonb_build_array(jsonb_build_object('pastoId', NULL, 'texto', 'Segurar compras até a seca.')),
      'resultados', jsonb_build_array(
        jsonb_build_object('pastoId', NULL, 'epoca', 'aguas', 'diaReferencia', '2027-01-10', 'situacao', 'fazenda',
          'areaEfetivaHa', 41.2, 'cabecas', 120, 'pesoMedioKg', NULL, 'origemPeso', 'pesagem', 'cargaKgPvHa', 932.039,
          'suporteKgPvHa', 700, 'relacaoCargaSuporte', 1.3315, 'classificacao', 'acima_do_suporte'),
        jsonb_build_object('pastoId', %L, 'epoca', 'aguas', 'diaReferencia', '2027-01-10', 'situacao', 'ocupado',
          'areaEfetivaHa', 41.2, 'cabecas', 120, 'pesoMedioKg', 320, 'origemPeso', 'pesagem', 'cargaKgPvHa', 932.039,
          'suporteKgPvHa', 700, 'relacaoCargaSuporte', 1.3315, 'classificacao', 'acima_do_suporte'))),
    %L, NULL)$s$, :'faz_a', :'padroes', :'entrada_cs', :'pas_a1', :'cons')));
SELECT pg_temp.confere('D-722 · a versão publicada tem a vigência, as versões de padrão, a recomendação e o resultado',
  'publicada|2027-01-10|1|1|1|' || :'cons' || '|publicado',
  (SELECT v.estado || '|' || v.vigente_desde || '|' || (v.padrao_versoes ->> 'categorias') || '|' ||
       (SELECT count(*) FROM central.carga_suporte_recomendacao r WHERE r.documento_versao_id = v.id) || '|' ||
       (SELECT count(*) FILTER (WHERE r.situacao = 'ocupado') FROM central.carga_suporte_resultado r
        WHERE r.documento_versao_id = v.id) || '|' || v.publicado_por || '|' || d.estado
     FROM central.documento_versao v JOIN central.documento d ON d.id = v.documento_id
     WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'carga_suporte' AND v.numero = 1));

SELECT pg_temp.confere('D-216 · a publicação entra na auditoria com a autora e a via api', :'cons' || '|api',
  (SELECT string_agg(DISTINCT a.autor_id || '|' || a.via, ',') FROM central.auditoria a
   WHERE a.tabela IN ('documento_versao', 'documento', 'carga_suporte_resultado', 'carga_suporte_recomendacao')
     AND a.depois ->> 'fazenda_id' = :'faz_a'));

SELECT pg_temp.confere('ENG-090 · publicar de novo a mesma versão devolve a versão já publicada', 'ok|1',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'carga_suporte', 1, '2027-01-10', %L, '1', %L,
    '{"recomendacoes":[],"resultados":[]}', %L, NULL)$s$, :'faz_a', :'padroes', :'entrada_cs', :'cons')) || '|' ||
  (SELECT count(*)::text FROM central.carga_suporte_resultado r WHERE r.fazenda_id = :'faz_a' AND r.situacao = 'ocupado'));

SELECT pg_temp.confere('D-724 · editar depois de publicar abre um rascunho e o documento vai à revisão 3', '3',
  central.salvar_rascunho_de_documento(:'faz_a', 'carga_suporte',
    '{"epoca":"seca","recomendacao":{"geral":"Vender 30 bois.","porPasto":[]}}', :'cons')::text);
SELECT pg_temp.confere('D-724 · a versão 2 fica em rascunho', 'rascunho',
  (SELECT v.estado FROM central.documento_versao v JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'carga_suporte' AND v.numero = 2));

SELECT pg_temp.confere('D-724 · salvar sobre revisão desatualizada é conflito e a entrada não muda', '40001|seca',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'carga_suporte',
    '{"epoca":"aguas","recomendacao":{"geral":"Outra.","porPasto":[]}}', %L, NULL, 2)$s$, :'faz_a', :'cons')) || '|' ||
  (SELECT v.entrada ->> 'epoca' FROM central.documento_versao v JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'carga_suporte' AND v.numero = 2));

SELECT pg_temp.confere('D-724 · salvar sobre a revisão lida grava e sobe a revisão', '4',
  central.salvar_rascunho_de_documento(:'faz_a', 'carga_suporte',
    '{"epoca":"seca","recomendacao":{"geral":"Vender 40 bois.","porPasto":[]}}', :'cons', NULL, 3)::text);

SELECT pg_temp.confere('D-724 · publicar sobre revisão desatualizada é conflito', '40001',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'carga_suporte', 2, '2027-01-11', %L, '1', '{}',
    '{"recomendacoes":[],"resultados":[]}', %L, NULL, 3)$s$, :'faz_a', :'padroes', :'cons')));

SELECT pg_temp.confere('D-724 · publicar documento que não existe é recusado como não encontrado', 'P0002',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'pan', 1, '2027-01-10', '{"categorias":1}', '1', '{}',
    '{"celulas":[],"suplementos":[]}', %L, 2099)$s$, :'faz_a', :'cons')));

UPDATE central.documento SET requer_aprovacao = true WHERE fazenda_id = :'faz_a' AND tipo = 'carga_suporte';
SELECT pg_temp.confere('D-171 · documento que requer aprovação não é publicado direto', 'P0001',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'carga_suporte', 2, '2027-01-11', %L, '1', '{}',
    '{"recomendacoes":[],"resultados":[]}', %L)$s$, :'faz_a', :'padroes', :'cons')));
UPDATE central.documento SET requer_aprovacao = false WHERE fazenda_id = :'faz_a' AND tipo = 'carga_suporte';

UPDATE central.documento SET travado_por = :'outro', travado_em = now() WHERE fazenda_id = :'faz_a' AND tipo = 'carga_suporte';
SELECT pg_temp.confere('D-208 · documento travado por outra pessoa não é publicado', '55P03|rascunho',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'carga_suporte', 2, '2027-01-11', %L, '1', '{}',
    '{"recomendacoes":[],"resultados":[]}', %L)$s$, :'faz_a', :'padroes', :'cons')) || '|' ||
  (SELECT v.estado FROM central.documento_versao v JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'carga_suporte' AND v.numero = 2));
UPDATE central.documento SET travado_por = :'cons', travado_em = now() WHERE fazenda_id = :'faz_a' AND tipo = 'carga_suporte';
SELECT pg_temp.confere('D-208 · quem travou o documento publica', 'ok',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'carga_suporte', 2, '2027-01-11', %L, '1', '{}',
    '{"recomendacoes":[{"pastoId":null,"texto":"Vender 40 bois."}],"resultados":[]}', %L, NULL, 4)$s$,
    :'faz_a', :'padroes', :'cons')));

SELECT pg_temp.confere('D-722 · grupo da premissa sem curva no padrão usado é recusado', 'ok|23503',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'planejamento_alimentar',
    '{"premissas":[],"recomendacao":"Silagem para a seca."}', %L, 2027)$s$, :'faz_a', :'cons')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'planejamento_alimentar', 1, '2027-01-10', %L, '1',
    '{"premissas":[],"recomendacao":"Silagem para a seca."}',
    jsonb_build_object('lotes', jsonb_build_array(jsonb_build_object('loteId', %L, 'grupo', 'ZZ', 'pesoSaidaKg', 500)),
      'resultados', '[]'::jsonb), %L, 2027)$s$, :'faz_a', :'padroes', :'lot_a', :'cons')));

SELECT pg_temp.confere('D-349 · publicar o planejamento forrageiro', 'ok',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'planejamento_alimentar', 1, '2027-01-10', %L, '1',
    '{"premissas":[],"recomendacao":"Silagem para a seca."}',
    jsonb_build_object(
      'lotes', jsonb_build_array(jsonb_build_object('loteId', %L, 'grupo', %L, 'pesoSaidaKg', 500)),
      'resultados', jsonb_build_array(
        jsonb_build_object('epoca', 'aguas', 'ofertaKgMs', 900000, 'demandaKgMs', 600000, 'saldoKgMs', 300000,
          'origemPeso', 'pesagem', 'silagem', NULL),
        jsonb_build_object('epoca', 'seca', 'ofertaKgMs', 300000, 'demandaKgMs', 500000, 'saldoKgMs', -200000,
          'origemPeso', 'pesagem', 'silagem', jsonb_build_object('deficitKgMs', 200000, 'toneladas', 1515.152,
          'hectares', 37.8788)))), %L, 2027)$s$,
    :'faz_a', :'padroes', :'lot_a',
    (SELECT grupo FROM central.curva_ganho WHERE padrao_versao_id = '5a000001-0000-4000-8000-000000000003'
     ORDER BY ordem LIMIT 1), :'cons')));
SELECT pg_temp.confere('D-349 · a premissa publicada aponta para a curva do padrão e o balanço tem as duas épocas',
  (SELECT grupo FROM central.curva_ganho WHERE padrao_versao_id = '5a000001-0000-4000-8000-000000000003'
   ORDER BY ordem LIMIT 1) || '|2',
  (SELECT c.grupo FROM central.planejamento_alimentar_lote l JOIN central.curva_ganho c ON c.id = l.curva_ganho_id
   WHERE l.fazenda_id = :'faz_a') || '|' ||
  (SELECT count(*)::text FROM central.planejamento_alimentar_resultado r WHERE r.fazenda_id = :'faz_a'));

SELECT pg_temp.confere('R-08 · salvar e publicar o PAN', 'ok|ok',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'pan',
    '{"ano":2027,"celulas":[],"suplementos":[]}', %L, 2027)$s$, :'faz_a', :'cons')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'pan', 1, '2027-01-10', '{"categorias":1}', '1',
    '{"ano":2027,"celulas":[],"suplementos":[]}',
    jsonb_build_object(
      'celulas', jsonb_build_array(
        jsonb_build_object('categoria', 'garrote', 'mes', 1, 'cabecas', 120, 'suplementoId', %L,
          'semSuplementacao', false, 'gramas', 100),
        jsonb_build_object('categoria', 'garrote', 'mes', 2, 'cabecas', 118, 'suplementoId', NULL,
          'semSuplementacao', false, 'gramas', NULL)),
      'suplementos', jsonb_build_array(jsonb_build_object('suplementoId', %L, 'custoKg', 2.8, 'pesoSacoKg', 25))),
    %L, 2027)$s$, :'faz_a', :'mineral', :'mineral', :'cons')));
SELECT pg_temp.confere('R-08 · o PAN publicado tem as cabeças, só a célula preenchida e o suplemento congelado',
  '2|1|1|2.8000',
  (SELECT count(*)::text FROM central.pan_rebanho_planejado r WHERE r.fazenda_id = :'faz_a') || '|' ||
  (SELECT count(*)::text FROM central.pan_item i WHERE i.fazenda_id = :'faz_a') || '|' ||
  (SELECT count(*)::text FROM central.pan_suplemento s WHERE s.fazenda_id = :'faz_a') || '|' ||
  (SELECT custo_kg::text FROM central.pan_suplemento s WHERE s.fazenda_id = :'faz_a'));
SELECT pg_temp.confere('D-960 · E5.1 · o PAN publica sem projeção de rebanho publicada', '0|1',
  (SELECT count(*)::text FROM central.documento d
    WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'projecao_rebanho' AND d.versao_publicada_id IS NOT NULL) || '|' ||
  (SELECT count(*)::text FROM central.documento d
    WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'pan' AND d.ano = 2027 AND d.versao_publicada_id IS NOT NULL));

SELECT pg_temp.confere('D-722 · categoria fora do padrão de categorias usado é recusada no PAN', 'ok|23503',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'pan',
    '{"ano":2028,"celulas":[],"suplementos":[]}', %L, 2028)$s$, :'faz_a', :'cons')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'pan', 1, '2028-01-10', '{"categorias":1}', '1',
    '{"ano":2028,"celulas":[],"suplementos":[]}',
    '{"celulas":[{"categoria":"unicornio","mes":1,"cabecas":1,"suplementoId":null,"semSuplementacao":true,"gramas":null}],
      "suplementos":[]}', %L, 2028)$s$, :'faz_a', :'cons')));

SELECT pg_temp.confere('D-724 · tipo de documento sem rascunho pela API é recusado', '23514',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'metas', '{}', %L, 2027)$s$,
    :'faz_a', :'cons')));

RESET ROLE;

SELECT pg_temp.confere('D-724 · a entrada da versão publicada não muda', '23001',
  pg_temp.tenta(format($s$UPDATE central.documento_versao v SET entrada = '{"epoca":"seca"}'
    FROM central.documento d WHERE d.id = v.documento_id AND d.fazenda_id = %L AND d.tipo = 'carga_suporte'
    AND v.numero = 1$s$, :'faz_a')));

SELECT pg_temp.confere('D-724 · um só rascunho por documento', '23505',
  pg_temp.tenta(format($s$INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero)
    SELECT 'f9000000-0000-0000-0000-000000000001', d.fazenda_id, d.id, 9 FROM central.documento d
    WHERE d.fazenda_id = %L AND d.tipo = 'pan' AND d.ano = 2028$s$, :'faz_a')));

\ir replica_local/fim.sql
