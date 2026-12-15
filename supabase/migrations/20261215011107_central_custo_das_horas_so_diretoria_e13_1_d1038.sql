CREATE OR REPLACE FUNCTION central.custo_das_horas_por_cliente(p_competencia date)
RETURNS TABLE (cliente_id uuid, custo_das_horas numeric)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_fim date;
BEGIN
  IF p_competencia IS NULL OR p_competencia <> date_trunc('month', p_competencia)::date THEN
    RAISE EXCEPTION 'central.custo_das_horas_por_cliente: a competência é o primeiro dia do mês'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;
  v_fim := (p_competencia + interval '1 month')::date;
  RETURN QUERY
  WITH fazendas_que_vejo AS (
    SELECT DISTINCT vf.fazenda_id
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo IN ('diretoria', 'diretoria_tecnica')
      AND (SELECT central.sou_da_diretoria())
      AND (SELECT central.sessao_cumpre_o_segundo_fator())
  ),
  tempos AS (
    SELECT tp.tipo, tp.horas FROM central.tempo_padrao_de_escritorio() tp
  ),
  atividades AS (
    SELECT v.consultor_id, f.cliente_id, v.dia,
      extract(epoch FROM (v.checkout_em - v.checkin_em)) / 3600.0 AS horas
    FROM central.visita v
    JOIN central.fazenda f ON f.id = v.fazenda_id
    WHERE v.situacao = 'concluida'
      AND v.checkin_em IS NOT NULL AND v.checkout_em IS NOT NULL AND v.checkout_em > v.checkin_em
      AND v.dia >= p_competencia AND v.dia < v_fim
      AND v.fazenda_id IN (SELECT q.fazenda_id FROM fazendas_que_vejo q)
    UNION ALL
    SELECT e.entregue_por, f.cliente_id, (e.entregue_em AT TIME ZONE 'America/Cuiaba')::date, t.horas
    FROM central.entrega e
    JOIN central.fazenda f ON f.id = e.fazenda_id
    JOIN central.documento_versao dv ON dv.id = e.documento_versao_id AND dv.fazenda_id = e.fazenda_id
    JOIN central.documento d ON d.id = dv.documento_id
    JOIN tempos t ON t.tipo = d.tipo
    WHERE (e.entregue_em AT TIME ZONE 'America/Cuiaba')::date >= p_competencia
      AND (e.entregue_em AT TIME ZONE 'America/Cuiaba')::date < v_fim
      AND e.fazenda_id IN (SELECT q.fazenda_id FROM fazendas_que_vejo q)
  ),
  valoradas AS (
    SELECT a.cliente_id, a.horas,
      (
        SELECT ch.valor_por_hora FROM central.custo_hora_do_consultor ch
        WHERE ch.usuario_id = a.consultor_id AND ch.vigente_desde <= a.dia
        ORDER BY ch.vigente_desde DESC LIMIT 1
      ) AS taxa
    FROM atividades a
    WHERE a.horas > 0
  )
  SELECT va.cliente_id,
    CASE WHEN bool_and(va.taxa IS NOT NULL) THEN round(sum(va.horas * va.taxa), 2) END
  FROM valoradas va
  GROUP BY va.cliente_id;
END
$$;
REVOKE ALL ON FUNCTION central.custo_das_horas_por_cliente(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.custo_das_horas_por_cliente(date) TO authenticated, service_role;

COMMENT ON FUNCTION central.custo_das_horas_por_cliente(date) IS
  'Custo das horas por cliente no mês; só a diretoria com segundo fator recebe linhas, o gestor da região vê só horas e despesas (D-1030, D-1038).';
