DROP POLICY pedido_de_aprovacao_le_quem_pode ON central.pedido_de_aprovacao;

CREATE POLICY pedido_de_aprovacao_le_quem_pode ON central.pedido_de_aprovacao
  FOR SELECT TO authenticated
  USING (solicitante_id = (SELECT auth.uid())
    OR fazenda_id IN (
      SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid())
        AND vf.papel_vinculo <> 'usuario_fazenda'
        AND (tipo <> 'entrega' OR vf.papel_vinculo <> 'dono_cliente')
    )
    OR (tipo <> 'entrega' AND fazenda_id IN (
      SELECT uf.fazenda_id FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = (SELECT auth.uid())
        AND uf.ativo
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
    )));
