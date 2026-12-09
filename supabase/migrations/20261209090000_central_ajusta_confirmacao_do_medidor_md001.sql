CREATE OR REPLACE FUNCTION central.confirmar_consumo(
  p_reserva_id uuid,
  p_quantidade_ou_custo numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_reserva central.consumo_de_servico;
  v_tipo text;
  v_reservado numeric;
BEGIN
  IF p_quantidade_ou_custo IS NULL OR p_quantidade_ou_custo < 0 THEN
    RAISE EXCEPTION 'central.confirmar_consumo: quantidade ou custo inválido'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT c.* INTO v_reserva
  FROM central.consumo_de_servico c
  WHERE c.id = p_reserva_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.confirmar_consumo: reserva desconhecida (%)', p_reserva_id
      USING ERRCODE = 'no_data_found';
  END IF;

  IF v_reserva.confirmado_em IS NOT NULL THEN
    RAISE EXCEPTION 'central.confirmar_consumo: reserva já confirmada (%)', p_reserva_id
      USING ERRCODE = 'object_not_in_prerequisite_state';
  END IF;

  SELECT s.tipo_de_limite INTO v_tipo
  FROM central.servico_externo s
  WHERE s.servico = v_reserva.servico;

  v_reservado := CASE WHEN v_tipo = 'reais_por_mes' THEN v_reserva.custo ELSE v_reserva.quantidade END;

  IF p_quantidade_ou_custo > v_reservado THEN
    RAISE EXCEPTION 'central.confirmar_consumo: consumo acima da reserva (%)', p_reserva_id
      USING ERRCODE = 'MD001';
  END IF;

  UPDATE central.consumo_de_servico
  SET quantidade = CASE WHEN v_tipo = 'reais_por_mes' THEN 0 ELSE p_quantidade_ou_custo END,
      custo = CASE WHEN v_tipo = 'reais_por_mes' THEN p_quantidade_ou_custo ELSE 0 END,
      confirmado_em = now()
  WHERE id = p_reserva_id;
END
$$;
REVOKE ALL ON FUNCTION central.confirmar_consumo(uuid, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.confirmar_consumo(uuid, numeric) TO service_role;
