CREATE TABLE central.aviso_do_usuario (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL,
  fazenda_id uuid,
  origem text NOT NULL,
  origem_id uuid NOT NULL,
  gravidade text NOT NULL,
  titulo text NOT NULL,
  texto text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  lida_em timestamptz,
  CONSTRAINT aviso_do_usuario_pk PRIMARY KEY (id),
  CONSTRAINT aviso_do_usuario_usuario_id_origem_origem_id_uq UNIQUE (usuario_id, origem, origem_id),
  CONSTRAINT aviso_do_usuario_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT aviso_do_usuario_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT aviso_do_usuario_origem_ck CHECK (origem IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega')),
  CONSTRAINT aviso_do_usuario_gravidade_ck CHECK (gravidade IN ('danger', 'warning', 'info', 'conflict')),
  CONSTRAINT aviso_do_usuario_titulo_ck CHECK (btrim(titulo) <> ''),
  CONSTRAINT aviso_do_usuario_lida_em_ck CHECK (lida_em IS NULL OR lida_em >= criado_em)
);
CREATE INDEX aviso_do_usuario_usuario_id_criado_em_ix ON central.aviso_do_usuario (usuario_id, criado_em DESC);
CREATE INDEX aviso_do_usuario_fazenda_id_ix ON central.aviso_do_usuario (fazenda_id) WHERE fazenda_id IS NOT NULL;

ALTER TABLE central.aviso_do_usuario ENABLE ROW LEVEL SECURITY;
CREATE POLICY aviso_do_usuario_le_os_proprios ON central.aviso_do_usuario
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.aviso_do_usuario AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER aviso_do_usuario_recusa_delete BEFORE DELETE ON central.aviso_do_usuario
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.aviso_do_usuario FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.aviso_do_usuario TO authenticated;
GRANT SELECT ON central.aviso_do_usuario TO service_role;

CREATE FUNCTION central.avisar(
  p_usuarios uuid[], p_fazenda_id uuid, p_origem text, p_origem_id uuid, p_gravidade text, p_titulo text, p_texto text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO central.aviso_do_usuario (usuario_id, fazenda_id, origem, origem_id, gravidade, titulo, texto)
  SELECT DISTINCT u.id, p_fazenda_id, p_origem, p_origem_id, p_gravidade, p_titulo, p_texto
  FROM unnest(p_usuarios) AS u(id)
  WHERE u.id IS NOT NULL
  ON CONFLICT ON CONSTRAINT aviso_do_usuario_usuario_id_origem_origem_id_uq DO NOTHING
$$;
REVOKE ALL ON FUNCTION central.avisar(uuid[], uuid, text, uuid, text, text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.pessoas_da_fazenda_com_papel(p_fazenda_id uuid, p_papeis text[], p_perfis text[])
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(array_agg(DISTINCT x.usuario_id), '{}')
  FROM (
    SELECT vf.usuario_id FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.papel_vinculo = ANY (p_papeis)
    UNION
    SELECT uf.usuario_id FROM central.usuario_fazenda uf
    WHERE uf.fazenda_id = p_fazenda_id AND uf.ativo AND uf.perfil = ANY (p_perfis)
  ) x
$$;
REVOKE ALL ON FUNCTION central.pessoas_da_fazenda_com_papel(uuid, text[], text[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.avisar_alerta_da_fazenda() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM central.avisar(
    central.pessoas_da_fazenda_com_papel(NEW.fazenda_id, ARRAY['consultor_responsavel', 'consultor_secundario'], '{}'),
    NEW.fazenda_id, 'alerta', NEW.id,
    CASE NEW.gravidade WHEN 'critico' THEN 'danger' ELSE 'warning' END,
    NEW.titulo, NEW.detalhe);
  RETURN NULL;
END
$$;
CREATE TRIGGER alerta_da_fazenda_avisa AFTER INSERT ON central.alerta_da_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.avisar_alerta_da_fazenda();

CREATE FUNCTION central.avisar_pedido_de_aprovacao() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.situacao = 'pendente' THEN
    PERFORM central.avisar(
      array_remove(central.pessoas_da_fazenda_com_papel(NEW.fazenda_id, ARRAY['dono_cliente'],
        CASE WHEN NEW.tipo IN ('compra_venda', 'abate') THEN ARRAY['admin'] ELSE ARRAY['admin', 'gerente'] END),
        NEW.solicitante_id),
      NEW.fazenda_id, 'pedido_de_aprovacao', NEW.id, 'warning', 'Pedido aguardando aprovação: ' || NEW.titulo, NEW.detalhe);
  ELSIF TG_OP = 'UPDATE' AND OLD.situacao = 'pendente' AND NEW.situacao <> 'pendente' THEN
    PERFORM central.avisar(
      ARRAY[NEW.solicitante_id], NEW.fazenda_id, 'decisao_do_pedido', NEW.id,
      CASE NEW.situacao WHEN 'aprovado' THEN 'info' ELSE 'warning' END,
      CASE NEW.situacao WHEN 'aprovado' THEN 'Pedido aprovado: ' ELSE 'Pedido recusado: ' END || NEW.titulo,
      coalesce(NEW.motivo, NEW.detalhe));
  END IF;
  RETURN NULL;
END
$$;
CREATE TRIGGER pedido_de_aprovacao_avisa AFTER INSERT OR UPDATE OF situacao ON central.pedido_de_aprovacao
  FOR EACH ROW EXECUTE FUNCTION central.avisar_pedido_de_aprovacao();

CREATE FUNCTION central.avisar_entrega() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM central.avisar(
    array_remove(central.pessoas_da_fazenda_com_papel(NEW.fazenda_id, ARRAY['dono_cliente'], ARRAY['admin', 'gerente']),
      NEW.entregue_por),
    NEW.fazenda_id, 'entrega', NEW.id, 'info', 'Nova entrega da consultoria',
    coalesce(NEW.comentario_consultor, 'O documento está disponível para baixar.'));
  RETURN NULL;
END
$$;
CREATE TRIGGER entrega_avisa AFTER INSERT ON central.entrega
  FOR EACH ROW EXECUTE FUNCTION central.avisar_entrega();

REVOKE ALL ON FUNCTION central.avisar_alerta_da_fazenda() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION central.avisar_pedido_de_aprovacao() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION central.avisar_entrega() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.marcar_avisos_como_lidos(p_ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_marcados integer;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT (SELECT central.sessao_cumpre_o_segundo_fator()) THEN
    RAISE EXCEPTION 'central.aviso_do_usuario: sessão sem permissão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE central.aviso_do_usuario a SET lida_em = now()
  WHERE a.usuario_id = (SELECT auth.uid()) AND a.id = ANY (p_ids) AND a.lida_em IS NULL;
  GET DIAGNOSTICS v_marcados = ROW_COUNT;
  RETURN v_marcados;
END
$$;
REVOKE ALL ON FUNCTION central.marcar_avisos_como_lidos(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.marcar_avisos_como_lidos(uuid[]) TO authenticated;
