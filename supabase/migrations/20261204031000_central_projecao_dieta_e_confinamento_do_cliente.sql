CREATE TABLE central.dieta_planejada (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  conteudo jsonb NOT NULL,
  versao integer NOT NULL DEFAULT 1,
  atualizado_por uuid NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dieta_planejada_pk PRIMARY KEY (id),
  CONSTRAINT dieta_planejada_fazenda_id_uq UNIQUE (fazenda_id),
  CONSTRAINT dieta_planejada_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT dieta_planejada_atualizado_por_fk FOREIGN KEY (atualizado_por) REFERENCES central.usuario (id),
  CONSTRAINT dieta_planejada_conteudo_ck CHECK (jsonb_typeof(conteudo) = 'object'),
  CONSTRAINT dieta_planejada_versao_ck CHECK (versao >= 1)
);

CREATE TABLE central.confinamento_giro (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  lote_id uuid,
  retiro_id uuid,
  currais text NOT NULL DEFAULT '',
  entrada date NOT NULL,
  saida date,
  cabecas integer NOT NULL,
  peso_entrada_kg numeric(12, 3) NOT NULL,
  peso_saida_kg numeric(12, 3),
  nutricao_cab_dia numeric(12, 3) NOT NULL DEFAULT 0,
  operacional_cab_dia numeric(12, 3) NOT NULL DEFAULT 0,
  preco_arroba_venda numeric(12, 2),
  situacao text NOT NULL DEFAULT 'em-andamento',
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT confinamento_giro_pk PRIMARY KEY (id),
  CONSTRAINT confinamento_giro_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT confinamento_giro_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT confinamento_giro_lote_id_fk FOREIGN KEY (lote_id, fazenda_id) REFERENCES central.lote (id, fazenda_id),
  CONSTRAINT confinamento_giro_retiro_id_fk FOREIGN KEY (retiro_id, fazenda_id) REFERENCES central.retiro (id, fazenda_id),
  CONSTRAINT confinamento_giro_entrada_saida_ck CHECK (saida IS NULL OR saida >= entrada),
  CONSTRAINT confinamento_giro_cabecas_ck CHECK (cabecas > 0),
  CONSTRAINT confinamento_giro_peso_entrada_ck CHECK (peso_entrada_kg > 0),
  CONSTRAINT confinamento_giro_peso_saida_ck CHECK (peso_saida_kg IS NULL OR peso_saida_kg > 0),
  CONSTRAINT confinamento_giro_nutricao_ck CHECK (nutricao_cab_dia >= 0),
  CONSTRAINT confinamento_giro_operacional_ck CHECK (operacional_cab_dia >= 0),
  CONSTRAINT confinamento_giro_preco_ck CHECK (preco_arroba_venda IS NULL OR preco_arroba_venda >= 0),
  CONSTRAINT confinamento_giro_situacao_ck CHECK (situacao IN ('em-andamento', 'finalizado'))
);

CREATE INDEX confinamento_giro_fazenda_id_ix ON central.confinamento_giro (fazenda_id);
CREATE INDEX confinamento_giro_lote_id_ix ON central.confinamento_giro (lote_id, fazenda_id);
CREATE INDEX confinamento_giro_retiro_id_ix ON central.confinamento_giro (retiro_id, fazenda_id);

ALTER TABLE central.dieta_planejada ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.confinamento_giro ENABLE ROW LEVEL SECURITY;

CREATE POLICY dieta_planejada_le_por_vinculo ON central.dieta_planejada
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.dieta_planejada AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

CREATE POLICY confinamento_giro_le_por_vinculo ON central.confinamento_giro
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.confinamento_giro AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

CREATE TRIGGER dieta_planejada_recusa_delete BEFORE DELETE ON central.dieta_planejada
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER confinamento_giro_recusa_delete BEFORE DELETE ON central.confinamento_giro
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER dieta_planejada_audita AFTER INSERT OR UPDATE ON central.dieta_planejada
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER confinamento_giro_audita AFTER INSERT OR UPDATE ON central.confinamento_giro
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

REVOKE ALL ON central.dieta_planejada, central.confinamento_giro FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.dieta_planejada, central.confinamento_giro TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.dieta_planejada, central.confinamento_giro TO service_role;

CREATE FUNCTION central.salvar_rascunho_do_cliente(
  p_fazenda_id uuid, p_tipo text, p_entrada jsonb, p_autor_id uuid, p_ano integer DEFAULT NULL,
  p_revisao_esperada integer DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_documento uuid;
  v_rascunho central.documento_versao;
  v_numero integer;
  v_revisao integer;
BEGIN
  IF p_tipo NOT IN ('projecao_rebanho') THEN
    RAISE EXCEPTION 'central.documento: tipo % sem rascunho do cliente (D-724)', p_tipo USING ERRCODE = 'check_violation';
  END IF;
  IF jsonb_typeof(p_entrada) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'central.documento: rascunho sem entrada (D-724)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM central.marcar_autor_da_api(p_autor_id);
  PERFORM pg_advisory_xact_lock(hashtextextended('central.documento:' || p_fazenda_id::text || ':' || p_tipo, 0));

  v_documento := central.documento_do_nucleo(p_fazenda_id, p_tipo, p_ano);
  IF v_documento IS NULL THEN
    v_documento := gen_random_uuid();
    INSERT INTO central.documento (id, fazenda_id, tipo, ano)
    VALUES (v_documento, p_fazenda_id, p_tipo, p_ano);
  END IF;

  SELECT * INTO v_rascunho FROM central.documento_versao v
  WHERE v.documento_id = v_documento AND v.estado <> 'publicada';
  IF FOUND THEN
    IF v_rascunho.entrada IS NOT DISTINCT FROM p_entrada THEN
      SELECT d.revisao INTO v_revisao FROM central.documento d WHERE d.id = v_documento;
      RETURN v_revisao;
    END IF;
    PERFORM central.conferir_revisao_do_documento(v_documento, p_revisao_esperada);
    UPDATE central.documento_versao SET entrada = p_entrada WHERE id = v_rascunho.id;
  ELSE
    PERFORM central.conferir_revisao_do_documento(v_documento, p_revisao_esperada);
    SELECT coalesce(max(v.numero), 0) + 1 INTO v_numero FROM central.documento_versao v
    WHERE v.documento_id = v_documento;
    INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, entrada)
    VALUES (gen_random_uuid(), p_fazenda_id, v_documento, v_numero, p_entrada);
  END IF;
  UPDATE central.documento SET revisao = revisao + 1 WHERE id = v_documento RETURNING revisao INTO v_revisao;
  RETURN v_revisao;
END
$$;

CREATE FUNCTION central.guardar_dieta_planejada(p_fazenda_id uuid, p_conteudo jsonb, p_autor_id uuid)
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_versao integer;
BEGIN
  IF jsonb_typeof(p_conteudo) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'central.dieta_planejada: conteúdo fora do formato (D-122)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM central.marcar_autor_da_api(p_autor_id);
  INSERT INTO central.dieta_planejada (id, fazenda_id, conteudo, versao, atualizado_por)
  VALUES (gen_random_uuid(), p_fazenda_id, p_conteudo, 1, p_autor_id)
  ON CONFLICT ON CONSTRAINT dieta_planejada_fazenda_id_uq DO UPDATE
    SET conteudo = EXCLUDED.conteudo, versao = central.dieta_planejada.versao + 1,
        atualizado_por = EXCLUDED.atualizado_por, atualizado_em = now()
  RETURNING versao INTO v_versao;
  RETURN v_versao;
END
$$;

CREATE FUNCTION central.guardar_giro_de_confinamento(p_fazenda_id uuid, p_giro jsonb, p_autor_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF jsonb_typeof(p_giro) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'central.confinamento_giro: giro fora do formato (D-123)' USING ERRCODE = 'check_violation';
  END IF;
  v_id := coalesce((p_giro ->> 'id')::uuid, gen_random_uuid());
  PERFORM central.marcar_autor_da_api(p_autor_id);
  INSERT INTO central.confinamento_giro (
    id, fazenda_id, lote_id, retiro_id, currais, entrada, saida, cabecas, peso_entrada_kg, peso_saida_kg,
    nutricao_cab_dia, operacional_cab_dia, preco_arroba_venda, situacao
  )
  VALUES (
    v_id, p_fazenda_id, nullif(p_giro ->> 'loteId', '')::uuid, nullif(p_giro ->> 'retiroId', '')::uuid,
    coalesce(p_giro ->> 'currais', ''), (p_giro ->> 'entrada')::date, nullif(p_giro ->> 'saida', '')::date,
    (p_giro ->> 'cabecas')::integer, (p_giro ->> 'pesoEntradaKg')::numeric,
    nullif(p_giro ->> 'pesoSaidaKg', '')::numeric, coalesce((p_giro ->> 'nutricaoCabDia')::numeric, 0),
    coalesce((p_giro ->> 'operacionalCabDia')::numeric, 0), nullif(p_giro ->> 'precoArrobaVenda', '')::numeric,
    coalesce(p_giro ->> 'situacao', 'em-andamento')
  )
  ON CONFLICT ON CONSTRAINT confinamento_giro_pk DO UPDATE
    SET lote_id = EXCLUDED.lote_id, retiro_id = EXCLUDED.retiro_id, currais = EXCLUDED.currais,
        entrada = EXCLUDED.entrada, saida = EXCLUDED.saida, cabecas = EXCLUDED.cabecas,
        peso_entrada_kg = EXCLUDED.peso_entrada_kg, peso_saida_kg = EXCLUDED.peso_saida_kg,
        nutricao_cab_dia = EXCLUDED.nutricao_cab_dia, operacional_cab_dia = EXCLUDED.operacional_cab_dia,
        preco_arroba_venda = EXCLUDED.preco_arroba_venda, situacao = EXCLUDED.situacao, atualizado_em = now()
    WHERE central.confinamento_giro.fazenda_id = p_fazenda_id;
  RETURN v_id;
END
$$;

REVOKE ALL ON FUNCTION central.salvar_rascunho_do_cliente(uuid, text, jsonb, uuid, integer, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.guardar_dieta_planejada(uuid, jsonb, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.guardar_giro_de_confinamento(uuid, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.salvar_rascunho_do_cliente(uuid, text, jsonb, uuid, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION central.guardar_dieta_planejada(uuid, jsonb, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.guardar_giro_de_confinamento(uuid, jsonb, uuid) TO service_role;
