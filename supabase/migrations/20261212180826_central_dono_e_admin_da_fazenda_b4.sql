ALTER TABLE central.aviso_do_usuario
  DROP CONSTRAINT aviso_do_usuario_origem_ck,
  ADD CONSTRAINT aviso_do_usuario_origem_ck CHECK (origem IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega',
    'lembrete_do_dia', 'nps', 'transferencia_a_receber', 'extrato_de_despesas', 'resposta_do_suporte',
    'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio', 'formula_alterada', 'cliente_novo',
    'admin_novo'));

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
          'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio', 'cliente_novo', 'admin_novo')
        OR jsonb_typeof(t.canais) <> 'array'
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(t.canais) AS c(canal)
          WHERE jsonb_typeof(c.canal) <> 'string' OR c.canal #>> '{}' NOT IN ('central', 'push', 'whatsapp', 'email')
        )
    )
$$;
REVOKE ALL ON FUNCTION central.canais_de_aviso_validos(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.canais_de_aviso_validos(jsonb) TO authenticated, service_role;

CREATE FUNCTION central.avisar_admin_novo_da_fazenda() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_autor uuid := nullif(current_setting('central.autor_id', true), '')::uuid;
  v_consultores uuid[];
  v_fazenda text;
  v_admin text;
  v_quem text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = NEW.usuario_id AND u.ativo) THEN
    RETURN NULL;
  END IF;
  SELECT coalesce(array_agg(DISTINCT vf.usuario_id), '{}') INTO v_consultores
  FROM central.vinculo_fazenda vf
  WHERE vf.fazenda_id = NEW.fazenda_id AND vf.papel_vinculo = 'consultor_responsavel'
    AND vf.usuario_id <> NEW.usuario_id
    AND (v_autor IS NULL OR vf.usuario_id <> v_autor);
  IF cardinality(v_consultores) = 0 THEN
    RETURN NULL;
  END IF;
  SELECT f.nome INTO v_fazenda FROM central.fazenda f WHERE f.id = NEW.fazenda_id;
  SELECT u.nome INTO v_admin FROM central.usuario u WHERE u.id = NEW.usuario_id;
  SELECT u.nome INTO v_quem FROM central.usuario u WHERE u.id = v_autor AND v_autor <> NEW.usuario_id;
  PERFORM central.avisar_com_ocorrencia(
    v_consultores, NEW.fazenda_id, 'admin_novo', NEW.id,
    CASE TG_OP WHEN 'INSERT' THEN 'entrou' ELSE 'virou_admin:' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS') END,
    'info',
    'Admin novo: ' || coalesce(v_fazenda, 'fazenda'),
    format('%s agora é admin (dono) da fazenda %s%s. Admin vê os valores em R$ e aprova os pedidos.',
      coalesce(v_admin, 'Uma pessoa'), coalesce(v_fazenda, ''),
      CASE WHEN v_quem IS NULL THEN '' ELSE ', por ' || v_quem END),
    'equipe:' || NEW.fazenda_id::text
  );
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.avisar_admin_novo_da_fazenda() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER usuario_fazenda_avisa_admin_novo AFTER INSERT ON central.usuario_fazenda
  FOR EACH ROW WHEN (NEW.perfil = 'admin' AND NEW.ativo)
  EXECUTE FUNCTION central.avisar_admin_novo_da_fazenda();

CREATE TRIGGER usuario_fazenda_avisa_admin_promovido AFTER UPDATE OF ativo, perfil ON central.usuario_fazenda
  FOR EACH ROW WHEN (NEW.perfil = 'admin' AND NEW.ativo AND (OLD.perfil <> 'admin' OR NOT OLD.ativo))
  EXECUTE FUNCTION central.avisar_admin_novo_da_fazenda();

CREATE FUNCTION central.dar_dono_ao_virar_admin() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = NEW.usuario_id AND u.ativo) THEN
    RETURN NULL;
  END IF;
  INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), NEW.usuario_id, NEW.fazenda_id, 'dono_cliente', 'cliente_socio')
  ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.dar_dono_ao_virar_admin() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER usuario_fazenda_da_o_dono AFTER UPDATE OF ativo, perfil ON central.usuario_fazenda
  FOR EACH ROW WHEN (NEW.perfil = 'admin' AND NEW.ativo AND (OLD.perfil <> 'admin' OR NOT OLD.ativo))
  EXECUTE FUNCTION central.dar_dono_ao_virar_admin();

CREATE OR REPLACE FUNCTION central.guardar_usuario_fazenda(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.usuario_fazenda;
  v_atual central.usuario_fazenda;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'usuario_fazenda', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.usuario_fazenda, p_linha || jsonb_build_object('criado_em', now()));
  SELECT * INTO v_atual FROM central.usuario_fazenda t WHERE t.id = v_linha.id;
  IF v_linha.perfil = 'admin' AND v_linha.ativo AND NOT (coalesce(v_atual.perfil = 'admin' AND v_atual.ativo, false)) THEN
    IF NOT central.pode_criar_admin_da_fazenda(p_autor_id, coalesce(v_atual.fazenda_id, v_linha.fazenda_id)) THEN
      RAISE EXCEPTION 'central.usuario_fazenda: quem grava não pode criar o admin da fazenda' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF cardinality(v_linha.retiros) > 0 THEN
      RAISE EXCEPTION 'central.usuario_fazenda: o admin não recebe retiro' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_linha.retiros) AS r(id)
    WHERE NOT EXISTS (SELECT 1 FROM central.retiro t WHERE t.id = r.id AND t.fazenda_id = v_linha.fazenda_id)
  ) THEN
    RAISE EXCEPTION 'central.usuario_fazenda: há retiro de outra fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.usuario_fazenda SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.usuario_fazenda t SET versao = v_linha.versao,
    perfil = v_linha.perfil,
    retiros = v_linha.retiros,
    excecoes = v_linha.excecoes,
    ativo = v_linha.ativo
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.usuario_fazenda: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.guardar_usuario_fazenda(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_usuario_fazenda(uuid, uuid, integer, jsonb, jsonb) TO service_role;
