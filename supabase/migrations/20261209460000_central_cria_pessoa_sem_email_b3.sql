ALTER TABLE central.usuario ADD COLUMN nome_de_usuario text;

CREATE UNIQUE INDEX usuario_nome_de_usuario_lower_uq ON central.usuario (lower(nome_de_usuario))
  WHERE nome_de_usuario IS NOT NULL;

ALTER TABLE central.usuario ADD CONSTRAINT usuario_nome_de_usuario_ck CHECK (
  nome_de_usuario IS NULL OR nome_de_usuario ~ '^[a-z0-9][a-z0-9._-]{2,31}$'
);

CREATE TABLE central.codigo_provisorio (
  usuario_id uuid NOT NULL,
  codigo_hash text NOT NULL,
  expira_em timestamptz NOT NULL,
  erros integer NOT NULL DEFAULT 0,
  espera_ate timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codigo_provisorio_pk PRIMARY KEY (usuario_id),
  CONSTRAINT codigo_provisorio_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT codigo_provisorio_hash_ck CHECK (btrim(codigo_hash) <> ''),
  CONSTRAINT codigo_provisorio_erros_ck CHECK (erros >= 0),
  CONSTRAINT codigo_provisorio_expira_ck CHECK (expira_em > criado_em)
);

CREATE TABLE central.espera_do_primeiro_acesso (
  rede_hash text NOT NULL,
  erros integer NOT NULL DEFAULT 0,
  espera_ate timestamptz,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT espera_do_primeiro_acesso_pk PRIMARY KEY (rede_hash),
  CONSTRAINT espera_do_primeiro_acesso_rede_ck CHECK (btrim(rede_hash) <> ''),
  CONSTRAINT espera_do_primeiro_acesso_erros_ck CHECK (erros >= 0)
);

ALTER TABLE central.codigo_provisorio ENABLE ROW LEVEL SECURITY;
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.codigo_provisorio AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
REVOKE ALL ON central.codigo_provisorio FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON central.codigo_provisorio TO service_role;

ALTER TABLE central.espera_do_primeiro_acesso ENABLE ROW LEVEL SECURITY;
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.espera_do_primeiro_acesso AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
REVOKE ALL ON central.espera_do_primeiro_acesso FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON central.espera_do_primeiro_acesso TO service_role;

CREATE FUNCTION central.criar_pessoa_sem_email(
  p_usuario_id uuid,
  p_fazenda_id uuid,
  p_usuario_autor_id uuid,
  p_nome text,
  p_nome_de_usuario text,
  p_email text,
  p_perfil text,
  p_retiros uuid[],
  p_codigo_hash text,
  p_expira_em timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_nome_de_usuario text := lower(btrim(p_nome_de_usuario));
BEGIN
  IF p_perfil NOT IN ('gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura') THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: perfil inválido (%)', p_perfil
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_perfil = 'capataz' AND coalesce(cardinality(p_retiros), 0) = 0 THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: o capataz precisa de pelo menos um retiro'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_perfil <> 'capataz' AND coalesce(cardinality(p_retiros), 0) > 0 THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: só o capataz recebe retiros'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(p_retiros) AS r(retiro_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM central.retiro ret
      WHERE ret.id = r.retiro_id AND ret.fazenda_id = p_fazenda_id AND ret.ativo
    )
  ) THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: retiro fora da fazenda'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF v_nome_de_usuario !~ '^[a-z0-9][a-z0-9._-]{2,31}$' THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: nome de usuário inválido'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  PERFORM set_config('central.autor_id', p_usuario_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);

  INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio, nome_de_usuario)
  VALUES (p_usuario_id, btrim(p_nome), p_email, 'fazenda', false, v_nome_de_usuario);

  INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros)
  VALUES (gen_random_uuid(), p_usuario_id, p_fazenda_id, p_perfil, coalesce(p_retiros, '{}'::uuid[]));

  INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), p_usuario_id, p_fazenda_id, 'usuario_fazenda', 'usuario_fazenda');

  INSERT INTO central.codigo_provisorio (usuario_id, codigo_hash, expira_em)
  VALUES (p_usuario_id, p_codigo_hash, p_expira_em);
END
$$;
REVOKE ALL ON FUNCTION central.criar_pessoa_sem_email(uuid, uuid, uuid, text, text, text, text, uuid[], text, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.criar_pessoa_sem_email(uuid, uuid, uuid, text, text, text, text, uuid[], text, timestamptz)
  TO service_role;

CREATE FUNCTION central.trocar_codigo_provisorio(
  p_usuario_id uuid,
  p_codigo_hash text,
  p_expira_em timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM central.codigo_provisorio WHERE usuario_id = p_usuario_id;
  INSERT INTO central.codigo_provisorio (usuario_id, codigo_hash, expira_em)
  VALUES (p_usuario_id, p_codigo_hash, p_expira_em);
END
$$;
REVOKE ALL ON FUNCTION central.trocar_codigo_provisorio(uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.trocar_codigo_provisorio(uuid, text, timestamptz) TO service_role;

CREATE FUNCTION central.consumir_codigo_provisorio(p_usuario_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM central.codigo_provisorio WHERE usuario_id = p_usuario_id
$$;
REVOKE ALL ON FUNCTION central.consumir_codigo_provisorio(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.consumir_codigo_provisorio(uuid) TO service_role;

CREATE FUNCTION central.avisar_dono_do_codigo(
  p_dono_id uuid,
  p_fazenda_id uuid,
  p_usuario_id uuid,
  p_ocorrencia text,
  p_nome text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_dono_id IS NULL THEN
    RAISE EXCEPTION 'central.avisar_dono_do_codigo: a fazenda não tem dono ou admin para avisar'
      USING ERRCODE = 'no_data_found';
  END IF;

  PERFORM central.avisar_com_ocorrencia(
    ARRAY[p_dono_id],
    p_fazenda_id,
    'codigo_provisorio',
    p_usuario_id,
    p_ocorrencia || ':erro5',
    'warning',
    'Cinco erros no código de primeiro acesso',
    'A pessoa ' || coalesce(p_nome, '') || ' errou o código provisório cinco vezes seguidas.'
  );
END
$$;
REVOKE ALL ON FUNCTION central.avisar_dono_do_codigo(uuid, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.avisar_dono_do_codigo(uuid, uuid, uuid, text, text) TO service_role;

CREATE FUNCTION central.registrar_erro_da_rede(
  p_rede_hash text,
  p_agora timestamptz,
  p_esperas_em_minutos integer[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_erros integer;
  v_espera integer;
BEGIN
  INSERT INTO central.espera_do_primeiro_acesso AS e (rede_hash, erros, espera_ate, atualizado_em)
  VALUES (p_rede_hash, 1, p_agora + make_interval(mins => p_esperas_em_minutos[1]), p_agora)
  ON CONFLICT (rede_hash) DO UPDATE
    SET erros = CASE
        WHEN e.atualizado_em < p_agora - interval '24 hours' THEN 1
        ELSE e.erros + 1
      END,
        atualizado_em = p_agora
  RETURNING erros INTO v_erros;

  v_espera := p_esperas_em_minutos[least(v_erros, array_length(p_esperas_em_minutos, 1))];

  UPDATE central.espera_do_primeiro_acesso
  SET espera_ate = p_agora + make_interval(mins => v_espera), atualizado_em = p_agora
  WHERE rede_hash = p_rede_hash;
END
$$;
REVOKE ALL ON FUNCTION central.registrar_erro_da_rede(text, timestamptz, integer[])
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.decidir_primeiro_acesso(
  p_nome_de_usuario text,
  p_codigo_hash text,
  p_rede_hash text,
  p_agora timestamptz,
  p_esperas_em_minutos integer[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario central.usuario;
  v_codigo central.codigo_provisorio;
  v_rede central.espera_do_primeiro_acesso;
  v_fazenda_id uuid;
  v_dono_id uuid;
  v_erros integer;
  v_espera integer;
  v_ocorrencia text;
BEGIN
  SELECT e.* INTO v_rede
  FROM central.espera_do_primeiro_acesso e
  WHERE e.rede_hash = p_rede_hash
  FOR UPDATE;

  IF FOUND AND v_rede.espera_ate IS NOT NULL AND v_rede.espera_ate > p_agora THEN
    RETURN jsonb_build_object('situacao', 'aguarde');
  END IF;

  SELECT u.* INTO v_usuario
  FROM central.usuario u
  WHERE u.ativo AND lower(u.nome_de_usuario) = lower(btrim(p_nome_de_usuario));

  IF NOT FOUND THEN
    PERFORM central.registrar_erro_da_rede(p_rede_hash, p_agora, p_esperas_em_minutos);
    RETURN jsonb_build_object('situacao', 'desconhecido');
  END IF;

  SELECT c.* INTO v_codigo
  FROM central.codigo_provisorio c
  WHERE c.usuario_id = v_usuario.id
  FOR UPDATE;

  IF NOT FOUND THEN
    PERFORM central.registrar_erro_da_rede(p_rede_hash, p_agora, p_esperas_em_minutos);
    RETURN jsonb_build_object('situacao', 'desconhecido');
  END IF;

  IF v_codigo.espera_ate IS NOT NULL AND v_codigo.espera_ate > p_agora THEN
    RETURN jsonb_build_object('situacao', 'aguarde');
  END IF;

  SELECT uf.fazenda_id INTO v_fazenda_id
  FROM central.usuario_fazenda uf
  WHERE uf.usuario_id = v_usuario.id AND uf.ativo
  ORDER BY uf.criado_em
  LIMIT 1;

  IF v_fazenda_id IS NULL THEN
    PERFORM central.registrar_erro_da_rede(p_rede_hash, p_agora, p_esperas_em_minutos);
    RETURN jsonb_build_object('situacao', 'desconhecido');
  END IF;

  SELECT vf.usuario_id INTO v_dono_id
  FROM central.vinculo_fazenda vf
  WHERE vf.fazenda_id = v_fazenda_id AND vf.papel_vinculo = 'dono_cliente'
  ORDER BY vf.criado_em
  LIMIT 1;

  IF v_dono_id IS NULL THEN
    SELECT uf.usuario_id INTO v_dono_id
    FROM central.usuario_fazenda uf
    WHERE uf.fazenda_id = v_fazenda_id AND uf.perfil = 'admin' AND uf.ativo
    ORDER BY uf.criado_em
    LIMIT 1;
  END IF;

  v_ocorrencia := 'primeiro-acesso:' || v_usuario.id::text || ':' || to_char(v_codigo.criado_em, 'YYYYMMDDHH24MISS');

  IF v_codigo.expira_em <= p_agora THEN
    PERFORM central.registrar_erro_da_rede(p_rede_hash, p_agora, p_esperas_em_minutos);
    RETURN jsonb_build_object('situacao', 'vencido');
  END IF;

  IF v_codigo.codigo_hash <> p_codigo_hash THEN
    v_erros := v_codigo.erros + 1;
    v_espera := p_esperas_em_minutos[least(v_erros, array_length(p_esperas_em_minutos, 1))];

    UPDATE central.codigo_provisorio
    SET erros = v_erros, espera_ate = p_agora + make_interval(mins => v_espera), atualizado_em = p_agora
    WHERE usuario_id = v_usuario.id;

    PERFORM central.registrar_erro_da_rede(p_rede_hash, p_agora, p_esperas_em_minutos);

    RETURN jsonb_build_object(
      'situacao', 'recusado',
      'usuario_id', v_usuario.id,
      'fazenda_id', v_fazenda_id,
      'dono_id', v_dono_id,
      'ocorrencia', v_ocorrencia,
      'avisar', v_erros = 5
    );
  END IF;

  RETURN jsonb_build_object(
    'situacao', 'ok',
    'usuario_id', v_usuario.id,
    'email', v_usuario.email,
    'fazenda_id', v_fazenda_id,
    'dono_id', v_dono_id,
    'ocorrencia', v_ocorrencia
  );
END
$$;
REVOKE ALL ON FUNCTION central.decidir_primeiro_acesso(text, text, text, timestamptz, integer[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.decidir_primeiro_acesso(text, text, text, timestamptz, integer[]) TO service_role;
