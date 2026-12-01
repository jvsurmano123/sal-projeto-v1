CREATE TABLE central.pan_rebanho_planejado (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  categoria_id uuid NOT NULL,
  mes smallint NOT NULL,
  cabecas integer NOT NULL,
  CONSTRAINT pan_rebanho_planejado_pk PRIMARY KEY (id),
  CONSTRAINT pan_rebanho_planejado_documento_versao_id_categoria_id_mes_uq UNIQUE (documento_versao_id, categoria_id, mes),
  CONSTRAINT pan_rebanho_planejado_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT pan_rebanho_planejado_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id) REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT pan_rebanho_planejado_categoria_id_fk FOREIGN KEY (categoria_id) REFERENCES central.categoria_animal (id),
  CONSTRAINT pan_rebanho_planejado_mes_ck CHECK (mes BETWEEN 1 AND 12),
  CONSTRAINT pan_rebanho_planejado_cabecas_ck CHECK (cabecas >= 0)
);

CREATE INDEX pan_rebanho_planejado_fazenda_id_ix ON central.pan_rebanho_planejado (fazenda_id);
CREATE INDEX pan_rebanho_planejado_documento_versao_id_fazenda_id_ix ON central.pan_rebanho_planejado (documento_versao_id, fazenda_id);
CREATE INDEX pan_rebanho_planejado_categoria_id_ix ON central.pan_rebanho_planejado (categoria_id);

CREATE TABLE central.pan_suplemento (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  suplemento_id uuid NOT NULL,
  formula_versao_id uuid,
  custo_kg numeric(14, 4),
  peso_saco_kg numeric(12, 3),
  CONSTRAINT pan_suplemento_pk PRIMARY KEY (id),
  CONSTRAINT pan_suplemento_documento_versao_id_suplemento_id_uq UNIQUE (documento_versao_id, suplemento_id),
  CONSTRAINT pan_suplemento_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT pan_suplemento_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id) REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT pan_suplemento_suplemento_id_fk FOREIGN KEY (suplemento_id, fazenda_id) REFERENCES central.suplemento (id, fazenda_id),
  CONSTRAINT pan_suplemento_formula_versao_id_fk FOREIGN KEY (formula_versao_id, fazenda_id) REFERENCES central.formula_versao (id, fazenda_id),
  CONSTRAINT pan_suplemento_custo_kg_ck CHECK (custo_kg > 0),
  CONSTRAINT pan_suplemento_peso_saco_kg_ck CHECK (peso_saco_kg > 0)
);

CREATE INDEX pan_suplemento_fazenda_id_ix ON central.pan_suplemento (fazenda_id);
CREATE INDEX pan_suplemento_documento_versao_id_fazenda_id_ix ON central.pan_suplemento (documento_versao_id, fazenda_id);
CREATE INDEX pan_suplemento_suplemento_id_fazenda_id_ix ON central.pan_suplemento (suplemento_id, fazenda_id);
CREATE INDEX pan_suplemento_formula_versao_id_fazenda_id_ix ON central.pan_suplemento (formula_versao_id, fazenda_id)
  WHERE formula_versao_id IS NOT NULL;

ALTER TABLE central.pan_rebanho_planejado ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.pan_suplemento ENABLE ROW LEVEL SECURITY;

CREATE POLICY pan_rebanho_planejado_le_por_vinculo ON central.pan_rebanho_planejado
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY pan_suplemento_le_por_vinculo ON central.pan_suplemento
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER pan_rebanho_planejado_recusa_delete BEFORE DELETE ON central.pan_rebanho_planejado
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER pan_suplemento_recusa_delete BEFORE DELETE ON central.pan_suplemento
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.pan_rebanho_planejado, central.pan_suplemento FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.pan_rebanho_planejado, central.pan_suplemento TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.pan_rebanho_planejado, central.pan_suplemento TO service_role;
