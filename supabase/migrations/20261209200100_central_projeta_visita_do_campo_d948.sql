CREATE FUNCTION central.eh_da_maxima() RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = (SELECT auth.uid()) AND u.tipo = 'maxima' AND u.ativo)
$$;

REVOKE ALL ON FUNCTION central.eh_da_maxima() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.eh_da_maxima() TO authenticated;

CREATE POLICY evento_de_visita_so_para_a_maxima ON central.evento AS RESTRICTIVE FOR SELECT TO authenticated
  USING (tipo NOT IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada') OR (SELECT central.eh_da_maxima()));

CREATE FUNCTION central.projetar_visita_do_campo(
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
BEGIN
  SELECT e.tipo, e.payload INTO v_tipo, v_payload
  FROM central.evento e
  WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF v_tipo NOT IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada') THEN
    RETURN;
  END IF;
  v_visita_id := (v_payload ->> 'visitaId')::uuid;

  IF v_tipo = 'visita_aberta' THEN
    INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro,
      checkin_em, relatorio)
    VALUES (v_visita_id, p_fazenda_id, 1, p_autor_id, p_dia, v_payload ->> 'hora', v_payload ->> 'objetivo',
      'agendada', '[]'::jsonb, (v_payload ->> 'em')::timestamptz, '')
    ON CONFLICT (id) DO UPDATE SET checkin_em = EXCLUDED.checkin_em
    WHERE central.visita.fazenda_id = p_fazenda_id AND central.visita.consultor_id = p_autor_id;
  ELSIF v_tipo = 'odometro_inicial' THEN
    UPDATE central.visita SET km_inicial = (v_payload ->> 'km')::numeric, situacao = 'em_andamento',
      versao = versao + 1
    WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id;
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
      'fotoRef', v_payload -> 'fotoRef', 'em', v_payload ->> 'em')), versao = versao + 1
    WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id;
  ELSIF v_tipo = 'observacao' THEN
    UPDATE central.visita SET relatorio = CASE WHEN relatorio = '' THEN v_payload ->> 'texto'
      ELSE relatorio || E'\n' || (v_payload ->> 'texto') END, versao = versao + 1
    WHERE id = v_visita_id AND fazenda_id = p_fazenda_id AND consultor_id = p_autor_id;
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.projetar_visita_do_campo(uuid, uuid, uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.projetar_visita_do_campo(uuid, uuid, uuid, date) TO service_role;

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
    INSERT INTO central.periodo_vedacao (id, fazenda_id, pasto_id, inicio, fim, motivo, evento_id)
    VALUES (gen_random_uuid(), p_fazenda_id, (v ->> 'pastoId')::uuid, (v ->> 'inicio')::date, (v ->> 'fim')::date, v ->> 'motivo', p_evento_id);
  END LOOP;

  FOR v IN SELECT * FROM jsonb_array_elements(coalesce(p_efeitos -> 'acoesFeitas', '[]'::jsonb)) LOOP
    PERFORM central.marcar_acao_do_campo((v ->> 'id')::uuid, p_fazenda_id, p_autor_id, p_dia);
  END LOOP;
  PERFORM central.projetar_visita_do_campo(p_evento_id, p_fazenda_id, p_autor_id, p_dia);
END
$$;

REVOKE ALL ON FUNCTION central.aplicar_efeitos_do_campo(uuid, uuid, uuid, date, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.aplicar_efeitos_do_campo(uuid, uuid, uuid, date, jsonb) TO service_role;
