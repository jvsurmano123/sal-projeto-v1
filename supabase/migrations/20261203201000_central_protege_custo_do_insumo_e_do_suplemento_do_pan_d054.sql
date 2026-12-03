REVOKE SELECT ON central.insumo_fazenda, central.pan_suplemento FROM authenticated;

GRANT SELECT (id, fazenda_id, nome, tipo, unidade_uso, ativo, criado_em, insumo_catalogo_id, estoque_seguranca_kg, prazo_entrega_dias)
  ON central.insumo_fazenda TO authenticated;
GRANT SELECT (id, fazenda_id, documento_versao_id, suplemento_id, formula_versao_id, peso_saco_kg)
  ON central.pan_suplemento TO authenticated;

CREATE FUNCTION central.custos_dos_insumos_que_posso_ver()
RETURNS TABLE (id uuid, fazenda_id uuid, custo_kg numeric, ativo boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT i.id, i.fazenda_id, i.custo_kg, i.ativo
  FROM central.insumo_fazenda i
  WHERE central.ve_valores_em_reais(i.fazenda_id)
    AND (SELECT central.sessao_cumpre_o_segundo_fator());
$$;

CREATE FUNCTION central.custos_dos_suplementos_do_pan_que_posso_ver()
RETURNS TABLE (id uuid, fazenda_id uuid, documento_versao_id uuid, suplemento_id uuid, custo_kg numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p.id, p.fazenda_id, p.documento_versao_id, p.suplemento_id, p.custo_kg
  FROM central.pan_suplemento p
  WHERE central.ve_valores_em_reais(p.fazenda_id)
    AND (SELECT central.sessao_cumpre_o_segundo_fator());
$$;

REVOKE ALL ON FUNCTION central.custos_dos_insumos_que_posso_ver(), central.custos_dos_suplementos_do_pan_que_posso_ver()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION central.custos_dos_insumos_que_posso_ver(), central.custos_dos_suplementos_do_pan_que_posso_ver()
  TO authenticated;

CREATE VIEW central.insumo_custo WITH (security_invoker = true) AS
SELECT c.id, c.fazenda_id, c.custo_kg, c.ativo FROM central.custos_dos_insumos_que_posso_ver() c;

CREATE VIEW central.pan_suplemento_custo WITH (security_invoker = true) AS
SELECT c.id, c.fazenda_id, c.documento_versao_id, c.suplemento_id, c.custo_kg
FROM central.custos_dos_suplementos_do_pan_que_posso_ver() c;

REVOKE ALL ON central.insumo_custo, central.pan_suplemento_custo FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.insumo_custo, central.pan_suplemento_custo TO authenticated;

NOTIFY pgrst, 'reload schema';

