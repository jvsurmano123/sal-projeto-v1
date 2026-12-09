CREATE FUNCTION central.publicar_padrao_de_tabela(
  p_tipo text, p_numero integer, p_conteudo jsonb, p_vigente_desde date, p_autor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_anterior uuid;
  v_versao central.padrao_versao;
BEGIN
  IF p_tipo NOT IN ('categorias', 'racas', 'causas_morte') THEN
    RAISE EXCEPTION 'central.padrao_versao: o tipo % não publica por esta RPC (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:' || p_tipo));
  SELECT * INTO v_versao FROM central.padrao_versao
  WHERE tipo = p_tipo AND numero = p_numero AND estado = 'publicada';
  IF FOUND THEN
    RETURN v_versao.id;
  END IF;
  SELECT id INTO v_anterior FROM central.padrao_versao
  WHERE tipo = p_tipo AND estado = 'publicada' AND numero = p_numero - 1
    AND NOT EXISTS (SELECT 1 FROM central.padrao_versao n WHERE n.tipo = p_tipo AND n.numero >= p_numero);
  IF v_anterior IS NULL THEN
    RAISE EXCEPTION 'central.padrao_versao: a versão % de % não é a próxima (D-047)', p_numero, p_tipo
      USING ERRCODE = 'serialization_failure';
  END IF;

  INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (gen_random_uuid(), p_tipo, p_numero)
  RETURNING * INTO v_versao;

  IF p_tipo = 'categorias' THEN
    INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia,
      classe_tamanho_lote, tecnica, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome',
      NULLIF(c.valor ->> 'sexo', ''), NULLIF(c.valor ->> 'uaReferencia', '')::numeric,
      NULLIF(c.valor ->> 'classeTamanhoLote', ''), coalesce((c.valor ->> 'tecnica')::boolean, false),
      c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'categorias') WITH ORDINALITY AS c (valor, ordem);
  ELSIF p_tipo = 'racas' THEN
    INSERT INTO central.raca (id, padrao_versao_id, codigo, nome, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'racas') WITH ORDINALITY AS c (valor, ordem);
  ELSE
    INSERT INTO central.causa_morte (id, padrao_versao_id, codigo, nome, grupo, exige_descricao, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.valor ->> 'grupo',
      coalesce((c.valor ->> 'exigeDescricao')::boolean, false), c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'causasMorte') WITH ORDINALITY AS c (valor, ordem);
  END IF;

  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo), p_autor_id, 'api');
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.publicar_padrao_de_tabela(text, integer, jsonb, date, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_padrao_de_tabela(text, integer, jsonb, date, uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.registrar_ajuste_do_padrao_da_fazenda(
  p_fazenda_id uuid, p_valores jsonb, p_justificativa text, p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_base uuid;
  v_vigentes jsonb;
  v_novos jsonb;
  v_justificativas text[];
  v_registrado_em timestamptz;
  v_antes central.padrao_ajuste_fazenda;
  v_depois central.padrao_ajuste_fazenda;
  v_chave text;
  v_valor text;
  v_base_aguas numeric;
  v_base_seca numeric;
  v_base_consumo numeric;
  v_base_mes smallint;
  v_afeta boolean;
BEGIN
  IF jsonb_typeof(p_valores) IS DISTINCT FROM 'object' OR p_valores = '{}'::jsonb THEN
    RAISE EXCEPTION 'central.padrao_ajuste_fazenda: ajuste sem valor (D-048)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.padrao_ajuste_fazenda:' || p_fazenda_id::text, 0));

  SELECT jsonb_object_agg(a.chave, a.valor), array_agg(DISTINCT a.justificativa), max(a.criado_em)
  INTO v_vigentes, v_justificativas, v_registrado_em
  FROM central.padrao_ajuste_fazenda a
  WHERE a.fazenda_id = p_fazenda_id AND a.padrao_tipo = 'parametros_manejo' AND a.pasto_id IS NULL AND a.ativo;
  SELECT jsonb_object_agg(e.key, e.value::numeric) INTO v_novos FROM jsonb_each_text(p_valores) e;
  IF v_vigentes = v_novos AND v_justificativas = ARRAY[p_justificativa] THEN
    RETURN v_registrado_em;
  END IF;

  SELECT v.id INTO v_base FROM central.padrao_versao v
  WHERE v.tipo = 'parametros_manejo' AND v.estado = 'publicada'
  ORDER BY v.numero DESC
  LIMIT 1;
  SELECT pm.oferta_forragem_aguas, pm.oferta_forragem_seca, pm.consumo_pv, pm.mes_inicio_aguas
  INTO v_base_aguas, v_base_seca, v_base_consumo, v_base_mes
  FROM central.parametro_manejo pm WHERE pm.padrao_versao_id = v_base;

  FOR v_antes IN
    SELECT * FROM central.padrao_ajuste_fazenda a
    WHERE a.fazenda_id = p_fazenda_id AND a.padrao_tipo = 'parametros_manejo' AND a.pasto_id IS NULL AND a.ativo
  LOOP
    UPDATE central.padrao_ajuste_fazenda SET ativo = false WHERE id = v_antes.id RETURNING * INTO v_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_ajuste_fazenda', v_depois.id, 'update', to_jsonb(v_antes), to_jsonb(v_depois), p_autor_id, 'api');
  END LOOP;

  FOR v_chave, v_valor IN SELECT e.key, e.value FROM jsonb_each_text(p_valores) e ORDER BY e.key LOOP
    v_afeta := CASE v_chave
      WHEN 'oferta_forragem_aguas' THEN v_valor::numeric IS DISTINCT FROM v_base_aguas
      WHEN 'oferta_forragem_seca' THEN v_valor::numeric IS DISTINCT FROM v_base_seca
      WHEN 'consumo_pv' THEN v_valor::numeric IS DISTINCT FROM v_base_consumo
      WHEN 'mes_inicio_aguas' THEN (v_valor::numeric)::smallint IS DISTINCT FROM v_base_mes
      ELSE false
    END;
    INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
      justificativa, autor_id, afeta_benchmark, criado_em)
    VALUES (gen_random_uuid(), p_fazenda_id, v_base, 'parametros_manejo', v_chave, v_valor::numeric,
      p_justificativa, p_autor_id, v_afeta, now())
    RETURNING * INTO v_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_ajuste_fazenda', v_depois.id, 'insert', NULL, to_jsonb(v_depois), p_autor_id, 'api');
  END LOOP;
  RETURN now();
END
$$;

REVOKE ALL ON FUNCTION central.registrar_ajuste_do_padrao_da_fazenda(uuid, jsonb, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_ajuste_do_padrao_da_fazenda(uuid, jsonb, text, uuid) TO service_role;
