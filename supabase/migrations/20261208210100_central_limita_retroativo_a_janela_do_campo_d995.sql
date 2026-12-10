CREATE FUNCTION central.lancamento_na_janela_do_campo(p_fuso text, p_dia date, p_registrado_em timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT p_dia >= (p_registrado_em AT TIME ZONE p_fuso)::date - 62
$$;

REVOKE ALL ON FUNCTION central.lancamento_na_janela_do_campo(text, date, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.lancamento_na_janela_do_campo(text, date, timestamptz) TO service_role;

CREATE FUNCTION central.gravar_lancamento_do_campo_em_nome(
  p_evento jsonb, p_autor_id uuid, p_sessao_id uuid, p_aparelho_id text, p_decisao text, p_detalhe jsonb, p_agregados text[],
  p_efeitos jsonb, p_segredo_hash text, p_sequencia bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_id uuid := (p_evento ->> 'id')::uuid;
  v_fazenda uuid := (p_evento ->> 'fazendaId')::uuid;
  v_registrado_em timestamptz := (p_evento ->> 'registradoEm')::timestamptz;
  v_dia date := (p_evento ->> 'diaFato')::date;
  v_existente central.evento;
  v_decisao text := p_decisao;
  v_motivo text := 'invalido_no_servidor';
  v_detalhe jsonb := coalesce(p_detalhe, '{}'::jsonb);
  v_conflitos jsonb;
  v_fuso text;
  v_autor_ativo boolean;
  v_autor_desativado boolean := false;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || v_fazenda::text, 0));
  SELECT * INTO v_existente FROM central.evento WHERE id = v_id;
  IF FOUND THEN
    IF v_existente.fazenda_id <> v_fazenda OR v_existente.tipo <> p_evento ->> 'tipo' OR v_existente.autor_id <> p_autor_id
      OR v_existente.payload IS DISTINCT FROM p_evento -> 'payload' THEN
      RAISE EXCEPTION 'central.evento: a chave % já gravou outro conteúdo (ENG-090)', v_id USING ERRCODE = 'unique_violation';
    END IF;
    RETURN jsonb_build_object('situacao', v_existente.situacao, 'repetido', true);
  END IF;

  IF p_autor_id IS DISTINCT FROM p_sessao_id THEN
    IF coalesce(p_segredo_hash, '') = '' THEN
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'autor_fora_do_aparelho');
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM central.aparelho_da_pessoa a
      JOIN central.aparelho_da_pessoa s
        ON s.aparelho_id = a.aparelho_id AND s.usuario_id = p_sessao_id AND s.fazenda_id = a.fazenda_id
      WHERE a.aparelho_id = p_aparelho_id AND a.usuario_id = p_autor_id AND a.fazenda_id = v_fazenda
        AND a.registrado_em < v_registrado_em
        AND a.segredo_hash = p_segredo_hash
        AND s.segredo_hash = p_segredo_hash
    ) THEN
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'autor_fora_do_aparelho');
    END IF;
  END IF;

  SELECT u.ativo INTO v_autor_ativo FROM central.usuario u WHERE u.id = p_autor_id;
  IF v_autor_ativo IS DISTINCT FROM true THEN
    v_decisao := 'em_revisao';
    v_motivo := 'invalido_no_servidor';
    v_detalhe := v_detalhe || jsonb_build_object('motivo', 'autor_desativado');
    v_autor_desativado := true;
  ELSE
    IF NOT EXISTS (
      SELECT 1 FROM central.vinculo_fazenda vf WHERE vf.usuario_id = p_autor_id AND vf.fazenda_id = v_fazenda
    ) THEN
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'autor_de_outra_fazenda');
    END IF;

    SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = v_fazenda;
    IF v_fuso IS NULL OR NOT central.lancamento_na_janela_do_campo(v_fuso, v_dia, v_registrado_em) THEN
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'fora_da_janela_do_campo');
    END IF;
  END IF;

  IF coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = v_fazenda), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer', 'repetido', false);
  END IF;

  SELECT jsonb_agg(DISTINCT x.agregado) INTO v_conflitos
  FROM central.evento_agregado x
  WHERE NOT v_autor_desativado
    AND x.fazenda_id = v_fazenda AND x.agregado = ANY (p_agregados)
    AND x.versao > coalesce((p_evento -> 'versoesConhecidas' ->> x.agregado)::integer, 0)
    AND x.aparelho_id IS DISTINCT FROM p_aparelho_id;
  IF v_conflitos IS NOT NULL THEN
    v_decisao := 'em_revisao';
    v_motivo := 'conflito_versao';
    v_detalhe := v_detalhe || jsonb_build_object('agregados', v_conflitos);
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, versoes_conhecidas, payload,
    payload_versao, situacao, regra_versao)
  VALUES (v_id, v_fazenda, p_evento ->> 'tipo', v_dia, v_registrado_em, p_autor_id,
    'app_campo', p_aparelho_id, coalesce(p_evento -> 'versoesConhecidas', '{}'::jsonb), p_evento -> 'payload',
    (p_evento ->> 'payloadVersao')::integer, v_decisao, p_evento ->> 'regraVersao');

  IF v_decisao = 'aceito' THEN
    PERFORM central.aplicar_efeitos_do_campo(v_id, v_fazenda, p_autor_id, v_dia, p_efeitos);
    PERFORM central.registrar_agregados_do_campo(v_id, v_fazenda, p_aparelho_id,
      CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || v_fazenda::text] ELSE p_agregados END);
  ELSIF v_decisao = 'em_revisao' THEN
    INSERT INTO central.evento_revisao (fazenda_id, evento_id, motivo, detalhe) VALUES (v_fazenda, v_id, v_motivo, v_detalhe);
  END IF;
  RETURN jsonb_build_object('situacao', v_decisao, 'repetido', false, 'detalhe', v_detalhe);
END
$$;

REVOKE ALL ON FUNCTION central.gravar_lancamento_do_campo_em_nome(jsonb, uuid, uuid, text, text, jsonb, text[], jsonb, text, bigint)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_lancamento_do_campo_em_nome(jsonb, uuid, uuid, text, text, jsonb, text[], jsonb, text, bigint)
  TO service_role;

CREATE OR REPLACE FUNCTION central.gravar_lancamento_do_campo(
  p_evento jsonb, p_autor_id uuid, p_aparelho_id text, p_decisao text, p_detalhe jsonb, p_agregados text[], p_efeitos jsonb,
  p_sequencia bigint
)
RETURNS jsonb
LANGUAGE sql
SET search_path = ''
AS $$
  SELECT central.gravar_lancamento_do_campo_em_nome(
    p_evento, p_autor_id, p_autor_id, p_aparelho_id, p_decisao, p_detalhe, p_agregados, p_efeitos, NULL, p_sequencia
  )
$$;
