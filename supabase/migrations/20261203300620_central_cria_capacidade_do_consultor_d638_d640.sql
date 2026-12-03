CREATE TABLE central.capacidade_do_consultor (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL,
  horas_por_mes numeric(5, 1) NOT NULL,
  vigente_desde date NOT NULL,
  autor_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT capacidade_do_consultor_pk PRIMARY KEY (id),
  CONSTRAINT capacidade_do_consultor_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT capacidade_do_consultor_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT capacidade_do_consultor_usuario_id_vigente_desde_uq UNIQUE (usuario_id, vigente_desde),
  CONSTRAINT capacidade_do_consultor_horas_ck CHECK (horas_por_mes > 0 AND horas_por_mes <= 400)
);
CREATE INDEX capacidade_do_consultor_autor_id_ix ON central.capacidade_do_consultor (autor_id);

ALTER TABLE central.capacidade_do_consultor ENABLE ROW LEVEL SECURITY;
CREATE POLICY capacidade_do_consultor_le_quem_pode ON central.capacidade_do_consultor
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()) OR usuario_id IN (SELECT central.pessoas_da_equipe_que_vejo()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.capacidade_do_consultor AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER capacidade_do_consultor_recusa_delete BEFORE DELETE ON central.capacidade_do_consultor
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER capacidade_do_consultor_audita AFTER INSERT OR UPDATE ON central.capacidade_do_consultor
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.capacidade_do_consultor FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.capacidade_do_consultor TO authenticated;
GRANT SELECT, INSERT ON central.capacidade_do_consultor TO service_role;
