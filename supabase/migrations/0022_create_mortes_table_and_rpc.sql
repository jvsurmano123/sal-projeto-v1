-- Tabela de mortes (baixas de animais)
CREATE TABLE IF NOT EXISTS mortes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  death_date DATE NOT NULL,
  cause VARCHAR NOT NULL,
  cause_details VARCHAR,
  notes TEXT,
  registered_by UUID NOT NULL REFERENCES profiles(id),
  registered_by_name VARCHAR NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  synced_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_mortes_farm_id ON mortes(farm_id);
CREATE INDEX IF NOT EXISTS idx_mortes_lot_id ON mortes(lot_id);
CREATE INDEX IF NOT EXISTS idx_mortes_death_date ON mortes(death_date);

ALTER TABLE mortes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view same-farm mortes" ON mortes
  FOR SELECT
  TO authenticated
  USING (
    farm_id = get_user_farm_id(auth.uid())
  );

CREATE POLICY "Users insert same-farm mortes" ON mortes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    farm_id = get_user_farm_id(auth.uid())
  );

CREATE POLICY "Admins delete same-farm mortes" ON mortes
  FOR DELETE
  TO authenticated
  USING (
    get_user_role(auth.uid()) = 'admin'
    AND farm_id = get_user_farm_id(auth.uid())
  );

-- RPC: registrar_morte
CREATE OR REPLACE FUNCTION registrar_morte(
  p_farm_id UUID,
  p_lot_id UUID,
  p_quantity INTEGER,
  p_death_date DATE,
  p_cause VARCHAR,
  p_registered_by UUID,
  p_registered_by_name VARCHAR,
  p_cause_details VARCHAR DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_lot RECORD;
BEGIN
  SELECT * INTO v_lot FROM lots
  WHERE id = p_lot_id AND farm_id = p_farm_id;

  IF v_lot IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_NAO_ENCONTRADO',
      'message', 'Lote nao encontrado nesta fazenda'
    );
  END IF;

  IF v_lot.animal_count < p_quantity THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'QUANTIDADE_INSUFICIENTE',
      'message', format('Quantidade insuficiente: disponivel %s, solicitado %s', v_lot.animal_count, p_quantity),
      'details', jsonb_build_object(
        'quantidade_disponivel', v_lot.animal_count,
        'quantidade_solicitada', p_quantity
      )
    );
  END IF;

  UPDATE lots
  SET animal_count = animal_count - p_quantity
  WHERE id = p_lot_id;

  INSERT INTO mortes (farm_id, lot_id, quantity, death_date, cause, cause_details, notes, registered_by, registered_by_name)
  VALUES (p_farm_id, p_lot_id, p_quantity, p_death_date, p_cause, p_cause_details, p_notes, p_registered_by, p_registered_by_name);

  RETURN jsonb_build_object(
    'success', true,
    'code', 'MORTE_REGISTRADA',
    'message', 'Morte registrada com sucesso'
  );
END;
$$;

-- RPC: reverter_morte (apenas admin)
CREATE OR REPLACE FUNCTION reverter_morte(
  p_morte_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_morte RECORD;
  v_user_role VARCHAR;
  v_user_farm UUID;
BEGIN
  SELECT get_user_role(auth.uid()), get_user_farm_id(auth.uid())
  INTO v_user_role, v_user_farm;

  IF v_user_role != 'admin' THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PERMISSAO_NEGADA',
      'message', 'Apenas administradores podem reverter mortes'
    );
  END IF;

  SELECT * INTO v_morte FROM mortes WHERE id = p_morte_id;

  IF v_morte IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'MORTE_NAO_ENCONTRADA',
      'message', 'Registro de morte nao encontrado'
    );
  END IF;

  IF v_morte.farm_id != v_user_farm THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PERMISSAO_NEGADA',
      'message', 'Voce nao tem permissao nesta fazenda'
    );
  END IF;

  UPDATE lots
  SET animal_count = animal_count + v_morte.quantity
  WHERE id = v_morte.lot_id;

  DELETE FROM mortes WHERE id = p_morte_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'MORTE_REVERTIDA',
    'message', 'Morte revertida com sucesso'
  );
END;
$$;
