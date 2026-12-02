CREATE TRIGGER revisao_categoria_lote_audita AFTER INSERT OR UPDATE ON migracao.revisao_categoria_lote
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

CREATE FUNCTION central.ler_lote_para_revisar(p_fazenda_id uuid, p_lote_id uuid)
RETURNS TABLE (categoria text, revisao text)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    CASE WHEN bool_or(k.codigo = 'a_revisar') THEN 'a_revisar' ELSE min(k.codigo) END,
    (
      SELECT CASE
        WHEN count(*) = 0 THEN 'sem_revisao'
        WHEN bool_or(r.revisor_id IS NULL) THEN 'pendente'
        ELSE 'fechada'
      END
      FROM migracao.revisao_categoria_lote r
      JOIN migracao.de_para d ON d.id_origem = r.lote_origem_id AND d.tabela_destino = 'lote'
      WHERE d.id_destino = l.id AND r.fazenda_id = l.fazenda_id AND r.motivo = 'categoria'
    )
  FROM central.lote l
  JOIN central.lote_composicao c ON c.lote_id = l.id AND c.fazenda_id = l.fazenda_id
  JOIN central.categoria_animal k ON k.id = c.categoria_id
  WHERE l.id = p_lote_id AND l.fazenda_id = p_fazenda_id
  GROUP BY l.id, l.fazenda_id
$$;

CREATE FUNCTION central.guardar_parametros_do_pasto(
  p_chave uuid, p_fazenda_id uuid, p_pasto_id uuid, p_forrageira_codigo text, p_aee_fracao numeric, p_autor_id uuid,
  p_producao_potencial_kg_ms_ha numeric DEFAULT NULL, p_diferimento_kg_ms_ha numeric DEFAULT NULL,
  p_oferta_forragem_aguas numeric DEFAULT NULL, p_oferta_forragem_seca numeric DEFAULT NULL,
  p_justificativa text DEFAULT NULL
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.pasto_parametro;
  v_forrageira_id uuid;
  v_criado central.pasto_parametro;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.pasto_parametro:' || p_pasto_id::text, 0));
  SELECT * INTO v_existente FROM central.pasto_parametro WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.pasto_id <> p_pasto_id
      OR (SELECT f.codigo FROM central.forrageira f WHERE f.id = v_existente.forrageira_id) <> p_forrageira_codigo
      OR v_existente.aee_fracao <> p_aee_fracao
      OR v_existente.producao_potencial_kg_ms_ha IS DISTINCT FROM p_producao_potencial_kg_ms_ha
      OR v_existente.diferimento_kg_ms_ha IS DISTINCT FROM p_diferimento_kg_ms_ha
      OR v_existente.oferta_forragem_aguas IS DISTINCT FROM p_oferta_forragem_aguas
      OR v_existente.oferta_forragem_seca IS DISTINCT FROM p_oferta_forragem_seca
      OR v_existente.justificativa IS DISTINCT FROM p_justificativa THEN
      RAISE EXCEPTION 'central.pasto_parametro: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;

  SELECT f.id INTO v_forrageira_id
  FROM central.forrageira f
  JOIN central.padrao_versao v ON v.id = f.padrao_versao_id
  WHERE f.codigo = p_forrageira_codigo AND v.estado = 'publicada'
  ORDER BY v.numero DESC
  LIMIT 1;
  IF v_forrageira_id IS NULL THEN
    RAISE EXCEPTION 'central.pasto_parametro: forrageira % fora dos padrões publicados (D-913)', p_forrageira_codigo
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.pasto_parametro SET ativo = false
  WHERE pasto_id = p_pasto_id AND fazenda_id = p_fazenda_id AND ativo;
  INSERT INTO central.pasto_parametro (id, fazenda_id, pasto_id, forrageira_id, aee_fracao, producao_potencial_kg_ms_ha,
    diferimento_kg_ms_ha, oferta_forragem_aguas, oferta_forragem_seca, justificativa, autor_id)
  VALUES (p_chave, p_fazenda_id, p_pasto_id, v_forrageira_id, p_aee_fracao, p_producao_potencial_kg_ms_ha,
    p_diferimento_kg_ms_ha, p_oferta_forragem_aguas, p_oferta_forragem_seca, p_justificativa, p_autor_id)
  RETURNING * INTO v_criado;
  RETURN v_criado.criado_em;
END
$$;

CREATE FUNCTION central.registrar_vedacao_do_pasto(
  p_chave uuid, p_fazenda_id uuid, p_pasto_id uuid, p_inicio date, p_fim date, p_motivo text, p_autor_id uuid,
  p_registrada_em timestamptz
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.evento;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.evento:' || p_chave::text, 0));
  SELECT * INTO v_existente FROM central.evento WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.tipo <> 'vedacao' OR v_existente.fazenda_id <> p_fazenda_id
      OR v_existente.payload IS DISTINCT FROM jsonb_build_object('pasto_id', p_pasto_id, 'inicio', p_inicio, 'fim', p_fim,
        'motivo', p_motivo) THEN
      RAISE EXCEPTION 'central.evento: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.registrado_em;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('central.periodo_vedacao:' || p_pasto_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM central.periodo_vedacao v
    WHERE v.pasto_id = p_pasto_id AND v.fazenda_id = p_fazenda_id AND v.ativo
      AND v.inicio <= p_fim AND v.fim >= p_inicio
  ) THEN
    RAISE EXCEPTION 'central.periodo_vedacao: o pasto % já tem vedação entre % e % (D-331)', p_pasto_id, p_inicio, p_fim
      USING ERRCODE = 'exclusion_violation';
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
    situacao, regra_versao)
  VALUES (p_chave, p_fazenda_id, 'vedacao', p_inicio, p_registrada_em, p_autor_id, 'central',
    jsonb_build_object('pasto_id', p_pasto_id, 'inicio', p_inicio, 'fim', p_fim, 'motivo', p_motivo),
    1, 'aceito', '1.0.0');
  INSERT INTO central.periodo_vedacao (id, fazenda_id, pasto_id, inicio, fim, motivo, evento_id)
  VALUES (gen_random_uuid(), p_fazenda_id, p_pasto_id, p_inicio, p_fim, p_motivo, p_chave);
  RETURN p_registrada_em;
END
$$;

CREATE FUNCTION central.corrigir_categoria_do_lote_importado(
  p_chave uuid, p_fazenda_id uuid, p_lote_id uuid, p_categoria_codigo text, p_revisor_id uuid,
  p_revisada_em timestamptz
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.evento;
  v_revisao migracao.revisao_categoria_lote;
  v_categoria central.categoria_animal;
  v_composicao central.lote_composicao;
  v_fuso text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.lote:' || p_lote_id::text, 0));
  SELECT * INTO v_existente FROM central.evento WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.tipo <> 'mudanca_categoria' OR v_existente.fazenda_id <> p_fazenda_id
      OR v_existente.payload ->> 'lote_id' <> p_lote_id::text OR v_existente.payload ->> 'categoria' <> p_categoria_codigo THEN
      RAISE EXCEPTION 'central.evento: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.registrado_em;
  END IF;

  SELECT r.* INTO v_revisao
  FROM migracao.revisao_categoria_lote r
  JOIN migracao.de_para d ON d.id_origem = r.lote_origem_id AND d.tabela_destino = 'lote'
  WHERE d.id_destino = p_lote_id AND r.fazenda_id = p_fazenda_id AND r.motivo = 'categoria' AND r.revisor_id IS NULL
  ORDER BY r.linha
  LIMIT 1
  FOR UPDATE OF r;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'migracao.revisao_categoria_lote: o lote % não tem revisão de categoria pendente (D-830)', p_lote_id
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT k.* INTO v_categoria
  FROM central.categoria_animal k
  JOIN central.padrao_versao v ON v.id = k.padrao_versao_id
  WHERE k.codigo = p_categoria_codigo AND NOT k.tecnica AND v.estado = 'publicada'
  ORDER BY v.numero DESC
  LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.categoria_animal: categoria % fora dos padrões publicados (D-906)', p_categoria_codigo
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  SELECT c.* INTO v_composicao
  FROM central.lote_composicao c
  JOIN central.categoria_animal k ON k.id = c.categoria_id
  WHERE c.lote_id = p_lote_id AND c.fazenda_id = p_fazenda_id AND k.codigo = 'a_revisar'
  ORDER BY c.id
  LIMIT 1
  FOR UPDATE OF c;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.lote_composicao: o lote % não tem linha a_revisar (D-830)', p_lote_id
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = p_fazenda_id;

  PERFORM set_config('central.autor_id', p_revisor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
    situacao, regra_versao)
  VALUES (p_chave, p_fazenda_id, 'mudanca_categoria', (p_revisada_em AT TIME ZONE v_fuso)::date, p_revisada_em,
    p_revisor_id, 'central',
    jsonb_build_object('lote_id', p_lote_id, 'composicao_id', v_composicao.id,
      'categoria_anterior_id', v_composicao.categoria_id, 'categoria_id', v_categoria.id,
      'categoria', v_categoria.codigo, 'sexo', v_categoria.sexo, 'motivo', 'revisao_da_importacao'),
    1, 'aceito', '1.0.0');
  UPDATE central.lote_composicao SET categoria_id = v_categoria.id, sexo = v_categoria.sexo
  WHERE id = v_composicao.id;
  UPDATE central.lote SET versao = versao + 1 WHERE id = p_lote_id AND fazenda_id = p_fazenda_id;
  UPDATE migracao.revisao_categoria_lote
  SET categoria_codigo = v_categoria.codigo, sexo = v_categoria.sexo, era = v_composicao.era,
    revisor_id = p_revisor_id, revisado_em = p_revisada_em
  WHERE id = v_revisao.id;
  RETURN p_revisada_em;
END
$$;

REVOKE ALL ON FUNCTION central.ler_lote_para_revisar(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.guardar_parametros_do_pasto(uuid, uuid, uuid, text, numeric, uuid, numeric, numeric,
  numeric, numeric, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.registrar_vedacao_do_pasto(uuid, uuid, uuid, date, date, text, uuid, timestamptz)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.corrigir_categoria_do_lote_importado(uuid, uuid, uuid, text, uuid, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ler_lote_para_revisar(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.guardar_parametros_do_pasto(uuid, uuid, uuid, text, numeric, uuid, numeric, numeric,
  numeric, numeric, text) TO service_role;
GRANT EXECUTE ON FUNCTION central.registrar_vedacao_do_pasto(uuid, uuid, uuid, date, date, text, uuid, timestamptz)
  TO service_role;
GRANT EXECUTE ON FUNCTION central.corrigir_categoria_do_lote_importado(uuid, uuid, uuid, text, uuid, timestamptz)
  TO service_role;
