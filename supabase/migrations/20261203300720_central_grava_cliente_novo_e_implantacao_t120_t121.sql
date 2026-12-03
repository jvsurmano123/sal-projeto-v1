CREATE FUNCTION central.guardar_cliente_novo(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_cliente_id uuid := (p_linha ->> 'id')::uuid;
  v_regiao uuid;
  v_hoje date := (now() AT TIME ZONE 'America/Cuiaba')::date;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'cliente', p_conteudo, v_cliente_id) THEN
    RETURN;
  END IF;
  IF p_versao_esperada <> 0 THEN
    RAISE EXCEPTION 'central.cliente: o cliente % já existe', v_cliente_id USING ERRCODE = 'serialization_failure';
  END IF;
  IF EXISTS (SELECT 1 FROM central.cliente c WHERE c.cpf_cnpj = p_linha ->> 'documento') THEN
    RAISE EXCEPTION 'central.cliente: documento_ja_cadastrado' USING ERRCODE = 'check_violation';
  END IF;
  SELECT CASE WHEN count(DISTINCT em.regiao_id) = 1 THEN min(em.regiao_id::text)::uuid END INTO v_regiao
  FROM central.equipe_maxima em
  WHERE em.usuario_id = p_autor_id AND em.ativo AND em.regiao_id IS NOT NULL;

  INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa, provisorio)
  VALUES (v_cliente_id, p_linha ->> 'nome', p_linha ->> 'documento', p_linha ->> 'tipo_pessoa', true);
  INSERT INTO central.fazenda (id, cliente_id, nome, fuso, regiao_id)
  SELECT (f.item ->> 'fazendaId')::uuid, v_cliente_id, f.item ->> 'nome', 'America/Cuiaba', v_regiao
  FROM jsonb_array_elements(p_linha -> 'fazendas') AS f(item);
  INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
  VALUES (gen_random_uuid(), v_cliente_id, p_autor_id, 'responsavel', v_hoje);
END
$$;
REVOKE ALL ON FUNCTION central.guardar_cliente_novo(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_cliente_novo(uuid, uuid, integer, jsonb, jsonb) TO service_role;

CREATE FUNCTION central.criar_lote_da_implantacao(p_autor_id uuid, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_fazenda uuid := (p_linha ->> 'fazenda_id')::uuid;
  v_lote uuid := (p_linha ->> 'id')::uuid;
  v_evento uuid := gen_random_uuid();
  v_categoria central.categoria_animal;
  v_hoje date;
  v_codigo integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.pasto p WHERE p.id = (p_linha ->> 'pasto_id')::uuid AND p.fazenda_id = v_fazenda AND p.ativo
  ) THEN
    RAISE EXCEPTION 'central.lote: o pasto não é desta fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  SELECT * INTO v_categoria FROM central.categoria_animal c WHERE c.id = (p_linha ->> 'categoria_id')::uuid AND NOT c.tecnica;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.lote: categoria inválida' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.lote l
    WHERE l.fazenda_id = v_fazenda AND l.situacao = 'ativo' AND lower(btrim(l.nome)) = lower(btrim(p_linha ->> 'nome'))
  ) THEN
    RAISE EXCEPTION 'central.lote: já existe lote ativo com este nome' USING ERRCODE = 'check_violation';
  END IF;
  SELECT (now() AT TIME ZONE f.fuso)::date INTO v_hoje FROM central.fazenda f WHERE f.id = v_fazenda;
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
    situacao, regra_versao)
  VALUES (v_evento, v_fazenda, 'lote_criado', v_hoje, now(), p_autor_id, 'central',
    jsonb_build_object('loteId', v_lote, 'nome', p_linha ->> 'nome', 'pastoId', p_linha ->> 'pasto_id',
      'categoriaId', v_categoria.id, 'cabecas', (p_linha ->> 'cabecas')::integer, 'eraEstimada', true),
    1, 'aceito', '1.0.0');
  SELECT coalesce(max(substring(l.codigo FROM 3)::integer), 0) + 1 INTO v_codigo FROM central.lote l WHERE l.fazenda_id = v_fazenda;
  INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, situacao, criado_por_evento_id)
  VALUES (v_lote, v_fazenda, 'L-' || lpad(v_codigo::text, 4, '0'), p_linha ->> 'nome', 'pasto',
    (p_linha ->> 'pasto_id')::uuid, 'ativo', v_evento);
  INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, cabecas)
  VALUES (gen_random_uuid(), v_fazenda, v_lote, v_categoria.id, v_categoria.sexo,
    date_trunc('month', v_hoje - make_interval(months => coalesce(v_categoria.idade_minima_meses, 0)))::date,
    true, (p_linha ->> 'cabecas')::integer);
END
$$;
REVOKE ALL ON FUNCTION central.criar_lote_da_implantacao(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.criar_lote_da_implantacao(uuid, jsonb) TO service_role;

CREATE FUNCTION central.guardar_item_da_implantacao(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_tipo text := p_conteudo ->> 'tipo';
  v_tabela text := CASE p_conteudo ->> 'tipo' WHEN 'criar_retiro' THEN 'retiro' ELSE 'lote' END;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, v_tabela, p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  IF p_versao_esperada <> 0 THEN
    RAISE EXCEPTION 'central.%: o registro já existe', v_tabela USING ERRCODE = 'serialization_failure';
  END IF;
  IF v_tipo = 'criar_retiro' THEN
    IF EXISTS (
      SELECT 1 FROM central.retiro r
      WHERE r.fazenda_id = (p_linha ->> 'fazenda_id')::uuid AND r.ativo
        AND lower(btrim(r.nome)) = lower(btrim(p_linha ->> 'nome'))
    ) THEN
      RAISE EXCEPTION 'central.retiro: já existe retiro com este nome' USING ERRCODE = 'check_violation';
    END IF;
    INSERT INTO central.retiro (id, fazenda_id, nome)
    VALUES ((p_linha ->> 'id')::uuid, (p_linha ->> 'fazenda_id')::uuid, p_linha ->> 'nome');
    RETURN;
  END IF;
  IF v_tipo = 'criar_lote' THEN
    PERFORM central.criar_lote_da_implantacao(p_autor_id, p_linha);
    RETURN;
  END IF;
  RAISE EXCEPTION 'central.implantacao: comando desconhecido' USING ERRCODE = 'check_violation';
END
$$;
REVOKE ALL ON FUNCTION central.guardar_item_da_implantacao(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_item_da_implantacao(uuid, uuid, integer, jsonb, jsonb) TO service_role;
