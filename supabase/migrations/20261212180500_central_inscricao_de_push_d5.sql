CREATE TABLE central.inscricao_de_push (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL,
  endpoint text NOT NULL,
  chave_p256dh text NOT NULL,
  chave_auth text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inscricao_de_push_pk PRIMARY KEY (id),
  CONSTRAINT inscricao_de_push_endpoint_uq UNIQUE (endpoint),
  CONSTRAINT inscricao_de_push_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT inscricao_de_push_endpoint_ck CHECK (endpoint LIKE 'https://%' AND char_length(endpoint) <= 2048),
  CONSTRAINT inscricao_de_push_chave_p256dh_ck CHECK (chave_p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  CONSTRAINT inscricao_de_push_chave_auth_ck CHECK (chave_auth ~ '^[A-Za-z0-9_-]{16,32}$')
);
CREATE INDEX inscricao_de_push_usuario_id_ix ON central.inscricao_de_push (usuario_id);

ALTER TABLE central.inscricao_de_push ENABLE ROW LEVEL SECURITY;
CREATE POLICY inscricao_de_push_le_as_proprias ON central.inscricao_de_push
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.inscricao_de_push AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
REVOKE ALL ON central.inscricao_de_push FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.inscricao_de_push TO authenticated;
GRANT SELECT, DELETE ON central.inscricao_de_push TO service_role;

CREATE FUNCTION central.registrar_inscricao_de_push(p_endpoint text, p_p256dh text, p_auth text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
  v_id uuid;
BEGIN
  IF v_eu IS NULL OR NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = v_eu AND u.ativo) THEN
    RAISE EXCEPTION 'central.inscricao_de_push: sem pessoa na sessão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.inscricao_de_push: falta o segundo fator' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.inscricao_de_push:' || v_eu::text, 0));
  INSERT INTO central.inscricao_de_push (usuario_id, endpoint, chave_p256dh, chave_auth, atualizado_em)
  VALUES (v_eu, p_endpoint, p_p256dh, p_auth, clock_timestamp())
  ON CONFLICT ON CONSTRAINT inscricao_de_push_endpoint_uq DO UPDATE SET
    usuario_id = EXCLUDED.usuario_id,
    chave_p256dh = EXCLUDED.chave_p256dh,
    chave_auth = EXCLUDED.chave_auth,
    atualizado_em = EXCLUDED.atualizado_em
  RETURNING id INTO v_id;
  DELETE FROM central.inscricao_de_push i
  WHERE i.usuario_id = v_eu
    AND i.id IN (
      SELECT antiga.id FROM central.inscricao_de_push antiga
      WHERE antiga.usuario_id = v_eu
      ORDER BY antiga.atualizado_em DESC, antiga.id
      OFFSET 10
    );
  RETURN v_id;
END
$$;
REVOKE ALL ON FUNCTION central.registrar_inscricao_de_push(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.registrar_inscricao_de_push(text, text, text) TO authenticated;

CREATE FUNCTION central.apagar_inscricao_de_push(p_endpoint text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
  v_apagadas integer;
BEGIN
  IF v_eu IS NULL OR NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.inscricao_de_push: sem sessão válida' USING ERRCODE = 'insufficient_privilege';
  END IF;
  DELETE FROM central.inscricao_de_push i WHERE i.endpoint = p_endpoint AND i.usuario_id = v_eu;
  GET DIAGNOSTICS v_apagadas = ROW_COUNT;
  RETURN v_apagadas;
END
$$;
REVOKE ALL ON FUNCTION central.apagar_inscricao_de_push(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.apagar_inscricao_de_push(text) TO authenticated;

CREATE FUNCTION central.marcar_push_sem_inscricao(p_aviso_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO central.entrega_do_aviso (aviso_id, canal, situacao, tentativas, erro)
  VALUES (p_aviso_id, 'push', 'descartado', 1, 'sem_inscricao')
  ON CONFLICT (aviso_id, canal) DO UPDATE SET
    situacao = 'descartado',
    tentativas = central.entrega_do_aviso.tentativas + 1,
    erro = 'sem_inscricao'
  WHERE central.entrega_do_aviso.situacao <> 'entregue'
$$;
REVOKE ALL ON FUNCTION central.marcar_push_sem_inscricao(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.marcar_push_sem_inscricao(uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.avisos_pendentes(p_limite integer) RETURNS SETOF jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', a.id,
    'usuario_id', a.usuario_id,
    'origem', a.origem,
    'origem_id', a.origem_id,
    'ocorrencia', a.ocorrencia,
    'assunto', a.assunto,
    'titulo', a.titulo,
    'texto', a.texto,
    'email', u.email,
    'fazenda_id', a.fazenda_id,
    'tipo_da_pessoa', u.tipo,
    'reserva_por_email', coalesce(d.push_sem_inscricao, false),
    'canais', coalesce(p.canais, '{}'::jsonb),
    'entregues', f.finalizados
  )
  FROM central.aviso_do_usuario a
  JOIN central.usuario u ON u.id = a.usuario_id
  LEFT JOIN central.preferencia_do_usuario p ON p.usuario_id = a.usuario_id
  LEFT JOIN LATERAL (
    SELECT array_agg(e.canal) FILTER (
      WHERE e.situacao IN ('entregue', 'sem_cota', 'descartado') OR (e.situacao = 'falhou' AND e.tentativas >= 3)
    ) AS finalizados,
    bool_or(e.canal = 'push' AND e.erro = 'sem_inscricao') AS push_sem_inscricao
    FROM central.entrega_do_aviso e
    WHERE e.aviso_id = a.id
  ) d ON true
  CROSS JOIN LATERAL (
    SELECT coalesce(d.finalizados, '{}'::text[])
      || CASE WHEN a.criado_em < now() - interval '1 hour' THEN ARRAY['push'] ELSE '{}'::text[] END AS finalizados
  ) f
  WHERE u.ativo
    AND NOT (f.finalizados @> ARRAY['central', 'email', 'push'])
  ORDER BY a.criado_em, a.id
  LIMIT greatest(p_limite, 0)
$$;
