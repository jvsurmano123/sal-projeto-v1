-- 0046: criar_batida deixa de exigir que o autor do payload seja quem sincroniza (issue #41).
-- Batida registrada offline por A e sincronizada por B (mesma fazenda) passa a ser gravada:
--   * created_by = auth.uid() (quem sincroniza), como morte/nascimento/transferência;
--   * autor_id   = autor original do payload (só se for membro da mesma fazenda; senão = auth.uid()).
-- Só a fazenda é validada. Idempotência, FOR UPDATE, estoque e movimentos: iguais à 0039.
--
-- LIMITAÇÃO CONHECIDA DE autor_id (documentada, não corrigível sem perder o caso de uso):
--   * autor_id é DECLARATIVO: vem do payload e o servidor só confere que é membro da mesma
--     fazenda. Um membro pode, portanto, declarar OUTRO membro como autor ("forjar").
--     Não dá para distinguir isso do caso legítimo (A registrou offline, B sincroniza), e
--     exigir autor_id = auth.uid() anularia o objetivo da issue #41.
--   * O registro CONFIÁVEL de quem enviou é created_by (= auth.uid(), não forjável) e o
--     estoque_movimentos.created_by. Use autor_id só como informação de apresentação.
--   * Hoje nenhuma tela/relatório lê autor_id (sem consumidor); quando houver, mostrar também
--     created_by quando forem diferentes. Sem FK de propósito (autor pode sair da equipe).
-- Nada foi aplicado em produção: não há migração anterior a corrigir.
-- Compatível com o front antigo (que manda created_by) e o novo; coluna NULLable (batidas antigas = NULL).

ALTER TABLE public.supplement_batches ADD COLUMN IF NOT EXISTS autor_id uuid;
COMMENT ON COLUMN public.supplement_batches.autor_id IS 'Autor ORIGINAL declarado no payload (pode diferir de created_by, que é quem sincronizou e é o registro confiável). Não verificável: um membro da fazenda pode declarar outro membro. NULL em batidas anteriores à 0046.';

CREATE OR REPLACE FUNCTION public.criar_batida(p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_farm      uuid;
  v_key       text := NULLIF(btrim(COALESCE(p_dados->>'idempotency_key', '')), '');
  v_existente record;
  v_farm_req  uuid;
  v_criador   uuid;
  v_autor     uuid;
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
  IF v_farm IS NULL OR v_farm_req <> v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'A batida precisa ser da sua fazenda.');
  END IF;
  -- Autor original (quem registrou offline): só vale se for membro da mesma fazenda;
  -- senão, quem sincroniza. created_by continua sendo quem sincroniza (v_uid).
  SELECT id INTO v_autor FROM profiles WHERE id = v_criador AND farm_id = v_farm;
  v_autor := COALESCE(v_autor, v_uid);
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
    notes, created_by, autor_id, idempotency_key
  ) VALUES (
    v_farm, v_supl,
    COALESCE(NULLIF(btrim(p_dados->>'batch_name'), ''), 'Batida ' || to_char(now(), 'DD/MM/YYYY')),
    COALESCE((p_dados->>'batch_date')::date, CURRENT_DATE),
    COALESCE((p_dados->>'total_cost')::numeric, 0),
    COALESCE((p_dados->>'bags_produced')::integer, 0),
    COALESCE((p_dados->>'bag_weight_kg')::numeric, 30),
    p_dados->>'notes',
    v_uid,
    v_autor,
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

  -- Histórico do estoque (uma linha por ingrediente)
  INSERT INTO estoque_movimentos (farm_id, ingredient_id, tipo, quantidade, saldo_apos, batch_id, created_by)
  SELECT v_farm, s.id, 'batida', -i.quantidade, s.current_stock, v_batch_id, v_uid
  FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric)
  JOIN supplement_ingredients s ON s.id = i.ingredient_id;

  RETURN jsonb_build_object('success', true, 'code', 'BATIDA_CRIADA', 'batch_id', v_batch_id, 'message', 'Batida criada com sucesso.');
EXCEPTION
  WHEN unique_violation THEN
    SELECT id INTO v_batch_id FROM supplement_batches WHERE idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT', 'idempotent', true,
        'batch_id', v_batch_id, 'message', 'Batida já processada anteriormente.');
    END IF;
    RETURN jsonb_build_object('success', false, 'code', SQLSTATE, 'message', format('Erro inesperado: %s', SQLERRM));
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
  WHEN check_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'ESTOQUE_INSUFICIENTE',
      'message', 'A batida deixaria um ingrediente com estoque negativo.');
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'code', SQLSTATE, 'message', format('Erro inesperado: %s', SQLERRM));
END;
$$;

REVOKE ALL ON FUNCTION public.criar_batida(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_batida(jsonb) TO authenticated, service_role;
