CREATE OR REPLACE FUNCTION central.salvar_rascunho_de_documento(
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
  IF p_tipo NOT IN ('carga_suporte', 'planejamento_alimentar', 'pan', 'calendario_sanitario', 'tratos') THEN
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

CREATE FUNCTION central.gravar_conteudo_do_calendario_sanitario(
  p_versao central.documento_versao, p_padrao_versoes jsonb, p_conteudo jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_categorias uuid := central.padrao_usado(p_padrao_versoes, 'categorias');
  v_recusado text;
BEGIN
  SELECT e ->> 'categoriaId' INTO v_recusado
  FROM jsonb_array_elements(p_conteudo -> 'itens') e
  WHERE NOT EXISTS (
    SELECT 1 FROM central.categoria_animal c
    WHERE c.padrao_versao_id = v_categorias AND NOT c.tecnica AND c.id = (e ->> 'categoriaId')::uuid
  )
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.calendario_sanitario_item: categoria % fora do padrão de categorias usado (D-722)', v_recusado
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  SELECT e ->> 'produtoId' INTO v_recusado
  FROM jsonb_array_elements(p_conteudo -> 'itens') e
  WHERE NOT EXISTS (
    SELECT 1 FROM central.insumo_fazenda i
    WHERE i.id = (e ->> 'produtoId')::uuid AND i.fazenda_id = p_versao.fazenda_id AND i.ativo AND i.tipo = 'sanidade'
  )
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.calendario_sanitario_item: produto % não é insumo sanitário ativo da fazenda (D-353)', v_recusado
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_conteudo -> 'itens') e
    GROUP BY e ->> 'categoriaId', e ->> 'mes', e ->> 'produtoId' HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'central.calendario_sanitario_item: produto repetido na mesma categoria e mês (D-353)'
      USING ERRCODE = 'unique_violation';
  END IF;

  INSERT INTO central.calendario_sanitario_item AS i (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id,
    dose, unidade_dose, obrigatorio)
  SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, (e ->> 'categoriaId')::uuid, (e ->> 'mes')::smallint,
    (e ->> 'produtoId')::uuid, (e ->> 'dose')::numeric, e ->> 'unidadeDose', (e ->> 'obrigatorio')::boolean
  FROM jsonb_array_elements(p_conteudo -> 'itens') e
  ON CONFLICT ON CONSTRAINT calendario_sanitario_item_documento_versao_id_categoria_id_mes_produto_id_uq DO UPDATE
    SET dose = EXCLUDED.dose, unidade_dose = EXCLUDED.unidade_dose, obrigatorio = EXCLUDED.obrigatorio;
END
$$;

CREATE FUNCTION central.gravar_conteudo_dos_tratos(p_versao central.documento_versao, p_conteudo jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_recusado text;
  v_operacao jsonb;
  v_operacao_id uuid;
BEGIN
  SELECT e ->> 'insumoId' INTO v_recusado
  FROM jsonb_array_elements(p_conteudo -> 'operacoes') e
  WHERE NOT EXISTS (
    SELECT 1 FROM central.insumo_fazenda i
    WHERE i.id = (e ->> 'insumoId')::uuid AND i.fazenda_id = p_versao.fazenda_id AND i.ativo
  )
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.trato_operacao: insumo % não é insumo ativo da fazenda (D-327)', v_recusado
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  SELECT e ->> 'nome' INTO v_recusado
  FROM jsonb_array_elements(p_conteudo -> 'operacoes') e
  WHERE jsonb_array_length(coalesce(e -> 'pastos', '[]'::jsonb)) = 0
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.trato_operacao: operação % sem pasto (D-327)', v_recusado USING ERRCODE = 'check_violation';
  END IF;

  SELECT p ->> 'pastoId' INTO v_recusado
  FROM jsonb_array_elements(p_conteudo -> 'operacoes') e, jsonb_array_elements(e -> 'pastos') p
  WHERE NOT EXISTS (
    SELECT 1 FROM central.pasto pa
    WHERE pa.id = (p ->> 'pastoId')::uuid AND pa.fazenda_id = p_versao.fazenda_id AND pa.ativo
      AND pa.area_oficial_ha IS NOT NULL AND (p ->> 'areaHa')::numeric <= pa.area_oficial_ha
  )
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.trato_operacao_pasto: pasto % inativo, de outra fazenda ou com área acima da oficial (D-099a)',
      v_recusado USING ERRCODE = 'check_violation';
  END IF;

  FOR v_operacao IN SELECT e FROM jsonb_array_elements(p_conteudo -> 'operacoes') e LOOP
    v_operacao_id := gen_random_uuid();
    INSERT INTO central.trato_operacao (id, fazenda_id, documento_versao_id, nome, insumo_id, dose_kg_ha, mes)
    VALUES (v_operacao_id, p_versao.fazenda_id, p_versao.id, v_operacao ->> 'nome', (v_operacao ->> 'insumoId')::uuid,
      (v_operacao ->> 'doseKgHa')::numeric, (v_operacao ->> 'mes')::smallint);
    INSERT INTO central.trato_operacao_pasto (id, fazenda_id, documento_versao_id, operacao_id, pasto_id, area_ha)
    SELECT gen_random_uuid(), p_versao.fazenda_id, p_versao.id, v_operacao_id, (p ->> 'pastoId')::uuid,
      (p ->> 'areaHa')::numeric
    FROM jsonb_array_elements(v_operacao -> 'pastos') p;
  END LOOP;
END
$$;

CREATE OR REPLACE FUNCTION central.publicar_documento(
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
    WHEN 'calendario_sanitario' THEN
      PERFORM central.gravar_conteudo_do_calendario_sanitario(v_versao, p_padrao_versoes, p_conteudo);
    WHEN 'tratos' THEN PERFORM central.gravar_conteudo_dos_tratos(v_versao, p_conteudo);
  END CASE;

  UPDATE central.documento_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id;
  UPDATE central.documento SET estado = 'publicado', versao_publicada_id = v_versao.id, revisao = revisao + 1
  WHERE id = v_documento;
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.gravar_conteudo_do_calendario_sanitario(central.documento_versao, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.gravar_conteudo_dos_tratos(central.documento_versao, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_conteudo_do_calendario_sanitario(central.documento_versao, jsonb, jsonb)
  TO service_role;
GRANT EXECUTE ON FUNCTION central.gravar_conteudo_dos_tratos(central.documento_versao, jsonb) TO service_role;
