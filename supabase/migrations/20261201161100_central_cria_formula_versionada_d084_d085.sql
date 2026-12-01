CREATE TABLE central.formula (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  suplemento_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT formula_pk PRIMARY KEY (id),
  CONSTRAINT formula_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT formula_suplemento_id_uq UNIQUE (suplemento_id),
  CONSTRAINT formula_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT formula_suplemento_id_fk FOREIGN KEY (suplemento_id, fazenda_id) REFERENCES central.suplemento (id, fazenda_id)
);

CREATE INDEX formula_fazenda_id_ix ON central.formula (fazenda_id);
CREATE INDEX formula_suplemento_id_fazenda_id_ix ON central.formula (suplemento_id, fazenda_id);

CREATE TABLE central.formula_versao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  formula_id uuid NOT NULL,
  numero integer NOT NULL,
  vigente_desde date NOT NULL,
  motivo text NOT NULL,
  autor_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT formula_versao_pk PRIMARY KEY (id),
  CONSTRAINT formula_versao_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT formula_versao_formula_id_numero_uq UNIQUE (formula_id, numero),
  CONSTRAINT formula_versao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT formula_versao_formula_id_fk FOREIGN KEY (formula_id, fazenda_id) REFERENCES central.formula (id, fazenda_id),
  CONSTRAINT formula_versao_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT formula_versao_numero_ck CHECK (numero >= 1),
  CONSTRAINT formula_versao_motivo_ck CHECK (motivo IN ('manual', 'ajuste_fechamento', 'importacao'))
);

CREATE INDEX formula_versao_fazenda_id_ix ON central.formula_versao (fazenda_id);
CREATE INDEX formula_versao_formula_id_fazenda_id_ix ON central.formula_versao (formula_id, fazenda_id);
CREATE INDEX formula_versao_autor_id_ix ON central.formula_versao (autor_id);

CREATE TABLE central.formula_ingrediente (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  formula_versao_id uuid NOT NULL,
  insumo_fazenda_id uuid NOT NULL,
  inclusao numeric(7, 6) NOT NULL,
  CONSTRAINT formula_ingrediente_pk PRIMARY KEY (id),
  CONSTRAINT formula_ingrediente_formula_versao_id_insumo_fazenda_id_uq UNIQUE (formula_versao_id, insumo_fazenda_id),
  CONSTRAINT formula_ingrediente_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT formula_ingrediente_formula_versao_id_fk FOREIGN KEY (formula_versao_id, fazenda_id) REFERENCES central.formula_versao (id, fazenda_id),
  CONSTRAINT formula_ingrediente_insumo_fazenda_id_fk FOREIGN KEY (insumo_fazenda_id, fazenda_id) REFERENCES central.insumo_fazenda (id, fazenda_id),
  CONSTRAINT formula_ingrediente_inclusao_ck CHECK (inclusao > 0 AND inclusao <= 1)
);

CREATE INDEX formula_ingrediente_fazenda_id_ix ON central.formula_ingrediente (fazenda_id);
CREATE INDEX formula_ingrediente_formula_versao_id_fazenda_id_ix ON central.formula_ingrediente (formula_versao_id, fazenda_id);
CREATE INDEX formula_ingrediente_insumo_fazenda_id_fazenda_id_ix ON central.formula_ingrediente (insumo_fazenda_id, fazenda_id);

ALTER TABLE central.formula ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.formula_versao ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.formula_ingrediente ENABLE ROW LEVEL SECURITY;

CREATE POLICY formula_le_por_vinculo ON central.formula
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY formula_versao_le_por_vinculo ON central.formula_versao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY formula_ingrediente_le_por_vinculo ON central.formula_ingrediente
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER formula_recusa_delete BEFORE DELETE ON central.formula
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER formula_versao_recusa_delete BEFORE DELETE ON central.formula_versao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER formula_ingrediente_recusa_delete BEFORE DELETE ON central.formula_ingrediente
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.formula, central.formula_versao, central.formula_ingrediente FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.formula, central.formula_versao, central.formula_ingrediente TO authenticated;
GRANT SELECT, INSERT ON central.formula, central.formula_versao, central.formula_ingrediente TO service_role;
