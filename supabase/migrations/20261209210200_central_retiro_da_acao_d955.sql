ALTER TABLE central.acao_do_plano ADD COLUMN retiro_id uuid;

ALTER TABLE central.acao_do_plano
  ADD CONSTRAINT acao_do_plano_retiro_id_fk FOREIGN KEY (retiro_id, fazenda_id)
  REFERENCES central.retiro (id, fazenda_id);

CREATE INDEX acao_do_plano_retiro_id_ix ON central.acao_do_plano (retiro_id, fazenda_id);
