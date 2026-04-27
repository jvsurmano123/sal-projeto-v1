-- Permite que administradores da mesma fazenda excluam registros de distribuição de sal.

GRANT DELETE ON TABLE distributions TO authenticated;

DROP POLICY IF EXISTS "distributions_delete_admin" ON distributions;

CREATE POLICY "distributions_delete_admin"
  ON distributions FOR DELETE
  TO authenticated
  USING (
    lot_id IN (
      SELECT id FROM lots 
      WHERE farm_id = (SELECT p.farm_id FROM profiles p WHERE p.id = auth.uid())
    )
    AND (SELECT p.role FROM profiles p WHERE p.id = auth.uid()) = 'admin'
  );
