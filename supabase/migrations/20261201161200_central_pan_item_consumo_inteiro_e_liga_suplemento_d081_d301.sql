ALTER TABLE central.pan_item DROP CONSTRAINT pan_item_g_cab_dia_ck;

ALTER TABLE central.pan_item ALTER COLUMN g_cab_dia TYPE integer USING round(g_cab_dia)::integer;

ALTER TABLE central.pan_item
  ADD CONSTRAINT pan_item_g_cab_dia_ck CHECK (g_cab_dia BETWEEN 1 AND 5000);

ALTER TABLE central.pan_item
  ADD CONSTRAINT pan_item_suplemento_id_fk FOREIGN KEY (suplemento_id, fazenda_id) REFERENCES central.suplemento (id, fazenda_id);

CREATE INDEX pan_item_suplemento_id_fazenda_id_ix ON central.pan_item (suplemento_id, fazenda_id) WHERE suplemento_id IS NOT NULL;
