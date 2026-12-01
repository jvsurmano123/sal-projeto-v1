CREATE TABLE central.retiro (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  nome text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT retiro_pk PRIMARY KEY (id),
  CONSTRAINT retiro_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT retiro_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT retiro_nome_ck CHECK (btrim(nome) <> '')
);

CREATE INDEX retiro_fazenda_id_ix ON central.retiro (fazenda_id);

CREATE TABLE central.pasto (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  retiro_id uuid NOT NULL,
  nome text NOT NULL,
  area_oficial_ha numeric(12, 4),
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pasto_pk PRIMARY KEY (id),
  CONSTRAINT pasto_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT pasto_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT pasto_retiro_id_fk FOREIGN KEY (retiro_id, fazenda_id) REFERENCES central.retiro (id, fazenda_id),
  CONSTRAINT pasto_area_oficial_ha_ck CHECK (area_oficial_ha > 0),
  CONSTRAINT pasto_nome_ck CHECK (btrim(nome) <> '')
);

CREATE INDEX pasto_fazenda_id_ix ON central.pasto (fazenda_id);
CREATE INDEX pasto_retiro_id_ix ON central.pasto (retiro_id, fazenda_id);

CREATE TABLE central.cocho (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  pasto_id uuid NOT NULL,
  nome text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cocho_pk PRIMARY KEY (id),
  CONSTRAINT cocho_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT cocho_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT cocho_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  CONSTRAINT cocho_nome_ck CHECK (btrim(nome) <> '')
);

CREATE INDEX cocho_fazenda_id_ix ON central.cocho (fazenda_id);
CREATE INDEX cocho_pasto_id_ix ON central.cocho (pasto_id, fazenda_id);

ALTER TABLE central.retiro ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.pasto ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.cocho ENABLE ROW LEVEL SECURITY;

CREATE POLICY retiro_le_por_vinculo ON central.retiro
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY pasto_le_por_vinculo ON central.pasto
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY cocho_le_por_vinculo ON central.cocho
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER retiro_recusa_delete BEFORE DELETE ON central.retiro
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER pasto_recusa_delete BEFORE DELETE ON central.pasto
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER cocho_recusa_delete BEFORE DELETE ON central.cocho
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.retiro, central.pasto, central.cocho FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.retiro, central.pasto, central.cocho TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.retiro, central.pasto, central.cocho TO service_role;
