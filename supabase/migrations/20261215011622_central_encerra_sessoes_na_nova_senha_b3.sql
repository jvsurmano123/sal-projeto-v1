CREATE FUNCTION central.encerrar_sessoes_do_usuario(p_usuario_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM auth.sessions WHERE user_id = p_usuario_id;
  DELETE FROM auth.refresh_tokens WHERE user_id = p_usuario_id::text;
END
$$;
REVOKE ALL ON FUNCTION central.encerrar_sessoes_do_usuario(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.encerrar_sessoes_do_usuario(uuid) TO service_role;
