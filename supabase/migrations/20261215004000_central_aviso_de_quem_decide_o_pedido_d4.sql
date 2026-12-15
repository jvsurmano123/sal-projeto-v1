CREATE FUNCTION central.decide_compra_e_abate(p_usuario_id uuid, p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT NOT central.excecao_desliga_na_fazenda(p_usuario_id, p_fazenda_id, 'aprovar')
    AND (
      EXISTS (
        SELECT 1
        FROM central.vinculo_fazenda vf
        WHERE vf.usuario_id = p_usuario_id
          AND vf.fazenda_id = p_fazenda_id
          AND vf.papel_vinculo = 'dono_cliente'
      )
      OR EXISTS (
        SELECT 1
        FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = p_usuario_id
          AND uf.fazenda_id = p_fazenda_id
          AND uf.ativo
          AND (
            uf.perfil = 'admin'
            OR EXISTS (
              SELECT 1
              FROM jsonb_array_elements(uf.excecoes) e
              WHERE e ->> 'permissao' = 'aprovar' AND e ->> 'estado' = 'liga'
            )
          )
      )
    )
$$;
REVOKE ALL ON FUNCTION central.decide_compra_e_abate(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.gestores_da_regiao_da_fazenda(p_fazenda_id uuid) RETURNS uuid[]
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(array_agg(DISTINCT vf.usuario_id), '{}')
  FROM central.vinculo_fazenda vf
  WHERE vf.fazenda_id = p_fazenda_id
    AND vf.papel_vinculo = 'gestor_regiao'
$$;
REVOKE ALL ON FUNCTION central.gestores_da_regiao_da_fazenda(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.avisar_pedido_de_aprovacao() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_decidem uuid[];
  v_so_veem uuid[];
BEGIN
  IF TG_OP = 'INSERT' AND NEW.situacao = 'pendente' THEN
    IF NEW.tipo = 'entrega' THEN
      v_decidem := array_remove(central.gestores_da_regiao_da_fazenda(NEW.fazenda_id), NEW.solicitante_id);
      IF cardinality(v_decidem) = 0 THEN
        v_decidem := array_remove(ARRAY(
          SELECT DISTINCT vf.usuario_id
          FROM central.vinculo_fazenda vf
          WHERE vf.fazenda_id = NEW.fazenda_id AND vf.papel_vinculo = 'diretoria'
        ), NEW.solicitante_id);
      END IF;
      v_so_veem := '{}';
    ELSE
      SELECT
        coalesce(array_agg(c.id) FILTER (WHERE c.decide), '{}'),
        coalesce(array_agg(c.id) FILTER (WHERE NOT c.decide), '{}')
      INTO v_decidem, v_so_veem
      FROM (
        SELECT p.id,
          NEW.tipo NOT IN ('compra_venda', 'abate') OR central.decide_compra_e_abate(p.id, NEW.fazenda_id) AS decide
        FROM unnest(central.pessoas_do_lado_da_fazenda(NEW.fazenda_id)) AS p(id)
        WHERE p.id IS DISTINCT FROM NEW.solicitante_id
          AND central.ve_pedido_da_pessoa(p.id, NEW.fazenda_id, NEW.tipo)
      ) c;
    END IF;
    PERFORM central.avisar(
      v_decidem, NEW.fazenda_id, 'pedido_de_aprovacao', NEW.id, 'warning',
      'Pedido aguardando aprovação: ' || NEW.titulo, NEW.detalhe);
    PERFORM central.avisar(
      v_so_veem, NEW.fazenda_id, 'pedido_de_aprovacao', NEW.id, 'info',
      'Pedido aguardando o admin aprovar: ' || NEW.titulo, NEW.detalhe);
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
