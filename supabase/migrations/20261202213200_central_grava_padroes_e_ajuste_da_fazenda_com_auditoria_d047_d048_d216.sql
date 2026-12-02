CREATE FUNCTION central.salvar_rascunho_do_padrao(
  p_tipo text, p_conteudo jsonb, p_autor_id uuid, p_baseado_na integer DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_antes central.padrao_rascunho;
  v_depois central.padrao_rascunho;
BEGIN
  SELECT * INTO v_antes FROM central.padrao_rascunho WHERE tipo = p_tipo;
  INSERT INTO central.padrao_rascunho AS r (id, tipo, conteudo, baseado_na, editado_por, editado_em)
  VALUES (gen_random_uuid(), p_tipo, p_conteudo, p_baseado_na, p_autor_id, now())
  ON CONFLICT (tipo) DO UPDATE
    SET conteudo = EXCLUDED.conteudo, baseado_na = EXCLUDED.baseado_na,
        editado_por = EXCLUDED.editado_por, editado_em = EXCLUDED.editado_em
    WHERE r.conteudo IS DISTINCT FROM EXCLUDED.conteudo OR r.baseado_na IS DISTINCT FROM EXCLUDED.baseado_na
  RETURNING * INTO v_depois;
  IF v_depois.id IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_rascunho', v_depois.id, CASE WHEN v_antes.id IS NULL THEN 'insert' ELSE 'update' END,
    CASE WHEN v_antes.id IS NULL THEN NULL ELSE to_jsonb(v_antes) END, to_jsonb(v_depois), p_autor_id, 'api');
END
$$;

CREATE FUNCTION central.publicar_padrao_de_manejo(
  p_numero integer, p_conteudo jsonb, p_vigente_desde date, p_autor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_anterior uuid;
  v_versao central.padrao_versao;
  v_rascunho_antes central.padrao_rascunho;
  v_rascunho_depois central.padrao_rascunho;
  v_parametros jsonb := p_conteudo -> 'parametros';
  v_tamanhos jsonb := p_conteudo -> 'tamanhoMaximoDeLote';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:parametros_manejo'));
  SELECT * INTO v_versao FROM central.padrao_versao
  WHERE tipo = 'parametros_manejo' AND numero = p_numero AND estado = 'publicada';
  IF FOUND THEN
    RETURN v_versao.id;
  END IF;
  SELECT id INTO v_anterior FROM central.padrao_versao
  WHERE tipo = 'parametros_manejo' AND estado = 'publicada' AND numero = p_numero - 1
    AND NOT EXISTS (SELECT 1 FROM central.padrao_versao n WHERE n.tipo = 'parametros_manejo' AND n.numero >= p_numero);
  IF v_anterior IS NULL THEN
    RAISE EXCEPTION 'central.padrao_versao: a versão % do padrão de manejo não é a próxima (D-047)', p_numero
      USING ERRCODE = 'serialization_failure';
  END IF;

  INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (gen_random_uuid(), 'parametros_manejo', p_numero)
  RETURNING * INTO v_versao;

  INSERT INTO central.parametro_manejo (id, padrao_versao_id, oferta_forragem_aguas, oferta_forragem_seca, consumo_pv,
    relacao_limite_na_meta, relacao_limite_atencao, mes_inicio_aguas, silagem_materia_seca, silagem_produtividade_t_ha)
  VALUES (gen_random_uuid(), v_versao.id,
    (v_parametros ->> 'ofertaDeForragemNasAguas')::numeric,
    (v_parametros ->> 'ofertaDeForragemNaSeca')::numeric,
    (v_parametros ->> 'consumoDoPesoVivo')::numeric,
    (v_parametros -> 'faixasDeLotacao' ->> 'limiteDoVerde')::numeric,
    (v_parametros -> 'faixasDeLotacao' ->> 'limiteDoAmarelo')::numeric,
    (v_parametros ->> 'mesDeInicioDasAguas')::smallint,
    (v_parametros ->> 'materiaSecaDaSilagem')::numeric,
    (v_parametros ->> 'toneladasDeSilagemPorHectare')::numeric);

  INSERT INTO central.tamanho_maximo_lote (id, padrao_versao_id, classe, nome, sexo, peso_minimo_kg, peso_maximo_kg,
    maximo_cabecas, ordem)
  SELECT gen_random_uuid(), v_versao.id, t.classe, t.nome, t.sexo, t.peso_minimo_kg, t.peso_maximo_kg,
    (v_tamanhos ->> t.classe)::integer, t.ordem
  FROM central.tamanho_maximo_lote t
  WHERE t.padrao_versao_id = v_anterior;

  INSERT INTO central.curva_ganho (id, padrao_versao_id, grupo, nome, ganho_arrobas_ano, peso_saida_kg,
    fracao_jan, fracao_fev, fracao_mar, fracao_abr, fracao_mai, fracao_jun,
    fracao_jul, fracao_ago, fracao_set, fracao_out, fracao_nov, fracao_dez, ordem)
  SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'grupo',
    coalesce(
      (SELECT a.nome FROM central.curva_ganho a WHERE a.padrao_versao_id = v_anterior AND a.grupo = c.valor ->> 'grupo'),
      c.valor ->> 'grupo'),
    (c.valor -> 'curva' ->> 'ganhoAnualPorCabeca')::numeric,
    (c.valor -> 'curva' ->> 'pesoDeSaidaEmQuilos')::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 0)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 1)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 2)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 3)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 4)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 5)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 6)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 7)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 8)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 9)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 10)::numeric,
    (c.valor -> 'curva' -> 'distribuicaoMensal' ->> 11)::numeric,
    c.ordem::integer
  FROM jsonb_array_elements(p_conteudo -> 'curvasDeGanho') WITH ORDINALITY AS c (valor, ordem);

  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo), p_autor_id, 'api');

  SELECT * INTO v_rascunho_antes FROM central.padrao_rascunho WHERE tipo = 'parametros_manejo';
  IF FOUND AND v_rascunho_antes.conteudo IS NOT NULL THEN
    UPDATE central.padrao_rascunho
    SET conteudo = NULL, baseado_na = NULL, editado_por = p_autor_id, editado_em = now()
    WHERE id = v_rascunho_antes.id
    RETURNING * INTO v_rascunho_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_rascunho', v_rascunho_depois.id, 'update', to_jsonb(v_rascunho_antes), to_jsonb(v_rascunho_depois),
      p_autor_id, 'api');
  END IF;
  RETURN v_versao.id;
END
$$;

CREATE FUNCTION central.registrar_ajuste_do_padrao_da_fazenda(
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

  FOR v_antes IN
    SELECT * FROM central.padrao_ajuste_fazenda a
    WHERE a.fazenda_id = p_fazenda_id AND a.padrao_tipo = 'parametros_manejo' AND a.pasto_id IS NULL AND a.ativo
  LOOP
    UPDATE central.padrao_ajuste_fazenda SET ativo = false WHERE id = v_antes.id RETURNING * INTO v_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_ajuste_fazenda', v_depois.id, 'update', to_jsonb(v_antes), to_jsonb(v_depois), p_autor_id, 'api');
  END LOOP;

  FOR v_chave, v_valor IN SELECT e.key, e.value FROM jsonb_each_text(p_valores) e ORDER BY e.key LOOP
    INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
      justificativa, autor_id, criado_em)
    VALUES (gen_random_uuid(), p_fazenda_id, v_base, 'parametros_manejo', v_chave, v_valor::numeric,
      p_justificativa, p_autor_id, now())
    RETURNING * INTO v_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_ajuste_fazenda', v_depois.id, 'insert', NULL, to_jsonb(v_depois), p_autor_id, 'api');
  END LOOP;
  RETURN now();
END
$$;

REVOKE ALL ON FUNCTION central.salvar_rascunho_do_padrao(text, jsonb, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.publicar_padrao_de_manejo(integer, jsonb, date, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.registrar_ajuste_do_padrao_da_fazenda(uuid, jsonb, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.salvar_rascunho_do_padrao(text, jsonb, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION central.publicar_padrao_de_manejo(integer, jsonb, date, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.registrar_ajuste_do_padrao_da_fazenda(uuid, jsonb, text, uuid) TO service_role;
