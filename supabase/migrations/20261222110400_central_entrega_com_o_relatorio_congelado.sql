ALTER TABLE central.entrega ADD COLUMN relatorio jsonb;

ALTER TABLE central.entrega ADD CONSTRAINT entrega_relatorio_ck CHECK (
  relatorio IS NULL OR (
    jsonb_typeof(relatorio) = 'object'
    AND relatorio ?& ARRAY['dia', 'consultor', 'resumo', 'combinamos', 'marca', 'marcaDaEdicao']
    AND jsonb_typeof(relatorio -> 'combinamos') = 'array'
  )
);

CREATE FUNCTION central.entregar_relatorio_montado_da_visita(
  p_entrega_id uuid,
  p_visita_id uuid,
  p_documento_id uuid,
  p_versao_id uuid,
  p_numero integer,
  p_arquivo_caminho text,
  p_arquivo_sha256 text,
  p_arquivo_bytes bigint,
  p_autor_id uuid,
  p_entregue_em timestamptz,
  p_relatorio jsonb,
  p_comentario text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_visita central.visita;
  v_fuso text;
  v_documento uuid;
  v_existente central.entrega;
  v_ultima jsonb;
  v_vigente integer;
  v_relatorio_da_ultima jsonb;
BEGIN
  PERFORM central.marcar_autor_da_api(p_autor_id);
  SELECT * INTO v_visita FROM central.visita v WHERE v.id = p_visita_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'visita_inexistente' USING ERRCODE = 'no_data_found',
      DETAIL = 'central.entrega: a visita do relatório não existe (D-317)';
  END IF;
  IF v_visita.situacao <> 'concluida' OR v_visita.checkout_em IS NULL THEN
    RAISE EXCEPTION 'visita_sem_checkout' USING ERRCODE = 'check_violation',
      DETAIL = 'central.entrega: o relatório só é entregue depois do check-out da visita (D-317)';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id AND u.ativo AND u.tipo = 'maxima'
    WHERE vf.usuario_id = p_autor_id AND vf.fazenda_id = v_visita.fazenda_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'gestor_regiao', 'diretoria', 'diretoria_tecnica')
  ) THEN
    RAISE EXCEPTION 'relatorio_sem_permissao_de_entrega' USING ERRCODE = 'insufficient_privilege',
      DETAIL = 'central.entrega: entregam o consultor responsável, o gestor da região e a diretoria';
  END IF;
  IF btrim(coalesce(p_relatorio ->> 'resumo', '')) = '' THEN
    RAISE EXCEPTION 'relatorio_sem_resumo' USING ERRCODE = 'check_violation',
      DETAIL = 'central.entrega: o relatório da visita precisa do resumo';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.relatorio_visita:' || p_visita_id::text, 0));

  SELECT * INTO v_existente FROM central.entrega e WHERE e.id = p_entrega_id;
  IF FOUND THEN
    IF v_existente.fazenda_id <> v_visita.fazenda_id OR NOT EXISTS (
      SELECT 1
      FROM central.documento_versao dv
      JOIN central.documento d ON d.id = dv.documento_id
      WHERE dv.id = v_existente.documento_versao_id AND d.visita_id = p_visita_id
    ) THEN
      RAISE EXCEPTION 'central.entrega: a chave % já é de outra entrega (ENG-090)', p_entrega_id
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN central.json_da_entrega_do_relatorio(p_entrega_id);
  END IF;

  v_ultima := central.ultima_entrega_do_relatorio(p_visita_id);
  SELECT e.relatorio INTO v_relatorio_da_ultima FROM central.entrega e WHERE e.id = (v_ultima ->> 'id')::uuid;
  IF v_ultima IS NOT NULL
    AND v_relatorio_da_ultima ->> 'marca' = p_relatorio ->> 'marca'
    AND v_relatorio_da_ultima ->> 'marcaDaEdicao' = p_relatorio ->> 'marcaDaEdicao'
    AND (v_ultima ->> 'comentario_consultor') IS NOT DISTINCT FROM p_comentario THEN
    RETURN v_ultima;
  END IF;

  SELECT d.id INTO v_documento FROM central.documento d WHERE d.visita_id = p_visita_id;
  IF v_documento IS NULL THEN
    v_documento := p_documento_id;
    INSERT INTO central.documento (id, fazenda_id, tipo, ano, visita_id)
    VALUES (v_documento, v_visita.fazenda_id, 'relatorio_visita', extract(year FROM v_visita.dia)::integer, p_visita_id);
  END IF;

  SELECT coalesce(max(dv.numero), 0) INTO v_vigente FROM central.documento_versao dv WHERE dv.documento_id = v_documento;
  IF p_numero IS DISTINCT FROM v_vigente + 1 THEN
    RAISE EXCEPTION 'central.documento_versao: a versão % do relatório da visita não é a próxima (D-724)', p_numero
      USING ERRCODE = 'serialization_failure';
  END IF;

  SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = v_visita.fazenda_id;
  INSERT INTO central.documento_versao (
    id, fazenda_id, documento_id, numero, estado, vigente_desde, publicado_por, publicado_em, resumo_impacto
  )
  VALUES (
    p_versao_id, v_visita.fazenda_id, v_documento, p_numero, 'publicada', (p_entregue_em AT TIME ZONE v_fuso)::date,
    p_autor_id, now(), v_visita.objetivo
  );
  UPDATE central.documento
  SET estado = 'publicado', versao_publicada_id = p_versao_id, revisao = revisao + 1
  WHERE id = v_documento;

  INSERT INTO central.entrega (
    id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes,
    entregue_por, entregue_em, comentario_consultor, relatorio
  )
  VALUES (
    p_entrega_id, v_visita.fazenda_id, p_versao_id, p_arquivo_caminho, p_arquivo_sha256, p_arquivo_bytes,
    p_autor_id, p_entregue_em, p_comentario, p_relatorio
  );

  RETURN central.json_da_entrega_do_relatorio(p_entrega_id);
END
$$;

REVOKE ALL ON FUNCTION central.entregar_relatorio_montado_da_visita(
  uuid, uuid, uuid, uuid, integer, text, text, bigint, uuid, timestamptz, jsonb, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.entregar_relatorio_montado_da_visita(
  uuid, uuid, uuid, uuid, integer, text, text, bigint, uuid, timestamptz, jsonb, text
) TO service_role;
