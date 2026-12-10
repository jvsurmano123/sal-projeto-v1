ALTER TABLE central.sugestao_de_correcao
  DROP CONSTRAINT sugestao_de_correcao_regra_ck,
  ADD CONSTRAINT sugestao_de_correcao_regra_ck CHECK (
    regra IN ('distribuicao_repetida', 'fora_da_faixa', 'salto_no_historico', 'marcada_pelo_consultor')
  );
ALTER TABLE central.sugestao_de_correcao
  DROP CONSTRAINT sugestao_de_correcao_situacao_ck,
  ADD CONSTRAINT sugestao_de_correcao_situacao_ck CHECK (
    situacao IN ('aberta', 'sugerida', 'descartada', 'aceita', 'recusada')
  );
ALTER TABLE central.sugestao_de_correcao
  DROP CONSTRAINT sugestao_de_correcao_aberta_ck,
  ADD CONSTRAINT sugestao_de_correcao_aberta_ck CHECK (
    (situacao IN ('aberta', 'sugerida')) = (decidido_por IS NULL AND decidido_em IS NULL)
  );
ALTER TABLE central.sugestao_de_correcao
  DROP CONSTRAINT sugestao_de_correcao_recusa_ck,
  ADD CONSTRAINT sugestao_de_correcao_recusa_ck CHECK (
    situacao NOT IN ('recusada', 'descartada') OR btrim(coalesce(motivo, '')) <> ''
  );

ALTER TABLE central.sugestao_de_correcao ADD COLUMN sugerido_por uuid;
ALTER TABLE central.sugestao_de_correcao ADD COLUMN sugerido_em timestamptz;
ALTER TABLE central.sugestao_de_correcao ADD COLUMN sacos_sugeridos integer;
ALTER TABLE central.sugestao_de_correcao ADD COLUMN correcao_evento_id uuid;
ALTER TABLE central.sugestao_de_correcao
  ADD CONSTRAINT sugestao_de_correcao_sugerido_por_fk FOREIGN KEY (sugerido_por) REFERENCES central.usuario (id),
  ADD CONSTRAINT sugestao_de_correcao_correcao_evento_id_fk FOREIGN KEY (correcao_evento_id, fazenda_id)
    REFERENCES central.evento (id, fazenda_id),
  ADD CONSTRAINT sugestao_de_correcao_sacos_sugeridos_ck CHECK (sacos_sugeridos IS NULL OR sacos_sugeridos > 0),
  ADD CONSTRAINT sugestao_de_correcao_sugerida_ck CHECK ((sugerido_por IS NULL) = (sugerido_em IS NULL));

CREATE UNIQUE INDEX sugestao_de_correcao_sugerida_uq
  ON central.sugestao_de_correcao (fazenda_id, evento_id) WHERE situacao = 'sugerida';
CREATE INDEX sugestao_de_correcao_sugerido_por_ix
  ON central.sugestao_de_correcao (sugerido_por) WHERE sugerido_por IS NOT NULL;
CREATE INDEX sugestao_de_correcao_correcao_evento_id_ix
  ON central.sugestao_de_correcao (correcao_evento_id, fazenda_id) WHERE correcao_evento_id IS NOT NULL;

CREATE POLICY sugestao_de_correcao_le_a_fazenda ON central.sugestao_de_correcao
  FOR SELECT TO authenticated
  USING (
    situacao IN ('sugerida', 'aceita', 'recusada')
    AND sugerido_por IS NOT NULL
    AND fazenda_id IN (
      SELECT uf.fazenda_id FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = (SELECT auth.uid()) AND uf.ativo AND uf.perfil IN ('admin', 'gerente')
    )
  );

CREATE FUNCTION central.confere_quem_sugere_a_correcao(p_fazenda_id uuid, p_autor_id uuid) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id AND u.ativo
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria', 'diretoria_tecnica')
  ) THEN
    RAISE EXCEPTION 'sugestao_so_pela_equipe_maxima: só a equipe Máxima da fazenda sugere a correção'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.confere_quem_sugere_a_correcao(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.confere_quem_sugere_a_correcao(uuid, uuid) TO service_role;

CREATE FUNCTION central.confere_distribuicao_da_sugestao(p_fazenda_id uuid, p_evento_id uuid) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.evento e
    WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id AND e.tipo = 'distribuicao' AND e.situacao = 'aceito'
  ) THEN
    RAISE EXCEPTION 'lancamento_fora_da_sugestao: só a distribuição aceita recebe sugestão de correção'
      USING ERRCODE = 'check_violation';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.confere_distribuicao_da_sugestao(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.confere_distribuicao_da_sugestao(uuid, uuid) TO service_role;

CREATE FUNCTION central.enviar_sugestao_do_consultor(
  p_fazenda_id uuid, p_autor_id uuid, p_sugestao_id uuid DEFAULT NULL, p_evento_id uuid DEFAULT NULL,
  p_sacos integer DEFAULT NULL, p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_sugestao central.sugestao_de_correcao;
  v_evento central.evento;
  v_cocho text;
BEGIN
  PERFORM central.confere_quem_sugere_a_correcao(p_fazenda_id, p_autor_id);
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF p_sugestao_id IS NOT NULL THEN
    SELECT * INTO v_sugestao FROM central.sugestao_de_correcao s
    WHERE s.id = p_sugestao_id AND s.fazenda_id = p_fazenda_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'sugestao_nao_encontrada: a marca não existe nesta fazenda' USING ERRCODE = 'no_data_found';
    END IF;
    IF v_sugestao.situacao <> 'aberta' THEN
      RAISE EXCEPTION 'sugestao_ja_tratada: a marca já virou sugestão ou foi descartada' USING ERRCODE = 'check_violation';
    END IF;
    IF v_sugestao.regra <> 'distribuicao_repetida' AND (p_sacos IS NULL OR p_sacos <= 0) THEN
      RAISE EXCEPTION 'valor_sugerido_obrigatorio: informe os sacos corretos' USING ERRCODE = 'check_violation';
    END IF;
    PERFORM central.confere_distribuicao_da_sugestao(p_fazenda_id, v_sugestao.evento_id);
    UPDATE central.sugestao_de_correcao
    SET situacao = 'sugerida',
      sacos_sugeridos = CASE WHEN regra = 'distribuicao_repetida' THEN NULL ELSE p_sacos END,
      sugestao = CASE WHEN regra = 'distribuicao_repetida' THEN 'Anular o lançamento repetido'
        ELSE 'Corrigir para ' || p_sacos || ' sacos' END,
      sugerido_por = p_autor_id,
      sugerido_em = now(),
      versao = versao + 1
    WHERE id = p_sugestao_id
    RETURNING * INTO v_sugestao;
    RETURN jsonb_build_object('id', v_sugestao.id, 'versao', v_sugestao.versao, 'situacao', v_sugestao.situacao);
  END IF;

  IF p_sacos IS NULL OR p_sacos <= 0 THEN
    RAISE EXCEPTION 'valor_sugerido_obrigatorio: informe os sacos corretos' USING ERRCODE = 'check_violation';
  END IF;
  IF btrim(coalesce(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio: diga por que o lançamento parece errado' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM central.confere_distribuicao_da_sugestao(p_fazenda_id, p_evento_id);
  SELECT * INTO v_evento FROM central.evento e WHERE e.id = p_evento_id AND e.fazenda_id = p_fazenda_id;
  SELECT c.nome INTO v_cocho FROM central.cocho c
  WHERE c.id::text = v_evento.payload ->> 'cochoId' AND c.fazenda_id = p_fazenda_id;
  INSERT INTO central.sugestao_de_correcao (fazenda_id, regra, evento_id, titulo, descricao, destaque, sugestao, situacao,
    sacos_sugeridos, sugerido_por, sugerido_em)
  VALUES (
    p_fazenda_id,
    'marcada_pelo_consultor',
    p_evento_id,
    'Marcada pelo consultor · ' || coalesce(v_cocho, 'cocho') || ' · ' || to_char(v_evento.dia_fato, 'DD/MM'),
    btrim(p_motivo),
    (v_evento.payload ->> 'sacos') || ' sacos',
    'Corrigir para ' || p_sacos || ' sacos',
    'sugerida',
    p_sacos,
    p_autor_id,
    now()
  )
  RETURNING * INTO v_sugestao;
  RETURN jsonb_build_object('id', v_sugestao.id, 'versao', v_sugestao.versao, 'situacao', v_sugestao.situacao);
END
$$;
REVOKE ALL ON FUNCTION central.enviar_sugestao_do_consultor(uuid, uuid, uuid, uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.enviar_sugestao_do_consultor(uuid, uuid, uuid, uuid, integer, text) TO service_role;

CREATE FUNCTION central.descartar_marca_do_consultor(p_fazenda_id uuid, p_sugestao_id uuid, p_motivo text, p_autor_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_sugestao central.sugestao_de_correcao;
BEGIN
  PERFORM central.confere_quem_sugere_a_correcao(p_fazenda_id, p_autor_id);
  SELECT * INTO v_sugestao FROM central.sugestao_de_correcao s
  WHERE s.id = p_sugestao_id AND s.fazenda_id = p_fazenda_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'sugestao_nao_encontrada: a marca não existe nesta fazenda' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_sugestao.situacao <> 'aberta' THEN
    RAISE EXCEPTION 'sugestao_ja_tratada: a marca já virou sugestão ou foi descartada' USING ERRCODE = 'check_violation';
  END IF;
  IF btrim(coalesce(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio: diga por que o lançamento está certo' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.sugestao_de_correcao
  SET situacao = 'descartada', motivo = btrim(p_motivo), decidido_por = p_autor_id, decidido_em = now(), versao = versao + 1
  WHERE id = p_sugestao_id
  RETURNING * INTO v_sugestao;
  RETURN jsonb_build_object('id', v_sugestao.id, 'versao', v_sugestao.versao, 'situacao', v_sugestao.situacao);
END
$$;
REVOKE ALL ON FUNCTION central.descartar_marca_do_consultor(uuid, uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.descartar_marca_do_consultor(uuid, uuid, text, uuid) TO service_role;

CREATE FUNCTION central.decidir_sugestao_pela_fazenda(
  p_fazenda_id uuid, p_sugestao_id uuid, p_decisao text, p_motivo text, p_autor_id uuid, p_correcao_id uuid,
  p_efeitos jsonb, p_agregados text[], p_sequencia bigint, p_decidido_em timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_sugestao central.sugestao_de_correcao;
  v_original central.evento;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.campo:' || p_fazenda_id::text, 0));
  IF NOT EXISTS (
    SELECT 1 FROM central.usuario_fazenda uf
    JOIN central.usuario u ON u.id = uf.usuario_id AND u.ativo
    JOIN central.vinculo_fazenda vf ON vf.usuario_id = uf.usuario_id AND vf.fazenda_id = uf.fazenda_id
      AND vf.papel_vinculo = 'usuario_fazenda'
    WHERE uf.fazenda_id = p_fazenda_id AND uf.usuario_id = p_autor_id AND uf.ativo AND uf.perfil IN ('admin', 'gerente')
  ) THEN
    RAISE EXCEPTION 'sugestao_so_admin_ou_gerente: só o admin ou o gerente da fazenda decide a sugestão'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO v_sugestao FROM central.sugestao_de_correcao s
  WHERE s.id = p_sugestao_id AND s.fazenda_id = p_fazenda_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'sugestao_nao_encontrada: a sugestão não existe nesta fazenda' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_sugestao.situacao <> 'sugerida' THEN
    RAISE EXCEPTION 'sugestao_ja_decidida: a sugestão não está aguardando a fazenda' USING ERRCODE = 'check_violation';
  END IF;
  IF p_decisao NOT IN ('aceita', 'recusada') THEN
    RAISE EXCEPTION 'decisao_invalida: aceite ou recuse' USING ERRCODE = 'check_violation';
  END IF;
  IF p_decisao = 'recusada' AND btrim(coalesce(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio: a recusa precisa de motivo' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF p_decisao = 'recusada' THEN
    UPDATE central.sugestao_de_correcao
    SET situacao = 'recusada', motivo = btrim(p_motivo), decidido_por = p_autor_id, decidido_em = p_decidido_em,
      versao = versao + 1
    WHERE id = p_sugestao_id
    RETURNING * INTO v_sugestao;
    RETURN jsonb_build_object('situacao', 'recusada', 'id', v_sugestao.id, 'versao', v_sugestao.versao);
  END IF;

  IF v_sugestao.regra <> 'distribuicao_repetida' AND v_sugestao.sacos_sugeridos IS NULL THEN
    RAISE EXCEPTION 'valor_sugerido_obrigatorio: a sugestão não traz os sacos corretos' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM central.confere_distribuicao_da_sugestao(p_fazenda_id, v_sugestao.evento_id);
  SELECT * INTO v_original FROM central.evento e WHERE e.id = v_sugestao.evento_id AND e.fazenda_id = p_fazenda_id;
  IF coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = p_fazenda_id), 0) <> p_sequencia THEN
    RETURN jsonb_build_object('situacao', 'refazer');
  END IF;

  IF v_sugestao.regra = 'distribuicao_repetida' THEN
    INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, payload,
      payload_versao, situacao, anula_evento_id, regra_versao)
    VALUES (p_correcao_id, p_fazenda_id, 'anulacao', v_original.dia_fato, p_decidido_em, p_autor_id, 'central', 'central',
      jsonb_build_object('sugestaoId', v_sugestao.id, 'regra', v_sugestao.regra, 'sugeridoPor', v_sugestao.sugerido_por),
      1, 'aceito', v_original.id, v_original.regra_versao);
    UPDATE central.evento SET situacao = 'anulado' WHERE id = v_original.id;
  ELSE
    INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, payload,
      payload_versao, situacao, corrige_evento_id, regra_versao)
    VALUES (p_correcao_id, p_fazenda_id, 'correcao', v_original.dia_fato, p_decidido_em, p_autor_id, 'central', 'central',
      v_original.payload || jsonb_build_object('sacos', v_sugestao.sacos_sugeridos, 'sugestaoId', v_sugestao.id,
        'sugeridoPor', v_sugestao.sugerido_por),
      v_original.payload_versao, 'aceito', v_original.id, v_original.regra_versao);
  END IF;
  PERFORM central.aplicar_efeitos_do_campo(p_correcao_id, p_fazenda_id, p_autor_id, v_original.dia_fato, p_efeitos);
  PERFORM central.registrar_agregados_do_campo(p_correcao_id, p_fazenda_id, 'central',
    CASE WHEN cardinality(p_agregados) = 0 THEN ARRAY['fazenda:' || p_fazenda_id::text] ELSE p_agregados END);
  UPDATE central.sugestao_de_correcao
  SET situacao = 'descartada',
    motivo = 'Lançamento já corrigido por outra sugestão aceita',
    decidido_por = p_autor_id,
    decidido_em = p_decidido_em,
    versao = versao + 1
  WHERE fazenda_id = p_fazenda_id AND evento_id = v_sugestao.evento_id AND id <> p_sugestao_id
    AND situacao IN ('aberta', 'sugerida');
  UPDATE central.sugestao_de_correcao
  SET situacao = 'aceita', motivo = nullif(btrim(coalesce(p_motivo, '')), ''), decidido_por = p_autor_id,
    decidido_em = p_decidido_em, correcao_evento_id = p_correcao_id, versao = versao + 1
  WHERE id = p_sugestao_id
  RETURNING * INTO v_sugestao;
  RETURN jsonb_build_object('situacao', 'aceita', 'id', v_sugestao.id, 'versao', v_sugestao.versao,
    'correcaoEventoId', p_correcao_id);
END
$$;
REVOKE ALL ON FUNCTION central.decidir_sugestao_pela_fazenda(uuid, uuid, text, text, uuid, uuid, jsonb, text[], bigint, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.decidir_sugestao_pela_fazenda(uuid, uuid, text, text, uuid, uuid, jsonb, text[], bigint, timestamptz)
  TO service_role;

CREATE FUNCTION central.avisar_sugestao_recusada() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.situacao <> 'recusada' OR OLD.situacao = 'recusada' OR NEW.sugerido_por IS NULL THEN
    RETURN NULL;
  END IF;
  PERFORM central.avisar_com_ocorrencia(
    ARRAY[NEW.sugerido_por], NEW.fazenda_id, 'decisao_do_pedido', NEW.id, 'sugestao_recusada', 'warning',
    'Sugestão recusada · ' || NEW.titulo, 'Motivo da fazenda: ' || NEW.motivo, 'sugestao_recusada');
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.avisar_sugestao_recusada() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER sugestao_de_correcao_avisa_recusa AFTER UPDATE OF situacao ON central.sugestao_de_correcao
  FOR EACH ROW EXECUTE FUNCTION central.avisar_sugestao_recusada();
