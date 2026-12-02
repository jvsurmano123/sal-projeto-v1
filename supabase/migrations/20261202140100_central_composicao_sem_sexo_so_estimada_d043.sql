ALTER TABLE central.lote_composicao
  ALTER COLUMN sexo DROP NOT NULL,
  ADD CONSTRAINT lote_composicao_sexo_informado_ck CHECK (sexo IS NOT NULL OR era_estimada);
