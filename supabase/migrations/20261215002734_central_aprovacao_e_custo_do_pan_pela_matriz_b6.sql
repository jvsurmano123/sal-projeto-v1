DROP POLICY aprovacao_do_documento_le_por_vinculo ON central.aprovacao_do_documento;
CREATE POLICY aprovacao_do_documento_le_por_vinculo ON central.aprovacao_do_documento
  FOR SELECT TO authenticated
  USING (central.ve_pbc_e_entregas(fazenda_id));

CREATE OR REPLACE FUNCTION central.custos_dos_suplementos_do_pan_que_posso_ver()
RETURNS TABLE (id uuid, fazenda_id uuid, documento_versao_id uuid, suplemento_id uuid, custo_kg numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p.id, p.fazenda_id, p.documento_versao_id, p.suplemento_id, p.custo_kg
  FROM central.pan_suplemento p
  WHERE central.ve_valores_em_reais(p.fazenda_id)
    AND central.ve_pbc_e_entregas(p.fazenda_id)
    AND (SELECT central.sessao_cumpre_o_segundo_fator());
$$;

CREATE OR REPLACE FUNCTION central.gera_link_da_entrega(p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT central.ve_pbc_e_entregas(p_fazenda_id) AND EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.fazenda_id = p_fazenda_id
      AND (
        vf.papel_vinculo IN ('consultor_responsavel', 'dono_cliente')
        OR (
          vf.papel_vinculo = 'usuario_fazenda'
          AND EXISTS (
            SELECT 1
            FROM central.usuario_fazenda uf
            WHERE uf.usuario_id = vf.usuario_id
              AND uf.fazenda_id = p_fazenda_id
              AND uf.ativo
              AND uf.perfil IN ('admin', 'gerente')
          )
        )
      )
  )
$$;

CREATE OR REPLACE FUNCTION central.responder_nota_rapida(
  p_id uuid,
  p_fazenda_id uuid,
  p_evento_tipo text,
  p_evento_id uuid,
  p_nota integer DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
BEGIN
  IF NOT central.responde_nota_rapida(p_fazenda_id) THEN
    RAISE EXCEPTION 'central.nota_rapida: só o dono, o admin e o gerente da fazenda avaliam (D-964)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_evento_tipo = 'entrega' AND NOT central.ve_pbc_e_entregas(p_fazenda_id) THEN
    RAISE EXCEPTION 'central.nota_rapida: a entrega só é avaliada por quem vê o PBC e as entregas (D-1009)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_nota IS NOT NULL AND p_nota NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'nota_fora_da_escala' USING ERRCODE = 'check_violation',
      DETAIL = 'central.nota_rapida: a nota rápida vai de 1 a 5 (D-964)';
  END IF;
  IF NOT (
    (p_evento_tipo = 'visita' AND EXISTS (
      SELECT 1 FROM central.visita v
      WHERE v.id = p_evento_id AND v.fazenda_id = p_fazenda_id AND v.situacao = 'concluida'
    ))
    OR (p_evento_tipo = 'entrega' AND EXISTS (
      SELECT 1 FROM central.entrega e WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id
    ))
  ) THEN
    RAISE EXCEPTION 'evento_fora_da_fazenda' USING ERRCODE = 'no_data_found',
      DETAIL = 'central.nota_rapida: o evento avaliado não é desta fazenda (D-964)';
  END IF;
  PERFORM set_config('central.autor_id', v_eu::text, true);
  PERFORM set_config('central.via', 'app', true);
  INSERT INTO central.nota_rapida (id, fazenda_id, evento_tipo, evento_id, respondente_id, nota, dispensada)
  VALUES (p_id, p_fazenda_id, p_evento_tipo, p_evento_id, v_eu, p_nota, p_nota IS NULL)
  ON CONFLICT (evento_tipo, evento_id, respondente_id) DO NOTHING;
END
$$;

CREATE OR REPLACE FUNCTION central.eventos_para_avaliar(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN NOT central.responde_nota_rapida(p_fazenda_id) THEN '[]'::jsonb
    ELSE coalesce((
      SELECT jsonb_agg(x.evento ORDER BY x.momento DESC, x.evento ->> 'eventoId')
      FROM (
        SELECT
          jsonb_build_object('tipo', 'visita', 'eventoId', v.id, 'titulo', v.objetivo, 'quando', v.dia) AS evento,
          v.checkout_em AS momento
        FROM central.visita v
        WHERE v.fazenda_id = p_fazenda_id
          AND v.situacao = 'concluida'
          AND v.checkout_em >= now() - interval '30 days'
          AND NOT EXISTS (
            SELECT 1 FROM central.nota_rapida n
            WHERE n.evento_tipo = 'visita' AND n.evento_id = v.id AND n.respondente_id = (SELECT auth.uid())
          )
        UNION ALL
        SELECT
          jsonb_build_object(
            'tipo', 'entrega',
            'eventoId', e.id,
            'titulo', CASE d.tipo
              WHEN 'carga_suporte' THEN 'Lotação'
              WHEN 'planejamento_alimentar' THEN 'Planejamento forrageiro'
              WHEN 'pan' THEN 'PAN'
              WHEN 'fechamento_consumo' THEN 'Fechamento de consumo'
              WHEN 'relatorio_visita' THEN 'Relatório da visita'
              ELSE d.tipo
            END || ' · v' || dv.numero::text,
            'quando', e.entregue_em
          ),
          e.entregue_em
        FROM central.entrega e
        JOIN central.documento_versao dv ON dv.id = e.documento_versao_id
        JOIN central.documento d ON d.id = dv.documento_id
        WHERE e.fazenda_id = p_fazenda_id
          AND central.ve_pbc_e_entregas(p_fazenda_id)
          AND e.entregue_em >= now() - interval '30 days'
          AND NOT EXISTS (
            SELECT 1 FROM central.nota_rapida n
            WHERE n.evento_tipo = 'entrega' AND n.evento_id = e.id AND n.respondente_id = (SELECT auth.uid())
          )
      ) x
    ), '[]'::jsonb)
  END
$$;

NOTIFY pgrst, 'reload schema';
