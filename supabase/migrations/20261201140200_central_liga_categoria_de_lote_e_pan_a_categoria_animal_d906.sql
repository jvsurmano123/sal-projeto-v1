ALTER TABLE central.lote_composicao
  ADD CONSTRAINT lote_composicao_categoria_id_fk FOREIGN KEY (categoria_id) REFERENCES central.categoria_animal (id);

CREATE INDEX lote_composicao_categoria_id_ix ON central.lote_composicao (categoria_id);

ALTER TABLE central.pan_item
  ADD CONSTRAINT pan_item_categoria_id_fk FOREIGN KEY (categoria_id) REFERENCES central.categoria_animal (id);

CREATE INDEX pan_item_categoria_id_ix ON central.pan_item (categoria_id);
