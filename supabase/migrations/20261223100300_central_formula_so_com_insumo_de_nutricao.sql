CREATE OR REPLACE FUNCTION central.insumos_da_formula(p_fazenda_id uuid, p_formula_versao_id uuid, p_ingredientes jsonb) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_ingrediente jsonb;
  v_soma numeric;
  v_recusado text;
BEGIN
  SELECT coalesce(sum((e.value ->> 'inclusao')::numeric), 0) INTO v_soma
  FROM jsonb_array_elements(p_ingredientes) e;
  IF v_soma = 0 OR abs(v_soma - 1) > 0.000000001 THEN
    RAISE EXCEPTION 'central.formula: as inclusões não somam 100%% (D-085)' USING ERRCODE = 'check_violation';
  END IF;
  SELECT i.nome INTO v_recusado
  FROM jsonb_array_elements(p_ingredientes) e
  JOIN central.insumo_fazenda i ON i.id = (e.value ->> 'insumoFazendaId')::uuid
  WHERE i.tipo NOT IN ('nucleo', 'ingrediente', 'dieta')
    AND NOT EXISTS (
      SELECT 1
      FROM central.formula_versao nova
      JOIN central.formula_versao anterior ON anterior.formula_id = nova.formula_id AND anterior.numero < nova.numero
      JOIN central.formula_ingrediente fi ON fi.formula_versao_id = anterior.id
      WHERE nova.id = p_formula_versao_id AND fi.insumo_fazenda_id = i.id
    )
  LIMIT 1;
  IF v_recusado IS NOT NULL THEN
    RAISE EXCEPTION 'central.formula: o tipo do insumo % não entra na fórmula', v_recusado USING ERRCODE = 'check_violation';
  END IF;
  FOR v_ingrediente IN SELECT value FROM jsonb_array_elements(p_ingredientes) LOOP
    INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES (gen_random_uuid(), p_fazenda_id, p_formula_versao_id,
      (v_ingrediente ->> 'insumoFazendaId')::uuid, (v_ingrediente ->> 'inclusao')::numeric);
  END LOOP;
END
$$;
