CREATE TABLE central.lote (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  codigo text NOT NULL,
  nome text NOT NULL,
  local_tipo text NOT NULL,
  local_id uuid NOT NULL,
  situacao text NOT NULL DEFAULT 'ativo',
  versao integer NOT NULL DEFAULT 1,
  criado_por_evento_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lote_pk PRIMARY KEY (id),
  CONSTRAINT lote_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT lote_fazenda_id_codigo_uq UNIQUE (fazenda_id, codigo),
  CONSTRAINT lote_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT lote_criado_por_evento_id_fk FOREIGN KEY (criado_por_evento_id, fazenda_id) REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT lote_codigo_ck CHECK (codigo ~ '^L-[0-9]{4,}$'),
  CONSTRAINT lote_local_tipo_ck CHECK (local_tipo IN ('pasto', 'curral')),
  CONSTRAINT lote_situacao_ck CHECK (situacao IN ('ativo', 'encerrado')),
  CONSTRAINT lote_versao_ck CHECK (versao >= 1),
  CONSTRAINT lote_nome_ck CHECK (btrim(nome) <> '')
);

CREATE INDEX lote_criado_por_evento_id_ix ON central.lote (criado_por_evento_id, fazenda_id);

CREATE TABLE central.lote_composicao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  lote_id uuid NOT NULL,
  categoria_id uuid NOT NULL,
  sexo text NOT NULL,
  era date NOT NULL,
  era_estimada boolean NOT NULL DEFAULT false,
  raca_id uuid,
  cabecas integer NOT NULL,
  peso_medio_kg numeric(12, 3),
  peso_data date,
  peso_estimado boolean NOT NULL DEFAULT false,
  CONSTRAINT lote_composicao_pk PRIMARY KEY (id),
  CONSTRAINT lote_composicao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT lote_composicao_lote_id_fk FOREIGN KEY (lote_id, fazenda_id) REFERENCES central.lote (id, fazenda_id),
  CONSTRAINT lote_composicao_lote_id_categoria_id_sexo_era_raca_id_uq
    UNIQUE NULLS NOT DISTINCT (lote_id, categoria_id, sexo, era, raca_id),
  CONSTRAINT lote_composicao_sexo_ck CHECK (sexo IN ('macho', 'femea')),
  CONSTRAINT lote_composicao_era_ck CHECK (extract(day FROM era) = 1),
  CONSTRAINT lote_composicao_cabecas_ck CHECK (cabecas >= 0),
  CONSTRAINT lote_composicao_peso_medio_kg_ck CHECK (peso_medio_kg > 0),
  CONSTRAINT lote_composicao_peso_data_ck CHECK ((peso_medio_kg IS NULL) = (peso_data IS NULL))
);

CREATE INDEX lote_composicao_fazenda_id_ix ON central.lote_composicao (fazenda_id);
CREATE INDEX lote_composicao_lote_id_ix ON central.lote_composicao (lote_id, fazenda_id);

CREATE TABLE central.lote_cocho (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  lote_id uuid NOT NULL,
  cocho_id uuid NOT NULL,
  suplemento_id uuid NOT NULL,
  categorias_atendidas uuid[] NOT NULL DEFAULT '{}',
  CONSTRAINT lote_cocho_pk PRIMARY KEY (id),
  CONSTRAINT lote_cocho_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT lote_cocho_lote_id_fk FOREIGN KEY (lote_id, fazenda_id) REFERENCES central.lote (id, fazenda_id),
  CONSTRAINT lote_cocho_cocho_id_fk FOREIGN KEY (cocho_id, fazenda_id) REFERENCES central.cocho (id, fazenda_id),
  CONSTRAINT lote_cocho_lote_id_cocho_id_uq UNIQUE (lote_id, cocho_id)
);

CREATE INDEX lote_cocho_fazenda_id_ix ON central.lote_cocho (fazenda_id);
CREATE INDEX lote_cocho_lote_id_ix ON central.lote_cocho (lote_id, fazenda_id);
CREATE INDEX lote_cocho_cocho_id_ix ON central.lote_cocho (cocho_id, fazenda_id);

ALTER TABLE central.lote ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.lote_composicao ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.lote_cocho ENABLE ROW LEVEL SECURITY;

CREATE POLICY lote_le_por_vinculo ON central.lote
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY lote_composicao_le_por_vinculo ON central.lote_composicao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY lote_cocho_le_por_vinculo ON central.lote_cocho
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER lote_recusa_delete BEFORE DELETE ON central.lote
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER lote_composicao_recusa_delete BEFORE DELETE ON central.lote_composicao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER lote_cocho_recusa_delete BEFORE DELETE ON central.lote_cocho
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.lote, central.lote_composicao, central.lote_cocho FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.lote, central.lote_composicao, central.lote_cocho TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.lote, central.lote_composicao, central.lote_cocho TO service_role;
