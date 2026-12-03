CREATE FUNCTION central.acoes_do_campo(p_fazenda_id uuid, p_fuso text) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF to_regclass('central.acao_do_plano') IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'detalhe', a.detalhe, 'area', a.area,
      'prioridade', a.prioridade, 'prazo', a.prazo, 'responsavelId', a.responsavel_id, 'origem', a.origem,
      'situacao', CASE WHEN a.situacao = 'aberta' THEN 'aberta' ELSE 'feita' END,
      'feitaEm', (a.feita_em AT TIME ZONE p_fuso)::date) ORDER BY a.prazo, a.id)
    FROM central.acao_do_plano a WHERE a.fazenda_id = p_fazenda_id AND a.situacao <> 'cancelada'), '[]'::jsonb);
END
$$;
REVOKE ALL ON FUNCTION central.acoes_do_campo(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.acoes_do_campo(uuid, text) TO authenticated, service_role;

CREATE FUNCTION central.marcar_acao_do_campo(p_id uuid, p_fazenda_id uuid, p_autor_id uuid, p_dia date) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  UPDATE central.acao_do_plano a SET situacao = 'feita', feita_por = p_autor_id, versao = a.versao + 1,
    feita_em = p_dia::timestamp AT TIME ZONE f.fuso
  FROM central.fazenda f
  WHERE f.id = a.fazenda_id AND a.id = p_id AND a.fazenda_id = p_fazenda_id AND a.situacao = 'aberta';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.acao_do_plano: a ação % mudou depois da leitura', p_id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.marcar_acao_do_campo(uuid, uuid, uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.marcar_acao_do_campo(uuid, uuid, uuid, date) TO service_role;

CREATE FUNCTION central.pacote_do_campo(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'fazendaId', f.id,
    'nome', f.nome,
    'fuso', f.fuso,
    'geradoEm', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'sequencia', coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = f.id), 0),
    'versoes', coalesce((SELECT jsonb_object_agg(v.agregado, v.versao) FROM (
      SELECT a.agregado, max(a.versao) AS versao FROM central.evento_agregado a WHERE a.fazenda_id = f.id GROUP BY a.agregado
    ) v), '{}'::jsonb),
    'retiros', coalesce((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'nome', r.nome) ORDER BY r.nome)
      FROM central.retiro r WHERE r.fazenda_id = f.id AND r.ativo), '[]'::jsonb),
    'pastos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'retiroId', p.retiro_id,
        'areaHa', p.area_oficial_ha) ORDER BY p.nome)
      FROM central.pasto p WHERE p.fazenda_id = f.id AND p.ativo), '[]'::jsonb),
    'vedacoes', coalesce((SELECT jsonb_agg(jsonb_build_object('pastoId', v.pasto_id, 'inicio', v.inicio, 'fim', v.fim,
        'motivo', v.motivo) ORDER BY v.inicio)
      FROM central.periodo_vedacao v WHERE v.fazenda_id = f.id AND v.ativo), '[]'::jsonb),
    'cochos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'pastoId', c.pasto_id) ORDER BY c.nome)
      FROM central.cocho c WHERE c.fazenda_id = f.id AND c.ativo), '[]'::jsonb),
    'cochosDosLotes', coalesce((SELECT jsonb_agg(jsonb_build_object('loteId', lc.lote_id, 'cochoId', lc.cocho_id,
        'suplementoId', lc.suplemento_id, 'categorias', to_jsonb(lc.categorias_atendidas)) ORDER BY lc.cocho_id)
      FROM central.lote_cocho lc WHERE lc.fazenda_id = f.id), '[]'::jsonb),
    'categorias', coalesce((SELECT jsonb_agg(jsonb_build_object('id', k.id, 'codigo', k.codigo, 'nome', k.nome, 'sexo', k.sexo,
        'idadeMinima', k.idade_minima_meses, 'idadeMaxima', k.idade_maxima_meses, 'ordem', k.ordem) ORDER BY k.ordem)
      FROM central.categoria_animal k JOIN central.padrao_versao v ON v.id = k.padrao_versao_id
      WHERE v.estado = 'publicada' AND NOT k.tecnica), '[]'::jsonb),
    'racas', coalesce((SELECT jsonb_agg(x.raca ORDER BY x.ordem, x.nome) FROM (
      SELECT jsonb_build_object('id', r.id, 'nome', r.nome, 'daFazenda', false) AS raca, r.ordem, r.nome
      FROM central.raca r JOIN central.padrao_versao v ON v.id = r.padrao_versao_id WHERE v.estado = 'publicada'
      UNION ALL
      SELECT jsonb_build_object('id', rf.id, 'nome', rf.nome, 'daFazenda', true), 1000, rf.nome
      FROM central.raca_fazenda rf WHERE rf.fazenda_id = f.id AND rf.ativo
    ) x), '[]'::jsonb),
    'causasDeMorte', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'grupo', c.grupo,
        'exigeDescricao', c.exige_descricao) ORDER BY c.ordem)
      FROM central.causa_morte c JOIN central.padrao_versao v ON v.id = c.padrao_versao_id WHERE v.estado = 'publicada'), '[]'::jsonb),
    'lotes', coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'codigo', l.codigo, 'nome', l.nome,
        'pastoId', CASE WHEN l.local_tipo = 'pasto' THEN l.local_id END, 'ativo', l.situacao = 'ativo',
        'composicao', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'categoriaId', c.categoria_id, 'sexo', c.sexo,
            'era', c.era, 'racaId', c.raca_id, 'racaFazendaId', c.raca_fazenda_id, 'cabecas', c.cabecas,
            'pesoMedioKg', c.peso_medio_kg, 'pesoDia', c.peso_data, 'pesoEstimado', c.peso_estimado) ORDER BY c.era, c.id)
          FROM central.lote_composicao c WHERE c.lote_id = l.id AND c.cabecas > 0), '[]'::jsonb)) ORDER BY l.codigo)
      FROM central.lote l WHERE l.fazenda_id = f.id AND l.situacao = 'ativo'), '[]'::jsonb),
    'suplementos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'tipo', s.tipo,
        'pesoDoSacoKg', (SELECT e.peso_kg FROM central.embalagem e WHERE e.suplemento_id = s.id AND e.ativo ORDER BY e.criado_em, e.id LIMIT 1),
        'sacos', (SELECT sd.sacos FROM central.estoque_saldo sd WHERE sd.suplemento_id = s.id)) ORDER BY s.nome)
      FROM central.suplemento s WHERE s.fazenda_id = f.id AND s.ativo), '[]'::jsonb),
    'formulas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', fv.id, 'suplementoId', fo.suplemento_id, 'numero', fv.numero,
        'vigenteDesde', fv.vigente_desde, 'motivo', fv.motivo,
        'ingredientes', coalesce((SELECT jsonb_agg(jsonb_build_object('insumoId', fi.insumo_fazenda_id, 'inclusao', fi.inclusao)
            ORDER BY fi.inclusao DESC)
          FROM central.formula_ingrediente fi WHERE fi.formula_versao_id = fv.id), '[]'::jsonb)) ORDER BY fo.suplemento_id, fv.numero)
      FROM central.formula_versao fv JOIN central.formula fo ON fo.id = fv.formula_id WHERE fo.fazenda_id = f.id), '[]'::jsonb),
    'pan', coalesce((SELECT jsonb_agg(jsonb_build_object('categoriaId', i.categoria_id, 'mes', i.mes, 'suplementoId', i.suplemento_id,
        'semSuplementacao', i.sem_suplementacao, 'gCabDia', i.g_cab_dia))
      FROM central.documento d JOIN central.pan_item i ON i.documento_versao_id = d.versao_publicada_id
      WHERE d.fazenda_id = f.id AND d.tipo = 'pan'
        AND d.ano = extract(year FROM now() AT TIME ZONE f.fuso)::int), '[]'::jsonb),
    'insumos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'tipo', i.tipo,
        'quilos', coalesce((SELECT sd.quilos FROM central.estoque_saldo sd WHERE sd.insumo_fazenda_id = i.id), 0)) ORDER BY i.nome)
      FROM central.insumo_fazenda i WHERE i.fazenda_id = f.id AND i.ativo), '[]'::jsonb),
    'embalagens', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'insumoId', i.id, 'nome', e.nome, 'quilos', e.quilos) ORDER BY e.quilos)
      FROM central.insumo_embalagem e
      JOIN central.insumo_fazenda i ON i.fazenda_id = f.id
        AND (e.insumo_fazenda_id = i.id OR (e.insumo_catalogo_id IS NOT NULL AND e.insumo_catalogo_id = i.insumo_catalogo_id))
      WHERE e.ativo AND i.ativo), '[]'::jsonb),
    'camadas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'suplementoId', c.suplemento_id,
        'formulaVersaoId', c.formula_versao_id, 'batidaEventoId', c.batida_evento_id, 'produzidaEm', c.produzida_em,
        'sacosProduzidos', c.sacos_produzidos, 'sacosRestantes', c.sacos_restantes) ORDER BY c.produzida_em, c.criado_em, c.id)
      FROM central.estoque_camada c WHERE c.fazenda_id = f.id AND c.sacos_restantes > 0), '[]'::jsonb),
    'calendarioSanitario', coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'ano', i.ano, 'categoriaId', i.categoria_id,
        'mes', i.mes, 'produtoId', i.produto_id, 'dose', i.dose, 'unidade', i.unidade_dose, 'obrigatorio', i.obrigatorio) ORDER BY i.mes, i.id)
      FROM central.calendario_sanitario_item_vigente i WHERE i.fazenda_id = f.id), '[]'::jsonb),
    'tratos', coalesce((SELECT jsonb_agg(jsonb_build_object('operacaoId', t.operacao_id, 'ano', t.ano, 'mes', t.mes, 'nome', t.nome,
        'insumoId', t.insumo_id, 'doseKgHa', t.dose_kg_ha, 'pastoId', t.pasto_id, 'areaHa', t.area_ha) ORDER BY t.mes, t.nome, t.pasto_id)
      FROM central.trato_operacao_vigente t WHERE t.fazenda_id = f.id), '[]'::jsonb),
    'pluviometros', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'retiroId', p.retiro_id) ORDER BY p.nome)
      FROM central.pluviometro p WHERE p.fazenda_id = f.id AND p.ativo), '[]'::jsonb),
    'acoes', central.acoes_do_campo(f.id, f.fuso),
    'eventos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'tipo', e.tipo, 'diaFato', e.dia_fato,
        'registradoEm', e.registrado_em, 'autorId', e.autor_id, 'situacao', e.situacao, 'payload', e.payload) ORDER BY e.registrado_em, e.id)
      FROM central.evento e
      WHERE e.fazenda_id = f.id
        AND (e.dia_fato >= (now() AT TIME ZONE f.fuso)::date - 62 OR e.situacao IN ('em_revisao', 'aguardando_aprovacao'))
        AND e.tipo NOT IN ('lote_criado', 'cocho_configurado')), '[]'::jsonb)
  )
  FROM central.fazenda f
  WHERE f.id = p_fazenda_id
$$;

REVOKE ALL ON FUNCTION central.pacote_do_campo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pacote_do_campo(uuid) TO authenticated, service_role;

CREATE FUNCTION central.aplicar_efeitos_do_campo(p_evento_id uuid, p_fazenda_id uuid, p_autor_id uuid, p_dia date, p_efeitos jsonb) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v jsonb;
  v_codigo integer;
BEGIN
  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'lotes', '[]'::jsonb)) LOOP
    UPDATE central.lote SET nome = v ->> 'nome', local_tipo = 'pasto', local_id = (v ->> 'pastoId')::uuid,
      situacao = CASE WHEN (v ->> 'ativo')::boolean THEN 'ativo' ELSE 'encerrado' END, versao = versao + 1
    WHERE id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      SELECT coalesce(max(substring(l.codigo FROM 3)::integer), 0) + 1 INTO v_codigo FROM central.lote l WHERE l.fazenda_id = p_fazenda_id;
      INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, situacao, criado_por_evento_id)
      VALUES ((v ->> 'id')::uuid, p_fazenda_id, 'L-' || lpad(v_codigo::text, 4, '0'), v ->> 'nome', 'pasto', (v ->> 'pastoId')::uuid,
        'ativo', p_evento_id);
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'composicoes', '[]'::jsonb)) LOOP
    UPDATE central.lote_composicao SET cabecas = (v ->> 'cabecas')::integer, categoria_id = (v ->> 'categoriaId')::uuid,
      peso_medio_kg = (v ->> 'pesoMedioKg')::numeric, peso_data = (v ->> 'pesoDia')::date,
      peso_estimado = coalesce((v ->> 'pesoEstimado')::boolean, false)
    WHERE id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, raca_id, raca_fazenda_id, cabecas,
        peso_medio_kg, peso_data, peso_estimado)
      VALUES ((v ->> 'id')::uuid, p_fazenda_id, (v ->> 'loteId')::uuid, (v ->> 'categoriaId')::uuid, v ->> 'sexo', (v ->> 'era')::date,
        (v ->> 'racaId')::uuid, (v ->> 'racaFazendaId')::uuid, (v ->> 'cabecas')::integer, (v ->> 'pesoMedioKg')::numeric,
        (v ->> 'pesoDia')::date, coalesce((v ->> 'pesoEstimado')::boolean, false))
      ON CONFLICT ON CONSTRAINT lote_composicao_linha_uq DO UPDATE SET cabecas = EXCLUDED.cabecas,
        peso_medio_kg = EXCLUDED.peso_medio_kg, peso_data = EXCLUDED.peso_data, peso_estimado = EXCLUDED.peso_estimado;
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'insumos', '[]'::jsonb)) LOOP
    UPDATE central.estoque_saldo SET quilos = (v ->> 'quilos')::numeric, versao = versao + 1, atualizado_em = now()
    WHERE insumo_fazenda_id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos, versao)
      VALUES (gen_random_uuid(), p_fazenda_id, (v ->> 'id')::uuid, (v ->> 'quilos')::numeric, 1);
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'suplementos', '[]'::jsonb)) LOOP
    UPDATE central.estoque_saldo SET sacos = (v ->> 'sacos')::integer, versao = versao + 1, atualizado_em = now()
    WHERE suplemento_id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      INSERT INTO central.estoque_saldo (id, fazenda_id, suplemento_id, sacos, versao)
      VALUES (gen_random_uuid(), p_fazenda_id, (v ->> 'id')::uuid, (v ->> 'sacos')::integer, 1);
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'camadas', '[]'::jsonb)) LOOP
    UPDATE central.estoque_camada SET sacos_restantes = (v ->> 'sacosRestantes')::integer
    WHERE id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      INSERT INTO central.estoque_camada (id, fazenda_id, suplemento_id, formula_versao_id, batida_evento_id, produzida_em,
        sacos_produzidos, sacos_restantes)
      VALUES ((v ->> 'id')::uuid, p_fazenda_id, (v ->> 'suplementoId')::uuid, (v ->> 'formulaVersaoId')::uuid, p_evento_id,
        (v ->> 'produzidaEm')::date, (v ->> 'sacosProduzidos')::integer, (v ->> 'sacosRestantes')::integer);
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'entradasSemPreco', '[]'::jsonb)) LOOP
    INSERT INTO central.estoque_entrada_preco (id, fazenda_id, entrada_evento_id, insumo_fazenda_id, quilos)
    VALUES (gen_random_uuid(), p_fazenda_id, p_evento_id, (v ->> 'insumoId')::uuid, (v ->> 'quilos')::numeric);
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'vedacoes', '[]'::jsonb)) LOOP
    INSERT INTO central.periodo_vedacao (id, fazenda_id, pasto_id, inicio, fim, motivo, evento_id)
    VALUES (gen_random_uuid(), p_fazenda_id, (v ->> 'pastoId')::uuid, (v ->> 'inicio')::date, (v ->> 'fim')::date, v ->> 'motivo', p_evento_id);
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'acoesFeitas', '[]'::jsonb)) LOOP
    PERFORM central.marcar_acao_do_campo((v ->> 'id')::uuid, p_fazenda_id, p_autor_id, p_dia);
  END LOOP;
END
$$;

CREATE FUNCTION central.registrar_agregados_do_campo(p_evento_id uuid, p_fazenda_id uuid, p_aparelho_id text, p_agregados text[]) RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  INSERT INTO central.evento_agregado (fazenda_id, evento_id, agregado, versao, aparelho_id)
  SELECT p_fazenda_id, p_evento_id, a.agregado,
    coalesce((SELECT max(x.versao) FROM central.evento_agregado x WHERE x.fazenda_id = p_fazenda_id AND x.agregado = a.agregado), 0) + 1,
    p_aparelho_id
  FROM unnest(p_agregados) AS a(agregado)
$$;

CREATE FUNCTION central.gravar_lancamento_do_campo(
  p_evento jsonb, p_autor_id uuid, p_aparelho_id text, p_decisao text, p_detalhe jsonb, p_agregados text[], p_efeitos jsonb,
  p_sequencia bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_id uuid := (p_evento ->> 'id')::uuid;
  v_fazenda uuid := (p_evento ->> 'fazendaId')::uuid;
  v_existente central.evento;
  v_decisao text := p_decisao;
  v_motivo text := 'invalido_no_servidor';
  v_detalhe jsonb := coalesce(p_detalhe, '{}'::jsonb);
  v_conflitos jsonb;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || v_fazenda::text, 0));
  SELECT * INTO v_existente FROM central.evento WHERE id = v_id;
  IF FOUND THEN
    IF v_existente.fazenda_id <> v_fazenda OR v_existente.tipo <> p_evento ->> 'tipo' OR v_existente.autor_id <> p_autor_id
      OR v_existente.payload IS DISTINCT FROM p_evento -> 'payload' THEN
      RAISE EXCEPTION 'central.evento: a chave % já gravou outro conteúdo (ENG-090)', v_id USING ERRCODE = 'unique_violation';
    END IF;
    RETURN jsonb_build_object('situacao', v_existente.situacao, 'repetido', true);
  END IF;

  IF coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = v_fazenda), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer', 'repetido', false);
  END IF;

  SELECT jsonb_agg(DISTINCT x.agregado) INTO v_conflitos
  FROM central.evento_agregado x
  WHERE x.fazenda_id = v_fazenda AND x.agregado = ANY (p_agregados)
    AND x.versao > coalesce((p_evento -> 'versoesConhecidas' ->> x.agregado)::integer, 0)
    AND x.aparelho_id IS DISTINCT FROM p_aparelho_id;
  IF v_conflitos IS NOT NULL THEN
    v_decisao := 'em_revisao';
    v_motivo := 'conflito_versao';
    v_detalhe := v_detalhe || jsonb_build_object('agregados', v_conflitos);
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, versoes_conhecidas, payload,
    payload_versao, situacao, regra_versao)
  VALUES (v_id, v_fazenda, p_evento ->> 'tipo', (p_evento ->> 'diaFato')::date, (p_evento ->> 'registradoEm')::timestamptz, p_autor_id,
    'app_campo', p_aparelho_id, coalesce(p_evento -> 'versoesConhecidas', '{}'::jsonb), p_evento -> 'payload',
    (p_evento ->> 'payloadVersao')::integer, v_decisao, p_evento ->> 'regraVersao');

  IF v_decisao = 'aceito' THEN
    PERFORM central.aplicar_efeitos_do_campo(v_id, v_fazenda, p_autor_id, (p_evento ->> 'diaFato')::date, p_efeitos);
    PERFORM central.registrar_agregados_do_campo(v_id, v_fazenda, p_aparelho_id,
      CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || v_fazenda::text] ELSE p_agregados END);
  ELSIF v_decisao = 'em_revisao' THEN
    INSERT INTO central.evento_revisao (fazenda_id, evento_id, motivo, detalhe) VALUES (v_fazenda, v_id, v_motivo, v_detalhe);
  END IF;
  RETURN jsonb_build_object('situacao', v_decisao, 'repetido', false, 'detalhe', v_detalhe);
END
$$;

CREATE FUNCTION central.decidir_lancamento_do_campo(
  p_evento_id uuid, p_fazenda_id uuid, p_decisor_id uuid, p_decisao text, p_motivo text, p_agregados text[], p_efeitos jsonb,
  p_sequencia bigint, p_decidido_em timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_evento central.evento;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || p_fazenda_id::text, 0));
  SELECT * INTO v_evento FROM central.evento WHERE id = p_evento_id AND fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('situacao', 'nao_encontrado');
  END IF;
  IF v_evento.situacao NOT IN ('em_revisao', 'aguardando_aprovacao') THEN
    RETURN jsonb_build_object('situacao', v_evento.situacao, 'repetido', true);
  END IF;
  IF p_decisao = 'aprovado'
    AND coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = p_fazenda_id), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer');
  END IF;

  PERFORM set_config('central.autor_id', p_decisor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_evento.situacao = 'em_revisao' THEN
    UPDATE central.evento_revisao SET resolvido_por = p_decisor_id, resolvido_em = p_decidido_em,
      resolucao = CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END
    WHERE evento_id = p_evento_id AND fazenda_id = p_fazenda_id;
  ELSE
    INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em)
    VALUES (p_fazenda_id, p_evento_id, p_decisor_id, p_decisao, p_motivo, p_decidido_em);
  END IF;
  UPDATE central.evento SET situacao = CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END WHERE id = p_evento_id;
  IF p_decisao = 'aprovado' THEN
    PERFORM central.aplicar_efeitos_do_campo(p_evento_id, p_fazenda_id, v_evento.autor_id, v_evento.dia_fato, p_efeitos);
    PERFORM central.registrar_agregados_do_campo(p_evento_id, p_fazenda_id, v_evento.aparelho_id,
      CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || p_fazenda_id::text] ELSE p_agregados END);
  END IF;
  RETURN jsonb_build_object('situacao', CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END, 'repetido', false);
END
$$;

REVOKE ALL ON FUNCTION central.aplicar_efeitos_do_campo(uuid, uuid, uuid, date, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.registrar_agregados_do_campo(uuid, uuid, text, text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.gravar_lancamento_do_campo(jsonb, uuid, text, text, jsonb, text[], jsonb, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.decidir_lancamento_do_campo(uuid, uuid, uuid, text, text, text[], jsonb, bigint, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.aplicar_efeitos_do_campo(uuid, uuid, uuid, date, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION central.registrar_agregados_do_campo(uuid, uuid, text, text[]) TO service_role;
GRANT EXECUTE ON FUNCTION central.gravar_lancamento_do_campo(jsonb, uuid, text, text, jsonb, text[], jsonb, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION central.decidir_lancamento_do_campo(uuid, uuid, uuid, text, text, text[], jsonb, bigint, timestamptz) TO service_role;

