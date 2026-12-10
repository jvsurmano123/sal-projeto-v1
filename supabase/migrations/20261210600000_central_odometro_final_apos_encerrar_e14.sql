CREATE OR REPLACE FUNCTION central.marcar_visita_incompleta(p_evento_id uuid, p_fazenda_id uuid, p_caso text) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_checkout timestamptz;
  v_km_final numeric;
  v_extra jsonb := '{}'::jsonb;
BEGIN
  IF p_caso IN ('visita_encerrada_repetida', 'odometro_final_apos_encerrar') THEN
    SELECT vi.checkout_em, vi.km_final INTO v_checkout, v_km_final
    FROM central.evento e
    JOIN central.visita vi ON vi.id = (e.payload ->> 'visitaId')::uuid AND vi.fazenda_id = e.fazenda_id
    WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id;
    IF v_checkout IS NOT NULL THEN v_extra := v_extra || jsonb_build_object('checkoutEm', v_checkout); END IF;
    IF p_caso = 'odometro_final_apos_encerrar' AND v_km_final IS NOT NULL THEN
      v_extra := v_extra || jsonb_build_object('kmFinal', v_km_final);
    END IF;
  END IF;
  UPDATE central.evento SET situacao = 'em_revisao'
  WHERE id = p_evento_id AND fazenda_id = p_fazenda_id AND situacao = 'aceito';
  INSERT INTO central.evento_revisao (fazenda_id, evento_id, motivo, detalhe)
  VALUES (p_fazenda_id, p_evento_id, 'invalido_no_servidor',
    jsonb_build_object('motivo', 'visita_incompleta', 'caso', p_caso) || v_extra)
  ON CONFLICT (evento_id, fazenda_id) DO NOTHING;
END
$$;

REVOKE ALL ON FUNCTION central.marcar_visita_incompleta(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.marcar_visita_incompleta(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION central.pendencia_da_visita(p_evento_id uuid, p_fazenda_id uuid, p_autor_id uuid) RETURNS text
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_tipo text;
  v_payload jsonb;
  v_visita_id uuid;
  v_situacao text;
  v_checkin timestamptz;
  v_km_inicial numeric;
  v_km_final numeric;
  v_km numeric;
BEGIN
  SELECT e.tipo, e.payload INTO v_tipo, v_payload
  FROM central.evento e
  WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v_tipo NOT IN ('roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final', 'visita_encerrada') THEN
    RETURN NULL;
  END IF;

  v_visita_id := (v_payload ->> 'visitaId')::uuid;

  SELECT vi.situacao, vi.checkin_em, vi.km_inicial, vi.km_final
  INTO v_situacao, v_checkin, v_km_inicial, v_km_final
  FROM central.visita vi
  WHERE vi.id = v_visita_id AND vi.fazenda_id = p_fazenda_id AND vi.consultor_id = p_autor_id;

  IF NOT FOUND THEN
    RETURN CASE v_tipo
      WHEN 'roteiro_item' THEN 'roteiro_sem_visita'
      WHEN 'observacao' THEN 'observacao_sem_visita'
      WHEN 'odometro_inicial' THEN 'odometro_inicial_sem_checkin'
      WHEN 'odometro_final' THEN 'odometro_final_antes_do_inicial'
      ELSE 'visita_encerrada_sem_km_final'
    END;
  END IF;

  IF v_tipo = 'odometro_inicial' THEN
    IF v_checkin IS NULL THEN RETURN 'odometro_inicial_sem_checkin'; END IF;
    IF v_situacao <> 'agendada' THEN RETURN 'odometro_inicial_repetido'; END IF;
    RETURN NULL;
  END IF;

  IF v_tipo = 'odometro_final' THEN
    IF v_situacao = 'concluida' THEN RETURN 'odometro_final_apos_encerrar'; END IF;
    IF v_situacao = 'cancelada' THEN RETURN 'odometro_final_cancelada'; END IF;
    v_km := (v_payload ->> 'km')::numeric;
    IF v_km_inicial IS NULL OR v_km < v_km_inicial THEN RETURN 'odometro_final_antes_do_inicial'; END IF;
    RETURN NULL;
  END IF;

  IF v_tipo = 'visita_encerrada' THEN
    IF v_situacao = 'cancelada' THEN RETURN 'visita_encerrada_cancelada'; END IF;
    IF v_checkin IS NULL THEN RETURN 'visita_encerrada_sem_checkin'; END IF;
    IF v_km_inicial IS NULL OR v_km_final IS NULL THEN RETURN 'visita_encerrada_sem_km_final'; END IF;
    IF v_situacao = 'concluida' THEN RETURN 'visita_encerrada_repetida'; END IF;
    RETURN NULL;
  END IF;

  RETURN NULL;
END
$$;

REVOKE ALL ON FUNCTION central.pendencia_da_visita(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pendencia_da_visita(uuid, uuid, uuid) TO service_role;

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
  IF v_evento.tipo IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada')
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
