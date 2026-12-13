CREATE FUNCTION central.eh_admin_ativo_da_fazenda(p_usuario_id uuid, p_fazenda_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = p_usuario_id AND u.ativo)
    AND (
      EXISTS (
        SELECT 1 FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = p_usuario_id AND uf.fazenda_id = p_fazenda_id AND uf.perfil = 'admin' AND uf.ativo
      )
      OR EXISTS (
        SELECT 1 FROM central.vinculo_fazenda vf
        WHERE vf.usuario_id = p_usuario_id AND vf.fazenda_id = p_fazenda_id AND vf.papel_vinculo = 'dono_cliente'
      )
    )
$$;
REVOKE ALL ON FUNCTION central.eh_admin_ativo_da_fazenda(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.eh_admin_ativo_da_fazenda(uuid, uuid) TO service_role;

CREATE FUNCTION central.ha_outro_admin_ativo_da_fazenda(p_fazenda_id uuid, p_fora_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM (
      SELECT uf.usuario_id FROM central.usuario_fazenda uf
      WHERE uf.fazenda_id = p_fazenda_id AND uf.perfil = 'admin' AND uf.ativo
      UNION
      SELECT vf.usuario_id FROM central.vinculo_fazenda vf
      WHERE vf.fazenda_id = p_fazenda_id AND vf.papel_vinculo = 'dono_cliente'
    ) AS a
    JOIN central.usuario u ON u.id = a.usuario_id AND u.ativo
    WHERE a.usuario_id <> p_fora_id
  )
$$;
REVOKE ALL ON FUNCTION central.ha_outro_admin_ativo_da_fazenda(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ha_outro_admin_ativo_da_fazenda(uuid, uuid) TO service_role;

CREATE FUNCTION central.atendente_do_pedido_lgpd(p_pedido_id uuid, p_atendente_id uuid, p_nivel_da_sessao text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pedido central.pedido_lgpd;
BEGIN
  SELECT * INTO v_pedido FROM central.pedido_lgpd WHERE id = p_pedido_id;
  IF NOT FOUND OR p_atendente_id IS NULL OR p_atendente_id = v_pedido.titular_id THEN
    RETURN NULL;
  END IF;
  IF central.eh_admin_ativo_da_fazenda(p_atendente_id, v_pedido.fazenda_id) THEN
    RETURN 'admin_da_fazenda';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.equipe_maxima e
    JOIN central.usuario u ON u.id = e.usuario_id AND u.ativo AND u.tipo = 'maxima'
    WHERE e.usuario_id = p_atendente_id AND e.papel = 'diretoria' AND e.ativo
  ) THEN
    RETURN NULL;
  END IF;
  IF central.ha_outro_admin_ativo_da_fazenda(v_pedido.fazenda_id, v_pedido.titular_id) THEN
    RETURN NULL;
  END IF;
  IF v_pedido.banco_anonimizado_em IS NULL
     AND NOT central.eh_admin_ativo_da_fazenda(v_pedido.titular_id, v_pedido.fazenda_id) THEN
    RETURN NULL;
  END IF;
  IF coalesce(p_nivel_da_sessao, '') <> 'aal2' OR NOT central.sessao_cumpre_o_segundo_fator() THEN
    RETURN 'segundo_fator_pendente';
  END IF;
  RETURN 'diretoria';
END $$;
REVOKE ALL ON FUNCTION central.atendente_do_pedido_lgpd(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.atendente_do_pedido_lgpd(uuid, uuid, text) TO service_role;

CREATE FUNCTION central.exigir_atendente_do_pedido_lgpd(p_pedido_id uuid, p_atendente_id uuid, p_nivel_da_sessao text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_atendente text := central.atendente_do_pedido_lgpd(p_pedido_id, p_atendente_id, p_nivel_da_sessao);
BEGIN
  IF v_atendente = 'segundo_fator_pendente' THEN
    RAISE EXCEPTION 'a diretoria atende só com o segundo fator' USING ERRCODE = 'LG004';
  END IF;
  IF v_atendente IS NULL THEN
    RAISE EXCEPTION 'atendente não pode atender este pedido' USING ERRCODE = 'LG002';
  END IF;
  RETURN v_atendente;
END $$;
REVOKE ALL ON FUNCTION central.exigir_atendente_do_pedido_lgpd(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.anonimizar_titular_na_sessao(p_pedido_id uuid, p_atendente_id uuid, p_nivel_da_sessao text)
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

REVOKE ALL ON FUNCTION central.anonimizar_titular_na_sessao(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.anonimizar_titular_na_sessao(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION central.anonimizar_titular(p_pedido_id uuid, p_atendente_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.anonimizar_titular_na_sessao(p_pedido_id, p_atendente_id, NULL)
$$;
REVOKE ALL ON FUNCTION central.anonimizar_titular(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.anonimizar_titular(uuid, uuid) TO service_role;

CREATE FUNCTION central.concluir_pedido_lgpd_na_sessao(p_pedido_id uuid, p_atendente_id uuid, p_nivel_da_sessao text)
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
        resumo = 'Dados pessoais anonimizados: nome, e-mail e telefone substituídos pelo marcador, convites anonimizados e conta do Auth desativada. Os lançamentos ficam com o autor pseudonimizado.'
          || CASE WHEN v_atendente = 'diretoria'
            THEN ' Atendido pela diretoria da Máxima, porque o titular era o único admin da fazenda.'
            ELSE '' END
    WHERE id = p_pedido_id;
END $$;

REVOKE ALL ON FUNCTION central.concluir_pedido_lgpd_na_sessao(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.concluir_pedido_lgpd_na_sessao(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION central.concluir_pedido_lgpd(p_pedido_id uuid, p_atendente_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.concluir_pedido_lgpd_na_sessao(p_pedido_id, p_atendente_id, NULL)
$$;
REVOKE ALL ON FUNCTION central.concluir_pedido_lgpd(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.concluir_pedido_lgpd(uuid, uuid) TO service_role;

ALTER TABLE central.aviso_do_usuario
  DROP CONSTRAINT aviso_do_usuario_origem_ck,
  ADD CONSTRAINT aviso_do_usuario_origem_ck CHECK (origem IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega',
    'lembrete_do_dia', 'nps', 'transferencia_a_receber', 'extrato_de_despesas', 'resposta_do_suporte',
    'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio', 'formula_alterada', 'cliente_novo',
    'admin_novo', 'pedido_lgpd_do_unico_admin'));

CREATE OR REPLACE FUNCTION central.canais_de_aviso_validos(p_canais jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_typeof(p_canais) = 'object'
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(p_canais) AS t(tipo, canais)
      WHERE t.tipo NOT IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega', 'lembrete_do_dia',
          'nps', 'transferencia_a_receber', 'extrato_de_despesas', 'resposta_do_suporte',
          'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio', 'cliente_novo', 'admin_novo',
          'pedido_lgpd_do_unico_admin')
        OR jsonb_typeof(t.canais) <> 'array'
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(t.canais) AS c(canal)
          WHERE jsonb_typeof(c.canal) <> 'string' OR c.canal #>> '{}' NOT IN ('central', 'push', 'whatsapp', 'email')
        )
    )
$$;
REVOKE ALL ON FUNCTION central.canais_de_aviso_validos(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.canais_de_aviso_validos(jsonb) TO authenticated, service_role;

CREATE FUNCTION central.avisar_pedido_lgpd_do_unico_admin() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_consultores uuid[];
  v_fazenda text;
  v_fuso text;
BEGIN
  IF NOT central.eh_admin_ativo_da_fazenda(NEW.titular_id, NEW.fazenda_id)
     OR central.ha_outro_admin_ativo_da_fazenda(NEW.fazenda_id, NEW.titular_id) THEN
    RETURN NULL;
  END IF;
  SELECT coalesce(array_agg(DISTINCT vf.usuario_id), '{}') INTO v_consultores
  FROM central.vinculo_fazenda vf
  WHERE vf.fazenda_id = NEW.fazenda_id AND vf.papel_vinculo = 'consultor_responsavel'
    AND vf.usuario_id <> NEW.titular_id;
  IF cardinality(v_consultores) = 0 THEN
    RETURN NULL;
  END IF;
  SELECT f.nome, f.fuso INTO v_fazenda, v_fuso FROM central.fazenda f WHERE f.id = NEW.fazenda_id;
  PERFORM central.avisar_com_ocorrencia(
    v_consultores, NEW.fazenda_id, 'pedido_lgpd_do_unico_admin', NEW.id, 'registrado', 'warning',
    'Pedido LGPD do único admin: ' || coalesce(v_fazenda, 'fazenda'),
    format('O único admin da fazenda %s pediu %s dos dados pessoais (LGPD). Quem atende é a diretoria da Máxima, até %s.',
      coalesce(v_fazenda, ''),
      CASE NEW.tipo WHEN 'exclusao' THEN 'a exclusão' ELSE 'a cópia' END,
      to_char(NEW.prazo_em AT TIME ZONE coalesce(v_fuso, 'America/Sao_Paulo'), 'DD/MM/YYYY')),
    'equipe:' || NEW.fazenda_id::text
  );
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.avisar_pedido_lgpd_do_unico_admin() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER pedido_lgpd_avisa_unico_admin AFTER INSERT ON central.pedido_lgpd
  FOR EACH ROW EXECUTE FUNCTION central.avisar_pedido_lgpd_do_unico_admin();
