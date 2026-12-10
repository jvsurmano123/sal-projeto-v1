CREATE FUNCTION central.consumo_de_suplementos_no_periodo(p_fazenda_id uuid, p_desde date)
RETURNS TABLE (suplemento_id uuid, sacos numeric)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (e.payload ->> 'suplementoId')::uuid, sum((e.payload ->> 'sacos')::numeric)
  FROM central.evento e
  WHERE e.fazenda_id = p_fazenda_id
    AND e.tipo = 'distribuicao'
    AND e.situacao = 'aceito'
    AND e.dia_fato >= p_desde
    AND e.payload ->> 'suplementoId' IS NOT NULL
  GROUP BY 1
$$;
REVOKE ALL ON FUNCTION central.consumo_de_suplementos_no_periodo(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.consumo_de_suplementos_no_periodo(uuid, date) TO service_role;

CREATE FUNCTION central.mortes_por_dia_no_periodo(p_fazenda_id uuid, p_desde date)
RETURNS TABLE (dia_fato date, cabecas numeric)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT e.dia_fato, sum((e.payload ->> 'cabecas')::numeric)
  FROM central.evento e
  WHERE e.fazenda_id = p_fazenda_id
    AND e.tipo = 'morte'
    AND e.situacao = 'aceito'
    AND e.dia_fato >= p_desde
  GROUP BY e.dia_fato
$$;
REVOKE ALL ON FUNCTION central.mortes_por_dia_no_periodo(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.mortes_por_dia_no_periodo(uuid, date) TO service_role;

CREATE FUNCTION central.total_de_cabecas_ativas(p_fazenda_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(sum(c.cabecas), 0)::integer
  FROM central.lote_composicao c
  JOIN central.lote l ON l.id = c.lote_id AND l.fazenda_id = c.fazenda_id
  WHERE c.fazenda_id = p_fazenda_id
    AND l.situacao = 'ativo'
$$;
REVOKE ALL ON FUNCTION central.total_de_cabecas_ativas(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.total_de_cabecas_ativas(uuid) TO service_role;

CREATE FUNCTION central.categorias_do_rebanho_ativo(p_fazenda_id uuid)
RETURNS TABLE (categoria_id uuid)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT DISTINCT c.categoria_id
  FROM central.lote_composicao c
  JOIN central.lote l ON l.id = c.lote_id AND l.fazenda_id = c.fazenda_id
  WHERE c.fazenda_id = p_fazenda_id
    AND c.cabecas > 0
    AND l.situacao = 'ativo'
$$;
REVOKE ALL ON FUNCTION central.categorias_do_rebanho_ativo(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.categorias_do_rebanho_ativo(uuid) TO service_role;

CREATE FUNCTION central.categorias_com_plano_no_pan(p_fazenda_id uuid, p_ano integer, p_mes integer)
RETURNS TABLE (categoria_id uuid)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT DISTINCT i.categoria_id
  FROM central.documento d
  JOIN central.pan_item i ON i.documento_versao_id = d.versao_publicada_id
  WHERE d.fazenda_id = p_fazenda_id
    AND d.tipo = 'pan'
    AND d.ano = p_ano
    AND d.versao_publicada_id IS NOT NULL
    AND i.mes = p_mes
$$;
REVOKE ALL ON FUNCTION central.categorias_com_plano_no_pan(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.categorias_com_plano_no_pan(uuid, integer, integer) TO service_role;

CREATE FUNCTION central.itens_sanitarios_aplicados(p_fazenda_id uuid, p_ano integer)
RETURNS TABLE (item_id uuid)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT DISTINCT (e.payload ->> 'itemId')::uuid
  FROM central.evento e
  WHERE e.fazenda_id = p_fazenda_id
    AND e.tipo = 'aplicacao_sanitaria'
    AND e.situacao = 'aceito'
    AND e.dia_fato >= make_date(p_ano, 1, 1)
    AND e.dia_fato < make_date(p_ano + 1, 1, 1)
    AND e.payload ->> 'itemId' IS NOT NULL
$$;
REVOKE ALL ON FUNCTION central.itens_sanitarios_aplicados(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.itens_sanitarios_aplicados(uuid, integer) TO service_role;
