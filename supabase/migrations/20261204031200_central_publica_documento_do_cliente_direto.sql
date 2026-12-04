CREATE OR REPLACE FUNCTION central.publicar_documento_do_cliente(
  p_fazenda_id uuid, p_tipo text, p_entrada jsonb, p_autor_id uuid, p_ano integer, p_vigente_desde date,
  p_revisao_esperada integer DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_documento uuid;
  v_documento_lido central.documento;
  v_versao central.documento_versao;
  v_vigente integer;
BEGIN
  IF p_tipo NOT IN ('projecao_rebanho') THEN
    RAISE EXCEPTION 'central.documento: tipo % sem publicação do cliente (D-724)', p_tipo USING ERRCODE = 'check_violation';
  END IF;
  IF jsonb_typeof(p_entrada) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'central.documento: publicação sem entrada (D-724)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM central.marcar_autor_da_api(p_autor_id);
  PERFORM pg_advisory_xact_lock(hashtextextended('central.documento:' || p_fazenda_id::text || ':' || p_tipo, 0));
  v_documento := central.documento_do_nucleo(p_fazenda_id, p_tipo, p_ano);
  IF v_documento IS NULL THEN
    RAISE EXCEPTION 'central.documento: documento % da fazenda não existe (D-724)', p_tipo USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO v_documento_lido FROM central.documento d WHERE d.id = v_documento;
  IF v_documento_lido.travado_por IS NOT NULL AND v_documento_lido.travado_por <> p_autor_id THEN
    RAISE EXCEPTION 'documento_travado' USING ERRCODE = 'lock_not_available';
  END IF;
  PERFORM central.conferir_revisao_do_documento(v_documento, p_revisao_esperada);
  SELECT max(v.numero) INTO v_vigente FROM central.documento_versao v
  WHERE v.documento_id = v_documento AND v.estado = 'publicada';
  SELECT * INTO v_versao FROM central.documento_versao v WHERE v.documento_id = v_documento AND v.estado <> 'publicada';
  IF NOT FOUND OR v_versao.numero <> coalesce(v_vigente, 0) + 1 THEN
    RAISE EXCEPTION 'central.documento_versao: não há rascunho na próxima versão (D-724)'
      USING ERRCODE = 'serialization_failure';
  END IF;
  UPDATE central.documento_versao
  SET entrada = p_entrada, padrao_versoes = '{}'::jsonb, regra_versao = '1.0.0'
  WHERE id = v_versao.id;
  UPDATE central.documento_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id;
  UPDATE central.documento SET estado = 'publicado', versao_publicada_id = v_versao.id, revisao = revisao + 1
  WHERE id = v_documento;
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.publicar_documento_do_cliente(uuid, text, jsonb, uuid, integer, date, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_documento_do_cliente(uuid, text, jsonb, uuid, integer, date, integer)
  TO service_role;
