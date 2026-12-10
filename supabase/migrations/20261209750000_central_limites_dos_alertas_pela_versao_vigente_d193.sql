CREATE OR REPLACE FUNCTION central.registrar_ajuste_dos_alertas_da_fazenda(
  p_fazenda_id uuid, p_valores jsonb, p_justificativa text, p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_base uuid;
  v_antes central.padrao_ajuste_fazenda;
  v_depois central.padrao_ajuste_fazenda;
  v_chave text;
  v_valor text;
BEGIN
  IF jsonb_typeof(p_valores) IS DISTINCT FROM 'object' OR p_valores = '{}'::jsonb THEN
    RAISE EXCEPTION 'central.padrao_ajuste_fazenda: ajuste sem valor (D-048)' USING ERRCODE = 'check_violation';
  END IF;
  IF btrim(p_justificativa) = '' THEN
    RAISE EXCEPTION 'central.padrao_ajuste_fazenda: justificativa obrigatória (D-048)' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id
      AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  ) THEN
    RAISE EXCEPTION 'central.padrao_ajuste_fazenda: só o consultor da fazenda ajusta os limites dos alertas'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.padrao_ajuste_fazenda:' || p_fazenda_id::text, 0));
  SELECT v.id INTO v_base FROM central.padrao_versao_vigente v
  WHERE v.tipo = 'alertas';
  IF v_base IS NULL THEN
    RAISE EXCEPTION 'central.padrao_ajuste_fazenda: o padrão de alertas não está publicado'
      USING ERRCODE = 'check_violation';
  END IF;
  FOR v_antes IN
    SELECT * FROM central.padrao_ajuste_fazenda a
    WHERE a.fazenda_id = p_fazenda_id AND a.padrao_tipo = 'alertas' AND a.pasto_id IS NULL AND a.ativo
  LOOP
    UPDATE central.padrao_ajuste_fazenda SET ativo = false WHERE id = v_antes.id RETURNING * INTO v_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_ajuste_fazenda', v_depois.id, 'update', to_jsonb(v_antes), to_jsonb(v_depois), p_autor_id, 'api');
  END LOOP;
  FOR v_chave, v_valor IN SELECT e.key, e.value FROM jsonb_each_text(p_valores) e ORDER BY e.key LOOP
    INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
      justificativa, autor_id, criado_em)
    VALUES (gen_random_uuid(), p_fazenda_id, v_base, 'alertas', v_chave, v_valor::numeric,
      p_justificativa, p_autor_id, now())
    RETURNING * INTO v_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_ajuste_fazenda', v_depois.id, 'insert', NULL, to_jsonb(v_depois), p_autor_id, 'api');
  END LOOP;
  RETURN now();
END
$$;

REVOKE ALL ON FUNCTION central.registrar_ajuste_dos_alertas_da_fazenda(uuid, jsonb, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_ajuste_dos_alertas_da_fazenda(uuid, jsonb, text, uuid) TO service_role;
