CREATE OR REPLACE FUNCTION central.guardar_usuario_fazenda(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.usuario_fazenda;
  v_atual central.usuario_fazenda;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'usuario_fazenda', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.usuario_fazenda, p_linha || jsonb_build_object('criado_em', now()));
  SELECT * INTO v_atual FROM central.usuario_fazenda t WHERE t.id = v_linha.id;
  PERFORM pg_advisory_xact_lock(
    hashtextextended('central.admins_da_fazenda:' || coalesce(v_atual.fazenda_id, v_linha.fazenda_id)::text, 0));
  SELECT * INTO v_atual FROM central.usuario_fazenda t WHERE t.id = v_linha.id;
  IF v_atual.id IS NOT NULL AND v_atual.fazenda_id IS DISTINCT FROM v_linha.fazenda_id THEN
    RAISE EXCEPTION 'central.usuario_fazenda: a fazenda da pessoa não muda' USING ERRCODE = 'check_violation';
  END IF;
  IF coalesce(v_atual.perfil = 'admin' AND v_atual.ativo, false) AND NOT (v_linha.perfil = 'admin' AND v_linha.ativo) THEN
    IF NOT central.pode_criar_admin_da_fazenda(p_autor_id, v_atual.fazenda_id) THEN
      RAISE EXCEPTION 'central.usuario_fazenda: quem grava não pode rebaixar nem desativar o admin da fazenda'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM central.usuario_fazenda o
      WHERE o.fazenda_id = v_atual.fazenda_id AND o.id <> v_atual.id AND o.perfil = 'admin' AND o.ativo
    ) THEN
      RAISE EXCEPTION 'central.usuario_fazenda: ultimo_admin_da_fazenda' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF v_linha.perfil = 'admin' AND v_linha.ativo AND NOT (coalesce(v_atual.perfil = 'admin' AND v_atual.ativo, false)) THEN
    IF NOT central.pode_criar_admin_da_fazenda(p_autor_id, coalesce(v_atual.fazenda_id, v_linha.fazenda_id)) THEN
      RAISE EXCEPTION 'central.usuario_fazenda: quem grava não pode criar o admin da fazenda' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF cardinality(v_linha.retiros) > 0 THEN
      RAISE EXCEPTION 'central.usuario_fazenda: o admin não recebe retiro' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_linha.retiros) AS r(id)
    WHERE NOT EXISTS (SELECT 1 FROM central.retiro t WHERE t.id = r.id AND t.fazenda_id = v_linha.fazenda_id)
  ) THEN
    RAISE EXCEPTION 'central.usuario_fazenda: há retiro de outra fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.usuario_fazenda SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.usuario_fazenda t SET versao = v_linha.versao,
    perfil = v_linha.perfil,
    retiros = v_linha.retiros,
    excecoes = v_linha.excecoes,
    ativo = v_linha.ativo
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.usuario_fazenda: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.guardar_usuario_fazenda(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_usuario_fazenda(uuid, uuid, integer, jsonb, jsonb) TO service_role;
