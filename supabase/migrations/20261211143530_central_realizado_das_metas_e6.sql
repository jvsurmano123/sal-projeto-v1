CREATE FUNCTION central.realizado_das_metas(p_fazenda_id uuid, p_ano integer)
RETURNS TABLE (indicador text, mes integer, valor numeric)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH mortes AS (
    SELECT extract(month FROM e.dia_fato)::integer AS mes,
           sum(coalesce((e.payload ->> 'cabecas')::numeric, 0)) AS quantidade
    FROM central.evento e
    WHERE e.fazenda_id = p_fazenda_id
      AND e.tipo = 'morte'
      AND e.situacao = 'aceito'
      AND e.dia_fato >= make_date(p_ano, 1, 1)
      AND e.dia_fato < make_date(p_ano + 1, 1, 1)
    GROUP BY 1
  ),
  rebanho AS (SELECT greatest(central.total_de_cabecas_ativas(p_fazenda_id), 0)::numeric AS quantidade)
  SELECT 'mortalidade'::text, m.mes, round((m.quantidade * 100) / (r.quantidade + m.quantidade), 2)
  FROM mortes m, rebanho r
  WHERE m.quantidade > 0
  ORDER BY 1, 2
$$;
REVOKE ALL ON FUNCTION central.realizado_das_metas(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.realizado_das_metas(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION central.total_de_cabecas_ativas(uuid) TO authenticated;
