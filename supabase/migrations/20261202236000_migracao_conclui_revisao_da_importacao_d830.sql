CREATE TABLE migracao.revisao_concluida (
  fazenda_id uuid NOT NULL,
  revisor_id uuid NOT NULL,
  concluida_em timestamptz NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT revisao_concluida_pk PRIMARY KEY (fazenda_id),
  CONSTRAINT revisao_concluida_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT revisao_concluida_revisor_id_fk FOREIGN KEY (revisor_id) REFERENCES central.usuario (id)
);

CREATE INDEX revisao_concluida_revisor_id_ix ON migracao.revisao_concluida (revisor_id);

CREATE TRIGGER revisao_concluida_recusa_delete BEFORE DELETE ON migracao.revisao_concluida
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE migracao.revisao_concluida ENABLE ROW LEVEL SECURITY;

CREATE POLICY revisao_concluida_le_equipe_maxima_da_carteira ON migracao.revisao_concluida
  FOR SELECT TO authenticated
  USING (migracao.e_equipe_maxima_da_fazenda(fazenda_id));

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON migracao.revisao_concluida AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

REVOKE ALL ON migracao.revisao_concluida FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON migracao.revisao_concluida TO authenticated;
GRANT SELECT, INSERT ON migracao.revisao_concluida TO service_role;

CREATE FUNCTION central.concluir_revisao_da_importacao(
  p_fazenda_id uuid, p_revisor_id uuid, p_concluida_em timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_concluida migracao.revisao_concluida;
  v_faltam integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('migracao.revisao_concluida:' || p_fazenda_id::text));
  SELECT * INTO v_concluida FROM migracao.revisao_concluida WHERE fazenda_id = p_fazenda_id;
  IF FOUND THEN
    RETURN jsonb_build_object('situacao', 'concluida', 'revisor_id', v_concluida.revisor_id,
      'concluida_em', v_concluida.concluida_em);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM migracao.de_para d WHERE d.tabela_destino = 'fazenda' AND d.id_destino = p_fazenda_id
  ) THEN
    RETURN jsonb_build_object('situacao', 'sem_importacao');
  END IF;
  SELECT
    (SELECT count(DISTINCT l.lote_origem_id) FROM migracao.revisao_categoria_lote l
     WHERE l.fazenda_id = p_fazenda_id AND l.motivo = 'categoria' AND l.revisor_id IS NULL)
    + (SELECT count(*) FROM migracao.revisao_forrageira_pasto p
       WHERE p.fazenda_id = p_fazenda_id AND p.revisor_id IS NULL)
  INTO v_faltam;
  IF v_faltam > 0 THEN
    RETURN jsonb_build_object('situacao', 'com_pendencias', 'faltam', v_faltam);
  END IF;
  INSERT INTO migracao.revisao_concluida (fazenda_id, revisor_id, concluida_em)
  VALUES (p_fazenda_id, p_revisor_id, p_concluida_em)
  RETURNING * INTO v_concluida;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('revisao_concluida', p_fazenda_id, 'insert', NULL, to_jsonb(v_concluida), p_revisor_id, 'api');
  RETURN jsonb_build_object('situacao', 'concluida', 'revisor_id', v_concluida.revisor_id,
    'concluida_em', v_concluida.concluida_em);
END
$$;

REVOKE ALL ON FUNCTION central.concluir_revisao_da_importacao(uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.concluir_revisao_da_importacao(uuid, uuid, timestamptz) TO service_role;
