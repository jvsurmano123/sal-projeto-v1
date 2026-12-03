CREATE FUNCTION central.regioes_que_gerencio()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT em.regiao_id
  FROM central.equipe_maxima em
  WHERE em.usuario_id = (SELECT auth.uid())
    AND em.ativo
    AND em.papel = 'gestor'
    AND em.regiao_id IS NOT NULL
$$;

CREATE FUNCTION central.sou_da_diretoria()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.equipe_maxima em
    WHERE em.usuario_id = (SELECT auth.uid())
      AND em.ativo
      AND em.papel IN ('diretoria', 'diretoria_tecnica')
  )
$$;

CREATE FUNCTION central.pessoas_da_equipe_que_vejo()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT em.usuario_id
  FROM central.equipe_maxima em
  WHERE (SELECT central.sessao_cumpre_o_segundo_fator())
    AND (em.regiao_id IN (SELECT central.regioes_que_gerencio()) OR (SELECT central.sou_da_diretoria()))
$$;

REVOKE ALL ON FUNCTION central.regioes_que_gerencio() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION central.sou_da_diretoria() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION central.pessoas_da_equipe_que_vejo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.regioes_que_gerencio() TO authenticated;
GRANT EXECUTE ON FUNCTION central.sou_da_diretoria() TO authenticated;
GRANT EXECUTE ON FUNCTION central.pessoas_da_equipe_que_vejo() TO authenticated;

CREATE POLICY equipe_maxima_le_a_da_regiao ON central.equipe_maxima
  FOR SELECT TO authenticated
  USING (usuario_id IN (SELECT central.pessoas_da_equipe_que_vejo()));

CREATE POLICY usuario_le_a_equipe_da_regiao ON central.usuario
  FOR SELECT TO authenticated
  USING (id IN (SELECT central.pessoas_da_equipe_que_vejo()));
