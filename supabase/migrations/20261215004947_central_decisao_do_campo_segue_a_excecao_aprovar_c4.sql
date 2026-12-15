CREATE OR REPLACE FUNCTION central.decidir_lancamento_do_campo(
  p_evento_id uuid, p_fazenda_id uuid, p_decisor_id uuid, p_decisao text, p_motivo text, p_agregados text[], p_efeitos jsonb,
  p_sequencia bigint, p_decidido_em timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_evento central.evento;
  v_pendencia text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || p_fazenda_id::text, 0));
  SELECT * INTO v_evento FROM central.evento WHERE id = p_evento_id AND fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('situacao', 'nao_encontrado');
  END IF;
  IF v_evento.situacao NOT IN ('em_revisao', 'aguardando_aprovacao') THEN
    RETURN jsonb_build_object('situacao', v_evento.situacao, 'repetido', true);
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao' AND v_evento.autor_id = p_decisor_id THEN
    RAISE EXCEPTION 'nao_pode_decidir_o_proprio_lancamento: outra pessoa precisa decidir este lançamento'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao'
    AND v_evento.tipo IN ('compra', 'venda', 'abate', 'estoque_ajuste')
    AND central.pessoa_desligou_na_fazenda(p_decisor_id, p_fazenda_id, 'aprovar') THEN
    RAISE EXCEPTION 'acao_desligada_para_o_usuario: a permissão de aprovar está desligada para esta pessoa na fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_evento.tipo IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada', 'acao_gerada')
    AND NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = p_decisor_id AND u.tipo = 'maxima' AND u.ativo) THEN
    RAISE EXCEPTION 'central.decidir_lancamento_do_campo: evento de visita é só da Máxima'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_decisao = 'aprovado' THEN
    v_pendencia := central.pendencia_da_visita(p_evento_id, p_fazenda_id, v_evento.autor_id);
  END IF;
  IF v_pendencia IN ('visita_encerrada_repetida', 'odometro_final_apos_encerrar') THEN
    RAISE EXCEPTION 'visita_ja_encerrada: a visita já foi encerrada; rejeite este lançamento para manter o encerramento registrado'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_pendencia IN ('visita_encerrada_cancelada', 'odometro_final_cancelada') THEN
    RAISE EXCEPTION 'visita_cancelada: a visita foi cancelada; rejeite este lançamento'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_pendencia = 'acao_ja_existe' THEN
    RAISE EXCEPTION 'acao_ja_existe: esta ação já foi criada; rejeite o lançamento repetido'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_pendencia = 'acao_responsavel_fora_da_fazenda' THEN
    RAISE EXCEPTION 'acao_responsavel_fora_da_fazenda: o responsável não está mais na fazenda; rejeite e gere a ação de novo'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_pendencia IS NOT NULL THEN
    RAISE EXCEPTION 'visita_incompleta: complete os odômetros'
      USING ERRCODE = 'check_violation';
  END IF;
  IF p_decisao = 'aprovado'
    AND coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = p_fazenda_id), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer');
  END IF;

  PERFORM set_config('central.autor_id', p_decisor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_evento.situacao = 'em_revisao' THEN
    UPDATE central.evento_revisao SET resolvido_por = p_decisor_id, resolvido_em = p_decidido_em,
      resolucao = CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END
    WHERE evento_id = p_evento_id AND fazenda_id = p_fazenda_id;
  ELSE
    INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em)
    VALUES (p_fazenda_id, p_evento_id, p_decisor_id, p_decisao, p_motivo, p_decidido_em);
  END IF;
  UPDATE central.evento SET situacao = CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END WHERE id = p_evento_id;
  IF p_decisao = 'aprovado' THEN
    PERFORM central.aplicar_efeitos_do_campo(p_evento_id, p_fazenda_id, v_evento.autor_id, v_evento.dia_fato, p_efeitos);
    PERFORM central.registrar_agregados_do_campo(p_evento_id, p_fazenda_id, v_evento.aparelho_id,
      CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || p_fazenda_id::text] ELSE p_agregados END);
  END IF;
  RETURN jsonb_build_object('situacao', CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END, 'repetido', false);
END
$$;

REVOKE ALL ON FUNCTION central.decidir_lancamento_do_campo(uuid, uuid, uuid, text, text, text[], jsonb, bigint, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.decidir_lancamento_do_campo(uuid, uuid, uuid, text, text, text[], jsonb, bigint, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION central.ajustar_lancamento_do_campo(
  p_evento_id uuid, p_fazenda_id uuid, p_decisor_id uuid, p_motivo text, p_payload_ajustado jsonb, p_correcao_id uuid,
  p_agregados text[], p_efeitos jsonb, p_sequencia bigint, p_decidido_em timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_evento central.evento;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || p_fazenda_id::text, 0));
  SELECT * INTO v_evento FROM central.evento WHERE id = p_evento_id AND fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('situacao', 'nao_encontrado');
  END IF;
  IF v_evento.situacao NOT IN ('em_revisao', 'aguardando_aprovacao') THEN
    RETURN jsonb_build_object('situacao', v_evento.situacao, 'repetido', true);
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao' AND v_evento.autor_id = p_decisor_id THEN
    RAISE EXCEPTION 'nao_pode_decidir_o_proprio_lancamento: outra pessoa precisa decidir este lançamento'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao'
    AND v_evento.tipo IN ('compra', 'venda', 'abate', 'estoque_ajuste')
    AND central.pessoa_desligou_na_fazenda(p_decisor_id, p_fazenda_id, 'aprovar') THEN
    RAISE EXCEPTION 'acao_desligada_para_o_usuario: a permissão de aprovar está desligada para esta pessoa na fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id AND u.ativo
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_decisor_id
  ) THEN
    RAISE EXCEPTION 'central.ajustar_lancamento_do_campo: sem vínculo com a fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF btrim(coalesce(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_do_ajuste_obrigatorio: o ajuste precisa de motivo'
      USING ERRCODE = 'check_violation';
  END IF;
  IF p_payload_ajustado IS NULL OR jsonb_typeof(p_payload_ajustado) <> 'object' THEN
    RAISE EXCEPTION 'ajuste_invalido: o valor ajustado não veio'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_evento.tipo IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada', 'transferencia') THEN
    RAISE EXCEPTION 'ajuste_fora_do_tipo: este tipo de lançamento não se ajusta na revisão'
      USING ERRCODE = 'check_violation';
  END IF;
  IF coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = p_fazenda_id), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer');
  END IF;

  PERFORM set_config('central.autor_id', p_decisor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_evento.situacao = 'em_revisao' THEN
    UPDATE central.evento_revisao SET resolvido_por = p_decisor_id, resolvido_em = p_decidido_em, resolucao = 'ajustado',
      payload_ajustado = p_payload_ajustado, motivo_do_ajuste = btrim(p_motivo)
    WHERE evento_id = p_evento_id AND fazenda_id = p_fazenda_id;
  ELSE
    INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em, payload_ajustado)
    VALUES (p_fazenda_id, p_evento_id, p_decisor_id, 'ajustado', btrim(p_motivo), p_decidido_em, p_payload_ajustado);
  END IF;
  UPDATE central.evento SET situacao = 'aceito' WHERE id = p_evento_id;
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, payload,
    payload_versao, situacao, corrige_evento_id, regra_versao)
  VALUES (p_correcao_id, p_fazenda_id, 'correcao', v_evento.dia_fato, p_decidido_em, p_decisor_id, 'central', 'central',
    p_payload_ajustado, v_evento.payload_versao, 'aceito', p_evento_id, v_evento.regra_versao);
  PERFORM central.aplicar_efeitos_do_campo(p_evento_id, p_fazenda_id, v_evento.autor_id, v_evento.dia_fato, p_efeitos);
  PERFORM central.registrar_agregados_do_campo(p_evento_id, p_fazenda_id, v_evento.aparelho_id,
    CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || p_fazenda_id::text] ELSE p_agregados END);
  RETURN jsonb_build_object('situacao', 'aceito', 'repetido', false, 'correcaoEventoId', p_correcao_id);
END
$$;

REVOKE ALL ON FUNCTION central.ajustar_lancamento_do_campo(uuid, uuid, uuid, text, jsonb, uuid, text[], jsonb, bigint, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ajustar_lancamento_do_campo(uuid, uuid, uuid, text, jsonb, uuid, text[], jsonb, bigint, timestamptz)
  TO service_role;
