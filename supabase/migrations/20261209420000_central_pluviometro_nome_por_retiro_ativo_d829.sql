ALTER TABLE central.pluviometro
  DROP CONSTRAINT pluviometro_fazenda_id_nome_uq,
  DROP CONSTRAINT pluviometro_retiro_id_nome_uq;

CREATE INDEX pluviometro_fazenda_id_ix ON central.pluviometro (fazenda_id);

CREATE UNIQUE INDEX pluviometro_retiro_id_nome_ativo_uq
  ON central.pluviometro (retiro_id, lower(btrim(nome)))
  WHERE ativo;
