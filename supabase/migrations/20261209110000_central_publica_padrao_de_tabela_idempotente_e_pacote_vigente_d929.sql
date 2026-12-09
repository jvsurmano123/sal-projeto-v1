CREATE FUNCTION central.publicar_padrao_de_tabela_com_chave(
  p_tipo text, p_conteudo jsonb, p_autor_id uuid, p_chave text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_numero integer;
  v_versao central.padrao_versao;
  v_linhas integer;
  v_existente central.padrao_versao%ROWTYPE;
BEGIN
  IF p_tipo NOT IN ('categorias', 'racas', 'causas_morte') THEN
    RAISE EXCEPTION 'central.padrao_versao: o tipo % não publica por esta RPC (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:' || p_tipo));
  IF p_chave IS NOT NULL THEN
    SELECT v.* INTO v_existente
    FROM central.auditoria a
    JOIN central.padrao_versao v ON v.id = a.registro_id
    WHERE a.tabela = 'padrao_versao'
      AND a.depois ->> 'chave_de_pedido' = p_chave
      AND a.depois ->> 'tipo' = p_tipo
    ORDER BY a.em DESC
    LIMIT 1;
    IF FOUND THEN
      RETURN v_existente.id;
    END IF;
  END IF;
  SELECT coalesce(max(numero), 0) + 1 INTO v_numero
  FROM central.padrao_versao
  WHERE tipo = p_tipo AND estado = 'publicada';

  INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (gen_random_uuid(), p_tipo, v_numero)
  RETURNING * INTO v_versao;

  IF p_tipo = 'categorias' THEN
    INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia,
      classe_tamanho_lote, tecnica, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome',
      NULLIF(c.valor ->> 'sexo', ''), NULLIF(c.valor ->> 'uaReferencia', '')::numeric,
      NULLIF(c.valor ->> 'classeTamanhoLote', ''), coalesce((c.valor ->> 'tecnica')::boolean, false),
      c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'categorias') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSIF p_tipo = 'racas' THEN
    INSERT INTO central.raca (id, padrao_versao_id, codigo, nome, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'racas') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSE
    INSERT INTO central.causa_morte (id, padrao_versao_id, codigo, nome, grupo, exige_descricao, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.valor ->> 'grupo',
      coalesce((c.valor ->> 'exigeDescricao')::boolean, false), c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'causasMorte') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  END IF;

  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'central.padrao_versao: publicação de % sem conteúdo (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = (now() AT TIME ZONE 'America/Cuiaba')::date,
    publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo, 'chave_de_pedido', p_chave),
    p_autor_id, 'api');
  RETURN v_versao.id;
END
$$;

CREATE OR REPLACE FUNCTION central.publicar_padrao_de_tabela(
  p_tipo text, p_numero integer, p_conteudo jsonb, p_vigente_desde date, p_autor_id uuid
)
RETURNS uuid
LANGUAGE sql
SET search_path = ''
AS $$
  SELECT central.publicar_padrao_de_tabela_com_chave(p_tipo, p_conteudo, p_autor_id, NULL::text)
$$;

REVOKE ALL ON FUNCTION central.publicar_padrao_de_tabela_com_chave(text, jsonb, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_padrao_de_tabela_com_chave(text, jsonb, uuid, text) TO service_role;

REVOKE ALL ON central.padrao_versao_vigente, central.categoria_animal_vigente,
  central.raca_vigente, central.causa_morte_vigente FROM PUBLIC, anon;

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
        'motivo', v.motivo) ORDER BY v.inicio)
      FROM central.periodo_vedacao v WHERE v.fazenda_id = f.id AND v.ativo), '[]'::jsonb),
    'cochos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'pastoId', c.pasto_id,
        'principal', c.principal) ORDER BY c.nome)
      FROM central.cocho c WHERE c.fazenda_id = f.id AND c.ativo), '[]'::jsonb),
    'cochosDosLotes', coalesce((SELECT jsonb_agg(jsonb_build_object('loteId', lc.lote_id, 'cochoId', lc.cocho_id,
        'suplementoId', lc.suplemento_id, 'categorias', to_jsonb(lc.categorias_atendidas)) ORDER BY lc.cocho_id)
      FROM central.lote_cocho lc WHERE lc.fazenda_id = f.id), '[]'::jsonb),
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
    'pan', coalesce((SELECT jsonb_agg(jsonb_build_object('categoriaId', i.categoria_id, 'mes', i.mes, 'suplementoId', i.suplemento_id,
        'semSuplementacao', i.sem_suplementacao, 'gCabDia', i.g_cab_dia))
      FROM central.documento d JOIN central.pan_item i ON i.documento_versao_id = d.versao_publicada_id
      WHERE d.fazenda_id = f.id AND d.tipo = 'pan'
        AND d.ano = extract(year FROM now() AT TIME ZONE f.fuso)::int), '[]'::jsonb),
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
        'registradoEm', e.registrado_em, 'autorId', e.autor_id, 'situacao', e.situacao, 'payload', e.payload) ORDER BY e.registrado_em, e.id)
      FROM central.evento e
      WHERE e.fazenda_id = f.id
        AND (e.dia_fato >= (now() AT TIME ZONE f.fuso)::date - 62 OR e.situacao IN ('em_revisao', 'aguardando_aprovacao'))
        AND e.tipo NOT IN ('lote_criado', 'cocho_configurado')), '[]'::jsonb)
  )
  FROM central.fazenda f
  WHERE f.id = p_fazenda_id
$$;
