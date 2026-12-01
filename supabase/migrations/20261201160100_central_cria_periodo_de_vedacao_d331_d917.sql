CREATE TABLE central.periodo_vedacao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  pasto_id uuid NOT NULL,
  inicio date NOT NULL,
  fim date NOT NULL,
  motivo text NOT NULL,
  evento_id uuid NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT periodo_vedacao_pk PRIMARY KEY (id),
  CONSTRAINT periodo_vedacao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT periodo_vedacao_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  CONSTRAINT periodo_vedacao_evento_id_fk FOREIGN KEY (evento_id, fazenda_id) REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT periodo_vedacao_motivo_ck CHECK (motivo IN ('vedacao', 'reforma')),
  CONSTRAINT periodo_vedacao_fim_ck CHECK (fim >= inicio)
);

CREATE INDEX periodo_vedacao_fazenda_id_ix ON central.periodo_vedacao (fazenda_id);
CREATE INDEX periodo_vedacao_pasto_id_ix ON central.periodo_vedacao (pasto_id, fazenda_id, inicio);
CREATE INDEX periodo_vedacao_evento_id_ix ON central.periodo_vedacao (evento_id, fazenda_id);

CREATE TRIGGER periodo_vedacao_recusa_delete BEFORE DELETE ON central.periodo_vedacao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE central.periodo_vedacao ENABLE ROW LEVEL SECURITY;

CREATE POLICY periodo_vedacao_le_por_vinculo ON central.periodo_vedacao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

REVOKE ALL ON central.periodo_vedacao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.periodo_vedacao TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.periodo_vedacao TO service_role;
