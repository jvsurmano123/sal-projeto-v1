CREATE INDEX despesa_do_consultor_foto_ref_ix ON central.despesa_do_consultor (foto_ref) WHERE foto_ref IS NOT NULL;

CREATE POLICY evento_foto_de_visita_so_para_a_maxima ON central.evento_foto AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (SELECT central.eh_da_maxima())
    OR EXISTS (
      SELECT 1 FROM central.evento e
      WHERE e.id = evento_foto.evento_id AND e.fazenda_id = evento_foto.fazenda_id
        AND e.tipo NOT IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
          'visita_encerrada', 'acao_gerada', 'acao_validada', 'acao_reaberta')
    )
  );

CREATE FUNCTION central.foto_no_extrato_do_cliente(p_caminho text) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.evento_foto ef
    JOIN central.fazenda f ON f.id = ef.fazenda_id
    JOIN central.despesa_do_consultor d ON d.foto_ref = ef.caminho AND d.situacao = 'aprovada'
    JOIN central.despesa_parte pt ON pt.despesa_id = d.id AND pt.cliente_id = f.cliente_id AND pt.repassar
    WHERE ef.caminho = p_caminho AND central.ve_valores_em_reais_do_cliente(f.cliente_id)
  )
$$;

REVOKE ALL ON FUNCTION central.foto_no_extrato_do_cliente(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.foto_no_extrato_do_cliente(text) TO authenticated;

CREATE POLICY campo_fotos_de_visita_so_para_a_maxima ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    bucket_id IS DISTINCT FROM 'campo-fotos'
    OR (SELECT central.eh_da_maxima())
    OR EXISTS (SELECT 1 FROM central.evento_foto ef WHERE ef.caminho = objects.name)
    OR central.foto_no_extrato_do_cliente(objects.name)
  );

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('relatorio-fotos', 'relatorio-fotos', false, 524288, ARRAY['image/jpeg']);

CREATE POLICY relatorio_fotos_le_a_maxima ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'relatorio-fotos'
    AND (SELECT central.eh_da_maxima())
    AND split_part(name, '/', 1) IN (
      SELECT vf.fazenda_id::text FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo NOT IN ('usuario_fazenda', 'dono_cliente')
    )
    AND (SELECT central.sessao_cumpre_o_segundo_fator())
  );
