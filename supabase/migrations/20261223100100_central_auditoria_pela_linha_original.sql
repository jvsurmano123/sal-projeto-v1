CREATE FUNCTION central.sou_da_diretoria_geral() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT central.sessao_de_pessoa_ativa() AND EXISTS (
    SELECT 1
    FROM central.equipe_maxima em
    JOIN central.usuario u ON u.id = em.usuario_id AND u.ativo
    WHERE em.usuario_id = (SELECT auth.uid()) AND em.ativo AND em.papel = 'diretoria'
  )
$$;

CREATE FUNCTION central.linha_auditada_existe(p_tabela text, p_registro_id uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_tabela regclass := coalesce(to_regclass(format('central.%I', p_tabela)), to_regclass(format('migracao.%I', p_tabela)));
  v_coluna text := CASE WHEN p_tabela = 'revisao_concluida' THEN 'fazenda_id' ELSE 'id' END;
  v_existe boolean;
BEGIN
  IF v_tabela IS NULL OR NOT central.sou_da_diretoria_geral() THEN
    RETURN false;
  END IF;
  EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %I = $1)', v_tabela, v_coluna) INTO v_existe USING p_registro_id;
  RETURN v_existe;
END
$$;

CREATE FUNCTION central.pode_ler_auditoria(p_tabela text, p_registro_id uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SET search_path = ''
AS $$
DECLARE
  v_tabela regclass;
  v_coluna text := CASE WHEN p_tabela = 'revisao_concluida' THEN 'fazenda_id' ELSE 'id' END;
  v_le boolean;
BEGIN
  IF p_tabela IN ('codigo_de_reserva', 'codigo_provisorio') THEN
    RETURN p_registro_id = (SELECT auth.uid()) OR central.sou_da_diretoria_geral();
  END IF;
  v_tabela := coalesce(to_regclass(format('central.%I', p_tabela)), to_regclass(format('migracao.%I', p_tabela)));
  IF v_tabela IS NULL OR NOT has_table_privilege(v_tabela, 'SELECT') THEN
    RETURN central.sou_da_diretoria_geral();
  END IF;
  EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %I = $1)', v_tabela, v_coluna) INTO v_le USING p_registro_id;
  RETURN v_le OR (central.sou_da_diretoria_geral() AND NOT central.linha_auditada_existe(p_tabela, p_registro_id));
END
$$;

REVOKE ALL ON FUNCTION central.sou_da_diretoria_geral() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION central.linha_auditada_existe(text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION central.pode_ler_auditoria(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.sou_da_diretoria_geral() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION central.linha_auditada_existe(text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION central.pode_ler_auditoria(text, uuid) TO authenticated, service_role;

DROP POLICY auditoria_le_pela_equipe_maxima ON central.auditoria;
CREATE POLICY auditoria_le_pela_equipe_maxima ON central.auditoria
  FOR SELECT TO authenticated
  USING (
  EXISTS (
    SELECT 1 FROM central.equipe_maxima e
    WHERE e.usuario_id = (SELECT auth.uid()) AND e.ativo
      AND e.papel IN ('diretoria', 'diretoria_tecnica', 'gestor', 'consultor')
  )
  AND central.pode_ler_auditoria(tabela, registro_id)
);

COMMENT ON FUNCTION central.pode_ler_auditoria(text, uuid) IS
  'Diz se quem chama lê a linha de auditoria: a mesma regra de leitura da linha original. Acesso e 2FA: a própria pessoa e a diretoria geral. Linha apagada ou tabela com coluna reservada: só a diretoria geral.';
