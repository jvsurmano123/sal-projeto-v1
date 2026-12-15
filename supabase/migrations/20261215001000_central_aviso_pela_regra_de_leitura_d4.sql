CREATE FUNCTION central.ve_pbc_da_pessoa(p_usuario_id uuid, p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = p_usuario_id
      AND vf.fazenda_id = p_fazenda_id
      AND (
        (
          vf.papel_vinculo = 'dono_cliente'
          AND NOT central.excecao_desliga_na_fazenda(vf.usuario_id, p_fazenda_id, 'ver_pbc')
        )
        OR vf.papel_vinculo IN (
          'consultor_responsavel',
          'consultor_secundario',
          'gestor_regiao',
          'diretoria',
          'diretoria_tecnica'
        )
        OR (
          vf.papel_vinculo = 'usuario_fazenda'
          AND EXISTS (
            SELECT 1
            FROM central.usuario_fazenda uf
            WHERE uf.usuario_id = vf.usuario_id
              AND uf.fazenda_id = p_fazenda_id
              AND uf.ativo
              AND (
                (
                  uf.perfil IN ('admin', 'gerente', 'leitura')
                  AND NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(uf.excecoes) e
                    WHERE e ->> 'permissao' = 'ver_pbc' AND e ->> 'estado' = 'desliga'
                  )
                )
                OR EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(uf.excecoes) e
                  WHERE e ->> 'permissao' = 'ver_pbc' AND e ->> 'estado' = 'liga'
                )
              )
          )
        )
      )
  )
$$;
REVOKE ALL ON FUNCTION central.ve_pbc_da_pessoa(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.ve_pbc_e_entregas(p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.sessao_cumpre_o_segundo_fator()
    AND central.ve_pbc_da_pessoa((SELECT auth.uid()), p_fazenda_id)
$$;
REVOKE ALL ON FUNCTION central.ve_pbc_e_entregas(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ve_pbc_e_entregas(uuid) TO authenticated, service_role;

CREATE FUNCTION central.ve_pedido_da_pessoa(p_usuario_id uuid, p_fazenda_id uuid, p_tipo text) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = p_usuario_id
      AND vf.fazenda_id = p_fazenda_id
      AND vf.papel_vinculo <> 'usuario_fazenda'
      AND (p_tipo <> 'entrega' OR vf.papel_vinculo <> 'dono_cliente')
      AND NOT (
        vf.papel_vinculo = 'dono_cliente'
        AND central.excecao_desliga_na_fazenda(vf.usuario_id, vf.fazenda_id, 'aprovar')
      )
  )
  OR (p_tipo <> 'entrega' AND EXISTS (
    SELECT 1
    FROM central.usuario_fazenda uf
    WHERE uf.usuario_id = p_usuario_id
      AND uf.fazenda_id = p_fazenda_id
      AND uf.ativo
      AND EXISTS (
        SELECT 1 FROM central.vinculo_fazenda v
        WHERE v.usuario_id = uf.usuario_id AND v.fazenda_id = uf.fazenda_id
      )
      AND (
        (uf.perfil IN ('admin', 'gerente') AND NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements(uf.excecoes) e
          WHERE e ->> 'permissao' = 'aprovar' AND e ->> 'estado' = 'desliga'
        ))
        OR EXISTS (
          SELECT 1
          FROM jsonb_array_elements(uf.excecoes) e
          WHERE e ->> 'permissao' = 'aprovar' AND e ->> 'estado' = 'liga'
        )
      )
  ))
$$;
REVOKE ALL ON FUNCTION central.ve_pedido_da_pessoa(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.ve_pedido_de_aprovacao(p_fazenda_id uuid, p_tipo text) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.sessao_cumpre_o_segundo_fator()
    AND central.ve_pedido_da_pessoa((SELECT auth.uid()), p_fazenda_id, p_tipo)
$$;
REVOKE ALL ON FUNCTION central.ve_pedido_de_aprovacao(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ve_pedido_de_aprovacao(uuid, text) TO authenticated, service_role;

DROP POLICY pedido_de_aprovacao_le_quem_pode ON central.pedido_de_aprovacao;

CREATE POLICY pedido_de_aprovacao_le_quem_pode ON central.pedido_de_aprovacao
  FOR SELECT TO authenticated
  USING (solicitante_id = (SELECT auth.uid()) OR central.ve_pedido_de_aprovacao(fazenda_id, tipo));

CREATE FUNCTION central.pessoas_do_lado_da_fazenda(p_fazenda_id uuid) RETURNS uuid[]
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(array_agg(DISTINCT vf.usuario_id), '{}')
  FROM central.vinculo_fazenda vf
  WHERE vf.fazenda_id = p_fazenda_id
    AND vf.papel_vinculo IN ('dono_cliente', 'usuario_fazenda')
$$;
REVOKE ALL ON FUNCTION central.pessoas_do_lado_da_fazenda(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.avisar_pedido_de_aprovacao() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.situacao = 'pendente' THEN
    PERFORM central.avisar(
      ARRAY(
        SELECT p.id
        FROM unnest(central.pessoas_do_lado_da_fazenda(NEW.fazenda_id)) AS p(id)
        WHERE p.id IS DISTINCT FROM NEW.solicitante_id
          AND central.ve_pedido_da_pessoa(p.id, NEW.fazenda_id, NEW.tipo)
      ),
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
    ARRAY(
      SELECT p.id
      FROM unnest(central.pessoas_do_lado_da_fazenda(NEW.fazenda_id)) AS p(id)
      WHERE p.id IS DISTINCT FROM NEW.entregue_por
        AND central.ve_pbc_da_pessoa(p.id, NEW.fazenda_id)
    ),
    NEW.fazenda_id, 'entrega', NEW.id, 'info', 'Nova entrega da consultoria',
    coalesce(NEW.comentario_consultor, 'O documento está disponível para baixar.'));
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.avisar_entrega() FROM PUBLIC, anon, authenticated, service_role;
