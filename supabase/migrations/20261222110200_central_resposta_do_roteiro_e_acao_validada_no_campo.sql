CREATE FUNCTION central.versao_do_roteiro_da_visita(p_informada text, p_instante timestamptz) RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(
    (
      SELECT v.id FROM central.padrao_versao v
      WHERE v.id::text = lower(p_informada) AND v.tipo = 'roteiro_visita' AND v.estado = 'publicada'
    ),
    (
      SELECT v.id FROM central.padrao_versao v
      WHERE v.tipo = 'roteiro_visita' AND v.estado = 'publicada'
        AND greatest(v.publicado_em, v.vigente_desde::timestamp AT TIME ZONE 'America/Cuiaba') <= p_instante
      ORDER BY greatest(v.publicado_em, v.vigente_desde::timestamp AT TIME ZONE 'America/Cuiaba') DESC, v.numero DESC
      LIMIT 1
    )
  )
$$;

REVOKE ALL ON FUNCTION central.versao_do_roteiro_da_visita(text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.versao_do_roteiro_da_visita(text, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION central.projetar_visita_do_campo(
  p_evento_id uuid, p_fazenda_id uuid, p_autor_id uuid, p_dia date
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_tipo text;
  v_payload jsonb;
  v_visita_id uuid;
  v_pendencia text;
  v_sincronizado_em timestamptz;
  v_roteiro_versao_id uuid;
BEGIN
  SELECT e.tipo, e.payload, e.sincronizado_em INTO v_tipo, v_payload, v_sincronizado_em
  FROM central.evento e
  WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF v_tipo NOT IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada', 'acao_gerada') THEN
    RETURN;
  END IF;
  v_visita_id := (v_payload ->> 'visitaId')::uuid;

  v_pendencia := central.pendencia_da_visita(p_evento_id, p_fazenda_id, p_autor_id);
  IF v_pendencia IS NOT NULL THEN
    PERFORM central.marcar_visita_incompleta(p_evento_id, p_fazenda_id, v_pendencia);
    RETURN;
  END IF;

  IF v_tipo = 'visita_aberta' THEN
    v_roteiro_versao_id := central.versao_do_roteiro_da_visita(v_payload ->> 'roteiroVersaoId',
      least((v_payload ->> 'em')::timestamptz, v_sincronizado_em));
    IF NOT EXISTS (
      SELECT 1 FROM central.visita vi
      WHERE vi.id = v_visita_id AND vi.fazenda_id = p_fazenda_id AND vi.consultor_id = p_autor_id
    ) THEN
      INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro,
        km_inicial, checkin_em, relatorio, roteiro_versao_id)
      VALUES (v_visita_id, p_fazenda_id, 1, p_autor_id, p_dia, v_payload ->> 'hora', v_payload ->> 'objetivo',
        CASE WHEN v_payload ? 'kmInicial' THEN 'em_andamento' ELSE 'agendada' END, '[]'::jsonb,
        NULLIF(v_payload ->> 'kmInicial', '')::numeric, (v_payload ->> 'em')::timestamptz, '',
        v_roteiro_versao_id);
    ELSE
      UPDATE central.visita SET checkin_em = (v_payload ->> 'em')::timestamptz,
        km_inicial = coalesce(NULLIF(v_payload ->> 'kmInicial', '')::numeric, km_inicial),
        situacao = CASE WHEN v_payload ? 'kmInicial' AND situacao = 'agendada' THEN 'em_andamento' ELSE situacao END,
        roteiro_versao_id = coalesce(roteiro_versao_id, v_roteiro_versao_id),
        versao = versao + 1
      WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id;
    END IF;
  ELSIF v_tipo = 'odometro_inicial' THEN
    UPDATE central.visita SET km_inicial = (v_payload ->> 'km')::numeric, situacao = 'em_andamento',
      versao = versao + 1
    WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id AND situacao = 'agendada';
  ELSIF v_tipo = 'odometro_final' THEN
    UPDATE central.visita SET km_final = (v_payload ->> 'km')::numeric, versao = versao + 1
    WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id;
  ELSIF v_tipo = 'visita_encerrada' THEN
    UPDATE central.visita SET checkout_em = (v_payload ->> 'em')::timestamptz, situacao = 'concluida',
      versao = versao + 1
    WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id;
  ELSIF v_tipo = 'roteiro_item' THEN
    UPDATE central.visita SET roteiro = roteiro || jsonb_build_array(jsonb_build_object(
      'itemId', v_payload ->> 'itemId', 'situacao', v_payload ->> 'situacao',
      'fotoRef', v_payload -> 'fotoRef', 'em', v_payload ->> 'em',
      'recebidoEm', to_char(v_sincronizado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
      || coalesce((
        SELECT jsonb_object_agg(c.chave, v_payload -> c.chave)
        FROM unnest(ARRAY['medidas', 'observacao', 'quantidadeDeFotos', 'fotosDescartadas']) AS c(chave)
        WHERE jsonb_typeof(v_payload -> c.chave) <> 'null'
      ), '{}'::jsonb)), versao = versao + 1
    WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id;
  ELSIF v_tipo = 'acao_gerada' THEN
    INSERT INTO central.acao_do_plano (id, fazenda_id, versao, titulo, detalhe, area, prioridade, origem, origem_id,
      prazo, responsavel_id, situacao, criada_por)
    VALUES ((v_payload ->> 'acaoId')::uuid, p_fazenda_id, 1, v_payload ->> 'titulo', coalesce(v_payload ->> 'detalhe', ''),
      v_payload ->> 'area', v_payload ->> 'prioridade', 'visita', v_visita_id, (v_payload ->> 'prazo')::date,
      (v_payload ->> 'responsavelId')::uuid, 'aberta', p_autor_id)
    ON CONFLICT (id) DO NOTHING;
  ELSIF v_tipo = 'observacao' THEN
    UPDATE central.visita SET relatorio = CASE WHEN relatorio = '' THEN v_payload ->> 'texto'
      ELSE relatorio || E'\n' || (v_payload ->> 'texto') END, versao = versao + 1
    WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id;
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.projetar_visita_do_campo(uuid, uuid, uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.projetar_visita_do_campo(uuid, uuid, uuid, date) TO service_role;

CREATE FUNCTION central.validar_acao_do_campo(p_id uuid, p_fazenda_id uuid, p_autor_id uuid, p_evento_id uuid) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_em timestamptz;
BEGIN
  SELECT least((e.payload ->> 'em')::timestamptz, e.sincronizado_em) INTO v_em
  FROM central.evento e
  WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id;
  UPDATE central.acao_do_plano a SET situacao = 'validada', validada_por = p_autor_id, validada_em = coalesce(v_em, now()),
    versao = a.versao + 1
  WHERE a.id = p_id AND a.fazenda_id = p_fazenda_id AND a.situacao = 'feita';
  IF FOUND THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.acao_do_plano a
    WHERE a.id = p_id AND a.fazenda_id = p_fazenda_id AND a.situacao = 'validada'
  ) THEN
    RETURN;
  END IF;
  RAISE EXCEPTION 'central.acao_do_plano: a ação % mudou depois da leitura', p_id USING ERRCODE = 'serialization_failure';
END
$$;

REVOKE ALL ON FUNCTION central.validar_acao_do_campo(uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.validar_acao_do_campo(uuid, uuid, uuid, uuid) TO service_role;

CREATE FUNCTION central.reabrir_acao_do_campo(p_id uuid, p_fazenda_id uuid, p_motivo text) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF btrim(coalesce(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'central.acao_do_plano: reabrir a ação % precisa de motivo', p_id USING ERRCODE = 'check_violation';
  END IF;
  UPDATE central.acao_do_plano a SET situacao = 'aberta', motivo = btrim(p_motivo), feita_por = NULL, feita_em = NULL,
    versao = a.versao + 1
  WHERE a.id = p_id AND a.fazenda_id = p_fazenda_id AND a.situacao = 'feita';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.acao_do_plano: a ação % mudou depois da leitura', p_id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.reabrir_acao_do_campo(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.reabrir_acao_do_campo(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION central.aplicar_efeitos_do_campo(p_evento_id uuid, p_fazenda_id uuid, p_autor_id uuid, p_dia date, p_efeitos jsonb) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v jsonb;
  v_codigo integer;
BEGIN
  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'lotes', '[]'::jsonb)) LOOP
    UPDATE central.lote SET nome = v ->> 'nome', local_tipo = 'pasto', local_id = (v ->> 'pastoId')::uuid,
      situacao = CASE WHEN (v ->> 'ativo')::boolean THEN 'ativo' ELSE 'encerrado' END, versao = versao + 1
    WHERE id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      SELECT coalesce(max(substring(l.codigo FROM 3)::integer), 0) + 1 INTO v_codigo FROM central.lote l WHERE l.fazenda_id = p_fazenda_id;
      INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, situacao, criado_por_evento_id)
      VALUES ((v ->> 'id')::uuid, p_fazenda_id, 'L-' || lpad(v_codigo::text, 4, '0'), v ->> 'nome', 'pasto', (v ->> 'pastoId')::uuid,
        'ativo', p_evento_id);
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'composicoes', '[]'::jsonb)) LOOP
    UPDATE central.lote_composicao SET cabecas = (v ->> 'cabecas')::integer, categoria_id = (v ->> 'categoriaId')::uuid,
      peso_medio_kg = (v ->> 'pesoMedioKg')::numeric, peso_data = (v ->> 'pesoDia')::date,
      peso_estimado = coalesce((v ->> 'pesoEstimado')::boolean, false)
    WHERE id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, raca_id, raca_fazenda_id, cabecas,
        peso_medio_kg, peso_data, peso_estimado)
      VALUES ((v ->> 'id')::uuid, p_fazenda_id, (v ->> 'loteId')::uuid, (v ->> 'categoriaId')::uuid, v ->> 'sexo', (v ->> 'era')::date,
        (v ->> 'racaId')::uuid, (v ->> 'racaFazendaId')::uuid, (v ->> 'cabecas')::integer, (v ->> 'pesoMedioKg')::numeric,
        (v ->> 'pesoDia')::date, coalesce((v ->> 'pesoEstimado')::boolean, false))
      ON CONFLICT ON CONSTRAINT lote_composicao_linha_uq DO UPDATE SET cabecas = EXCLUDED.cabecas,
        peso_medio_kg = EXCLUDED.peso_medio_kg, peso_data = EXCLUDED.peso_data, peso_estimado = EXCLUDED.peso_estimado;
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'insumos', '[]'::jsonb)) LOOP
    UPDATE central.estoque_saldo SET quilos = (v ->> 'quilos')::numeric, versao = versao + 1, atualizado_em = now()
    WHERE insumo_fazenda_id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos, versao)
      VALUES (gen_random_uuid(), p_fazenda_id, (v ->> 'id')::uuid, (v ->> 'quilos')::numeric, 1);
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'suplementos', '[]'::jsonb)) LOOP
    UPDATE central.estoque_saldo SET sacos = (v ->> 'sacos')::integer, versao = versao + 1, atualizado_em = now()
    WHERE suplemento_id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      INSERT INTO central.estoque_saldo (id, fazenda_id, suplemento_id, sacos, versao)
      VALUES (gen_random_uuid(), p_fazenda_id, (v ->> 'id')::uuid, (v ->> 'sacos')::integer, 1);
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'camadas', '[]'::jsonb)) LOOP
    UPDATE central.estoque_camada SET sacos_restantes = (v ->> 'sacosRestantes')::integer
    WHERE id = (v ->> 'id')::uuid AND fazenda_id = p_fazenda_id;
    IF NOT FOUND THEN
      INSERT INTO central.estoque_camada (id, fazenda_id, suplemento_id, formula_versao_id, batida_evento_id, produzida_em,
        sacos_produzidos, sacos_restantes)
      VALUES ((v ->> 'id')::uuid, p_fazenda_id, (v ->> 'suplementoId')::uuid, (v ->> 'formulaVersaoId')::uuid, p_evento_id,
        (v ->> 'produzidaEm')::date, (v ->> 'sacosProduzidos')::integer, (v ->> 'sacosRestantes')::integer);
    END IF;
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'entradasSemPreco', '[]'::jsonb)) LOOP
    INSERT INTO central.estoque_entrada_preco (id, fazenda_id, entrada_evento_id, insumo_fazenda_id, quilos)
    VALUES (gen_random_uuid(), p_fazenda_id, p_evento_id, (v ->> 'insumoId')::uuid, (v ->> 'quilos')::numeric);
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'vedacoes', '[]'::jsonb)) LOOP
    INSERT INTO central.periodo_vedacao (id, fazenda_id, pasto_id, inicio, fim, motivo, evento_id, realizado_em)
    VALUES (gen_random_uuid(), p_fazenda_id, (v ->> 'pastoId')::uuid, (v ->> 'inicio')::date, (v ->> 'fim')::date, v ->> 'motivo', p_evento_id,
      (v ->> 'realizadoEm')::date);
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'acoesFeitas', '[]'::jsonb)) LOOP
    PERFORM central.marcar_acao_do_campo((v ->> 'id')::uuid, p_fazenda_id, p_autor_id, p_dia);
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'acoesValidadas', '[]'::jsonb)) LOOP
    PERFORM central.validar_acao_do_campo((v ->> 'id')::uuid, p_fazenda_id, p_autor_id, p_evento_id);
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'acoesReabertas', '[]'::jsonb)) LOOP
    PERFORM central.reabrir_acao_do_campo((v ->> 'id')::uuid, p_fazenda_id, v ->> 'motivo');
  END LOOP;
  PERFORM central.projetar_visita_do_campo(p_evento_id, p_fazenda_id, p_autor_id, p_dia);
END
$$;

REVOKE ALL ON FUNCTION central.aplicar_efeitos_do_campo(uuid, uuid, uuid, date, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.aplicar_efeitos_do_campo(uuid, uuid, uuid, date, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION central.decidir_lancamento_do_campo(
  p_evento_id uuid, p_fazenda_id uuid, p_decisor_id uuid, p_decisao text, p_motivo text, p_agregados text[], p_efeitos jsonb,
  p_sequencia bigint, p_decidido_em timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_evento central.evento;
  v_pendencia text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || p_fazenda_id::text, 0));
  SELECT * INTO v_evento FROM central.evento WHERE id = p_evento_id AND fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('situacao', 'nao_encontrado');
  END IF;
  IF v_evento.situacao NOT IN ('em_revisao', 'aguardando_aprovacao') THEN
    RETURN jsonb_build_object('situacao', v_evento.situacao, 'repetido', true);
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao' AND v_evento.autor_id = p_decisor_id THEN
    RAISE EXCEPTION 'nao_pode_decidir_o_proprio_lancamento: outra pessoa precisa decidir este lançamento'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao'
    AND v_evento.tipo IN ('compra', 'venda', 'abate', 'estoque_ajuste')
    AND central.aprovar_desligado_no_campo(p_decisor_id, p_fazenda_id) THEN
    RAISE EXCEPTION 'acao_desligada_para_o_usuario: a permissão de aprovar está desligada para esta pessoa na fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao'
    AND v_evento.tipo IN ('compra', 'venda', 'abate', 'estoque_ajuste')
    AND NOT central.decide_lancamento_do_campo(p_decisor_id, p_fazenda_id, v_evento.tipo) THEN
    RAISE EXCEPTION 'lancamento_fora_do_perfil_de_quem_decide: compra, venda e abate só o dono ou o admin; ajuste de estoque também o gerente'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.evento c
    WHERE c.corrige_evento_id = p_evento_id AND c.fazenda_id = p_fazenda_id AND c.situacao = 'aceito'
  ) AND p_decisao <> 'rejeitado' THEN
    RAISE EXCEPTION 'lancamento_ja_recebido: este pedido já foi recebido com outra alocação; só pode ser rejeitado'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_evento.tipo IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada', 'acao_gerada', 'acao_validada', 'acao_reaberta')
    AND NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = p_decisor_id AND u.tipo = 'maxima' AND u.ativo) THEN
    RAISE EXCEPTION 'central.decidir_lancamento_do_campo: evento de visita é só da Máxima'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_decisao = 'aprovado' THEN
    v_pendencia := central.pendencia_da_visita(p_evento_id, p_fazenda_id, v_evento.autor_id);
  END IF;
  IF v_pendencia IN ('visita_encerrada_repetida', 'odometro_final_apos_encerrar') THEN
    RAISE EXCEPTION 'visita_ja_encerrada: a visita já foi encerrada; rejeite este lançamento para manter o encerramento registrado'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_pendencia IN ('visita_encerrada_cancelada', 'odometro_final_cancelada') THEN
    RAISE EXCEPTION 'visita_cancelada: a visita foi cancelada; rejeite este lançamento'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_pendencia = 'acao_ja_existe' THEN
    RAISE EXCEPTION 'acao_ja_existe: esta ação já foi criada; rejeite o lançamento repetido'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_pendencia = 'acao_responsavel_fora_da_fazenda' THEN
    RAISE EXCEPTION 'acao_responsavel_fora_da_fazenda: o responsável não está mais na fazenda; rejeite e gere a ação de novo'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_pendencia IS NOT NULL THEN
    RAISE EXCEPTION 'visita_incompleta: complete os odômetros'
      USING ERRCODE = 'check_violation';
  END IF;
  IF p_decisao = 'aprovado'
    AND coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = p_fazenda_id), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer');
  END IF;

  PERFORM set_config('central.autor_id', p_decisor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_evento.situacao = 'em_revisao' THEN
    UPDATE central.evento_revisao SET resolvido_por = p_decisor_id, resolvido_em = p_decidido_em,
      resolucao = CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END
    WHERE evento_id = p_evento_id AND fazenda_id = p_fazenda_id;
  ELSE
    INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em)
    VALUES (p_fazenda_id, p_evento_id, p_decisor_id, p_decisao, p_motivo, p_decidido_em);
  END IF;
  UPDATE central.evento SET situacao = CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END WHERE id = p_evento_id;
  IF p_decisao = 'aprovado' THEN
    PERFORM central.aplicar_efeitos_do_campo(p_evento_id, p_fazenda_id, v_evento.autor_id, v_evento.dia_fato, p_efeitos);
    PERFORM central.registrar_agregados_do_campo(p_evento_id, p_fazenda_id, v_evento.aparelho_id,
      CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || p_fazenda_id::text] ELSE p_agregados END);
  END IF;
  RETURN jsonb_build_object('situacao', CASE WHEN p_decisao = 'aprovado' THEN 'aceito' ELSE 'rejeitado' END, 'repetido', false);
END
$$;

REVOKE ALL ON FUNCTION central.decidir_lancamento_do_campo(uuid, uuid, uuid, text, text, text[], jsonb, bigint, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.decidir_lancamento_do_campo(uuid, uuid, uuid, text, text, text[], jsonb, bigint, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION central.ajustar_lancamento_do_campo(
  p_evento_id uuid, p_fazenda_id uuid, p_decisor_id uuid, p_motivo text, p_payload_ajustado jsonb, p_correcao_id uuid,
  p_agregados text[], p_efeitos jsonb, p_sequencia bigint, p_decidido_em timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_evento central.evento;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || p_fazenda_id::text, 0));
  SELECT * INTO v_evento FROM central.evento WHERE id = p_evento_id AND fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('situacao', 'nao_encontrado');
  END IF;
  IF v_evento.situacao NOT IN ('em_revisao', 'aguardando_aprovacao') THEN
    RETURN jsonb_build_object('situacao', v_evento.situacao, 'repetido', true);
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao' AND v_evento.autor_id = p_decisor_id THEN
    RAISE EXCEPTION 'nao_pode_decidir_o_proprio_lancamento: outra pessoa precisa decidir este lançamento'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao'
    AND v_evento.tipo IN ('compra', 'venda', 'abate', 'estoque_ajuste')
    AND central.aprovar_desligado_no_campo(p_decisor_id, p_fazenda_id) THEN
    RAISE EXCEPTION 'acao_desligada_para_o_usuario: a permissão de aprovar está desligada para esta pessoa na fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_evento.situacao = 'aguardando_aprovacao'
    AND v_evento.tipo IN ('compra', 'venda', 'abate', 'estoque_ajuste')
    AND NOT central.decide_lancamento_do_campo(p_decisor_id, p_fazenda_id, v_evento.tipo) THEN
    RAISE EXCEPTION 'lancamento_fora_do_perfil_de_quem_decide: compra, venda e abate só o dono ou o admin; ajuste de estoque também o gerente'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.evento c
    WHERE c.corrige_evento_id = p_evento_id AND c.fazenda_id = p_fazenda_id AND c.situacao = 'aceito'
  ) THEN
    RAISE EXCEPTION 'lancamento_ja_recebido: este pedido já foi recebido com outra alocação; só pode ser rejeitado'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id AND u.ativo
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_decisor_id
  ) THEN
    RAISE EXCEPTION 'central.ajustar_lancamento_do_campo: sem vínculo com a fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF btrim(coalesce(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_do_ajuste_obrigatorio: o ajuste precisa de motivo'
      USING ERRCODE = 'check_violation';
  END IF;
  IF p_payload_ajustado IS NULL OR jsonb_typeof(p_payload_ajustado) <> 'object' THEN
    RAISE EXCEPTION 'ajuste_invalido: o valor ajustado não veio'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_evento.tipo IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada', 'acao_validada', 'acao_reaberta', 'transferencia', 'correcao') THEN
    RAISE EXCEPTION 'ajuste_fora_do_tipo: este tipo de lançamento não se ajusta na revisão'
      USING ERRCODE = 'check_violation';
  END IF;
  IF coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = p_fazenda_id), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer');
  END IF;

  PERFORM set_config('central.autor_id', p_decisor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_evento.situacao = 'em_revisao' THEN
    UPDATE central.evento_revisao SET resolvido_por = p_decisor_id, resolvido_em = p_decidido_em, resolucao = 'ajustado',
      payload_ajustado = p_payload_ajustado, motivo_do_ajuste = btrim(p_motivo)
    WHERE evento_id = p_evento_id AND fazenda_id = p_fazenda_id;
  ELSE
    INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em, payload_ajustado)
    VALUES (p_fazenda_id, p_evento_id, p_decisor_id, 'ajustado', btrim(p_motivo), p_decidido_em, p_payload_ajustado);
  END IF;
  UPDATE central.evento SET situacao = 'aceito' WHERE id = p_evento_id;
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, payload,
    payload_versao, situacao, corrige_evento_id, regra_versao)
  VALUES (p_correcao_id, p_fazenda_id, 'correcao', v_evento.dia_fato, p_decidido_em, p_decisor_id, 'central', 'central',
    p_payload_ajustado, v_evento.payload_versao, 'aceito', p_evento_id, v_evento.regra_versao);
  PERFORM central.aplicar_efeitos_do_campo(p_evento_id, p_fazenda_id, v_evento.autor_id, v_evento.dia_fato, p_efeitos);
  PERFORM central.registrar_agregados_do_campo(p_evento_id, p_fazenda_id, v_evento.aparelho_id,
    CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || p_fazenda_id::text] ELSE p_agregados END);
  RETURN jsonb_build_object('situacao', 'aceito', 'repetido', false, 'correcaoEventoId', p_correcao_id);
END
$$;

REVOKE ALL ON FUNCTION central.ajustar_lancamento_do_campo(uuid, uuid, uuid, text, jsonb, uuid, text[], jsonb, bigint, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ajustar_lancamento_do_campo(uuid, uuid, uuid, text, jsonb, uuid, text[], jsonb, bigint, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION central.acoes_do_campo(p_fazenda_id uuid, p_fuso text) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF to_regclass('central.acao_do_plano') IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'retiroId', a.retiro_id, 'titulo', a.titulo, 'detalhe', a.detalhe, 'area', a.area,
      'prioridade', a.prioridade, 'prazo', a.prazo, 'responsavelId', a.responsavel_id, 'origem', a.origem,
      'situacao', CASE WHEN a.situacao = 'aberta' THEN 'aberta' ELSE 'feita' END,
      'feitaEm', (a.feita_em AT TIME ZONE p_fuso)::date,
      'validadaEm', (a.validada_em AT TIME ZONE p_fuso)::date, 'motivo', a.motivo) ORDER BY a.prazo, a.id)
    FROM central.acao_do_plano a WHERE a.fazenda_id = p_fazenda_id AND a.situacao <> 'cancelada'
      AND ((SELECT auth.role()) = 'service_role'
        OR central.pode_ver_acao_do_plano(a.fazenda_id, a.responsavel_id, a.retiro_id))), '[]'::jsonb);
END
$$;

REVOKE ALL ON FUNCTION central.acoes_do_campo(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.acoes_do_campo(uuid, text) TO authenticated, service_role;
