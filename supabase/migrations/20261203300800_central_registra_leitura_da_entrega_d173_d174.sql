CREATE TABLE central.entrega_leitura (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  entrega_id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  lida_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entrega_leitura_pk PRIMARY KEY (id),
  CONSTRAINT entrega_leitura_entrega_id_usuario_id_uq UNIQUE (entrega_id, usuario_id),
  CONSTRAINT entrega_leitura_entrega_id_fk FOREIGN KEY (entrega_id, fazenda_id) REFERENCES central.entrega (id, fazenda_id),
  CONSTRAINT entrega_leitura_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id)
);
CREATE INDEX entrega_leitura_fazenda_id_ix ON central.entrega_leitura (fazenda_id);
CREATE INDEX entrega_leitura_entrega_id_fazenda_id_ix ON central.entrega_leitura (entrega_id, fazenda_id);
CREATE INDEX entrega_leitura_usuario_id_ix ON central.entrega_leitura (usuario_id);

ALTER TABLE central.entrega_leitura ENABLE ROW LEVEL SECURITY;
CREATE POLICY entrega_leitura_le_por_vinculo ON central.entrega_leitura
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.entrega_leitura AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER entrega_leitura_recusa_delete BEFORE DELETE ON central.entrega_leitura
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER entrega_leitura_audita AFTER INSERT ON central.entrega_leitura
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.entrega_leitura FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.entrega_leitura TO authenticated;
GRANT SELECT, INSERT ON central.entrega_leitura TO service_role;

CREATE FUNCTION central.marcar_entrega_lida(p_entrega_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
  v_fazenda uuid;
  v_lida timestamptz;
BEGIN
  IF v_eu IS NULL OR NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.entrega_leitura: sessão sem permissão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT e.fazenda_id INTO v_fazenda FROM central.entrega e WHERE e.id = p_entrega_id;
  IF v_fazenda IS NULL OR NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf WHERE vf.fazenda_id = v_fazenda AND vf.usuario_id = v_eu
  ) THEN
    RAISE EXCEPTION 'central.entrega_leitura: entrega fora das suas fazendas' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = v_fazenda AND vf.usuario_id = v_eu AND vf.papel_vinculo IN ('usuario_fazenda', 'dono_cliente')
  ) THEN
    RETURN NULL;
  END IF;
  PERFORM set_config('central.autor_id', v_eu::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.entrega_leitura (entrega_id, fazenda_id, usuario_id)
  VALUES (p_entrega_id, v_fazenda, v_eu)
  ON CONFLICT (entrega_id, usuario_id) DO NOTHING;
  SELECT l.lida_em INTO v_lida FROM central.entrega_leitura l WHERE l.entrega_id = p_entrega_id AND l.usuario_id = v_eu;
  RETURN v_lida;
END
$$;

REVOKE ALL ON FUNCTION central.marcar_entrega_lida(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.marcar_entrega_lida(uuid) TO authenticated;
