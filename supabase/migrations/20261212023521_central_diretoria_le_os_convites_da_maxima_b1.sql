CREATE POLICY convite_le_a_diretoria ON central.convite
  FOR SELECT TO authenticated
  USING (alvo = 'maxima' AND EXISTS (
    SELECT 1 FROM central.equipe_maxima e
    WHERE e.usuario_id = (SELECT auth.uid()) AND e.ativo AND e.papel = 'diretoria'
  ));
