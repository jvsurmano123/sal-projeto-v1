CREATE FUNCTION central.entregas_da_regiao(p_desde date) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
BEGIN
  IF v_eu IS NULL OR NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.entregas_da_regiao exige sessão com o segundo fator' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'contratos', coalesce((
      SELECT jsonb_agg(jsonb_build_object('fazenda_id', item ->> 'fazendaId', 'inicio', c.inicio))
      FROM central.contrato c
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(c.fazendas) = 'array' THEN c.fazendas ELSE '[]'::jsonb END
      ) AS item
      WHERE c.situacao = 'vigente'
    ), '[]'::jsonb),
    'ajustes', coalesce((
      SELECT jsonb_agg(jsonb_build_object('fazenda_id', a.fazenda_id, 'chave', a.chave, 'valor', a.valor))
      FROM central.padrao_ajuste_fazenda a
      WHERE a.padrao_tipo = 'alertas'
        AND a.ativo
        AND a.chave IN ('entrega.relatorio_dias', 'entrega.fechamento_dia', 'entrega.pan_dia')
    ), '[]'::jsonb),
    'visitas', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'visita_id', v.id,
        'fazenda_id', v.fazenda_id,
        'consultor_id', v.consultor_id,
        'dia', v.dia,
        'relatorio_entregue_em', (
          SELECT min((e.entregue_em AT TIME ZONE f.fuso)::date)
          FROM central.documento d
          JOIN central.documento_versao dv ON dv.documento_id = d.id
          JOIN central.entrega e ON e.documento_versao_id = dv.id
          WHERE d.visita_id = v.id
            AND d.tipo = 'relatorio_visita'
        )
      ) ORDER BY v.dia, v.id)
      FROM central.visita v
      JOIN central.fazenda f ON f.id = v.fazenda_id
      WHERE v.situacao = 'concluida'
        AND v.dia >= p_desde
    ), '[]'::jsonb),
    'fechamentos', coalesce((
      SELECT jsonb_agg(jsonb_build_object('fazenda_id', x.fazenda_id, 'mes', x.mes, 'publicado_em', x.publicado_em))
      FROM (
        SELECT d.fazenda_id,
          d.ano::text || '-' || lpad(dv.entrada ->> 'mes', 2, '0') AS mes,
          min((dv.publicado_em AT TIME ZONE f.fuso)::date) AS publicado_em
        FROM central.documento d
        JOIN central.documento_versao dv ON dv.documento_id = d.id AND dv.fazenda_id = d.fazenda_id
        JOIN central.fazenda f ON f.id = d.fazenda_id
        WHERE d.tipo = 'fechamento_consumo'
          AND dv.estado = 'publicada'
          AND dv.publicado_em IS NOT NULL
          AND dv.entrada ? 'mes'
          AND d.ano >= extract(year FROM p_desde)::integer - 1
        GROUP BY d.fazenda_id, d.ano, dv.entrada ->> 'mes'
      ) x
    ), '[]'::jsonb),
    'pans', coalesce((
      SELECT jsonb_agg(jsonb_build_object('fazenda_id', x.fazenda_id, 'ano', x.ano, 'entregue_em', x.entregue_em))
      FROM (
        SELECT d.fazenda_id, d.ano, min((e.entregue_em AT TIME ZONE f.fuso)::date) AS entregue_em
        FROM central.documento d
        JOIN central.documento_versao dv ON dv.documento_id = d.id
        JOIN central.entrega e ON e.documento_versao_id = dv.id
        JOIN central.fazenda f ON f.id = d.fazenda_id
        WHERE d.tipo = 'pan'
          AND d.ano >= extract(year FROM p_desde)::integer
        GROUP BY d.fazenda_id, d.ano
      ) x
    ), '[]'::jsonb)
  );
END
$$;
REVOKE ALL ON FUNCTION central.entregas_da_regiao(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.entregas_da_regiao(date) TO authenticated, service_role;
