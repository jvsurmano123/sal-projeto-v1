CREATE TABLE central.padrao_rascunho (
  id uuid NOT NULL,
  tipo text NOT NULL,
  conteudo jsonb,
  baseado_na integer,
  editado_por uuid NOT NULL,
  editado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT padrao_rascunho_pk PRIMARY KEY (id),
  CONSTRAINT padrao_rascunho_tipo_uq UNIQUE (tipo),
  CONSTRAINT padrao_rascunho_editado_por_fk FOREIGN KEY (editado_por) REFERENCES central.usuario (id),
  CONSTRAINT padrao_rascunho_tipo_ck CHECK (tipo IN ('categorias', 'forrageiras', 'parametros_manejo')),
  CONSTRAINT padrao_rascunho_conteudo_ck CHECK (conteudo IS NULL OR jsonb_typeof(conteudo) = 'object'),
  CONSTRAINT padrao_rascunho_baseado_na_ck CHECK (baseado_na >= 1)
);

CREATE INDEX padrao_rascunho_editado_por_ix ON central.padrao_rascunho (editado_por);

CREATE TRIGGER padrao_rascunho_recusa_delete BEFORE DELETE ON central.padrao_rascunho
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE central.padrao_rascunho ENABLE ROW LEVEL SECURITY;

CREATE POLICY padrao_rascunho_le_pela_equipe_maxima ON central.padrao_rascunho
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = (SELECT auth.uid()) AND u.tipo = 'maxima' AND u.ativo));

REVOKE ALL ON central.padrao_rascunho FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.padrao_rascunho TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.padrao_rascunho TO service_role;
