BEGIN;

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.cnpj_valido(p text) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  v_pesos1 int[] := ARRAY[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  v_pesos2 int[] := ARRAY[6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  v_soma int := 0;
  v_d1 int;
  v_d2 int;
BEGIN
  FOR i IN 1..12 LOOP v_soma := v_soma + substr(p, i, 1)::int * v_pesos1[i]; END LOOP;
  v_d1 := CASE WHEN v_soma % 11 < 2 THEN 0 ELSE 11 - v_soma % 11 END;
  v_soma := 0;
  FOR i IN 1..13 LOOP v_soma := v_soma + substr(substr(p, 1, 12) || v_d1, i, 1)::int * v_pesos2[i]; END LOOP;
  v_d2 := CASE WHEN v_soma % 11 < 2 THEN 0 ELSE 11 - v_soma % 11 END;
  RETURN substr(p, 13, 2) = v_d1::text || v_d2::text;
END $$;

CREATE TEMP TABLE faixa_de_peso (codigo text PRIMARY KEY, id uuid, minimo numeric, maximo numeric) ON COMMIT DROP;
INSERT INTO faixa_de_peso VALUES
  ('bezerro_mamando', '5a000002-0000-4000-8000-000000000001', 90, 220),
  ('bezerra_mamando', '5a000002-0000-4000-8000-000000000002', 85, 200),
  ('bezerro_desmamado', '5a000002-0000-4000-8000-000000000003', 180, 250),
  ('bezerra_desmamada', '5a000002-0000-4000-8000-000000000004', 170, 230),
  ('garrote', '5a000002-0000-4000-8000-000000000005', 250, 380),
  ('tourinho', '5a000002-0000-4000-8000-000000000006', 280, 420),
  ('novilha', '5a000002-0000-4000-8000-000000000007', 230, 330),
  ('boi_magro', '5a000002-0000-4000-8000-000000000008', 380, 480),
  ('novilha_erada', '5a000002-0000-4000-8000-000000000009', 320, 400),
  ('boi_terminacao', '5a000002-0000-4000-8000-000000000010', 450, 600),
  ('vaca_solteira', '5a000002-0000-4000-8000-000000000011', 400, 520),
  ('vaca_prenhe', '5a000002-0000-4000-8000-000000000012', 420, 560),
  ('vaca_com_cria', '5a000002-0000-4000-8000-000000000013', 400, 520),
  ('primipara', '5a000002-0000-4000-8000-000000000014', 380, 460),
  ('vaca_descarte', '5a000002-0000-4000-8000-000000000015', 400, 550),
  ('touro', '5a000002-0000-4000-8000-000000000016', 700, 1000);

\set serra '5eed0003-0000-4000-8000-000000000001'
\set luzia '5eed0003-0000-4000-8000-000000000002'

\ir ../seed/fazenda_tipica.sql

CREATE TEMP TABLE foto_1 ON COMMIT DROP AS
SELECT 'retiro' AS tabela, id FROM central.retiro
UNION ALL SELECT 'pasto', id FROM central.pasto
UNION ALL SELECT 'cocho', id FROM central.cocho
UNION ALL SELECT 'lote', id FROM central.lote
UNION ALL SELECT 'lote_composicao', id FROM central.lote_composicao
UNION ALL SELECT 'lote_cocho', id FROM central.lote_cocho
UNION ALL SELECT 'pan_item', id FROM central.pan_item
UNION ALL SELECT 'pasto_parametro', id FROM central.pasto_parametro
UNION ALL SELECT 'periodo_vedacao', id FROM central.periodo_vedacao
UNION ALL SELECT 'suplemento', id FROM central.suplemento
UNION ALL SELECT 'embalagem', id FROM central.embalagem
UNION ALL SELECT 'insumo_fazenda', id FROM central.insumo_fazenda
UNION ALL SELECT 'formula', id FROM central.formula
UNION ALL SELECT 'formula_versao', id FROM central.formula_versao
UNION ALL SELECT 'formula_ingrediente', id FROM central.formula_ingrediente
UNION ALL SELECT 'pan_rebanho_planejado', id FROM central.pan_rebanho_planejado
UNION ALL SELECT 'pan_suplemento', id FROM central.pan_suplemento
UNION ALL SELECT 'usuario', id FROM central.usuario
UNION ALL SELECT 'regiao', id FROM central.regiao
UNION ALL SELECT 'equipe_maxima', id FROM central.equipe_maxima
UNION ALL SELECT 'atribuicao_cliente', id FROM central.atribuicao_cliente
UNION ALL SELECT 'estoque_saldo', id FROM central.estoque_saldo
UNION ALL SELECT 'estoque_camada', id FROM central.estoque_camada
UNION ALL SELECT 'insumo_embalagem', id FROM central.insumo_embalagem;

INSERT INTO central.retiro (id, fazenda_id, nome)
SELECT '5eed00ff-0000-4000-8000-000000000001', id, 'Retiro sobrando de um teste manual' FROM central.fazenda WHERE id = :'serra';

\ir ../seed/fazenda_tipica.sql

SELECT pg_temp.confere('ENG-081 · semear de novo apaga o que sobrou e recria os mesmos ids', '0|0',
  (SELECT count(*) FROM ((SELECT tabela, id FROM foto_1) EXCEPT (
     SELECT 'retiro', id FROM central.retiro
     UNION ALL SELECT 'pasto', id FROM central.pasto
     UNION ALL SELECT 'cocho', id FROM central.cocho
     UNION ALL SELECT 'lote', id FROM central.lote
     UNION ALL SELECT 'lote_composicao', id FROM central.lote_composicao
     UNION ALL SELECT 'lote_cocho', id FROM central.lote_cocho
     UNION ALL SELECT 'pan_item', id FROM central.pan_item
     UNION ALL SELECT 'pasto_parametro', id FROM central.pasto_parametro
     UNION ALL SELECT 'periodo_vedacao', id FROM central.periodo_vedacao
     UNION ALL SELECT 'suplemento', id FROM central.suplemento
     UNION ALL SELECT 'embalagem', id FROM central.embalagem
     UNION ALL SELECT 'insumo_fazenda', id FROM central.insumo_fazenda
     UNION ALL SELECT 'formula', id FROM central.formula
     UNION ALL SELECT 'formula_versao', id FROM central.formula_versao
     UNION ALL SELECT 'formula_ingrediente', id FROM central.formula_ingrediente
     UNION ALL SELECT 'pan_rebanho_planejado', id FROM central.pan_rebanho_planejado
     UNION ALL SELECT 'pan_suplemento', id FROM central.pan_suplemento
     UNION ALL SELECT 'usuario', id FROM central.usuario
     UNION ALL SELECT 'regiao', id FROM central.regiao
     UNION ALL SELECT 'equipe_maxima', id FROM central.equipe_maxima
     UNION ALL SELECT 'atribuicao_cliente', id FROM central.atribuicao_cliente
     UNION ALL SELECT 'estoque_saldo', id FROM central.estoque_saldo
     UNION ALL SELECT 'estoque_camada', id FROM central.estoque_camada
     UNION ALL SELECT 'insumo_embalagem', id FROM central.insumo_embalagem)) d)::text || '|' ||
  (SELECT count(*) FROM central.retiro WHERE id = '5eed00ff-0000-4000-8000-000000000001')::text);

SELECT pg_temp.confere('D-047 · semear duas vezes não apaga a carga v1 dos padrões Máxima (5 de manejo, 9 documentais, 1 de insumos, a saúde v2 e os alertas v2 e v3) e usa as categorias dela', '18|19|14|1|5|5|true',
  (SELECT count(*) FROM central.padrao_versao WHERE estado = 'publicada')::text || '|' ||
  (SELECT count(*) FROM central.categoria_animal)::text || '|' ||
  (SELECT count(*) FROM central.forrageira)::text || '|' ||
  (SELECT count(*) FROM central.parametro_manejo)::text || '|' ||
  (SELECT count(*) FROM central.tamanho_maximo_lote)::text || '|' ||
  (SELECT count(*) FROM central.curva_ganho)::text || '|' ||
  (SELECT bool_and(c.padrao_versao_id = '5a000001-0000-4000-8000-000000000001' AND NOT c.tecnica)::text
   FROM central.lote_composicao lc JOIN central.categoria_animal c ON c.id = lc.categoria_id));

SELECT pg_temp.confere('D-707 · o livro de eventos sustenta a foto: composição de cada lote_criado e um cocho_configurado por cocho do lote',
  '4800|0|true',
  (SELECT sum((x ->> 'cabecas')::int)::text FROM central.evento e CROSS JOIN jsonb_array_elements(e.payload -> 'composicao') x
   WHERE e.tipo = 'lote_criado') || '|' ||
  (SELECT count(*)::text FROM central.lote_composicao c JOIN central.lote l ON l.id = c.lote_id
   WHERE NOT EXISTS (SELECT 1 FROM central.evento e CROSS JOIN jsonb_array_elements(e.payload -> 'composicao') x
                     WHERE e.id = l.criado_por_evento_id AND (x ->> 'categoria_id')::uuid = c.categoria_id
                       AND (x ->> 'cabecas')::int = c.cabecas AND (x ->> 'era')::date = c.era
                       AND (x ->> 'peso_medio_kg')::numeric IS NOT DISTINCT FROM c.peso_medio_kg)) || '|' ||
  ((SELECT count(*) FROM central.lote_cocho lc JOIN central.evento e ON e.tipo = 'cocho_configurado'
      AND (e.payload ->> 'lote_id')::uuid = lc.lote_id AND (e.payload ->> 'cocho_id')::uuid = lc.cocho_id
      AND (e.payload ->> 'suplemento_id')::uuid = lc.suplemento_id)
   = (SELECT count(*) FROM central.lote_cocho)
   AND (SELECT count(*) FROM central.evento WHERE tipo = 'cocho_configurado') = (SELECT count(*) FROM central.lote_cocho))::text);

SELECT pg_temp.confere('ENG-081 · duas fazendas fictícias, cada uma de um cliente', '2|2|Fazenda Santa Luzia,Fazenda Serra Dourada',
  (SELECT count(*) FROM central.cliente)::text || '|' || (SELECT count(DISTINCT cliente_id) FROM central.fazenda)::text || '|' ||
  (SELECT string_agg(nome, ',' ORDER BY nome) FROM central.fazenda));

SELECT pg_temp.confere('ENG-081 · Serra Dourada: 3 retiros, 24 pastos, 18 lotes e 30 cochos', '3|24|18|30',
  (SELECT count(*) FROM central.retiro WHERE fazenda_id = :'serra')::text || '|' ||
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'serra')::text || '|' ||
  (SELECT count(*) FROM central.lote WHERE fazenda_id = :'serra')::text || '|' ||
  (SELECT count(*) FROM central.cocho WHERE fazenda_id = :'serra')::text);

SELECT pg_temp.confere('D-820 · Santa Luzia, a fazenda do consultor B: retiro Único, 4 pastos com cocho e ainda sem lote', 'Único|4|4|0',
  (SELECT string_agg(nome, ',') FROM central.retiro WHERE fazenda_id = :'luzia') || '|' ||
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'luzia')::text || '|' ||
  (SELECT count(*) FROM central.cocho WHERE fazenda_id = :'luzia')::text || '|' ||
  (SELECT count(*) FROM central.lote WHERE fazenda_id = :'luzia')::text);

SELECT pg_temp.confere('D-018 · cerca de 4.800 cabeças (cliente típico de 2 a 10 mil)', '4800',
  (SELECT sum(cabecas)::text FROM central.lote_composicao));

SELECT pg_temp.confere('ENG-081 · cada retiro tem 8 pastos', '8,8,8',
  (SELECT string_agg(n::text, ',') FROM (SELECT count(*) AS n FROM central.pasto WHERE fazenda_id = :'serra' GROUP BY retiro_id) r));

SELECT pg_temp.confere('ENG-081 · todo pasto tem ao menos um cocho', '0',
  (SELECT count(*)::text FROM central.pasto p WHERE NOT EXISTS (SELECT 1 FROM central.cocho c WHERE c.pasto_id = p.id)));

SELECT pg_temp.confere('ENG-081 · cada lote ativo fica num pasto próprio e tem composição', '18|18|18',
  (SELECT count(*) FROM central.lote l JOIN central.pasto p ON p.id = l.local_id AND p.fazenda_id = l.fazenda_id
   WHERE l.local_tipo = 'pasto' AND l.situacao = 'ativo')::text || '|' ||
  (SELECT count(DISTINCT local_id) FROM central.lote)::text || '|' ||
  (SELECT count(DISTINCT lote_id) FROM central.lote_composicao)::text);

SELECT pg_temp.confere('D-821 · todo lote usa ao menos um cocho, sempre do pasto onde está', '18|0',
  (SELECT count(DISTINCT lote_id) FROM central.lote_cocho)::text || '|' ||
  (SELECT count(*) FROM central.lote_cocho lc JOIN central.lote l ON l.id = lc.lote_id JOIN central.cocho c ON c.id = lc.cocho_id
   WHERE c.pasto_id <> l.local_id)::text);

SELECT pg_temp.confere('D-065 · cocho atende só categorias do próprio lote', '0',
  (SELECT count(*)::text FROM central.lote_cocho lc CROSS JOIN unnest(lc.categorias_atendidas) AS a(categoria_id)
   WHERE NOT EXISTS (SELECT 1 FROM central.lote_composicao c WHERE c.lote_id = lc.lote_id AND c.categoria_id = a.categoria_id)));

SELECT pg_temp.confere('D-913 · todo pasto das duas fazendas tem um parâmetro ativo com forrageira da versão publicada e AEE entre 0,75 e 1', '28|28|0',
  (SELECT count(DISTINCT pp.pasto_id) FROM central.pasto_parametro pp WHERE pp.ativo)::text || '|' ||
  (SELECT count(*) FROM central.pasto_parametro pp JOIN central.forrageira f ON f.id = pp.forrageira_id
   JOIN central.padrao_versao v ON v.id = f.padrao_versao_id
   WHERE v.estado = 'publicada' AND pp.aee_fracao BETWEEN 0.75 AND 1)::text || '|' ||
  (SELECT count(*) FROM central.pasto p WHERE NOT EXISTS (SELECT 1 FROM central.pasto_parametro pp WHERE pp.pasto_id = p.id))::text);

SELECT pg_temp.confere('D-913 · só três pastos fogem do padrão, cada um com justificativa, e o autor é o consultor responsável da fazenda',
  'Pasto da Lagoa:-:5200:-:-|Pasto do Angico:-:-:0.0600:-|Pasto do Chapadão:8500:4800:-:-|true',
  (SELECT string_agg(p.nome || ':' || coalesce(pp.producao_potencial_kg_ms_ha::int::text, '-') || ':'
          || coalesce(pp.diferimento_kg_ms_ha::int::text, '-') || ':' || coalesce(pp.oferta_forragem_aguas::text, '-') || ':'
          || coalesce(pp.oferta_forragem_seca::text, '-'), '|' ORDER BY p.nome)
   FROM central.pasto_parametro pp JOIN central.pasto p ON p.id = pp.pasto_id WHERE pp.justificativa IS NOT NULL) || '|' ||
  (SELECT bool_and(EXISTS (SELECT 1 FROM central.vinculo_fazenda v WHERE v.usuario_id = pp.autor_id
                              AND v.fazenda_id = pp.fazenda_id AND v.papel_vinculo = 'consultor_responsavel'))
   FROM central.pasto_parametro pp)::text);

SELECT pg_temp.confere('D-331 · dois pastos vazios fora das contas hoje: um vedado e um em reforma, cada um com seu evento',
  'Pasto da Serra:reforma|Pasto do Buritizal:vedacao|0|2',
  (SELECT string_agg(p.nome || ':' || pv.motivo, '|' ORDER BY p.nome) FROM central.periodo_vedacao pv
   JOIN central.pasto p ON p.id = pv.pasto_id JOIN central.fazenda f ON f.id = pv.fazenda_id
   WHERE pv.ativo AND (now() AT TIME ZONE f.fuso)::date BETWEEN pv.inicio AND pv.fim) || '|' ||
  (SELECT count(*) FROM central.periodo_vedacao pv JOIN central.lote l ON l.local_id = pv.pasto_id AND l.situacao = 'ativo')::text || '|' ||
  (SELECT count(*) FROM central.periodo_vedacao pv JOIN central.evento e ON e.id = pv.evento_id
   WHERE e.tipo = 'vedacao' AND e.situacao = 'aceito' AND (e.payload ->> 'pasto_id')::uuid = pv.pasto_id
     AND (e.payload ->> 'inicio')::date = pv.inicio AND (e.payload ->> 'fim')::date = pv.fim
     AND e.payload ->> 'motivo' = pv.motivo AND e.dia_fato = pv.inicio)::text);

SELECT pg_temp.confere('ENG-081 · cada lote tem evento lote_criado aceito no livro', '18',
  (SELECT count(*)::text FROM central.lote l JOIN central.evento e ON e.id = l.criado_por_evento_id
   WHERE e.tipo = 'lote_criado' AND e.situacao = 'aceito' AND e.payload ->> 'codigo' = l.codigo));

SELECT pg_temp.confere('D-724 · PAN publicado para o ano corrente da fazenda, versão 1 vigente desde 1º de janeiro', 'publicado|1|publicada|true',
  (SELECT d.estado || '|' || v.numero || '|' || v.estado || '|' ||
          (v.vigente_desde = make_date(d.ano, 1, 1) AND v.publicado_em < make_date(d.ano, 1, 1))::text
   FROM central.documento d JOIN central.documento_versao v ON v.id = d.versao_publicada_id
   JOIN central.fazenda f ON f.id = d.fazenda_id
   WHERE d.tipo = 'pan' AND d.ano = extract(year FROM now() AT TIME ZONE f.fuso)::int));

SELECT pg_temp.confere('D-080 · o PAN cobre as 12 linhas de mês de toda categoria que existe no rebanho', '0|0',
  (SELECT count(*) FROM (SELECT DISTINCT categoria_id FROM central.lote_composicao) c CROSS JOIN generate_series(1, 12) m(mes)
   WHERE NOT EXISTS (SELECT 1 FROM central.pan_item i WHERE i.categoria_id = c.categoria_id AND i.mes = m.mes))::text || '|' ||
  (SELECT count(*) FROM central.pan_item i
   WHERE NOT EXISTS (SELECT 1 FROM central.lote_composicao c WHERE c.categoria_id = i.categoria_id))::text);

SELECT pg_temp.confere('D-080 · o cocho usa o suplemento que o PAN vigente manda para o mês', '0',
  (SELECT count(*)::text FROM central.lote_cocho lc
   JOIN central.fazenda f ON f.id = lc.fazenda_id
   CROSS JOIN unnest(lc.categorias_atendidas) AS a(categoria_id)
   JOIN central.pan_item i ON i.categoria_id = a.categoria_id
     AND i.mes = extract(month FROM now() AT TIME ZONE f.fuso)::int
   WHERE i.suplemento_id <> lc.suplemento_id));

SELECT pg_temp.confere('ENG-108 · todo item do PAN tem suplemento e g/cab/dia plausível (50 a 2.000)', '0',
  (SELECT count(*)::text FROM central.pan_item WHERE sem_suplementacao OR g_cab_dia < 50 OR g_cab_dia > 2000));

SELECT pg_temp.confere('D-304 · 4 suplementos com tipo e consumo de referência', 'Sal mineral 80:mineral:80,Proteinado da seca 40:proteinado:400,'
  'Ração de creep-feeding 20:racao:300,Proteico-energético de terminação:energetico:1200',
  (SELECT string_agg(nome || ':' || tipo || ':' || consumo_referencia_g, ',' ORDER BY id) FROM central.suplemento WHERE ativo));

SELECT pg_temp.confere('D-905 · cada suplemento tem um saco ativo com o peso (25, 30, 40 e 40 kg)', '25.000,30.000,40.000,40.000',
  (SELECT string_agg(e.peso_kg::text, ',' ORDER BY s.id) FROM central.suplemento s
   JOIN central.embalagem e ON e.suplemento_id = s.id AND e.ativo));

SELECT pg_temp.confere('D-084 · cada suplemento tem fórmula v1 com inclusões que somam 1 e insumos com custo em R$/kg', '4|4|0|0',
  (SELECT count(*) FROM central.formula)::text || '|' ||
  (SELECT count(*) FROM central.formula_versao WHERE numero = 1)::text || '|' ||
  (SELECT count(*) FROM (SELECT formula_versao_id FROM central.formula_ingrediente GROUP BY 1 HAVING sum(inclusao) <> 1) x)::text || '|' ||
  (SELECT count(*) FROM central.insumo_fazenda WHERE custo_kg IS NULL OR unidade_uso <> 'kg')::text);

SELECT pg_temp.confere('D-111 · D-309 · D-870 · seed do estoque: 6 insumos com saldo, 2 suplementos com camadas, proteinado na v3 e 1 preço pendente',
  '6|2|3|1|46,60|3',
  (SELECT count(*) FROM central.estoque_saldo WHERE insumo_fazenda_id IS NOT NULL)::text || '|' ||
  (SELECT count(DISTINCT suplemento_id) FROM central.estoque_camada)::text || '|' ||
  (SELECT max(fv.numero) FROM central.formula_versao fv JOIN central.formula f ON f.id = fv.formula_id
   JOIN central.suplemento s ON s.id = f.suplemento_id WHERE s.nome = 'Proteinado da seca 40')::text || '|' ||
  (SELECT count(*) FROM central.estoque_entrada_preco WHERE preco_kg IS NULL)::text || '|' ||
  (SELECT string_agg(sacos::text, ',' ORDER BY sacos) FROM central.estoque_saldo WHERE suplemento_id IS NOT NULL) || '|' ||
  (SELECT count(*) FROM central.insumo_catalogo)::text);

SELECT pg_temp.confere('D-309 · o saldo de sacos de cada suplemento é a soma das camadas FIFO', '0',
  (SELECT count(*) FROM central.estoque_saldo s
   WHERE s.suplemento_id IS NOT NULL
     AND s.sacos <> (SELECT sum(c.sacos_restantes) FROM central.estoque_camada c WHERE c.suplemento_id = s.suplemento_id))::text);

SELECT pg_temp.confere('P-01 · cabeças planejadas do PAN = rebanho atual de cada categoria nos 12 meses', '192|0',
  (SELECT count(*) FROM central.pan_rebanho_planejado)::text || '|' ||
  (SELECT count(*) FROM central.pan_rebanho_planejado r
   WHERE r.cabecas <> (SELECT sum(c.cabecas) FROM central.lote_composicao c
                       WHERE c.fazenda_id = r.fazenda_id AND c.categoria_id = r.categoria_id)
      OR NOT EXISTS (SELECT 1 FROM central.pan_item i WHERE i.documento_versao_id = r.documento_versao_id
                       AND i.categoria_id = r.categoria_id AND i.mes = r.mes))::text);

SELECT pg_temp.confere('R-08 · a versão do PAN guarda o R$/kg da fórmula v1 e o peso do saco de cada suplemento usado',
  '2.5750:25.000,2.7925:30.000,2.2600:40.000,1.9250:40.000|0',
  (SELECT string_agg(ps.custo_kg || ':' || ps.peso_saco_kg, ',' ORDER BY ps.suplemento_id) FROM central.pan_suplemento ps) || '|' ||
  (SELECT count(*) FROM (SELECT DISTINCT documento_versao_id, suplemento_id FROM central.pan_item WHERE suplemento_id IS NOT NULL) u
   WHERE NOT EXISTS (SELECT 1 FROM central.pan_suplemento ps JOIN central.formula_versao fv ON fv.id = ps.formula_versao_id
                     JOIN central.formula f ON f.id = fv.formula_id
                     WHERE ps.documento_versao_id = u.documento_versao_id AND ps.suplemento_id = u.suplemento_id
                       AND f.suplemento_id = u.suplemento_id
                       AND ps.custo_kg = (SELECT round(sum(fi.inclusao * i.custo_kg), 4) FROM central.formula_ingrediente fi
                                          JOIN central.insumo_fazenda i ON i.id = fi.insumo_fazenda_id
                                          WHERE fi.formula_versao_id = fv.id)))::text);

SELECT pg_temp.confere('ENG-108 · peso médio dentro da faixa de referência da categoria (D-906)', '0',
  (SELECT count(*)::text FROM central.lote_composicao c LEFT JOIN faixa_de_peso f ON f.id = c.categoria_id
   WHERE f.id IS NULL OR c.peso_medio_kg NOT BETWEEN f.minimo AND f.maximo));

SELECT pg_temp.confere('D-043 · lote sem pesagem fica sem número inventado (touros)', '48|0',
  (SELECT coalesce(sum(cabecas), 0)::text FROM central.lote_composicao WHERE peso_medio_kg IS NULL) || '|' ||
  (SELECT count(*)::text FROM central.lote_composicao WHERE peso_estimado));

SELECT pg_temp.confere('ENG-108 · pesagem recente e no passado, era no passado', '0',
  (SELECT count(*)::text FROM central.lote_composicao c JOIN central.fazenda f ON f.id = c.fazenda_id
   WHERE c.peso_data > (now() AT TIME ZONE f.fuso)::date OR c.peso_data < (now() AT TIME ZONE f.fuso)::date - 60
      OR c.era >= (now() AT TIME ZONE f.fuso)::date));

SELECT pg_temp.confere('ENG-108 · área de pasto plausível (30 a 400 ha) e lotação entre 0,6 e 1,2 UA/ha', 'true|true',
  (SELECT bool_and(area_oficial_ha BETWEEN 30 AND 400)::text FROM central.pasto) || '|' ||
  (SELECT (sum(c.cabecas * coalesce(c.peso_medio_kg, f.minimo)) / 450 / (SELECT sum(area_oficial_ha) FROM central.pasto WHERE fazenda_id = :'serra')
           BETWEEN 0.6 AND 1.2)::text
   FROM central.lote_composicao c JOIN faixa_de_peso f ON f.id = c.categoria_id WHERE c.fazenda_id = :'serra'));

SELECT pg_temp.confere('ENG-108 · lote com tamanho de fazenda de verdade (40 a 650 cabeças)', '0',
  (SELECT count(*)::text FROM (SELECT lote_id, sum(cabecas) AS n FROM central.lote_composicao GROUP BY lote_id) l
   WHERE l.n NOT BETWEEN 40 AND 650));

SELECT pg_temp.confere('ENG-176 · nenhum nome de mentira nem e-mail fora do domínio reservado .test', '0|0',
  (SELECT count(*) FROM (
     SELECT nome FROM central.usuario UNION ALL SELECT nome FROM central.cliente UNION ALL SELECT nome FROM central.fazenda
     UNION ALL SELECT nome FROM central.retiro UNION ALL SELECT nome FROM central.pasto UNION ALL SELECT nome FROM central.lote
   ) n WHERE n.nome ~* '\m(foo|bar|baz|lorem|ipsum|teste|test|xxx|asdf)\M')::text || '|' ||
  (SELECT count(*) FROM central.usuario WHERE email !~ '@[a-z0-9-]+\.test$')::text);

SELECT pg_temp.confere('ENG-176 · CNPJ dos clientes fictícios tem dígito verificador inválido e não existe', 'false',
  (SELECT bool_or(pg_temp.cnpj_valido(cpf_cnpj))::text FROM central.cliente));

SELECT pg_temp.confere('D-058 · um usuário de cada perfil da fazenda', 'admin,capataz,gerente,leitura,suplementador,vaqueiro',
  (SELECT string_agg(DISTINCT perfil, ',' ORDER BY perfil) FROM central.usuario_fazenda WHERE ativo));

SELECT pg_temp.confere('D-057 · o capataz tem retiro; os outros perfis não', 'capataz:Retiro da Mata',
  (SELECT string_agg(uf.perfil || ':' || r.nome, ',') FROM central.usuario_fazenda uf
   CROSS JOIN unnest(uf.retiros) AS x(retiro_id) JOIN central.retiro r ON r.id = x.retiro_id));

SELECT pg_temp.confere('D-050 · equipe Máxima do seed: consultor A, consultora B, gestor e diretoria técnica, todos com dois fatores',
  'consultor@maxima.test:consultor:Centro-Oeste,consultora-b@maxima.test:consultor:Norte,diretoria-tecnica@maxima.test:diretoria_tecnica:-,gestor@maxima.test:gestor:Centro-Oeste|true',
  (SELECT string_agg(u.email || ':' || e.papel || ':' || coalesce(r.nome, '-'), ',' ORDER BY e.papel, r.nome) || '|' ||
          bool_and(u.tipo = 'maxima' AND u.dois_fatores_obrigatorio)::text
   FROM central.equipe_maxima e JOIN central.usuario u ON u.id = e.usuario_id
   LEFT JOIN central.regiao r ON r.id = e.regiao_id));

SELECT pg_temp.confere('D-715 · o vínculo do consultor responsável vem da atribuição do cliente: A na Serra Dourada, B na Santa Luzia',
  'consultora-b@maxima.test:Fazenda Santa Luzia:atribuicao_cliente,consultor@maxima.test:Fazenda Serra Dourada:atribuicao_cliente',
  (SELECT string_agg(u.email || ':' || f.nome || ':' || v.origem, ',' ORDER BY f.nome) FROM central.vinculo_fazenda v
   JOIN central.usuario u ON u.id = v.usuario_id JOIN central.fazenda f ON f.id = v.fazenda_id
   WHERE v.papel_vinculo = 'consultor_responsavel'));

SELECT pg_temp.confere('D-050 · o gestor do Centro-Oeste tem a Serra Dourada; a diretoria técnica, as duas fazendas',
  'diretoria_tecnica:Fazenda Santa Luzia,diretoria_tecnica:Fazenda Serra Dourada,gestor_regiao:Fazenda Serra Dourada',
  (SELECT string_agg(v.papel_vinculo || ':' || f.nome, ',' ORDER BY v.papel_vinculo, f.nome) FROM central.vinculo_fazenda v
   JOIN central.fazenda f ON f.id = v.fazenda_id WHERE v.origem = 'equipe_maxima'));

SELECT pg_temp.confere('D-715 · todo usuário da fazenda tem vínculo, e o admin é o dono do cliente', '0|admin',
  (SELECT count(*) FROM central.usuario_fazenda uf WHERE NOT EXISTS (
     SELECT 1 FROM central.vinculo_fazenda v WHERE v.usuario_id = uf.usuario_id AND v.papel_vinculo = 'usuario_fazenda'))::text || '|' ||
  (SELECT string_agg(uf.perfil, ',') FROM central.vinculo_fazenda v
   JOIN central.usuario_fazenda uf ON uf.usuario_id = v.usuario_id WHERE v.papel_vinculo = 'dono_cliente'));

SELECT pg_temp.confere('ENG-108 · os 11 usuários entram com e-mail e senha local (e2e)', '11|11|11',
  (SELECT count(*) FROM auth.users a JOIN central.usuario u ON u.id = a.id
   WHERE a.email = u.email AND a.email_confirmed_at IS NOT NULL
     AND a.encrypted_password = crypt('semente-local-207', a.encrypted_password))::text || '|' ||
  (SELECT count(*) FROM auth.identities i JOIN central.usuario u ON u.id = i.user_id
   WHERE i.provider = 'email' AND i.provider_id = u.id::text)::text || '|' ||
  (SELECT count(*) FROM auth.users a JOIN central.usuario u ON u.id = a.id
   WHERE a.aud = 'authenticated' AND a.role = 'authenticated' AND a.confirmation_token = '' AND a.recovery_token = ''
     AND a.email_change_token_new = '' AND a.email_change = '')::text);

SELECT id AS consultor FROM central.usuario WHERE email = 'consultor@maxima.test' \gset
SELECT id AS leitura FROM central.usuario WHERE email = 'leitura@serradourada.test' \gset
SELECT id AS capataz FROM central.usuario WHERE email = 'capataz@serradourada.test' \gset
SELECT id AS consultora_b FROM central.usuario WHERE email = 'consultora-b@maxima.test' \gset
SELECT id AS gestor FROM central.usuario WHERE email = 'gestor@maxima.test' \gset
SELECT id AS diretoria_tecnica FROM central.usuario WHERE email = 'diretoria-tecnica@maxima.test' \gset

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'consultor');
SELECT pg_temp.confere('D-715 · o consultor responsável lê a fazenda inteira', '3|24|18|30|4800|192|24|2',
  (SELECT count(*) FROM central.retiro)::text || '|' || (SELECT count(*) FROM central.pasto)::text || '|' ||
  (SELECT count(*) FROM central.lote)::text || '|' || (SELECT count(*) FROM central.cocho)::text || '|' ||
  (SELECT sum(cabecas) FROM central.lote_composicao)::text || '|' || (SELECT count(*) FROM central.pan_item)::text || '|' ||
  (SELECT count(*) FROM central.pasto_parametro)::text || '|' || (SELECT count(*) FROM central.periodo_vedacao)::text);
SELECT pg_temp.confere('D-715 · o consultor A lê os pastos da Serra Dourada e não lê os da Santa Luzia, do consultor B', '24|0',
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'serra')::text || '|' ||
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'luzia')::text);

SELECT pg_temp.como(:'consultora_b');
SELECT pg_temp.confere('D-715 · a consultora B lê os pastos da Santa Luzia e não lê os da Serra Dourada', '0|4',
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'serra')::text || '|' ||
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'luzia')::text);
SELECT pg_temp.confere('D-715 · a consultora B lê os parâmetros dos pastos da Santa Luzia e nenhuma vedação da Serra Dourada', '0|4|0',
  (SELECT count(*) FROM central.pasto_parametro WHERE fazenda_id = :'serra')::text || '|' ||
  (SELECT count(*) FROM central.pasto_parametro WHERE fazenda_id = :'luzia')::text || '|' ||
  (SELECT count(*) FROM central.periodo_vedacao)::text);

SELECT pg_temp.como(:'gestor');
SELECT pg_temp.confere('D-050 · o gestor do Centro-Oeste lê os pastos da região e não os da Santa Luzia, no Norte', '24|0',
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'serra')::text || '|' ||
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'luzia')::text);
SELECT pg_temp.confere('D-825 · o gestor lê sem editar: não insere nem altera pasto', '42501|42501',
  pg_temp.tenta(format($s$INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha)
    VALUES ('5eed00ff-0000-4000-8000-000000000002', %L, '5eed0006-0000-4000-8000-000000000001', 'Pasto novo', 50)$s$, :'serra')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.pasto SET nome = 'Outro nome' WHERE fazenda_id = %L$s$, :'serra')));

SELECT pg_temp.como(:'diretoria_tecnica');
SELECT pg_temp.confere('D-050 · a diretoria técnica lê os pastos das duas fazendas', '24|4',
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'serra')::text || '|' ||
  (SELECT count(*) FROM central.pasto WHERE fazenda_id = :'luzia')::text);

SELECT pg_temp.confere('D-355 · calendário sanitário publicado para o ano, com a campanha obrigatória de brucelose nas bezerras',
  'publicado|1|5|1|Vacina B19 brucelose:11',
  (SELECT d.estado || '|' || v.numero FROM central.documento d JOIN central.documento_versao v ON v.id = d.versao_publicada_id
   WHERE d.tipo = 'calendario_sanitario') || '|' ||
  (SELECT count(*)::text FROM central.calendario_sanitario_item_vigente) || '|' ||
  (SELECT count(*)::text FROM central.calendario_sanitario_item_vigente WHERE obrigatorio) || '|' ||
  (SELECT i.nome || ':' || c.mes FROM central.calendario_sanitario_item_vigente c
   JOIN central.insumo_fazenda i ON i.id = c.produto_id WHERE c.obrigatorio));

SELECT pg_temp.confere('D-354 · todo item do calendário é de uma categoria que existe no rebanho e de um produto de sanidade', '0|0',
  (SELECT count(*) FROM central.calendario_sanitario_item i
   WHERE NOT EXISTS (SELECT 1 FROM central.lote_composicao c WHERE c.categoria_id = i.categoria_id))::text || '|' ||
  (SELECT count(*) FROM central.calendario_sanitario_item i JOIN central.insumo_fazenda f ON f.id = i.produto_id
   WHERE f.tipo <> 'sanidade')::text);

SELECT pg_temp.confere('D-327 · plano de tratos publicado com a Adubação de manutenção em 3 pastos, 150 kg/ha de adubo de pastagem',
  'Adubação de manutenção|3|150.000|pastagem|true',
  (SELECT o.nome || '|' || count(*) || '|' || o.dose_kg_ha || '|' || f.tipo || '|' ||
          bool_and(o.area_ha = p.area_oficial_ha)::text
   FROM central.trato_operacao_vigente o
   JOIN central.insumo_fazenda f ON f.id = o.insumo_id
   JOIN central.pasto p ON p.id = o.pasto_id
   GROUP BY o.nome, o.dose_kg_ha, f.tipo));

SELECT pg_temp.como(:'leitura');
SELECT pg_temp.confere('D-058 · o perfil só leitura lê a fazenda, o PAN, os parâmetros dos pastos e as vedações', '24|192|24|2',
  (SELECT count(*) FROM central.pasto)::text || '|' || (SELECT count(*) FROM central.pan_item)::text || '|' ||
  (SELECT count(*) FROM central.pasto_parametro)::text || '|' || (SELECT count(*) FROM central.periodo_vedacao)::text);

SELECT pg_temp.como(:'capataz');
SELECT pg_temp.confere('D-715 · o capataz lê a própria fazenda', '1|18',
  (SELECT count(*) FROM central.fazenda)::text || '|' || (SELECT count(*) FROM central.lote)::text);

RESET ROLE;
SAVEPOINT antes_do_cliente_real;
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa)
VALUES ('0b0b0000-0000-4000-8000-000000000001', 'Cliente criado fora do seed', '11111111000111', 'juridica');
\set ON_ERROR_STOP 0
\o /dev/null
\ir ../seed/fazenda_tipica.sql
\set seed_falhou :ERROR
\o
\set ON_ERROR_STOP 1
ROLLBACK TO SAVEPOINT antes_do_cliente_real;
SELECT pg_temp.confere('ENG-082 · o seed recusa apagar o central se houver cliente que não é do seed', 'true|2',
  :'seed_falhou' || '|' || (SELECT count(*) FROM central.fazenda WHERE id::text LIKE '5eed%')::text);

\ir replica_local/fim.sql
