CREATE TABLE central.progresso_da_trilha (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  artigo_id text NOT NULL,
  concluido_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progresso_da_trilha_pk PRIMARY KEY (id),
  CONSTRAINT progresso_da_trilha_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT progresso_da_trilha_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id) REFERENCES central.padrao_versao (id),
  CONSTRAINT progresso_da_trilha_usuario_id_padrao_versao_id_artigo_id_uq UNIQUE (usuario_id, padrao_versao_id, artigo_id),
  CONSTRAINT progresso_da_trilha_artigo_id_ck CHECK (btrim(artigo_id) <> '')
);
CREATE INDEX progresso_da_trilha_padrao_versao_id_ix ON central.progresso_da_trilha (padrao_versao_id);

ALTER TABLE central.progresso_da_trilha ENABLE ROW LEVEL SECURITY;
CREATE POLICY progresso_da_trilha_le_o_proprio ON central.progresso_da_trilha
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));
CREATE POLICY progresso_da_trilha_le_o_da_equipe ON central.progresso_da_trilha
  FOR SELECT TO authenticated
  USING (usuario_id IN (SELECT central.pessoas_da_equipe_que_vejo()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.progresso_da_trilha AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER progresso_da_trilha_recusa_delete BEFORE DELETE ON central.progresso_da_trilha
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER progresso_da_trilha_audita AFTER INSERT OR UPDATE ON central.progresso_da_trilha
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.progresso_da_trilha FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.progresso_da_trilha TO authenticated;
GRANT SELECT, INSERT ON central.progresso_da_trilha TO service_role;

CREATE FUNCTION central.concluir_artigo_da_trilha(p_versao_id uuid, p_artigo_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
  v_vigente uuid;
BEGIN
  IF v_eu IS NULL OR NOT (SELECT central.sessao_cumpre_o_segundo_fator()) THEN
    RAISE EXCEPTION 'central.progresso_da_trilha: sessão sem permissão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM central.equipe_maxima em WHERE em.usuario_id = v_eu AND em.ativo) THEN
    RAISE EXCEPTION 'central.progresso_da_trilha: só a equipe Máxima segue a trilha' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT pv.id INTO v_vigente
  FROM central.padrao_versao pv
  WHERE pv.tipo = 'trilha' AND pv.estado = 'publicada'
    AND pv.vigente_desde <= (now() AT TIME ZONE 'America/Cuiaba')::date
  ORDER BY pv.numero DESC
  LIMIT 1;
  IF v_vigente IS DISTINCT FROM p_versao_id THEN
    RAISE EXCEPTION 'central.progresso_da_trilha: a versão % não é a trilha vigente', p_versao_id
      USING ERRCODE = 'serialization_failure';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM central.padrao_documento pd, jsonb_array_elements(pd.conteudo -> 'artigos') artigo
    WHERE pd.padrao_versao_id = p_versao_id AND artigo ->> 'id' = p_artigo_id
  ) THEN
    RAISE EXCEPTION 'central.progresso_da_trilha: o artigo % não está na trilha', p_artigo_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  PERFORM set_config('central.autor_id', v_eu::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.progresso_da_trilha (usuario_id, padrao_versao_id, artigo_id)
  VALUES (v_eu, p_versao_id, p_artigo_id)
  ON CONFLICT (usuario_id, padrao_versao_id, artigo_id) DO NOTHING;
  RETURN FOUND;
END
$$;

REVOKE ALL ON FUNCTION central.concluir_artigo_da_trilha(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.concluir_artigo_da_trilha(uuid, text) TO authenticated;
