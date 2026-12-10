ALTER TABLE central.pasto ADD COLUMN area_calculada_ha numeric(12, 4);
ALTER TABLE central.pasto ADD CONSTRAINT pasto_area_calculada_ha_ck CHECK (
  area_calculada_ha IS NULL OR area_calculada_ha > 0
);
ALTER TABLE central.pasto ADD COLUMN area_que_vale text;
ALTER TABLE central.pasto ADD CONSTRAINT pasto_area_que_vale_ck CHECK (
  area_que_vale IS NULL OR area_que_vale IN ('oficial', 'calculada')
);

CREATE TABLE central.vedacao_planejada (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  pasto_id uuid NOT NULL,
  inicio date NOT NULL,
  fim date NOT NULL,
  motivo text NOT NULL DEFAULT 'vedacao',
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vedacao_planejada_pk PRIMARY KEY (id),
  CONSTRAINT vedacao_planejada_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT vedacao_planejada_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  CONSTRAINT vedacao_planejada_motivo_ck CHECK (motivo IN ('vedacao', 'reforma')),
  CONSTRAINT vedacao_planejada_fim_ck CHECK (fim >= inicio)
);

CREATE INDEX vedacao_planejada_fazenda_id_ix ON central.vedacao_planejada (fazenda_id);
CREATE INDEX vedacao_planejada_pasto_id_ix ON central.vedacao_planejada (pasto_id, fazenda_id, inicio);

CREATE TRIGGER vedacao_planejada_recusa_delete BEFORE DELETE ON central.vedacao_planejada
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER vedacao_planejada_audita AFTER INSERT OR UPDATE ON central.vedacao_planejada
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

ALTER TABLE central.vedacao_planejada ENABLE ROW LEVEL SECURITY;

CREATE POLICY vedacao_planejada_le_por_vinculo ON central.vedacao_planejada
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.vedacao_planejada AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

REVOKE ALL ON central.vedacao_planejada FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.vedacao_planejada TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.vedacao_planejada TO service_role;

CREATE FUNCTION central.gravar_area_calculada_do_pasto(
  p_fazenda_id uuid,
  p_pasto_id uuid,
  p_area_calculada_ha numeric,
  p_autor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  ) THEN
    RAISE EXCEPTION 'central.pasto: sem permissão para gravar a área calculada' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_area_calculada_ha IS NULL OR p_area_calculada_ha <= 0 THEN
    RAISE EXCEPTION 'central.pasto: a área calculada precisa ser positiva' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.pasto
  SET area_calculada_ha = p_area_calculada_ha,
      area_que_vale = CASE WHEN area_oficial_ha IS NULL THEN 'calculada' ELSE 'oficial' END
  WHERE id = p_pasto_id AND fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.pasto: pasto não encontrado' USING ERRCODE = 'no_data_found';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.gravar_area_calculada_do_pasto(uuid, uuid, numeric, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_area_calculada_do_pasto(uuid, uuid, numeric, uuid) TO service_role;

CREATE FUNCTION central.guardar_area_integrada(
  p_chave uuid,
  p_fazenda_id uuid,
  p_nome text,
  p_origem text,
  p_tipo text,
  p_area_ha numeric,
  p_kg_ms_por_ha numeric,
  p_meses jsonb,
  p_autor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.area_integrada;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  ) THEN
    RAISE EXCEPTION 'central.area_integrada: sem permissão para gravar área integrada' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_nome IS NULL OR btrim(p_nome) = '' OR p_origem IS NULL OR btrim(p_origem) = ''
    OR p_tipo IS NULL OR btrim(p_tipo) = '' THEN
    RAISE EXCEPTION 'central.area_integrada: nome, origem e tipo são obrigatórios' USING ERRCODE = 'check_violation';
  END IF;
  IF p_area_ha IS NULL OR p_area_ha <= 0 THEN
    RAISE EXCEPTION 'central.area_integrada: a área precisa ser positiva' USING ERRCODE = 'check_violation';
  END IF;
  IF p_kg_ms_por_ha IS NULL OR p_kg_ms_por_ha < 0 THEN
    RAISE EXCEPTION 'central.area_integrada: a produção não pode ser negativa' USING ERRCODE = 'check_violation';
  END IF;
  IF p_meses IS NULL OR jsonb_typeof(p_meses) <> 'array' OR jsonb_array_length(p_meses) <> 12
    OR EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(p_meses) AS mes
      WHERE mes.value NOT IN ('pastejo', 'lavoura', 'livre')
    ) THEN
    RAISE EXCEPTION 'central.area_integrada: meses precisa ser um vetor de 12 posições entre pastejo, lavoura e livre'
      USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('central.area_integrada:' || p_chave::text, 0));
  SELECT * INTO v_existente FROM central.area_integrada WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.nome <> p_nome OR v_existente.origem <> p_origem
      OR v_existente.tipo <> p_tipo OR v_existente.area_ha <> p_area_ha
      OR v_existente.kg_ms_por_ha <> p_kg_ms_por_ha OR v_existente.meses <> p_meses THEN
      RAISE EXCEPTION 'central.area_integrada: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN;
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.area_integrada (id, fazenda_id, nome, origem, tipo, area_ha, kg_ms_por_ha, meses)
  VALUES (p_chave, p_fazenda_id, p_nome, p_origem, p_tipo, p_area_ha, p_kg_ms_por_ha, p_meses);
END
$$;
REVOKE ALL ON FUNCTION central.guardar_area_integrada(uuid, uuid, text, text, text, numeric, numeric, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_area_integrada(uuid, uuid, text, text, text, numeric, numeric, jsonb, uuid) TO service_role;

CREATE FUNCTION central.registrar_chuva(
  p_chave uuid,
  p_fazenda_id uuid,
  p_dia date,
  p_leituras jsonb,
  p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.evento;
  v_registrado_em timestamptz := now();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  ) THEN
    RAISE EXCEPTION 'central.evento: sem permissão para registrar chuva' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_leituras IS NULL OR jsonb_typeof(p_leituras) <> 'array' OR jsonb_array_length(p_leituras) = 0 THEN
    RAISE EXCEPTION 'central.evento: a chuva precisa de pelo menos uma leitura' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_leituras) AS leitura
    WHERE jsonb_typeof(leitura) <> 'object'
      OR NOT (leitura ? 'pluviometroId') OR NOT (leitura ? 'milimetros')
      OR jsonb_typeof(leitura -> 'milimetros') <> 'number'
      OR (leitura ->> 'milimetros')::numeric < 0
      OR NOT EXISTS (
        SELECT 1 FROM central.pluviometro pl
        WHERE pl.id = (leitura ->> 'pluviometroId')::uuid AND pl.fazenda_id = p_fazenda_id AND pl.ativo
      )
  ) THEN
    RAISE EXCEPTION 'central.evento: leitura de chuva inválida para a fazenda' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('central.evento:' || p_chave::text, 0));
  SELECT * INTO v_existente FROM central.evento WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.tipo <> 'chuva' OR v_existente.fazenda_id <> p_fazenda_id
      OR v_existente.dia_fato <> p_dia OR v_existente.payload -> 'leituras' <> p_leituras THEN
      RAISE EXCEPTION 'central.evento: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.registrado_em;
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
    situacao, regra_versao)
  VALUES (p_chave, p_fazenda_id, 'chuva', p_dia, v_registrado_em, p_autor_id, 'central',
    jsonb_build_object('leituras', p_leituras), 1, 'aceito', '1.0.0');
  RETURN v_registrado_em;
END
$$;
REVOKE ALL ON FUNCTION central.registrar_chuva(uuid, uuid, date, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_chuva(uuid, uuid, date, jsonb, uuid) TO service_role;

CREATE FUNCTION central.guardar_vedacao_planejada(
  p_chave uuid,
  p_fazenda_id uuid,
  p_pasto_id uuid,
  p_inicio date,
  p_fim date,
  p_motivo text,
  p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.vedacao_planejada;
  v_criado_em timestamptz := now();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  ) THEN
    RAISE EXCEPTION 'central.vedacao_planejada: sem permissão para planejar a vedação' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_inicio IS NULL OR p_fim IS NULL OR p_fim < p_inicio THEN
    RAISE EXCEPTION 'central.vedacao_planejada: o fim precisa ser igual ou depois do início' USING ERRCODE = 'check_violation';
  END IF;
  IF p_motivo IS NULL OR p_motivo NOT IN ('vedacao', 'reforma') THEN
    RAISE EXCEPTION 'central.vedacao_planejada: motivo desconhecido' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.pasto p WHERE p.id = p_pasto_id AND p.fazenda_id = p_fazenda_id AND p.ativo
  ) THEN
    RAISE EXCEPTION 'central.vedacao_planejada: pasto não encontrado' USING ERRCODE = 'no_data_found';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('central.vedacao_planejada:' || p_chave::text, 0));
  SELECT * INTO v_existente FROM central.vedacao_planejada WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.pasto_id <> p_pasto_id
      OR v_existente.inicio <> p_inicio OR v_existente.fim <> p_fim OR v_existente.motivo <> p_motivo THEN
      RAISE EXCEPTION 'central.vedacao_planejada: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.vedacao_planejada (id, fazenda_id, pasto_id, inicio, fim, motivo, criado_em)
  VALUES (p_chave, p_fazenda_id, p_pasto_id, p_inicio, p_fim, p_motivo, v_criado_em);
  RETURN v_criado_em;
END
$$;
REVOKE ALL ON FUNCTION central.guardar_vedacao_planejada(uuid, uuid, uuid, date, date, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_vedacao_planejada(uuid, uuid, uuid, date, date, text, uuid) TO service_role;
