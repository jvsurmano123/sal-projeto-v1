ALTER TABLE central.evento DROP CONSTRAINT evento_tipo_ck;

ALTER TABLE central.evento ADD CONSTRAINT evento_tipo_ck CHECK (
  tipo IN (
    'lote_criado', 'compra', 'venda', 'abate', 'transferencia', 'transferencia_fazenda', 'nascimento',
    'morte', 'desmama', 'mudanca_categoria', 'pesagem', 'cocho_configurado', 'distribuicao', 'batida',
    'estoque_entrada', 'estoque_baixa', 'estoque_ajuste', 'aplicacao_sanitaria', 'trato_executado',
    'avaliacao_pasto', 'chuva', 'vedacao', 'lote_encerrado', 'contagem_ajustada', 'correcao', 'anulacao',
    'acao_feita', 'acao_comentada', 'pop_lido',
    'visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final', 'visita_encerrada', 'acao_gerada'
  )
);

CREATE FUNCTION central.pessoa_ativa_na_fazenda(p_usuario_id uuid, p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id AND u.ativo
    LEFT JOIN central.usuario_fazenda uf ON uf.usuario_id = vf.usuario_id AND uf.fazenda_id = vf.fazenda_id
    WHERE vf.usuario_id = p_usuario_id AND vf.fazenda_id = p_fazenda_id
      AND (vf.papel_vinculo <> 'usuario_fazenda' OR uf.ativo)
  )
$$;

REVOKE ALL ON FUNCTION central.pessoa_ativa_na_fazenda(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pessoa_ativa_na_fazenda(uuid, uuid) TO service_role;

CREATE FUNCTION central.pessoas_ativas_para_o_consultor(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = (SELECT auth.uid()) AND u.tipo = 'maxima' AND u.ativo)
    OR NOT EXISTS (SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.fazenda_id = p_fazenda_id)
    OR NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.pessoas_ativas_para_o_consultor: só a Máxima com vínculo na fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('usuarioId', p.id, 'nome', p.nome, 'papel', p.papel) ORDER BY p.nome)
    FROM (
      SELECT DISTINCT ON (u.id) u.id, u.nome, coalesce(uf.perfil, vf.papel_vinculo) AS papel
      FROM central.vinculo_fazenda vf
      JOIN central.usuario u ON u.id = vf.usuario_id AND u.ativo
      LEFT JOIN central.usuario_fazenda uf ON uf.usuario_id = vf.usuario_id AND uf.fazenda_id = vf.fazenda_id
      WHERE vf.fazenda_id = p_fazenda_id AND central.pessoa_ativa_na_fazenda(u.id, p_fazenda_id)
      ORDER BY u.id, (vf.papel_vinculo = 'usuario_fazenda') DESC
    ) p), '[]'::jsonb);
END
$$;

REVOKE ALL ON FUNCTION central.pessoas_ativas_para_o_consultor(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pessoas_ativas_para_o_consultor(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION central.pacote_do_consultor(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_fuso text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = (SELECT auth.uid()) AND u.tipo = 'maxima' AND u.ativo)
    OR NOT EXISTS (SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.fazenda_id = p_fazenda_id) THEN
    RAISE EXCEPTION 'central.pacote_do_consultor: só a Máxima com vínculo na fazenda lê este pacote'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = p_fazenda_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.pacote_do_consultor: fazenda % não encontrada', p_fazenda_id
      USING ERRCODE = 'no_data_found';
  END IF;

  RETURN jsonb_build_object(
    'roteiro', coalesce((
      SELECT d.conteudo
      FROM central.padrao_documento d
      JOIN central.padrao_versao v ON v.id = d.padrao_versao_id
      WHERE d.padrao_tipo = 'roteiro_visita' AND v.estado = 'publicada'
        AND v.numero = central.padrao_vigente_numero('roteiro_visita')
      LIMIT 1), '{}'::jsonb),
    'agenda', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', vi.id, 'dia', vi.dia, 'hora', vi.hora,
        'objetivo', vi.objetivo, 'situacao', vi.situacao) ORDER BY vi.dia, vi.hora)
      FROM central.visita vi
      WHERE vi.fazenda_id = p_fazenda_id AND vi.consultor_id = (SELECT auth.uid())), '[]'::jsonb),
    'acoes', coalesce((
      SELECT jsonb_agg(x ORDER BY x ->> 'prazo')
      FROM jsonb_array_elements(central.acoes_do_campo(p_fazenda_id, v_fuso)) x
      WHERE x ->> 'responsavelId' = (SELECT auth.uid())::text), '[]'::jsonb),
    'pessoas', central.pessoas_ativas_para_o_consultor(p_fazenda_id)
  );
END
$$;

REVOKE ALL ON FUNCTION central.pacote_do_consultor(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pacote_do_consultor(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION central.pendencia_da_visita(p_evento_id uuid, p_fazenda_id uuid, p_autor_id uuid) RETURNS text
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_tipo text;
  v_payload jsonb;
  v_visita_id uuid;
  v_situacao text;
  v_checkin timestamptz;
  v_km_inicial numeric;
  v_km_final numeric;
  v_km numeric;
BEGIN
  SELECT e.tipo, e.payload INTO v_tipo, v_payload
  FROM central.evento e
  WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v_tipo NOT IN ('roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final', 'visita_encerrada',
    'acao_gerada') THEN
    RETURN NULL;
  END IF;

  v_visita_id := (v_payload ->> 'visitaId')::uuid;

  SELECT vi.situacao, vi.checkin_em, vi.km_inicial, vi.km_final
  INTO v_situacao, v_checkin, v_km_inicial, v_km_final
  FROM central.visita vi
  WHERE vi.id = v_visita_id AND vi.fazenda_id = p_fazenda_id AND vi.consultor_id = p_autor_id;

  IF NOT FOUND THEN
    RETURN CASE v_tipo
      WHEN 'roteiro_item' THEN 'roteiro_sem_visita'
      WHEN 'observacao' THEN 'observacao_sem_visita'
      WHEN 'odometro_inicial' THEN 'odometro_inicial_sem_checkin'
      WHEN 'odometro_final' THEN 'odometro_final_antes_do_inicial'
      WHEN 'acao_gerada' THEN 'acao_sem_visita'
      ELSE 'visita_encerrada_sem_km_final'
    END;
  END IF;

  IF v_tipo = 'acao_gerada' THEN
    IF EXISTS (SELECT 1 FROM central.acao_do_plano a WHERE a.id = (v_payload ->> 'acaoId')::uuid) THEN
      RETURN 'acao_ja_existe';
    END IF;
    IF NOT central.pessoa_ativa_na_fazenda((v_payload ->> 'responsavelId')::uuid, p_fazenda_id) THEN
      RETURN 'acao_responsavel_fora_da_fazenda';
    END IF;
    RETURN NULL;
  END IF;

  IF v_tipo = 'odometro_inicial' THEN
    IF v_checkin IS NULL THEN RETURN 'odometro_inicial_sem_checkin'; END IF;
    IF v_situacao <> 'agendada' THEN RETURN 'odometro_inicial_repetido'; END IF;
    RETURN NULL;
  END IF;

  IF v_tipo = 'odometro_final' THEN
    IF v_situacao = 'concluida' THEN RETURN 'odometro_final_apos_encerrar'; END IF;
    IF v_situacao = 'cancelada' THEN RETURN 'odometro_final_cancelada'; END IF;
    v_km := (v_payload ->> 'km')::numeric;
    IF v_km_inicial IS NULL OR v_km < v_km_inicial THEN RETURN 'odometro_final_antes_do_inicial'; END IF;
    RETURN NULL;
  END IF;

  IF v_tipo = 'visita_encerrada' THEN
    IF v_situacao = 'cancelada' THEN RETURN 'visita_encerrada_cancelada'; END IF;
    IF v_checkin IS NULL THEN RETURN 'visita_encerrada_sem_checkin'; END IF;
    IF v_km_inicial IS NULL OR v_km_final IS NULL THEN RETURN 'visita_encerrada_sem_km_final'; END IF;
    IF v_situacao = 'concluida' THEN RETURN 'visita_encerrada_repetida'; END IF;
    RETURN NULL;
  END IF;

  RETURN NULL;
END
$$;

REVOKE ALL ON FUNCTION central.pendencia_da_visita(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pendencia_da_visita(uuid, uuid, uuid) TO service_role;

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
BEGIN
  SELECT e.tipo, e.payload INTO v_tipo, v_payload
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
    IF NOT EXISTS (
      SELECT 1 FROM central.visita vi
      WHERE vi.id = v_visita_id AND vi.fazenda_id = p_fazenda_id AND vi.consultor_id = p_autor_id
    ) THEN
      INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro,
        km_inicial, checkin_em, relatorio)
      VALUES (v_visita_id, p_fazenda_id, 1, p_autor_id, p_dia, v_payload ->> 'hora', v_payload ->> 'objetivo',
        CASE WHEN v_payload ? 'kmInicial' THEN 'em_andamento' ELSE 'agendada' END, '[]'::jsonb,
        NULLIF(v_payload ->> 'kmInicial', '')::numeric, (v_payload ->> 'em')::timestamptz, '');
    ELSE
      UPDATE central.visita SET checkin_em = (v_payload ->> 'em')::timestamptz,
        km_inicial = coalesce(NULLIF(v_payload ->> 'kmInicial', '')::numeric, km_inicial),
        situacao = CASE WHEN v_payload ? 'kmInicial' AND situacao = 'agendada' THEN 'em_andamento' ELSE situacao END,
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
      'fotoRef', v_payload -> 'fotoRef', 'em', v_payload ->> 'em')), versao = versao + 1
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
  IF v_evento.tipo IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final',
    'visita_encerrada', 'acao_gerada')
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

REVOKE ALL ON FUNCTION central.decidir_lancamento_do_campo(uuid, uuid, uuid, text, text, text[], jsonb, bigint, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.decidir_lancamento_do_campo(uuid, uuid, uuid, text, text, text[], jsonb, bigint, timestamptz) TO service_role;
