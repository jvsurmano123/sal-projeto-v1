-- SAA-80 · Endurece códigos de reserva 2FA (D-740, ADR 0011 §5):
-- bloqueia sessão de agente OAuth (client_id), exige pessoa ativa, adiciona cooldown
-- na geração, limite de tentativas com espera progressiva no uso e auditoria sem o código.
CREATE TABLE seguranca.tentativa_do_codigo_de_reserva (
  usuario_id uuid NOT NULL,
  erros integer NOT NULL DEFAULT 0,
  espera_ate timestamptz,
  ultima_geracao_em timestamptz,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tentativa_do_codigo_de_reserva_pk PRIMARY KEY (usuario_id),
  CONSTRAINT tentativa_do_codigo_de_reserva_usuario_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT tentativa_do_codigo_de_reserva_erros_ck CHECK (erros >= 0)
);
ALTER TABLE seguranca.tentativa_do_codigo_de_reserva ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON seguranca.tentativa_do_codigo_de_reserva FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.gerar_codigos_de_reserva() RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario uuid := auth.uid();
  v_codigo text;
  v_codigos text[] := '{}';
  v_descartados integer := 0;
  v_ultima_geracao timestamptz;
BEGIN
  IF v_usuario IS NULL OR NOT central.sessao_de_pessoa_ativa()
    OR NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = v_usuario AND u.ativo) THEN
    RAISE EXCEPTION 'Entre na Central com uma pessoa ativa para gerar os códigos de reserva.' USING ERRCODE = '42501';
  END IF;
  IF central.uuid_da_sessao('client_id') IS NOT NULL THEN
    RAISE EXCEPTION 'Códigos de reserva não aceitam sessão de agente OAuth; use o app da Central.' USING ERRCODE = '42501';
  END IF;
  IF coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' THEN
    RAISE EXCEPTION 'Confirme o código do app autenticador antes de gerar os códigos de reserva (D-740).'
      USING ERRCODE = '42501';
  END IF;
  INSERT INTO seguranca.tentativa_do_codigo_de_reserva (usuario_id) VALUES (v_usuario)
  ON CONFLICT (usuario_id) DO NOTHING;
  SELECT t.ultima_geracao_em INTO v_ultima_geracao
  FROM seguranca.tentativa_do_codigo_de_reserva t WHERE t.usuario_id = v_usuario FOR UPDATE;
  IF v_ultima_geracao IS NOT NULL AND v_ultima_geracao > now() - interval '1 minute' THEN
    RAISE EXCEPTION 'Aguarde um minuto antes de gerar novos códigos de reserva.' USING ERRCODE = '42501';
  END IF;
  UPDATE seguranca.codigo_de_reserva SET descartado_em = now()
  WHERE usuario_id = v_usuario AND usado_em IS NULL AND descartado_em IS NULL;
  GET DIAGNOSTICS v_descartados = ROW_COUNT;
  FOR i IN 1..8 LOOP
    v_codigo := seguranca.sortear_codigo_de_reserva();
    INSERT INTO seguranca.codigo_de_reserva (id, usuario_id, resumo)
    VALUES (gen_random_uuid(), v_usuario, extensions.crypt(v_codigo, extensions.gen_salt('bf', 8)));
    v_codigos := v_codigos || (left(v_codigo, 5) || '-' || right(v_codigo, 5));
  END LOOP;
  UPDATE seguranca.tentativa_do_codigo_de_reserva
  SET ultima_geracao_em = now(), atualizado_em = now() WHERE usuario_id = v_usuario;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('codigo_de_reserva', v_usuario, 'insert', NULL,
    jsonb_build_object('evento', 'geracao_codigos_de_reserva', 'quantidade', 8, 'descartados', v_descartados),
    v_usuario, 'app');
  RETURN v_codigos;
END
$$;

CREATE OR REPLACE FUNCTION central.usar_codigo_de_reserva(p_codigo text) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario uuid := auth.uid();
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  v_id uuid;
  v_erros integer;
  v_espera_ate timestamptz;
  v_atualizado_em timestamptz;
  v_espera integer;
  v_removidos integer;
  v_esperas constant integer[] := ARRAY[1, 5, 15, 60, 240];
BEGIN
  IF v_usuario IS NULL OR NOT central.sessao_de_pessoa_ativa()
    OR NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = v_usuario AND u.ativo) THEN
    RAISE EXCEPTION 'Entre na Central com uma pessoa ativa para usar um código de reserva.' USING ERRCODE = '42501';
  END IF;
  IF central.uuid_da_sessao('client_id') IS NOT NULL THEN
    RAISE EXCEPTION 'Códigos de reserva não aceitam sessão de agente OAuth; use o app da Central.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO seguranca.tentativa_do_codigo_de_reserva (usuario_id) VALUES (v_usuario)
  ON CONFLICT (usuario_id) DO NOTHING;
  SELECT t.erros, t.espera_ate, t.atualizado_em INTO v_erros, v_espera_ate, v_atualizado_em
  FROM seguranca.tentativa_do_codigo_de_reserva t WHERE t.usuario_id = v_usuario FOR UPDATE;
  IF v_espera_ate IS NOT NULL AND v_espera_ate > now() THEN
    RETURN false;
  END IF;
  SELECT c.id INTO v_id
  FROM seguranca.codigo_de_reserva c
  WHERE c.usuario_id = v_usuario AND c.usado_em IS NULL AND c.descartado_em IS NULL
    AND c.resumo = extensions.crypt(v_codigo, c.resumo)
  LIMIT 1
  FOR UPDATE;
  IF v_id IS NULL THEN
    v_erros := CASE WHEN v_atualizado_em < now() - interval '24 hours' THEN 1 ELSE v_erros + 1 END;
    v_espera := v_esperas[least(v_erros, array_length(v_esperas, 1))];
    UPDATE seguranca.tentativa_do_codigo_de_reserva
    SET erros = v_erros, espera_ate = now() + make_interval(mins => v_espera), atualizado_em = now()
    WHERE usuario_id = v_usuario;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('codigo_de_reserva', v_usuario, 'update',
      jsonb_build_object('evento', 'uso_codigo_de_reserva', 'resultado', 'codigo_incorreto'),
      jsonb_build_object('evento', 'uso_codigo_de_reserva', 'resultado', 'codigo_incorreto', 'tentativas', v_erros),
      v_usuario, 'app');
    RETURN false;
  END IF;
  UPDATE seguranca.codigo_de_reserva SET usado_em = now() WHERE id = v_id;
  DELETE FROM auth.mfa_factors WHERE user_id = v_usuario;
  GET DIAGNOSTICS v_removidos = ROW_COUNT;
  PERFORM central.encerrar_sessoes_do_usuario(v_usuario);
  UPDATE seguranca.tentativa_do_codigo_de_reserva
  SET erros = 0, espera_ate = NULL, ultima_geracao_em = NULL, atualizado_em = now()
  WHERE usuario_id = v_usuario;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('codigo_de_reserva', v_usuario, 'update',
    jsonb_build_object('evento', 'uso_codigo_de_reserva', 'resultado', 'codigo_valido'),
    jsonb_build_object('evento', 'uso_codigo_de_reserva', 'resultado', 'usado',
      'fatores_mfa_removidos', v_removidos, 'sessoes_encerradas', true),
    v_usuario, 'app');
  RETURN true;
END
$$;

REVOKE ALL ON FUNCTION central.gerar_codigos_de_reserva() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION central.usar_codigo_de_reserva(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.gerar_codigos_de_reserva() TO authenticated;
GRANT EXECUTE ON FUNCTION central.usar_codigo_de_reserva(text) TO authenticated;

-- Baixa prioridade (mesmo PR, baixo risco): fecha chamada direta da RPC interna e
-- exige pessoa ativa em sou_da_diretoria() e na situação dos serviços.
REVOKE EXECUTE ON FUNCTION central.regioes_que_gerencio() FROM authenticated;

CREATE OR REPLACE FUNCTION central.sou_da_diretoria()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.equipe_maxima em
    JOIN central.usuario u ON u.id = em.usuario_id AND u.ativo
    WHERE em.usuario_id = (SELECT auth.uid())
      AND em.ativo
      AND em.papel IN ('diretoria', 'diretoria_tecnica')
  )
$$;
REVOKE ALL ON FUNCTION central.sou_da_diretoria() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.sou_da_diretoria() TO authenticated;

CREATE OR REPLACE FUNCTION central.situacao_dos_servicos()
RETURNS TABLE (servico text, ligado boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.servico, s.ligado
  FROM central.servico_externo s
  WHERE central.sessao_de_pessoa_ativa()
  ORDER BY s.servico
$$;
REVOKE ALL ON FUNCTION central.situacao_dos_servicos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.situacao_dos_servicos() TO authenticated, service_role;
