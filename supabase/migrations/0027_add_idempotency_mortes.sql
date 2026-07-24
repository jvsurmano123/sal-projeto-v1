-- ============================================================
-- Migration 0027: Idempotência na RPC registrar_morte
-- ============================================================
-- PROBLEMA: A RPC registrar_morte NÃO tinha idempotência.
-- Se chamada 2x com os mesmos parâmetros, debitava animal_count 2x.
--
-- SOLUÇÃO:
--   1. Adiciona coluna idempotency_key (UNIQUE) na tabela mortes
--   2. Recria a RPC registrar_morte com:
--      - Verificação de idempotency_key antes de processar
--      - Transação atômica (UPDATE lots + INSERT mortes)
--      - Tratamento de unique_violation (race condition)
--      - Rollback automático do PostgreSQL em caso de erro
--
-- USO:
--   SELECT registrar_morte(
--     p_farm_id := '...',
--     p_lot_id := '...',
--     p_quantity := 5,
--     p_death_date := '2026-07-24',
--     p_cause := 'Doença',
--     p_cause_details := 'Suspeita de pneumonia',
--     p_notes := 'Animal isolado por 3 dias antes do óbito',
--     p_registered_by := '...',
--     p_registered_by_name := 'João Silva',
--     p_idempotency_key := '550e8400-e29b-41d4-a716-446655440000'
--   );
-- ============================================================

-- ============================================================
-- 1. Adicionar coluna de idempotência
-- ============================================================
ALTER TABLE mortes ADD COLUMN IF NOT EXISTS idempotency_key text UNIQUE;

COMMENT ON COLUMN mortes.idempotency_key IS
  'Chave de idempotência (UUID v4) — garante que a RPC registrar_morte não debite animal_count 2x se chamada repetidamente com os mesmos dados.';

-- ============================================================
-- 2. Índice para busca rápida por idempotency_key
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_mortes_idempotency_key ON mortes(idempotency_key);

-- ============================================================
-- 3. Recriar a RPC registrar_morte com idempotência
-- ============================================================
CREATE OR REPLACE FUNCTION registrar_morte(
  p_farm_id uuid,
  p_lot_id uuid,
  p_quantity int,
  p_death_date date,
  p_cause text,
  p_registered_by uuid,
  p_registered_by_name text,
  p_cause_details text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing record;
  v_death_id uuid;
BEGIN
  -- ============================================================
  -- Idempotency check: se já processado, retorna sucesso sem debitar
  -- ============================================================
  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, cause INTO v_existing
    FROM mortes
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', true,
        'code', 'IDEMPOTENT',
        'message', 'Registro de morte ja processado anteriormente',
        'id', v_existing.id
      );
    END IF;
  END IF;

  -- ============================================================
  -- Validação: lote existe e pertence à fazenda
  -- ============================================================
  IF NOT EXISTS (
    SELECT 1 FROM lots
    WHERE id = p_lot_id AND farm_id = p_farm_id
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOT_NOT_FOUND',
      'message', 'Lote nao encontrado nesta fazenda'
    );
  END IF;

  -- ============================================================
  -- Transação atômica: debita animal_count E insere registro
  -- Se qualquer passo falhar, PostgreSQL faz rollback automático
  -- ============================================================
  UPDATE lots
  SET animal_count = animal_count - p_quantity
  WHERE id = p_lot_id AND farm_id = p_farm_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOT_NOT_FOUND',
      'message', 'Lote nao encontrado nesta fazenda'
    );
  END IF;

  INSERT INTO mortes (
    farm_id, lot_id, quantity, death_date,
    cause, cause_details, notes,
    registered_by, registered_by_name,
    idempotency_key
  ) VALUES (
    p_farm_id, p_lot_id, p_quantity, p_death_date,
    p_cause, p_cause_details, p_notes,
    p_registered_by, p_registered_by_name,
    p_idempotency_key
  )
  RETURNING id INTO v_death_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'MORTE_REGISTRADA',
    'message', 'Morte registrada com sucesso',
    'id', v_death_id
  );

EXCEPTION
  -- ============================================================
  -- Race condition: idempotency_key já existe
  -- (outro processo inseriu entre o SELECT e o INSERT)
  -- ============================================================
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'success', true,
      'code', 'IDEMPOTENT',
      'message', 'Registro ja processado (concorrencia)'
    );
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', SQLSTATE,
      'message', SQLERRM
    );
END;
$$;

GRANT EXECUTE ON FUNCTION registrar_morte TO authenticated;
