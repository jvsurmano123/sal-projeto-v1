CREATE FUNCTION central.consultor_publica_o_fechamento(p_fazenda_id uuid, p_autor_id uuid) RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id
      AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo = 'consultor_responsavel'
  ) THEN
    RAISE EXCEPTION 'central.fechamento_consumo: só o consultor responsável publica o fechamento (D-307)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
END
$$;

CREATE FUNCTION central.mes_esta_fechado(p_fazenda_id uuid, p_dia date) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM central.documento d
    JOIN central.documento_versao v ON v.documento_id = d.id AND v.fazenda_id = d.fazenda_id
    WHERE d.fazenda_id = p_fazenda_id
      AND v.estado = 'publicada'
      AND d.tipo = 'fechamento_consumo'
      AND d.ano = extract(year FROM p_dia)::integer
      AND (v.entrada ->> 'mes')::integer = extract(month FROM p_dia)::integer
  )
$$;

CREATE FUNCTION central.publicar_fechamento(
  p_fazenda_id uuid, p_ano integer, p_mes integer, p_entrada jsonb, p_autor_id uuid, p_comentario text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_documento uuid;
  v_numero integer;
  v_vigente_desde date;
BEGIN
  PERFORM central.consultor_publica_o_fechamento(p_fazenda_id, p_autor_id);
  IF p_mes < 1 OR p_mes > 12 THEN
    RAISE EXCEPTION 'central.fechamento_consumo: mês % inválido (D-086)', p_mes USING ERRCODE = 'check_violation';
  END IF;
  IF jsonb_typeof(p_entrada) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'central.fechamento_consumo: fechamento sem conteúdo (D-724)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.fechamento_consumo:' || p_fazenda_id::text || ':' || p_ano::text, 0));

  v_documento := central.documento_do_nucleo(p_fazenda_id, 'fechamento_consumo', p_ano);
  IF v_documento IS NULL THEN
    v_documento := gen_random_uuid();
    INSERT INTO central.documento (id, fazenda_id, tipo, ano)
    VALUES (v_documento, p_fazenda_id, 'fechamento_consumo', p_ano);
  END IF;

  SELECT coalesce(max(dv.numero), 0) + 1 INTO v_numero FROM central.documento_versao dv WHERE dv.documento_id = v_documento;
  v_vigente_desde := (make_date(p_ano, p_mes, 1) + interval '1 month - 1 day')::date;

  INSERT INTO central.documento_versao (
    id, fazenda_id, documento_id, numero, estado, vigente_desde, publicado_por, publicado_em, entrada, regra_versao, resumo_impacto
  )
  VALUES (
    gen_random_uuid(), p_fazenda_id, v_documento, v_numero, 'publicada', v_vigente_desde, p_autor_id, now(),
    jsonb_set(p_entrada, '{comentario}', CASE WHEN p_comentario IS NULL THEN 'null'::jsonb ELSE to_jsonb(p_comentario) END, true), '1',
    'Fechamento de consumo de ' || lpad(p_mes::text, 2, '0') || '/' || p_ano::text || ' entregue'
  );

  UPDATE central.documento
  SET estado = 'publicado', versao_publicada_id = (
    SELECT dv.id FROM central.documento_versao dv WHERE dv.documento_id = v_documento AND dv.numero = v_numero
  )
  WHERE id = v_documento;

  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('documento_versao', v_documento, 'insert',
    NULL, jsonb_build_object('tipo', 'fechamento_consumo', 'ano', p_ano, 'mes', p_mes, 'numero', v_numero), p_autor_id, 'api');

  RETURN jsonb_build_object('versao', v_numero, 'vigente_desde', v_vigente_desde);
END
$$;

REVOKE ALL ON FUNCTION central.consultor_publica_o_fechamento(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION central.mes_esta_fechado(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.mes_esta_fechado(uuid, date) TO authenticated, service_role;
REVOKE ALL ON FUNCTION central.publicar_fechamento(uuid, integer, integer, jsonb, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_fechamento(uuid, integer, integer, jsonb, uuid, text) TO service_role;
