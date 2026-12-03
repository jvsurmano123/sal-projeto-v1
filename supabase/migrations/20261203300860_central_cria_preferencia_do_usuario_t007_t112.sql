CREATE FUNCTION central.canais_de_aviso_validos(p_canais jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_typeof(p_canais) = 'object'
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(p_canais) AS t(tipo, canais)
      WHERE t.tipo NOT IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega')
        OR jsonb_typeof(t.canais) <> 'array'
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(t.canais) AS c(canal)
          WHERE jsonb_typeof(c.canal) <> 'string' OR c.canal #>> '{}' NOT IN ('central', 'push', 'whatsapp', 'email')
        )
    )
$$;
REVOKE ALL ON FUNCTION central.canais_de_aviso_validos(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.canais_de_aviso_validos(jsonb) TO authenticated, service_role;

CREATE TABLE central.preferencia_do_usuario (
  id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  versao integer NOT NULL,
  tema text NOT NULL,
  fotos_so_no_wifi boolean NOT NULL,
  canais jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT preferencia_do_usuario_pk PRIMARY KEY (id),
  CONSTRAINT preferencia_do_usuario_id_ck CHECK (id = usuario_id),
  CONSTRAINT preferencia_do_usuario_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT preferencia_do_usuario_versao_ck CHECK (versao >= 1),
  CONSTRAINT preferencia_do_usuario_tema_ck CHECK (tema IN ('aparelho', 'claro', 'escuro')),
  CONSTRAINT preferencia_do_usuario_canais_ck CHECK (central.canais_de_aviso_validos(canais))
);
CREATE INDEX preferencia_do_usuario_usuario_id_ix ON central.preferencia_do_usuario (usuario_id);

ALTER TABLE central.preferencia_do_usuario ENABLE ROW LEVEL SECURITY;
CREATE POLICY preferencia_do_usuario_le_as_proprias ON central.preferencia_do_usuario
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.preferencia_do_usuario AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER preferencia_do_usuario_recusa_delete BEFORE DELETE ON central.preferencia_do_usuario
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER preferencia_do_usuario_audita AFTER INSERT OR UPDATE ON central.preferencia_do_usuario
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.preferencia_do_usuario FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.preferencia_do_usuario TO authenticated;

CREATE FUNCTION central.salvar_minhas_preferencias(
  p_versao_esperada integer, p_tema text, p_fotos_so_no_wifi boolean, p_canais jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
  v_atual central.preferencia_do_usuario;
BEGIN
  IF v_eu IS NULL OR NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = v_eu AND u.ativo) THEN
    RAISE EXCEPTION 'central.preferencia_do_usuario: sem pessoa na sessão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.preferencia_do_usuario: falta o segundo fator' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.preferencia_do_usuario:' || v_eu::text, 0));
  SELECT * INTO v_atual FROM central.preferencia_do_usuario p WHERE p.usuario_id = v_eu;
  IF coalesce(v_atual.versao, 0) <> p_versao_esperada THEN
    RAISE EXCEPTION 'central.preferencia_do_usuario: as preferências mudaram depois da leitura' USING ERRCODE = 'serialization_failure';
  END IF;
  PERFORM set_config('central.autor_id', v_eu::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.preferencia_do_usuario (id, usuario_id, versao, tema, fotos_so_no_wifi, canais)
  VALUES (
    v_eu, v_eu, p_versao_esperada + 1,
    coalesce(p_tema, v_atual.tema, 'aparelho'),
    coalesce(p_fotos_so_no_wifi, v_atual.fotos_so_no_wifi, true),
    coalesce(p_canais, v_atual.canais, '{}'::jsonb)
  )
  ON CONFLICT (id) DO UPDATE SET versao = EXCLUDED.versao,
    tema = EXCLUDED.tema,
    fotos_so_no_wifi = EXCLUDED.fotos_so_no_wifi,
    canais = EXCLUDED.canais,
    atualizado_em = now();
  RETURN p_versao_esperada + 1;
END
$$;
REVOKE ALL ON FUNCTION central.salvar_minhas_preferencias(integer, text, boolean, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.salvar_minhas_preferencias(integer, text, boolean, jsonb) TO authenticated;
