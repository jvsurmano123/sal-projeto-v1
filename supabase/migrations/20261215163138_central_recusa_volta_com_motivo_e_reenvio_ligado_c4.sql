CREATE OR REPLACE FUNCTION central.pacote_do_campo(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'fazendaId', f.id,
    'nome', f.nome,
    'fuso', f.fuso,
    'geradoEm', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'sequencia', coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = f.id), 0),
    'versoes', coalesce((SELECT jsonb_object_agg(v.agregado, v.versao) FROM (
      SELECT a.agregado, max(a.versao) AS versao FROM central.evento_agregado a WHERE a.fazenda_id = f.id GROUP BY a.agregado
    ) v), '{}'::jsonb),
    'retiros', coalesce((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'nome', r.nome) ORDER BY r.nome)
      FROM central.retiro r WHERE r.fazenda_id = f.id AND r.ativo), '[]'::jsonb),
    'pastos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'retiroId', p.retiro_id,
        'areaHa', p.area_oficial_ha) ORDER BY p.nome)
      FROM central.pasto p WHERE p.fazenda_id = f.id AND p.ativo), '[]'::jsonb),
    'currais', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'retiroId', c.retiro_id,
        'sistemaDeTerminacaoId', c.sistema_de_terminacao_id) ORDER BY c.nome)
      FROM central.curral c WHERE c.fazenda_id = f.id AND c.ativo), '[]'::jsonb),
    'sistemasDeTerminacao', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome) ORDER BY s.nome)
      FROM central.sistema_de_terminacao s WHERE s.fazenda_id = f.id AND s.ativo), '[]'::jsonb),
    'capatazes', coalesce((SELECT jsonb_agg(jsonb_build_object('usuarioId', uf.usuario_id, 'retiros', to_jsonb(uf.retiros))
        ORDER BY uf.usuario_id)
      FROM central.usuario_fazenda uf WHERE uf.fazenda_id = f.id AND uf.perfil = 'capataz' AND uf.ativo), '[]'::jsonb),
    'vedacoes', coalesce((SELECT jsonb_agg(jsonb_build_object('pastoId', v.pasto_id, 'inicio', v.inicio, 'fim', v.fim,
        'motivo', v.motivo, 'realizadoEm', v.realizado_em) ORDER BY v.inicio)
      FROM central.periodo_vedacao v WHERE v.fazenda_id = f.id AND v.ativo), '[]'::jsonb),
    'vedacoesPlanejadas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', vp.id, 'pastoId', vp.pasto_id,
        'inicio', vp.inicio, 'fim', vp.fim, 'motivo', vp.motivo) ORDER BY vp.inicio, vp.id)
      FROM central.vedacao_planejada vp
      WHERE vp.fazenda_id = f.id AND vp.ativo AND vp.fim >= (now() AT TIME ZONE f.fuso)::date - 62), '[]'::jsonb),
    'cochos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'pastoId', c.pasto_id,
        'principal', c.principal) ORDER BY c.nome)
      FROM central.cocho c WHERE c.fazenda_id = f.id AND c.ativo), '[]'::jsonb),
    'cochosDosLotes', coalesce((SELECT jsonb_agg(jsonb_build_object('loteId', lc.lote_id, 'cochoId', lc.cocho_id,
        'suplementoId', lc.suplemento_id, 'categorias', to_jsonb(lc.categorias_atendidas)) ORDER BY lc.cocho_id)
      FROM central.lote_cocho lc WHERE lc.fazenda_id = f.id AND lc.ativo), '[]'::jsonb),
    'categorias', coalesce((SELECT jsonb_agg(jsonb_build_object('id', k.id, 'codigo', k.codigo, 'nome', k.nome, 'sexo', k.sexo,
        'idadeMinima', k.idade_minima_meses, 'idadeMaxima', k.idade_maxima_meses, 'ordem', k.ordem) ORDER BY k.ordem)
      FROM central.categoria_animal k JOIN central.padrao_versao v ON v.id = k.padrao_versao_id
      WHERE v.tipo = 'categorias' AND v.estado = 'publicada'
        AND v.numero = central.padrao_vigente_numero('categorias') AND NOT k.tecnica), '[]'::jsonb),
    'racas', coalesce((SELECT jsonb_agg(x.raca ORDER BY x.ordem, x.nome) FROM (
      SELECT jsonb_build_object('id', r.id, 'nome', r.nome, 'daFazenda', false) AS raca, r.ordem, r.nome
      FROM central.raca r JOIN central.padrao_versao v ON v.id = r.padrao_versao_id
      WHERE v.tipo = 'racas' AND v.estado = 'publicada'
        AND v.numero = central.padrao_vigente_numero('racas')
      UNION ALL
      SELECT jsonb_build_object('id', rf.id, 'nome', rf.nome, 'daFazenda', true), 1000, rf.nome
      FROM central.raca_fazenda rf WHERE rf.fazenda_id = f.id AND rf.ativo
    ) x), '[]'::jsonb),
    'causasDeMorte', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'grupo', c.grupo,
        'exigeDescricao', c.exige_descricao) ORDER BY c.ordem)
      FROM central.causa_morte c JOIN central.padrao_versao v ON v.id = c.padrao_versao_id
      WHERE v.tipo = 'causas_morte' AND v.estado = 'publicada'
        AND v.numero = central.padrao_vigente_numero('causas_morte')), '[]'::jsonb),
    'lotes', coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'codigo', l.codigo, 'nome', l.nome,
        'pastoId', CASE WHEN l.local_tipo = 'pasto' THEN l.local_id END, 'ativo', l.situacao = 'ativo',
        'composicao', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'categoriaId', c.categoria_id, 'sexo', c.sexo,
            'era', c.era, 'racaId', c.raca_id, 'racaFazendaId', c.raca_fazenda_id, 'cabecas', c.cabecas,
            'pesoMedioKg', c.peso_medio_kg, 'pesoDia', c.peso_data, 'pesoEstimado', c.peso_estimado) ORDER BY c.era, c.id)
          FROM central.lote_composicao c WHERE c.lote_id = l.id AND c.cabecas > 0), '[]'::jsonb)) ORDER BY l.codigo)
      FROM central.lote l WHERE l.fazenda_id = f.id AND l.situacao = 'ativo'), '[]'::jsonb),
    'suplementos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'tipo', s.tipo,
        'pesoDoSacoKg', (SELECT e.peso_kg FROM central.embalagem e WHERE e.suplemento_id = s.id AND e.ativo ORDER BY e.criado_em, e.id LIMIT 1),
        'sacos', (SELECT sd.sacos FROM central.estoque_saldo sd WHERE sd.suplemento_id = s.id)) ORDER BY s.nome)
      FROM central.suplemento s WHERE s.fazenda_id = f.id AND s.ativo), '[]'::jsonb),
    'formulas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', fv.id, 'suplementoId', fo.suplemento_id, 'numero', fv.numero,
        'vigenteDesde', fv.vigente_desde, 'motivo', fv.motivo,
        'ingredientes', coalesce((SELECT jsonb_agg(jsonb_build_object('insumoId', fi.insumo_fazenda_id, 'inclusao', fi.inclusao)
            ORDER BY fi.inclusao DESC)
          FROM central.formula_ingrediente fi WHERE fi.formula_versao_id = fv.id), '[]'::jsonb)) ORDER BY fo.suplemento_id, fv.numero)
      FROM central.formula_versao fv JOIN central.formula fo ON fo.id = fv.formula_id WHERE fo.fazenda_id = f.id), '[]'::jsonb),
    'pan', central.pan_do_pacote(f.id),
    'insumos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'tipo', i.tipo,
        'quilos', coalesce((SELECT sd.quilos FROM central.estoque_saldo sd WHERE sd.insumo_fazenda_id = i.id), 0)) ORDER BY i.nome)
      FROM central.insumo_fazenda i WHERE i.fazenda_id = f.id AND i.ativo), '[]'::jsonb),
    'embalagens', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'insumoId', i.id, 'nome', e.nome, 'quilos', e.quilos) ORDER BY e.quilos)
      FROM central.insumo_embalagem e
      JOIN central.insumo_fazenda i ON i.fazenda_id = f.id
        AND (e.insumo_fazenda_id = i.id OR (e.insumo_catalogo_id IS NOT NULL AND e.insumo_catalogo_id = i.insumo_catalogo_id))
      WHERE e.ativo AND i.ativo), '[]'::jsonb),
    'camadas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'suplementoId', c.suplemento_id,
        'formulaVersaoId', c.formula_versao_id, 'batidaEventoId', c.batida_evento_id, 'produzidaEm', c.produzida_em,
        'sacosProduzidos', c.sacos_produzidos, 'sacosRestantes', c.sacos_restantes) ORDER BY c.produzida_em, c.criado_em, c.id)
      FROM central.estoque_camada c WHERE c.fazenda_id = f.id AND c.sacos_restantes > 0), '[]'::jsonb),
    'calendarioSanitario', coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'ano', i.ano, 'categoriaId', i.categoria_id,
        'mes', i.mes, 'produtoId', i.produto_id, 'dose', i.dose, 'unidade', i.unidade_dose, 'obrigatorio', i.obrigatorio) ORDER BY i.mes, i.id)
      FROM central.calendario_sanitario_item_vigente i WHERE i.fazenda_id = f.id), '[]'::jsonb),
    'tratos', coalesce((SELECT jsonb_agg(jsonb_build_object('operacaoId', t.operacao_id, 'ano', t.ano, 'mes', t.mes, 'nome', t.nome,
        'insumoId', t.insumo_id, 'doseKgHa', t.dose_kg_ha, 'pastoId', t.pasto_id, 'areaHa', t.area_ha) ORDER BY t.mes, t.nome, t.pasto_id)
      FROM central.trato_operacao_vigente t WHERE t.fazenda_id = f.id), '[]'::jsonb),
    'pluviometros', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'retiroId', p.retiro_id) ORDER BY p.nome)
      FROM central.pluviometro p WHERE p.fazenda_id = f.id AND p.ativo), '[]'::jsonb),
    'acoes', central.acoes_do_campo(f.id, f.fuso),
    'eventos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'tipo', e.tipo, 'diaFato', e.dia_fato,
        'registradoEm', e.registrado_em, 'sincronizadoEm', e.sincronizado_em, 'autorId', e.autor_id, 'situacao', e.situacao,
        'corrigeEventoId', e.corrige_evento_id,
        'motivo', (SELECT a.motivo FROM central.evento_aprovacao a
          WHERE a.evento_id = e.id AND a.fazenda_id = e.fazenda_id AND a.decisao = 'rejeitado'
          ORDER BY a.decidido_em DESC LIMIT 1),
        'payload', CASE WHEN e.tipo = 'distribuicao' THEN coalesce(
          (SELECT c.payload - 'corrigeLancamentoId' FROM central.evento c
           WHERE c.corrige_evento_id = e.id AND c.fazenda_id = e.fazenda_id AND c.tipo = 'correcao' AND c.situacao = 'aceito'
           ORDER BY c.sincronizado_em DESC, c.id DESC
           LIMIT 1),
          (SELECT a.payload_ajustado FROM central.evento_aprovacao a
           WHERE a.evento_id = e.id AND a.fazenda_id = e.fazenda_id AND a.decisao = 'ajustado'),
          (SELECT r.payload_ajustado FROM central.evento_revisao r
           WHERE r.evento_id = e.id AND r.fazenda_id = e.fazenda_id AND r.resolucao = 'ajustado'),
          e.payload) ELSE e.payload END,
        'correcoes', coalesce((SELECT jsonb_agg(c.id ORDER BY c.sincronizado_em, c.id) FROM central.evento c
          WHERE c.corrige_evento_id = e.id AND c.fazenda_id = e.fazenda_id AND c.tipo = 'correcao' AND c.situacao = 'aceito'),
          '[]'::jsonb)) ORDER BY e.registrado_em, e.id)
      FROM central.evento e
      WHERE e.fazenda_id = f.id
        AND (e.dia_fato >= (now() AT TIME ZONE f.fuso)::date - 62 OR e.situacao IN ('em_revisao', 'aguardando_aprovacao'))
        AND e.tipo NOT IN ('lote_criado', 'cocho_configurado', 'correcao')), '[]'::jsonb),
    'pessoas', central.pessoas_do_pacote_do_campo(f.id)
  )
  FROM central.fazenda f
  WHERE f.id = p_fazenda_id
$$;

CREATE OR REPLACE FUNCTION central.gravar_lancamento_do_campo_em_nome(
  p_evento jsonb, p_autor_id uuid, p_sessao_id uuid, p_aparelho_id text, p_decisao text, p_detalhe jsonb, p_agregados text[],
  p_efeitos jsonb, p_segredo_hash text, p_sequencia bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_id uuid := (p_evento ->> 'id')::uuid;
  v_fazenda uuid := (p_evento ->> 'fazendaId')::uuid;
  v_registrado_em timestamptz := (p_evento ->> 'registradoEm')::timestamptz;
  v_dia date := (p_evento ->> 'diaFato')::date;
  v_existente central.evento;
  v_decisao text := p_decisao;
  v_motivo text := 'invalido_no_servidor';
  v_detalhe jsonb := coalesce(p_detalhe, '{}'::jsonb);
  v_conflitos jsonb;
  v_fuso text;
  v_autor_ativo boolean;
  v_autor_desativado boolean := false;
  v_vinculo_desativado boolean := false;
  v_sessao_desativada boolean := false;
  v_desativado_em timestamptz;
  v_autor_declarado uuid;
  v_declarado_gravado uuid;
  v_tipo text := p_evento ->> 'tipo';
  v_corrige_texto text := p_evento -> 'payload' ->> 'corrigeLancamentoId';
  v_corrige uuid;
  v_reenvia uuid := (p_evento ->> 'corrigeEventoId')::uuid;
  v_original central.evento;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || v_fazenda::text, 0));

  v_autor_declarado := coalesce(nullif(v_detalhe ->> 'autor_declarado', '')::uuid, p_autor_id);

  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = p_sessao_id AND vf.fazenda_id = v_fazenda
  ) THEN
    IF EXISTS (
      SELECT 1 FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = p_sessao_id AND uf.fazenda_id = v_fazenda AND NOT uf.ativo
    ) THEN
      v_vinculo_desativado := true;
      v_sessao_desativada := true;
      v_decisao := 'em_revisao';
      v_motivo := 'vinculo_desativado';
      v_detalhe := v_detalhe || jsonb_build_object('motivo', 'vinculo_desativado', 'autor_declarado', v_autor_declarado);
    ELSE
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'autor_de_outra_fazenda');
    END IF;
  END IF;

  SELECT * INTO v_existente FROM central.evento WHERE id = v_id;
  IF FOUND THEN
    IF v_existente.fazenda_id <> v_fazenda
      OR (v_existente.tipo <> (p_evento ->> 'tipo')
        AND NOT (v_existente.tipo = 'correcao' AND v_tipo = 'distribuicao' AND v_corrige_texto IS NOT NULL))
      OR v_existente.payload IS DISTINCT FROM (p_evento -> 'payload') THEN
      RAISE EXCEPTION 'central.evento: a chave % já gravou outro conteúdo (ENG-090)', v_id USING ERRCODE = 'unique_violation';
    END IF;
    SELECT coalesce(
      (SELECT (er.detalhe ->> 'autor_declarado')::uuid
       FROM central.evento_revisao er
       WHERE er.evento_id = v_existente.id
       ORDER BY er.criado_em DESC
       LIMIT 1),
      v_existente.autor_id
    ) INTO v_declarado_gravado;
    IF v_autor_declarado IS DISTINCT FROM v_declarado_gravado THEN
      RAISE EXCEPTION 'central.evento: a chave % já gravou outro conteúdo (ENG-090)', v_id USING ERRCODE = 'unique_violation';
    END IF;
    RETURN jsonb_build_object('situacao', v_existente.situacao, 'repetido', true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = v_autor_declarado AND vf.fazenda_id = v_fazenda
  ) THEN
    IF EXISTS (
      SELECT 1 FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = v_autor_declarado AND uf.fazenda_id = v_fazenda AND NOT uf.ativo
    ) THEN
      v_vinculo_desativado := true;
      v_decisao := 'em_revisao';
      v_motivo := 'vinculo_desativado';
      v_detalhe := v_detalhe || jsonb_build_object('motivo', 'vinculo_desativado', 'autor_declarado', v_autor_declarado);
    ELSE
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'autor_de_outra_fazenda');
    END IF;
  END IF;

  IF v_sessao_desativada AND p_autor_id IS DISTINCT FROM p_sessao_id THEN
    RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'sem_vinculo_com_a_fazenda');
  END IF;

  IF p_autor_id IS DISTINCT FROM p_sessao_id THEN
    IF NOT (
      coalesce(p_segredo_hash, '') <> ''
      AND EXISTS (
        SELECT 1
        FROM central.aparelho_da_pessoa a
        JOIN central.aparelho_da_pessoa s
          ON s.aparelho_id = a.aparelho_id AND s.usuario_id = p_sessao_id AND s.fazenda_id = a.fazenda_id
        WHERE a.aparelho_id = p_aparelho_id AND a.usuario_id = p_autor_id AND a.fazenda_id = v_fazenda
          AND a.registrado_em < v_registrado_em
          AND a.segredo_hash = p_segredo_hash
          AND s.segredo_hash = p_segredo_hash
      )
    ) THEN
      IF v_vinculo_desativado THEN
        v_autor_declarado := p_autor_id;
        p_autor_id := p_sessao_id;
        v_decisao := 'em_revisao';
        v_motivo := 'vinculo_desativado';
        v_detalhe := v_detalhe || jsonb_build_object('motivo', 'vinculo_desativado', 'autor_declarado', v_autor_declarado);
      ELSE
        SELECT u.ativo INTO v_autor_ativo FROM central.usuario u WHERE u.id = p_autor_id;
        IF v_autor_ativo IS FALSE THEN
          v_autor_declarado := p_autor_id;
          p_autor_id := p_sessao_id;
          v_decisao := 'em_revisao';
          v_detalhe := v_detalhe || jsonb_build_object('motivo', 'autor_desativado', 'autor_declarado', v_autor_declarado);
          v_autor_desativado := true;
        ELSE
          RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'autor_fora_do_aparelho');
        END IF;
      END IF;
    END IF;
  END IF;

  SELECT u.ativo INTO v_autor_ativo FROM central.usuario u WHERE u.id = p_autor_id;
  IF v_vinculo_desativado THEN
    SELECT max(a.em) INTO v_desativado_em
    FROM central.auditoria a
    JOIN central.usuario_fazenda uf ON uf.id = a.registro_id
    WHERE a.tabela = 'usuario_fazenda'
      AND uf.usuario_id = v_autor_declarado
      AND uf.fazenda_id = v_fazenda
      AND a.depois ->> 'ativo' = 'false';
    IF v_desativado_em IS NULL OR v_registrado_em >= v_desativado_em THEN
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'lancamento_apos_desativacao');
    END IF;
    SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = v_fazenda;
    IF v_fuso IS NULL OR NOT central.lancamento_na_janela_do_campo(v_fuso, v_dia, v_registrado_em) THEN
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'fora_da_janela_do_campo');
    END IF;
  ELSIF v_autor_ativo IS DISTINCT FROM true THEN
    v_decisao := 'em_revisao';
    v_motivo := 'invalido_no_servidor';
    v_detalhe := v_detalhe || jsonb_build_object('motivo', 'autor_desativado', 'autor_declarado', p_autor_id);
    v_autor_desativado := true;
  ELSIF NOT v_autor_desativado THEN
    SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = v_fazenda;
    IF v_fuso IS NULL OR NOT central.lancamento_na_janela_do_campo(v_fuso, v_dia, v_registrado_em) THEN
      RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'fora_da_janela_do_campo');
    END IF;
  END IF;

  IF coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = v_fazenda), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer', 'repetido', false);
  END IF;

  SELECT jsonb_agg(DISTINCT x.agregado) INTO v_conflitos
  FROM central.evento_agregado x
  WHERE NOT v_autor_desativado AND NOT v_vinculo_desativado
    AND x.fazenda_id = v_fazenda AND x.agregado = ANY (p_agregados)
    AND x.versao > coalesce((p_evento -> 'versoesConhecidas' ->> x.agregado)::integer, 0)
    AND x.aparelho_id IS DISTINCT FROM p_aparelho_id;
  IF v_conflitos IS NOT NULL THEN
    v_decisao := 'em_revisao';
    v_motivo := 'conflito_versao';
    v_detalhe := v_detalhe || jsonb_build_object('agregados', v_conflitos);
  END IF;

  IF v_tipo = 'distribuicao' AND v_corrige_texto IS NOT NULL THEN
    v_corrige := CASE
      WHEN v_corrige_texto ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN v_corrige_texto::uuid
    END;
    IF v_corrige IS NOT NULL AND EXISTS (
      SELECT 1 FROM central.evento a
      WHERE a.id = v_corrige AND a.fazenda_id = v_fazenda AND a.tipo = 'distribuicao' AND a.dia_fato = v_dia
        AND a.situacao = 'aceito'
        AND a.payload ->> 'cochoId' = p_evento -> 'payload' ->> 'cochoId'
        AND a.payload ->> 'suplementoId' = p_evento -> 'payload' ->> 'suplementoId'
    ) THEN
      v_tipo := 'correcao';
    ELSE
      v_corrige := NULL;
      IF v_decisao <> 'em_revisao' THEN
        v_decisao := 'em_revisao';
        v_motivo := 'invalido_no_servidor';
        v_detalhe := v_detalhe || jsonb_build_object('codigo', 'lancamento_anterior_nao_encontrado');
      END IF;
    END IF;
  END IF;

  IF v_reenvia IS NOT NULL AND (
    NOT EXISTS (
      SELECT 1 FROM central.evento r
      WHERE r.id = v_reenvia AND r.fazenda_id = v_fazenda AND r.tipo = p_evento ->> 'tipo'
        AND (
          (r.situacao = 'rejeitado' AND r.autor_id = p_autor_id)
          OR (r.situacao IN ('aguardando_aprovacao', 'em_revisao') AND r.tipo = 'transferencia' AND p_aparelho_id = 'central'
            AND p_decisao = 'aceito')
        )
    )
    OR EXISTS (SELECT 1 FROM central.evento o WHERE o.corrige_evento_id = v_reenvia AND o.tipo <> 'correcao')
  ) THEN
    RETURN jsonb_build_object('situacao', 'recusado', 'erro', 'reenvio_invalido');
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, versoes_conhecidas, payload,
    payload_versao, situacao, regra_versao, corrige_evento_id)
  VALUES (v_id, v_fazenda, v_tipo, v_dia, v_registrado_em, p_autor_id,
    'app_campo', p_aparelho_id, coalesce(p_evento -> 'versoesConhecidas', '{}'::jsonb), p_evento -> 'payload',
    (p_evento ->> 'payloadVersao')::integer, v_decisao, p_evento ->> 'regraVersao', coalesce(v_corrige, v_reenvia));

  IF v_reenvia IS NOT NULL AND p_aparelho_id = 'central' THEN
    SELECT * INTO v_original FROM central.evento WHERE id = v_reenvia AND fazenda_id = v_fazenda;
    IF v_original.situacao = 'em_revisao' THEN
      UPDATE central.evento_revisao SET resolvido_por = p_autor_id, resolvido_em = v_registrado_em, resolucao = 'rejeitado'
      WHERE evento_id = v_reenvia AND fazenda_id = v_fazenda;
    ELSIF v_original.situacao = 'aguardando_aprovacao' THEN
      INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em)
      VALUES (v_fazenda, v_reenvia, p_autor_id, 'rejeitado', 'Realocado no retiro de destino', v_registrado_em);
    END IF;
    IF v_original.situacao IN ('aguardando_aprovacao', 'em_revisao') THEN
      UPDATE central.evento SET situacao = 'rejeitado' WHERE id = v_reenvia;
    END IF;
  END IF;

  IF v_decisao = 'aceito' THEN
    PERFORM central.aplicar_efeitos_do_campo(v_id, v_fazenda, p_autor_id, v_dia, p_efeitos);
    SELECT e.situacao INTO v_decisao FROM central.evento e WHERE e.id = v_id;
    IF v_decisao = 'aceito' THEN
      PERFORM central.registrar_agregados_do_campo(v_id, v_fazenda, p_aparelho_id,
        CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || v_fazenda::text] ELSE p_agregados END);
    END IF;
  ELSIF v_decisao = 'em_revisao' THEN
    INSERT INTO central.evento_revisao (fazenda_id, evento_id, motivo, detalhe) VALUES (v_fazenda, v_id, v_motivo, v_detalhe);
  END IF;
  RETURN jsonb_build_object('situacao', v_decisao, 'repetido', false, 'detalhe', v_detalhe);
END
$$;

REVOKE ALL ON FUNCTION central.gravar_lancamento_do_campo_em_nome(jsonb, uuid, uuid, text, text, jsonb, text[], jsonb, text, bigint)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_lancamento_do_campo_em_nome(jsonb, uuid, uuid, text, text, jsonb, text[], jsonb, text, bigint)
  TO service_role;

CREATE FUNCTION central.aprovar_desligado_no_campo(p_usuario_id uuid, p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.excecao_desliga_na_fazenda(p_usuario_id, p_fazenda_id, 'aprovar')
$$;
REVOKE ALL ON FUNCTION central.aprovar_desligado_no_campo(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.aprovar_desligado_no_campo(uuid, uuid) TO service_role;

CREATE FUNCTION central.decide_lancamento_do_campo(p_usuario_id uuid, p_fazenda_id uuid, p_tipo text) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT NOT central.excecao_desliga_na_fazenda(p_usuario_id, p_fazenda_id, 'aprovar')
    AND (
      EXISTS (
        SELECT 1
        FROM central.vinculo_fazenda vf
        WHERE vf.usuario_id = p_usuario_id
          AND vf.fazenda_id = p_fazenda_id
          AND vf.papel_vinculo = 'dono_cliente'
      )
      OR EXISTS (
        SELECT 1
        FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = p_usuario_id
          AND uf.fazenda_id = p_fazenda_id
          AND uf.ativo
          AND (
            uf.perfil = 'admin'
            OR (p_tipo = 'estoque_ajuste' AND uf.perfil = 'gerente')
            OR EXISTS (
              SELECT 1
              FROM jsonb_array_elements(uf.excecoes) e
              WHERE e ->> 'permissao' = 'aprovar' AND e ->> 'estado' = 'liga'
            )
          )
      )
    )
$$;
REVOKE ALL ON FUNCTION central.decide_lancamento_do_campo(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.decide_lancamento_do_campo(uuid, uuid, text) TO service_role;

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
    'visita_encerrada', 'transferencia', 'correcao') THEN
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

REVOKE ALL ON FUNCTION central.ajustar_lancamento_do_campo(uuid, uuid, uuid, text, jsonb, uuid, text[], jsonb, bigint, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ajustar_lancamento_do_campo(uuid, uuid, uuid, text, jsonb, uuid, text[], jsonb, bigint, timestamptz)
  TO service_role;
