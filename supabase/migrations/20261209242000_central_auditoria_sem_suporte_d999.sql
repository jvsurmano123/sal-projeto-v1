DROP POLICY auditoria_le_pela_equipe_maxima ON central.auditoria;
CREATE POLICY auditoria_le_pela_equipe_maxima ON central.auditoria
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM central.equipe_maxima e
    WHERE e.usuario_id = (SELECT auth.uid()) AND e.ativo
      AND e.papel IN ('diretoria', 'diretoria_tecnica', 'gestor', 'consultor')
  ));
