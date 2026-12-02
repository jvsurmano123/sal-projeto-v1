CREATE TABLE central.auditoria (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tabela text NOT NULL,
  registro_id uuid NOT NULL,
  operacao text NOT NULL,
  antes jsonb,
  depois jsonb,
  autor_id uuid,
  via text NOT NULL,
  em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT auditoria_pk PRIMARY KEY (id),
  CONSTRAINT auditoria_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT auditoria_tabela_ck CHECK (tabela ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT auditoria_operacao_ck CHECK (operacao IN ('insert', 'update', 'delete')),
  CONSTRAINT auditoria_via_ck CHECK (via IN ('app', 'api', 'agente', 'ia', 'sistema')),
  CONSTRAINT auditoria_antes_depois_ck CHECK (
    CASE operacao
      WHEN 'insert' THEN antes IS NULL AND depois IS NOT NULL
      WHEN 'update' THEN antes IS NOT NULL AND depois IS NOT NULL
      ELSE antes IS NOT NULL AND depois IS NULL
    END
  ),
  CONSTRAINT auditoria_autor_da_via_ck CHECK (via = 'sistema' OR autor_id IS NOT NULL)
);

CREATE INDEX auditoria_tabela_registro_id_ix ON central.auditoria (tabela, registro_id, em);
CREATE INDEX auditoria_autor_id_ix ON central.auditoria (autor_id) WHERE autor_id IS NOT NULL;

CREATE FUNCTION central.auditoria_recusar_mudanca() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'central.auditoria: a auditoria é imutável; % não é permitido (D-216)', TG_OP
    USING ERRCODE = 'restrict_violation';
END
$$;

REVOKE ALL ON FUNCTION central.auditoria_recusar_mudanca() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER auditoria_recusa_update_e_delete BEFORE UPDATE OR DELETE ON central.auditoria
  FOR EACH ROW EXECUTE FUNCTION central.auditoria_recusar_mudanca();
CREATE TRIGGER auditoria_recusa_truncate BEFORE TRUNCATE ON central.auditoria
  FOR EACH STATEMENT EXECUTE FUNCTION central.auditoria_recusar_mudanca();

ALTER TABLE central.auditoria ENABLE ROW LEVEL SECURITY;

CREATE POLICY auditoria_le_pela_equipe_maxima ON central.auditoria
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = (SELECT auth.uid()) AND u.tipo = 'maxima' AND u.ativo));

REVOKE ALL ON central.auditoria FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.auditoria TO authenticated;
GRANT SELECT, INSERT ON central.auditoria TO service_role;
