-- Permite que administradores da mesma fazenda excluam registros de transferencias.
-- Corrige 403 em DELETE via PostgREST quando RLS não tinha política para DELETE.

GRANT DELETE ON TABLE transferencias TO authenticated;

DROP POLICY IF EXISTS "transferencias_delete_admin" ON transferencias;

CREATE POLICY "transferencias_delete_admin"
  ON transferencias FOR DELETE
  TO authenticated
  USING (
    farm_id = (SELECT p.farm_id FROM profiles p WHERE p.id = auth.uid())
    AND (SELECT p.role FROM profiles p WHERE p.id = auth.uid()) = 'admin'
  );
