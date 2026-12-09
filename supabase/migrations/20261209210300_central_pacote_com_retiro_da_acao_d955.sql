CREATE OR REPLACE FUNCTION central.acoes_do_campo(p_fazenda_id uuid, p_fuso text) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF to_regclass('central.acao_do_plano') IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'retiroId', a.retiro_id, 'titulo', a.titulo, 'detalhe', a.detalhe, 'area', a.area,
      'prioridade', a.prioridade, 'prazo', a.prazo, 'responsavelId', a.responsavel_id, 'origem', a.origem,
      'situacao', CASE WHEN a.situacao = 'aberta' THEN 'aberta' ELSE 'feita' END,
      'feitaEm', (a.feita_em AT TIME ZONE p_fuso)::date) ORDER BY a.prazo, a.id)
    FROM central.acao_do_plano a WHERE a.fazenda_id = p_fazenda_id AND a.situacao <> 'cancelada'), '[]'::jsonb);
END
$$;
REVOKE ALL ON FUNCTION central.acoes_do_campo(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.acoes_do_campo(uuid, text) TO authenticated, service_role;

