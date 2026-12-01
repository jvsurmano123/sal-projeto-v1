CREATE TABLE central.suplemento (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL,
  consumo_referencia_g integer NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT suplemento_pk PRIMARY KEY (id),
  CONSTRAINT suplemento_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT suplemento_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT suplemento_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT suplemento_tipo_ck CHECK (tipo IN ('mineral', 'proteinado', 'energetico', 'racao')),
  CONSTRAINT suplemento_consumo_referencia_g_ck CHECK (consumo_referencia_g BETWEEN 1 AND 5000)
);

CREATE INDEX suplemento_fazenda_id_ix ON central.suplemento (fazenda_id);
CREATE UNIQUE INDEX suplemento_fazenda_id_nome_ativo_uq ON central.suplemento (fazenda_id, lower(btrim(nome))) WHERE ativo;

CREATE TABLE central.embalagem (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  suplemento_id uuid NOT NULL,
  nome text NOT NULL,
  peso_kg numeric(12, 3) NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT embalagem_pk PRIMARY KEY (id),
  CONSTRAINT embalagem_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT embalagem_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT embalagem_suplemento_id_fk FOREIGN KEY (suplemento_id, fazenda_id) REFERENCES central.suplemento (id, fazenda_id),
  CONSTRAINT embalagem_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT embalagem_peso_kg_ck CHECK (peso_kg > 0)
);

CREATE INDEX embalagem_fazenda_id_ix ON central.embalagem (fazenda_id);
CREATE INDEX embalagem_suplemento_id_ix ON central.embalagem (suplemento_id, fazenda_id);
CREATE UNIQUE INDEX embalagem_suplemento_id_ativa_uq ON central.embalagem (suplemento_id) WHERE ativo;

CREATE TABLE central.insumo_fazenda (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL,
  unidade_uso text NOT NULL DEFAULT 'kg',
  custo_kg numeric(14, 4),
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT insumo_fazenda_pk PRIMARY KEY (id),
  CONSTRAINT insumo_fazenda_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT insumo_fazenda_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT insumo_fazenda_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT insumo_fazenda_tipo_ck CHECK (tipo IN ('nucleo', 'ingrediente', 'pastagem', 'sanidade', 'dieta')),
  CONSTRAINT insumo_fazenda_unidade_uso_ck CHECK (unidade_uso = 'kg'),
  CONSTRAINT insumo_fazenda_custo_kg_ck CHECK (custo_kg > 0)
);

CREATE INDEX insumo_fazenda_fazenda_id_ix ON central.insumo_fazenda (fazenda_id);
CREATE UNIQUE INDEX insumo_fazenda_fazenda_id_nome_ativo_uq ON central.insumo_fazenda (fazenda_id, lower(btrim(nome))) WHERE ativo;

ALTER TABLE central.suplemento ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.embalagem ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.insumo_fazenda ENABLE ROW LEVEL SECURITY;

CREATE POLICY suplemento_le_por_vinculo ON central.suplemento
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY embalagem_le_por_vinculo ON central.embalagem
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY insumo_fazenda_le_por_vinculo ON central.insumo_fazenda
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER suplemento_recusa_delete BEFORE DELETE ON central.suplemento
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER embalagem_recusa_delete BEFORE DELETE ON central.embalagem
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER insumo_fazenda_recusa_delete BEFORE DELETE ON central.insumo_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.suplemento, central.embalagem, central.insumo_fazenda FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.suplemento, central.embalagem, central.insumo_fazenda TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.suplemento, central.embalagem, central.insumo_fazenda TO service_role;
