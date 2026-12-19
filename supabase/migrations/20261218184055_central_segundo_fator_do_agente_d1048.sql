CREATE TABLE central.confirmacao_de_agente (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL,
  cliente_oauth_id uuid NOT NULL,
  autorizacao_id text NOT NULL,
  confirmada_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT confirmacao_de_agente_pk PRIMARY KEY (id),
  CONSTRAINT confirmacao_de_agente_autorizacao_uq UNIQUE (autorizacao_id),
  CONSTRAINT confirmacao_de_agente_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id)
);
CREATE INDEX confirmacao_de_agente_usuario_cliente_ix
  ON central.confirmacao_de_agente (usuario_id, cliente_oauth_id, confirmada_em);

ALTER TABLE central.confirmacao_de_agente ENABLE ROW LEVEL SECURITY;
CREATE POLICY confirmacao_de_agente_le_a_propria ON central.confirmacao_de_agente
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.confirmacao_de_agente AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER confirmacao_de_agente_recusa_delete BEFORE DELETE ON central.confirmacao_de_agente
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.confirmacao_de_agente FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.confirmacao_de_agente TO authenticated, service_role;

CREATE TABLE central.sessao_de_agente (
  sessao_id uuid NOT NULL,
  confirmacao_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  cliente_oauth_id uuid NOT NULL,
  vinculada_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sessao_de_agente_pk PRIMARY KEY (sessao_id),
  CONSTRAINT sessao_de_agente_confirmacao_uq UNIQUE (confirmacao_id),
  CONSTRAINT sessao_de_agente_confirmacao_id_fk FOREIGN KEY (confirmacao_id) REFERENCES central.confirmacao_de_agente (id),
  CONSTRAINT sessao_de_agente_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id)
);
CREATE INDEX sessao_de_agente_usuario_id_ix ON central.sessao_de_agente (usuario_id);

ALTER TABLE central.sessao_de_agente ENABLE ROW LEVEL SECURITY;
CREATE POLICY sessao_de_agente_le_a_propria ON central.sessao_de_agente
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.sessao_de_agente AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER sessao_de_agente_recusa_delete BEFORE DELETE ON central.sessao_de_agente
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.sessao_de_agente FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.sessao_de_agente TO authenticated, service_role;

CREATE FUNCTION central.uuid_da_sessao(p_claim text) RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN coalesce(auth.jwt() ->> p_claim, '') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      THEN (auth.jwt() ->> p_claim)::uuid
  END
$$;

REVOKE ALL ON FUNCTION central.uuid_da_sessao(text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION central.sessao_de_agente_confirmada() RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM central.sessao_de_agente s
    WHERE s.sessao_id = central.uuid_da_sessao('session_id')
      AND s.cliente_oauth_id = central.uuid_da_sessao('client_id')
      AND s.usuario_id = auth.uid()
  )
$$;

REVOKE ALL ON FUNCTION central.sessao_de_agente_confirmada() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION central.sessao_cumpre_o_segundo_fator() RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.sessao_de_pessoa_ativa()
    AND (
      coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      OR auth.uid() IS NULL
      OR NOT central.exige_segundo_fator(auth.uid())
      OR central.sessao_de_agente_confirmada()
    )
$$;

CREATE FUNCTION central.confirmar_conexao_de_agente(p_autorizacao text) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cliente uuid;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT central.sessao_de_pessoa_ativa() THEN
    RAISE EXCEPTION 'central.confirmacao_de_agente: sessão sem pessoa ativa' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF central.uuid_da_sessao('client_id') IS NOT NULL THEN
    RAISE EXCEPTION 'central.confirmacao_de_agente: um agente não confirma a própria conexão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' THEN
    RAISE EXCEPTION 'central.confirmacao_de_agente: confirme o código do autenticador antes' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT a.client_id INTO v_cliente
  FROM auth.oauth_authorizations a
  WHERE a.authorization_id = p_autorizacao
    AND a.status::text = 'pending'
    AND a.expires_at > now()
    AND (a.user_id IS NULL OR a.user_id = auth.uid());
  IF v_cliente IS NULL THEN
    RAISE EXCEPTION 'central.confirmacao_de_agente: pedido de conexão não encontrado ou vencido' USING ERRCODE = 'no_data_found';
  END IF;
  INSERT INTO central.confirmacao_de_agente (usuario_id, cliente_oauth_id, autorizacao_id)
  VALUES (auth.uid(), v_cliente, p_autorizacao)
  ON CONFLICT (autorizacao_id) DO NOTHING
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    SELECT c.id INTO v_id FROM central.confirmacao_de_agente c
    WHERE c.autorizacao_id = p_autorizacao AND c.usuario_id = auth.uid();
  END IF;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'central.confirmacao_de_agente: pedido de conexão de outra pessoa' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN v_id;
END
$$;

REVOKE ALL ON FUNCTION central.confirmar_conexao_de_agente(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.confirmar_conexao_de_agente(text) TO authenticated;

CREATE FUNCTION central.vincular_sessao_do_agente() RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario uuid := auth.uid();
  v_sessao uuid := central.uuid_da_sessao('session_id');
  v_cliente uuid := central.uuid_da_sessao('client_id');
  v_criada_em timestamptz;
  v_confirmacao uuid;
BEGIN
  IF v_usuario IS NULL OR v_sessao IS NULL OR v_cliente IS NULL OR NOT central.sessao_de_pessoa_ativa() THEN
    RETURN false;
  END IF;
  IF central.sessao_de_agente_confirmada() THEN
    RETURN true;
  END IF;
  SELECT s.created_at INTO v_criada_em
  FROM auth.sessions s
  WHERE s.id = v_sessao AND s.user_id = v_usuario;
  IF v_criada_em IS NULL THEN
    RETURN false;
  END IF;
  SELECT c.id INTO v_confirmacao
  FROM central.confirmacao_de_agente c
  WHERE c.usuario_id = v_usuario
    AND c.cliente_oauth_id = v_cliente
    AND c.confirmada_em <= v_criada_em
    AND v_criada_em <= c.confirmada_em + interval '15 minutes'
    AND NOT EXISTS (SELECT 1 FROM central.sessao_de_agente s WHERE s.confirmacao_id = c.id)
  ORDER BY c.confirmada_em DESC
  LIMIT 1
  FOR UPDATE;
  IF v_confirmacao IS NULL THEN
    RETURN false;
  END IF;
  INSERT INTO central.sessao_de_agente (sessao_id, confirmacao_id, usuario_id, cliente_oauth_id)
  VALUES (v_sessao, v_confirmacao, v_usuario, v_cliente)
  ON CONFLICT DO NOTHING;
  RETURN central.sessao_de_agente_confirmada();
END
$$;

REVOKE ALL ON FUNCTION central.vincular_sessao_do_agente() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.vincular_sessao_do_agente() TO authenticated;
