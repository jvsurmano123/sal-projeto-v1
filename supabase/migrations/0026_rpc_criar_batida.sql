-- RPC: criar_batida
-- Cria uma batida (fabricação de suplemento) em transação atômica no servidor.
-- Executa 3 passos numa única transação SQL:
--   1. INSERT INTO supplement_batches
--   2. INSERT INTO supplement_batch_ingredients
--   3. UPDATE supplement_ingredients SET stock = stock - qtd_usada
--
-- IDEMPOTÊNCIA: idempotency_key (UUID v4 única por operação) com unique constraint
-- garante que se a RPC for chamada 2x com a mesma key, não debita estoque 2x.
--
-- ROLLBACK AUTOMÁTICO: se qualquer passo falhar (estoque insuficiente,
-- ingrediente inválido, violação de constraint), toda a transação é revertida
-- pelo PostgreSQL — nada fica parcialmente salvo.
--
-- USO:
--   SELECT criar_batida('{
--     "farm_id": "...",
--     "supplement_id": "...",
--     "batch_name": "Batida #1",
--     "batch_date": "2026-01-15",
--     "total_cost": 1234.56,
--     "bags_produced": 30,
--     "bag_weight_kg": 30,
--     "notes": "...",
--     "created_by": "...",
--     "ingredients": [
--       { "ingredient_id": "...", "quantity_used": 500, "unit_cost_at_time": 120.00 }
--     ],
--     "idempotency_key": "uuid-v4-único-para-esta-batida"
--   }'::jsonb);

-- ============================================================
-- 1. Adicionar coluna de idempotência
-- ============================================================
ALTER TABLE supplement_batches
ADD COLUMN IF NOT EXISTS idempotency_key text UNIQUE;

COMMENT ON COLUMN supplement_batches.idempotency_key IS
  'Chave de idempotência (UUID v4) — garante que a RPC criar_batida não debite estoque 2x se chamada repetidamente com os mesmos dados.';

-- ============================================================
-- 2. Criar a RPC
-- ============================================================
CREATE OR REPLACE FUNCTION criar_batida(p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_batch_id uuid;
  v_ingrediente jsonb;
  v_stock_atual numeric;
  v_quantidade_usada numeric;
  v_ing_id uuid;
  v_idempotency_key text;
  v_existing record;
BEGIN
  -- Extrai idempotency_key
  v_idempotency_key := p_dados->>'idempotency_key';

  -- Verifica se já processamos esta batida (idempotência)
  IF v_idempotency_key IS NOT NULL THEN
    SELECT id, batch_name INTO v_existing
    FROM supplement_batches
    WHERE idempotency_key = v_idempotency_key
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', true,
        'batch_id', v_existing.id,
        'message', 'Batida já processada anteriormente (idempotent)',
        'idempotent', true
      );
    END IF;
  END IF;

  -- Validações de dados obrigatórios
  IF p_dados->>'farm_id' IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'FARM_ID_OBRIGATORIO', 'message', 'farm_id é obrigatório');
  END IF;

  IF p_dados->>'supplement_id' IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'SUPLEMENTO_OBRIGATORIO', 'message', 'supplement_id é obrigatório');
  END IF;

  IF p_dados->'ingredients' IS NULL OR jsonb_array_length(p_dados->'ingredients') = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INGREDIENTES_OBRIGATORIOS', 'message', 'Ao menos 1 ingrediente é obrigatório');
  END IF;

  IF p_dados->>'created_by' IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'USUARIO_OBRIGATORIO', 'message', 'created_by é obrigatório');
  END IF;

  -- Valida estoque de cada ingrediente ANTES de inserir
  FOR v_ingrediente IN SELECT * FROM jsonb_array_elements(p_dados->'ingredients')
  LOOP
    v_ing_id := (v_ingrediente->>'ingredient_id')::uuid;
    v_quantidade_usada := (v_ingrediente->>'quantity_used')::numeric;

    SELECT current_stock INTO v_stock_atual
    FROM supplement_ingredients
    WHERE id = v_ing_id;

    IF NOT FOUND THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'INGREDIENTE_NAO_ENCONTRADO',
        'message', format('Ingrediente %s não encontrado', v_ing_id)
      );
    END IF;

    IF v_stock_atual < v_quantidade_usada THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'ESTOQUE_INSUFICIENTE',
        'message', format(
          'Estoque insuficiente para %s: disponível %s, necessário %s',
          v_ing_id, v_stock_atual, v_quantidade_usada
        )
      );
    END IF;
  END LOOP;

  -- INSERT da batida
  INSERT INTO supplement_batches (
    farm_id, supplement_id, batch_name, batch_date,
    total_cost, bags_produced, bag_weight_kg,
    notes, created_by, idempotency_key
  ) VALUES (
    (p_dados->>'farm_id')::uuid,
    (p_dados->>'supplement_id')::uuid,
    COALESCE(p_dados->>'batch_name', 'Batida ' || to_char(now(), 'DD/MM/YYYY')),
    COALESCE((p_dados->>'batch_date')::date, CURRENT_DATE),
    COALESCE((p_dados->>'total_cost')::numeric, 0),
    COALESCE((p_dados->>'bags_produced')::integer, 0),
    COALESCE((p_dados->>'bag_weight_kg')::integer, 30),
    p_dados->>'notes',
    (p_dados->>'created_by')::uuid,
    v_idempotency_key
  )
  RETURNING id INTO v_batch_id;

  -- INSERT dos ingredientes + UPDATE do estoque (num único loop)
  FOR v_ingrediente IN SELECT * FROM jsonb_array_elements(p_dados->'ingredients')
  LOOP
    INSERT INTO supplement_batch_ingredients (batch_id, ingredient_id, quantity_used, unit_cost_at_time)
    VALUES (
      v_batch_id,
      (v_ingrediente->>'ingredient_id')::uuid,
      (v_ingrediente->>'quantity_used')::numeric,
      COALESCE((v_ingrediente->>'unit_cost_at_time')::numeric, 0)
    );

    UPDATE supplement_ingredients
    SET current_stock = current_stock - (v_ingrediente->>'quantity_used')::numeric,
        updated_at = now()
    WHERE id = (v_ingrediente->>'ingredient_id')::uuid;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'batch_id', v_batch_id,
    'message', 'Batida criada com sucesso'
  );
EXCEPTION
  WHEN OTHERS THEN
    -- Rollback automático pelo PostgreSQL
    RETURN jsonb_build_object(
      'success', false,
      'code', SQLSTATE,
      'message', format('Erro inesperado: %s', SQLERRM)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION criar_batida TO authenticated;
REVOKE EXECUTE ON FUNCTION criar_batida FROM PUBLIC;
