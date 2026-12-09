CREATE TABLE central.km_padrao (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'km_padrao',
  valor numeric(12, 4) NOT NULL,
  ordem integer NOT NULL,
  CONSTRAINT km_padrao_pk PRIMARY KEY (id),
  CONSTRAINT km_padrao_padrao_versao_id_padrao_tipo_uq UNIQUE (padrao_versao_id, padrao_tipo),
  CONSTRAINT km_padrao_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT km_padrao_padrao_tipo_ck CHECK (padrao_tipo = 'km_padrao'),
  CONSTRAINT km_padrao_valor_ck CHECK (valor > 0)
);

CREATE INDEX km_padrao_padrao_versao_id_ix ON central.km_padrao (padrao_versao_id);

ALTER TABLE central.km_padrao ENABLE ROW LEVEL SECURITY;
CREATE POLICY km_padrao_le_por_vinculo_ou_equipe_maxima ON central.km_padrao
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.km_padrao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER km_padrao_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.km_padrao
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER km_padrao_recusa_delete BEFORE DELETE ON central.km_padrao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.km_padrao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.km_padrao TO authenticated;
GRANT SELECT, INSERT ON central.km_padrao TO service_role;

CREATE OR REPLACE FUNCTION central.publicar_padrao_de_tabela_com_chave(
  p_tipo text, p_conteudo jsonb, p_autor_id uuid, p_chave text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_numero integer;
  v_versao central.padrao_versao;
  v_linhas integer;
  v_existente central.padrao_versao%ROWTYPE;
BEGIN
  IF p_tipo NOT IN ('categorias', 'racas', 'causas_morte', 'km_padrao') THEN
    RAISE EXCEPTION 'central.padrao_versao: o tipo % não publica por esta RPC (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:' || p_tipo));
  IF p_chave IS NOT NULL THEN
    SELECT v.* INTO v_existente
    FROM central.auditoria a
    JOIN central.padrao_versao v ON v.id = a.registro_id
    WHERE a.tabela = 'padrao_versao'
      AND a.depois ->> 'chave_de_pedido' = p_chave
      AND a.depois ->> 'tipo' = p_tipo
    ORDER BY a.em DESC
    LIMIT 1;
    IF FOUND THEN
      RETURN v_existente.id;
    END IF;
  END IF;
  SELECT coalesce(max(numero), 0) + 1 INTO v_numero
  FROM central.padrao_versao
  WHERE tipo = p_tipo AND estado = 'publicada';

  INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (gen_random_uuid(), p_tipo, v_numero)
  RETURNING * INTO v_versao;

  IF p_tipo = 'categorias' THEN
    INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia,
      classe_tamanho_lote, tecnica, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome',
      NULLIF(c.valor ->> 'sexo', ''), NULLIF(c.valor ->> 'uaReferencia', '')::numeric,
      NULLIF(c.valor ->> 'classeTamanhoLote', ''), coalesce((c.valor ->> 'tecnica')::boolean, false),
      c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'categorias') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSIF p_tipo = 'racas' THEN
    INSERT INTO central.raca (id, padrao_versao_id, codigo, nome, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'racas') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSIF p_tipo = 'causas_morte' THEN
    INSERT INTO central.causa_morte (id, padrao_versao_id, codigo, nome, grupo, exige_descricao, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.valor ->> 'grupo',
      coalesce((c.valor ->> 'exigeDescricao')::boolean, false), c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'causasMorte') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSE
    INSERT INTO central.km_padrao (id, padrao_versao_id, valor, ordem)
    SELECT gen_random_uuid(), v_versao.id, (c.valor ->> 'valor')::numeric, c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'km') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  END IF;

  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'central.padrao_versao: publicação de % sem conteúdo (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = (now() AT TIME ZONE 'America/Cuiaba')::date,
    publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo, 'chave_de_pedido', p_chave),
    p_autor_id, 'api');
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.publicar_padrao_de_tabela_com_chave(text, jsonb, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_padrao_de_tabela_com_chave(text, jsonb, uuid, text) TO service_role;

CREATE VIEW central.km_padrao_vigente WITH (security_invoker = true) AS
SELECT k.id, k.valor, v.numero, v.vigente_desde
FROM central.km_padrao k
JOIN central.padrao_versao v ON v.id = k.padrao_versao_id
WHERE v.tipo = 'km_padrao' AND v.estado = 'publicada'
  AND v.numero = central.padrao_vigente_numero('km_padrao');

GRANT SELECT ON central.km_padrao_vigente TO authenticated, service_role;
REVOKE ALL ON central.km_padrao_vigente FROM PUBLIC, anon;
