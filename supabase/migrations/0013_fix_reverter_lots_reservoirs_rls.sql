-- 1) reverter_transferencia: devolver animais à origem sem ON CONFLICT (pasture_id).
--    Em alguns bancos não existe UNIQUE em lots.pasture_id → erro 42P10.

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
  v_lote_origem RECORD;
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

  SELECT * INTO v_lote_origem FROM lots
  WHERE pasture_id = v_t.pasture_origem_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_lote_origem IS NULL THEN
    INSERT INTO lots (pasture_id, animal_count, farm_id, name)
    SELECT p.id, v_t.quantidade_total, r.farm_id, 'Lote'
    FROM pastures p
    INNER JOIN retiros r ON r.id = p.retiro_id
    WHERE p.id = v_t.pasture_origem_id;
  ELSE
    UPDATE lots
    SET animal_count = v_lote_origem.animal_count + v_t.quantidade_total,
        created_at = NOW()
    WHERE id = v_lote_origem.id;
  END IF;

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

-- 2) reservoirs: leitura/escrita para usuários da mesma fazenda do pasto (corrige 403 no app)

ALTER TABLE reservoirs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE reservoirs TO authenticated;

DROP POLICY IF EXISTS "reservoirs_select_same_farm" ON reservoirs;
CREATE POLICY "reservoirs_select_same_farm"
  ON reservoirs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM pastures p
      INNER JOIN retiros r ON r.id = p.retiro_id
      WHERE p.id = reservoirs.pasture_id
        AND r.farm_id = (SELECT pr.farm_id FROM profiles pr WHERE pr.id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "reservoirs_insert_same_farm" ON reservoirs;
CREATE POLICY "reservoirs_insert_same_farm"
  ON reservoirs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM pastures p
      INNER JOIN retiros r ON r.id = p.retiro_id
      WHERE p.id = reservoirs.pasture_id
        AND r.farm_id = (SELECT pr.farm_id FROM profiles pr WHERE pr.id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "reservoirs_update_same_farm" ON reservoirs;
CREATE POLICY "reservoirs_update_same_farm"
  ON reservoirs FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM pastures p
      INNER JOIN retiros r ON r.id = p.retiro_id
      WHERE p.id = reservoirs.pasture_id
        AND r.farm_id = (SELECT pr.farm_id FROM profiles pr WHERE pr.id = auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM pastures p
      INNER JOIN retiros r ON r.id = p.retiro_id
      WHERE p.id = reservoirs.pasture_id
        AND r.farm_id = (SELECT pr.farm_id FROM profiles pr WHERE pr.id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "reservoirs_delete_same_farm" ON reservoirs;
CREATE POLICY "reservoirs_delete_same_farm"
  ON reservoirs FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM pastures p
      INNER JOIN retiros r ON r.id = p.retiro_id
      WHERE p.id = reservoirs.pasture_id
        AND r.farm_id = (SELECT pr.farm_id FROM profiles pr WHERE pr.id = auth.uid())
    )
  );
