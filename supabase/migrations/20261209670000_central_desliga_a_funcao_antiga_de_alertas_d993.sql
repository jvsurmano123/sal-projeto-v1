CREATE OR REPLACE FUNCTION central.atualizar_alertas_da_fazenda(p_agora timestamptz DEFAULT now(), p_dias_sem_lancamento integer DEFAULT 5)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'central.atualizar_alertas_da_fazenda foi substituída pelo motor de derivados (D-993)';
END;
$$;
REVOKE ALL ON FUNCTION central.atualizar_alertas_da_fazenda(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.atualizar_alertas_da_fazenda(timestamptz, integer) TO service_role;
