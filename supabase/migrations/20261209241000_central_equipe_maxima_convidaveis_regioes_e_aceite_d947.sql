CREATE POLICY convite_le_o_gestor_da_regiao ON central.convite
  FOR SELECT TO authenticated
  USING (alvo = 'maxima' AND EXISTS (
    SELECT 1 FROM central.equipe_maxima e
    WHERE e.usuario_id = (SELECT auth.uid()) AND e.ativo AND e.papel = 'gestor'
      AND e.regiao_id = convite.regiao_id
  ));

CREATE OR REPLACE FUNCTION central.criar_convite(p_autor_id uuid, p_linha jsonb, p_resumo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_linha central.convite;
BEGIN
  v_linha := jsonb_populate_record(NULL::central.convite, jsonb_build_object('retiros', '[]'::jsonb) || p_linha || jsonb_build_object(
    'versao', 1, 'situacao', 'pendente', 'criado_por', p_autor_id, 'criado_em', now(),
    'aceito_por', NULL, 'aceito_em', NULL, 'revogado_em', NULL));
  IF NOT central.pode_convidar(p_autor_id, v_linha) THEN
    RAISE EXCEPTION 'central.convite: quem convida não pode convidar para este papel' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_linha.alvo = 'maxima' AND EXISTS (
    SELECT 1 FROM central.usuario u
    WHERE lower(u.email) = lower(v_linha.email)
      AND (
        u.tipo = 'fazenda'
        OR EXISTS (SELECT 1 FROM central.equipe_maxima e WHERE e.usuario_id = u.id AND e.ativo)
      )
  ) THEN
    RAISE EXCEPTION 'central.convite: o e-mail já faz parte da equipe ou é de usuário de fazenda' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_linha.retiros) AS r(id)
    WHERE NOT EXISTS (SELECT 1 FROM central.retiro t WHERE t.id = r.id AND t.fazenda_id = v_linha.fazenda_id)
  ) THEN
    RAISE EXCEPTION 'central.convite: há retiro de outra fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.convite SELECT v_linha.*;
  INSERT INTO seguranca.resumo_do_convite (convite_id, resumo) VALUES (v_linha.id, p_resumo);
END
$$;
REVOKE ALL ON FUNCTION central.criar_convite(uuid, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.criar_convite(uuid, jsonb, text) TO service_role;

CREATE OR REPLACE FUNCTION central.aceitar_convite(p_convite_id uuid, p_usuario_id uuid, p_nome text)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_convite central.convite;
  v_existente uuid;
BEGIN
  SELECT * INTO v_convite FROM central.convite WHERE id = p_convite_id FOR UPDATE;
  IF NOT FOUND OR v_convite.situacao <> 'pendente' OR v_convite.expira_em <= clock_timestamp() THEN
    RAISE EXCEPTION 'central.convite: % não vale mais', p_convite_id USING ERRCODE = 'serialization_failure';
  END IF;
  SELECT u.id INTO v_existente FROM central.usuario u WHERE lower(u.email) = lower(v_convite.email);
  IF v_existente IS NOT NULL AND v_existente <> p_usuario_id THEN
    RAISE EXCEPTION 'central.convite: a conta do e-mail não é a que aceitou' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM set_config('central.autor_id', coalesce(v_existente, p_usuario_id)::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_existente IS NULL THEN
    INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio)
    VALUES (p_usuario_id, btrim(p_nome), v_convite.email,
      CASE v_convite.alvo WHEN 'maxima' THEN 'maxima' ELSE 'fazenda' END, v_convite.alvo = 'maxima');
  ELSIF v_convite.alvo = 'maxima' THEN
    UPDATE central.usuario SET dois_fatores_obrigatorio = true
    WHERE id = v_existente AND NOT dois_fatores_obrigatorio;
  END IF;
  IF v_convite.alvo = 'fazenda' THEN
    INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros)
    VALUES (gen_random_uuid(), coalesce(v_existente, p_usuario_id), v_convite.fazenda_id, v_convite.perfil, v_convite.retiros);
    INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
    VALUES (gen_random_uuid(), coalesce(v_existente, p_usuario_id), v_convite.fazenda_id, 'usuario_fazenda', 'usuario_fazenda');
  ELSE
    INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id)
    VALUES (gen_random_uuid(), coalesce(v_existente, p_usuario_id), v_convite.papel_maxima,
      CASE WHEN v_convite.papel_maxima IN ('gestor', 'consultor') THEN v_convite.regiao_id END);
  END IF;
  UPDATE central.convite SET situacao = 'aceito', aceito_por = coalesce(v_existente, p_usuario_id),
    aceito_em = now(), versao = versao + 1
  WHERE id = p_convite_id;
END
$$;
REVOKE ALL ON FUNCTION central.aceitar_convite(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.aceitar_convite(uuid, uuid, text) TO service_role;

CREATE FUNCTION central.criar_regiao(p_autor_id uuid, p_id uuid, p_nome text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.equipe_maxima e
    WHERE e.usuario_id = p_autor_id AND e.ativo AND e.papel = 'diretoria'
  ) THEN
    RAISE EXCEPTION 'central.regiao: só a diretoria cria região' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.regiao (id, nome) VALUES (p_id, btrim(p_nome));
END
$$;
REVOKE ALL ON FUNCTION central.criar_regiao(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.criar_regiao(uuid, uuid, text) TO service_role;

CREATE FUNCTION central.renomear_regiao(p_autor_id uuid, p_id uuid, p_nome text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.equipe_maxima e
    WHERE e.usuario_id = p_autor_id AND e.ativo AND e.papel = 'diretoria'
  ) THEN
    RAISE EXCEPTION 'central.regiao: só a diretoria renomeia região' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.regiao SET nome = btrim(p_nome) WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.regiao: % não existe', p_id USING ERRCODE = 'no_data_found';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.renomear_regiao(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.renomear_regiao(uuid, uuid, text) TO service_role;
