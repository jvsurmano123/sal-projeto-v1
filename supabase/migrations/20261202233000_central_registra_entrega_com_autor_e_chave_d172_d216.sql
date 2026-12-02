CREATE FUNCTION central.registrar_entrega(
  p_id uuid,
  p_fazenda_id uuid,
  p_documento_versao_id uuid,
  p_arquivo_caminho text,
  p_arquivo_sha256 text,
  p_arquivo_bytes bigint,
  p_autor_id uuid,
  p_entregue_em timestamptz,
  p_comentario text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_entrega central.entrega;
BEGIN
  PERFORM central.marcar_autor_da_api(p_autor_id);

  INSERT INTO central.entrega (
    id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes,
    entregue_por, entregue_em, comentario_consultor
  )
  VALUES (
    p_id, p_fazenda_id, p_documento_versao_id, p_arquivo_caminho, p_arquivo_sha256, p_arquivo_bytes,
    p_autor_id, p_entregue_em, p_comentario
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT * INTO v_entrega FROM central.entrega e WHERE e.id = p_id;
  IF v_entrega.fazenda_id <> p_fazenda_id OR v_entrega.documento_versao_id <> p_documento_versao_id THEN
    RAISE EXCEPTION 'central.entrega: a chave % já é de outra entrega (ENG-090)', p_id
      USING ERRCODE = 'unique_violation';
  END IF;

  RETURN jsonb_build_object(
    'id', v_entrega.id,
    'fazenda_id', v_entrega.fazenda_id,
    'documento_versao_id', v_entrega.documento_versao_id,
    'arquivo_caminho', v_entrega.arquivo_caminho,
    'arquivo_sha256', v_entrega.arquivo_sha256,
    'arquivo_bytes', v_entrega.arquivo_bytes,
    'entregue_por', v_entrega.entregue_por,
    'entregue_em', v_entrega.entregue_em,
    'comentario_consultor', v_entrega.comentario_consultor
  );
END
$$;

REVOKE ALL ON FUNCTION central.registrar_entrega(uuid, uuid, uuid, text, text, bigint, uuid, timestamptz, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_entrega(uuid, uuid, uuid, text, text, bigint, uuid, timestamptz, text)
  TO service_role;
