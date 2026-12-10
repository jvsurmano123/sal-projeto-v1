CREATE OR REPLACE FUNCTION central.marcar_visita_incompleta(p_evento_id uuid, p_fazenda_id uuid, p_caso text) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_checkout timestamptz;
BEGIN
  IF p_caso = 'visita_encerrada_repetida' THEN
    SELECT vi.checkout_em INTO v_checkout
    FROM central.evento e
    JOIN central.visita vi ON vi.id = (e.payload ->> 'visitaId')::uuid AND vi.fazenda_id = e.fazenda_id
    WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id;
  END IF;
  UPDATE central.evento SET situacao = 'em_revisao'
  WHERE id = p_evento_id AND fazenda_id = p_fazenda_id AND situacao = 'aceito';
  INSERT INTO central.evento_revisao (fazenda_id, evento_id, motivo, detalhe)
  VALUES (p_fazenda_id, p_evento_id, 'invalido_no_servidor',
    jsonb_build_object('motivo', 'visita_incompleta', 'caso', p_caso)
      || CASE WHEN v_checkout IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('checkoutEm', v_checkout) END)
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
