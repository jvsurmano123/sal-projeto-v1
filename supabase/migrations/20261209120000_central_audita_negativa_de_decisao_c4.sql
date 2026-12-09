CREATE FUNCTION central.registrar_negativa_de_decisao(
  p_fazenda_id uuid, p_evento_id uuid, p_decisor_id uuid, p_codigo text
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM central.evento e WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id) THEN
    RAISE EXCEPTION 'central.evento: o lançamento % não é da fazenda', p_evento_id USING ERRCODE = 'no_data_found';
  END IF;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('evento', p_evento_id, 'insert', NULL, jsonb_build_object('negativa_de_decisao', p_codigo), p_decisor_id, 'api');
END
$$;

REVOKE ALL ON FUNCTION central.registrar_negativa_de_decisao(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_negativa_de_decisao(uuid, uuid, uuid, text) TO service_role;
