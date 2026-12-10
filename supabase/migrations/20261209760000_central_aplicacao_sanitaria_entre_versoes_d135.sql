DROP FUNCTION central.itens_sanitarios_aplicados(uuid, integer);
CREATE FUNCTION central.itens_sanitarios_aplicados(p_fazenda_id uuid, p_ano integer)
RETURNS TABLE (categoria_id uuid, produto_id uuid, mes integer)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT DISTINCT i.categoria_id, i.produto_id, i.mes::integer
  FROM central.evento e
  JOIN central.calendario_sanitario_item i
    ON i.id = (e.payload ->> 'itemId')::uuid AND i.fazenda_id = e.fazenda_id
  WHERE e.fazenda_id = p_fazenda_id
    AND e.tipo = 'aplicacao_sanitaria'
    AND e.situacao = 'aceito'
    AND e.dia_fato >= make_date(p_ano, 1, 1)
    AND e.dia_fato < make_date(p_ano + 1, 1, 1)
    AND e.payload ->> 'itemId' IS NOT NULL
$$;
REVOKE ALL ON FUNCTION central.itens_sanitarios_aplicados(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.itens_sanitarios_aplicados(uuid, integer) TO service_role;
