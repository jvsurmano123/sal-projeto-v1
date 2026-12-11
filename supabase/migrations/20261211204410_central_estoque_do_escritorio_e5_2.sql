CREATE FUNCTION central.criar_insumo_da_fazenda_do_catalogo(p_fazenda_id uuid, p_codigo text, p_autor_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_item central.insumo_catalogo_item;
  v_catalogo_id uuid;
  v_existente uuid;
  v_insumo central.insumo_fazenda;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.estoque_da_fazenda:' || p_fazenda_id::text, 0));
  SELECT i.* INTO v_item
  FROM central.insumo_catalogo_item i
  JOIN central.padrao_versao_vigente v ON v.id = i.padrao_versao_id
  WHERE v.tipo = 'insumos' AND i.padrao_tipo = 'insumos' AND i.codigo = p_codigo;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'catalogo_sem_o_insumo' USING ERRCODE = 'no_data_found';
  END IF;
  v_catalogo_id := coalesce(
    v_item.insumo_catalogo_id,
    (SELECT k.id FROM central.insumo_catalogo k WHERE k.codigo = p_codigo)
  );
  IF v_catalogo_id IS NULL THEN
    RAISE EXCEPTION 'catalogo_sem_o_insumo' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT f.id INTO v_existente
  FROM central.insumo_fazenda f
  WHERE f.fazenda_id = p_fazenda_id AND f.insumo_catalogo_id = v_catalogo_id AND f.ativo;
  IF FOUND THEN
    RETURN v_existente;
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, unidade_uso, prazo_entrega_dias, insumo_catalogo_id)
  VALUES (gen_random_uuid(), p_fazenda_id, v_item.nome, v_item.tipo, v_item.unidade_uso, v_item.prazo_entrega_dias,
    v_catalogo_id)
  RETURNING * INTO v_insumo;
  RETURN v_insumo.id;
END
$$;

REVOKE ALL ON FUNCTION central.criar_insumo_da_fazenda_do_catalogo(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.criar_insumo_da_fazenda_do_catalogo(uuid, text, uuid) TO service_role;

CREATE FUNCTION central.completar_preco_da_entrada(
  p_fazenda_id uuid, p_entrada_evento_id uuid, p_preco_kg numeric, p_autor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_preco central.estoque_entrada_preco;
  v_saldo_id uuid;
  v_valor numeric(14, 2);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.estoque_da_fazenda:' || p_fazenda_id::text, 0));
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.estoque_entrada_preco p
  SET preco_kg = p_preco_kg, preco_informado_por = p_autor_id, preco_informado_em = now()
  WHERE p.fazenda_id = p_fazenda_id AND p.entrada_evento_id = p_entrada_evento_id AND p.preco_kg IS NULL
  RETURNING * INTO v_preco;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'entrada_sem_preco_pendente' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT s.id INTO v_saldo_id
  FROM central.estoque_saldo s
  WHERE s.fazenda_id = p_fazenda_id AND s.insumo_fazenda_id = v_preco.insumo_fazenda_id;
  IF v_saldo_id IS NULL THEN
    RAISE EXCEPTION 'central.estoque_custo: a entrada % não tem saldo do insumo (D-324)', p_entrada_evento_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  v_valor := round(v_preco.quilos * v_preco.preco_kg, 2);
  UPDATE central.estoque_custo c
  SET quilos_com_preco = c.quilos_com_preco + v_preco.quilos, valor_pago = c.valor_pago + v_valor,
    atualizado_em = now()
  WHERE c.estoque_saldo_id = v_saldo_id AND c.fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN
    INSERT INTO central.estoque_custo (id, fazenda_id, estoque_saldo_id, quilos_com_preco, valor_pago)
    VALUES (gen_random_uuid(), p_fazenda_id, v_saldo_id, v_preco.quilos, v_valor);
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.completar_preco_da_entrada(uuid, uuid, numeric, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.completar_preco_da_entrada(uuid, uuid, numeric, uuid) TO service_role;
