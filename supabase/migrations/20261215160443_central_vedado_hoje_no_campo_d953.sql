ALTER TABLE central.periodo_vedacao ADD COLUMN realizado_em date;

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
        'registradoEm', e.registrado_em, 'sincronizadoEm', e.sincronizado_em, 'autorId', e.autor_id, 'situacao', e.situacao, 'payload', e.payload) ORDER BY e.registrado_em, e.id)
      FROM central.evento e
      WHERE e.fazenda_id = f.id
        AND (e.dia_fato >= (now() AT TIME ZONE f.fuso)::date - 62 OR e.situacao IN ('em_revisao', 'aguardando_aprovacao'))
        AND e.tipo NOT IN ('lote_criado', 'cocho_configurado')), '[]'::jsonb)
  )
  FROM central.fazenda f
  WHERE f.id = p_fazenda_id
$$;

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
  PERFORM central.projetar_visita_do_campo(p_evento_id, p_fazenda_id, p_autor_id, p_dia);
END
$$;

REVOKE ALL ON FUNCTION central.aplicar_efeitos_do_campo(uuid, uuid, uuid, date, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.aplicar_efeitos_do_campo(uuid, uuid, uuid, date, jsonb) TO service_role;
