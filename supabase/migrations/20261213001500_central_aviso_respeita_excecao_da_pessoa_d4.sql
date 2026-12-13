CREATE FUNCTION central.excecao_desliga_na_fazenda(p_usuario_id uuid, p_fazenda_id uuid, p_permissao text) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.usuario_fazenda uf
    CROSS JOIN LATERAL jsonb_array_elements(uf.excecoes) e
    WHERE uf.usuario_id = p_usuario_id
      AND uf.fazenda_id = p_fazenda_id
      AND uf.ativo
      AND e ->> 'permissao' = p_permissao
      AND e ->> 'estado' = 'desliga'
  )
$$;
REVOKE ALL ON FUNCTION central.excecao_desliga_na_fazenda(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.pessoa_desligou_na_fazenda(p_usuario_id uuid, p_fazenda_id uuid, p_permissao text) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NOT NULL AND p_usuario_id IS DISTINCT FROM (SELECT auth.uid()) THEN true
    ELSE central.excecao_desliga_na_fazenda(p_usuario_id, p_fazenda_id, p_permissao)
  END
$$;
REVOKE ALL ON FUNCTION central.pessoa_desligou_na_fazenda(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pessoa_desligou_na_fazenda(uuid, uuid, text) TO authenticated, service_role;

CREATE FUNCTION central.sem_quem_desligou(p_usuarios uuid[], p_fazenda_id uuid, p_permissao text) RETURNS uuid[]
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(array_agg(DISTINCT u.id), '{}')
  FROM unnest(p_usuarios) AS u(id)
  WHERE u.id IS NOT NULL
    AND NOT central.excecao_desliga_na_fazenda(u.id, p_fazenda_id, p_permissao)
$$;
REVOKE ALL ON FUNCTION central.sem_quem_desligou(uuid[], uuid, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.avisar_pedido_de_aprovacao() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.situacao = 'pendente' THEN
    PERFORM central.avisar(
      central.sem_quem_desligou(
        array_remove(central.pessoas_da_fazenda_com_papel(NEW.fazenda_id, ARRAY['dono_cliente'],
          CASE WHEN NEW.tipo IN ('compra_venda', 'abate') THEN ARRAY['admin'] ELSE ARRAY['admin', 'gerente'] END),
          NEW.solicitante_id),
        NEW.fazenda_id, 'aprovar'),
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
REVOKE ALL ON FUNCTION central.avisar_pedido_de_aprovacao() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.avisar_entrega() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM central.avisar(
    central.sem_quem_desligou(
      array_remove(central.pessoas_da_fazenda_com_papel(NEW.fazenda_id, ARRAY['dono_cliente'], ARRAY['admin', 'gerente']),
        NEW.entregue_por),
      NEW.fazenda_id, 'ver_pbc'),
    NEW.fazenda_id, 'entrega', NEW.id, 'info', 'Nova entrega da consultoria',
    coalesce(NEW.comentario_consultor, 'O documento está disponível para baixar.'));
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.avisar_entrega() FROM PUBLIC, anon, authenticated, service_role;
