ALTER TABLE central.lote_cocho ADD COLUMN ativo boolean NOT NULL DEFAULT true;

CREATE INDEX lote_cocho_ativo_suplemento_ix ON central.lote_cocho (fazenda_id, suplemento_id) WHERE ativo;

ALTER TABLE central.aviso_do_usuario DROP CONSTRAINT aviso_do_usuario_origem_ck;
ALTER TABLE central.aviso_do_usuario ADD CONSTRAINT aviso_do_usuario_origem_ck CHECK (origem IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega',
  'lembrete_do_dia', 'nps', 'transferencia_a_receber', 'extrato_de_despesas', 'resposta_do_suporte',
  'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio', 'formula_alterada'));

CREATE FUNCTION central.consultor_grava_a_formula(p_fazenda_id uuid, p_autor_id uuid) RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id
      AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  ) THEN
    RAISE EXCEPTION 'central.formula: só o consultor da fazenda grava a fórmula (D-085)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
END
$$;

CREATE FUNCTION central.insumos_da_formula(p_fazenda_id uuid, p_formula_versao_id uuid, p_ingredientes jsonb) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_ingrediente jsonb;
  v_soma numeric;
BEGIN
  SELECT coalesce(sum((e.value ->> 'inclusao')::numeric), 0) INTO v_soma
  FROM jsonb_array_elements(p_ingredientes) e;
  IF v_soma = 0 OR abs(v_soma - 1) > 0.000000001 THEN
    RAISE EXCEPTION 'central.formula: as inclusões não somam 100%% (D-085)' USING ERRCODE = 'check_violation';
  END IF;
  FOR v_ingrediente IN SELECT value FROM jsonb_array_elements(p_ingredientes) LOOP
    INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES (gen_random_uuid(), p_fazenda_id, p_formula_versao_id,
      (v_ingrediente ->> 'insumoFazendaId')::uuid, (v_ingrediente ->> 'inclusao')::numeric);
  END LOOP;
END
$$;

CREATE FUNCTION central.lotes_da_formula(p_fazenda_id uuid, p_suplemento_id uuid, p_lotes uuid[]) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_lote uuid;
  v_cocho uuid;
BEGIN
  UPDATE central.lote_cocho SET ativo = false
  WHERE fazenda_id = p_fazenda_id AND suplemento_id = p_suplemento_id AND ativo AND lote_id <> ALL (p_lotes);
  FOREACH v_lote IN ARRAY p_lotes LOOP
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM central.lote_cocho lc
      WHERE lc.fazenda_id = p_fazenda_id AND lc.lote_id = v_lote AND lc.suplemento_id = p_suplemento_id AND lc.ativo
    );
    v_cocho := NULL;
    SELECT c.id INTO v_cocho FROM central.lote l
    JOIN central.cocho c ON c.pasto_id = l.local_id AND c.fazenda_id = l.fazenda_id
    WHERE l.id = v_lote AND l.fazenda_id = p_fazenda_id AND l.local_tipo = 'pasto' AND c.ativo
    ORDER BY c.nome, c.id
    LIMIT 1;
    IF v_cocho IS NULL THEN
      RAISE EXCEPTION 'central.formula: o pasto do lote % não tem cocho ativo para receber o suplemento (D-084, D-821)', v_lote
        USING ERRCODE = 'check_violation';
    END IF;
    IF EXISTS (
      SELECT 1 FROM central.lote_cocho lc
      WHERE lc.lote_id = v_lote AND lc.cocho_id = v_cocho AND lc.ativo AND lc.suplemento_id <> p_suplemento_id
    ) THEN
      RAISE EXCEPTION 'central.formula: o cocho do lote % já serve outro suplemento; troque no cadastro do cocho (D-713, D-821)', v_lote
        USING ERRCODE = 'unique_violation';
    END IF;
    INSERT INTO central.lote_cocho (id, fazenda_id, lote_id, cocho_id, suplemento_id, ativo)
    VALUES (gen_random_uuid(), p_fazenda_id, v_lote, v_cocho, p_suplemento_id, true)
    ON CONFLICT (lote_id, cocho_id) DO UPDATE
      SET suplemento_id = EXCLUDED.suplemento_id, categorias_atendidas = EXCLUDED.categorias_atendidas, ativo = true
      WHERE NOT central.lote_cocho.ativo;
  END LOOP;
END
$$;

CREATE FUNCTION central.gravar_formula(
  p_fazenda_id uuid, p_acao text, p_autor_id uuid, p_suplemento jsonb, p_ingredientes jsonb,
  p_lotes uuid[], p_suplemento_id uuid DEFAULT NULL, p_versao_esperada integer DEFAULT NULL, p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_suplemento uuid := p_suplemento_id;
  v_formula uuid;
  v_versao_id uuid;
  v_numero integer;
  v_nome text;
  v_versao_atual integer;
BEGIN
  PERFORM central.consultor_grava_a_formula(p_fazenda_id, p_autor_id);
  PERFORM pg_advisory_xact_lock(hashtextextended('central.formula:' || p_fazenda_id::text || ':' || coalesce(v_suplemento::text, p_acao), 0));

  IF p_acao = 'criar' THEN
    v_suplemento := gen_random_uuid();
    v_nome := p_suplemento ->> 'nome';
    INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES (v_suplemento, p_fazenda_id, v_nome, p_suplemento ->> 'tipo', (p_suplemento ->> 'consumoReferenciaGramas')::integer);
    v_formula := gen_random_uuid();
    INSERT INTO central.formula (id, fazenda_id, suplemento_id) VALUES (v_formula, p_fazenda_id, v_suplemento);
    v_numero := 1;
  ELSIF p_acao IN ('versao', 'lotes', 'excluir') THEN
    SELECT f.id, s.nome INTO v_formula, v_nome FROM central.formula f
    JOIN central.suplemento s ON s.id = f.suplemento_id AND s.fazenda_id = f.fazenda_id
    WHERE f.fazenda_id = p_fazenda_id AND f.suplemento_id = p_suplemento_id;
    IF v_formula IS NULL THEN
      RAISE EXCEPTION 'central.formula: suplemento % não tem fórmula na fazenda', p_suplemento_id
        USING ERRCODE = 'no_data_found';
    END IF;
  ELSE
    RAISE EXCEPTION 'central.formula: ação % desconhecida', p_acao USING ERRCODE = 'check_violation';
  END IF;

  SELECT coalesce(max(fv.numero), 0) INTO v_versao_atual FROM central.formula_versao fv WHERE fv.formula_id = v_formula;

  IF p_acao = 'lotes' THEN
    PERFORM central.lotes_da_formula(p_fazenda_id, v_suplemento, p_lotes);
  ELSIF p_acao = 'excluir' THEN
    IF EXISTS (
      SELECT 1 FROM central.pan_suplemento ps
      JOIN central.documento_versao dv ON dv.id = ps.documento_versao_id
      WHERE ps.fazenda_id = p_fazenda_id AND ps.suplemento_id = v_suplemento AND dv.estado = 'publicada'
    ) THEN
      RAISE EXCEPTION 'central.formula: um PAN publicado usa o suplemento % (D-084)', v_suplemento
        USING ERRCODE = 'check_violation';
    END IF;
    UPDATE central.suplemento SET ativo = false WHERE id = v_suplemento AND fazenda_id = p_fazenda_id;
    UPDATE central.lote_cocho SET ativo = false WHERE fazenda_id = p_fazenda_id AND suplemento_id = v_suplemento;
  ELSE
    IF v_versao_atual <> p_versao_esperada - 1 THEN
      RAISE EXCEPTION 'central.formula: a versão mudou depois da leitura (esperada % e atual %) (D-085)',
        p_versao_esperada, v_versao_atual + 1 USING ERRCODE = 'serialization_failure';
    END IF;
    v_numero := v_versao_atual + 1;
    v_versao_id := gen_random_uuid();
    INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
    VALUES (v_versao_id, p_fazenda_id, v_formula, v_numero, (now() AT TIME ZONE 'America/Cuiaba')::date,
      coalesce(p_motivo, 'manual'), p_autor_id);
    PERFORM central.insumos_da_formula(p_fazenda_id, v_versao_id, p_ingredientes);
    IF p_acao = 'criar' THEN
      PERFORM central.lotes_da_formula(p_fazenda_id, v_suplemento, p_lotes);
    END IF;
    PERFORM central.avisar(
      central.pessoas_da_fazenda_com_papel(p_fazenda_id, ARRAY['dono_cliente'], ARRAY['admin', 'gerente']),
      p_fazenda_id, 'formula_alterada', v_versao_id, 'info',
      'Fórmula alterada: ' || v_nome,
      'A fórmula de ' || v_nome || ' mudou para a versão ' || v_numero || ' e vale na próxima batida (D-308).');
  END IF;

  IF p_acao IN ('criar', 'versao') THEN
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('formula_versao', v_versao_id, 'insert', NULL,
      jsonb_build_object('suplemento_id', v_suplemento, 'numero', v_numero, 'motivo', p_motivo), p_autor_id, 'api');
  ELSE
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('formula', v_formula, 'update', '{}'::jsonb,
      jsonb_build_object('suplemento_id', v_suplemento, 'acao', p_acao, 'lotes', p_lotes), p_autor_id, 'api');
  END IF;

  RETURN jsonb_build_object('suplemento_id', v_suplemento, 'versao', coalesce(v_numero, v_versao_atual, 0));
END
$$;

REVOKE ALL ON FUNCTION central.consultor_grava_a_formula(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION central.insumos_da_formula(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION central.lotes_da_formula(uuid, uuid, uuid[]) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION central.gravar_formula(uuid, text, uuid, jsonb, jsonb, uuid[], uuid, integer, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_formula(uuid, text, uuid, jsonb, jsonb, uuid[], uuid, integer, text) TO service_role;
