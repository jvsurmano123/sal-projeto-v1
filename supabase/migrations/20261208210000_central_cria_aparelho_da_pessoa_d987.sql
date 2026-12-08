CREATE TABLE central.aparelho_da_pessoa (
  aparelho_id text NOT NULL,
  usuario_id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  registrado_em timestamptz NOT NULL DEFAULT now(),
  segredo_hash text NOT NULL,
  CONSTRAINT aparelho_da_pessoa_pk PRIMARY KEY (aparelho_id, usuario_id, fazenda_id),
  CONSTRAINT aparelho_da_pessoa_aparelho_id_ck CHECK (btrim(aparelho_id) <> ''),
  CONSTRAINT aparelho_da_pessoa_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT aparelho_da_pessoa_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id)
);
CREATE INDEX aparelho_da_pessoa_usuario_id_ix ON central.aparelho_da_pessoa (usuario_id);
CREATE INDEX aparelho_da_pessoa_fazenda_id_ix ON central.aparelho_da_pessoa (fazenda_id);

ALTER TABLE central.aparelho_da_pessoa ENABLE ROW LEVEL SECURITY;
CREATE POLICY aparelho_da_pessoa_le_por_vinculo ON central.aparelho_da_pessoa
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.aparelho_da_pessoa AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER aparelho_da_pessoa_recusa_delete BEFORE DELETE ON central.aparelho_da_pessoa
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.aparelho_da_pessoa FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON central.aparelho_da_pessoa TO service_role;

CREATE FUNCTION central.registrar_aparelho_da_pessoa(p_aparelho_id text, p_usuario_id uuid, p_segredo_hash text)
RETURNS integer
LANGUAGE sql
SET search_path = ''
AS $$
  WITH inseridos AS (
    INSERT INTO central.aparelho_da_pessoa (aparelho_id, usuario_id, fazenda_id, segredo_hash)
    SELECT p_aparelho_id, p_usuario_id, vf.fazenda_id, coalesce(p_segredo_hash, '')
    FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = p_usuario_id AND u.ativo
    WHERE vf.usuario_id = p_usuario_id
    ON CONFLICT (aparelho_id, usuario_id, fazenda_id) DO NOTHING
    RETURNING 1
  )
  SELECT count(*)::integer FROM inseridos
$$;

REVOKE ALL ON FUNCTION central.registrar_aparelho_da_pessoa(text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_aparelho_da_pessoa(text, uuid, text) TO service_role;
