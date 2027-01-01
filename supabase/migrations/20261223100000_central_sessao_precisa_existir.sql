CREATE OR REPLACE FUNCTION central.sessao_de_pessoa_ativa() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT auth.uid() IS NULL
    OR (
      EXISTS (
        SELECT 1 FROM auth.sessions s
        WHERE s.id = central.uuid_da_sessao('session_id')
          AND s.user_id = auth.uid()
          AND (s.not_after IS NULL OR s.not_after > now())
      )
      AND NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = auth.uid() AND NOT u.ativo)
    )
$$;

CREATE OR REPLACE FUNCTION central.sou_da_diretoria() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT central.sessao_de_pessoa_ativa() AND EXISTS (
    SELECT 1
    FROM central.equipe_maxima em
    JOIN central.usuario u ON u.id = em.usuario_id AND u.ativo
    WHERE em.usuario_id = (SELECT auth.uid())
      AND em.ativo
      AND em.papel IN ('diretoria', 'diretoria_tecnica')
  )
$$;

CREATE OR REPLACE FUNCTION central.pessoa_desligou_na_fazenda(p_usuario_id uuid, p_fazenda_id uuid, p_permissao text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT CASE
    WHEN NOT central.sessao_de_pessoa_ativa() THEN true
    WHEN (SELECT auth.uid()) IS NOT NULL AND p_usuario_id IS DISTINCT FROM (SELECT auth.uid()) THEN true
    ELSE central.excecao_desliga_na_fazenda(p_usuario_id, p_fazenda_id, p_permissao)
  END
$$;

COMMENT ON FUNCTION central.sessao_de_pessoa_ativa() IS
  'Libera quem não tem pessoa no token ou a pessoa ativa cuja sessão existe em auth.sessions, é dela e está no prazo.';
