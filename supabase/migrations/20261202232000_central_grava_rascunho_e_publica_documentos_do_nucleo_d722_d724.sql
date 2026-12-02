ALTER TABLE central.documento_versao ADD COLUMN entrada jsonb;

ALTER TABLE central.documento_versao
  ADD CONSTRAINT documento_versao_entrada_ck CHECK (entrada IS NULL OR jsonb_typeof(entrada) = 'object');

ALTER TABLE central.documento ADD COLUMN revisao integer NOT NULL DEFAULT 0;

ALTER TABLE central.documento ADD CONSTRAINT documento_revisao_ck CHECK (revisao >= 0);

CREATE UNIQUE INDEX documento_versao_um_rascunho_por_documento_uq ON central.documento_versao (documento_id)
  WHERE estado <> 'publicada';

CREATE FUNCTION central.documento_do_nucleo(p_fazenda_id uuid, p_tipo text, p_ano integer)
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT d.id FROM central.documento d
  WHERE d.fazenda_id = p_fazenda_id AND d.tipo = p_tipo
    AND (p_tipo = 'carga_suporte' OR d.ano IS NOT DISTINCT FROM p_ano)
  ORDER BY d.criado_em DESC, d.id
  LIMIT 1
$$;

CREATE FUNCTION central.marcar_autor_da_api(p_autor_id uuid) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF p_autor_id IS NULL THEN
    RAISE EXCEPTION 'central.documento: escrita pela API sem autor (D-216)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
END
$$;

CREATE FUNCTION central.conferir_revisao_do_documento(p_documento uuid, p_revisao_esperada integer) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_revisao integer;
BEGIN
  IF p_revisao_esperada IS NULL THEN
    RETURN;
  END IF;
  SELECT d.revisao INTO v_revisao FROM central.documento d WHERE d.id = p_documento;
  IF coalesce(v_revisao, 0) <> p_revisao_esperada THEN
    RAISE EXCEPTION 'central.documento: o rascunho mudou depois da leitura (revisão % e não %) (D-724)',
      coalesce(v_revisao, 0), p_revisao_esperada
      USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

CREATE FUNCTION central.salvar_rascunho_de_documento(
  p_fazenda_id uuid, p_tipo text, p_entrada jsonb, p_autor_id uuid, p_ano integer DEFAULT NULL,
  p_revisao_esperada integer DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_documento uuid;
  v_rascunho central.documento_versao;
  v_numero integer;
  v_revisao integer;
BEGIN
  IF p_tipo NOT IN ('carga_suporte', 'planejamento_alimentar', 'pan') THEN
    RAISE EXCEPTION 'central.documento: tipo % sem rascunho pela API (D-724)', p_tipo USING ERRCODE = 'check_violation';
  END IF;
  IF jsonb_typeof(p_entrada) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'central.documento: rascunho sem entrada (D-724)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM central.marcar_autor_da_api(p_autor_id);
  PERFORM pg_advisory_xact_lock(hashtextextended('central.documento:' || p_fazenda_id::text || ':' || p_tipo, 0));

  v_documento := central.documento_do_nucleo(p_fazenda_id, p_tipo, p_ano);
  IF v_documento IS NULL THEN
    v_documento := gen_random_uuid();
    INSERT INTO central.documento (id, fazenda_id, tipo, ano)
    VALUES (v_documento, p_fazenda_id, p_tipo, CASE WHEN p_tipo = 'carga_suporte' THEN NULL ELSE p_ano END);
  END IF;

  SELECT * INTO v_rascunho FROM central.documento_versao v
  WHERE v.documento_id = v_documento AND v.estado <> 'publicada';
  IF FOUND THEN
    IF v_rascunho.entrada IS NOT DISTINCT FROM p_entrada THEN
      SELECT d.revisao INTO v_revisao FROM central.documento d WHERE d.id = v_documento;
      RETURN v_revisao;
    END IF;
    PERFORM central.conferir_revisao_do_documento(v_documento, p_revisao_esperada);
    UPDATE central.documento_versao SET entrada = p_entrada WHERE id = v_rascunho.id;
  ELSE
    PERFORM central.conferir_revisao_do_documento(v_documento, p_revisao_esperada);
    SELECT coalesce(max(v.numero), 0) + 1 INTO v_numero FROM central.documento_versao v
    WHERE v.documento_id = v_documento;
    INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, entrada)
    VALUES (gen_random_uuid(), p_fazenda_id, v_documento, v_numero, p_entrada);
  END IF;
  UPDATE central.documento SET revisao = revisao + 1 WHERE id = v_documento RETURNING revisao INTO v_revisao;
  RETURN v_revisao;
END
$$;

CREATE FUNCTION central.padrao_usado(p_padrao_versoes jsonb, p_tipo text) RETURNS uuid
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  SELECT v.id INTO v_id FROM central.padrao_versao v
  WHERE v.tipo = p_tipo AND v.estado = 'publicada' AND v.numero = (p_padrao_versoes ->> p_tipo)::integer;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'central.documento: a versão % do padrão % não está publicada (D-722)', p_padrao_versoes ->> p_tipo, p_tipo
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN v_id;
END
$$;

CREATE FUNCTION central.gravar_conteudo_da_carga_suporte(p_versao central.documento_versao, p_conteudo jsonb)
RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  INSERT INTO central.carga_suporte_recomendacao AS r (id, fazenda_id, documento_versao_id, pasto_id, texto)
  SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, (e ->> 'pastoId')::uuid, e ->> 'texto'
  FROM jsonb_array_elements(p_conteudo -> 'recomendacoes') e
  ON CONFLICT ON CONSTRAINT carga_suporte_recomendacao_documento_versao_id_pasto_id_uq
    DO UPDATE SET texto = EXCLUDED.texto WHERE r.texto IS DISTINCT FROM EXCLUDED.texto;

  INSERT INTO central.carga_suporte_resultado AS r (id, fazenda_id, documento_versao_id, pasto_id, epoca, dia_referencia,
    situacao, area_efetiva_ha, cabecas, peso_medio_kg, origem_peso, carga_kg_pv_ha, suporte_kg_pv_ha,
    relacao_carga_suporte, classificacao)
  SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, (e ->> 'pastoId')::uuid, e ->> 'epoca',
    (e ->> 'diaReferencia')::date, e ->> 'situacao', (e ->> 'areaEfetivaHa')::numeric, (e ->> 'cabecas')::integer,
    (e ->> 'pesoMedioKg')::numeric, e ->> 'origemPeso', (e ->> 'cargaKgPvHa')::numeric, (e ->> 'suporteKgPvHa')::numeric,
    (e ->> 'relacaoCargaSuporte')::numeric, e ->> 'classificacao'
  FROM jsonb_array_elements(p_conteudo -> 'resultados') e
  ON CONFLICT ON CONSTRAINT carga_suporte_resultado_documento_versao_id_pasto_id_uq DO UPDATE
    SET epoca = EXCLUDED.epoca, dia_referencia = EXCLUDED.dia_referencia, situacao = EXCLUDED.situacao,
        area_efetiva_ha = EXCLUDED.area_efetiva_ha, cabecas = EXCLUDED.cabecas, peso_medio_kg = EXCLUDED.peso_medio_kg,
        origem_peso = EXCLUDED.origem_peso, carga_kg_pv_ha = EXCLUDED.carga_kg_pv_ha,
        suporte_kg_pv_ha = EXCLUDED.suporte_kg_pv_ha, relacao_carga_suporte = EXCLUDED.relacao_carga_suporte,
        classificacao = EXCLUDED.classificacao;
$$;

CREATE FUNCTION central.gravar_conteudo_do_planejamento_alimentar(
  p_versao central.documento_versao, p_padrao_versoes jsonb, p_conteudo jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_manejo uuid := central.padrao_usado(p_padrao_versoes, 'parametros_manejo');
  v_sem_curva text;
BEGIN
  SELECT e ->> 'grupo' INTO v_sem_curva
  FROM jsonb_array_elements(p_conteudo -> 'lotes') e
  WHERE e ->> 'grupo' IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM central.curva_ganho c WHERE c.padrao_versao_id = v_manejo AND c.grupo = e ->> 'grupo')
  LIMIT 1;
  IF v_sem_curva IS NOT NULL THEN
    RAISE EXCEPTION 'central.planejamento_alimentar_lote: grupo % sem curva de ganho no padrão usado (D-722)', v_sem_curva
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  INSERT INTO central.planejamento_alimentar_lote AS l (id, fazenda_id, documento_versao_id, lote_id, curva_ganho_id,
    peso_saida_kg)
  SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, (e ->> 'loteId')::uuid,
    (SELECT c.id FROM central.curva_ganho c WHERE c.padrao_versao_id = v_manejo AND c.grupo = e ->> 'grupo'),
    (e ->> 'pesoSaidaKg')::numeric
  FROM jsonb_array_elements(p_conteudo -> 'lotes') e
  ON CONFLICT ON CONSTRAINT planejamento_alimentar_lote_documento_versao_id_lote_id_uq DO UPDATE
    SET curva_ganho_id = EXCLUDED.curva_ganho_id, peso_saida_kg = EXCLUDED.peso_saida_kg;

  INSERT INTO central.planejamento_alimentar_resultado AS r (id, fazenda_id, documento_versao_id, epoca, oferta_kg_ms,
    demanda_kg_ms, saldo_kg_ms, origem_peso, silagem_deficit_kg_ms, silagem_toneladas, silagem_hectares)
  SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, e ->> 'epoca', (e ->> 'ofertaKgMs')::numeric,
    (e ->> 'demandaKgMs')::numeric, (e ->> 'saldoKgMs')::numeric, e ->> 'origemPeso',
    (e -> 'silagem' ->> 'deficitKgMs')::numeric, (e -> 'silagem' ->> 'toneladas')::numeric,
    (e -> 'silagem' ->> 'hectares')::numeric
  FROM jsonb_array_elements(p_conteudo -> 'resultados') e
  ON CONFLICT ON CONSTRAINT planejamento_alimentar_resultado_documento_versao_id_epoca_uq DO UPDATE
    SET oferta_kg_ms = EXCLUDED.oferta_kg_ms, demanda_kg_ms = EXCLUDED.demanda_kg_ms, saldo_kg_ms = EXCLUDED.saldo_kg_ms,
        origem_peso = EXCLUDED.origem_peso, silagem_deficit_kg_ms = EXCLUDED.silagem_deficit_kg_ms,
        silagem_toneladas = EXCLUDED.silagem_toneladas, silagem_hectares = EXCLUDED.silagem_hectares;
END
$$;

CREATE FUNCTION central.gravar_conteudo_do_pan(p_versao central.documento_versao, p_padrao_versoes jsonb, p_conteudo jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_categorias uuid := central.padrao_usado(p_padrao_versoes, 'categorias');
  v_sem_categoria text;
BEGIN
  SELECT e ->> 'categoria' INTO v_sem_categoria
  FROM jsonb_array_elements(p_conteudo -> 'celulas') e
  WHERE NOT EXISTS (
    SELECT 1 FROM central.categoria_animal c WHERE c.padrao_versao_id = v_categorias AND c.codigo = e ->> 'categoria'
  )
  LIMIT 1;
  IF v_sem_categoria IS NOT NULL THEN
    RAISE EXCEPTION 'central.pan_item: categoria % fora do padrão de categorias usado (D-722)', v_sem_categoria
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  INSERT INTO central.pan_rebanho_planejado AS r (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
  SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, c.id, (e ->> 'mes')::smallint, (e ->> 'cabecas')::integer
  FROM jsonb_array_elements(p_conteudo -> 'celulas') e
  JOIN central.categoria_animal c ON c.padrao_versao_id = v_categorias AND c.codigo = e ->> 'categoria'
  ON CONFLICT ON CONSTRAINT pan_rebanho_planejado_documento_versao_id_categoria_id_mes_uq
    DO UPDATE SET cabecas = EXCLUDED.cabecas WHERE r.cabecas IS DISTINCT FROM EXCLUDED.cabecas;

  INSERT INTO central.pan_item AS i (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id,
    sem_suplementacao, g_cab_dia)
  SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, c.id, (e ->> 'mes')::smallint,
    (e ->> 'suplementoId')::uuid, (e ->> 'semSuplementacao')::boolean, (e ->> 'gramas')::numeric
  FROM jsonb_array_elements(p_conteudo -> 'celulas') e
  JOIN central.categoria_animal c ON c.padrao_versao_id = v_categorias AND c.codigo = e ->> 'categoria'
  WHERE (e ->> 'semSuplementacao')::boolean OR e ->> 'suplementoId' IS NOT NULL
  ON CONFLICT ON CONSTRAINT pan_item_documento_versao_id_categoria_id_mes_uq DO UPDATE
    SET suplemento_id = EXCLUDED.suplemento_id, sem_suplementacao = EXCLUDED.sem_suplementacao,
        g_cab_dia = EXCLUDED.g_cab_dia;

  INSERT INTO central.pan_suplemento AS s (id, fazenda_id, documento_versao_id, suplemento_id, custo_kg, peso_saco_kg)
  SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, (e ->> 'suplementoId')::uuid, (e ->> 'custoKg')::numeric,
    (e ->> 'pesoSacoKg')::numeric
  FROM jsonb_array_elements(p_conteudo -> 'suplementos') e
  ON CONFLICT ON CONSTRAINT pan_suplemento_documento_versao_id_suplemento_id_uq DO UPDATE
    SET custo_kg = EXCLUDED.custo_kg, peso_saco_kg = EXCLUDED.peso_saco_kg;
END
$$;

CREATE FUNCTION central.publicar_documento(
  p_fazenda_id uuid, p_tipo text, p_numero integer, p_vigente_desde date, p_padrao_versoes jsonb, p_regra_versao text,
  p_entrada jsonb, p_conteudo jsonb, p_autor_id uuid, p_ano integer DEFAULT NULL, p_revisao_esperada integer DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_documento uuid;
  v_documento_lido central.documento;
  v_vigente integer;
  v_versao central.documento_versao;
BEGIN
  PERFORM central.marcar_autor_da_api(p_autor_id);
  PERFORM pg_advisory_xact_lock(hashtextextended('central.documento:' || p_fazenda_id::text || ':' || p_tipo, 0));

  v_documento := central.documento_do_nucleo(p_fazenda_id, p_tipo, p_ano);
  IF v_documento IS NULL THEN
    RAISE EXCEPTION 'central.documento: documento % da fazenda não existe (D-724)', p_tipo USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO v_versao FROM central.documento_versao v
  WHERE v.documento_id = v_documento AND v.numero = p_numero AND v.estado = 'publicada';
  IF FOUND THEN
    RETURN v_versao.id;
  END IF;

  SELECT * INTO v_documento_lido FROM central.documento d WHERE d.id = v_documento;
  IF v_documento_lido.requer_aprovacao THEN
    RAISE EXCEPTION 'documento_requer_aprovacao' USING ERRCODE = 'P0001',
      DETAIL = 'central.documento: publicação de documento que requer aprovação ainda não tem fluxo de aprovação (D-171)';
  END IF;
  IF v_documento_lido.travado_por IS NOT NULL AND v_documento_lido.travado_por <> p_autor_id THEN
    RAISE EXCEPTION 'documento_travado' USING ERRCODE = 'lock_not_available',
      DETAIL = 'central.documento: o documento está travado por outra pessoa (D-208, D-222)';
  END IF;
  PERFORM central.conferir_revisao_do_documento(v_documento, p_revisao_esperada);

  SELECT max(v.numero) INTO v_vigente FROM central.documento_versao v
  WHERE v.documento_id = v_documento AND v.estado = 'publicada';
  SELECT * INTO v_versao FROM central.documento_versao v WHERE v.documento_id = v_documento AND v.estado <> 'publicada';
  IF NOT FOUND OR v_versao.numero <> p_numero OR p_numero <> coalesce(v_vigente, 0) + 1 THEN
    RAISE EXCEPTION 'central.documento_versao: a versão % do documento % não é a próxima (D-724)', p_numero, p_tipo
      USING ERRCODE = 'serialization_failure';
  END IF;

  UPDATE central.documento_versao SET entrada = p_entrada, padrao_versoes = p_padrao_versoes, regra_versao = p_regra_versao
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;

  CASE p_tipo
    WHEN 'carga_suporte' THEN PERFORM central.gravar_conteudo_da_carga_suporte(v_versao, p_conteudo);
    WHEN 'planejamento_alimentar' THEN
      PERFORM central.gravar_conteudo_do_planejamento_alimentar(v_versao, p_padrao_versoes, p_conteudo);
    WHEN 'pan' THEN PERFORM central.gravar_conteudo_do_pan(v_versao, p_padrao_versoes, p_conteudo);
  END CASE;

  UPDATE central.documento_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id;
  UPDATE central.documento SET estado = 'publicado', versao_publicada_id = v_versao.id, revisao = revisao + 1
  WHERE id = v_documento;
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.documento_do_nucleo(uuid, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.marcar_autor_da_api(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.conferir_revisao_do_documento(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.padrao_usado(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.gravar_conteudo_da_carga_suporte(central.documento_versao, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.gravar_conteudo_do_planejamento_alimentar(central.documento_versao, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.gravar_conteudo_do_pan(central.documento_versao, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.salvar_rascunho_de_documento(uuid, text, jsonb, uuid, integer, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.publicar_documento(uuid, text, integer, date, jsonb, text, jsonb, jsonb, uuid, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.salvar_rascunho_de_documento(uuid, text, jsonb, uuid, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION central.publicar_documento(uuid, text, integer, date, jsonb, text, jsonb, jsonb, uuid, integer, integer)
  TO service_role;
GRANT EXECUTE ON FUNCTION central.documento_do_nucleo(uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION central.marcar_autor_da_api(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.conferir_revisao_do_documento(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION central.padrao_usado(jsonb, text) TO service_role;
GRANT EXECUTE ON FUNCTION central.gravar_conteudo_da_carga_suporte(central.documento_versao, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION central.gravar_conteudo_do_planejamento_alimentar(central.documento_versao, jsonb, jsonb)
  TO service_role;
GRANT EXECUTE ON FUNCTION central.gravar_conteudo_do_pan(central.documento_versao, jsonb, jsonb) TO service_role;
