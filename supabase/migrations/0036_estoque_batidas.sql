-- =============================================================================
-- 0036 — Estoque de ingredientes e batidas (CONTRATO.md, seção 6)
-- =============================================================================
--
-- * supplement_ingredients.unit passa a ter DEFAULT 'kg'.
-- * CHECK (current_stock >= 0) NOT VALID: não valida as linhas antigas, mas
--   bloqueia qualquer INSERT/UPDATE que deixe a linha negativa.
-- * criar_batida reescrita: farm_id e created_by do usuário logado; suplemento e
--   ingredientes da fazenda; quantity_used > 0; ingredientes repetidos somados;
--   estoque travado (FOR UPDATE, em ordem de id) antes de validar.
-- * excluir_batida: só admin; devolve ao estoque e apaga a batida.
--
-- DECISÃO SOBRE OS DADOS (investigado em produção em 17/11/2026)
--   - Todas as 27 linhas de supplement_ingredients têm unit = 'ton', mas os
--     números são claramente kg: estoques de 10 a 27.725 e consumo por batida de
--     300 a 1.625 (1.625 toneladas numa batida não existe). Batidas e estoque já
--     usam a mesma grandeza; só o rótulo está errado.
--   - Por isso NÃO convertemos números. Também NÃO trocamos o rótulo em massa
--     aqui: é dado de cliente e a equipe deve confirmar. Se confirmado, rode:
--         UPDATE public.supplement_ingredients SET unit = 'kg' WHERE unit = 'ton';
--   - 3 ingredientes da fazenda Agrochapada estão negativos (MILHO -2030,
--     UREIA -420, DDG -525). O CHECK NOT VALID não mexe neles, mas QUALQUER
--     update nessas linhas (até renomear, ou excluir_batida devolvendo pouco)
--     falha enquanto continuarem negativas. Corrija o estoque delas (inventário)
--     antes ou logo depois do deploy.
-- =============================================================================

SET search_path = public;

ALTER TABLE public.supplement_ingredients ALTER COLUMN unit SET DEFAULT 'kg';

ALTER TABLE public.supplement_ingredients
  ADD CONSTRAINT supplement_ingredients_estoque_nao_negativo CHECK (current_stock >= 0) NOT VALID;

-- =============================================================================
-- criar_batida (mesmo formato de entrada)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.criar_batida(p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_farm      uuid;
  v_key       text := NULLIF(btrim(COALESCE(p_dados->>'idempotency_key', '')), '');
  v_existente record;
  v_farm_req  uuid;
  v_criador   uuid;
  v_supl      uuid;
  v_batch_id  uuid;
  v_item      jsonb;
  v_ing       record;
  v_faltando  integer;
  v_itens     jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT farm_id INTO v_farm FROM profiles WHERE id = v_uid;

  -- Idempotência (reenvio da fila offline)
  IF v_key IS NOT NULL THEN
    SELECT id, farm_id INTO v_existente FROM supplement_batches WHERE idempotency_key = v_key LIMIT 1;
    IF FOUND THEN
      IF v_existente.farm_id IS DISTINCT FROM v_farm THEN
        RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Batida de outra fazenda.');
      END IF;
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT', 'idempotent', true,
        'batch_id', v_existente.id, 'message', 'Batida já processada anteriormente.');
    END IF;
  END IF;

  -- Entrada básica
  BEGIN
    v_farm_req := (p_dados->>'farm_id')::uuid;
    v_criador  := COALESCE((p_dados->>'created_by')::uuid, v_uid);
    v_supl     := (p_dados->>'supplement_id')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Identificador inválido nos dados da batida.');
  END;

  IF v_farm_req IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'FARM_ID_OBRIGATORIO', 'message', 'farm_id é obrigatório.');
  END IF;
  IF v_farm IS NULL OR v_farm_req <> v_farm OR v_criador <> v_uid THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'A batida precisa ser da sua fazenda e registrada no seu nome.');
  END IF;
  IF v_supl IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'SUPLEMENTO_OBRIGATORIO', 'message', 'Escolha o suplemento.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM supplements WHERE id = v_supl AND farm_id = v_farm) THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Suplemento não encontrado nesta fazenda.');
  END IF;
  IF p_dados->'ingredients' IS NULL OR jsonb_typeof(p_dados->'ingredients') <> 'array'
     OR jsonb_array_length(p_dados->'ingredients') = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INGREDIENTES_OBRIGATORIOS', 'message', 'Informe ao menos 1 ingrediente.');
  END IF;

  -- Cada item: ingrediente válido e quantidade > 0
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_dados->'ingredients')
  LOOP
    BEGIN
      IF (v_item->>'ingredient_id')::uuid IS NULL
         OR (v_item->>'quantity_used')::numeric IS NULL
         OR (v_item->>'quantity_used')::numeric <= 0 THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
          'message', 'Cada ingrediente precisa de uma quantidade maior que zero.');
      END IF;
    EXCEPTION WHEN invalid_text_representation THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Ingrediente com valor inválido.');
    END;
  END LOOP;

  -- Itens agrupados por ingrediente (repetidos somam)
  SELECT jsonb_agg(jsonb_build_object('ingredient_id', ingredient_id, 'quantidade', quantidade, 'custo', custo))
  INTO v_itens
  FROM (
    SELECT (value->>'ingredient_id')::uuid AS ingredient_id,
           sum((value->>'quantity_used')::numeric) AS quantidade,
           (array_agg(COALESCE((value->>'unit_cost_at_time')::numeric, 0) ORDER BY ord))[1] AS custo
    FROM jsonb_array_elements(p_dados->'ingredients') WITH ORDINALITY AS e(value, ord)
    GROUP BY (value->>'ingredient_id')::uuid
  ) agrupado;

  -- Trava o estoque (ordem fixa evita deadlock) e confere fazenda e saldo
  PERFORM 1 FROM supplement_ingredients
  WHERE id IN (SELECT ingredient_id FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric))
  ORDER BY id
  FOR UPDATE;

  SELECT count(*) INTO v_faltando
  FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric)
  LEFT JOIN supplement_ingredients s ON s.id = i.ingredient_id AND s.farm_id = v_farm
  WHERE s.id IS NULL;
  IF v_faltando > 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INGREDIENTE_NAO_ENCONTRADO', 'message', 'Ingrediente não encontrado nesta fazenda.');
  END IF;

  SELECT s.name, COALESCE(s.current_stock, 0) AS estoque, i.quantidade, s.unit
  INTO v_ing
  FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric) JOIN supplement_ingredients s ON s.id = i.ingredient_id
  WHERE COALESCE(s.current_stock, 0) < i.quantidade
  ORDER BY s.name
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'ESTOQUE_INSUFICIENTE',
      'message', format('Estoque insuficiente de %s: disponível %s, necessário %s.', v_ing.name, v_ing.estoque, v_ing.quantidade));
  END IF;

  INSERT INTO supplement_batches (
    farm_id, supplement_id, batch_name, batch_date, total_cost, bags_produced, bag_weight_kg,
    notes, created_by, idempotency_key
  ) VALUES (
    v_farm, v_supl,
    COALESCE(NULLIF(btrim(p_dados->>'batch_name'), ''), 'Batida ' || to_char(now(), 'DD/MM/YYYY')),
    COALESCE((p_dados->>'batch_date')::date, CURRENT_DATE),
    COALESCE((p_dados->>'total_cost')::numeric, 0),
    COALESCE((p_dados->>'bags_produced')::integer, 0),
    COALESCE((p_dados->>'bag_weight_kg')::numeric, 30),
    p_dados->>'notes',
    v_uid,
    v_key
  )
  RETURNING id INTO v_batch_id;

  INSERT INTO supplement_batch_ingredients (batch_id, ingredient_id, quantity_used, unit_cost_at_time)
  SELECT v_batch_id, i.ingredient_id, i.quantidade, i.custo FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric);

  UPDATE supplement_ingredients s
  SET current_stock = COALESCE(s.current_stock, 0) - i.quantidade,
      updated_at = now()
  FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric)
  WHERE s.id = i.ingredient_id;

  RETURN jsonb_build_object('success', true, 'code', 'BATIDA_CRIADA', 'batch_id', v_batch_id, 'message', 'Batida criada com sucesso.');
EXCEPTION
  WHEN unique_violation THEN
    SELECT id INTO v_batch_id FROM supplement_batches WHERE idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT', 'idempotent', true,
        'batch_id', v_batch_id, 'message', 'Batida já processada anteriormente.');
    END IF;
    RETURN jsonb_build_object('success', false, 'code', SQLSTATE, 'message', format('Erro inesperado: %s', SQLERRM));
  WHEN check_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'ESTOQUE_INSUFICIENTE',
      'message', 'A batida deixaria um ingrediente com estoque negativo.');
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'code', SQLSTATE, 'message', format('Erro inesperado: %s', SQLERRM));
END;
$$;

REVOKE ALL ON FUNCTION public.criar_batida(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_batida(jsonb) TO authenticated, service_role;

-- =============================================================================
-- excluir_batida
-- =============================================================================
CREATE OR REPLACE FUNCTION public.excluir_batida(p_batch_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_role      text;
  v_farm      uuid;
  v_batch     record;
  v_devolvido jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem excluir batidas.');
  END IF;

  SELECT * INTO v_batch FROM supplement_batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND OR v_batch.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Batida não encontrada.');
  END IF;

  PERFORM 1 FROM supplement_ingredients
  WHERE id IN (SELECT ingredient_id FROM supplement_batch_ingredients WHERE batch_id = p_batch_id)
  ORDER BY id
  FOR UPDATE;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('ingredient_id', ingredient_id, 'quantidade', q)), '[]'::jsonb)
  INTO v_devolvido
  FROM (
    SELECT ingredient_id, sum(quantity_used) AS q
    FROM supplement_batch_ingredients
    WHERE batch_id = p_batch_id AND ingredient_id IS NOT NULL
    GROUP BY ingredient_id
  ) x;

  UPDATE supplement_ingredients s
  SET current_stock = COALESCE(s.current_stock, 0) + x.q,
      updated_at = now()
  FROM (
    SELECT ingredient_id, sum(quantity_used) AS q
    FROM supplement_batch_ingredients
    WHERE batch_id = p_batch_id AND ingredient_id IS NOT NULL
    GROUP BY ingredient_id
  ) x
  WHERE s.id = x.ingredient_id;

  DELETE FROM supplement_batches WHERE id = p_batch_id;  -- itens saem em cascata

  RETURN jsonb_build_object('success', true, 'code', 'BATIDA_EXCLUIDA',
    'message', 'Batida excluída e estoque devolvido.', 'devolvido', v_devolvido);
EXCEPTION
  WHEN check_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'ESTOQUE_NEGATIVO',
      'message', 'Um dos ingredientes desta batida está com estoque negativo. Corrija o estoque dele antes de excluir a batida.');
END;
$$;

REVOKE ALL ON FUNCTION public.excluir_batida(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.excluir_batida(uuid) TO authenticated, service_role;
