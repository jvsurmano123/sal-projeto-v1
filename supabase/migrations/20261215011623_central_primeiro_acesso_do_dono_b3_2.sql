CREATE FUNCTION central.conferir_validade_do_codigo_provisorio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_validade interval := interval '7 days';
BEGIN
  IF EXISTS (
    SELECT 1 FROM central.usuario_fazenda uf
    WHERE uf.usuario_id = NEW.usuario_id AND uf.perfil = 'admin' AND uf.ativo
  ) THEN
    v_validade := interval '24 hours';
  END IF;

  IF NEW.expira_em > now() + v_validade + interval '1 minute' THEN
    RAISE EXCEPTION 'central.codigo_provisorio: validade acima de % para este perfil', v_validade
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION central.conferir_validade_do_codigo_provisorio() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER codigo_provisorio_validade_por_perfil
BEFORE INSERT OR UPDATE OF expira_em ON central.codigo_provisorio
FOR EACH ROW EXECUTE FUNCTION central.conferir_validade_do_codigo_provisorio();

CREATE FUNCTION central.registrar_primeiro_acesso(
  p_usuario_id uuid,
  p_aparelho_id text DEFAULT NULL,
  p_agente text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_codigo central.codigo_provisorio;
BEGIN
  DELETE FROM central.codigo_provisorio c
  WHERE c.usuario_id = p_usuario_id
  RETURNING c.* INTO v_codigo;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.registrar_primeiro_acesso: não há código provisório para consumir'
      USING ERRCODE = 'no_data_found';
  END IF;

  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES (
    'codigo_provisorio',
    p_usuario_id,
    'delete',
    jsonb_build_object(
      'evento', 'primeiro_acesso',
      'aparelho_id', left(p_aparelho_id, 80),
      'agente', left(p_agente, 300),
      'expira_em', v_codigo.expira_em,
      'criado_em', v_codigo.criado_em
    ),
    NULL,
    p_usuario_id,
    'app'
  );
END
$$;
REVOKE ALL ON FUNCTION central.registrar_primeiro_acesso(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_primeiro_acesso(uuid, text, text) TO service_role;
