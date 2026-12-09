CREATE OR REPLACE FUNCTION central.pode_ver_acao_do_plano(p_fazenda_id uuid, p_responsavel_id uuid, p_retiro_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH quem AS (
    SELECT
      EXISTS (
        SELECT 1 FROM central.vinculo_fazenda vf
        WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.fazenda_id = p_fazenda_id
          AND vf.papel_vinculo = 'dono_cliente'
      ) OR EXISTS (
        SELECT 1 FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = (SELECT auth.uid()) AND uf.fazenda_id = p_fazenda_id AND uf.ativo
          AND uf.perfil IN ('admin', 'gerente')
      ) OR EXISTS (
        SELECT 1 FROM central.equipe_maxima em
        WHERE em.usuario_id = (SELECT auth.uid()) AND em.ativo
      ) AS ve_tudo,
      (
        SELECT uf.perfil FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = (SELECT auth.uid()) AND uf.fazenda_id = p_fazenda_id AND uf.ativo
        LIMIT 1
      ) AS perfil,
      (
        SELECT coalesce(uf.retiros, '{}') FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = (SELECT auth.uid()) AND uf.fazenda_id = p_fazenda_id AND uf.ativo
        LIMIT 1
      ) AS retiros
  )
  SELECT CASE
    WHEN (SELECT ve_tudo FROM quem) THEN true
    WHEN p_responsavel_id = (SELECT auth.uid()) THEN true
    WHEN (SELECT perfil FROM quem) = 'capataz'
      AND p_retiro_id IS NOT NULL
      AND p_retiro_id = ANY ((SELECT retiros FROM quem)) THEN true
    ELSE false
  END
$$;
REVOKE ALL ON FUNCTION central.pode_ver_acao_do_plano(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pode_ver_acao_do_plano(uuid, uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION central.acoes_do_campo(p_fazenda_id uuid, p_fuso text) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF to_regclass('central.acao_do_plano') IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'retiroId', a.retiro_id, 'titulo', a.titulo,
      'detalhe', a.detalhe, 'area', a.area, 'prioridade', a.prioridade, 'prazo', a.prazo,
      'responsavelId', a.responsavel_id, 'origem', a.origem,
      'situacao', CASE WHEN a.situacao = 'aberta' THEN 'aberta' ELSE 'feita' END,
      'feitaEm', (a.feita_em AT TIME ZONE p_fuso)::date) ORDER BY a.prazo, a.id)
    FROM central.acao_do_plano a WHERE a.fazenda_id = p_fazenda_id AND a.situacao <> 'cancelada'
      AND central.pode_ver_acao_do_plano(a.fazenda_id, a.responsavel_id, a.retiro_id)), '[]'::jsonb);
END
$$;
REVOKE ALL ON FUNCTION central.acoes_do_campo(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.acoes_do_campo(uuid, text) TO authenticated, service_role;

DROP POLICY acao_do_plano_le_quem_pode ON central.acao_do_plano;
CREATE POLICY acao_do_plano_le_quem_pode ON central.acao_do_plano
  FOR SELECT TO authenticated
  USING (central.pode_ver_acao_do_plano(fazenda_id, responsavel_id, retiro_id));
