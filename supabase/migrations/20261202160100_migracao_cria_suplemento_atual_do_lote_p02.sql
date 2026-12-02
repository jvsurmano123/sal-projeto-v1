CREATE TABLE migracao.suplemento_atual_lote (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  lote_origem_id uuid NOT NULL,
  lote_id uuid,
  categoria_codigo text,
  suplemento_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT suplemento_atual_lote_pk PRIMARY KEY (id),
  CONSTRAINT suplemento_atual_lote_lote_origem_id_uq UNIQUE (lote_origem_id),
  CONSTRAINT suplemento_atual_lote_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT suplemento_atual_lote_lote_id_fk FOREIGN KEY (lote_id, fazenda_id) REFERENCES central.lote (id, fazenda_id),
  CONSTRAINT suplemento_atual_lote_suplemento_id_fk FOREIGN KEY (suplemento_id, fazenda_id)
    REFERENCES central.suplemento (id, fazenda_id),
  CONSTRAINT suplemento_atual_lote_categoria_codigo_ck CHECK (
    categoria_codigo ~ '^[a-z][a-z0-9_]*$' AND categoria_codigo <> 'a_revisar'
  )
);

CREATE INDEX suplemento_atual_lote_fazenda_id_ix ON migracao.suplemento_atual_lote (fazenda_id);
CREATE INDEX suplemento_atual_lote_lote_id_ix ON migracao.suplemento_atual_lote (lote_id, fazenda_id) WHERE lote_id IS NOT NULL;
CREATE INDEX suplemento_atual_lote_suplemento_id_ix ON migracao.suplemento_atual_lote (suplemento_id, fazenda_id);

CREATE TRIGGER suplemento_atual_lote_recusa_delete BEFORE DELETE ON migracao.suplemento_atual_lote
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE migracao.suplemento_atual_lote ENABLE ROW LEVEL SECURITY;

CREATE POLICY suplemento_atual_lote_le_equipe_maxima_da_carteira ON migracao.suplemento_atual_lote
  FOR SELECT TO authenticated
  USING (migracao.e_equipe_maxima_da_fazenda(fazenda_id));

REVOKE ALL ON migracao.suplemento_atual_lote FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON migracao.suplemento_atual_lote TO authenticated;
GRANT SELECT, INSERT ON migracao.suplemento_atual_lote TO service_role;
