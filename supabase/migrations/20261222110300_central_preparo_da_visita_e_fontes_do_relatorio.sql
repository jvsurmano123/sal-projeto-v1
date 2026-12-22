CREATE FUNCTION central.maxima_le_a_visita_da_fazenda(p_fazenda_id uuid) RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.role()) = 'service_role' THEN
    RETURN true;
  END IF;
  RETURN central.sessao_cumpre_o_segundo_fator() AND EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id AND u.tipo = 'maxima' AND u.ativo
    WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.fazenda_id = p_fazenda_id
      AND vf.papel_vinculo NOT IN ('usuario_fazenda', 'dono_cliente')
  );
END
$$;

REVOKE ALL ON FUNCTION central.maxima_le_a_visita_da_fazenda(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.maxima_le_a_visita_da_fazenda(uuid) TO authenticated, service_role;

CREATE FUNCTION central.nomes_para_o_relatorio(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT central.maxima_le_a_visita_da_fazenda(p_fazenda_id) THEN
    RAISE EXCEPTION 'central.nomes_para_o_relatorio: só a Máxima com vínculo na fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('usuarioId', u.id, 'nome', u.nome) ORDER BY u.nome, u.id)
    FROM central.usuario u
    WHERE u.id IN (
      SELECT a.responsavel_id FROM central.acao_do_plano a WHERE a.fazenda_id = p_fazenda_id
      UNION
      SELECT vi.consultor_id FROM central.visita vi WHERE vi.fazenda_id = p_fazenda_id
      UNION
      SELECT vf.usuario_id FROM central.vinculo_fazenda vf WHERE vf.fazenda_id = p_fazenda_id
    )), '[]'::jsonb);
END
$$;

REVOKE ALL ON FUNCTION central.nomes_para_o_relatorio(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.nomes_para_o_relatorio(uuid) TO authenticated, service_role;

CREATE FUNCTION central.roteiros_publicados() RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'versaoId', v.id,
    'numero', v.numero,
    'publicadoEm', v.publicado_em,
    'vigenteDesde', v.vigente_desde,
    'conteudo', d.conteudo
  ) ORDER BY v.numero), '[]'::jsonb)
  FROM central.padrao_versao v
  JOIN central.padrao_documento d ON d.padrao_versao_id = v.id AND d.padrao_tipo = v.tipo
  WHERE v.tipo = 'roteiro_visita' AND v.estado = 'publicada'
$$;

REVOKE ALL ON FUNCTION central.roteiros_publicados() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.roteiros_publicados() TO authenticated, service_role;

CREATE FUNCTION central.pastos_da_visita(p_fazenda_id uuid, p_roteiro jsonb) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome) ORDER BY p.nome, p.id), '[]'::jsonb)
  FROM central.pasto p
  WHERE p.fazenda_id = p_fazenda_id
    AND (
      p.ativo
      OR p.id::text IN (
        SELECT m.medida ->> 'pastoId'
        FROM jsonb_array_elements(coalesce(p_roteiro, '[]'::jsonb)) AS i(item)
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE WHEN jsonb_typeof(i.item -> 'medidas') = 'array' THEN i.item -> 'medidas' ELSE '[]'::jsonb END
        ) AS m(medida)
        WHERE m.medida ->> 'pastoId' IS NOT NULL
      )
    )
$$;

REVOKE ALL ON FUNCTION central.pastos_da_visita(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pastos_da_visita(uuid, jsonb) TO authenticated, service_role;

CREATE FUNCTION central.ultima_visita_entregue(p_fazenda_id uuid, p_antes_de timestamptz, p_exceto_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'visitaId', vi.id,
    'dia', vi.dia,
    'encerradaEm', vi.checkout_em,
    'entregueEm', e.entregue_em,
    'versao', dv.numero,
    'resumo', coalesce(e.relatorio ->> 'resumo', vi.relatorio),
    'checkinEm', vi.checkin_em,
    'roteiroVersaoId', vi.roteiro_versao_id,
    'roteiro', vi.roteiro
  )
  FROM central.visita vi
  JOIN central.documento d ON d.visita_id = vi.id AND d.tipo = 'relatorio_visita'
  JOIN central.documento_versao dv ON dv.documento_id = d.id
  JOIN central.entrega e ON e.documento_versao_id = dv.id
  WHERE vi.fazenda_id = p_fazenda_id
    AND vi.checkout_em IS NOT NULL
    AND (p_antes_de IS NULL OR vi.checkout_em < p_antes_de)
    AND vi.id IS DISTINCT FROM p_exceto_id
  ORDER BY vi.checkout_em DESC, vi.id DESC, dv.numero DESC, e.entregue_em DESC
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION central.ultima_visita_entregue(uuid, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ultima_visita_entregue(uuid, timestamptz, uuid) TO authenticated, service_role;

CREATE FUNCTION central.ultima_visita_concluida(p_fazenda_id uuid, p_antes_de timestamptz, p_exceto_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object('visitaId', vi.id, 'encerradaEm', vi.checkout_em)
  FROM central.visita vi
  WHERE vi.fazenda_id = p_fazenda_id
    AND vi.situacao = 'concluida'
    AND vi.checkout_em IS NOT NULL
    AND (p_antes_de IS NULL OR vi.checkout_em < p_antes_de)
    AND vi.id IS DISTINCT FROM p_exceto_id
  ORDER BY vi.checkout_em DESC, vi.id DESC
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION central.ultima_visita_concluida(uuid, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ultima_visita_concluida(uuid, timestamptz, uuid) TO authenticated, service_role;

CREATE FUNCTION central.preparo_da_visita(p_fazenda_id uuid, p_visita_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_antes_de timestamptz;
  v_ultima jsonb;
  v_nomes jsonb;
BEGIN
  IF NOT central.maxima_le_a_visita_da_fazenda(p_fazenda_id) THEN
    RAISE EXCEPTION 'central.preparo_da_visita: só a Máxima com vínculo na fazenda lê o preparo'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT coalesce(vi.checkout_em, vi.checkin_em) INTO v_antes_de
  FROM central.visita vi
  WHERE vi.id = p_visita_id AND vi.fazenda_id = p_fazenda_id;
  v_ultima := central.ultima_visita_entregue(p_fazenda_id, v_antes_de, p_visita_id);
  v_nomes := central.nomes_para_o_relatorio(p_fazenda_id);

  RETURN jsonb_build_object(
    'fazendaId', p_fazenda_id,
    'geradoEm', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'ultima', v_ultima,
    'anterior', central.ultima_visita_concluida(p_fazenda_id, v_antes_de, p_visita_id),
    'acoes', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id,
        'titulo', a.titulo,
        'detalhe', a.detalhe,
        'prazo', a.prazo,
        'responsavelId', a.responsavel_id,
        'responsavel', coalesce(n.nome, ''),
        'situacao', a.situacao,
        'motivo', a.motivo,
        'feitaEm', a.feita_em,
        'validadaEm', a.validada_em
      ) ORDER BY a.prazo, a.id)
      FROM central.acao_do_plano a
      LEFT JOIN jsonb_to_recordset(v_nomes) AS n("usuarioId" uuid, nome text) ON n."usuarioId" = a.responsavel_id
      WHERE a.fazenda_id = p_fazenda_id AND a.situacao <> 'cancelada'), '[]'::jsonb),
    'alertas', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', al.id,
        'titulo', al.titulo,
        'detalhe', al.detalhe,
        'gravidade', al.gravidade,
        'abertoEm', al.aberto_em
      ) ORDER BY al.aberto_em, al.id)
      FROM central.alerta_da_fazenda al
      WHERE al.fazenda_id = p_fazenda_id AND al.situacao = 'aberto'), '[]'::jsonb),
    'pastos', central.pastos_da_visita(p_fazenda_id, v_ultima -> 'roteiro'),
    'roteiros', central.roteiros_publicados()
  );
END
$$;

REVOKE ALL ON FUNCTION central.preparo_da_visita(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.preparo_da_visita(uuid, uuid) TO authenticated, service_role;

CREATE FUNCTION central.fontes_do_relatorio_da_visita(p_visita_id uuid) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_visita central.visita;
BEGIN
  SELECT * INTO v_visita FROM central.visita vi WHERE vi.id = p_visita_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF NOT central.maxima_le_a_visita_da_fazenda(v_visita.fazenda_id) THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'visita', to_jsonb(v_visita),
    'relatorio', (SELECT to_jsonb(r) FROM central.relatorio_da_visita r WHERE r.visita_id = p_visita_id),
    'fotos', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', ef.id,
        'eventoId', e.id,
        'tipoDoEvento', e.tipo,
        'itemId', e.payload ->> 'itemId',
        'caminho', ef.caminho
      ) ORDER BY ef.tirada_em, ef.id)
      FROM central.evento_foto ef
      JOIN central.evento e ON e.id = ef.evento_id AND e.fazenda_id = ef.fazenda_id
      WHERE ef.fazenda_id = v_visita.fazenda_id AND e.situacao = 'aceito'
        AND e.payload ->> 'visitaId' = p_visita_id::text), '[]'::jsonb),
    'acoes', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id,
        'titulo', a.titulo,
        'prazo', a.prazo,
        'responsavelId', a.responsavel_id,
        'situacao', a.situacao,
        'origem', a.origem,
        'origemId', a.origem_id,
        'validadaEm', a.validada_em,
        'criadaEm', a.criado_em
      ) ORDER BY a.prazo, a.id)
      FROM central.acao_do_plano a
      WHERE a.fazenda_id = v_visita.fazenda_id), '[]'::jsonb),
    'pastos', central.pastos_da_visita(v_visita.fazenda_id, v_visita.roteiro),
    'nomes', central.nomes_para_o_relatorio(v_visita.fazenda_id),
    'ultimaEntregue', central.ultima_visita_entregue(v_visita.fazenda_id,
      coalesce(v_visita.checkout_em, v_visita.checkin_em), p_visita_id)
      - ARRAY['resumo', 'checkinEm', 'roteiroVersaoId', 'roteiro'],
    'anterior', central.ultima_visita_concluida(v_visita.fazenda_id,
      coalesce(v_visita.checkout_em, v_visita.checkin_em), p_visita_id),
    'roteiros', central.roteiros_publicados(),
    'entregas', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'entregaId', e.id,
        'visitaId', d.visita_id,
        'versao', dv.numero,
        'entregueEm', e.entregue_em,
        'caminho', e.arquivo_caminho,
        'relatorio', e.relatorio
      ) ORDER BY dv.numero DESC, e.entregue_em DESC, e.id)
      FROM central.documento d
      JOIN central.documento_versao dv ON dv.documento_id = d.id
      JOIN central.entrega e ON e.documento_versao_id = dv.id
      WHERE d.visita_id = p_visita_id), '[]'::jsonb)
  );
END
$$;

REVOKE ALL ON FUNCTION central.fontes_do_relatorio_da_visita(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.fontes_do_relatorio_da_visita(uuid) TO authenticated, service_role;

CREATE FUNCTION central.roteiro_sem_medida(p_conteudo jsonb) RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE WHEN jsonb_typeof(p_conteudo -> 'secoes') = 'array' THEN jsonb_set(p_conteudo, '{secoes}', coalesce((
    SELECT jsonb_agg(CASE WHEN jsonb_typeof(s.secao -> 'itens') = 'array' THEN jsonb_set(s.secao, '{itens}', coalesce((
      SELECT jsonb_agg(i.item - 'medida' ORDER BY i.ordem)
      FROM jsonb_array_elements(s.secao -> 'itens') WITH ORDINALITY AS i(item, ordem)
    ), '[]'::jsonb)) ELSE s.secao END ORDER BY s.ordem)
    FROM jsonb_array_elements(p_conteudo -> 'secoes') WITH ORDINALITY AS s(secao, ordem)
  ), '[]'::jsonb)) ELSE p_conteudo END
$$;

REVOKE ALL ON FUNCTION central.roteiro_sem_medida(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.roteiro_sem_medida(jsonb) TO authenticated, service_role;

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
      SELECT central.roteiro_sem_medida(d.conteudo)
      FROM central.padrao_documento d
      JOIN central.padrao_versao v ON v.id = d.padrao_versao_id
      WHERE d.padrao_tipo = 'roteiro_visita' AND v.estado = 'publicada'
        AND v.numero = central.padrao_vigente_numero('roteiro_visita')
      LIMIT 1), '{"tipo": "roteiro_visita", "tiposDeResposta": [], "secoes": []}'::jsonb),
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
