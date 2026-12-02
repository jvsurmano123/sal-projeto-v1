ALTER TABLE central.cliente
  ADD COLUMN provisorio boolean NOT NULL DEFAULT false,
  ALTER COLUMN cpf_cnpj DROP NOT NULL,
  ALTER COLUMN tipo_pessoa DROP NOT NULL,
  ADD CONSTRAINT cliente_documento_ck CHECK (provisorio OR (cpf_cnpj IS NOT NULL AND tipo_pessoa IS NOT NULL));
