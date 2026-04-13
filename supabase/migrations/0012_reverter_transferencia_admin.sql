-- Desfazer transferência: reverte contagens de lotes (admin, mesma fazenda).
-- Registra reverted_at para não permitir duplo desfazer.

ALTER TABLE transferencias ADD COLUMN IF NOT EXISTS reverted_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION reverter_transferencia(p_transferencia_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_admin_farm UUID;
  v_t RECORD;
  v_elem JSONB;
  v_lote RECORD;
  v_pid UUID;
  v_qtd INTEGER;
  v_sum INTEGER;
BEGIN
  SELECT p.role, p.farm_id INTO v_role, v_admin_farm
  FROM profiles p
  WHERE p.id = auth.uid();

  IF v_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'NAO_AUTORIZADO',
      'message', 'Apenas administradores podem desfazer transferências'
    );
  END IF;

  SELECT t.* INTO v_t FROM transferencias t WHERE t.id = p_transferencia_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'NAO_ENCONTRADO',
      'message', 'Transferência não encontrada'
    );
  END IF;

  IF v_t.farm_id IS DISTINCT FROM v_admin_farm THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'FAZENDA',
      'message', 'Transferência de outra fazenda'
    );
  END IF;

  IF v_t.reverted_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'JA_DESFEITA',
      'message', 'Esta transferência já foi desfeita'
    );
  END IF;

  IF v_t.status NOT IN ('concluida', 'aprovada') THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'STATUS',
      'message', 'Só é possível desfazer transferências já concluídas'
    );
  END IF;

  SELECT COALESCE(SUM((elem->>'quantidade')::INTEGER), 0) INTO v_sum
  FROM jsonb_array_elements(v_t.destinos) AS elem;

  IF v_sum != v_t.quantidade_total THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'DESTINOS_INCONSISTENTES',
      'message', 'Soma dos destinos não confere com a quantidade total; não é seguro desfazer automaticamente'
    );
  END IF;

  -- 1) Retirar animais de cada pasto de destino (mesma ordem lógica do executar_transferencia)
  FOR v_elem IN SELECT * FROM jsonb_array_elements(v_t.destinos)
  LOOP
    v_pid := (v_elem->>'pasture_destino_id')::UUID;
    v_qtd := (v_elem->>'quantidade')::INTEGER;

    SELECT * INTO v_lote FROM lots
    WHERE pasture_id = v_pid
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_lote IS NULL THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'LOTE_DESTINO',
        'message', 'Nenhum lote encontrado em um pasto de destino'
      );
    END IF;

    IF v_lote.animal_count < v_qtd THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'QUANTIDADE_DESTINO',
        'message', format(
          'Não há animais suficientes no destino para desfazer (disponível %s, necessário %s)',
          v_lote.animal_count,
          v_qtd
        )
      );
    END IF;

    UPDATE lots
    SET animal_count = v_lote.animal_count - v_qtd,
        created_at = NOW()
    WHERE id = v_lote.id;
  END LOOP;

  -- 2) Devolver animais ao pasto de origem
  INSERT INTO lots (pasture_id, animal_count, farm_id, name)
  SELECT p.id, v_t.quantidade_total, r.farm_id, 'Lote'
  FROM pastures p
  JOIN retiros r ON r.id = p.retiro_id
  WHERE p.id = v_t.pasture_origem_id
  ON CONFLICT (pasture_id) DO UPDATE SET
    animal_count = lots.animal_count + v_t.quantidade_total,
    created_at = NOW();

  UPDATE transferencias
  SET reverted_at = NOW()
  WHERE id = p_transferencia_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'TRANSFERENCIA_DESFEITA',
    'message', 'Transferência desfeita com sucesso',
    'transferencia_id', p_transferencia_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION reverter_transferencia(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION reverter_transferencia(UUID) TO service_role;
