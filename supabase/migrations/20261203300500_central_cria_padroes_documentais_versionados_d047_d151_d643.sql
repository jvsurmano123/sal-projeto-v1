ALTER TABLE central.padrao_versao
  DROP CONSTRAINT padrao_versao_tipo_ck,
  ADD CONSTRAINT padrao_versao_tipo_ck CHECK (
    tipo IN ('categorias', 'forrageiras', 'parametros_manejo', 'racas', 'causas_morte',
      'fatores', 'modelos_sanitarios', 'metas', 'alertas', 'saude', 'roteiro_visita', 'recomendacoes', 'pops',
      'trilha')
  );

ALTER TABLE central.padrao_rascunho
  DROP CONSTRAINT padrao_rascunho_tipo_ck,
  ADD CONSTRAINT padrao_rascunho_tipo_ck CHECK (
    tipo IN ('categorias', 'forrageiras', 'parametros_manejo',
      'fatores', 'modelos_sanitarios', 'metas', 'alertas', 'saude', 'roteiro_visita', 'recomendacoes', 'pops',
      'trilha')
  );

CREATE TABLE central.padrao_documento (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL,
  conteudo jsonb NOT NULL,
  CONSTRAINT padrao_documento_pk PRIMARY KEY (id),
  CONSTRAINT padrao_documento_padrao_versao_id_uq UNIQUE (padrao_versao_id),
  CONSTRAINT padrao_documento_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT padrao_documento_padrao_tipo_ck CHECK (
    padrao_tipo IN ('fatores', 'modelos_sanitarios', 'metas', 'alertas', 'saude', 'roteiro_visita', 'recomendacoes',
      'pops', 'trilha')
  ),
  CONSTRAINT padrao_documento_conteudo_ck CHECK (jsonb_typeof(conteudo) = 'object' AND conteudo ->> 'tipo' = padrao_tipo)
);

CREATE INDEX padrao_documento_padrao_versao_id_padrao_tipo_ix ON central.padrao_documento (padrao_versao_id, padrao_tipo);

CREATE TRIGGER padrao_documento_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.padrao_documento
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER padrao_documento_recusa_delete BEFORE DELETE ON central.padrao_documento
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE central.padrao_documento ENABLE ROW LEVEL SECURITY;

CREATE POLICY padrao_documento_le_por_vinculo_ou_equipe_maxima ON central.padrao_documento
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.padrao_documento AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

REVOKE ALL ON central.padrao_documento FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.padrao_documento TO authenticated;
GRANT SELECT, INSERT ON central.padrao_documento TO service_role;

CREATE FUNCTION central.publicar_padrao_documental(
  p_tipo text, p_numero integer, p_conteudo jsonb, p_vigente_desde date, p_autor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_versao central.padrao_versao;
  v_rascunho_antes central.padrao_rascunho;
  v_rascunho_depois central.padrao_rascunho;
BEGIN
  IF p_tipo NOT IN ('fatores', 'modelos_sanitarios', 'metas', 'alertas', 'saude', 'roteiro_visita', 'recomendacoes',
      'pops', 'trilha') THEN
    RAISE EXCEPTION 'central.padrao_documento: % não é padrão documental (D-047)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:' || p_tipo));
  SELECT * INTO v_versao FROM central.padrao_versao
  WHERE tipo = p_tipo AND numero = p_numero AND estado = 'publicada';
  IF FOUND THEN
    RETURN v_versao.id;
  END IF;
  IF p_numero <> coalesce((SELECT max(n.numero) FROM central.padrao_versao n WHERE n.tipo = p_tipo), 0) + 1 THEN
    RAISE EXCEPTION 'central.padrao_versao: a versão % de % não é a próxima (D-047)', p_numero, p_tipo
      USING ERRCODE = 'serialization_failure';
  END IF;

  INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (gen_random_uuid(), p_tipo, p_numero)
  RETURNING * INTO v_versao;
  INSERT INTO central.padrao_documento (id, padrao_versao_id, padrao_tipo, conteudo)
  VALUES (gen_random_uuid(), v_versao.id, p_tipo, p_conteudo);
  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo), p_autor_id, 'api');

  SELECT * INTO v_rascunho_antes FROM central.padrao_rascunho WHERE tipo = p_tipo;
  IF FOUND AND v_rascunho_antes.conteudo IS NOT NULL THEN
    UPDATE central.padrao_rascunho
    SET conteudo = NULL, baseado_na = NULL, editado_por = p_autor_id, editado_em = now()
    WHERE id = v_rascunho_antes.id
    RETURNING * INTO v_rascunho_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_rascunho', v_rascunho_depois.id, 'update', to_jsonb(v_rascunho_antes), to_jsonb(v_rascunho_depois),
      p_autor_id, 'api');
  END IF;
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.publicar_padrao_documental(text, integer, jsonb, date, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_padrao_documental(text, integer, jsonb, date, uuid) TO service_role;
