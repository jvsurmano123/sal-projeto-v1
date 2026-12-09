CREATE FUNCTION central.pacote_do_consultor(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_fuso text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = (SELECT auth.uid()) AND u.tipo = 'maxima' AND u.ativo)
    OR NOT EXISTS (SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.fazenda_id = p_fazenda_id) THEN
    RAISE EXCEPTION 'central.pacote_do_consultor: só a Máxima com vínculo na fazenda lê este pacote'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = p_fazenda_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.pacote_do_consultor: fazenda % não encontrada', p_fazenda_id
      USING ERRCODE = 'no_data_found';
  END IF;

  RETURN jsonb_build_object(
    'roteiro', coalesce((
      SELECT d.conteudo
      FROM central.padrao_documento d
      JOIN central.padrao_versao v ON v.id = d.padrao_versao_id
      WHERE d.padrao_tipo = 'roteiro_visita' AND v.estado = 'publicada'
        AND v.numero = central.padrao_vigente_numero('roteiro_visita')
      LIMIT 1), '{}'::jsonb),
    'agenda', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', vi.id, 'dia', vi.dia, 'hora', vi.hora,
        'objetivo', vi.objetivo, 'situacao', vi.situacao) ORDER BY vi.dia, vi.hora)
      FROM central.visita vi
      WHERE vi.fazenda_id = p_fazenda_id AND vi.consultor_id = (SELECT auth.uid())), '[]'::jsonb),
    'acoes', coalesce((
      SELECT jsonb_agg(x ORDER BY x ->> 'prazo')
      FROM jsonb_array_elements(central.acoes_do_campo(p_fazenda_id, v_fuso)) x
      WHERE x ->> 'responsavelId' = (SELECT auth.uid())::text), '[]'::jsonb)
  );
END
$$;

REVOKE ALL ON FUNCTION central.pacote_do_consultor(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pacote_do_consultor(uuid) TO authenticated;
