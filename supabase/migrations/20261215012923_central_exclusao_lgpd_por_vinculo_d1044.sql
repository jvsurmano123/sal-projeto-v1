ALTER TABLE central.pedido_lgpd ADD COLUMN cadastro_anonimizado boolean;

CREATE FUNCTION central.tem_outro_vinculo_ativo_de_fazenda(p_usuario_id uuid, p_fora_fazenda_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM central.usuario_fazenda uf
    WHERE uf.usuario_id = p_usuario_id AND uf.fazenda_id <> p_fora_fazenda_id AND uf.ativo
  ) OR EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = p_usuario_id AND vf.fazenda_id <> p_fora_fazenda_id
      AND vf.papel_vinculo IN ('usuario_fazenda', 'dono_cliente')
  )
$$;
REVOKE ALL ON FUNCTION central.tem_outro_vinculo_ativo_de_fazenda(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.anonimizar_titular_na_sessao(p_pedido_id uuid, p_atendente_id uuid, p_nivel_da_sessao text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido central.pedido_lgpd;
  v_email text;
  v_mantem_o_cadastro boolean;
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
  PERFORM pg_advisory_xact_lock(hashtextextended('central.admins_da_fazenda:' || v_pedido.fazenda_id::text, 0));
  PERFORM central.exigir_atendente_do_pedido_lgpd(p_pedido_id, p_atendente_id, p_nivel_da_sessao);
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
  PERFORM pg_advisory_xact_lock(hashtextextended('central.titular_lgpd:' || v_pedido.titular_id::text, 0));
  v_mantem_o_cadastro := central.tem_outro_vinculo_ativo_de_fazenda(v_pedido.titular_id, v_pedido.fazenda_id);
  SELECT u.email INTO v_email FROM central.usuario u WHERE u.id = v_pedido.titular_id;
  PERFORM set_config('central.autor_id', p_atendente_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_mantem_o_cadastro THEN
    IF v_email IS NOT NULL THEN
      UPDATE central.convite
        SET situacao = 'revogado', revogado_em = now(), versao = versao + 1
        WHERE fazenda_id = v_pedido.fazenda_id AND lower(email) = lower(v_email) AND situacao = 'pendente';
      UPDATE central.convite
        SET email = 'anonimizado+' || v_pedido.titular_id::text || '@invalido.local',
            nome = 'Pessoa anonimizada'
        WHERE fazenda_id = v_pedido.fazenda_id AND lower(email) = lower(v_email);
    END IF;
  ELSE
    UPDATE central.usuario
      SET nome = 'Pessoa anonimizada', email = NULL, telefone = NULL, ativo = false
      WHERE id = v_pedido.titular_id;
    IF v_email IS NOT NULL THEN
      UPDATE central.convite
        SET email = 'anonimizado+' || v_pedido.titular_id::text || '@invalido.local',
            nome = 'Pessoa anonimizada'
        WHERE lower(email) = lower(v_email);
    END IF;
  END IF;
  UPDATE central.usuario_fazenda
    SET ativo = false
    WHERE usuario_id = v_pedido.titular_id AND fazenda_id = v_pedido.fazenda_id AND ativo;
  DELETE FROM central.vinculo_fazenda
    WHERE usuario_id = v_pedido.titular_id AND fazenda_id = v_pedido.fazenda_id;
  UPDATE central.pedido_lgpd
    SET banco_anonimizado_em = now(),
        cadastro_anonimizado = NOT v_mantem_o_cadastro
    WHERE id = p_pedido_id;
END $$;
REVOKE ALL ON FUNCTION central.anonimizar_titular_na_sessao(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.anonimizar_titular_na_sessao(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION central.concluir_pedido_lgpd_na_sessao(p_pedido_id uuid, p_atendente_id uuid, p_nivel_da_sessao text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido central.pedido_lgpd;
  v_atendente text;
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
  PERFORM pg_advisory_xact_lock(hashtextextended('central.admins_da_fazenda:' || v_pedido.fazenda_id::text, 0));
  v_atendente := central.exigir_atendente_do_pedido_lgpd(p_pedido_id, p_atendente_id, p_nivel_da_sessao);
  PERFORM set_config('central.autor_id', p_atendente_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.pedido_lgpd
    SET situacao = 'atendido',
        atendido_em = now(),
        atendido_por_id = p_atendente_id,
        resumo = CASE WHEN v_pedido.cadastro_anonimizado IS DISTINCT FROM false
            THEN 'Dados pessoais anonimizados: nome, e-mail e telefone substituídos pelo marcador, convites anonimizados e conta do Auth desativada. Os lançamentos ficam com o autor pseudonimizado.'
            ELSE 'Acesso a esta fazenda encerrado: perfil e vínculo desativados, e os convites desta fazenda revogados e anonimizados. O cadastro e o acesso às outras fazendas continuam, porque a pessoa ainda tem vínculo ativo em outra fazenda (D-1044). Os lançamentos ficam como estão.'
          END
          || CASE WHEN v_atendente = 'diretoria'
            THEN ' Atendido pela diretoria da Máxima, porque o titular era o único admin da fazenda.'
            ELSE '' END
    WHERE id = p_pedido_id;
END $$;
REVOKE ALL ON FUNCTION central.concluir_pedido_lgpd_na_sessao(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.concluir_pedido_lgpd_na_sessao(uuid, uuid, text) TO service_role;
