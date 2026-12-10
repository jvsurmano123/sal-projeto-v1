CREATE FUNCTION central.conferir_plano_tatico(p_fazenda_id uuid, p_entrada jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_recusado text;
  v_cabecas integer;
  v_capacidade integer;
BEGIN
  IF jsonb_typeof(p_entrada) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'central.plano_tatico: entrada fora do formato (D-357)' USING ERRCODE = 'check_violation';
  END IF;
  IF jsonb_typeof(p_entrada -> 'entradas') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'central.plano_tatico: plano sem entradas (D-357)' USING ERRCODE = 'check_violation';
  END IF;

  SELECT e ->> 'id' INTO v_recusado
  FROM jsonb_array_elements(p_entrada -> 'entradas') e
  WHERE coalesce(e ->> 'situacao', 'planejada') <> 'cancelada'
    AND (
      nullif(e ->> 'categoriaId', '') IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM central.categoria_animal_vigente c
        WHERE c.id = (e ->> 'categoriaId')::uuid AND NOT c.tecnica
      )
    )
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.plano_tatico: categoria da entrada % fora da lista Máxima (D-358)', v_recusado
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT e ->> 'id'
  INTO v_recusado
  FROM jsonb_array_elements(p_entrada -> 'entradas') e
  JOIN jsonb_array_elements(p_entrada -> 'sistemas') s ON s ->> 'id' = e ->> 'sistemaId'
  WHERE coalesce(e ->> 'situacao', 'planejada') <> 'cancelada'
    AND nullif(s ->> 'capacidade', '') IS NOT NULL
    AND (e ->> 'cabecas')::integer > (s ->> 'capacidade')::integer
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.plano_tatico: a entrada % passa da capacidade do sistema (D-358)', v_recusado
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT s ->> 'id' INTO v_recusado
  FROM jsonb_array_elements(p_entrada -> 'sistemas') s
  WHERE nullif(s ->> 'capacidade', '') IS NOT NULL
    AND coalesce((
      SELECT sum((e ->> 'cabecas')::integer)
      FROM jsonb_array_elements(p_entrada -> 'entradas') e
      WHERE e ->> 'sistemaId' = s ->> 'id' AND coalesce(e ->> 'situacao', 'planejada') <> 'cancelada'
    ), 0) > (s ->> 'capacidade')::integer
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.plano_tatico: as entradas do sistema % passam da capacidade (D-358)', v_recusado
      USING ERRCODE = 'check_violation';
  END IF;
END
$$;

CREATE FUNCTION central.salvar_rascunho_do_plano_tatico(
  p_fazenda_id uuid, p_ano integer, p_entrada jsonb, p_autor_id uuid, p_revisao_esperada integer DEFAULT NULL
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
  PERFORM central.conferir_plano_tatico(p_fazenda_id, p_entrada);
  PERFORM central.marcar_autor_da_api(p_autor_id);
  PERFORM pg_advisory_xact_lock(hashtextextended('central.documento:' || p_fazenda_id::text || ':plano_tatico', 0));

  v_documento := central.documento_do_nucleo(p_fazenda_id, 'plano_tatico', p_ano);
  IF v_documento IS NULL THEN
    v_documento := gen_random_uuid();
    INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (v_documento, p_fazenda_id, 'plano_tatico', p_ano);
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

CREATE FUNCTION central.publicar_plano_tatico(
  p_fazenda_id uuid, p_ano integer, p_entrada jsonb, p_vigente_desde date, p_autor_id uuid,
  p_revisao_esperada integer DEFAULT NULL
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
  PERFORM central.conferir_plano_tatico(p_fazenda_id, p_entrada);
  PERFORM central.marcar_autor_da_api(p_autor_id);
  PERFORM pg_advisory_xact_lock(hashtextextended('central.documento:' || p_fazenda_id::text || ':plano_tatico', 0));

  v_documento := central.documento_do_nucleo(p_fazenda_id, 'plano_tatico', p_ano);
  IF v_documento IS NULL THEN
    RAISE EXCEPTION 'central.documento: plano tático da fazenda não existe (D-357)' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO v_documento_lido FROM central.documento d WHERE d.id = v_documento;
  IF v_documento_lido.requer_aprovacao THEN
    RAISE EXCEPTION 'documento_requer_aprovacao' USING ERRCODE = 'P0001';
  END IF;
  IF v_documento_lido.travado_por IS NOT NULL AND v_documento_lido.travado_por <> p_autor_id THEN
    RAISE EXCEPTION 'documento_travado' USING ERRCODE = 'lock_not_available';
  END IF;
  PERFORM central.conferir_revisao_do_documento(v_documento, p_revisao_esperada);

  SELECT max(v.numero) INTO v_vigente FROM central.documento_versao v
  WHERE v.documento_id = v_documento AND v.estado = 'publicada';
  SELECT * INTO v_versao FROM central.documento_versao v WHERE v.documento_id = v_documento AND v.estado <> 'publicada';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.documento_versao: o plano tático não tem rascunho para publicar (D-357)'
      USING ERRCODE = 'no_data_found';
  END IF;
  IF v_versao.numero <> coalesce(v_vigente, 0) + 1 THEN
    RAISE EXCEPTION 'central.documento_versao: a versão do plano tático não é a próxima (D-357)'
      USING ERRCODE = 'serialization_failure';
  END IF;

  UPDATE central.documento_versao SET entrada = p_entrada WHERE id = v_versao.id;
  UPDATE central.documento_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id;
  UPDATE central.documento SET estado = 'publicado', versao_publicada_id = v_versao.id, revisao = revisao + 1
  WHERE id = v_documento;
  RETURN v_versao.id;
END
$$;

CREATE FUNCTION central.giros_do_plano_tatico(p_fazenda_id uuid, p_ano integer)
RETURNS TABLE (data date, cabecas integer)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT g.entrada, g.cabecas
  FROM central.confinamento_giro g
  WHERE g.fazenda_id = p_fazenda_id
    AND extract(year FROM g.entrada) = p_ano
  ORDER BY g.entrada, g.id
$$;

REVOKE ALL ON FUNCTION central.conferir_plano_tatico(uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.salvar_rascunho_do_plano_tatico(uuid, integer, jsonb, uuid, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.publicar_plano_tatico(uuid, integer, jsonb, date, uuid, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.giros_do_plano_tatico(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.conferir_plano_tatico(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION central.salvar_rascunho_do_plano_tatico(uuid, integer, jsonb, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION central.publicar_plano_tatico(uuid, integer, jsonb, date, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION central.giros_do_plano_tatico(uuid, integer) TO service_role;
