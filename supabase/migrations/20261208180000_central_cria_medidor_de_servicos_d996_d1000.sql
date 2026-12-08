CREATE TABLE central.servico_externo (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  servico text NOT NULL,
  ligado boolean NOT NULL DEFAULT false,
  tipo_de_limite text NOT NULL,
  limite numeric(14, 2),
  limite_por_pessoa numeric(14, 2),
  somente_no_cliente boolean NOT NULL DEFAULT false,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT servico_externo_pk PRIMARY KEY (id),
  CONSTRAINT servico_externo_servico_uq UNIQUE (servico),
  CONSTRAINT servico_externo_servico_ck CHECK (
    servico IN ('email', 'push', 'ia', 'transcricao', 'whatsapp', 'satelite', 'clima', 'cotacoes', 'sentry')
  ),
  CONSTRAINT servico_externo_tipo_de_limite_ck CHECK (
    tipo_de_limite IN ('reais_por_mes', 'quantidade_por_dia', 'quantidade_por_mes', 'sem_limite')
  ),
  CONSTRAINT servico_externo_limite_ck CHECK (
    (tipo_de_limite = 'sem_limite' AND limite IS NULL)
    OR (tipo_de_limite <> 'sem_limite' AND limite IS NOT NULL AND limite >= 0)
  ),
  CONSTRAINT servico_externo_limite_por_pessoa_ck CHECK (
    limite_por_pessoa IS NULL
    OR (limite_por_pessoa >= 0 AND tipo_de_limite <> 'sem_limite')
  ),
  CONSTRAINT servico_externo_somente_no_cliente_ck CHECK (somente_no_cliente = (servico IN ('sentry', 'satelite')))
);

CREATE TABLE central.consumo_de_servico (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  servico text NOT NULL,
  dia date NOT NULL,
  mes date NOT NULL,
  pessoa_id uuid,
  quantidade numeric(14, 2) NOT NULL DEFAULT 0,
  custo numeric(14, 2) NOT NULL DEFAULT 0,
  confirmado_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT consumo_de_servico_pk PRIMARY KEY (id),
  CONSTRAINT consumo_de_servico_servico_fk FOREIGN KEY (servico) REFERENCES central.servico_externo (servico),
  CONSTRAINT consumo_de_servico_pessoa_id_fk FOREIGN KEY (pessoa_id) REFERENCES central.usuario (id),
  CONSTRAINT consumo_de_servico_mes_ck CHECK (mes = date_trunc('month', dia)::date),
  CONSTRAINT consumo_de_servico_valores_ck CHECK (
    quantidade >= 0 AND custo >= 0 AND (quantidade = 0 OR custo = 0)
  ),
  CONSTRAINT consumo_de_servico_confirmado_em_ck CHECK (confirmado_em IS NULL OR confirmado_em >= criado_em)
);
CREATE INDEX consumo_de_servico_servico_dia_pessoa_ix ON central.consumo_de_servico (servico, dia, pessoa_id);
CREATE INDEX consumo_de_servico_servico_mes_pessoa_ix ON central.consumo_de_servico (servico, mes, pessoa_id);
CREATE INDEX consumo_de_servico_pessoa_id_ix ON central.consumo_de_servico (pessoa_id) WHERE pessoa_id IS NOT NULL;

CREATE TABLE central.limite_do_plano_gratuito (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  limite text NOT NULL,
  capacidade_bytes bigint NOT NULL,
  percentual_de_aviso smallint NOT NULL DEFAULT 70,
  medido_bytes bigint,
  medido_em timestamptz,
  avisado_em timestamptz,
  CONSTRAINT limite_do_plano_gratuito_pk PRIMARY KEY (id),
  CONSTRAINT limite_do_plano_gratuito_limite_uq UNIQUE (limite),
  CONSTRAINT limite_do_plano_gratuito_limite_ck CHECK (limite IN ('banco', 'arquivos')),
  CONSTRAINT limite_do_plano_gratuito_capacidade_ck CHECK (capacidade_bytes > 0),
  CONSTRAINT limite_do_plano_gratuito_percentual_ck CHECK (percentual_de_aviso BETWEEN 1 AND 100),
  CONSTRAINT limite_do_plano_gratuito_medido_ck CHECK (medido_bytes IS NULL OR medido_bytes >= 0)
);

ALTER TABLE central.servico_externo ENABLE ROW LEVEL SECURITY;
CREATE POLICY servico_externo_le_a_diretoria ON central.servico_externo
  FOR SELECT TO authenticated
  USING ((SELECT central.sou_da_diretoria()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.servico_externo AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER servico_externo_recusa_delete BEFORE DELETE ON central.servico_externo
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER servico_externo_audita AFTER INSERT OR UPDATE ON central.servico_externo
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.servico_externo FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.servico_externo TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.servico_externo TO service_role;

ALTER TABLE central.consumo_de_servico ENABLE ROW LEVEL SECURITY;
CREATE POLICY consumo_de_servico_le_a_diretoria ON central.consumo_de_servico
  FOR SELECT TO authenticated
  USING ((SELECT central.sou_da_diretoria()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.consumo_de_servico AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER consumo_de_servico_recusa_delete BEFORE DELETE ON central.consumo_de_servico
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.consumo_de_servico FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.consumo_de_servico TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.consumo_de_servico TO service_role;

ALTER TABLE central.limite_do_plano_gratuito ENABLE ROW LEVEL SECURITY;
CREATE POLICY limite_do_plano_gratuito_le_a_diretoria ON central.limite_do_plano_gratuito
  FOR SELECT TO authenticated
  USING ((SELECT central.sou_da_diretoria()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.limite_do_plano_gratuito AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER limite_do_plano_gratuito_recusa_delete BEFORE DELETE ON central.limite_do_plano_gratuito
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.limite_do_plano_gratuito FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.limite_do_plano_gratuito TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.limite_do_plano_gratuito TO service_role;

CREATE FUNCTION central.pessoas_da_diretoria_e_do_suporte()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(array_agg(DISTINCT em.usuario_id), '{}')
  FROM central.equipe_maxima em
  WHERE em.ativo AND em.papel IN ('diretoria', 'diretoria_tecnica', 'suporte')
$$;
REVOKE ALL ON FUNCTION central.pessoas_da_diretoria_e_do_suporte() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pessoas_da_diretoria_e_do_suporte() TO service_role;

CREATE FUNCTION central.situacao_dos_servicos()
RETURNS TABLE (servico text, ligado boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.servico, s.ligado
  FROM central.servico_externo s
  ORDER BY s.servico
$$;
REVOKE ALL ON FUNCTION central.situacao_dos_servicos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.situacao_dos_servicos() TO authenticated;
GRANT EXECUTE ON FUNCTION central.situacao_dos_servicos() TO service_role;

CREATE VIEW central.estado_dos_servicos WITH (security_invoker = true) AS
  SELECT servico, ligado FROM central.situacao_dos_servicos();
REVOKE ALL ON central.estado_dos_servicos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.estado_dos_servicos TO authenticated;
GRANT SELECT ON central.estado_dos_servicos TO service_role;

CREATE FUNCTION central.reservar_consumo(
  p_servico text,
  p_quantidade_ou_custo numeric,
  p_pessoa_id uuid DEFAULT NULL
)
RETURNS TABLE (liberado boolean, motivo text, reserva_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_servico central.servico_externo;
  v_dia date;
  v_mes date;
  v_usado numeric;
  v_da_pessoa numeric;
  v_quantidade numeric;
  v_custo numeric;
  v_reserva uuid;
BEGIN
  IF p_quantidade_ou_custo IS NULL OR p_quantidade_ou_custo < 0 THEN
    RAISE EXCEPTION 'central.reservar_consumo: quantidade ou custo inválido'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT s.* INTO v_servico
  FROM central.servico_externo s
  WHERE s.servico = p_servico
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.reservar_consumo: serviço desconhecido (%)', p_servico
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF NOT v_servico.ligado THEN
    RETURN QUERY SELECT false, 'servico_desligado'::text, NULL::uuid;
    RETURN;
  END IF;

  IF v_servico.somente_no_cliente THEN
    RETURN QUERY SELECT true, NULL::text, NULL::uuid;
    RETURN;
  END IF;

  v_dia := (now() AT TIME ZONE 'UTC')::date;
  v_mes := date_trunc('month', v_dia)::date;
  v_quantidade := CASE WHEN v_servico.tipo_de_limite = 'reais_por_mes' THEN 0 ELSE p_quantidade_ou_custo END;
  v_custo := CASE WHEN v_servico.tipo_de_limite = 'reais_por_mes' THEN p_quantidade_ou_custo ELSE 0 END;

  IF v_servico.tipo_de_limite = 'quantidade_por_dia' THEN
    SELECT coalesce(sum(c.quantidade), 0) INTO v_usado
    FROM central.consumo_de_servico c
    WHERE c.servico = p_servico AND c.dia = v_dia;
    IF v_usado + v_quantidade > v_servico.limite THEN
      RETURN QUERY SELECT false, 'limite_diario'::text, NULL::uuid;
      RETURN;
    END IF;
  ELSIF v_servico.tipo_de_limite = 'quantidade_por_mes' THEN
    SELECT coalesce(sum(c.quantidade), 0) INTO v_usado
    FROM central.consumo_de_servico c
    WHERE c.servico = p_servico AND c.mes = v_mes;
    IF v_usado + v_quantidade > v_servico.limite THEN
      RETURN QUERY SELECT false, 'limite_mensal'::text, NULL::uuid;
      RETURN;
    END IF;
  ELSIF v_servico.tipo_de_limite = 'reais_por_mes' THEN
    SELECT coalesce(sum(c.custo), 0) INTO v_usado
    FROM central.consumo_de_servico c
    WHERE c.servico = p_servico AND c.mes = v_mes;
    IF v_usado + v_custo > v_servico.limite THEN
      RETURN QUERY SELECT false, 'limite_de_custo'::text, NULL::uuid;
      RETURN;
    END IF;
  END IF;

  IF p_pessoa_id IS NOT NULL AND v_servico.limite_por_pessoa IS NOT NULL THEN
    IF v_servico.tipo_de_limite = 'quantidade_por_dia' THEN
      SELECT coalesce(sum(c.quantidade), 0) INTO v_da_pessoa
      FROM central.consumo_de_servico c
      WHERE c.servico = p_servico AND c.dia = v_dia AND c.pessoa_id = p_pessoa_id;
    ELSIF v_servico.tipo_de_limite = 'reais_por_mes' THEN
      SELECT coalesce(sum(c.custo), 0) INTO v_da_pessoa
      FROM central.consumo_de_servico c
      WHERE c.servico = p_servico AND c.mes = v_mes AND c.pessoa_id = p_pessoa_id;
    ELSE
      SELECT coalesce(sum(c.quantidade), 0) INTO v_da_pessoa
      FROM central.consumo_de_servico c
      WHERE c.servico = p_servico AND c.mes = v_mes AND c.pessoa_id = p_pessoa_id;
    END IF;
    IF v_da_pessoa + p_quantidade_ou_custo > v_servico.limite_por_pessoa THEN
      RETURN QUERY SELECT false, 'limite_da_pessoa'::text, NULL::uuid;
      RETURN;
    END IF;
  END IF;

  INSERT INTO central.consumo_de_servico (servico, dia, mes, pessoa_id, quantidade, custo)
  VALUES (p_servico, v_dia, v_mes, p_pessoa_id, v_quantidade, v_custo)
  RETURNING id INTO v_reserva;

  RETURN QUERY SELECT true, NULL::text, v_reserva;
END
$$;
REVOKE ALL ON FUNCTION central.reservar_consumo(text, numeric, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.reservar_consumo(text, numeric, uuid) TO service_role;

CREATE FUNCTION central.confirmar_consumo(
  p_reserva_id uuid,
  p_quantidade_ou_custo numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_reserva central.consumo_de_servico;
  v_tipo text;
  v_reservado numeric;
BEGIN
  IF p_quantidade_ou_custo IS NULL OR p_quantidade_ou_custo < 0 THEN
    RAISE EXCEPTION 'central.confirmar_consumo: quantidade ou custo inválido'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT c.* INTO v_reserva
  FROM central.consumo_de_servico c
  WHERE c.id = p_reserva_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.confirmar_consumo: reserva desconhecida (%)', p_reserva_id
      USING ERRCODE = 'no_data_found';
  END IF;

  IF v_reserva.confirmado_em IS NOT NULL THEN
    RAISE EXCEPTION 'central.confirmar_consumo: reserva já confirmada (%)', p_reserva_id
      USING ERRCODE = 'object_not_in_prerequisite_state';
  END IF;

  SELECT s.tipo_de_limite INTO v_tipo
  FROM central.servico_externo s
  WHERE s.servico = v_reserva.servico;

  v_reservado := CASE WHEN v_tipo = 'reais_por_mes' THEN v_reserva.custo ELSE v_reserva.quantidade END;

  IF p_quantidade_ou_custo > v_reservado THEN
    RAISE EXCEPTION 'central.confirmar_consumo: consumo acima da reserva (%)', p_reserva_id
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  UPDATE central.consumo_de_servico
  SET quantidade = CASE WHEN v_tipo = 'reais_por_mes' THEN 0 ELSE p_quantidade_ou_custo END,
      custo = CASE WHEN v_tipo = 'reais_por_mes' THEN p_quantidade_ou_custo ELSE 0 END,
      confirmado_em = now()
  WHERE id = p_reserva_id;
END
$$;
REVOKE ALL ON FUNCTION central.confirmar_consumo(uuid, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.confirmar_consumo(uuid, numeric) TO service_role;

CREATE FUNCTION central.tamanho_dos_arquivos()
RETURNS bigint
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bytes bigint;
BEGIN
  IF to_regclass('storage.objects') IS NULL THEN
    RETURN 0;
  END IF;
  EXECUTE 'SELECT coalesce(sum((o.metadata ->> ''size'')::bigint), 0) FROM storage.objects o' INTO v_bytes;
  RETURN v_bytes;
END
$$;
REVOKE ALL ON FUNCTION central.tamanho_dos_arquivos() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.tamanho_dos_arquivos() TO service_role;

CREATE FUNCTION central.verificar_limites_do_plano_gratuito(
  p_banco_bytes bigint DEFAULT NULL,
  p_arquivos_bytes bigint DEFAULT NULL
)
RETURNS TABLE (
  limite text,
  capacidade_bytes bigint,
  usado_bytes bigint,
  percentual numeric,
  no_aviso boolean,
  avisado boolean,
  avisar_a uuid[]
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_limite central.limite_do_plano_gratuito;
  v_usado bigint;
  v_percentual numeric;
  v_pessoas uuid[];
BEGIN
  IF (p_banco_bytes IS NOT NULL AND p_banco_bytes < 0) OR (p_arquivos_bytes IS NOT NULL AND p_arquivos_bytes < 0) THEN
    RAISE EXCEPTION 'central.verificar_limites_do_plano_gratuito: tamanho inválido'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  FOR v_limite IN
    SELECT l.* FROM central.limite_do_plano_gratuito l ORDER BY l.limite FOR UPDATE
  LOOP
    v_usado := CASE v_limite.limite
      WHEN 'banco' THEN coalesce(p_banco_bytes, pg_database_size(current_database()))
      ELSE coalesce(p_arquivos_bytes, central.tamanho_dos_arquivos())
    END;
    v_percentual := round(v_usado * 100.0 / v_limite.capacidade_bytes, 1);
    v_pessoas := CASE
      WHEN v_limite.avisado_em IS NULL AND v_percentual >= v_limite.percentual_de_aviso
        THEN central.pessoas_da_diretoria_e_do_suporte()
      ELSE '{}'::uuid[]
    END;

    UPDATE central.limite_do_plano_gratuito
    SET medido_bytes = v_usado, medido_em = now()
    WHERE id = v_limite.id;

    RETURN QUERY SELECT
      v_limite.limite,
      v_limite.capacidade_bytes,
      v_usado,
      v_percentual,
      (v_percentual >= v_limite.percentual_de_aviso),
      (v_limite.avisado_em IS NOT NULL),
      v_pessoas;
  END LOOP;
END
$$;
REVOKE ALL ON FUNCTION central.verificar_limites_do_plano_gratuito(bigint, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.verificar_limites_do_plano_gratuito(bigint, bigint) TO service_role;

CREATE FUNCTION central.registrar_aviso_do_limite(p_limite text)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_avisado_em timestamptz;
BEGIN
  UPDATE central.limite_do_plano_gratuito
  SET avisado_em = coalesce(avisado_em, now())
  WHERE limite = p_limite
  RETURNING avisado_em INTO v_avisado_em;

  IF v_avisado_em IS NULL THEN
    RAISE EXCEPTION 'central.registrar_aviso_do_limite: limite desconhecido (%)', p_limite
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  RETURN v_avisado_em;
END
$$;
REVOKE ALL ON FUNCTION central.registrar_aviso_do_limite(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_aviso_do_limite(text) TO service_role;


INSERT INTO central.servico_externo (servico, ligado, tipo_de_limite, limite, somente_no_cliente) VALUES
  ('email', true, 'quantidade_por_dia', 200, false),
  ('push', true, 'quantidade_por_dia', 2000, false),
  ('sentry', true, 'quantidade_por_mes', 5000, true),
  ('ia', false, 'reais_por_mes', 60, false),
  ('transcricao', false, 'reais_por_mes', 25, false),
  ('whatsapp', false, 'reais_por_mes', 30, false),
  ('satelite', false, 'quantidade_por_mes', 2000000, true),
  ('clima', false, 'quantidade_por_dia', 1000, false),
  ('cotacoes', false, 'reais_por_mes', 0, false)
ON CONFLICT ON CONSTRAINT servico_externo_servico_uq DO NOTHING;

INSERT INTO central.limite_do_plano_gratuito (limite, capacidade_bytes) VALUES
  ('banco', 524288000),
  ('arquivos', 1073741824)
ON CONFLICT ON CONSTRAINT limite_do_plano_gratuito_limite_uq DO NOTHING;
