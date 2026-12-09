CREATE FUNCTION central.anonimizar_titular(p_pedido_id uuid, p_atendente_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido central.pedido_lgpd;
  v_email text;
  v_tipo text;
BEGIN
  SELECT * INTO v_pedido FROM central.pedido_lgpd WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_pedido.situacao <> 'aberto' THEN
    RAISE EXCEPTION 'pedido já atendido' USING ERRCODE = 'restrict_violation';
  END IF;
  IF v_pedido.tipo <> 'exclusao' THEN
    RAISE EXCEPTION 'o pedido não é de exclusão' USING ERRCODE = 'check_violation';
  END IF;
  SELECT u.email, u.tipo INTO v_email, v_tipo FROM central.usuario u WHERE u.id = v_pedido.titular_id;
  IF v_tipo IS DISTINCT FROM 'fazenda' THEN
    RAISE EXCEPTION 'titular não é pessoa da fazenda' USING ERRCODE = 'restrict_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_atendente_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.usuario
    SET nome = 'Pessoa anonimizada', email = NULL, telefone = NULL, ativo = false
    WHERE id = v_pedido.titular_id;
  IF v_email IS NOT NULL THEN
    UPDATE central.convite
      SET email = 'anonimizado+' || v_pedido.titular_id::text || '@invalido.local',
          nome = 'Pessoa anonimizada'
      WHERE email = v_email;
  END IF;
  UPDATE central.pedido_lgpd
    SET situacao = 'atendido',
        atendido_em = now(),
        atendido_por_id = p_atendente_id,
        resumo = 'Dados pessoais anonimizados: nome, e-mail e telefone substituídos pelo marcador, convites anonimizados e conta do Auth desativada. Os lançamentos ficam com o autor pseudonimizado.'
    WHERE id = p_pedido_id;
END $$;

REVOKE ALL ON FUNCTION central.anonimizar_titular(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.anonimizar_titular(uuid, uuid) TO service_role;

DROP POLICY pedido_lgpd_le_pelo_titular_ou_admin ON central.pedido_lgpd;
CREATE POLICY pedido_lgpd_le_pelo_titular_ou_admin ON central.pedido_lgpd
  FOR SELECT TO authenticated
  USING (
    titular_id = (SELECT auth.uid())
    OR pedido_por_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.fazenda_id = pedido_lgpd.fazenda_id
        AND vf.usuario_id = (SELECT auth.uid())
        AND vf.papel_vinculo = 'dono_cliente'
    )
    OR EXISTS (
      SELECT 1 FROM central.usuario_fazenda uf
      WHERE uf.fazenda_id = pedido_lgpd.fazenda_id
        AND uf.usuario_id = (SELECT auth.uid())
        AND uf.perfil = 'admin'
        AND uf.ativo
    )
  );
