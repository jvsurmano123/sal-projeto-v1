DROP POLICY saude_do_cliente_completa_le_quem_pode ON central.saude_do_cliente_completa;
CREATE POLICY saude_do_cliente_completa_le_quem_pode ON central.saude_do_cliente_completa
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria')
  ));

COMMENT ON TABLE central.saude_do_cliente_completa IS
  'Nota de saúde por fazenda com o componente de satisfação; só gestor da região e diretoria leem, como as respostas de satisfação (D-643, D-727).';
