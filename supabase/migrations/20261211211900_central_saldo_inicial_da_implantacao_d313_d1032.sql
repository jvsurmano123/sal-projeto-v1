CREATE FUNCTION central.situacao_do_saldo_inicial(p_fazenda_id uuid, p_insumo_id uuid)
RETURNS TABLE (fazenda_aberta boolean, insumo_ativo boolean, ja_tem_saldo_inicial boolean)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    EXISTS (SELECT 1 FROM central.abertura_da_fazenda a WHERE a.fazenda_id = p_fazenda_id),
    EXISTS (
      SELECT 1 FROM central.insumo_fazenda i WHERE i.id = p_insumo_id AND i.fazenda_id = p_fazenda_id AND i.ativo
    ),
    EXISTS (
      SELECT 1 FROM central.evento e
      WHERE e.fazenda_id = p_fazenda_id AND e.tipo = 'estoque_ajuste'
        AND e.payload ->> 'insumoId' = p_insumo_id::text
        AND e.payload ->> 'motivo' = 'Saldo inicial da implantação'
    )
$$;
REVOKE ALL ON FUNCTION central.situacao_do_saldo_inicial(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.situacao_do_saldo_inicial(uuid, uuid) TO service_role;

CREATE FUNCTION central.gravar_saldo_inicial_da_implantacao(
  p_chave uuid, p_fazenda_id uuid, p_insumo_id uuid, p_quilos numeric, p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.evento;
  v_situacao record;
  v_saldo_atual numeric;
  v_hoje date;
  v_registrado_em timestamptz := now();
  v_antes central.estoque_saldo;
  v_depois central.estoque_saldo;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id AND vf.papel_vinculo = 'consultor_responsavel'
  ) THEN
    RAISE EXCEPTION 'central.saldo_inicial: sem permissão, só o consultor responsável grava o saldo inicial'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.abertura_da_fazenda:' || p_fazenda_id::text, 0));
  SELECT * INTO v_existente FROM central.evento e WHERE e.id = p_chave;
  IF FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.payload ->> 'insumoId' <> p_insumo_id::text
      OR (v_existente.payload ->> 'quilosContados')::numeric <> p_quilos THEN
      RAISE EXCEPTION 'central.saldo_inicial: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.registrado_em;
  END IF;
  IF p_quilos IS NULL OR p_quilos < 0 THEN
    RAISE EXCEPTION 'central.saldo_inicial: quilos inválidos' USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO v_situacao FROM central.situacao_do_saldo_inicial(p_fazenda_id, p_insumo_id);
  IF v_situacao.fazenda_aberta THEN
    RAISE EXCEPTION 'central.saldo_inicial: fazenda_ja_aberta' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT v_situacao.insumo_ativo THEN
    RAISE EXCEPTION 'central.saldo_inicial: insumo não encontrado na fazenda' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_situacao.ja_tem_saldo_inicial THEN
    RAISE EXCEPTION 'central.saldo_inicial: saldo_inicial_ja_gravado' USING ERRCODE = 'check_violation';
  END IF;

  SELECT coalesce(s.quilos, 0) INTO v_saldo_atual
  FROM central.estoque_saldo s WHERE s.fazenda_id = p_fazenda_id AND s.insumo_fazenda_id = p_insumo_id;
  v_saldo_atual := coalesce(v_saldo_atual, 0);
  SELECT (now() AT TIME ZONE f.fuso)::date INTO v_hoje FROM central.fazenda f WHERE f.id = p_fazenda_id;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
    situacao, regra_versao)
  VALUES (p_chave, p_fazenda_id, 'estoque_ajuste', v_hoje, v_registrado_em, p_autor_id, 'central',
    jsonb_build_object('insumoId', p_insumo_id, 'quilosContados', p_quilos, 'saldoNaContagem', v_saldo_atual,
      'motivo', 'Saldo inicial da implantação'),
    3, 'aceito', '2');
  SELECT * INTO v_antes FROM central.estoque_saldo s
  WHERE s.fazenda_id = p_fazenda_id AND s.insumo_fazenda_id = p_insumo_id;
  IF FOUND THEN
    UPDATE central.estoque_saldo SET quilos = p_quilos, versao = versao + 1, atualizado_em = now()
    WHERE id = v_antes.id
    RETURNING * INTO v_depois;
  ELSE
    INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos, versao)
    VALUES (gen_random_uuid(), p_fazenda_id, p_insumo_id, p_quilos, 1)
    RETURNING * INTO v_depois;
  END IF;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('estoque_saldo', v_depois.id, CASE WHEN v_antes.id IS NULL THEN 'insert' ELSE 'update' END,
    CASE WHEN v_antes.id IS NULL THEN NULL ELSE to_jsonb(v_antes) END, to_jsonb(v_depois), p_autor_id, 'api');
  RETURN v_registrado_em;
END
$$;
REVOKE ALL ON FUNCTION central.gravar_saldo_inicial_da_implantacao(uuid, uuid, uuid, numeric, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_saldo_inicial_da_implantacao(uuid, uuid, uuid, numeric, uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.abrir_fazenda(p_chave uuid, p_fazenda_id uuid, p_autor_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.abertura_da_fazenda;
  v_faltas text[];
  v_aberta_em timestamptz := now();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM central.fazenda f WHERE f.id = p_fazenda_id) THEN
    RAISE EXCEPTION 'central.abrir_fazenda: fazenda não encontrada' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id AND vf.papel_vinculo = 'consultor_responsavel'
  ) THEN
    RAISE EXCEPTION 'central.abrir_fazenda: sem permissão para abrir esta fazenda' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.abertura_da_fazenda:' || p_fazenda_id::text, 0));
  SELECT * INTO v_existente FROM central.abertura_da_fazenda a WHERE a.fazenda_id = p_fazenda_id;
  IF FOUND THEN
    RETURN v_existente.aberta_em;
  END IF;
  v_faltas := central.faltas_para_abrir_fazenda(p_fazenda_id);
  IF cardinality(v_faltas) > 0 THEN
    RAISE EXCEPTION 'central.abrir_fazenda: falta %', array_to_string(v_faltas, ',') USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.abertura_da_fazenda (id, fazenda_id, aberta_em, aberta_por)
  VALUES (p_chave, p_fazenda_id, v_aberta_em, p_autor_id);
  RETURN v_aberta_em;
END
$$;
REVOKE ALL ON FUNCTION central.abrir_fazenda(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.abrir_fazenda(uuid, uuid, uuid) TO service_role;
