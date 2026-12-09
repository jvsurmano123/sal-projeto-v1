CREATE OR REPLACE FUNCTION central.retiro_da_origem(p_origem text, p_origem_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_origem_id IS NULL THEN NULL
    WHEN p_origem = 'alerta' THEN coalesce(
      (SELECT p.retiro_id FROM central.pasto p WHERE p.id = p_origem_id),
      (SELECT p.retiro_id FROM central.lote l JOIN central.pasto p ON p.id = l.local_id
        WHERE l.id = p_origem_id AND l.local_tipo = 'pasto')
    )
    ELSE NULL
  END
$$;
REVOKE ALL ON FUNCTION central.retiro_da_origem(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.retiro_da_origem(text, uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.guardar_acao_do_plano(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.acao_do_plano;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'acao_do_plano', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.acao_do_plano, p_linha || jsonb_build_object('criado_em', now()));
  v_linha.retiro_id := coalesce(v_linha.retiro_id, central.retiro_da_origem(v_linha.origem, v_linha.origem_id));
  IF p_versao_esperada = 0 AND NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = v_linha.fazenda_id AND vf.usuario_id = v_linha.responsavel_id
  ) THEN
    RAISE EXCEPTION 'central.acao_do_plano: o responsável não tem vínculo com a fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.acao_do_plano SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.acao_do_plano t SET versao = v_linha.versao,
    situacao = v_linha.situacao,
    motivo = v_linha.motivo,
    feita_por = v_linha.feita_por,
    feita_em = v_linha.feita_em,
    validada_por = v_linha.validada_por,
    validada_em = v_linha.validada_em,
    retiro_id = v_linha.retiro_id
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.acao_do_plano: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.guardar_acao_do_plano(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_acao_do_plano(uuid, uuid, integer, jsonb, jsonb) TO service_role;
