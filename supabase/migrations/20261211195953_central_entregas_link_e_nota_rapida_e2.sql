ALTER TABLE central.documento ADD COLUMN visita_id uuid;

ALTER TABLE central.documento
  ADD CONSTRAINT documento_visita_id_fk FOREIGN KEY (visita_id) REFERENCES central.visita (id);

ALTER TABLE central.documento ADD CONSTRAINT documento_visita_id_uq UNIQUE (visita_id);

ALTER TABLE central.documento
  ADD CONSTRAINT documento_visita_id_ck CHECK (visita_id IS NULL OR tipo = 'relatorio_visita');

CREATE FUNCTION central.json_da_entrega_do_relatorio(p_entrega_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', e.id,
    'fazenda_id', e.fazenda_id,
    'documento_versao_id', e.documento_versao_id,
    'arquivo_caminho', e.arquivo_caminho,
    'arquivo_sha256', e.arquivo_sha256,
    'arquivo_bytes', e.arquivo_bytes,
    'entregue_por', e.entregue_por,
    'entregue_em', e.entregue_em,
    'comentario_consultor', e.comentario_consultor,
    'documento_id', dv.documento_id,
    'numero', dv.numero
  )
  FROM central.entrega e
  JOIN central.documento_versao dv ON dv.id = e.documento_versao_id
  WHERE e.id = p_entrega_id
$$;

REVOKE ALL ON FUNCTION central.json_da_entrega_do_relatorio(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.json_da_entrega_do_relatorio(uuid) TO service_role;

CREATE FUNCTION central.ultima_entrega_do_relatorio(p_visita_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT central.json_da_entrega_do_relatorio(e.id)
  FROM central.documento d
  JOIN central.documento_versao dv ON dv.documento_id = d.id
  JOIN central.entrega e ON e.documento_versao_id = dv.id
  WHERE d.visita_id = p_visita_id
  ORDER BY dv.numero DESC, e.entregue_em DESC, e.id DESC
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION central.ultima_entrega_do_relatorio(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ultima_entrega_do_relatorio(uuid) TO service_role;

CREATE FUNCTION central.entregar_relatorio_da_visita(
  p_entrega_id uuid,
  p_visita_id uuid,
  p_documento_id uuid,
  p_versao_id uuid,
  p_numero integer,
  p_arquivo_caminho text,
  p_arquivo_sha256 text,
  p_arquivo_bytes bigint,
  p_autor_id uuid,
  p_entregue_em timestamptz,
  p_comentario text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_visita central.visita;
  v_fuso text;
  v_documento uuid;
  v_existente central.entrega;
  v_ultima jsonb;
  v_vigente integer;
BEGIN
  PERFORM central.marcar_autor_da_api(p_autor_id);
  SELECT * INTO v_visita FROM central.visita v WHERE v.id = p_visita_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'visita_inexistente' USING ERRCODE = 'no_data_found',
      DETAIL = 'central.entrega: a visita do relatório não existe (D-317)';
  END IF;
  IF v_visita.situacao <> 'concluida' OR v_visita.checkout_em IS NULL THEN
    RAISE EXCEPTION 'visita_sem_checkout' USING ERRCODE = 'check_violation',
      DETAIL = 'central.entrega: o relatório só é entregue depois do check-out da visita (D-317)';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.relatorio_visita:' || p_visita_id::text, 0));

  SELECT * INTO v_existente FROM central.entrega e WHERE e.id = p_entrega_id;
  IF FOUND THEN
    IF v_existente.fazenda_id <> v_visita.fazenda_id OR NOT EXISTS (
      SELECT 1
      FROM central.documento_versao dv
      JOIN central.documento d ON d.id = dv.documento_id
      WHERE dv.id = v_existente.documento_versao_id AND d.visita_id = p_visita_id
    ) THEN
      RAISE EXCEPTION 'central.entrega: a chave % já é de outra entrega (ENG-090)', p_entrega_id
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN central.json_da_entrega_do_relatorio(p_entrega_id);
  END IF;

  v_ultima := central.ultima_entrega_do_relatorio(p_visita_id);
  IF v_ultima IS NOT NULL
    AND v_ultima ->> 'arquivo_sha256' = p_arquivo_sha256
    AND (v_ultima ->> 'comentario_consultor') IS NOT DISTINCT FROM p_comentario THEN
    RETURN v_ultima;
  END IF;

  SELECT d.id INTO v_documento FROM central.documento d WHERE d.visita_id = p_visita_id;
  IF v_documento IS NULL THEN
    v_documento := p_documento_id;
    INSERT INTO central.documento (id, fazenda_id, tipo, ano, visita_id)
    VALUES (v_documento, v_visita.fazenda_id, 'relatorio_visita', extract(year FROM v_visita.dia)::integer, p_visita_id);
  END IF;

  SELECT coalesce(max(dv.numero), 0) INTO v_vigente FROM central.documento_versao dv WHERE dv.documento_id = v_documento;
  IF p_numero IS DISTINCT FROM v_vigente + 1 THEN
    RAISE EXCEPTION 'central.documento_versao: a versão % do relatório da visita não é a próxima (D-724)', p_numero
      USING ERRCODE = 'serialization_failure';
  END IF;

  SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = v_visita.fazenda_id;
  INSERT INTO central.documento_versao (
    id, fazenda_id, documento_id, numero, estado, vigente_desde, publicado_por, publicado_em, resumo_impacto
  )
  VALUES (
    p_versao_id, v_visita.fazenda_id, v_documento, p_numero, 'publicada', (p_entregue_em AT TIME ZONE v_fuso)::date,
    p_autor_id, now(), v_visita.objetivo
  );
  UPDATE central.documento
  SET estado = 'publicado', versao_publicada_id = p_versao_id, revisao = revisao + 1
  WHERE id = v_documento;

  INSERT INTO central.entrega (
    id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes,
    entregue_por, entregue_em, comentario_consultor
  )
  VALUES (
    p_entrega_id, v_visita.fazenda_id, p_versao_id, p_arquivo_caminho, p_arquivo_sha256, p_arquivo_bytes,
    p_autor_id, p_entregue_em, p_comentario
  );

  RETURN central.json_da_entrega_do_relatorio(p_entrega_id);
END
$$;

REVOKE ALL ON FUNCTION central.entregar_relatorio_da_visita(
  uuid, uuid, uuid, uuid, integer, text, text, bigint, uuid, timestamptz, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.entregar_relatorio_da_visita(
  uuid, uuid, uuid, uuid, integer, text, text, bigint, uuid, timestamptz, text
) TO service_role;

CREATE TABLE central.link_da_entrega (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  entrega_id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  token_hash text NOT NULL,
  criado_por uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  vence_em timestamptz NOT NULL,
  revogado_em timestamptz,
  revogado_por uuid,
  CONSTRAINT link_da_entrega_pk PRIMARY KEY (id),
  CONSTRAINT link_da_entrega_token_hash_uq UNIQUE (token_hash),
  CONSTRAINT link_da_entrega_entrega_id_fk FOREIGN KEY (entrega_id, fazenda_id)
    REFERENCES central.entrega (id, fazenda_id),
  CONSTRAINT link_da_entrega_criado_por_fk FOREIGN KEY (criado_por) REFERENCES central.usuario (id),
  CONSTRAINT link_da_entrega_revogado_por_fk FOREIGN KEY (revogado_por) REFERENCES central.usuario (id),
  CONSTRAINT link_da_entrega_token_hash_ck CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT link_da_entrega_vence_em_ck CHECK (vence_em > criado_em),
  CONSTRAINT link_da_entrega_revogado_ck CHECK ((revogado_em IS NULL) = (revogado_por IS NULL))
);

CREATE UNIQUE INDEX link_da_entrega_um_aberto_por_entrega_uq ON central.link_da_entrega (entrega_id)
  WHERE revogado_em IS NULL;
CREATE INDEX link_da_entrega_fazenda_id_ix ON central.link_da_entrega (fazenda_id);
CREATE INDEX link_da_entrega_entrega_id_fazenda_id_ix ON central.link_da_entrega (entrega_id, fazenda_id);
CREATE INDEX link_da_entrega_criado_por_ix ON central.link_da_entrega (criado_por);
CREATE INDEX link_da_entrega_revogado_por_ix ON central.link_da_entrega (revogado_por) WHERE revogado_por IS NOT NULL;

ALTER TABLE central.link_da_entrega ENABLE ROW LEVEL SECURITY;
CREATE POLICY link_da_entrega_le_por_vinculo ON central.link_da_entrega
  FOR SELECT TO authenticated
  USING (central.ve_pbc_e_entregas(fazenda_id));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.link_da_entrega AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER link_da_entrega_recusa_delete BEFORE DELETE ON central.link_da_entrega
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER link_da_entrega_audita AFTER INSERT OR UPDATE ON central.link_da_entrega
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.link_da_entrega FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT (id, entrega_id, fazenda_id, criado_por, criado_em, vence_em, revogado_em, revogado_por)
  ON central.link_da_entrega TO authenticated;
GRANT SELECT ON central.link_da_entrega TO service_role;

CREATE TABLE central.abertura_da_entrega (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL,
  entrega_id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  aberta_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT abertura_da_entrega_pk PRIMARY KEY (id),
  CONSTRAINT abertura_da_entrega_link_id_fk FOREIGN KEY (link_id) REFERENCES central.link_da_entrega (id),
  CONSTRAINT abertura_da_entrega_entrega_id_fk FOREIGN KEY (entrega_id, fazenda_id)
    REFERENCES central.entrega (id, fazenda_id)
);

CREATE INDEX abertura_da_entrega_link_id_ix ON central.abertura_da_entrega (link_id);
CREATE INDEX abertura_da_entrega_entrega_id_fazenda_id_ix ON central.abertura_da_entrega (entrega_id, fazenda_id);
CREATE INDEX abertura_da_entrega_fazenda_id_ix ON central.abertura_da_entrega (fazenda_id);

ALTER TABLE central.abertura_da_entrega ENABLE ROW LEVEL SECURITY;
CREATE POLICY abertura_da_entrega_le_por_vinculo ON central.abertura_da_entrega
  FOR SELECT TO authenticated
  USING (central.ve_pbc_e_entregas(fazenda_id));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.abertura_da_entrega AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER abertura_da_entrega_recusa_delete BEFORE DELETE ON central.abertura_da_entrega
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER abertura_da_entrega_audita AFTER INSERT ON central.abertura_da_entrega
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.abertura_da_entrega FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.abertura_da_entrega TO authenticated;
GRANT SELECT, INSERT ON central.abertura_da_entrega TO service_role;

CREATE FUNCTION central.gera_link_da_entrega(p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.fazenda_id = p_fazenda_id
      AND (
        vf.papel_vinculo IN ('consultor_responsavel', 'dono_cliente')
        OR (
          vf.papel_vinculo = 'usuario_fazenda'
          AND EXISTS (
            SELECT 1
            FROM central.usuario_fazenda uf
            WHERE uf.usuario_id = vf.usuario_id
              AND uf.fazenda_id = p_fazenda_id
              AND uf.ativo
              AND uf.perfil IN ('admin', 'gerente')
          )
        )
      )
  )
$$;

REVOKE ALL ON FUNCTION central.gera_link_da_entrega(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION central.exigir_entrega_que_compartilho(p_entrega_id uuid) RETURNS uuid
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_fazenda uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.link_da_entrega: sessão sem permissão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT e.fazenda_id INTO v_fazenda FROM central.entrega e WHERE e.id = p_entrega_id;
  IF v_fazenda IS NULL OR NOT central.gera_link_da_entrega(v_fazenda) THEN
    RAISE EXCEPTION 'central.link_da_entrega: só o consultor responsável, o dono, o admin e o gerente geram o link (D-949)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN v_fazenda;
END
$$;

REVOKE ALL ON FUNCTION central.exigir_entrega_que_compartilho(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION central.gerar_link_da_entrega(p_entrega_id uuid) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
  v_fazenda uuid;
  v_token text;
  v_link central.link_da_entrega;
BEGIN
  v_fazenda := central.exigir_entrega_que_compartilho(p_entrega_id);
  PERFORM set_config('central.autor_id', v_eu::text, true);
  PERFORM set_config('central.via', 'app', true);
  PERFORM pg_advisory_xact_lock(hashtextextended('central.link_da_entrega:' || p_entrega_id::text, 0));
  UPDATE central.link_da_entrega SET revogado_em = now(), revogado_por = v_eu
  WHERE entrega_id = p_entrega_id AND revogado_em IS NULL;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  INSERT INTO central.link_da_entrega (entrega_id, fazenda_id, token_hash, criado_por, vence_em)
  VALUES (p_entrega_id, v_fazenda, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_eu, now() + interval '30 days')
  RETURNING * INTO v_link;
  RETURN jsonb_build_object('linkId', v_link.id, 'token', v_token, 'venceEm', v_link.vence_em);
END
$$;

REVOKE ALL ON FUNCTION central.gerar_link_da_entrega(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.gerar_link_da_entrega(uuid) TO authenticated;

CREATE FUNCTION central.conferir_link_que_vejo(p_link_id uuid) RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_link central.link_da_entrega;
BEGIN
  SELECT * INTO v_link FROM central.link_da_entrega l WHERE l.id = p_link_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.link_da_entrega: link fora das suas fazendas (D-058)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM central.exigir_entrega_que_compartilho(v_link.entrega_id);
  PERFORM set_config('central.autor_id', (SELECT auth.uid())::text, true);
  PERFORM set_config('central.via', 'app', true);
  RETURN v_link.revogado_em IS NOT NULL;
END
$$;

REVOKE ALL ON FUNCTION central.conferir_link_que_vejo(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION central.renovar_link_da_entrega(p_link_id uuid) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_vence_em timestamptz;
BEGIN
  IF central.conferir_link_que_vejo(p_link_id) THEN
    RAISE EXCEPTION 'link_revogado' USING ERRCODE = 'check_violation',
      DETAIL = 'central.link_da_entrega: link revogado não renova; gere um link novo (D-949)';
  END IF;
  UPDATE central.link_da_entrega SET vence_em = now() + interval '30 days'
  WHERE id = p_link_id
  RETURNING vence_em INTO v_vence_em;
  RETURN jsonb_build_object('linkId', p_link_id, 'venceEm', v_vence_em);
END
$$;

REVOKE ALL ON FUNCTION central.renovar_link_da_entrega(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.renovar_link_da_entrega(uuid) TO authenticated;

CREATE FUNCTION central.revogar_link_da_entrega(p_link_id uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM central.conferir_link_que_vejo(p_link_id);
  UPDATE central.link_da_entrega SET revogado_em = now(), revogado_por = (SELECT auth.uid())
  WHERE id = p_link_id AND revogado_em IS NULL;
END
$$;

REVOKE ALL ON FUNCTION central.revogar_link_da_entrega(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.revogar_link_da_entrega(uuid) TO authenticated;

CREATE FUNCTION central.link_pelo_hash(p_token_hash text) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'linkId', l.id,
    'entregaId', l.entrega_id,
    'caminho', e.arquivo_caminho,
    'venceEm', l.vence_em,
    'revogadoEm', l.revogado_em
  )
  FROM central.link_da_entrega l
  JOIN central.entrega e ON e.id = l.entrega_id AND e.fazenda_id = l.fazenda_id
  WHERE l.token_hash = p_token_hash
$$;

REVOKE ALL ON FUNCTION central.link_pelo_hash(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.link_pelo_hash(text) TO service_role;

CREATE FUNCTION central.registrar_abertura_do_link(p_link_id uuid) RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_aberta timestamptz;
BEGIN
  INSERT INTO central.abertura_da_entrega (link_id, entrega_id, fazenda_id)
  SELECT l.id, l.entrega_id, l.fazenda_id FROM central.link_da_entrega l WHERE l.id = p_link_id
  RETURNING aberta_em INTO v_aberta;
  IF v_aberta IS NULL THEN
    RAISE EXCEPTION 'central.abertura_da_entrega: o link % não existe', p_link_id USING ERRCODE = 'no_data_found';
  END IF;
  RETURN v_aberta;
END
$$;

REVOKE ALL ON FUNCTION central.registrar_abertura_do_link(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_abertura_do_link(uuid) TO service_role;

CREATE TABLE central.nota_rapida (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  evento_tipo text NOT NULL,
  evento_id uuid NOT NULL,
  respondente_id uuid NOT NULL,
  nota smallint,
  dispensada boolean NOT NULL DEFAULT false,
  respondido_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nota_rapida_pk PRIMARY KEY (id),
  CONSTRAINT nota_rapida_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT nota_rapida_respondente_id_fk FOREIGN KEY (respondente_id) REFERENCES central.usuario (id),
  CONSTRAINT nota_rapida_evento_tipo_evento_id_respondente_id_uq UNIQUE (evento_tipo, evento_id, respondente_id),
  CONSTRAINT nota_rapida_evento_tipo_ck CHECK (evento_tipo IN ('visita', 'entrega')),
  CONSTRAINT nota_rapida_nota_ck CHECK (nota BETWEEN 1 AND 5),
  CONSTRAINT nota_rapida_dispensada_ck CHECK ((nota IS NULL) = dispensada)
);

CREATE INDEX nota_rapida_fazenda_id_ix ON central.nota_rapida (fazenda_id);
CREATE INDEX nota_rapida_respondente_id_ix ON central.nota_rapida (respondente_id);

ALTER TABLE central.nota_rapida ENABLE ROW LEVEL SECURITY;
CREATE POLICY nota_rapida_le_quem_pode ON central.nota_rapida
  FOR SELECT TO authenticated
  USING (
    respondente_id = (SELECT auth.uid())
    OR fazenda_id IN (
      SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria')
    )
  );
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.nota_rapida AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER nota_rapida_recusa_delete BEFORE DELETE ON central.nota_rapida
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER nota_rapida_audita AFTER INSERT OR UPDATE ON central.nota_rapida
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.nota_rapida FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.nota_rapida TO authenticated;
GRANT SELECT ON central.nota_rapida TO service_role;

CREATE FUNCTION central.responde_nota_rapida(p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND central.sessao_cumpre_o_segundo_fator()
    AND EXISTS (
      SELECT 1
      FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid())
        AND vf.fazenda_id = p_fazenda_id
        AND (
          vf.papel_vinculo = 'dono_cliente'
          OR (
            vf.papel_vinculo = 'usuario_fazenda'
            AND EXISTS (
              SELECT 1
              FROM central.usuario_fazenda uf
              WHERE uf.usuario_id = vf.usuario_id
                AND uf.fazenda_id = p_fazenda_id
                AND uf.ativo
                AND uf.perfil IN ('admin', 'gerente')
            )
          )
        )
    )
$$;

REVOKE ALL ON FUNCTION central.responde_nota_rapida(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION central.responder_nota_rapida(
  p_id uuid,
  p_fazenda_id uuid,
  p_evento_tipo text,
  p_evento_id uuid,
  p_nota integer DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
BEGIN
  IF NOT central.responde_nota_rapida(p_fazenda_id) THEN
    RAISE EXCEPTION 'central.nota_rapida: só o dono, o admin e o gerente da fazenda avaliam (D-964)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_nota IS NOT NULL AND p_nota NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'nota_fora_da_escala' USING ERRCODE = 'check_violation',
      DETAIL = 'central.nota_rapida: a nota rápida vai de 1 a 5 (D-964)';
  END IF;
  IF NOT (
    (p_evento_tipo = 'visita' AND EXISTS (
      SELECT 1 FROM central.visita v
      WHERE v.id = p_evento_id AND v.fazenda_id = p_fazenda_id AND v.situacao = 'concluida'
    ))
    OR (p_evento_tipo = 'entrega' AND EXISTS (
      SELECT 1 FROM central.entrega e WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id
    ))
  ) THEN
    RAISE EXCEPTION 'evento_fora_da_fazenda' USING ERRCODE = 'no_data_found',
      DETAIL = 'central.nota_rapida: o evento avaliado não é desta fazenda (D-964)';
  END IF;
  PERFORM set_config('central.autor_id', v_eu::text, true);
  PERFORM set_config('central.via', 'app', true);
  INSERT INTO central.nota_rapida (id, fazenda_id, evento_tipo, evento_id, respondente_id, nota, dispensada)
  VALUES (p_id, p_fazenda_id, p_evento_tipo, p_evento_id, v_eu, p_nota, p_nota IS NULL)
  ON CONFLICT (evento_tipo, evento_id, respondente_id) DO NOTHING;
END
$$;

REVOKE ALL ON FUNCTION central.responder_nota_rapida(uuid, uuid, text, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.responder_nota_rapida(uuid, uuid, text, uuid, integer) TO authenticated;

CREATE FUNCTION central.eventos_para_avaliar(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN NOT central.responde_nota_rapida(p_fazenda_id) THEN '[]'::jsonb
    ELSE coalesce((
      SELECT jsonb_agg(x.evento ORDER BY x.momento DESC, x.evento ->> 'eventoId')
      FROM (
        SELECT
          jsonb_build_object('tipo', 'visita', 'eventoId', v.id, 'titulo', v.objetivo, 'quando', v.dia) AS evento,
          v.checkout_em AS momento
        FROM central.visita v
        WHERE v.fazenda_id = p_fazenda_id
          AND v.situacao = 'concluida'
          AND v.checkout_em >= now() - interval '30 days'
          AND NOT EXISTS (
            SELECT 1 FROM central.nota_rapida n
            WHERE n.evento_tipo = 'visita' AND n.evento_id = v.id AND n.respondente_id = (SELECT auth.uid())
          )
        UNION ALL
        SELECT
          jsonb_build_object(
            'tipo', 'entrega',
            'eventoId', e.id,
            'titulo', CASE d.tipo
              WHEN 'carga_suporte' THEN 'Lotação'
              WHEN 'planejamento_alimentar' THEN 'Planejamento forrageiro'
              WHEN 'pan' THEN 'PAN'
              WHEN 'fechamento_consumo' THEN 'Fechamento de consumo'
              WHEN 'relatorio_visita' THEN 'Relatório da visita'
              ELSE d.tipo
            END || ' · v' || dv.numero::text,
            'quando', e.entregue_em
          ),
          e.entregue_em
        FROM central.entrega e
        JOIN central.documento_versao dv ON dv.id = e.documento_versao_id
        JOIN central.documento d ON d.id = dv.documento_id
        WHERE e.fazenda_id = p_fazenda_id
          AND e.entregue_em >= now() - interval '30 days'
          AND NOT EXISTS (
            SELECT 1 FROM central.nota_rapida n
            WHERE n.evento_tipo = 'entrega' AND n.evento_id = e.id AND n.respondente_id = (SELECT auth.uid())
          )
      ) x
    ), '[]'::jsonb)
  END
$$;

REVOKE ALL ON FUNCTION central.eventos_para_avaliar(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.eventos_para_avaliar(uuid) TO authenticated;
