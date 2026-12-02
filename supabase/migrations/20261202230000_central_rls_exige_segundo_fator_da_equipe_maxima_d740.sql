CREATE FUNCTION central.exige_segundo_fator(p_usuario_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = p_usuario_id AND u.tipo = 'maxima')
    OR EXISTS (SELECT 1 FROM central.equipe_maxima e WHERE e.usuario_id = p_usuario_id)
$$;

REVOKE ALL ON FUNCTION central.exige_segundo_fator(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.exige_segundo_fator(uuid) TO service_role;

CREATE FUNCTION central.sessao_cumpre_o_segundo_fator() RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    OR auth.uid() IS NULL
    OR NOT central.exige_segundo_fator(auth.uid())
$$;

REVOKE ALL ON FUNCTION central.sessao_cumpre_o_segundo_fator() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.sessao_cumpre_o_segundo_fator() TO authenticated;

DO $$
DECLARE
  v_tabela regclass;
BEGIN
  FOR v_tabela IN
    SELECT c.oid::regclass
    FROM pg_class c
    WHERE c.relkind = 'r'
      AND (
        (c.relnamespace = 'central'::regnamespace AND c.relname <> 'equipe_maxima')
        OR (c.relnamespace = 'migracao'::regnamespace
            AND c.relname IN ('revisao_categoria_lote', 'revisao_forrageira_pasto', 'suplemento_atual_lote'))
      )
    ORDER BY 1
  LOOP
    EXECUTE format(
      'CREATE POLICY exige_segundo_fator_da_equipe_maxima ON %s AS RESTRICTIVE FOR SELECT TO authenticated '
      'USING ((SELECT central.sessao_cumpre_o_segundo_fator()))',
      v_tabela
    );
  END LOOP;
END
$$;
