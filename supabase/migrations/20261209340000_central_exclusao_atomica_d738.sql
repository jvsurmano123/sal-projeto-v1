ALTER TABLE central.pedido_lgpd ADD COLUMN banco_anonimizado_em timestamptz;

CREATE TRIGGER pedido_lgpd_audita AFTER INSERT OR UPDATE ON central.pedido_lgpd
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

CREATE OR REPLACE FUNCTION central.anonimizar_titular(p_pedido_id uuid, p_atendente_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido central.pedido_lgpd;
  v_email text;
BEGIN
  SELECT * INTO v_pedido FROM central.pedido_lgpd WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_pedido.banco_anonimizado_em IS NOT NULL THEN
    RETURN;
  END IF;
  IF v_pedido.situacao <> 'aberto' THEN
    RAISE EXCEPTION 'pedido já atendido' USING ERRCODE = 'restrict_violation';
  END IF;
  IF v_pedido.tipo <> 'exclusao' THEN
    RAISE EXCEPTION 'o pedido não é de exclusão' USING ERRCODE = 'check_violation';
  END IF;
  IF p_atendente_id = v_pedido.titular_id THEN
    RAISE EXCEPTION 'o atendente é o próprio titular' USING ERRCODE = 'LG002';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.usuario u
    WHERE u.id = v_pedido.titular_id
      AND u.tipo = 'fazenda'
      AND EXISTS (
        SELECT 1 FROM central.vinculo_fazenda vf
        WHERE vf.usuario_id = u.id
          AND vf.fazenda_id = v_pedido.fazenda_id
          AND vf.papel_vinculo IN ('usuario_fazenda', 'dono_cliente')
      )
  ) THEN
    RAISE EXCEPTION 'titular não é pessoa da fazenda' USING ERRCODE = 'LG001';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.usuario_fazenda uf
    WHERE uf.usuario_id = p_atendente_id
      AND uf.fazenda_id = v_pedido.fazenda_id
      AND uf.perfil = 'admin'
      AND uf.ativo
  ) AND NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = p_atendente_id
      AND vf.fazenda_id = v_pedido.fazenda_id
      AND vf.papel_vinculo = 'dono_cliente'
  ) THEN
    RAISE EXCEPTION 'atendente não é admin da fazenda' USING ERRCODE = 'LG002';
  END IF;
  SELECT u.email INTO v_email FROM central.usuario u WHERE u.id = v_pedido.titular_id;
  PERFORM set_config('central.autor_id', p_atendente_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.usuario
    SET nome = 'Pessoa anonimizada', email = NULL, telefone = NULL, ativo = false
    WHERE id = v_pedido.titular_id;
  IF v_email IS NOT NULL THEN
    UPDATE central.convite
      SET email = 'anonimizado+' || v_pedido.titular_id::text || '@invalido.local',
          nome = 'Pessoa anonimizada'
      WHERE lower(email) = lower(v_email);
  END IF;
  UPDATE central.usuario_fazenda
    SET ativo = false
    WHERE usuario_id = v_pedido.titular_id AND fazenda_id = v_pedido.fazenda_id AND ativo;
  DELETE FROM central.vinculo_fazenda
    WHERE usuario_id = v_pedido.titular_id AND fazenda_id = v_pedido.fazenda_id;
  UPDATE central.pedido_lgpd
    SET banco_anonimizado_em = now()
    WHERE id = p_pedido_id;
END $$;

REVOKE ALL ON FUNCTION central.anonimizar_titular(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.anonimizar_titular(uuid, uuid) TO service_role;

CREATE FUNCTION central.concluir_pedido_lgpd(p_pedido_id uuid, p_atendente_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido central.pedido_lgpd;
BEGIN
  SELECT * INTO v_pedido FROM central.pedido_lgpd WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_pedido.situacao = 'atendido' THEN
    RETURN;
  END IF;
  IF v_pedido.situacao <> 'aberto' THEN
    RAISE EXCEPTION 'pedido já recusado' USING ERRCODE = 'restrict_violation';
  END IF;
  IF v_pedido.tipo <> 'exclusao' THEN
    RAISE EXCEPTION 'o pedido não é de exclusão' USING ERRCODE = 'check_violation';
  END IF;
  IF v_pedido.banco_anonimizado_em IS NULL THEN
    RAISE EXCEPTION 'a anonimização no banco não terminou' USING ERRCODE = 'LG003';
  END IF;
  PERFORM set_config('central.autor_id', p_atendente_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.pedido_lgpd
    SET situacao = 'atendido',
        atendido_em = now(),
        atendido_por_id = p_atendente_id,
        resumo = 'Dados pessoais anonimizados: nome, e-mail e telefone substituídos pelo marcador, convites anonimizados e conta do Auth desativada. Os lançamentos ficam com o autor pseudonimizado.'
    WHERE id = p_pedido_id;
END $$;

REVOKE ALL ON FUNCTION central.concluir_pedido_lgpd(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.concluir_pedido_lgpd(uuid, uuid) TO service_role;
